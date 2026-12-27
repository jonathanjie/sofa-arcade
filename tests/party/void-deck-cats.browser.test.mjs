import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { launchPartyHarness } from './harness.mjs';
import { voidDeckCats as game } from '../../games/party/void-deck-cats/rules.mjs';

const gameId = 'void-deck-cats';

async function browserPages(t) {
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const issues = [];
  const page = async (width, height, touch = false) => {
    const tab = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    tab.setDefaultTimeout(24_000);
    tab.on('pageerror', (error) => issues.push(error.message));
    tab.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text().slice(0, 320));
    });
    tab.on('response', (r) => {
      if (r.status() >= 400) issues.push(r.status() + ' ' + new URL(r.url()).pathname);
    });
    return tab;
  };
  return { page, issues };
}

async function checkControls(tab) {
  const blocked = await tab.evaluate(() =>
    Array.from(document.querySelectorAll('.vdc button'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width && !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      })
      .map((el) => el.ariaLabel || el.textContent),
  );
  assert.deepEqual(blocked, []);
  // Checking the centre alone misses two touch buttons eating into each
  // other's edges, especially when jump and paw are pressed together.
  const overlap = await tab.evaluate(() => {
    const controls = Array.from(document.querySelectorAll('.vdc [data-act], .vdc [data-steer]'))
      .map((node) => node.getBoundingClientRect())
      .filter((r) => r.width);
    return controls.some((a, i) =>
      controls
        .slice(i + 1)
        .some(
          (b) =>
            Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
            Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top),
        ),
    );
  });
  assert.equal(overlap, false);
}

test('the estate stays on TV while two touch players visit different streets', { timeout: 150_000 }, async (t) => {
  const { origin } = await launchPartyHarness(t, { gameId, manual: false });
  const { page, issues } = await browserPages(t);
  const tv = await page(850, 478);
  const tracks = new Set();
  let calls = 0;
  tv.on('response', (r) => {
    if (r.ok() && r.url().includes('void-deck-cats/') && r.url().endsWith('.mp3')) tracks.add(r.url().split('/').pop());
  });
  tv.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const scene = JSON.parse(payload).view?.scene;
      if (scene?.cats) calls = Math.max(calls, ...scene.cats.map((c) => c.calls));
    }),
  );
  await tv.goto(origin + '/?party=host&game=' + gameId);
  await tv.locator('.vdc-wall').waitFor();
  const code = await tv.locator('[data-party-code]').textContent();
  const phone = async (name, look, w, h) => {
    const p = await page(w, h, true);
    p.on('request', (r) => {
      if (r.url().endsWith('.mp3')) issues.push('Phone requested music');
    });
    await p.goto(origin + '/?party=join&code=' + code);
    await p.getByLabel('Your name').fill(name);
    await p
      .locator('.party-look')
      .filter({ has: p.getByRole('radio', { name: look, exact: true }) })
      .tap();
    await p.getByRole('button', { name: 'Ready', exact: true }).tap();
    return p;
  };
  const a = await phone('Pip', 'Bolt', 360, 720);
  const b = await phone('Tom', 'Heart', 680, 330);
  await tv.getByText('2 of 16 ready').waitFor();
  await a.locator('.vdc-grip').waitFor();
  assert.equal(await b.locator('.vdc-grip').isVisible(), false);
  await tv.getByRole('button', { name: 'Start', exact: true }).click();
  for (const p of [a, b]) {
    await p.locator('[data-world="3d"]').waitFor();
    assert.equal(await p.locator('.vdc-grip').isVisible(), false);
    await checkControls(p);
  }
  await tv.locator('.vdc-crawl').waitFor();
  const stage = tv.locator('[data-party-canvas]');
  const zoom = async () => Number(await stage.getAttribute('data-zoom'));
  await tv.locator('[data-party-canvas][data-camera="3d"]').waitFor();
  assert.equal(await tv.locator('.vdc-world-tv').isVisible(), true);
  const near = await zoom();
  await a.tap('[data-act=meow]');
  await b.tap('[data-open=map]');
  await b.tap('[data-stop="1"]');
  await a.tap('[data-open=job]');
  await a.tap('[data-hint]');
  await a.locator('.vdc-help').waitFor();
  await a.tap('[data-page=job] [data-open=tricks]');
  await a.locator('[data-page=tricks] li').first().waitFor();
  await a.tap('.vdc-heading [data-close]');
  await a.tap('[data-open=menu]');
  await a.tap('[data-style=book]');
  await a.locator('[data-world=book]').waitFor();
  await b.locator('[data-area]', { hasText: 'Wet market' }).waitFor();
  assert.equal(await a.locator('[data-area]').textContent(), 'Block 328');
  await tv.waitForFunction((k) => Number(document.querySelector('[data-party-canvas]').dataset.zoom) < k * 0.86, near);
  await tv.getByRole('button', { name: 'Show full map' }).click();
  assert.equal(await stage.getAttribute('data-camera'), 'map');
  assert.equal(await tv.locator('.vdc-world-tv').isVisible(), false);
  assert.ok((await zoom()) < near * 0.54);
  await tv.getByRole('button', { name: 'Follow cats' }).click();
  assert.equal(await stage.getAttribute('data-camera'), '3d');
  await tv
    .locator('.vdc-world-tv')
    .evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await tv.locator('[data-camera=book]').waitFor();
  assert.equal(await tv.locator('.vdc-world-tv').count(), 0);
  await a.tap('[data-open=map]');
  await a.getByRole('button', { name: 'Call the cats' }).tap();
  await b.locator('[data-open=map][data-called]').waitFor();
  assert.equal(await b.locator('[data-area]').textContent(), 'Wet market');
  await b.tap('[data-open=map]');
  const join = b.locator('[data-stop="0"][data-called]');
  assert.equal(await join.locator('small').textContent(), 'Join Pip');
  await join.tap();
  await b.locator('[data-area]', { hasText: 'Block 328' }).waitFor();
  await a.tap('[data-open=map]');
  await a.getByRole('button', { name: 'Clear call' }).tap();
  await b.locator('[data-open=map][data-called]').waitFor({ state: 'detached' });
  assert.ok(calls > 0);
  assert.deepEqual([...tracks].sort(), ['call.mp3', 'kopi.mp3']);
  await tv.locator('[data-room-chip] button').hover();
  await tv.locator('[data-card-qr]').waitFor();
  assert.deepEqual(issues, []);
});

test('the standalone game works offline, resumes a walk and survives loss of WebGL', { timeout: 95_000 }, async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'sofa-cats-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const target = join(temp, 'cats.html');
  await promisify(execFile)(process.execPath, ['scripts/build-void-deck-cats.mjs', target]);
  const html = await readFile(target, 'utf8');
  const { page, issues } = await browserPages(t);
  const p = await page(900, 530);
  // The shared audio pipeline has a synthesizer fallback. Check that
  // recordings actually decode even when all network traffic is blocked.
  await p.addInitScript(() => {
    const decode = BaseAudioContext.prototype.decodeAudioData;
    window.clips = [];
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const sample = await decode.apply(this, args);
      window.clips.push(sample.duration);
      return sample;
    };
  });
  const site = 'http://offline.local/';
  await p.route('**/*', (route) => {
    if (route.request().url() === site) return route.fulfill({ contentType: 'text/html', body: html });
    issues.push('Unexpected external asset');
    return route.abort();
  });
  await p.goto(site);
  await p.click('[data-next]');
  await p.click('[data-play]');
  await p.locator('[data-world="3d"]').waitFor();
  await checkControls(p);
  await p.waitForFunction(() => window.clips.length >= 6);
  assert.ok(await p.evaluate(() => window.clips.some((seconds) => seconds > 40)));
  await p.keyboard.press('m');
  await p.keyboard.press('Space');
  await p.keyboard.press('Tab');
  assert.equal(await p.locator('[data-rally]').isVisible(), false);
  await p.click('[data-stop="2"]');
  await p.waitForFunction(() => document.querySelector('[data-area]')?.textContent === 'Angsana Primary');
  await p
    .locator('[data-world]')
    .evaluate((canvas) => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.locator('[data-world=book]').waitFor();
  await p.keyboard.press('Escape');
  assert.equal(await p.isDisabled('[data-style="3d"]'), true);
  await p.uncheck('[data-score]');
  await p.uncheck('[data-fx]');
  await p.reload();
  await p.click('[data-resume]');
  await p.locator('[data-world="3d"]').waitFor();
  assert.equal(await p.locator('[data-area]').textContent(), 'Angsana Primary');
  await p.keyboard.press('h');
  await p.locator('[data-page=job] [data-hint]').waitFor();
  assert.deepEqual(issues, []);
});

// Exercise multi-touch in Chromium. The operating system is allowed to
// keep the viewport upright even while the player holds the phone sideways.
test(
  'the two-thumb controller follows the long edge and keeps touch targets aligned',
  { timeout: 110_000 },
  async (t) => {
    const { origin } = await launchPartyHarness(t, { gameId, manual: false });
    const { page, issues } = await browserPages(t);
    const p = await page(390, 844, true);
    const s = game.createRound([{ id: 'pip', look: 0, name: 'Pip' }], 'ang332');
    await p.goto(origin);
    await p.addStyleTag({ url: origin + '/party/games/void-deck-cats/play.css' });
    await p.evaluate(
      async (view) => {
        const { mountPhone } = await import('/party/games/void-deck-cats/phone.mjs');
        const root = document.createElement('main');
        root.style.cssText = 'position:fixed;inset:0;z-index:9999';
        document.body.append(root);
        window.commands = [];
        window.pad = mountPhone(root, { input: (cmd) => window.commands.push(cmd) });
        window.pad.update(view, true, { round: 1 });
      },
      game.projectForPhone(s, 'pip'),
    );
    await p.locator('[data-world="3d"]').waitFor();
    const actions = () => p.evaluate(() => window.commands.splice(0));
    const touch = await p.context().newCDPSession(p);
    const contacts = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    async function alongLongEdge(turned) {
      await p.waitForFunction((value) => {
        const root = document.querySelector('.vdc');
        const canvas = root.querySelector('[data-world]');
        return (
          root.hasAttribute('data-turned') === value &&
          root.clientWidth > root.clientHeight &&
          canvas.width > canvas.height
        );
      }, turned);
      await checkControls(p);
      const point = async (selector, dx = 0.5, dy = 0.5, id = 2) => {
        const b = await p.locator(selector).boundingBox();
        return { id, x: b.x + b.width * (turned ? 1 - dy : dx), y: b.y + b.height * (turned ? dx : dy) };
      };
      const left = await point('[data-steer]', 0.85, 0.5, 1);
      await actions();
      await contacts('touchStart', left);
      for (const act of ['jump', 'meow', 'paw']) {
        const right = await point('[data-act=' + act + ']');
        await contacts('touchStart', left, right);
        assert.equal(await p.locator('[data-pressed]').getAttribute('data-act'), act);
        await contacts('touchEnd', right);
        assert.equal(await p.locator('[data-pressed]').count(), 0);
      }
      // Keep walking after lifting only the action thumb. The last move
      // must still make it out before the stick itself is released.
      await p.waitForFunction(() => {
        const paw = window.commands.findIndex((c) => c.kind === 'paw');
        return paw >= 0 && window.commands.slice(paw + 1).some((c) => c.kind === 'move' && c.x > 0.95);
      });
      await contacts('touchEnd');
      const list = await actions();
      assert.deepEqual(
        list.filter((c) => c.kind !== 'move').map((c) => c.kind),
        ['jump', 'meow', 'paw'],
      );
      assert.ok(list[0].x > 0.95 && Math.abs(list[0].z) < 0.22, 'right goes right');
      assert.ok(list.at(-1).kind === 'move' && !list.at(-1).x && !list.at(-1).z, 'release stops walking');
      // An OS gesture may cancel both contacts mid-stride, even when
      // the action thumb landed first. A fresh press must still work.
      const right = await point('[data-act=meow]');
      await contacts('touchStart', right);
      await contacts('touchStart', right, left);
      await contacts('touchCancel');
      assert.equal(await p.locator('[data-pressed]').count(), 0);
      const cancelled = await actions();
      assert.deepEqual(
        cancelled.filter((c) => c.kind !== 'move'),
        [{ kind: 'meow' }],
      );
      assert.ok(cancelled.some((c) => c.kind === 'move' && c.x > 0.95));
      assert.ok(cancelled.at(-1).kind === 'move' && !cancelled.at(-1).x && !cancelled.at(-1).z);
      await p.tap('[data-act=meow]');
      assert.deepEqual(await actions(), [{ kind: 'meow' }]);
      const tap = async (...args) => {
        const pos = await point(...args);
        await p.touchscreen.tap(pos.x, pos.y);
      };
      await tap('[data-world]', 0.69, 0.46);
      const [walk] = await actions();
      assert.equal(walk.kind, 'go');
      assert.ok(walk.x > s.cats[0].x);
      await p.tap('[data-open=map]');
      await tap('[data-fold]', 0.73, 0.66);
      const [go] = await actions();
      assert.equal(go.kind, 'go');
      assert.ok(go.x > 3500 && go.z > 1200, JSON.stringify(go));
    }
    await touch.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 47, bottom: 34, left: 0, right: 0 },
    });
    await alongLongEdge(true);
    const stick = await p.locator('[data-steer]').boundingBox();
    const paw = await p.locator('[data-act=paw]').boundingBox();
    assert.ok(stick.y >= 47 && paw.y + paw.height <= 844 - 34, 'thumbs clear the notch and home indicator');
    await p.tap('[data-turn-phone]');
    await p.locator('.vdc:not([data-turned])').waitFor();
    await checkControls(p);
    assert.ok(
      await p.evaluate(() => document.querySelector('.vdc').clientHeight > document.querySelector('.vdc').clientWidth),
    );
    assert.equal(await p.evaluate(() => sessionStorage.getItem('vdc-phone-orientation')), 'portrait');
    await p.tap('[data-turn-phone]');
    await p.locator('.vdc[data-turned]').waitFor();
    await p.tap('[data-open=menu]');
    await p.tap('[data-style=book]');
    await p.locator('[data-world=book]').waitFor();
    await alongLongEdge(true);
    await touch.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 0, bottom: 21, left: 47, right: 47 },
    });
    await p.setViewportSize({ width: 844, height: 390 });
    await alongLongEdge(false);
    await p.setViewportSize({ width: 740, height: 278 });
    await checkControls(p);
    await p.tap('[data-open=menu]');
    const fits = () =>
      p.locator('.vdc-paper').evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight);
    assert.ok(await fits(), 'settings fit with browser bars visible');
    await p.tap('[data-open=how]');
    assert.ok(await fits(), 'pictorial instructions fit');
    await p.tap('.vdc-heading [data-close]');
    await touch.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
    await p.tap('[data-open=map]');
    await p.setViewportSize({ width: 320, height: 568 });
    await p.locator('.vdc[data-turned]').waitFor();
    await p.tap('[data-stop="1"]');
    assert.equal((await actions()).at(-1).kind, 'go');
    await p.evaluate(() => window.pad.dispose());
    assert.deepEqual(issues, []);
  },
);

test('a full room can lose the TV and turn a phone without losing the open map', { timeout: 88_000 }, async (t) => {
  const lan = await launchPartyHarness(t, { gameId, manual: false });
  const host = await lan.create();
  for (let look = 1; look < game.maxPlayers; look++) {
    const peer = await lan.connect(await lan.join(host.code, look));
    peer.send({ type: 'ready', value: true });
  }
  const { page, issues } = await browserPages(t);
  const p = await page(390, 844, true);
  const sent = [];
  p.on('websocket', (ws) =>
    ws.on('framesent', ({ payload }) => {
      const msg = JSON.parse(payload);
      if (msg.type === 'input') sent.push(msg.input);
    }),
  );
  await p.goto(lan.origin + '/?party=join&code=' + host.code);
  await p.getByLabel('Your name').fill('Pip');
  await p.getByRole('button', { name: 'Ready', exact: true }).tap();
  await p.getByRole('button', { name: 'Not ready', exact: true }).waitFor();
  const tv = await lan.connect(host);
  assert.equal(tv.view.players.filter((c) => c.ready).length, game.maxPlayers);
  tv.send({ type: 'start', round: 0 });
  await p.locator('.vdc[data-turned] [data-act=jump]:enabled').waitFor();
  assert.equal(tv.view.scene.cats.length, game.maxPlayers);
  await p.tap('[data-open=map]');
  const canal = p.locator('[data-stop="5"]');
  await canal.waitFor();
  await tv.disconnect();
  await p.locator('[data-fold][aria-disabled=true]').waitFor();
  assert.ok(await canal.isDisabled());
  assert.ok(await p.locator('[data-rally]').isDisabled());
  await p.setViewportSize({ width: 844, height: 390 });
  await p.locator('.vdc:not([data-turned]) [data-fold]').waitFor();
  // A tap in the picture must not dismiss it while the room is paused.
  const rect = await p.locator('[data-fold]').boundingBox();
  await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
  assert.ok(await canal.isVisible());
  await lan.connect(host);
  await p.locator('[data-stop="5"]:enabled').waitFor();
  assert.deepEqual(sent, []);
  await canal.tap();
  await p.locator('[data-area]', { hasText: 'Otter canal' }).waitFor();
  assert.deepEqual(
    sent.map((m) => m.kind),
    ['go'],
  );
  assert.deepEqual(issues, []);
});

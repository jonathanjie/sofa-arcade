import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { launchPartyHarness } from './harness.mjs';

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
  await tv.getByRole('button', { name: 'Start', exact: true }).click();
  for (const p of [a, b]) {
    await p.locator('[data-world="3d"]').waitFor();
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

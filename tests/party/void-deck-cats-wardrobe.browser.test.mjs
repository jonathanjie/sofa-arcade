import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { launchPartyHarness } from './harness.mjs';

const gameId = 'void-deck-cats';

async function checkThumbs(tab) {
  const misses = await tab.locator('.vdc-wardrobe').evaluate((picker) => {
    const surface = picker.closest('form') ?? picker;
    const wrong = [];
    for (const item of surface.querySelectorAll('button')) {
      const { left, top, right, bottom, width, height } = item.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      if (
        left < 0 ||
        top < 0 ||
        right > innerWidth + 1 ||
        bottom > innerHeight + 1 ||
        width < 40 ||
        height < 40 ||
        !item.contains(hit)
      ) {
        wrong.push(item.getAttribute('aria-label') || item.textContent);
      }
    }
    return wrong;
  });
  assert.deepEqual(misses, [], 'controls clear the preview, viewport edges and one another');
}

test(
  'two touch phones can wear matching cats, keep separate collars and redress without WebGL',
  { timeout: 45_000 },
  async (t) => {
    const lan = await launchPartyHarness(t, { gameId, manual: false });
    const room = await lan.create();
    const tv = await lan.connect(room);
    const browser = await chromium.launch({
      executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE,
      args: ['--disable-webgl'],
    });
    t.after(() => browser.close());
    const issues = [];
    const url = (code) => lan.origin + '/?party=join&code=' + code;
    const landing = (style) => '.vdc-landing[data-style="' + style + '"]';
    const sheet = '.vdc-wardrobe';
    const choose = async (tab, part, n) => {
      await tab.locator(sheet + ' [data-part="' + part + '"]').tap();
      const choice = tab.locator(sheet + ' [data-choice="' + n + '"]');
      await choice.tap();
      assert.equal(await choice.getAttribute('aria-pressed'), 'true');
    };
    const join = async (name, width, height) => {
      const tab = await browser.newPage({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
        reducedMotion: 'reduce',
      });
      tab.setDefaultTimeout(8500);
      tab.on('pageerror', (e) => issues.push(e.message));
      tab.on('request', (request) => {
        if (request.url().endsWith('.mp3')) issues.push('phone requested audio');
      });
      await tab.goto(url(room.code));
      await tab.getByLabel('Your name').fill(name);
      await tab.locator(sheet + ' [data-print]').waitFor();
      assert.ok(await tab.locator(sheet + ' [data-glass]').isHidden());
      assert.equal(await tab.locator('.party-look input:checked').inputValue(), '0');
      assert.equal(await tab.locator(sheet + ' [data-choice]').count(), 8);
      await tab.locator(landing('04')).waitFor();
      assert.match(await tab.locator(sheet + ' output').textContent(), /Domestic Shorthair.*Hibiscus/);
      await choose(tab, 'breed', 1);
      await choose(tab, 'accessory', 0);
      await choose(tab, 'accessory', 7);
      await tab.locator(landing('17')).waitFor();
      assert.match(await tab.locator(sheet + ' output').textContent(), /Singapura.*Round glasses/);
      await checkThumbs(tab);
      const drawn = await tab.locator(sheet + ' [data-print]').evaluate((canvas) => {
        const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        return new Set(new Uint32Array(pixels.data.buffer)).size;
      });
      assert.ok(drawn > 50, 'printed preview is painted');
      return tab;
    };
    const getReady = async (tab) => {
      await tab.getByRole('button', { name: 'Ready', exact: true }).tap();
      await tab.locator('[data-dress]').waitFor();
      await tab.getByText('Ready for the TV', { exact: true }).waitFor();
      assert.equal(await tab.locator(sheet).count(), 0);
    };
    const player = (name) => tv.view.players.find((p) => p.name === name);
    const waitForOutfit = async (name, style) => {
      const deadline = Date.now() + 6000;
      while (!player(name)?.ready || player(name)?.style !== style) {
        assert.ok(Date.now() < deadline, 'waiting for ' + name + ' to wear ' + style + ' on the TV');
        await new Promise((done) => setTimeout(done, 40));
      }
    };

    // Both see an empty room. The second still has the now-taken badge
    // selected when she taps Ready, and only taps it once.
    const [pip, kay] = await Promise.all([join('Pip', 320, 568), join('Kay', 568, 320)]);
    await getReady(pip);
    await waitForOutfit('Pip', '17');
    const replies = [];
    kay.on('response', (reply) => {
      if (reply.url().endsWith('/join')) replies.push(reply.status());
    });
    await getReady(kay);
    await waitForOutfit('Kay', '17');
    assert.deepEqual(replies, [201], 'a simultaneous request takes the next collar on the first try');
    assert.equal(tv.view.players.length, 2);
    assert.equal(player('Pip').look, 0);
    assert.equal(player('Kay').look, 1);
    const id = player('Kay').id;
    await kay.tap('[data-dress]');
    await kay.locator('dialog ' + landing('17')).waitFor();
    await checkThumbs(kay);
    assert.match(await kay.locator(landing('17')).getAttribute('aria-label'), /Heart/);
    const accessories = async (style) => {
      const pressed = await kay
        .locator(sheet + ' [data-choice][aria-pressed=true]')
        .evaluateAll((items) => items.map((item) => item.dataset.choice).join(''));
      assert.equal(pressed, style.slice(1), 'only the worn accessories are pressed');
      assert.equal(await kay.locator('.vdc-landing').getAttribute('data-style'), style);
    };
    const wear = async (n, style) => {
      await kay.tap(sheet + ' [data-choice="' + n + '"]');
      await accessories(style);
    };
    // A neck item goes before glasses, even if the glasses went on first.
    await kay.tap('[data-part=accessory]');
    // Reduced motion holds the pose still so each item has to change the
    // actual drawing, even when it is underneath two other accessories.
    const print = () => kay.locator(sheet + ' [data-print]').evaluate((canvas) => canvas.toDataURL());
    const outfits = new Set([await print()]);
    for (const [item, style] of [
      [2, '127'],
      [4, '1247'],
      [6, '1267'],
      [2, '167'],
      [7, '16'],
      [0, '10'],
    ]) {
      await wear(item, style);
      const drawing = await print();
      assert.ok(!outfits.has(drawing), 'printed preview shows the change to ' + style);
      outfits.add(drawing);
    }
    await kay.tap('[data-random]');
    assert.notEqual(await kay.locator('.vdc-landing').getAttribute('data-style'), '10');
    await choose(kay, 'breed', 1);
    await choose(kay, 'accessory', 0);
    await accessories('10');
    await wear(2, '12');
    await wear(7, '127');
    await wear(5, '1257');
    // Changing breeds keeps all three slots. The bell replaces the scarf.
    await choose(kay, 'breed', 6);
    await kay.tap('[data-part=accessory]');
    await accessories('6257');
    await wear(1, '6157');
    assert.match(
      await kay.locator(sheet + ' output').textContent(),
      /Maine Coon.*Jingle bell.*Pandan leaf.*Round glasses/,
    );
    assert.equal(await kay.locator(sheet + ' output canvas').count(), 3);
    await checkThumbs(kay);
    await kay.tap('[data-done]');
    await waitForOutfit('Kay', '6157');
    assert.equal(player('Pip').style, '17');
    await kay.reload();
    await kay.tap('[data-dress]');
    await kay.locator('dialog ' + landing('6157')).waitFor();
    await kay.tap('[data-part=accessory]');
    await accessories('6157');
    await kay.setViewportSize({ width: 320, height: 568 });
    await checkThumbs(kay);
    assert.equal(player('Kay').id, id);
    assert.equal(tv.view.players.length, 2);
    await kay.tap('[data-done]');

    // This game has a different wardrobe. The cats' outfits should
    // disappear from the room, then return from each phone's own choice.
    tv.send({ type: 'select', round: 0, gameId: 'nobody-got-past-us' });
    await Promise.all([pip, kay].map((tab) => tab.locator('.party-phone[data-game="nobody-got-past-us"]').waitFor()));
    assert.ok(tv.view.players.every((p) => !p.style));
    tv.send({ type: 'select', round: 0, gameId });
    await Promise.all([waitForOutfit('Kay', '6157'), waitForOutfit('Pip', '17')]);
    assert.equal(player('Kay').look, 1);

    // A second room has no server copy of the player's clothes.
    const next = await lan.create();
    await kay.goto(url(next.code));
    await kay.locator('[data-maker] ' + landing('6157')).waitFor();
    assert.equal(await kay.locator('.party-look input:checked').inputValue(), '0');
    const host = await lan.connect(next);
    await kay.getByLabel('Your name').fill('Kay');
    await getReady(kay);
    host.send({ type: 'start', round: 0 });
    await kay.locator('[data-world=book]').waitFor();
    assert.equal(host.view.scene.cats[0].style, '6157');
    assert.deepEqual(issues, []);
  },
);

test('a lost 3D preview keeps the same cat and the printed one can still turn', { timeout: 40_000 }, async (t) => {
  const lan = await launchPartyHarness(t, { gameId, manual: false });
  const room = await lan.create();
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const issues = [];
  phone.on('pageerror', (e) => issues.push(e.message));
  await phone.goto(lan.origin + '/?party=join&code=' + room.code);
  await phone.locator('[data-glass]').waitFor();
  await phone.tap('[data-choice="2"]');
  await phone.tap('[data-part=accessory]');
  await phone.tap('[data-choice="5"]');
  await phone.tap('[data-choice="7"]');
  await phone.tap('[data-choice="2"]');
  const cat = phone.locator('.vdc-landing[data-style="2257"]');
  await cat.locator('[data-glass]').evaluate((canvas) => {
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  const paper = cat.locator('[data-print]');
  await paper.waitFor();
  assert.ok(await cat.locator('[data-glass]').isHidden());
  await checkThumbs(phone);

  // With reduced motion enabled the cat only moves in response to the player.
  const image = () => paper.evaluate((canvas) => canvas.toDataURL());
  const before = await image();
  const box = await cat.boundingBox();
  const y = box.y + box.height / 2;
  await phone.mouse.move(box.x + box.width / 3, y);
  await phone.mouse.down();
  await phone.mouse.move(box.x + box.width * 0.7, y, { steps: 3 });
  await phone.mouse.up();
  assert.ok((await image()) !== before, 'dragging the preview still turns the cat');
  await phone.tap('[data-choice="3"]');
  await phone.locator('.vdc-landing[data-style="2357"] [data-print]').waitFor();
  assert.deepEqual(issues, []);
});

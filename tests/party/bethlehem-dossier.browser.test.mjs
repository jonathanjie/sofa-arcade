import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { launchPartyHarness } from './harness.mjs';

test('a TV and two phones start the night, walk sideways or upright, and open an activity', { timeout: 110_000 }, async t => {
  const fixture = await launchPartyHarness(t, { gameId: 'bethlehem-dossier', manual: false });
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const issues = [];
  const packets = [];
  async function page(options, name) {
    const tab = await (await browser.newContext(options)).newPage();
    tab.setDefaultTimeout(12_000);
    tab.on('console', message => { if (message.type() === 'error') issues.push(`${name}: ${message.text()}`); });
    tab.on('pageerror', error => issues.push(`${name}: ${error.message}`));
    if (name !== 'TV') tab.on('websocket', socket => socket.on('framereceived', ({ payload }) => packets.push(payload.length)));
    return tab;
  }
  // Software rendering is slow, so the test keeps the TV small.
  const tv = await page({ viewport: { width: 640, height: 360 } }, 'TV');
  await tv.goto(`${fixture.origin}/?party=host&game=bethlehem-dossier`);
  await tv.locator('.party-lobby-scene canvas').waitFor();
  // The settings open over the lobby, so every box in them takes a click.
  await tv.locator('.party-settings summary').click();
  for (const label of ['Music', 'Sound effects', 'Reduce motion']) {
    const box = tv.getByRole('checkbox', { name: label });
    const before = await box.isChecked();
    for (const on of [!before, before]) {
      await box.click({ timeout: 4_000 });
      assert.equal(await box.isChecked(), on, label);
    }
  }
  await tv.locator('.party-settings summary').click();
  const code = await tv.locator('[data-party-code]').textContent();
  const phones = [];
  for (const [name, width, height] of [['Jon', 568, 320], ['Lydia', 320, 568]]) {
    const phone = await page({ viewport: { width, height }, hasTouch: true, isMobile: true }, name);
    await phone.goto(`${fixture.origin}/?party=join&code=${code}`);
    await phone.getByLabel('Your name').fill(name);
    // One clerk to build, piece by piece, rather than a row of people to choose from.
    await phone.getByRole('button', { name: name === 'Jon' ? 'Bolt' : 'Heart', exact: true }).click();
    await phone.getByRole('button', { name: 'Hair', exact: true }).click();
    await phone.getByRole('button', { name: 'Braids', exact: true }).click();
    assert.equal(await phone.getByText('Pick your look').isVisible(), false);
    // Nothing to scroll to, and no way out to the shelf by mistake.
    const outside = await phone.evaluate(() => [...document.querySelectorAll('button, input, a')].filter(node => {
      const box = node.getBoundingClientRect();
      return node.checkVisibility() && box.width && (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1);
    }).map(node => node.getAttribute('aria-label') ?? node.textContent));
    assert.deepEqual(outside, []);
    assert.equal(await phone.getByRole('link').count(), 0);
    await phone.getByRole('button', { name: 'Ready', exact: true }).click();
    phones.push(phone);
  }
  await tv.getByText('2 of 16 ready').waitFor();
  assert.deepEqual(await phones[0].evaluate(() => localStorage.getItem('sofa-night-clerk')[2]), '4');
  await tv.getByRole('button', { name: 'Start', exact: true }).click();

  await tv.getByText('Herod has heard').waitFor();
  assert.equal(await tv.locator('.nc-comic img').evaluate(image => image.complete && image.naturalWidth > 0), true);
  for (const line of ['You break the red seal', 'Get out of the palace tonight']) {
    await phones[0].waitForTimeout(800);
    await phones[0].getByRole('button', { name: 'Next page' }).click();
    await tv.getByText(line).waitFor();
  }
  await phones[0].waitForTimeout(800);
  await phones[0].getByRole('button', { name: 'Next page' }).click();
  await tv.getByRole('heading', { name: 'Open the great door before dawn' }).waitFor();
  assert.equal(await phones[0].locator('.nc-phone').getAttribute('data-turned'), null);
  assert.equal(await phones[1].locator('.nc-phone').getAttribute('data-turned'), '');

  // Walk the upright phone's clerk up the screen to the scrolls. Its page lies on its side, so "up" is to the glass's right.
  const pad = await phones[1].locator('.nc-stick').boundingBox();
  const middle = [pad.x + pad.width / 2, pad.y + pad.height / 2];
  const search = phones[1].getByRole('button', { name: 'Search the scrolls' });
  // Walk in short steps, so a slow machine does not carry the clerk past the shelves.
  for (let steps = 0; steps < 30 && !await search.isVisible(); steps++) {
    await phones[1].mouse.move(...middle);
    await phones[1].mouse.down();
    await phones[1].mouse.move(middle[0] + 60, middle[1] - 12);
    await phones[1].waitForTimeout(150);
    await phones[1].mouse.up();
    await phones[1].waitForTimeout(250);
  }
  // Software rendering can take many seconds to draw the first close-up, and can swallow a tap.
  const away = phones[1].getByRole('button', { name: 'Step away' });
  for (let taps = 0; taps < 3 && !await away.isVisible(); taps++) {
    if (await search.isVisible()) await search.dispatchEvent('pointerdown', {}, { timeout: 2_000 }).catch(() => {});
    await away.waitFor({ timeout: 15_000 }).catch(() => {});
  }
  await away.waitFor();
  await tv.locator('.nc-clerk i[data-badge="archive"]').waitFor();
  await phones[1].getByRole('button', { name: 'Step away' }).click();
  await tv.locator('.nc-clerk i[data-badge="archive"]').waitFor({ state: 'detached' });

  assert.ok(Math.max(...packets) <= 3_072 + 200, `largest phone packet ${Math.max(...packets)}`);
  assert.deepEqual(issues, []);
});

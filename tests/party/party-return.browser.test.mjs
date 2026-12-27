import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { startLanServer } from '../../server/lan.mjs';

test('a room survives closed pages and a host restart, and phones find it without a code', { timeout: 110_000 }, async t => {
  const folder = await mkdtemp(path.join(tmpdir(), 'sofa-party-'));
  const databasePath = path.join(folder, 'rooms.sqlite');
  let host = await startLanServer({ host: '127.0.0.1', port: 0, databasePath });
  const { port, origin } = host;
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(async () => { await browser.close(); await host.close(); await rm(folder, { recursive: true, force: true }); });
  const phoneOptions = { viewport: { width: 568, height: 320 }, screen: { width: 320, height: 568 }, hasTouch: true, isMobile: true };
  const [tvBrowser, jon, lydia] = await Promise.all([
    browser.newContext({ viewport: { width: 640, height: 360 } }), browser.newContext(phoneOptions), browser.newContext(phoneOptions),
  ]);
  for (const context of [tvBrowser, jon, lydia]) context.setDefaultTimeout(20_000);

  let tv = await tvBrowser.newPage();
  await tv.goto(`${origin}/?party=host&game=bethlehem-dossier`);
  const code = await tv.locator('[data-party-code]').textContent();

  // The bare address is enough on a phone.
  let phone = await jon.newPage();
  await phone.goto(origin);
  await phone.getByLabel('Your name').fill('Jon');
  assert.equal(new URL(phone.url()).searchParams.get('code'), code);
  await phone.getByRole('button', { name: 'Ready', exact: true }).click();
  await tv.getByText('1 of 16 ready').waitFor();
  await tv.getByRole('button', { name: 'Start', exact: true }).click();
  const room = tv.getByRole('button', { name: `Join ${code}` });
  await room.waitFor();
  const card = tv.locator('.party-room-card');
  assert.equal(await card.isVisible(), false);
  await room.hover();
  assert.equal(await card.locator('svg').isVisible(), true);
  await tv.mouse.move(5, 300);
  await card.waitFor({ state: 'hidden' });
  await room.click();
  await tv.mouse.move(5, 300);
  assert.equal(await card.isVisible(), true, 'a click keeps the code up');
  await tv.keyboard.press('Escape');
  await card.waitFor({ state: 'hidden' });
  await tv.getByText('Wise men arrive in Jerusalem.').waitFor();

  // Quit everything, as an app update does.
  await tv.close();
  await phone.close();
  await host.close();
  host = await startLanServer({ host: '127.0.0.1', port, databasePath });
  tv = await tvBrowser.newPage();
  await tv.goto(origin);
  await tv.waitForURL(`**/?party=host&code=${code}`);
  await tv.getByText('Waiting for the phones to come back').waitFor();
  await tv.waitForTimeout(5_000); // The closed page may still have held its seat.
  phone = await jon.newPage();
  await phone.goto(origin);
  await phone.locator('.nc-phone').waitFor();
  await tv.getByText('Waiting for the phones to come back').waitFor({ state: 'hidden' });

  // A guest who arrives late scans the code and is in the palace.
  const guest = await lydia.newPage();
  await guest.goto(`${origin}/?party=join&code=${code}`);
  await guest.getByLabel('Your name').fill('Lydia');
  await guest.getByRole('button', { name: 'Ready', exact: true }).click();
  await guest.locator('.nc-phone').waitFor();
});

test('a slow phone loads just its game and follows the latest TV selection', { timeout: 65_000 }, async t => {
  const host = await startLanServer({ host: '127.0.0.1', port: 0, databasePath: ':memory:' });
  t.after(() => host.close());
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const tv = await browser.newPage();
  const phone = await browser.newPage({ viewport: { width: 375, height: 700 }, isMobile: true, hasTouch: true });
  const issues = [];
  for (const tab of [tv, phone]) {
    tab.setDefaultTimeout(15_000);
    tab.on('pageerror', error => issues.push(error.message));
    tab.on('console', message => { if (message.type() === 'error') issues.push(message.text()); });
  }
  const games = new Set();
  phone.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (['/app.js', '/engine.mjs', '/assets/qrcode.js', '/audio.js'].includes(path)) issues.push(path);
    const folder = path.match(/^\/party\/games\/([^/]+)\//);
    if (folder) games.add(folder[1]);
  });
  await tv.goto(host.origin + '/?party=host&game=tap-race');
  const code = await tv.locator('[data-party-code]').textContent();
  await phone.goto(host.origin + '/?party=join&code=' + code);
  await phone.getByLabel('Your name').fill('Jon');
  await phone.getByRole('button', { name: 'Ready', exact: true }).tap();
  await phone.locator('main[data-game="tap-race"] [data-ready]').waitFor();
  assert.deepEqual([...games], ['tap-race']);

  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  await phone.route('**/snack-stack/phone.mjs', async route => {
    await blocked;
    await route.continue();
  });
  const menu = tv.locator('.party-next-game select');
  const requested = phone.waitForRequest('**/snack-stack/phone.mjs');
  try {
    await menu.selectOption('snack-stack');
    await requested;
    await phone.locator('[data-ready]').waitFor({ state: 'hidden' });
    await menu.selectOption('tap-race');
    await phone.locator('main[data-game="tap-race"] [data-ready]').waitFor();
  } finally {
    release();
  }
  // Wait for the delayed import to complete. It must not change the display.
  await phone.waitForFunction(async () => (await import('/party/games/registry.mjs')).partyGameView('snack-stack') !== undefined);
  assert.equal(await phone.locator('main').getAttribute('data-game'), 'tap-race');
  await menu.selectOption('snack-stack');
  await phone.locator('main[data-game="snack-stack"] [data-ready]').waitFor();
  await phone.reload();
  await phone.locator('main[data-game="snack-stack"] [data-ready]').waitFor();
  assert.deepEqual([...games].sort(), ['snack-stack', 'tap-race']);

  const absent = await tv.evaluate(async () => {
    const { GAME_CATALOG } = await import('/games/catalog.mjs?v=6');
    const { loadPartyGame } = await import('/party/games/registry.mjs');
    const missing = [];
    for (const { category, id } of GAME_CATALOG) {
      if (category !== 'party') continue;
      const game = await loadPartyGame(id);
      if (typeof game.mountTv !== 'function' || typeof game.mountPhone !== 'function') missing.push(id);
    }
    return missing;
  });
  assert.deepEqual(absent, []);
  assert.deepEqual(issues, []);
});

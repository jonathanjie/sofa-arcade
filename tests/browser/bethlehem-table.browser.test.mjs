import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startLanServer } from '../../server/lan.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const item = (page, action, id) => page.locator(`button[data-action="${action}"][data-item="${id}"]`);
const skip = tv => button(tv, /^Skip$/i).click();

async function checkLayout(tv, phones) {
  for (const page of [tv, ...phones]) {
    const { x, y } = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }));
    assert.ok(x <= 0, `${page.viewportSize().width}px screen overflows horizontally by ${x}px`);
    if (page === tv) assert.ok(y <= 0, `TV runs ${y}px below the fold`);
  }
}

async function openTable(t, count, leaseNow) {
  const host = await startLanServer({ host: '127.0.0.1', port: 0, databasePath: ':memory:', leaseNow });
  const errors = [];
  let browser;
  t.after(async () => {
    await browser?.close();
    await host.close();
    assert.deepEqual(errors, []);
  });
  browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE });
  async function screen(width, height, phone = false) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: phone, hasTouch: phone });
    page.setDefaultTimeout(12_000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 500) errors.push(response.status() + ' ' + new URL(response.url()).pathname);
    });
    return page;
  }

  const tv = await screen(1280, 720);
  await tv.goto(host.origin + '/?dossier=host');
  const shared = button(tv, 'Shared table');
  assert.equal(await shared.getAttribute('aria-pressed'), 'false');
  await shared.click();
  await tv.getByRole('button', { name: 'Shared table', pressed: true }).waitFor();
  const url = new URL(await tv.getByRole('link', { name: 'Open phone link' }).getAttribute('href'));
  const names = ['Mira', 'Eli', 'Jo', 'Noor', 'Ada', 'Grace', 'Sam', 'Priya',
    'Lucy', 'Rose', 'Will', 'Thea', 'Cam', 'Rachel', 'Jules', 'Ivy'];
  const sizes = [[320, 568], [390, 844], [360, 780], [430, 932]];
  // Load all phone bundles cold at once, as when the TV first shows its QR code.
  const phones = await Promise.all(Array.from({ length: count }, (_, i) => screen(...sizes[i % sizes.length], true)));
  await Promise.all(phones.map(async (phone, i) => {
    await phone.goto(host.origin + url.pathname + url.search);
    await phone.getByLabel('Clerk Name').fill(names[i]);
  }));
  // Seat in a fixed order to exercise the seventh and final seats by name.
  for (const [i, phone] of phones.entries()) {
    await button(phone, /^Sit down$/i).tap();
    await tv.getByText(names[i], { exact: true }).first().waitFor();
  }
  await checkLayout(tv, phones);
  await button(tv, /open the dossier/i).click();
  for (const page of [tv, ...phones]) await page.getByAltText('The Eastern Riders').waitFor();
  await skip(tv);
  for (const phone of phones) await item(phone, 'take', 'gate').waitFor();
  await checkLayout(tv, phones);
  return { tv, phones };
}

// Use the public index when the phone is looking at a clue. Changing a
// full hand must be an explicit swap, even for the solo clerk.
async function take(phone, id) {
  const claim = item(phone, 'take', id).or(item(phone, 'swap', id));
  const index = button(phone, 'Table');
  await index.or(claim).first().waitFor();
  if (!await claim.isVisible()) await index.tap();
  await claim.tap();
  await item(phone, 'return', id).waitFor();
}

async function openLedgers({ tv, phones }) {
  const [gate, wax = gate] = phones;
  await take(gate, 'gate');
  if (wax !== gate) {
    await take(wax, 'wax');
    assert.equal(await wax.getByRole('heading', { name: 'Gate watch' }).count(), 0);
  }
  for (const id of ['DISP-53', 'DISP-68']) await button(gate, id).tap();
  await button(gate, 'File Gate Report').tap();
  await gate.getByText(/Gate report filed/i).first().waitFor();
  if (wax === gate) await take(wax, 'wax');
  for (const id of ['DISP-41', 'DISP-53']) await button(wax, id).tap();
  await button(wax, 'File Wax Report').tap();
  await tv.getByText('Astrolabe Offset', { exact: true }).waitFor();
  for (const phone of phones) await item(phone, 'take', 'log').waitFor();
  await checkLayout(tv, phones);
}

async function log(phone, code, ledger) {
  await phone.getByRole('combobox').selectOption(code);
  await button(phone, 'Log').tap();
  if (ledger !== 'D') await phone.locator(`[data-logged="${ledger}"]`).first().waitFor();
}

test('one shared phone can complete both reports, all four instruments, drums, crossing and letters', { timeout: 100_000 }, async t => {
  const table = await openTable(t, 1);
  const { phones: [phone] } = table;
  await openLedgers(table);

  // The four reference slips can be read and passed independently of the ledgers.
  for (const id of ['witness', 'hours', 'survey', 'tariff']) {
    await take(phone, id);
    const pin = phone.locator(`button[data-note="${id}"]`);
    await pin.waitFor();
    if (id === 'tariff') {
      await pin.tap();
      await phone.getByText('Shared notes · 1').waitFor();
      assert.ok(await pin.isDisabled());
    }
  }
  await finishCase(table);
});

// The same actions must work end to end with a single reader and a
// full register. On a full table four readers already hold the ledgers
// and must get the tools from four other phones with their consent.
async function finishCase({ tv, phones }) {
  const solo = phones.length === 1;
  const at = index => phones[solo ? 0 : index];
  async function pair(reader, page, tool, owner) {
    if (solo) {
      await take(reader, page);
      await take(reader, tool);
    } else {
      await item(reader, 'ask', tool).tap();
      await item(owner, 'accept', tool).tap();
      await item(reader, 'return', tool).waitFor();
    }
  }
  const [census, chart, gate, manifest] = [at(0), at(1), phones.at(-1), at(2)];
  await pair(census, 'census', 'abacus', at(3));
  for (const value of [8, 6]) {
    await button(census, /increase exchange rate/i).tap();
    await census.getByText(`24 denarii = ${value} shekels`, { exact: true }).waitFor();
  }
  await log(census, 'F-47', 'A');
  await pair(chart, 'chart', 'astrolabe', at(4));
  for (let n = 1; n <= 5; n++) {
    await button(chart, /\+15° CW/i).tap();
    await tv.getByText(n * 15 + '°', { exact: true }).first().waitFor();
  }
  await log(chart, 'B-31', 'B');
  await pair(gate, 'log', 'lamp', at(6));
  await button(gate, /pin lamp open/i).tap();
  await button(gate, 'Mark Hora VIII').tap();
  await log(gate, 'CAVE-06', 'C');
  await pair(manifest, 'manifest', 'scales', at(5));
  for (let i = 0; i < 3; i++) await button(manifest, /crack wax seal/i).tap();
  await button(manifest, 'Weigh CHEST-5').tap();
  for (const mass of ['+10m', '+10m', '−1m']) await button(manifest, mass).tap();
  await log(manifest, 'F-13', 'D');
  await skip(tv);

  for (const [i, turns] of [-3, 1, -4, 3].entries()) {
    const phone = at(7 + i);
    const ring = 'ABCD'[i];
    await take(phone, 'ring' + i);
    assert.equal(await button(phone, 'Increase Ring ' + 'BCDA'[i]).isDisabled(), true);
    for (let j = 1; j <= Math.abs(turns); j++) {
      await button(phone, (turns < 0 ? 'Decrease' : 'Increase') + ' Ring ' + ring).tap();
      await tv.getByText(`Ring ${ring} reads ${(10 + Math.sign(turns) * j) % 10}`, { exact: true }).waitFor();
    }
  }
  await checkLayout(tv, phones);
  await button(at(10), /break red seal.*seize child/i).tap();
  await skip(tv);
  const [navigator, signal, provisions, reader] = [at(11), at(12), at(13), at(14)];
  await take(navigator, 'pencil');
  const trail = ['N0'];
  for (const step of ['N3', 'N5', 'N8', 'N9']) {
    await button(navigator, new RegExp('^' + step + ' ')).tap();
    trail.push(step);
    await navigator.getByText('Plotted: ' + trail.join(' → ') + ' (').waitFor();
  }
  await button(navigator, /send escape route/i).tap();
  await navigator.getByText(/route locked/i).first().waitFor();
  await take(signal, 'signal');
  await signal.getByLabel('Return road').selectOption('RD-3');
  await button(signal, /Amber/).tap();
  await signal.getByPlaceholder('2 digits').fill('13');
  await button(signal, /light ridge beacon/i).tap();
  await skip(tv);
  await take(provisions, 'provisions');
  for (const [name, amount] of [['Gold (Net)', '34'], ['Frankincense', '13'], ['Myrrh (Net)', '26']]) {
    await provisions.getByRole('spinbutton', { name, exact: true }).fill(amount);
  }
  await button(provisions, /open border crossing/i).tap();
  await button(tv, /next plate/i).click();
  await tv.getByRole('heading', { name: 'The path through the reeds' }).waitFor();
  for (const participant of phones) {
    const packet = button(participant, /^Open letter from/);
    await packet.first().waitFor();
    assert.equal(await packet.count(), 6);
  }
  const letters = button(reader, /^Open letter from/);
  for (const letter of await letters.all()) {
    await letter.tap();
    await button(reader, /^Fold letter/i).tap();
  }
  await reader.getByText('6 of 6 read').waitFor();
  await button(tv, /story & history/i).click();
  await tv.getByText('CLOSED', { exact: true }).waitFor();
  await checkLayout(tv, phones);
}

test('a request needs consent and handing back the lamp keeps the work', { timeout: 80_000 }, async t => {
  let elapsed = 0;
  const table = await openTable(t, 2, () => elapsed);
  const { tv, phones: [mira, eli] } = table;
  await openLedgers(table);
  await take(mira, 'witness');
  await take(eli, 'lamp');
  await mira.getByText(/We kept watch on the east ridge/i).waitFor();
  assert.equal(await eli.getByText(/We kept watch on the east ridge/i).count(), 0);
  await mira.locator('button[data-note="witness"]').tap();
  await eli.getByText('Shared notes · 1').tap();
  await eli.getByText(/Amos saw the flash/).waitFor();
  await take(mira, 'log');
  await item(eli, 'ask', 'log').waitFor();
  assert.equal(await mira.locator('button[data-note="witness"]').count(), 0);
  assert.equal(await eli.getByText(/Empty cedar chests/).count(), 0);
  await item(mira, 'ask', 'lamp').tap();
  await item(eli, 'decline', 'lamp').tap();
  await item(mira, 'cancel', 'lamp').waitFor({ state: 'hidden' });
  assert.ok(await item(eli, 'return', 'lamp').isVisible());

  await item(eli, 'offer', 'lamp').tap();
  await button(eli, 'Offer to Mira').tap();
  await item(mira, 'accept', 'lamp').tap();
  await button(mira, /pin lamp open/i).tap();
  await mira.locator('button[data-note="customs"]').tap();
  await eli.getByText(/Empty cedar chests/).waitFor();
  await tv.getByText(/Customs rule/).first().waitFor();
  await button(mira, 'Mark Hora VIII').tap();
  await item(eli, 'ask', 'lamp').tap();
  await item(mira, 'accept', 'lamp').tap();
  await item(eli, 'return', 'lamp').waitFor();

  // Chromium suspends a background page. The host can recall its item
  // without waiting for the phone to wake up.
  const cdp = await eli.context().newCDPSession(eli);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await tv.keyboard.press('h');
  const controls = tv.getByRole('dialog', { name: 'Host Controls' });
  await button(controls, 'Recall Oil lamp').click();
  await button(controls, 'Return to table').click();
  await item(mira, 'take', 'lamp').waitFor();
  if (await controls.isVisible()) await tv.keyboard.press('Escape');
  await take(mira, 'lamp');
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await item(eli, 'ask', 'lamp').waitFor();
  assert.equal(await item(eli, 'return', 'lamp').count(), 0);
  await log(mira, 'CAVE-06', 'C');
  await eli.locator('[data-logged="C"]').first().waitFor();

  // A second sleep runs through the entire grace period. Advance only the
  // lease clock, leaving browser and game clocks on real time.
  const background = await mira.context().newCDPSession(mira);
  await background.send('Page.setWebLifecycleState', { state: 'frozen' });
  elapsed += 31_000;
  for (const id of ['log', 'lamp']) await item(eli, 'take', id).waitFor();
  await take(eli, 'lamp');
  await background.send('Page.setWebLifecycleState', { state: 'active' });
  await item(mira, 'ask', 'lamp').waitFor();
  await item(mira, 'take', 'log').waitFor();
  await mira.locator('[data-logged="C"]').first().waitFor();
});

async function checkLargeTable(t, size) {
  const table = await openTable(t, size);
  const { tv, phones } = table;
  await openLedgers(table);

  // The original six-seat session check silently discarded later credentials
  // on reload. Verify that each returning phone still has the right object.
  const holders = [...phones.slice(0, 7), phones.at(-1)];
  const objects = ['census', 'chart', 'manifest', 'abacus', 'astrolabe', 'scales', 'lamp', 'log'];
  for (const i of [6, 7]) {
    await take(holders[i], objects[i]);
    await holders[i].reload();
    await item(holders[i], 'return', objects[i]).waitFor();
    await item(phones[0], 'ask', objects[i]).waitFor();
  }
  await Promise.all(holders.slice(0, 6).map((phone, i) => take(phone, objects[i])));
  await checkLayout(tv, phones);

  // At capacity there are now eight free hands. Four take the references
  // alongside the occupied ledgers and pass them to the remaining four.
  const readers = phones.slice(7, -1);
  const slips = ['witness', 'hours', 'survey', 'tariff'];
  await Promise.all(readers.slice(0, 4).map((phone, i) => take(phone, slips[i])));
  await checkLayout(tv, phones);
  for (const [i, recipient] of readers.slice(4).entries()) {
    const id = slips[i];
    await item(recipient, 'ask', id).tap();
    await item(readers[i], 'accept', id).tap();
    await item(recipient, 'return', id).waitFor();
    await item(readers[i], 'ask', id).waitFor();
    await recipient.locator(`button[data-note="${id}"]`).waitFor();
    assert.equal(await readers[i].locator(`button[data-note="${id}"]`).count(), 0);
  }
  await checkLayout(tv, phones);
  if (size === 16) {
    await Promise.all(readers.slice(4).map((phone, i) =>
      phone.locator(`button[data-note="${slips[i]}"]`).tap()));
    await holders[0].getByText('Shared notes · 4').waitFor();
    await finishCase(table);
  }
}

test('eight phones can divide the ledgers and tools after a seventh-seat reload', { timeout: 90_000 }, async t => {
  await checkLargeTable(t, 8);
});

test('sixteen phones can split evidence, pass every instrument, and finish the case after reloading', {
  timeout: 180_000, skip: process.env.SOFA_DOSSIER_FULL_TABLE !== '1',
}, async t => {
  await checkLargeTable(t, 16);
});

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
    assert.ok(y <= 0, `${page.viewportSize().width}px screen runs ${y}px below the fold`);
  }
}

// Playwright automatically scrolls to off-screen targets. Measure before the
// tap, including the active paper and not just the fixed-height outer shell.
async function fitsPhone(phone, scene) {
  const cropped = await phone.evaluate(async () => {
    await document.fonts.ready;
    const selectors = [
      '.clerk-desk', '.clerk-space', '.phone-console', '.tray-screen',
      '.book-page', '.desk-rail', '.book-index', '.work-title', '.pick-object',
      '.clerk-controls', '.clerk-lobby', '[data-notice]',
    ];
    return [...document.querySelectorAll(selectors.join(','))]
      .filter(el => el.getClientRects().length)
      .flatMap(el => {
        const dx = el.scrollWidth - el.clientWidth;
        const dy = el.scrollHeight - el.clientHeight;
        const rect = el.getBoundingClientRect();
        if (dx <= 2 && dy <= 2 && rect.top >= -1 && rect.bottom <= innerHeight + 1) return [];
        return [{ surface: el.className, page: el.dataset.page, dx, dy, y: rect.top, end: rect.bottom }];
      });
  });
  assert.deepEqual(cropped, [], `${scene} should fit a ${phone.viewportSize().width}px screen`);
}

async function openTable(t, count, leaseNow, level = 'ESCAPE_ROOM') {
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
  const selector = tv.getByLabel('Puzzle guidance');
  assert.equal(await selector.inputValue(), 'ESCAPE_ROOM');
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
  if (level !== 'ESCAPE_ROOM') {
    await selector.selectOption(level);
    const display = level === 'GUIDED' ? 'Guided' : 'Master Detective';
    await Promise.all(phones.map(p => p.getByText(display, { exact: true }).waitFor()));
    await tv.reload();
    assert.equal(await selector.inputValue(), level);
    assert.equal(await shared.getAttribute('aria-pressed'), 'true');
  }
  await checkLayout(tv, phones);
  if (count === 2) {
    const clerk = phones[0];
    await clerk.locator('[data-leaf=practice]').tap();
    await button(clerk, 'Gold quill').tap();
    await clerk.getByText(/Check the wax colour/).waitFor();
    await button(clerk, 'Green quill').tap();
    await clerk.getByText(/Both the colour and stamp match/).waitFor();
    await fitsPhone(clerk, 'practice seals');
    await clerk.locator('[data-leaf=brief]').tap();
  }
  await button(tv, /open the dossier/i).click();
  for (const page of [tv, ...phones]) await page.getByAltText('The Eastern Riders').waitFor();
  await skip(tv);
  for (const phone of phones) await item(phone, 'take', 'gate').waitFor();
  await checkLayout(tv, phones);
  return { tv, phones };
}

async function visit(phone, screen) {
  const tab = phone.locator(`[data-screen="${screen}"]`);
  await tab.waitFor();
  if (await tab.getAttribute('aria-pressed') !== 'true') await tab.tap();
  await phone.locator(`[data-screen="${screen}"][aria-pressed="true"]`).waitFor();
}

async function turn(phone, leaf) {
  await visit(phone, 'desk');
  const page = phone.locator(`[data-page="${leaf}"]:visible`);
  if (!await page.count()) await phone.locator(`[data-leaf="${leaf}"]:visible`).tap();
  await page.waitFor();
}

// Seek an object on the correct shelf before trying to pick it up.
// A swap still has to be explicit, including on a one-phone table.
async function tableItem(phone, id) {
  await visit(phone, 'table');
  if (await phone.locator('[data-shelf=main]').isVisible()) {
    const shelf = ['survey', 'hours', 'tariff', 'witness'].includes(id) ? 'slips' : 'main';
    await phone.locator(`[data-shelf="${shelf}"]`).tap();
  }
}

async function take(phone, id) {
  await tableItem(phone, id);
  await item(phone, 'take', id).or(item(phone, 'swap', id)).tap();
  await item(phone, 'return', id).waitFor({ state: 'attached' });
  await phone.locator('[data-screen=desk][aria-pressed=true]').waitFor();
}

async function closePaper(phone) {
  const dialog = phone.getByRole('dialog');
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), 'the paper overflows its dialog');
  await phone.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
}

async function dispatchPage(phone, task, key) {
  if (await phone.locator('[data-review]').isVisible()) await button(phone, /Back to desk/).tap();
  const entry = phone.locator(`button[data-${task}="${key}"]`);
  if (!await entry.isVisible()) {
    const section = task === 'source' ? 'seal' : key.split('-').at(-1);
    await phone.locator(`dialog [data-leaf="${section}"]`).tap();
  }
  await entry.waitFor();
}

async function repairDispatches({ tv, phones }) {
  // Each pair works on opposite sides of the same packet concurrently.
  // The final four clerks follow separate leads on the copied seal.
  const packets = [
    ['14', '12', 'Crescent'], ['29', 'Fish Gate', 'Ochre'], ['41', 'Hora IV', 'Star-8'],
    ['53', '12', 'Crimson'], ['68', 'Hora III', 'Cobalt'],
  ];
  const repairs = packets.flatMap(([id, gate, wax]) => [
    ['repair', 'DISP-' + id + '-gate', gate], ['repair', 'DISP-' + id + '-wax', wax],
  ]);
  const sources = [
    ['source', 'invoice', 'Hadas'], ['source', 'receipt', 'Shalem'],
    ['source', 'mould', 'Zur'], ['source', 'witness', 'Tamar'],
  ];
  const jobs = [...repairs, ...sources].slice(0, phones.length - 2);
  await Promise.all(jobs.map(async ([task, key, answer], i) => {
    const phone = phones[i + 2];
    await phone.locator('[data-dispatch-open]').tap();
    // The lead goes straight to the recommended section. A concurrent
    // signature may change the suggestion between reading it and tapping.
    await phone.locator('dialog').waitFor();
    if (!await phone.locator(`[data-review="${key}"]`).isVisible()) {
      await dispatchPage(phone, task, key);
      await phone.locator(`button[data-${task}="${key}"]`).tap();
    }
    await phone.locator(`button[data-answer="${answer}"]`).tap();
    await phone.locator('[data-dispatch-signed]').waitFor();
    await closePaper(phone);
  }));
  // A report holder should see every signature, even after a simultaneous burst.
  const clerk = phones[0];
  await visit(clerk, 'table');
  await clerk.locator('[data-dispatch-open]').tap();
  for (const [task, key] of jobs) {
    await dispatchPage(clerk, task, key);
    await clerk.locator(`[data-${task}="${key}"][data-signed="true"]`).waitFor();
  }
  await closePaper(clerk);
  await visit(clerk, 'desk');
  await checkLayout(tv, phones);
}

async function openLedgers({ tv, phones }, restore = false) {
  const [gate, wax = gate] = phones;
  if (phones.length === 1) await fitsPhone(gate, 'opening');
  await take(gate, 'gate');
  if (phones.length === 1) {
    await fitsPhone(gate, 'gate report');
    await visit(gate, 'packets');
    await fitsPhone(gate, 'packet faces');
    await visit(gate, 'desk');
  }
  if (wax !== gate) {
    await take(wax, 'wax');
    assert.equal(await wax.getByRole('heading', { name: 'Gate watch' }).count(), 0);
  }
  if (restore) await repairDispatches({ tv, phones });
  const gateIds = ['DISP-53', 'DISP-68'];
  if (phones.length === 1) {
    const face = id => gate.locator(`[data-packet="${id}"]`);
    await button(gate, gateIds[0]).tap();
    await visit(gate, 'packets');
    assert.equal(await face(gateIds[0]).getAttribute('aria-pressed'), 'true');
    await face(gateIds[1]).tap();
    await fitsPhone(gate, 'two marked packets');
    await visit(gate, 'desk');
    assert.equal(await button(gate, gateIds[1]).getAttribute('aria-pressed'), 'true');
    await button(gate, gateIds[1]).tap();
    await visit(gate, 'packets');
    assert.equal(await face(gateIds[1]).getAttribute('aria-pressed'), 'false');
    await face(gateIds[1]).tap();
  } else {
    for (const id of gateIds) await button(gate, id).tap();
  }
  await button(gate, 'File Gate Report').tap();
  await gate.getByText(/Gate report filed/i).first().waitFor();
  if (wax === gate) await take(wax, 'wax');
  for (const id of ['DISP-41', 'DISP-53']) await button(wax, id).tap();
  await button(wax, 'File Wax Report').tap();
  await tv.getByAltText('The Locked Room').waitFor();
  await skip(tv);
  await tv.getByRole('heading', { name: 'The four ledgers' }).waitFor();
  for (const phone of phones) await item(phone, 'take', 'log').waitFor();
  if (restore && phones.length === 16) {
    const invitations = await Promise.all(phones.map(phone => phone.locator('[data-follow]').innerText()));
    assert.equal(new Set(invitations).size, phones.length, 'each free hand starts on a different question');
    // The opening reports should never cut off a half-finished inquiry.
    const investigator = phones.at(-1);
    await investigator.reload();
    await visit(investigator, 'leads');
    await investigator.locator('[data-dispatch-open]').tap();
    await investigator.locator('[data-accuse="Uri"]').tap();
    await investigator.locator('[data-forger="Uri"]').waitFor();
    await closePaper(investigator);
  }
  await checkLayout(tv, phones);
}

async function log(phone, code, ledger) {
  await turn(phone, 'file');
  await phone.locator('[data-candidate]:visible').tap();
  await inView(phone.locator('[data-option]').last());
  await phone.locator(`[data-option="${code}"]`).tap();
  await fitsPhone(phone, 'filing ' + ledger);
  await button(phone, 'Log').tap();
  if (ledger !== 'D') await phone.locator(`[data-logged="${ledger}"]`).first().waitFor({ state: 'attached' });
}

async function verifyLead(phone, task, answer) {
  await visit(phone, 'leads');
  await phone.locator(`[data-open-${task}]`).tap();
  await phone.locator(`[data-verify-${task}="${answer}"]`).tap();
  await phone.locator(`[data-verified-${task}]`).waitFor();
  await closePaper(phone);
}

async function rotate(tv, operator) {
  for (let n = 1; n <= 5; n++) {
    await button(operator, /\+15° CW/i).tap();
    await tv.getByText(n * 15 + '°', { exact: true }).first().waitFor();
  }
}

async function sendSighting(tv, operator, chart) {
  await rotate(tv, operator);
  await operator.locator('[data-share-reading="B"]').filter({ hasText: '105°' }).tap();
  await turn(chart, 'file');
  await chart.locator('[data-saved-reading="B"][data-evidence="105"]').waitFor();
}

async function surveyStars({ tv, phones }) {
  const [surveyor, chart, operator, keeper] = phones;
  await chart.locator('[data-follow="chart"]').tap();
  await item(chart, 'return', 'chart').waitFor({ state: 'attached' });
  await Promise.all([take(surveyor, 'survey'), take(operator, 'astrolabe')]);
  assert.equal(await button(chart, /\+15° CW/i).count(), 0);
  assert.equal(await button(operator, 'Log').count(), 0);
  assert.equal(await keeper.locator('[data-action="return"]').count(), 0);
  await surveyor.locator('[data-survey-mark="195"]').tap();
  await Promise.all([
    surveyor.locator('[data-note="survey"]').tap(),
    verifyLead(keeper, 'register', 'dusk'),
  ]);
  await surveyor.locator('[data-note="survey"]:disabled').waitFor();
  await sendSighting(tv, operator, chart);
  // The signed observation survives a later experiment on the instrument
  // and a reload by the chart reader. The live ring points elsewhere.
  await button(operator, /\+15° CW/i).tap();
  await tv.getByText('90°', { exact: true }).first().waitFor();
  await chart.reload();
  await turn(chart, 'file');
  const signed = chart.locator('[data-saved-reading="B"][data-evidence="105"]');
  assert.match(await signed.innerText(), /Jo/);
  await signed.tap();
  await log(chart, 'B-31', 'B');
  for (const phone of phones) await phone.locator('[data-logged="B"]').first().waitFor({ state: 'attached' });
  await item(operator, 'return', 'astrolabe').waitFor({ state: 'attached' });
  await checkLayout(tv, phones);
}

test('four phones restore a dispatch and file a signed sighting without passing the astrolabe', {
  timeout: 80_000,
}, async t => {
  const table = await openTable(t, 4);
  await openLedgers(table, true);
  await surveyStars(table);
});

async function recall(tv, title) {
  await tv.keyboard.press('h');
  const controls = tv.getByRole('dialog', { name: 'Host Controls' });
  await button(controls, 'Recall ' + title).click();
  await button(controls, 'Return to table').click();
  if (await controls.isVisible()) await tv.keyboard.press('Escape');
}

// Headless Chromium can freeze time without changing document.hidden.
// Drive the tab visibility signal separately from the process suspension.
async function hidePhone(phone, hidden) {
  await phone.evaluate(hide => {
    if (hide) Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    else delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await phone.getByText(/Disconnected/).waitFor({ state: hidden ? 'visible' : 'hidden' });
}

test('three phones retain a signed sighting when the observer goes to sleep', {
  timeout: 80_000, skip: process.env.SOFA_DOSSIER_FULL_TABLE !== '1',
}, async t => {
  const table = await openTable(t, 3);
  const { tv, phones: [clerk, chart, observer] } = table;
  await openLedgers(table, true);
  await Promise.all([take(clerk, 'census'), take(chart, 'chart'), take(observer, 'astrolabe')]);
  await sendSighting(tv, observer, chart);

  // A native modal lives outside the desk DOM. It must disappear while
  // disconnected, and must not flash back after the instrument is recalled.
  await visit(observer, 'table');
  await item(observer, 'offer', 'astrolabe').tap();
  const offer = observer.getByRole('dialog');
  await offer.waitFor();
  const cdp = await observer.context().newCDPSession(observer);
  await hidePhone(observer, true);
  assert.equal(await offer.isVisible(), false);
  assert.equal(await observer.locator('dialog:modal').count(), 0);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await recall(tv, 'Astrolabe');
  await visit(chart, 'table');
  await item(chart, 'take', 'astrolabe').waitFor();
  await take(clerk, 'astrolabe');
  // An unrelated census roll must not hide the recovered instrument.
  await item(clerk, 'return', 'census').waitFor({ state: 'attached' });
  await button(clerk, /\+15° CW/i).tap();
  await tv.getByText('90°', { exact: true }).first().waitFor();
  await chart.reload();
  await turn(chart, 'file');
  await chart.locator('[data-saved-reading="B"][data-evidence="105"]').tap();
  await log(chart, 'B-31', 'B');
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await hidePhone(observer, false);
  await observer.locator('[data-logged="B"]').first().waitFor({ state: 'attached' });
  assert.equal(await offer.count(), 0);
  await visit(observer, 'notes');
  await observer.locator('[data-leaf=findings]').tap();
  await observer.getByText('Reading by Jo', { exact: true }).waitFor();
  assert.equal(await item(observer, 'return', 'astrolabe').count(), 0);
  await visit(clerk, 'table');
  assert.ok(await item(clerk, 'return', 'astrolabe').isVisible());
  await checkLayout(tv, table.phones);
});

async function pass(from, to, id) {
  await tableItem(to, id);
  await item(to, 'ask', id).tap();
  await item(from, 'accept', id).tap();
  await item(to, 'return', id).waitFor({ state: 'attached' });
  await item(from, 'return', id).waitFor({ state: 'detached' });
}

async function putDown(phone, id) {
  await visit(phone, 'table');
  const control = item(phone, 'return', id);
  await control.tap();
  await control.waitFor({ state: 'detached' });
}

// Drive the touch stack as well as the alternative tap and keyboard paths.
async function sweepLamp(phone) {
  const lamp = phone.locator('[data-lamp]');
  await dragAcross(phone, lamp, .5, 1.5);
}

async function dragAcross(phone, target, from, to, row = .5, { cancel = false, beforeRelease } = {}) {
  await target.waitFor();
  const { x, y, width, height } = await target.boundingBox();
  const cdp = await phone.context().newCDPSession(phone);
  try {
    // Model a 450 ms sweep and a 150 ms hold at the end. Dispatching
    // these at CPU speed triggers Chromium's post-fling tap suppression.
    const end = Date.now() / 1000;
    for (const dx of [0, .25, .5, .75, 1]) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: dx === 0 ? 'touchStart' : 'touchMove', timestamp: end - .6 + dx * .45,
        touchPoints: [{ x: x + width * (from + dx * (to - from)), y: y + height * row }],
      });
    }
    await beforeRelease?.();
    await cdp.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', timestamp: end, touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

test('packet marks stay with the current holder and clear on a hand-back', async t => {
  const { phones: [writer, reader] } = await openTable(t, 2);
  await visit(reader, 'packets');
  assert.equal(await reader.locator('[data-packet]').count(), 0);
  await take(writer, 'gate');
  await visit(writer, 'packets');
  await writer.locator('[data-packet="DISP-14"]').tap();
  await pass(writer, reader, 'gate');
  await reader.locator('[data-screen=desk][aria-pressed=true]').waitFor();
  assert.equal(await button(reader, 'DISP-14').getAttribute('aria-pressed'), 'false');
  await pass(reader, writer, 'gate');
  await visit(writer, 'packets');
  assert.equal(await writer.locator('[data-packet="DISP-14"]').getAttribute('aria-pressed'), 'false');
  await fitsPhone(writer, 'fresh packet draft');
});

test('a phone keeps its place, marks and draft through swipes, tool changes and new evidence', {
  timeout: 55_000,
}, async t => {
  const table = await openTable(t, 2);
  const [clerk, partner] = table.phones;
  await openLedgers(table);

  await clerk.setViewportSize({ width: 568, height: 320 });
  await button(clerk, 'Archive').tap();
  const archive = clerk.getByRole('dialog', { name: 'Archive desk' });
  await archive.locator('[data-page=brief]:visible').waitFor();
  await fitsPhone(clerk, 'archive brief');
  for (const record of ['safe house', 'relief cache']) {
    if (record === 'relief cache') await button(archive, 'Relief cache').tap();
    await archive.locator('[data-leaf=solve]:visible').tap();
    await inView(button(archive, 'Restore ' + record));
    await fitsPhone(clerk, record);
  }
  await button(archive, 'Close archive').tap();
  await archive.waitFor({ state: 'hidden' });
  await clerk.setViewportSize({ width: 320, height: 568 });

  await take(clerk, 'census');
  await dragAcross(clerk, clerk.locator('.audit-order h3'), .9, .1);
  const first = clerk.locator('.households button').first();
  await first.tap();
  await button(clerk, 'Next households').tap();
  await turn(clerk, 'file');
  const form = clerk.locator('[data-candidate]:visible');
  await form.tap();
  const struck = clerk.locator('[data-option="F-12"]');
  await table.tv.keyboard.press('Space');
  await clerk.getByText(/host has paused/).waitFor();
  assert.equal(await clerk.locator('dialog:modal').count(), 0);
  await table.tv.keyboard.press('Space');
  await struck.waitFor();
  assert.equal(await struck.getAttribute('data-crossed'), 'true');
  await struck.tap();
  await turn(clerk, 'roll');
  await button(clerk, 'Previous households').tap();
  assert.equal(await first.getAttribute('aria-pressed'), 'false');
  await first.tap();
  await button(clerk, 'Next households').tap();
  await turn(clerk, 'file');
  assert.equal(await form.getAttribute('data-candidate'), '');
  await form.tap();
  await clerk.locator('[data-option="F-47"]').tap();
  await hidePhone(clerk, true);
  await hidePhone(clerk, false);
  assert.equal(await form.getAttribute('data-candidate'), 'F-47');
  await visit(clerk, 'notes');
  await take(partner, 'abacus');
  const coins = partner.getByRole('slider', { name: 'Denarii per shekel' });
  await partner.setViewportSize({ width: 320, height: 488 });
  await dragAcross(partner, coins, .13, .54);
  assert.equal(await coins.getAttribute('aria-valuenow'), '7');
  await partner.getByText('24 denarii = 3 shekels + 3 denarii').waitFor();
  await fitsPhone(partner, 'abacus with a remainder');
  await dragAcross(partner, coins, .54, .29, .5, {
    cancel: true,
    beforeRelease: async () => {
      await partner.getByText('24 denarii = 6 shekels', { exact: true }).waitFor();
      assert.ok(await partner.locator('[data-share-reading=A]').isDisabled());
    },
  });
  assert.equal(await coins.getAttribute('aria-valuenow'), '7', 'an interrupted slide restores the last rate');
  assert.ok(await partner.locator('[data-share-reading=A]').isEnabled());
  await partner.setViewportSize({ width: 568, height: 320 });
  await dragAcross(partner, coins, .54, .99);
  assert.equal(await coins.getAttribute('aria-valuenow'), '12');
  assert.ok(await button(partner, 'Increase exchange rate').isDisabled());
  await fitsPhone(partner, 'landscape abacus');
  await coins.press('Home');
  assert.ok(await button(partner, 'Decrease exchange rate').isDisabled());
  await coins.press('ArrowRight');
  assert.equal(await coins.getAttribute('aria-valuenow'), '2');
  await partner.setViewportSize({ width: 390, height: 844 });
  for (let rate = 2; rate <= 6; rate++) {
    if (rate > 2) await button(partner, /increase exchange rate/i).tap();
    await partner.locator('[data-share-reading=A]').tap();
    await partner.locator('[data-share-reading=A]:disabled').waitFor();
  }
  await clerk.locator('[data-screen=notes][aria-pressed=true]').waitFor();
  await visit(clerk, 'desk');
  assert.equal(await form.getAttribute('data-candidate'), 'F-47');
  for (const [width, height] of [[320, 488], [320, 568], [360, 640], [390, 844], [430, 932], [568, 320], [844, 390]]) {
    await clerk.setViewportSize({ width, height });
    await fitsPhone(clerk, 'signed readings');
  }
  await clerk.setViewportSize({ width: 320, height: 568 });
  const jump = clerk.getByLabel('Jump to signed reading');
  await jump.selectOption('4');
  await clerk.locator('[data-saved-reading=A][data-evidence="6"]').waitFor();
  await button(clerk, 'Previous signed reading').tap();
  await button(clerk, 'Previous signed reading').tap();
  const rate = clerk.locator('[data-saved-reading=A][data-evidence="4"]');
  await rate.tap();
  await visit(clerk, 'leads');
  await take(clerk, 'astrolabe');
  // Dragging the brass ring should change the reading, never turn the page.
  const sight = clerk.locator('[data-share-reading=B]');
  const before = await sight.innerText();
  await dragAcross(clerk, clerk.locator('.astrolabe-tool svg.touch-none'), .82, .18, .35);
  await clerk.locator('[data-page=ring]:visible').waitFor();
  await clerk.waitForFunction(initial => document.querySelector('[data-share-reading=B]')?.innerText !== initial, before);
  assert.notEqual(await sight.innerText(), before);
  await clerk.locator('[data-switch=census]').tap();
  assert.equal(await rate.getAttribute('aria-pressed'), 'true');
  assert.equal(await form.getAttribute('data-candidate'), 'F-47');
  await turn(clerk, 'roll');
  await button(clerk, 'Previous households').tap();
  assert.equal(await first.getAttribute('aria-pressed'), 'true');
  await log(clerk, 'F-47', 'A');
  await fitsPhone(clerk, 'signed receipt');
});

// Pass the partly read page, leaving the lamp behind. The recipient must
// be able to publish the first passage but not to read the other fold.
async function readCustoms(tv, gate, reader, sweep = false) {
  const customs = phone => phone.locator('button[data-note="customs"]');
  await turn(gate, 'fold');
  if (sweep) await sweepLamp(gate);
  else await gate.locator('[data-mark="customs"]').tap();
  await customs(gate).waitFor();
  if (gate === reader) {
    await putDown(gate, 'lamp');
  } else {
    assert.equal(await reader.getByText(/Empty cedar chests/).count(), 0);
    await pass(gate, reader, 'log');
    assert.equal(await gate.getByText(/Empty cedar chests/).count(), 0);
    assert.equal(await customs(gate).count(), 0);
  }
  await reader.reload();
  await item(reader, 'return', 'log').waitFor({ state: 'attached' });
  await turn(reader, 'fold');
  await customs(reader).waitFor();
  assert.equal(await item(reader, 'return', 'lamp').count(), 0);
  assert.equal(await reader.locator('button[data-note="lodging"]').count(), 0);
  assert.equal(await reader.getByText(/The upper inn filled at sunset/).count(), 0);
  assert.equal(await tv.locator('[data-tv-customs]').count(), 0);
  assert.equal(await tv.getByText(/Empty cedar chests/).count(), 0);
  await customs(reader).tap();
  await tv.locator('[data-tv-customs]').waitFor();
  if (gate === reader) await take(gate, 'lamp');
  else await pass(reader, gate, 'log');
  await turn(gate, 'fold');
  await gate.locator('button[data-note="customs"]:disabled').waitFor();
  await gate.locator('[data-mark="lodging"]').press('Enter');
  await gate.locator('button[data-note="lodging"]').waitFor();
}

async function signWeighings(tv, manifest, all = false, scales = manifest) {
  await turn(manifest, 'memo');
  for (let i = 0; i < 3; i++) await button(manifest, /crack wax seal/i).tap();
  await turn(manifest, 'chests');
  // Both have six minas left after subtracting cargo. Only the first
  // chest carries gold. A private balance must not appear on the TV.
  const weights = {
    'CHEST-1': ['+2m', '+2m'], 'CHEST-5': ['−1m'],
    ...all && {
      'CHEST-2': ['−2m'], 'CHEST-3': ['−5m'],
      'CHEST-4': ['+2m'], 'CHEST-6': ['−1m'],
    },
  };
  for (const [id, last] of Object.entries(weights)) {
    await button(scales, 'Weigh ' + id).tap();
    for (const mass of ['+10m', '+10m', ...last]) await button(scales, mass).tap();
    if (scales !== manifest) {
      await scales.locator(`[data-send-weight="${id}"]`).tap();
      assert.equal(await scales.locator('[data-share-weight]').count(), 0);
    }
    const share = `button[data-share-weight="${id}"]`;
    const slip = tv.locator(`[data-tv-weighing="${id}"]`);
    await manifest.locator(share + ':enabled').waitFor();
    assert.equal(await slip.count(), 0);
    if (all && id === 'CHEST-3') {
      // A new balance experiment cannot change a previously recorded reading.
      await button(manifest, '+2m').tap();
      assert.match(await manifest.locator(share).innerText(), /15m/);
    }
    await manifest.locator(share).tap();
    await manifest.locator(share + ':disabled').waitFor();
    await slip.waitFor();
    if (all && id === 'CHEST-5') {
      // Filing D early must leave the balance available for the other slips.
      await log(manifest, 'F-13', 'D');
      await manifest.locator('[data-logged="D"]').first().waitFor({ state: 'attached' });
      await turn(manifest, 'chests');
    }
  }
}

// Playwright counts off-screen dialog contents as visible. Check both
// viewport and paper boundaries before an interaction can auto-scroll.
async function inView(control) {
  await control.waitFor();
  assert.ok(await control.evaluate(el => {
    const outer = el.closest('dialog').getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return box.top >= Math.max(outer.top, 0) && box.bottom <= Math.min(outer.bottom, innerHeight);
  }), 'feedback is clipped by the dialog');
}

async function appeal({ tv, phones }, advocate) {
  // No exclusive object is required to make the deduction, even solo.
  assert.equal(await advocate.locator('button[data-action="return"]').count(), 0);
  if (phones.length !== 16) {
    await visit(advocate, 'leads');
    await advocate.locator('[data-open-appeal]').tap();
  }
  const dialog = advocate.getByRole('dialog');
  const release = dialog.locator('select[data-appeal-release]');
  const detain = dialog.locator('select[data-appeal-detain]');
  const sign = dialog.locator('[data-submit-appeal]');
  if (phones.length !== 16) {
    await dialog.locator('[data-leaf=weights]').tap();
    await inView(dialog.locator('tbody tr').last());
    if (phones.length === 4) assert.equal(await dialog.locator('tbody tr').count(), 6);
    await inView(button(advocate, /Make your case/));
    await button(advocate, /Make your case/).tap();
  }
  await inView(sign);
  if (phones.length === 4) {
    await release.selectOption('CHEST-5');
    await detain.selectOption('CHEST-5');
    assert.ok(await sign.isDisabled());
    await detain.selectOption('CHEST-1');
    await sign.tap();
    await inView(dialog.locator('.appeal-error'));
    assert.equal(await tv.locator('[data-appeal-verdict]').count(), 0);
    assert.equal(await phones[0].getByText(await dialog.locator('.appeal-error').innerText()).count(), 0);
  }
  if (phones.length === 16) {
    assert.equal(await release.inputValue(), 'CHEST-1', 'retain petition draft through the briefing');
    assert.equal(await detain.inputValue(), 'CHEST-5');
  } else {
    await release.selectOption('CHEST-1');
    await detain.selectOption('CHEST-5');
  }
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), 'appeal overflows its paper');
  await sign.tap();
  const decision = dialog.locator('[data-appeal-verdict]');
  await inView(decision);
  assert.ok(await decision.evaluate(el => el === document.activeElement), 'verdict should take focus');
  assert.match(await decision.innerText(), /Neri/);
  if (phones.length === 16) {
    // This petition was completed in the ring scene. Verify the result
    // from an independent reader rather than relying on a fleeting toast.
    const reader = phones[0];
    await visit(reader, 'leads');
    await reader.locator('[data-open-appeal]').tap();
    assert.match(await reader.locator('[data-appeal-verdict]').innerText(), /Neri/);
    await closePaper(reader);
  } else {
    const verdict = tv.locator('[data-appeal-verdict]');
    await verdict.waitFor();
    assert.match(await verdict.innerText(), /Neri/);
    assert.match(await verdict.innerText(), /Levi/);
  }
  await checkLayout(tv, phones);
  await advocate.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
}

test('one shared phone can complete both reports, all four instruments, drums, crossing and letters', { timeout: 100_000 }, async t => {
  const table = await openTable(t, 1);
  const { phones: [phone] } = table;
  // Allow for a small phone with the browser's toolbars still open.
  await phone.setViewportSize({ width: 320, height: 488 });
  await openLedgers(table);
  await fitsPhone(phone, 'compact table');
  await phone.setViewportSize({ width: 320, height: 568 });
  await fitsPhone(phone, 'ledgers and tools');
  // The four reference slips can be read and passed independently of the ledgers.
  for (const id of ['witness', 'hours', 'survey', 'tariff']) {
    await take(phone, id);
    const pin = phone.locator(`button[data-note="${id}"]`);
    await pin.waitFor();
    await fitsPhone(phone, id);
    if (id === 'tariff') {
      await pin.tap();
      await visit(phone, 'notes');
      await phone.getByText('Shared notes · 1').waitFor();
      assert.ok(await pin.isDisabled());
      await fitsPhone(phone, 'shared notes');
    }
  }
  await soloLedgers(table);
  await finishCase(table);
});

async function setRate(abacus) {
  for (const value of [8, 6]) {
    await button(abacus, /increase exchange rate/i).tap();
    await abacus.getByText(`24 denarii = ${value} shekels`, { exact: true }).waitFor();
  }
}

async function soloLedgers(table) {
  const { tv, phones: [phone] } = table;
  async function pair(page, tool) {
    await take(phone, page);
    await fitsPhone(phone, page);
    await take(phone, tool);
    await fitsPhone(phone, tool);
  }
  await pair('census', 'abacus');
  await setRate(phone);
  await log(phone, 'F-47', 'A');
  await pair('chart', 'astrolabe');
  await rotate(tv, phone);
  await log(phone, 'B-31', 'B');
  await pair('log', 'lamp');
  await readCustoms(tv, phone, phone);
  await turn(phone, 'hour');
  await button(phone, 'Mark Hora VIII').tap();
  await log(phone, 'CAVE-06', 'C');
  await pair('manifest', 'scales');
  await signWeighings(tv, phone);
  await putDown(phone, 'manifest');
  await putDown(phone, 'scales');
  await appeal(table, phone);
  await pair('manifest', 'scales');
  await log(phone, 'F-13', 'D');
}

async function sendHour(tv, lamp, gate) {
  await turn(gate, 'fold');
  await lamp.locator('[data-mark="customs"]').tap();
  const customs = gate.locator('button[data-note="customs"]');
  await customs.waitFor();
  assert.equal(await lamp.getByText(/Empty cedar chests/).count(), 0);
  assert.equal(await tv.locator('[data-tv-customs]').count(), 0);
  await customs.tap();
  await tv.locator('[data-tv-customs]').waitFor();
  await lamp.locator('[data-mark="lodging"]').tap();
  await gate.locator('button[data-note="lodging"]').tap();
  await turn(lamp, 'hour');
  await button(lamp, 'Mark Hora VIII').tap();
  await lamp.locator('[data-send-hour]').tap();
  await turn(gate, 'file');
  await gate.locator('[data-use-hour="8"]').waitFor();
}

async function checkWitness(reader) {
  await visit(reader, 'leads');
  await reader.locator('[data-open-witness]').tap();
  await reader.locator('[data-flash-hour="7"]').tap();
  await reader.locator('[data-sign-flash]').tap();
  await reader.locator('[data-signed-flash]').waitFor();
  await closePaper(reader);
}

async function splitLedgers({ tv, phones }, holders, readers) {
  const [census, chart, manifest, abacus, astrolabe, scales, lamp, gate] = holders;
  // Four people have pinned references. The former slip holders can
  // now verify other evidence without having to reclaim any objects.
  await Promise.all([
    verifyLead(readers[0], 'census', 'F-24'),
    verifyLead(readers[1], 'register', 'dusk'),
    checkWitness(readers[2]),
    setRate(abacus),
    sendSighting(tv, astrolabe, chart),
    sendHour(tv, lamp, gate),
    signWeighings(tv, manifest, false, scales),
  ]);
  await abacus.locator('[data-share-reading="A"]').tap();
  await turn(census, 'file');
  await census.locator('[data-saved-reading="A"][data-evidence="4"]').waitFor();
  // Pass all the instruments away after signing. The four readers should
  // still be able to file from those observations with just a page in hand.
  await Promise.all(['abacus', 'astrolabe', 'scales', 'lamp'].map((id, i) =>
    pass(holders[3 + i], readers[i], id)));
  await checkLayout(tv, phones);
  await census.locator('[data-saved-reading="A"][data-evidence="4"]').tap();
  await chart.locator('[data-saved-reading="B"][data-evidence="105"]').tap();
  await gate.locator('[data-use-hour="8"]').tap();
  await Promise.all([log(census, 'F-47', 'A'), log(chart, 'B-31', 'B'), log(gate, 'CAVE-06', 'C')]);
  // A clerk can start a petition while holding an instrument. The last
  // filing returns all tools but must leave this private draft untouched.
  const advocate = phones[10];
  await visit(advocate, 'leads');
  await advocate.locator('[data-open-appeal]').tap();
  await advocate.locator('[data-leaf=decision]').tap();
  await advocate.locator('[data-appeal-release]').selectOption('CHEST-1');
  await advocate.locator('[data-appeal-detain]').selectOption('CHEST-5');
  await log(manifest, 'F-13', 'D');
}

async function signRoads(phones) {
  const drafts = {
    wadi: ['N5-N8', 'Yael', 'clear', 'alone'],
    coast: ['N5-N7', 'Tamar', 'N7', 'shelter'],
    well: ['N6-N8', 'Asa', 'N6', 'cache'],
  };
  const jobs = ['trail', 'recipient', 'patrol', 'guide'].flatMap((lead, i) =>
    Object.entries(drafts).map(([road, answers]) => ({ road, lead, answer: answers[i] })));
  assert.equal(phones.length, jobs.length);
  await Promise.all(jobs.map(async ({ road, lead, answer }, i) => {
    const phone = phones[i];
    // Follow the actual suggestions. If the ring holders weren't skipped,
    // some seats would duplicate a task and four questions would go vacant.
    const title = { wadi: 'Reeds', coast: 'Harbour', well: 'Well' }[road];
    const task = { trail: 'Two stops', recipient: 'Recipient', patrol: 'Patrols', guide: 'Escort' }[lead];
    await visit(phone, 'leads');
    await phone.locator('[data-open-roads]').filter({ hasText: `Check ${title} · ${task}` }).tap();
    await phone.locator(`[data-road="${road}"][aria-pressed="true"]`).waitFor();
    if (i === 0) await workedHint(phone, /two landmarks/, /Give it to/, phone.locator('dialog[open]'));
    await phone.locator(`[data-lead="${lead}"]`).filter({ hasText: 'Try this' }).tap();
    await phone.locator(`[data-road-choice="${answer}"]`).tap();
    await phone.locator('[data-sign-road]').tap();
    await phone.locator(`[data-road-read="${lead}"]`).waitFor();
    await closePaper(phone);
  }));
}

async function workedHint(phone, firstLine, answer, scope = phone) {
  const note = phone.locator('dialog.private-note');
  await button(scope, 'Hint').tap();
  await note.getByText(firstLine).waitFor();
  assert.doesNotMatch(await note.innerText(), answer);
  await button(note, /Show the link/).tap();
  await button(note, 'See solution…').tap();
  assert.doesNotMatch(await note.innerText(), answer);
  await button(note, 'Reveal answer').tap();
  await note.getByText(answer).waitFor();
  await inView(button(note, /Back to work/));
  await button(note, /Back to work/).tap();
  await note.waitFor({ state: 'detached' });
}

async function finishCase(table) {
  const { tv, phones } = table;
  const solo = phones.length === 1;
  const at = index => phones[solo ? 0 : index];
  await skip(tv);
  if (!solo) await appeal(table, at(10));

  async function turnRing(steps, i) {
    const phone = at(7 + i);
    const rings = 'ABCD';
    const ring = rings[i];
    if (solo) await take(phone, 'ring' + i);
    if (solo) await fitsPhone(phone, 'cipher press');
    if (solo && i === 1) {
      await workedHint(phone, /one mark on a ring/, /Turn the rings/);
      // Reading the hint for the new ring must leave the first setting in place.
      await tv.getByText(`Ring ${rings[0]} reads ${(10 + turns[0]) % 10}`, { exact: true }).waitFor();
    }
    assert.equal(await button(phone, 'Increase Ring ' + 'BCDA'[i]).isDisabled(), true);
    for (let j = 1; j <= Math.abs(steps); j++) {
      await button(phone, (steps < 0 ? 'Decrease' : 'Increase') + ' Ring ' + ring).tap();
      await tv.getByText(`Ring ${ring} reads ${(10 + Math.sign(steps) * j) % 10}`, { exact: true }).waitFor();
    }
  }

  const turns = [-3, 1, -4, 3];
  if (solo) {
    for (const [i, steps] of turns.entries()) await turnRing(steps, i);
  } else {
    // Four people operate the press while twelve others compare three roads.
    const scouts = [...phones.slice(0, 7), ...phones.slice(11)];
    await Promise.all(turns.map((_, i) => take(at(7 + i), 'ring' + i)));
    await Promise.all([signRoads(scouts), ...turns.map(turnRing)]);
  }
  await checkLayout(tv, phones);
  await button(at(10), /break red seal.*seize child/i).tap();
  await skip(tv);
  const [navigator, signal, provisions, reader] = [at(11), at(12), at(13), at(14)];
  if (!solo) {
    const board = tv.locator('[data-road-board]');
    await board.waitFor();
    assert.equal(await board.getByText(/Letter ready/).count(), 3);
    await navigator.reload();
    await visit(navigator, 'leads');
    await navigator.locator('[data-open-roads]').tap();
    await navigator.getByText('From the forgery case', { exact: true }).waitFor();
    await closePaper(navigator);
    await checkLayout(tv, phones);
  }
  await take(navigator, 'pencil');
  if (solo) await workedHint(navigator, /first guard/, /No patrol meets/);
  const trail = ['N0'];
  for (const step of ['N3', 'N5', 'N8', 'N9']) {
    await button(navigator, new RegExp('^' + step + ' ')).tap();
    trail.push(step);
    await navigator.getByText('Plotted: ' + trail.join(' → ') + ' (').waitFor();
    await fitsPhone(navigator, 'route at ' + step);
  }
  if (!solo) {
    const letter = navigator.locator('[data-carry="wadi"]');
    assert.equal(await letter.isChecked(), false);
    await letter.check();
    assert.equal(await navigator.locator('[data-carry]').count(), 1);
  }
  await button(navigator, /send escape route/i).tap();
  await navigator.getByText(/route locked/i).first().waitFor();
  if (!solo) await navigator.locator('[data-carried-letter="wadi"]').waitFor();
  await take(signal, 'signal');
  if (solo) await workedHint(signal, /Several roads/, /Pulse [0-9]{2} from/);
  await signal.locator('[data-choose-road]').tap();
  await inView(signal.locator('[data-return-road]').last());
  const road = 'RD-3';
  await signal.locator(`[data-return-road="${road}"]`).tap();
  await button(signal, /Amber/).tap();
  async function stamp(page, field, digits) {
    await page.locator(`[data-stamp="${field}"]`).tap();
    const keypad = page.getByRole('dialog');
    await inView(button(keypad, 'Set'));
    if (field === 'signal') {
      await button(keypad, '0').tap();
      assert.equal(await button(keypad, 'Set').isEnabled(), false);
      await button(keypad, 'Erase last digit').tap();
    }
    for (const digit of digits) await button(keypad, digit).tap();
    await button(keypad, 'Set').tap();
    await keypad.waitFor({ state: 'hidden' });
  }
  await stamp(signal, 'signal', '13');
  if (solo) {
    const plate = signal.locator('[data-stamp="signal"]');
    const marked = await plate.innerText();
    await plate.tap();
    await button(signal.getByRole('dialog'), '9').tap();
    await button(signal.getByRole('dialog'), 'Cancel').tap();
    assert.equal(await plate.innerText(), marked);
    await visit(signal, 'notes');
    await visit(signal, 'desk');
    assert.equal(await plate.innerText(), marked);
  }
  await fitsPhone(signal, 'signal');
  await button(signal, /light ridge beacon/i).tap();
  await skip(tv);
  await take(provisions, 'provisions');
  if (solo) await workedHint(provisions, /customs officer seized/, /Frankincense ·.*Myrrh ·/);
  for (const [name, amount] of [['Gold (Net)', '34'], ['Frankincense', '13'], ['Myrrh (Net)', '26']]) {
    const key = name.split(' ')[0];
    const declaration = await provisions.locator(`[data-stamp="${key}"]`).innerText();
    assert.match(declaration, /Declaration/);
    assert.doesNotMatch(declaration, /Net minas|Seal digits/, 'The clerk must interpret the customs rule');
    await stamp(provisions, key, amount);
  }
  await fitsPhone(provisions, 'provisions');
  await button(provisions, /open border crossing/i).tap();
  await button(tv, /next plate/i).click();
  await tv.getByRole('heading', { name: 'The path through the reeds' }).waitFor();
  await Promise.all(phones.map(async participant => {
    const packet = button(participant, /^Open letter from/);
    await packet.first().waitFor();
    assert.equal(await packet.count(), 6);
    await fitsPhone(participant, 'letters');
    await participant.locator('[data-leaf=porter]').tap();
    await participant.locator('[data-porter-letter]').getByText(/Neri/).waitFor();
    assert.equal(await participant.locator('[data-road-letter]').count(), solo ? 0 : 1);
    if (!solo) {
      await participant.locator('[data-leaf=road]').tap();
      await participant.locator('[data-road-letter="wadi"]').waitFor();
      assert.match(await participant.locator('[data-road-letter="wadi"]').innerText(), /Yael/);
    }
    await participant.locator('[data-leaf=letters]').tap();
  }));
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
  await visit(eli, 'notes');
  await eli.getByText('Shared notes · 1').waitFor();
  await eli.getByText(/Amos saw the flash/).waitFor();
  await take(mira, 'log');
  await visit(eli, 'table');
  await item(eli, 'ask', 'log').waitFor();
  assert.equal(await mira.locator('button[data-note="witness"]').count(), 0);
  assert.equal(await eli.getByText(/Empty cedar chests/).count(), 0);
  await visit(mira, 'table');
  await item(mira, 'ask', 'lamp').tap();
  await item(eli, 'decline', 'lamp').tap();
  await item(mira, 'cancel', 'lamp').waitFor({ state: 'hidden' });
  assert.ok(await item(eli, 'return', 'lamp').isVisible());

  await item(eli, 'offer', 'lamp').tap();
  await button(eli, 'Offer to Mira').tap();
  await item(mira, 'accept', 'lamp').tap();
  await readCustoms(tv, mira, eli);
  await visit(eli, 'notes');
  await eli.getByText('Shared notes · 2').waitFor();
  await eli.getByText(/Empty cedar chests/).first().waitFor();
  await take(eli, 'manifest');
  await take(eli, 'scales');
  await signWeighings(tv, eli);
  await putDown(eli, 'manifest');
  await putDown(eli, 'scales');
  await appeal(table, eli);
  await turn(mira, 'hour');
  const dial = mira.locator('[data-hour-dial]');
  await dragAcross(mira, dial, .887, .113, .5, {
    beforeRelease: async () => {
      await mira.getByText('Hora IX · Release to mark').waitFor();
      assert.equal(await mira.locator('[data-share-reading=C]:visible').count(), 0);
    },
  });
  assert.equal(await button(mira, 'Mark Hora IX').getAttribute('aria-pressed'), 'true');
  await button(mira, 'Mark Hora VIII').tap();
  for (const [width, height] of [[568, 320], [320, 568]]) {
    await mira.setViewportSize({ width, height });
    await fitsPhone(mira, 'night-watch dial');
    assert.equal(await button(mira, 'Mark Hora VIII').getAttribute('aria-pressed'), 'true');
  }
  await visit(eli, 'table');
  await item(eli, 'ask', 'lamp').tap();
  await item(mira, 'accept', 'lamp').tap();
  await item(eli, 'return', 'lamp').waitFor({ state: 'attached' });

  // Chromium suspends a background page. The host can recall its item
  // without waiting for the phone to wake up.
  const cdp = await eli.context().newCDPSession(eli);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await recall(tv, 'Oil lamp');
  await visit(mira, 'table');
  await item(mira, 'take', 'lamp').waitFor();
  await take(mira, 'lamp');
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await item(eli, 'ask', 'lamp').waitFor();
  assert.equal(await item(eli, 'return', 'lamp').count(), 0);
  await log(mira, 'CAVE-06', 'C');
  await eli.locator('[data-logged="C"]').first().waitFor({ state: 'attached' });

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
  await mira.locator('[data-logged="C"]').first().waitFor({ state: 'attached' });
});

async function checkLargeTable(t, size) {
  const table = await openTable(t, size);
  const { tv, phones } = table;
  await openLedgers(table, size === 16);

  // The original six-seat session check silently discarded later credentials
  // on reload. Verify that each returning phone still has the right object.
  const holders = [...phones.slice(0, 7), phones.at(-1)];
  const objects = ['census', 'chart', 'manifest', 'abacus', 'astrolabe', 'scales', 'lamp', 'log'];
  for (const i of [6, 7]) {
    await take(holders[i], objects[i]);
    await holders[i].reload();
    await item(holders[i], 'return', objects[i]).waitFor({ state: 'attached' });
    await item(phones[0], 'ask', objects[i]).waitFor();
  }
  await Promise.all(holders.slice(0, 6).map((phone, i) => take(phone, objects[i])));
  await checkLayout(tv, phones);

  if (size === 16) {
    const clerk = holders[0];
    await visit(clerk, 'table');
    await item(clerk, 'offer', 'census').tap();
    assert.ok(await button(clerk, 'Offer to Eli').isDisabled());
    for (let i = 0; i < 3; i++) await button(clerk, 'Next clerks').tap();
    await inView(button(clerk, 'Offer to Ivy'));
    assert.ok(await button(clerk, 'Offer to Ivy').isDisabled());
    assert.ok(await button(clerk, 'Offer to Jules').isEnabled());
    await closePaper(clerk);
    await visit(clerk, 'desk');
  }

  // At capacity there are now eight free hands. Four take the references
  // alongside the occupied ledgers and pass them to the remaining four.
  const readers = phones.slice(7, -1);
  const slips = ['witness', 'hours', 'survey', 'tariff'];
  await Promise.all(readers.slice(0, 4).map((phone, i) => take(phone, slips[i])));
  await checkLayout(tv, phones);
  for (const [i, recipient] of readers.slice(4).entries()) {
    const id = slips[i];
    await tableItem(recipient, id);
    await item(recipient, 'ask', id).tap();
    await item(readers[i], 'accept', id).tap();
    await item(recipient, 'return', id).waitFor({ state: 'attached' });
    await item(readers[i], 'ask', id).waitFor();
    await recipient.locator(`button[data-note="${id}"]`).waitFor();
    assert.equal(await readers[i].locator(`button[data-note="${id}"]`).count(), 0);
  }
  await checkLayout(tv, phones);
  if (size === 16) {
    await readers[6].locator('[data-survey-mark="195"]').tap();
    await Promise.all(readers.slice(4).map((phone, i) =>
      phone.locator(`button[data-note="${slips[i]}"]`).tap()));
    await visit(holders[0], 'notes');
    await holders[0].getByText('Shared notes · 4').waitFor();
    await splitLedgers(table, holders, readers);
    await finishCase(table);
  } else {
    await Promise.all([pass(holders[6], holders[7], 'lamp'), pass(holders[5], holders[2], 'scales')]);
    await Promise.all([readCustoms(tv, holders[7], holders[6]), signWeighings(tv, holders[2])]);
    await appeal(table, holders[5]);
  }
}

test('four phones can investigate in parallel and clear a porter from the shared evidence', {
  timeout: 80_000, skip: process.env.SOFA_DOSSIER_FULL_TABLE !== '1',
}, async t => {
  const table = await openTable(t, 4);
  await openLedgers(table);
  const { tv, phones: [gate, reader, manifest, advocate] } = table;
  await Promise.all([take(gate, 'log'), take(manifest, 'manifest')]);
  await Promise.all([take(gate, 'lamp'), take(manifest, 'scales')]);
  await advocate.setViewportSize({ width: 320, height: 568 });
  await Promise.all([readCustoms(tv, gate, reader, true), signWeighings(tv, manifest, true)]);
  await appeal(table, advocate);
});

test('eight phones can divide the ledgers and tools after a seventh-seat reload', { timeout: 90_000 }, async t => {
  await checkLargeTable(t, 8);
});

test('twelve phones can fill every ledger, tool and loose slip and then hear the appeal', {
  timeout: 120_000, skip: process.env.SOFA_DOSSIER_FULL_TABLE !== '1',
}, async t => {
  await checkLargeTable(t, 12);
});

test('sixteen phones restore packets, split all four ledgers, compare three roads and deliver one letter', {
  timeout: 180_000, skip: process.env.SOFA_DOSSIER_FULL_TABLE !== '1',
}, async t => {
  await checkLargeTable(t, 16);
});

test('Escape Room hints are private, deliberate and follow a live hand without disturbing a draft', {
  timeout: 75_000,
}, async t => {
  const room = await openTable(t, 2);
  const { tv, phones: [clerk, partner] } = room;
  const hint = button(clerk, 'Hint');
  const note = clerk.locator('dialog.private-note');
  await hint.tap();
  await note.getByText('Where to begin').waitFor();
  await button(note, 'Close').tap();
  await take(clerk, 'gate');
  await button(clerk, 'DISP-53').tap();
  await hint.tap();
  await note.getByText(/watchman/).waitFor();
  await button(note, /Step 2/).tap();
  await button(note, 'See solution…').tap();
  await note.getByText(/only you will see it/i).waitFor();
  assert.doesNotMatch(await note.innerText(), /53 and 68/);
  await button(note, 'Keep trying').tap();
  await note.getByText(/same gate/).waitFor();
  await button(note, 'See solution…').tap();
  await button(note, 'Reveal answer').tap();
  await note.getByText(/Seal 53 and 68/).waitFor();
  assert.equal(await tv.getByText(/Seal 53 and 68/).count(), 0);
  assert.equal(await partner.getByText(/Seal 53 and 68/).count(), 0);
  await button(note, /Back to work/).tap();
  assert.equal(await button(clerk, 'DISP-53').getAttribute('aria-pressed'), 'true');
  await hint.tap();
  await note.getByText(/watchman/).waitFor();
  assert.doesNotMatch(await note.innerText(), /53 and 68/);
  await recall(tv, 'Gate watch');
  await note.waitFor({ state: 'detached' });
  await openLedgers(room);
  assert.doesNotMatch(await tv.locator(".chancery-ledger").innerText(), /Which household|Share a reading|Astrolabe Offset|Two signed weighings|Optional records/);
  await clerk.locator('[data-notice]').waitFor({ state: 'hidden' });
  await clerk.setViewportSize({ width: 320, height: 488 });
  await fitsPhone(clerk, 'escape shelves');
  assert.deepEqual(await tv.locator('[aria-label="Tools"] .ledger-line h3').allTextContents(),
    ['Astrolabe', 'Scales', 'Abacus', 'Oil lamp']);
  assert.deepEqual(await clerk.locator('.tool-shelf [data-item]').evaluateAll(els => els.map(el => el.dataset.item)),
    ['astrolabe', 'scales', 'abacus', 'lamp']);
  await take(clerk, 'census');
  assert.equal(await clerk.locator('[data-quick]').count(), 0);
  assert.doesNotMatch(await clerk.locator('.audit-order').innerText(), /tariff|abacus|gate log/i);
  await take(partner, 'abacus');
  await hint.tap();
  await note.getByText(/two sums/).waitFor();
  assert.doesNotMatch(await note.innerText(), /F-47|tariff|abacus|gate log/i);
  await button(note, /Step 2/).tap();
  await note.getByText(/tariff.*abacus/i).waitFor();
  await clerk.setViewportSize({ width: 640, height: 320 });
  await inView(button(note, 'See solution…'));
  await button(note, 'See solution…').tap();
  await inView(button(note, 'Reveal answer'));
  await button(note, 'Reveal answer').tap();
  await note.getByText(/24 ÷ 4.*F-47/).waitFor();
  await inView(button(note, /Back to work/));
  await button(partner, 'Hint').tap();
  const other = partner.locator('dialog.private-note');
  await other.getByText(/two sums/).waitFor();
  assert.doesNotMatch(await other.innerText(), /F-47|tariff/);
  await button(other, 'Close').tap();
  await tv.keyboard.press('Space');
  await note.waitFor({ state: 'detached' });
  await tv.keyboard.press('Space');
  await hint.waitFor();
  assert.equal(await note.count(), 0);
  await clerk.setViewportSize({ width: 320, height: 568 });
  await button(clerk, 'Archive').tap();
  const archive = clerk.getByRole('dialog', { name: 'Archive desk' });
  await archive.locator('[data-leaf=copies]:visible').tap();
  const extracts = archive.locator('[data-page=copies]:visible');
  assert.match(await extracts.innerText(), /tallow lamp/i);
  assert.doesNotMatch(await extracts.innerText(), /Ledger/);
  await button(archive, 'Relief cache').tap();
  assert.doesNotMatch(await archive.innerText(), /Ledger D/);
  await archive.locator('[data-leaf=solve]:visible').tap();
  await button(archive, 'Sack 1').tap();
  await button(archive, 'Hint').tap();
  await note.getByText(/three crews/).waitFor();
  await clerk.keyboard.press('Escape');
  await note.waitFor({ state: 'detached' });
  assert.equal(await button(archive, 'Sack 1').getAttribute('aria-pressed'), 'true');
  await button(archive, 'Hint').tap();
  await note.getByText(/three crews/).waitFor();
  await tv.keyboard.press('Space');
  await note.waitFor({ state: 'detached' });
  await archive.waitFor({ state: 'hidden' });
  await tv.keyboard.press('Space');
  await archive.waitFor();
  assert.equal(await note.count(), 0);
  assert.equal(await button(archive, 'Sack 1').getAttribute('aria-pressed'), 'true');
  await button(archive, 'Close archive').tap();
  await visit(clerk, 'leads');
  await clerk.locator('[data-open-register]').tap();
  const oil = clerk.getByRole('dialog', { name: 'Beacon register' });
  await button(oil, 'Hint').tap();
  await note.getByText(/hold oil/).waitFor();
  await verifyLead(partner, 'register', 'dusk');
  await note.waitFor({ state: 'detached' });
  await oil.locator('[data-verified-register]').waitFor();
  await closePaper(clerk);
  await take(clerk, 'log');
  await take(clerk, 'lamp');
  await hint.tap();
  await button(note, /Faded ink/).tap();
  await note.getByText(/Soot obscures/).waitFor();
  assert.doesNotMatch(await note.innerText(), /Amos|stall|Hora/);
  await button(note, 'Close').tap();
  await turn(clerk, 'hour');
  await hint.tap();
  await button(note, /Arrival hour/).tap();
  await note.getByText(/Amos/).waitFor();
  assert.doesNotMatch(await note.innerText(), /knot|door|soot|oil lamp/i);
  await button(note, /Show the link/).tap();
  await note.getByText(/oil lamp’s Hour tab/).waitFor();
  assert.doesNotMatch(await note.innerText(), /CAVE-/);
  await button(note, 'Close').tap();
  await clerk.locator('[data-hour-dial]:visible').waitFor();
});

test('Private pencil marks follow the clerk through clue swaps and stay off the next phone', async t => {
  const room = await openTable(t, 2);
  const [writer, reader] = room.phones;
  await openLedgers(room);
  for (const [id, leaf, selector, code] of [
    ['census', 'roll', '.households', 'F-47'],
    ['log', 'stalls', '.stall-pair', 'CAVE-06']
  ]) {
    const first = phone => phone.locator(selector + ' button:visible').first();
    await take(writer, id);
    await turn(writer, leaf);
    await first(writer).tap();
    assert.equal(await first(writer).getAttribute('aria-pressed'), 'true');
    await turn(writer, 'file');
    await writer.locator('[data-candidate]:visible').tap();
    await writer.locator('[data-option="' + code + '"]').tap();
    await take(writer, 'tariff');
    await take(reader, id);
    await turn(reader, leaf);
    assert.equal(await first(reader).getAttribute('aria-pressed'), 'false');
    await turn(reader, 'file');
    assert.equal(await reader.locator('[data-candidate]:visible').getAttribute('data-candidate'), '');
    await take(reader, 'survey');
    await take(writer, id);
    await turn(writer, leaf);
    assert.equal(await first(writer).getAttribute('aria-pressed'), 'true');
    await turn(writer, 'file');
    assert.equal(await writer.locator('[data-candidate]:visible').getAttribute('data-candidate'), code);
  }
});

test('Guided keeps tool shortcuts and the paired desk order after a TV reload', async t => {
  const room = await openTable(t, 1, undefined, 'GUIDED');
  await openLedgers(room);
  const [p] = room.phones;
  assert.deepEqual(await room.tv.locator('[aria-label="Tools"] .ledger-line h3').allTextContents(),
    ['Abacus', 'Astrolabe', 'Oil lamp', 'Scales']);
  await take(p, 'census');
  await p.getByText(/silver tariff in Loose slips/i).waitFor();
  await p.locator('[data-quick=abacus]').tap();
  await turn(p, 'abacus');
  await fitsPhone(p, 'guided abacus');
});

test('Master Detective on one phone offers private help for the extra torn records', async t => {
  const { phones: [p] } = await openTable(t, 1, undefined, 'MASTER_DETECTIVE');
  await p.locator('[data-dispatch-open]').tap();
  const desk = p.getByRole('dialog', { name: 'Dispatch desk' });
  await desk.locator('[data-review="DISP-14-gate"]').waitFor();
  await button(desk, 'Hint').tap();
  const note = p.locator('dialog.private-note');
  await note.getByText(/surviving fragment/).waitFor();
  await button(note, /Step 2/).tap();
  await note.getByText(/single sleeve/).waitFor();
  await button(note, 'See solution…').tap();
  await button(note, 'Reveal answer').tap();
  await note.getByText(/12 drachmae/).waitFor();
  await button(note, 'Close').tap();
  await button(desk, '12 drachmae').tap();
  await desk.locator('[data-dispatch-signed]').waitFor();
  await closePaper(p);
});

test('A rejected hint can be retried on the same step without changing the report', async t => {
  const { phones: [clerk] } = await openTable(t, 1);
  await take(clerk, 'gate');
  await button(clerk, 'DISP-53').tap();
  const note = clerk.locator('dialog.private-note');
  const requests = [];
  await clerk.route('**/action', async route => {
    const action = route.request().postDataJSON()?.action;
    if (action?.type === 'LOG_HINT_USED') {
      requests.push([action.stage, action.tier]);
      if (requests.length === 1) {
        await route.fulfill({ status: 409, json: { code: 'room_changed' } });
        return;
      }
    }
    await route.continue();
  });
  await button(clerk, 'Hint').tap();
  await button(note, 'Try again').tap();
  await note.getByText(/watchman/).waitFor();
  assert.deepEqual(requests, [['GATE', 1], ['GATE', 1]]);
  assert.doesNotMatch(await note.innerText(), /53 and 68/);
  await button(note, 'Close').tap();
  assert.equal(await button(clerk, 'DISP-53').getAttribute('aria-pressed'), 'true');
});

test('room code reveals a mid-case QR and a departing clerk frees their seat and clue', { timeout: 60_000 }, async t => {
  const { tv, phones: [first] } = await openTable(t, 1);
  const code = button(tv, /Join case .* by QR code/);
  const link = tv.getByRole('link', { name: 'Open phone link' });
  await code.hover();
  await link.locator('svg').waitFor();
  await tv.mouse.move(0, 0);
  await link.waitFor({ state: 'hidden' });
  await code.focus();
  await link.waitFor();
  await tv.keyboard.press('Escape');
  await link.waitFor({ state: 'hidden' });
  await code.click();
  await tv.mouse.move(0, 0);
  await link.waitFor();
  const url = new URL(await link.getAttribute('href'));
  const late = await tv.context().browser().newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  late.setDefaultTimeout(8000);
  await late.goto(new URL(tv.url()).origin + url.pathname + url.search);
  const name = late.getByLabel('Clerk Name');
  await name.fill('Ruth');
  await button(late, /^Sit down$/i).tap();
  await take(late, 'gate');
  await late.getByTitle('Rename, change case or adjust sound').tap();
  await button(late, /Leave case/).tap();
  await name.waitFor();
  await take(first, 'gate');
  await name.fill('Ruth');
  await button(late, /^Sit down$/i).tap();
  await take(late, 'wax');
  await checkLayout(tv, [first, late]);
});

test('Story so far stays on one screen, remembers the watch, and keeps later scenes sealed', { timeout: 60_000 }, async t => {
  const { tv, phones: [phone] } = await openTable(t, 1);
  const writes = [];
  for (const page of [tv, phone]) {
    page.on('request', r => { if (r.url().endsWith('/action')) writes.push(r.method()); });
  }
  const history = page => page.getByRole('dialog', { name: 'Story so far' });
  await button(tv, 'Story so far').click();
  const album = history(tv);
  await album.getByAltText('Five Packets').waitFor();
  await album.getByText('3 / 3', { exact: true }).waitFor();
  assert.ok(await button(album, 'Next').isDisabled());
  await button(album, 'Previous').click();
  await album.getByAltText('The Chancery Desk').waitFor();
  await button(album, 'Previous').click();
  await album.getByAltText('The Eastern Riders').waitFor();
  assert.ok(await button(album, 'Previous').isDisabled());
  await tv.keyboard.press('ArrowRight');
  await album.getByAltText('The Chancery Desk').waitFor();
  await tv.keyboard.press('Escape');
  await album.waitFor({ state: 'hidden' });
  await phone.getByTitle('Rename, change case or adjust sound').tap();
  await button(phone, 'Story so far').tap();
  const copy = history(phone);
  await copy.getByAltText('Five Packets').waitFor();
  await button(copy, 'Previous').tap();
  await copy.getByAltText('The Chancery Desk').waitFor();
  await button(copy, 'Previous').tap();
  await copy.getByAltText('The Eastern Riders').waitFor();
  await button(copy, 'Close').tap();
  await button(phone, 'Close').tap();
  assert.deepEqual(writes, []);
  await take(phone, 'gate');
  await tv.reload();
  await button(tv, 'Story so far').click();
  await album.getByAltText('Five Packets').waitFor();
  assert.ok(await button(album, 'Next').isDisabled());
});

test('Story so far grows with the case without announcing the beacon or the ending early', { timeout: 60_000 }, async t => {
  const room = await openTable(t, 1);
  const { tv } = room;
  await openLedgers(room);
  const album = tv.getByRole('dialog', { name: 'Story so far' });
  const checkLast = async (title, count) => {
    await button(tv, 'Story so far').click();
    await album.getByAltText(title, { exact: true }).waitFor();
    await album.getByText(count + ' / ' + count, { exact: true }).waitFor();
    assert.ok(await button(album, 'Next').isDisabled());
    await button(album, 'Close').click();
  };
  const advance = async () => {
    await tv.keyboard.press('h');
    const controls = tv.getByRole('dialog', { name: 'Host Controls' });
    await button(controls, /Skip this chapter/).click();
    await button(controls, 'Close').click();
    await skip(tv);
  };
  await checkLast('The Locked Room', 4);
  await advance();
  await checkLast('A Stall in Zone S', 5);
  await advance();
  await checkLast('Defection Before Sunrise', 7);
  await advance();
  // Skipping the final task does not earn the beacon scene.
  await checkLast('Crossing into Egypt', 9);
});

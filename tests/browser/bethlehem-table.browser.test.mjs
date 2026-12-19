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

async function closePaper(phone) {
  const dialog = phone.getByRole('dialog');
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), 'the paper overflows its dialog');
  await phone.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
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
    await phone.locator(`button[data-${task}="${key}"]`).tap();
    await phone.locator(`button[data-answer="${answer}"]`).tap();
    await phone.locator('[data-dispatch-signed]').waitFor();
    await closePaper(phone);
  }));
  // A report holder should see every signature, even after a simultaneous burst.
  const clerk = phones[0];
  await clerk.locator('[data-dispatch-open]').tap();
  for (const [task, key] of jobs) {
    await clerk.locator(`[data-${task}="${key}"][data-signed="true"]`).waitFor();
  }
  await closePaper(clerk);
  await checkLayout(tv, phones);
}

async function openLedgers({ tv, phones }, restore = false) {
  const [gate, wax = gate] = phones;
  await take(gate, 'gate');
  if (wax !== gate) {
    await take(wax, 'wax');
    assert.equal(await wax.getByRole('heading', { name: 'Gate watch' }).count(), 0);
  }
  if (restore) await repairDispatches({ tv, phones });
  for (const id of ['DISP-53', 'DISP-68']) await button(gate, id).tap();
  await button(gate, 'File Gate Report').tap();
  await gate.getByText(/Gate report filed/i).first().waitFor();
  if (wax === gate) await take(wax, 'wax');
  for (const id of ['DISP-41', 'DISP-53']) await button(wax, id).tap();
  await button(wax, 'File Wax Report').tap();
  await tv.getByText('Astrolabe Offset', { exact: true }).waitFor();
  for (const phone of phones) await item(phone, 'take', 'log').waitFor();
  if (restore && phones.length === 16) {
    const invitations = await Promise.all(phones.map(phone => phone.locator('[data-follow]').innerText()));
    assert.equal(new Set(invitations).size, phones.length, 'each free hand starts on a different question');
    // The opening reports should never cut off a half-finished inquiry.
    const investigator = phones.at(-1);
    await investigator.reload();
    await investigator.locator('[data-dispatch-open]').tap();
    await investigator.locator('[data-accuse="Uri"]').tap();
    await investigator.locator('[data-forger="Uri"]').waitFor();
    await closePaper(investigator);
  }
  await checkLayout(tv, phones);
}

async function log(phone, code, ledger) {
  await phone.getByRole('combobox').selectOption(code);
  await button(phone, 'Log').tap();
  if (ledger !== 'D') await phone.locator(`[data-logged="${ledger}"]`).first().waitFor();
}

async function verifyLead(phone, task, answer) {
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
  await chart.locator('[data-saved-reading="B"][data-evidence="105"]').waitFor();
}

async function surveyStars({ tv, phones }) {
  const [surveyor, chart, operator, keeper] = phones;
  await chart.locator('[data-follow="chart"]').tap();
  await item(chart, 'return', 'chart').waitFor();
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
  const signed = chart.locator('[data-saved-reading="B"][data-evidence="105"]');
  assert.match(await signed.innerText(), /Jo/);
  await signed.tap();
  await log(chart, 'B-31', 'B');
  for (const phone of phones) await phone.locator('[data-logged="B"]').first().waitFor();
  await item(operator, 'return', 'astrolabe').waitFor();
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

test('three phones retain a signed sighting when the observer goes to sleep', {
  timeout: 80_000, skip: process.env.SOFA_DOSSIER_FULL_TABLE !== '1',
}, async t => {
  const table = await openTable(t, 3);
  const { tv, phones: [clerk, chart, observer] } = table;
  await openLedgers(table, true);
  await Promise.all([take(clerk, 'census'), take(chart, 'chart'), take(observer, 'astrolabe')]);
  await sendSighting(tv, observer, chart);

  const cdp = await observer.context().newCDPSession(observer);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await recall(tv, 'Astrolabe');
  await item(chart, 'take', 'astrolabe').waitFor();
  await take(clerk, 'astrolabe');
  // An unrelated census roll must not hide the recovered instrument.
  await item(clerk, 'return', 'census').waitFor();
  await button(clerk, /\+15° CW/i).tap();
  await tv.getByText('90°', { exact: true }).first().waitFor();
  await chart.reload();
  await chart.locator('[data-saved-reading="B"][data-evidence="105"]').tap();
  await log(chart, 'B-31', 'B');
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await observer.locator('[data-logged="B"]').first().waitFor();
  await observer.locator('.table-notes summary').tap();
  await observer.getByText('Reading by Jo', { exact: true }).waitFor();
  assert.equal(await item(observer, 'return', 'astrolabe').count(), 0);
  assert.ok(await item(clerk, 'return', 'astrolabe').isVisible());
  await checkLayout(tv, table.phones);
});

async function pass(from, to, id) {
  await item(to, 'ask', id).tap();
  await item(from, 'accept', id).tap();
  await item(to, 'return', id).waitFor();
  await item(from, 'return', id).waitFor({ state: 'detached' });
}

async function putDown(phone, id) {
  const control = item(phone, 'return', id);
  await control.tap();
  await control.waitFor({ state: 'detached' });
}

// Drive the touch stack as well as the alternative tap and keyboard paths.
async function sweepLamp(phone) {
  const lamp = phone.locator('[data-lamp]');
  await lamp.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const { x, y, width, height } = await lamp.boundingBox();
  const cdp = await phone.context().newCDPSession(phone);
  try {
    // Model a 450 ms sweep and a 150 ms hold at the knot. Dispatching
    // these at CPU speed triggers Chromium's post-fling tap suppression.
    const end = Date.now() / 1000;
    for (const dx of [0, .25, .5, .75, 1]) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: dx === 0 ? 'touchStart' : 'touchMove', timestamp: end - .6 + dx * .45,
        touchPoints: [{ x: x + width * (.5 + dx), y: y + height / 2 }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', timestamp: end, touchPoints: [] });
  } finally {
    await cdp.detach();
  }
}

// Pass the partly read page, leaving the lamp behind. The recipient must
// be able to publish the first passage but not to read the other fold.
async function readCustoms(tv, gate, reader, sweep = false) {
  const customs = phone => phone.locator('button[data-note="customs"]');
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
  await item(reader, 'return', 'log').waitFor();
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
  await gate.locator('button[data-note="customs"]:disabled').waitFor();
  await gate.locator('[data-mark="lodging"]').press('Enter');
  await gate.locator('button[data-note="lodging"]').waitFor();
}

async function signWeighings(tv, manifest, all = false, scales = manifest) {
  for (let i = 0; i < 3; i++) await button(manifest, /crack wax seal/i).tap();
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
      await manifest.locator('[data-logged="D"]').first().waitFor();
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
    await button(advocate, /More leads/).tap();
    await advocate.locator('[data-open-appeal]').tap();
  }
  const dialog = advocate.getByRole('dialog');
  const release = dialog.locator('select[data-appeal-release]');
  const detain = dialog.locator('select[data-appeal-detain]');
  const sign = dialog.locator('[data-submit-appeal]');
  if (phones.length === 4) {
    await dialog.locator('tbody tr').nth(5).waitFor();
    assert.ok(await dialog.evaluate(el => el.scrollHeight > el.clientHeight), 'exercise a long petition');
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
    await take(phone, tool);
  }
  await pair('census', 'abacus');
  await setRate(phone);
  await log(phone, 'F-47', 'A');
  await pair('chart', 'astrolabe');
  await rotate(tv, phone);
  await log(phone, 'B-31', 'B');
  await pair('log', 'lamp');
  await readCustoms(tv, phone, phone);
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
  await lamp.locator('[data-mark="customs"]').tap();
  const customs = gate.locator('button[data-note="customs"]');
  await customs.waitFor();
  assert.equal(await lamp.getByText(/Empty cedar chests/).count(), 0);
  assert.equal(await tv.locator('[data-tv-customs]').count(), 0);
  await customs.tap();
  await tv.locator('[data-tv-customs]').waitFor();
  await lamp.locator('[data-mark="lodging"]').tap();
  await gate.locator('button[data-note="lodging"]').tap();
  await button(lamp, 'Mark Hora VIII').tap();
  await lamp.locator('[data-send-hour]').tap();
  await gate.locator('[data-use-hour="8"]').waitFor();
}

async function checkWitness(reader) {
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
  await advocate.locator('[data-open-appeal]').tap();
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
    await phone.locator('[data-open-roads]').filter({ hasText: `Check ${title} · ${task}` }).tap();
    await phone.locator(`[data-road="${road}"][aria-pressed="true"]`).waitFor();
    await phone.locator(`[data-lead="${lead}"]`).filter({ hasText: 'Try this' }).tap();
    await phone.locator(`[data-road-choice="${answer}"]`).tap();
    await phone.locator('[data-sign-road]').tap();
    await phone.locator(`[data-road-read="${lead}"]`).waitFor();
    await closePaper(phone);
  }));
}

async function finishCase(table) {
  const { tv, phones } = table;
  const solo = phones.length === 1;
  const at = index => phones[solo ? 0 : index];
  await skip(tv);
  if (!solo) await appeal(table, at(10));

  async function turnRing(turns, i) {
    const phone = at(7 + i);
    const ring = 'ABCD'[i];
    if (solo) await take(phone, 'ring' + i);
    assert.equal(await button(phone, 'Increase Ring ' + 'BCDA'[i]).isDisabled(), true);
    for (let j = 1; j <= Math.abs(turns); j++) {
      await button(phone, (turns < 0 ? 'Decrease' : 'Increase') + ' Ring ' + ring).tap();
      await tv.getByText(`Ring ${ring} reads ${(10 + Math.sign(turns) * j) % 10}`, { exact: true }).waitFor();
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
    await navigator.locator('[data-open-roads]').tap();
    await navigator.getByText('From the forgery case', { exact: true }).waitFor();
    await closePaper(navigator);
    await checkLayout(tv, phones);
  }
  await take(navigator, 'pencil');
  const trail = ['N0'];
  for (const step of ['N3', 'N5', 'N8', 'N9']) {
    await button(navigator, new RegExp('^' + step + ' ')).tap();
    trail.push(step);
    await navigator.getByText('Plotted: ' + trail.join(' → ') + ' (').waitFor();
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
    await participant.locator('[data-porter-letter]').getByText(/Neri/).waitFor();
    assert.equal(await participant.locator('[data-road-letter]').count(), solo ? 0 : 1);
    if (!solo) assert.match(await participant.locator('[data-road-letter="wadi"]').innerText(), /Yael/);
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
  await readCustoms(tv, mira, eli);
  await eli.getByText('Shared notes · 2').tap();
  await eli.getByText(/Empty cedar chests/).first().waitFor();
  await take(eli, 'manifest');
  await take(eli, 'scales');
  await signWeighings(tv, eli);
  await putDown(eli, 'manifest');
  await putDown(eli, 'scales');
  await appeal(table, eli);
  await button(mira, 'Mark Hora VIII').tap();
  await item(eli, 'ask', 'lamp').tap();
  await item(mira, 'accept', 'lamp').tap();
  await item(eli, 'return', 'lamp').waitFor();

  // Chromium suspends a background page. The host can recall its item
  // without waiting for the phone to wake up.
  const cdp = await eli.context().newCDPSession(eli);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await recall(tv, 'Oil lamp');
  await item(mira, 'take', 'lamp').waitFor();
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
  await openLedgers(table, size === 16);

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
    await readers[6].locator('[data-survey-mark="195"]').tap();
    await Promise.all(readers.slice(4).map((phone, i) =>
      phone.locator(`button[data-note="${slips[i]}"]`).tap()));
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

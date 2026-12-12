import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startLanServer } from '../../server/lan.mjs';

const button = (page, name) => page.getByRole('button', { name });
const skipPanel = tv => button(tv, /^skip$/i).click();

async function fileReport(phone, candidates, file) {
  const report = button(phone, file);
  assert.equal(await report.isDisabled(), true);
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Dispatch fits without horizontal scrolling');
  for (const id of candidates) {
    const option = phone.getByRole('button', { name: id, exact: true });
    const bounds = await option.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= phone.viewportSize().width, `${id} fits on the phone`);
    await option.tap();
    assert.equal(await option.getAttribute('aria-pressed'), 'true');
  }
  await report.tap();
}

async function openArchive(phone, prompt = false) {
  const entry = prompt ? button(phone, /a note for the archivist/i) : button(phone, /^archive$/i);
  await entry.tap();
  const desk = phone.getByRole('dialog', { name: 'Archive desk' });
  await desk.waitFor();
  return desk;
}

async function restoreHouse(house) {
  for (const symbol of ['Palm', 'Reed', 'Jar', 'Dove']) await button(house, 'Add ' + symbol).tap();
  await button(house, 'Close archive').tap();
  await house.waitFor({ state: 'hidden' });
  await openArchive(house.page());
  assert.equal(await button(house, /remove .*arrival/i).count(), 4, 'The unfinished arrival order survives a round trip to a ledger');
  await button(house, 'Give key to Jar').tap();
  await button(house, 'Restore safe house').tap();
}

async function packCache(cache) {
  // The first pair goes to the mill, which is already selected.
  for (const action of ['Sack 1', 'Sack 3', 'Well', 'Sack 2', 'Sack 6', 'Oven', 'Sack 4', 'Sack 5']) {
    await button(cache, action).tap();
  }
}

async function claimLedger(phone, desk) {
  await button(phone, new RegExp(desk + ' Open', 'i')).tap();
  await button(phone, /take desk/i).tap();
  await button(phone, /set down/i).waitFor();
}

async function prepareLedger(phone, desk) {
  const answer = { A: 'F-47', B: 'B-31', C: 'CAVE-06', D: 'F-13' }[desk];
  const choice = phone.getByRole('combobox');
  const log = button(phone, /^Log$/i);
  const reading = text => phone.getByRole('status').filter({ hasText: text });
  await choice.selectOption(answer);
  assert.equal(await log.isDisabled(), true, `Ledger ${desk} needs its instrument as well as the answer`);
  if (desk === 'A') {
    for (const rate of [3, 4]) {
      await button(phone, /increase exchange rate/i).tap();
      await reading(`${rate} denarii per shekel`).waitFor();
    }
  } else if (desk === 'B') {
    // Add five turns before the server can acknowledge even the first one.
    await button(phone, /\+15° CW/i).evaluate(key => {
      for (let i = 0; i < 5; i++) key.click();
    });
    await phone.getByText('TA-2 · 105°', { exact: true }).waitFor();
  } else if (desk === 'C') {
    await button(phone, /^mark hora VIII$/i).tap();
    await reading('Hora VIII').waitFor();
  } else {
    const wax = button(phone, /crack wax seal/i);
    for (let fracture = 0; fracture < 3; fracture++) await wax.tap();
    await wax.waitFor({ state: 'hidden' });
    await button(phone, /weigh chest-5/i).tap();
    for (const weight of ['+10m', '+10m', '−1m']) await phone.getByRole('button', { name: weight, exact: true }).tap();
    const measurement = reading('19 minas');
    await measurement.waitFor();
    await button(phone, /^A (Logged|Ada)$/i).tap();
    await measurement.waitFor({ state: 'hidden' });
    await button(phone, /D Yours/i).tap();
    await measurement.waitFor();
    assert.equal(await choice.inputValue(), answer, 'checking another ledger preserves the weighing notes');
  }
  // A long native select used to push the Log button off the narrowest phone.
  const bounds = await log.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= phone.viewportSize().width, 'Log fits on the phone');
  return log;
}

async function correctRoute(navigator, partner, viaCoast) {
  for (const phone of [navigator, partner]) {
    await button(phone, /II\. Route/i).tap();
    assert.equal(await button(phone, /dismiss message/i).count(), 0, 'No feedback from a previous act covers the route');
  }
  const route = ['N0'];
  async function step(node) {
    if (node === 'Undo') route.pop();
    else route.push(node);
    await button(navigator, node === 'Undo' ? /undo/i : new RegExp(node + ' ', 'i')).tap();
    // Wait for the other phone to confirm each preview, including a step back.
    const caption = 'Plotted: ' + route.join(' → ') + ' (';
    for (const phone of [navigator, partner]) await phone.getByText(caption).waitFor();
  }
  for (const node of ['N3', 'N5', 'N7', 'N9']) await step(node);
  await button(navigator, /send escape route/i).tap();
  await navigator.getByText(/patrol at N7 during Hora XI/i).waitFor();
  await button(navigator, /dismiss message/i).tap();
  if (!viaCoast) {
    for (const node of ['Undo', 'Undo', 'Undo', 'N6', 'N8', 'N9']) await step(node);
  }
  // A route that failed unassisted is now possible with an earned pass.
  const guide = viaCoast ? 'Call the couriers' : 'Join the grain carts';
  for (const phone of [navigator, partner]) await button(phone, guide).waitFor();
  await button(navigator, guide).tap();
  for (const phone of [navigator, partner]) await button(phone, /route locked/i).waitFor();
  await button(partner, /^I\. Magi/i).tap();
}

async function startCase(t, [width, height], seats) {
  const host = await startLanServer({ host: '127.0.0.1', port: 0, databasePath: ':memory:' });
  let browser;
  t.after(async () => {
    await browser?.close();
    await host.close();
  });
  browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE });
  const errors = [];
  const writes = [];
  async function screen(label, width, height, mobile = false) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${label}: ${response.status()} ${new URL(response.url()).pathname}`);
    });
    page.on('request', request => {
      const url = new URL(request.url());
      if (request.method() === 'POST') writes.push(url.pathname);
      if (url.pathname.startsWith('/api/') && url.search && url.search !== '?lookup=1') errors.push(`${label}: unexpected API query`);
    });
    return page;
  }

  const tv = await screen('TV', width, height);
  await tv.goto(host.origin + '/#party');
  const card = tv.locator('.game-card[data-game="bethlehem-dossier"]');
  await card.click();
  await tv.getByRole('link', { name: 'Host on the TV' }).click();
  const qr = tv.getByRole('link', { name: 'Open phone link' });
  const link = new URL(await qr.getAttribute('href'));
  const code = link.searchParams.get('code');
  assert.match(code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
  const joinOrigin = await tv.locator('meta[name="sofa-join-origin"]').getAttribute('content');
  assert.equal(link.href, `${joinOrigin}/?dossier=join&code=${code}`);
  assert.equal(tv.url(), `${host.origin}/?dossier=host&code=${code}`);
  const start = tv.getByRole('button', { name: /open the dossier/i });

  async function join(name, width, height, manual = false) {
    const phone = await screen(name, width, height, true);
    if (manual) {
      await phone.goto(host.origin + '/?party=join');
      await phone.getByLabel('Room code').fill(code);
      await phone.getByRole('button', { name: 'Find party' }).tap();
      await phone.waitForURL(host.origin + link.pathname + link.search);
    } else {
      // Keep the fixture on loopback while exercising the exact QR path and code.
      await phone.goto(host.origin + link.pathname + link.search);
    }
    assert.equal(await phone.getByLabel('Case Code').inputValue(), code);
    await phone.getByLabel('Clerk Name').fill(name);
    await phone.getByRole('button', { name: /sit down/i }).tap();
    await phone.getByText('Seated at the Desk', { exact: true }).waitFor();
    await tv.getByText(name, { exact: true }).waitFor();
    return phone;
  }
  // Join in order so we can check each clerk's assigned slip.
  const phones = [];
  for (const seat of seats) {
    phones.push(await join(...seat));
    if (phones.length === 1) assert.equal(await start.isDisabled(), true);
  }
  await start.click();
  for (const page of [tv, ...phones]) {
    const plate = page.getByAltText('The Eastern Riders');
    await plate.waitFor();
    await plate.evaluate(image => image.decode());
  }
  if (seats.length === 2) {
    const plate = tv.getByAltText('The Eastern Riders');
    await tv.keyboard.press('h');
    const controls = tv.getByRole('dialog', { name: 'Host Controls' });
    await controls.waitFor();
    await tv.keyboard.press('ArrowRight');
    await tv.keyboard.press('Escape');
    await controls.waitFor({ state: 'hidden' });
    await plate.waitFor();
    await button(tv, /Next Plate/i).click();
    await tv.getByAltText('The Chancery Desk').waitFor();
    await tv.keyboard.press('ArrowLeft');
    await plate.waitFor();

    const preview = phones[0].getByRole('button', { name: /Inspect Plate/i });
    await preview.tap();
    const zoom = phones[0].getByRole('dialog', { name: 'The Eastern Riders' });
    await zoom.waitFor();
    await phones[0].keyboard.press('Escape');
    await zoom.waitFor({ state: 'hidden' });
  }
  await skipPanel(tv);
  for (const [seat, phone] of phones.entries()) {
    const gate = seat % 2 === 0;
    await phone.getByRole('heading', { name: gate ? /gate watch/i : /wax standard/i }).waitFor();
    assert.equal(await phone.getByRole('heading', { name: gate ? /wax standard/i : /gate watch/i }).count(), 0);
  }
  await fileReport(phones[0], ['DISP-53', 'DISP-68'], /file gate report/i);
  for (const page of [tv, ...phones]) await page.getByText(/gate report filed/i).first().waitFor();
  await fileReport(phones[1], ['DISP-41', 'DISP-53'], /file wax report/i);
  await tv.getByText('Astrolabe Offset', { exact: true }).waitFor();
  await Promise.all(phones.map(phone => button(phone, /take desk/i).waitFor()));
  async function leaveCase() {
    assert.equal(writes.filter(path => path === '/api/rooms').length, 1);
    const room = '/api/rooms/' + code;
    assert.equal(writes.filter(path => path === room + '/join').length, seats.length);
    assert.ok(writes.every(path => ['/api/rooms', room + '/join', room + '/action'].includes(path)),
      'Every write must use the shared room service');
    await tv.getByRole('link', { name: /back to sofa arcade/i }).click();
    await card.waitFor();
    assert.equal(tv.url(), host.origin + '/#party');
    assert.deepEqual(errors, []);
  }
  return { tv, phones, leaveCase };
}

async function finishCase({ tv, phones, leaveCase }) {
  const [ada, grace] = phones;
  for (const [ring, steps] of [['A', -3], ['B', 1], ['C', -4], ['D', 3]]) {
    for (let i = 0; i < Math.abs(steps); i++) {
      const old = await button(ada, /break red seal/i).innerText();
      await button(ada, (steps > 0 ? 'Increase' : 'Decrease') + ' Ring ' + ring).tap();
      await ada.getByText(old, { exact: true }).waitFor({ state: 'hidden' });
    }
  }
  await button(ada, /break red seal.*seize child/i).tap();
  await skipPanel(tv);
  const viaCoast = phones.length === 6;
  await correctRoute(grace, ada, viaCoast);
  await ada.getByRole('combobox').selectOption('RD-3');
  await button(ada, /amber/i).tap();
  await ada.getByPlaceholder('2 digits').fill('13');
  await button(ada, /light ridge beacon/i).tap();
  await skipPanel(tv);
  await button(grace, /III\. Seal/i).tap();
  await button(grace, /^File$/i).tap();
  const file = grace.getByRole('dialog', { name: 'Case file' });
  await button(file, /see gifts/i).tap();
  await button(file, /^Close$/i).tap();
  await file.waitFor({ state: 'hidden' });
  for (const [index, amount] of ['34', '13', '26'].entries()) {
    await grace.getByRole('spinbutton').nth(index).fill(amount);
  }
  await button(grace, /open border crossing/i).tap();
  await button(tv, /Next Plate/i).click();
  const road = viaCoast ? 'The bell at Gaza' : 'The last jar';
  const sender = viaCoast ? 'The bell keeper' : 'The water carrier';
  await tv.getByRole('heading', { name: road }).waitFor();
  await tv.getByText(/Route by Grace/).waitFor();
  await tv.getByText(viaCoast ? /thanks to Iris/ : /thanks to Grace/).waitFor();
  assert.ok(await tv.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'The full epilogue fits on the TV');
  const letters = await Promise.all(phones.map(async phone => {
    await phone.getByRole('heading', { name: road }).waitFor();
    await button(phone, /^Open letter from/i).tap();
    const opened = phone.getByRole('dialog', { name: /^Letter from/i });
    await opened.waitFor();
    assert.ok(await opened.evaluate(d => d.scrollWidth <= d.clientWidth), 'Letters fit on small phones');
    return opened.getAttribute('aria-label');
  }));
  assert.equal(new Set(letters).size, phones.length, 'Each clerk gets a different account');
  assert.equal(letters[0], 'Letter from ' + sender);

  await button(tv, /story & history/i).click();
  await tv.getByText(/four couriers found shelter/i).waitFor();
  // Readers keep their place as the table advances to the discussion.
  for (const phone of phones) {
    await button(phone, /^Fold letter/i).tap();
    await button(phone, /Your letter/i).waitFor();
  }
  await ada.reload();
  await button(ada, /Your letter/i).tap();
  await ada.getByRole('dialog', { name: letters[0] }).waitFor();
  await ada.keyboard.press('Escape');
  await tv.getByText(/three stores received supplies/i).waitFor();
  for (const card of [1, 2, 3, 4, 5, 6]) {
    const next = button(tv, new RegExp('Next \\(' + card + '/', 'i'));
    await next.waitFor();
    const height = await tv.evaluate(() => document.documentElement.scrollHeight);
    assert.ok(height <= tv.viewportSize().height, 'Debrief card ' + card + ' needs ' + height + 'px on the TV');
    const title = await tv.getByRole('heading', { level: 3 }).last().textContent();
    await grace.getByRole('heading', { name: title, exact: true }).waitFor();
    if (card < 6) await next.click();
    else assert.equal(await next.isDisabled(), true);
  }
  for (const page of [tv, ...phones]) {
    await page.getByText('CLOSED', { exact: true }).waitFor();
    assert.equal(await page.getByText('PAUSED', { exact: true }).count(), 0);
  }
  await leaveCase();
}

test('Bethlehem Dossier shares one TV case with two phones from the shelf through reload and the debrief', { timeout: 100_000 }, async t => {
  const room = await startCase(t, [1440, 900], [['Ada', 360, 800], ['Grace', 320, 568, true]]);
  const { tv, phones: [ada, grace] } = room;
  await button(grace, /A Open/i).tap();
  await button(grace, /take desk/i).tap();
  await ada.getByText(/with Grace \(reading\)/i).waitFor();
  await Promise.all([tv.reload(), grace.reload()]);
  await tv.getByText('Astrolabe Offset', { exact: true }).waitFor();
  await button(grace, /set down/i).tap();
  await button(ada, /take desk/i).waitFor();

  const hint = button(ada, /^Hint$/i);
  await hint.focus();
  await hint.press('Enter');
  const panel = ada.getByRole('dialog', { name: /hint for ledger A/i });
  await panel.waitFor();
  await button(panel, /Step 2/i).tap();
  await ada.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert.ok(await hint.evaluate(el => el === document.activeElement));
  const house = await openArchive(ada);
  const cache = await openArchive(grace);
  await restoreHouse(house);
  await cache.getByText(/restored by Ada/i).waitFor();
  for (const desk of [house, cache]) await button(desk, 'Relief cache').tap();
  await packCache(cache);
  await button(cache, 'Restore relief cache').tap();
  await house.getByText(/restored by Grace/i).waitFor();
  for (const desk of [house, cache]) await button(desk, 'Close archive').tap();

  for (const [phone, desk] of [[ada, 'A'], [grace, 'B'], [ada, 'C'], [grace, 'D']]) {
    await claimLedger(phone, desk);
    const log = await prepareLedger(phone, desk);
    await log.tap();
    if (desk !== 'D') await button(phone, new RegExp(desk + ' Logged', 'i')).waitFor();
    if (desk === 'B') await tv.getByText('75°', { exact: true }).waitFor();
  }
  await skipPanel(tv);
  await finishCase(room);
});

test('Six clerks hand off a desk, work four ledgers and restore both archives in parallel', { timeout: 100_000 }, async t => {
  const seats = [
    ['Ada', 375, 812], ['Grace', 393, 852], ['Lin', 360, 740],
    ['Sam', 320, 568], ['Iris', 390, 844], ['Jo', 412, 915],
  ];
  const room = await startCase(t, [1280, 720], seats);
  const { tv, phones } = room;
  const [ada, grace, lin, sam, iris, jo] = phones;
  for (const [i, desk] of ['A', 'B', 'C', 'D', 'A', 'A'].entries()) {
    await phones[i].getByText('Ledger ' + desk + ' · Open on table').waitFor();
    assert.equal(await button(phones[i], /a note for the archivist/i).count(), i >= 4 ? 1 : 0);
  }
  await claimLedger(iris, 'A');
  await tv.getByText('With Iris', { exact: true }).waitFor();
  await ada.getByText(/with Iris \(reading\)/i).waitFor();
  await button(ada, /take over/i).tap();
  await iris.getByText(/with Ada \(reading\)/i).waitFor();
  assert.equal(await button(iris, /increase exchange rate/i).isDisabled(), true);
  assert.equal(await button(iris, /^log$/i).count(), 0, 'The previous holder can only read the ledger');

  const [house, cache] = await Promise.all([
    openArchive(iris, true), openArchive(jo, true),
    claimLedger(grace, 'B'), claimLedger(lin, 'C'), claimLedger(sam, 'D'),
  ]);
  assert.equal(await button(house, /^safe house$/i).getAttribute('aria-pressed'), 'true');
  assert.equal(await button(cache, /^relief cache$/i).getAttribute('aria-pressed'), 'true');
  for (const [name] of seats.slice(0, 4)) await tv.getByText('With ' + name, { exact: true }).waitFor();

  // Keep all four ledgers open while the last two seats restore separate records.
  const [logs] = await Promise.all([
    Promise.all(['A', 'B', 'C', 'D'].map((desk, i) => prepareLedger(phones[i], desk))),
    restoreHouse(house), packCache(cache),
  ]);
  await tv.getByText('75°', { exact: true }).waitFor();
  await house.getByText(/restored by Iris/i).waitFor();
  await button(house, 'Close archive').tap();
  assert.equal(await button(cache, 'Restore relief cache').isEnabled(), true);

  // Four simultaneous submissions trigger the story while Jo is still packing.
  await Promise.all(logs.map(log => log.tap()));
  for (const phone of phones) await phone.getByAltText('A Stall in Zone S').waitFor();
  await cache.waitFor({ state: 'hidden' });
  await skipPanel(tv);
  await cache.waitFor();
  assert.equal(await button(cache, 'Sack 6').getAttribute('aria-pressed'), 'true');
  await button(cache, 'Restore relief cache').tap();
  await cache.getByText(/restored by Jo/i).waitFor();
  await button(cache, 'Close archive').tap();
  await finishCase(room);
});

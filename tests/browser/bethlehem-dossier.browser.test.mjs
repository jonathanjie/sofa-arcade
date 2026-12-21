import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startLanServer } from '../../server/lan.mjs';

const button = (page, name) => page.getByRole('button', { name });
const skipPanel = tv => button(tv, /^skip$/i).click();

// Expected clues and answers stay independent of the game's puzzle tables.
const firstWatch = {
  gate: ['DISP-53', 'DISP-68'], wax: ['DISP-41', 'DISP-53'],
  ledgers: { A: 'F-47', B: 'B-31', C: 'CAVE-06', D: 'F-13' },
  rate: 4, rotation: 75, hour: 'VIII', chest: 'CHEST-5', gross: 19,
  arrivals: ['Palm', 'Reed', 'Jar', 'Dove'], key: 'Jar', sacks: '132645',
  road: 'RD-3', flame: 'Amber', provisions: { 'Gold (Net)': '34', Frankincense: '13', 'Myrrh (Net)': '26' },
};
const secondWatch = {
  gate: ['DISP-14', 'DISP-29'], wax: ['DISP-29', 'DISP-68'],
  ledgers: { A: 'F-58', B: 'B-38', C: 'CAVE-04', D: 'M-12' },
  rate: 3, rotation: 90, hour: 'VII', chest: 'CHEST-6', gross: 18,
  arrivals: ['Dove', 'Palm', 'Jar', 'Reed'], key: 'Dove', sacks: '342516',
  road: 'RD-4', flame: 'Violet', provisions: { 'Gold (Net)': '35', 'Frankincense (Net)': '30', Myrrh: '12' },
};

const thirdWatch = {
  gate: ['DISP-41', 'DISP-68'], wax: ['DISP-14', 'DISP-68'],
  ledgers: { A: 'F-63', B: 'B-24', C: 'CAVE-02', D: 'F-14' },
  rate: 6, rotation: 60, hour: 'VI', chest: 'CHEST-2', gross: 20,
  arrivals: ['Jar', 'Reed', 'Dove', 'Palm'], key: 'Palm', sacks: '135624',
  road: 'RD-2', flame: 'Amber', provisions: { 'Gold (Net)': '37', Frankincense: '14', 'Myrrh (Net)': '32' },
};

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

async function restoreHouse(house, watch = firstWatch) {
  await house.locator('[data-leaf=copies]:visible').tap();
  await house.locator('[data-leaf=solve]:visible').tap();
  for (const symbol of watch.arrivals) await button(house, 'Add ' + symbol).tap();
  await button(house, 'Close archive').tap();
  await house.waitFor({ state: 'hidden' });
  await openArchive(house.page());
  assert.equal(await button(house, /remove .*arrival/i).count(), 4, 'The unfinished arrival order survives a round trip to a ledger');
  // A correction must appear on the open paper above the desk.
  if (watch === firstWatch) {
    await button(house, 'Give key to Palm').tap();
    await button(house, 'Restore safe house').tap();
    await house.getByRole('alert').filter({ hasText: /Check the relay order/ }).waitFor();
    assert.equal(await button(house, /remove .*arrival/i).count(), 4);
  }
  await button(house, 'Give key to ' + watch.key).tap();
  await button(house, 'Restore safe house').tap();
}

async function packCache(cache, watch = firstWatch) {
  await cache.locator('[data-leaf=copies]:visible').tap();
  await cache.locator('[data-leaf=solve]:visible').tap();
  for (const [i, store] of ['Mill', 'Well', 'Oven'].entries()) {
    await button(cache, store).tap();
    for (const sack of watch.sacks.slice(i * 2, i * 2 + 2)) await button(cache, 'Sack ' + sack).tap();
  }
}

async function claimLedger(phone, desk) {
  await button(phone, new RegExp(desk + ' Open', 'i')).tap();
  await button(phone, /take desk/i).tap();
  await button(phone, /set down/i).waitFor();
}

async function openPage(phone, page) {
  await phone.locator(`[data-leaf="${page}"]:visible`).tap();
  await phone.locator(`[data-page="${page}"]:visible`).waitFor();
}

async function prepareLedger(phone, desk, watch = firstWatch) {
  const answer = watch.ledgers[desk];
  const choice = phone.locator('[data-candidate]:visible');
  const log = button(phone, /^Log$/i);
  const reading = text => phone.getByRole('status').filter({ hasText: text });
  await openPage(phone, 'file');
  await choice.tap();
  const options = phone.getByRole('dialog');
  assert.ok(await options.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth));
  await phone.locator(`[data-option="${answer}"]`).tap();
  assert.equal(await log.isDisabled(), true, `Ledger ${desk} needs its instrument as well as the answer`);
  await openPage(phone, { A: 'abacus', B: 'ring', C: 'hour', D: 'memo' }[desk]);
  if (desk === 'A') {
    for (let rate = 3; rate <= watch.rate; rate++) {
      await button(phone, /increase exchange rate/i).tap();
      await phone.getByText('= ' + rate + ' denarii', { exact: true }).waitFor();
    }
  } else if (desk === 'B') {
    // Queue up to five turns, the room client's one active and four pending actions.
    const turn = button(phone, /\+15° CW/i);
    const burst = Math.min(5, watch.rotation / 15);
    await turn.evaluate((key, count) => {
      for (let i = 0; i < count; i++) key.click();
    }, burst);
    await phone.getByText('Bull · ' + (30 + burst * 15) + '°', { exact: true }).waitFor();
    if (watch === secondWatch) {
      await turn.tap();
      await phone.getByText('Bull · 120°', { exact: true }).waitFor();
    }
  } else if (desk === 'C') {
    await phone.getByRole('button', { name: 'Mark Hora ' + watch.hour, exact: true }).tap();
    await openPage(phone, 'file');
    await reading('Hora ' + watch.hour).waitFor();
  } else {
    const wax = button(phone, /crack wax seal/i);
    for (let fracture = 0; fracture < 3; fracture++) await wax.tap();
    await wax.waitFor({ state: 'hidden' });
    await openPage(phone, 'chests');
    await button(phone, 'Weigh ' + watch.chest).tap();
    const weight = name => phone.getByRole('button', { name, exact: true }).tap();
    await weight('+10m');
    await weight('+10m');
    for (let mass = 20; mass > watch.gross; mass--) await weight('−1m');
    await openPage(phone, 'file');
    const measurement = reading(watch.gross + ' minas');
    await measurement.waitFor();
    await button(phone, /^A (Logged|Ada)$/i).tap();
    await measurement.waitFor({ state: 'hidden' });
    await button(phone, /D Yours/i).tap();
    await measurement.waitFor();
    assert.equal(await choice.getAttribute('data-candidate'), answer, 'checking another ledger preserves the weighing notes');
  }
  await openPage(phone, 'file');
  assert.equal(await choice.getAttribute('data-candidate'), answer, 'the draft survives an instrument check');
  if (desk === 'A') await reading(watch.rate + ' denarii per shekel').waitFor();
  // A long choice must leave space for the stamp on the narrowest phone.
  const bounds = await log.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= phone.viewportSize().width, 'Log fits on the phone');
  return log;
}

async function correctRoute(navigator, partner, destination, watch) {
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
  const trail = watch === thirdWatch ? ['N3', 'N6', 'N8', 'N9'] : ['N3', 'N5', 'N7', 'N9'];
  for (const node of trail) await step(node);
  await button(navigator, /send escape route/i).tap();
  const warning = watch === thirdWatch ? /patrol at N6 during Hora VIII/i
    : watch === secondWatch ? /patrol at N5 during Hora IX/i : /patrol at N7 during Hora XI/i;
  await navigator.getByText(warning).waitFor();
  await button(navigator, /dismiss message/i).tap();
  if (destination === 'wadi') {
    for (const node of ['Undo', 'Undo', 'N8', 'N9']) await step(node);
  } else if (destination === 'well' && watch === firstWatch) {
    for (const node of ['Undo', 'Undo', 'Undo', 'N6', 'N8', 'N9']) await step(node);
  }
  // A route that failed unassisted is now possible with an earned pass.
  const guide = destination === 'coast' ? 'Call the couriers' : 'Join the grain carts';
  for (const phone of [navigator, partner]) await button(phone, guide).waitFor();
  await button(navigator, guide).tap();
  for (const phone of [navigator, partner]) await button(phone, /route locked/i).waitFor();
  await button(partner, /^I\. Magi/i).tap();
}

// Tap the signal entering Web Audio's destination. Real playback, scheduling
// and browser gesture requirements stay intact.
function observeOutput() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (destination, ...args) {
    const result = connect.call(this, destination, ...args);
    if (destination === this.context.destination) {
      const meter = this.context.createAnalyser();
      connect.call(this, meter);
      const samples = new Float32Array(meter.fftSize);
      window.hasOutput = () => {
        meter.getFloatTimeDomainData(samples);
        return samples.some(value => Math.abs(value) > .0002);
      };
    }
    return result;
  };
}

async function expectAudio(page, expected) {
  // Read the singleton imported by the arcade shell after React applies the cue.
  await page.waitForFunction(async values => {
    const { audio } = await import('/audio.js?v=5');
    const settings = audio.getSettings();
    return Object.entries(values).every(([key, value]) => settings[key] === value);
  }, expected);
}

async function checkLobbyAudio(tv, phone) {
  const dialog = tv.getByRole('dialog', { name: 'Chamber Acoustics' });
  const music = button(dialog, 'Music score');
  const volume = dialog.getByRole('slider', { name: 'Audio volume' });
  const play = button(dialog, 'Play Ink by Lamplight');
  const lobby = async () => {
    await expectAudio(tv, { trackTitle: 'Before the Watch', canPlayMusic: true, music: true });
    await tv.waitForFunction(() => window.hasOutput());
  };
  await lobby();
  await button(tv, /^Audio$/i).click();
  await dialog.waitFor();
  assert.equal(await button(dialog, /^Play /).count(), 6);
  assert.ok(await dialog.evaluate(d => d.scrollHeight <= d.clientHeight), 'The programme fits a 720p TV');
  await lobby();
  await play.click();
  await expectAudio(tv, { trackTitle: 'Ink by Lamplight', unlocked: true, canPlayMusic: true });
  await tv.waitForFunction(() => window.hasOutput());
  await button(dialog, 'Play The Red Seal').click();
  await expectAudio(tv, { trackTitle: 'The Red Seal' });
  await button(dialog, 'Stop The Red Seal').click();
  await lobby();

  await play.click();
  await music.click();
  assert.ok(await play.isDisabled());
  await expectAudio(tv, { music: false, effects: true });
  await music.click();
  await lobby();
  const level = await volume.inputValue();
  await volume.press('Home');
  assert.ok(await play.isDisabled());
  await button(dialog, 'Close').click();
  await button(tv, /^Muted$/i).click();
  await volume.fill(level);
  for (const exit of ['Close', 'Escape', 'h']) {
    await play.click();
    await tv.waitForFunction(() => window.hasOutput());
    if (exit === 'Close') await button(dialog, 'Close').click();
    else await tv.keyboard.press(exit);
    await dialog.waitFor({ state: 'hidden' });
    await lobby();
    if (exit !== 'h') await button(tv, /^Audio$/i).click();
  }
  await tv.getByRole('dialog', { name: 'Host Controls' }).waitFor();
  await tv.keyboard.press('Escape');

  await expectAudio(phone, { effects: false, canPlayMusic: false });
  await phone.getByTitle('Rename, change case or adjust sound').tap();
  const effects = button(phone, 'Desk effects');
  await effects.tap();
  await phone.getByRole('slider', { name: 'Effects volume' }).fill('72');
  await button(phone, 'Test sound').tap();
  await expectAudio(phone, { effects: true, canPlayMusic: false, volume: .72, unlocked: true });
  await effects.tap();
  await expectAudio(phone, { effects: false, canPlayMusic: false });
  await button(phone, /^Close$/i).tap();
  await expectAudio(tv, { music: true, effects: true, volume: Number(level) / 100 });
}

async function startCase(t, [width, height], seats, watch = firstWatch) {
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
  if (watch === secondWatch) await tv.addInitScript(observeOutput);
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
  if (watch !== firstWatch) {
    await button(tv, /^Next watch$/i).click();
    for (const page of [tv, ...phones]) await page.getByText(/Watch II\b/i).first().waitFor();
    await tv.getByText(/The Linen Thread/i).waitFor();
  }
  if (watch === thirdWatch) {
    await button(tv, /^Next watch$/i).click();
    await tv.getByText(/The Clay Sparrow/i).waitFor();
    await tv.reload();
    for (const page of [tv, ...phones]) await page.getByText(/Watch III\b/i).first().waitFor();
  }
  if (watch === secondWatch) await checkLobbyAudio(tv, phones[1]);
  await start.click();
  for (const page of [tv, ...phones]) {
    const plate = page.getByAltText('The Eastern Riders');
    await plate.waitFor();
    await plate.evaluate(image => image.decode());
  }
  if (seats.length === 2 && watch === firstWatch) {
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
    await button(tv, /Next Plate/i).click();
    for (const page of [tv, ...phones]) await page.getByAltText('Five Packets').waitFor();
    await tv.keyboard.press('ArrowLeft');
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
  if (watch === secondWatch) {
    await expectAudio(tv, { trackTitle: 'The Night Watch', canPlayMusic: true, unlocked: true });
    await phones[0].getByText(/Sheep Gate.*Hora IV.*9 drachmae/i).waitFor();
    await phones[1].getByText(/cobalt wax.*crescent/i).waitFor();
  } else if (watch === thirdWatch) {
    await phones[0].getByText(/Valley Gate.*Hora II.*15 drachmae/i).waitFor();
    await phones[1].getByText(/ochre wax.*six-pointed star/i).waitFor();
  }
  await fileReport(phones[0], watch.gate, /file gate report/i);
  for (const page of [tv, ...phones]) await page.getByText(/gate report filed/i).first().waitFor();
  await fileReport(phones[1], watch.wax, /file wax report/i);
  for (const page of [tv, ...phones]) await page.getByAltText('The Locked Room').waitFor();
  await button(tv, /^Continue/i).click();
  await tv.getByRole('heading', { name: 'The four ledgers' }).waitFor();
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
  return { tv, phones, leaveCase, watch };
}

async function swipeCipher(tv, grace) {
  const drum = grace.getByRole('group', { name: /^Ring C,/ }).locator(':scope > div[aria-hidden="true"]');
  await drum.scrollIntoViewIfNeeded();
  const bounds = await drum.boundingBox();
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  // A long stroke is capped at three notches, even across the edge of the drum.
  for (const [distance, value] of [[-120, 3], [120, 0]]) {
    await grace.mouse.move(x, y);
    await grace.mouse.down();
    await grace.mouse.move(x, y + distance, { steps: 5 });
    await grace.mouse.up();
    await tv.getByText('Ring C reads ' + value, { exact: true }).waitFor();
    await tv.getByTitle('Grace', { exact: true }).waitFor();
    for (const ring of ['A', 'B', 'D']) assert.ok(await tv.getByText('Ring ' + ring + ' reads 0').isVisible());
  }
}

async function finishCase({ tv, phones, leaveCase, watch }) {
  const [ada, grace] = phones;
  if (watch === secondWatch) {
    await expectAudio(tv, { trackTitle: 'The Red Seal', canPlayMusic: true });
    await swipeCipher(tv, grace);
  }
  for (const [ring, code] of Object.entries(watch.ledgers)) {
    await ada.getByRole('group', { name: 'Ring ' + ring + ', ledger ' + code }).waitFor();
    const digit = Number(code.at(-1));
    const steps = digit > 5 ? digit - 10 : digit;
    for (let i = 0; i < Math.abs(steps); i++) {
      await button(ada, (steps > 0 ? 'Increase' : 'Decrease') + ' Ring ' + ring).tap();
      const value = (10 + Math.sign(steps) * (i + 1)) % 10;
      await grace.getByText('Ring ' + ring + ' reads ' + value, { exact: true }).waitFor();
    }
  }
  await button(ada, /break red seal.*seize child/i).tap();
  await skipPanel(tv);
  const destination = watch === secondWatch ? 'wadi' : phones.length === 6 ? 'coast' : 'well';
  await correctRoute(grace, ada, destination, watch);
  if (watch === secondWatch) await expectAudio(tv, { trackTitle: 'Beyond the Ridge', canPlayMusic: true });
  await ada.locator('[data-choose-road]').tap();
  await ada.locator(`[data-return-road="${watch.road}"]`).tap();
  await button(ada, watch.flame).tap();
  // A keyboard can enter digits even when the phone has no visible keyboard.
  await ada.locator('[data-stamp="signal"]').tap();
  await ada.keyboard.type(watch.ledgers.D.slice(-2));
  await ada.keyboard.press('Enter');
  await button(ada, /light ridge beacon/i).tap();
  if (watch === secondWatch) await tv.getByAltText('Fire Above Ziph').waitFor();
  if (watch === thirdWatch) await tv.getByAltText('Fire at the Salt Sea').waitFor();
  await skipPanel(tv);
  await button(grace, /III\. Seal/i).tap();
  await button(grace, /^File$/i).tap();
  const file = grace.getByRole('dialog', { name: 'Case file' });
  await button(file, /see gifts/i).tap();
  await button(file, /^Close$/i).tap();
  await file.waitFor({ state: 'hidden' });
  for (const [name, amount] of Object.entries(watch.provisions)) {
    await grace.locator(`[data-stamp="${name.split(' ')[0]}"]`).tap();
    await grace.keyboard.type(amount);
    await button(grace.getByRole('dialog'), /^Set$/).tap();
  }
  await button(grace, /open border crossing/i).tap();
  await button(tv, /Next Plate/i).click();
  const [road, sender] = {
    coast: ['The bell at Gaza', 'The bell keeper'],
    well: ['The last jar', 'The water carrier'],
    wadi: ['The path through the reeds', 'The reed cutter'],
  }[destination];
  await tv.getByRole('heading', { name: road }).waitFor();
  if (watch === secondWatch) await expectAudio(tv, { trackTitle: 'Across the Brook', canPlayMusic: true });
  await tv.getByText(/Route by Grace/).waitFor();
  await tv.getByText(destination === 'coast' ? /thanks to Iris/ : /thanks to Grace/).waitFor();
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
  if (watch === secondWatch) {
    await expectAudio(tv, { trackTitle: 'Light on the Hills', canPlayMusic: true });
    await tv.keyboard.press('h');
    const controls = tv.getByRole('dialog', { name: 'Host Controls' });
    await button(controls, /replay story/i).click();
    if (await controls.isVisible()) await tv.keyboard.press('Escape');
    await button(tv, /Next Plate/i).click();
    await tv.getByRole('heading', { name: road }).waitFor();
    await button(ada, 'Open letter from ' + sender).waitFor();
    await button(tv, /story & history/i).click();
  }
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
  await tv.getByRole('heading', { name: 'The four ledgers' }).waitFor();
  await expectAudio(tv, { trackTitle: 'Ink by Lamplight', unlocked: false });
  await button(tv, 'Enable audio').click();
  const sound = tv.getByRole('dialog', { name: 'Chamber Acoustics' });
  await sound.getByText('Ink by Lamplight').waitFor();
  assert.equal(await button(sound, /^Play /).count(), 0, 'Live cues follow the game');
  await tv.keyboard.press('Escape');
  await expectAudio(tv, { trackTitle: 'Ink by Lamplight', canPlayMusic: true, unlocked: true });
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
  await solveAsPair(room);
});

test('The second watch previews music, follows all six cues and replays the wadi crossing with the grain carts', { timeout: 100_000 }, async t => {
  const room = await startCase(t, [1280, 720], [['Ada', 375, 812], ['Grace', 360, 780]], secondWatch);
  const { tv } = room;
  await expectAudio(tv, { trackTitle: 'Ink by Lamplight', canPlayMusic: true });
  await tv.keyboard.press('h');
  await button(tv, 'Pause watch').click();
  await expectAudio(tv, { canPlayMusic: false });
  await tv.waitForFunction(() => !window.hasOutput());
  await button(tv, 'Resume watch').click();
  await expectAudio(tv, { trackTitle: 'Ink by Lamplight', canPlayMusic: true });
  await tv.waitForFunction(() => window.hasOutput());
  await tv.keyboard.press('Escape');
  await solveAsPair(room);
});

test('The third watch survives a host reload and accepts the last folio through the well road', { timeout: 100_000 }, async t => {
  const room = await startCase(t, [1280, 720], [['Ada', 360, 750], ['Grace', 320, 568]], thirdWatch);
  await solveAsPair(room);
});

async function solveAsPair(room) {
  const { tv, phones: [ada, grace], watch } = room;
  const house = await openArchive(ada);
  const cache = await openArchive(grace);
  await restoreHouse(house, watch);
  await cache.getByText(/restored by Ada/i).waitFor();
  for (const desk of [house, cache]) await button(desk, 'Relief cache').tap();
  await packCache(cache, watch);
  await button(cache, 'Restore relief cache').tap();
  await house.getByText(/restored by Grace/i).waitFor();
  for (const desk of [house, cache]) await button(desk, 'Close archive').tap();

  for (const [phone, desk] of [[ada, 'A'], [grace, 'B'], [ada, 'C'], [grace, 'D']]) {
    await claimLedger(phone, desk);
    const log = await prepareLedger(phone, desk, watch);
    await log.tap();
    if (desk !== 'D') await button(phone, new RegExp(desk + ' Logged', 'i')).waitFor();
    if (desk === 'B') await tv.getByText(watch.rotation + '°', { exact: true }).waitFor();
  }
  await skipPanel(tv);
  await finishCase(room);
}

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
  await openPage(iris, 'abacus');
  assert.equal(await button(iris, /increase exchange rate/i).isDisabled(), true);
  assert.equal(await iris.getByRole('slider', { name: 'Denarii per shekel' }).getAttribute('aria-disabled'), 'true');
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
  // Finishing the archive while the press is open must leave its paper readable.
  const credit = tv.locator('footer').getByRole('status').filter({ hasText: /Relief cache restored.*Jo/i });
  await credit.waitFor();
  const message = await tv.locator('p').filter({ hasText: /Decoded message/i }).boundingBox();
  const notice = await credit.boundingBox();
  assert.ok(message.y + message.height <= notice.y, 'The archive credit sits below the cipher');
  await button(cache, 'Close archive').tap();
  await finishCase(room);
});

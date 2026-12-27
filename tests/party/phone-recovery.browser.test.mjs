/** A phone that sleeps, loses its 3D or fails to draw must carry on without a refresh. Only Chromium is tried here, not Safari. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { chromium } from 'playwright';
import { bethlehemDossier as game } from '../../games/party/bethlehem-dossier/rules.mjs';
import { stationOf } from '../../games/party/bethlehem-dossier/core.mjs';
import { launchPartyHarness } from './harness.mjs';

const PHONE = { viewport: { width: 568, height: 270 }, hasTouch: true, isMobile: true };

/** Counts the page's 3D contexts, and lets a test take them away or refuse new ones as a phone would. */
function meddle() {
  const real = HTMLCanvasElement.prototype.getContext;
  const contexts = [];
  window.meddle = {
    refuse: false,
    made: () => contexts.length,
    live: () => contexts.filter(context => !context.isContextLost()).length,
    lose(from = 0) {
      const taken = contexts.slice(from).filter(context => !context.isContextLost()).map(context => context.getExtension('WEBGL_lose_context'));
      for (const context of taken) context.loseContext();
      return () => taken.forEach(context => context.restoreContext());
    },
    /** How many different colours a canvas shows. A blank one has one. */
    colours(selector) {
      const copy = document.createElement('canvas');
      copy.width = copy.height = 24;
      const pen = real.call(copy, '2d');
      pen.drawImage(document.querySelector(selector), 0, 0, 24, 24);
      return new Set(new Uint32Array(pen.getImageData(0, 0, 24, 24).data.buffer)).size;
    },
  };
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (!/webgl/.test(kind)) return real.call(this, kind, ...rest);
    if (window.meddle.refuse) return null;
    const context = real.call(this, kind, ...rest);
    if (context && !contexts.includes(context)) contexts.push(context);
    return context;
  };
}

async function launch(t, options) {
  const fixture = await launchPartyHarness(t, { gameId: 'bethlehem-dossier', manual: false, ...options });
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const room = await fixture.create();
  const tv = await fixture.connect(room);
  const phone = await (await browser.newContext(PHONE)).newPage();
  phone.setDefaultTimeout(20_000);
  const errors = [];
  if (process.env.SOFA_SHOTS) phone.on('console', message => console.log(message.type(), message.text().slice(0, 200)));
  phone.on('pageerror', error => errors.push(error.message));
  await phone.addInitScript(meddle);
  const join = async () => {
    await phone.goto(`${fixture.origin}/?party=join&code=${room.code}`);
    await phone.getByLabel('Your name').fill('Jon');
    await phone.getByRole('button', { name: 'Ready', exact: true }).click();
    await until(() => tv.view.players.some(player => player.name === 'Jon' && player.ready), 'Jon to be ready');
  };
  return { fixture, room, tv, phone, errors, join };
}
async function until(check, what, ms = 25_000) {
  for (const end = Date.now() + ms; !await check(); await new Promise(done => { setTimeout(done, 50); })) assert.ok(Date.now() < end, `waited too long for ${what}`);
}
/** Lets a test reach into the round, and starts it at the moment play begins. */
function reachIn(t) {
  const { step } = game;
  const changes = [next => { Object.assign(next, { stage: 'play' }); }];
  const reach = { state: null, change: change => changes.push(change) };
  game.step = (previous, ...rest) => {
    const state = structuredClone(previous);
    for (const change of changes.splice(0)) change(state);
    reach.state = step(state, ...rest);
    return reach.state;
  };
  t.after(() => { game.step = step; });
  return reach;
}
async function start(tv, reach) {
  tv.send({ type: 'start', round: tv.view.round });
  await until(() => reach.state?.stage === 'play', 'play to begin');
}
/** Push the stick to the left and see the clerk walk there on the host. */
async function walks(phone, reach, meanwhile) {
  await phone.locator('.nc-cover').waitFor({ state: 'hidden' });
  const jon = state => state.players.find(({ name }) => name === 'Jon');
  const { x: from, z: depth } = jon(reach.state);
  const restore = next => Object.assign(jon(next), { x: from, z: depth });
  const pad = await phone.locator('.nc-stick').boundingBox();
  const [x, y] = [pad.x + pad.width / 2, pad.y + pad.height / 2];
  await phone.mouse.move(x, y);
  await phone.mouse.down();
  await phone.mouse.move(x - 50, y, { steps: 2 });
  await until(() => Math.abs(jon(reach.state).x - from) > 0.3, 'the clerk to walk');
  if (meanwhile) {
    await meanwhile();
    // The stick is still down. Two ticks can run between polls, so
    // observe the reset itself before checking for fresh movement.
    let restored = false;
    reach.change(next => { restore(next); restored = true; });
    await until(() => restored, 'the clerk to be put back');
    await until(() => Math.abs(jon(reach.state).x - from) > 0.3, 'the clerk to walk on');
  }
  await phone.mouse.up();
  reach.change(restore);
}

test('the wardrobe opens again and again, survives losing its 3D, and works without any', { timeout: 118_000 }, async t => {
  const { tv, phone, errors, join } = await launch(t);
  await join();
  const me = () => tv.view.players[0];
  const sheet = phone.locator('.nc-wardrobe');
  const tap = name => sheet.getByRole('button', { name, exact: true }).click();
  const open = () => phone.getByRole('button', { name: 'Change your character' }).click();
  const wears = async (name, place, value) => { await tap(name); await until(() => me().style?.[place] === value, `the TV to show ${name}`); };
  const hair = ['Short', 'Curly', 'Long', 'Bun', 'Braids', 'Shaggy', 'Balding', 'Shaved'];
  const before = await phone.evaluate(() => window.meddle.made());
  for (let n = 0; n < 20; n++) {
    await open();
    await tap('Hair');
    await wears(hair[n % 8], 2, String(n % 8));
    await tap('Done');
    assert.equal(await sheet.count(), 0);
  }
  assert.ok(await phone.evaluate(() => window.meddle.made()) <= before + 1, `made ${await phone.evaluate(() => window.meddle.made())} 3D contexts, ${before} before the wardrobe opened`);

  // The phone takes the 3D away while the wardrobe is open.
  await open();
  await tap('Clothes');
  await phone.evaluate(() => { window.meddle.lose(); });
  await wears('Work apron', 6, '4');
  await phone.locator('.nc-wardrobe > canvas:not([data-flat])').waitFor();
  await until(() => phone.evaluate(() => window.meddle.colours('.nc-wardrobe > canvas') > 8), 'the mirror');
  await until(async () => await sheet.locator('[data-named]').count() === 0, 'the pictures');
  await tap('Done');

  // And then it has none to give.
  await phone.evaluate(() => { window.meddle.refuse = true; window.meddle.lose(); });
  for (let n = 0; n < 3; n++) {
    await open();
    await phone.locator('.nc-wardrobe > canvas[data-flat]').waitFor();
    assert.ok(await phone.evaluate(() => window.meddle.colours('.nc-wardrobe > canvas') > 3), 'a plain clerk stands in');
    await tap('Accessories');
    await wears(['Turban', 'Hood', 'Cap'][n], 5, String([2, 4, 5][n]));
    await tap('Colour');
    await tap(['Heart', 'Diamond', 'Crown'][n]);
    await until(() => me().look === [1, 2, 4][n], 'the new colour');
    await tap('Clothes');
    await sheet.locator('.nc-options [data-named]').first().waitFor();
    if (process.env.SOFA_SHOTS) await phone.screenshot({ path: `${process.env.SOFA_SHOTS}/flat-wardrobe-${n}.png` });
    await wears(['Tunic', 'Striped robe', 'Draped cloak'][n], 6, String([0, 2, 1][n]));
    await tap('Done');
  }
  // The pictures come back once there is 3D again.
  await phone.evaluate(() => { window.meddle.refuse = false; });
  await open();
  await phone.locator('.nc-wardrobe > canvas:not([data-flat])').waitFor({ timeout: 35_000 });
  // So does the picture of him in the lobby, which had been the arcade's own.
  await tap('Done');
  await phone.locator('.party-phone-identity canvas.nc-portrait').waitFor();
  assert.deepEqual(errors, []);
});

test('a phone in the palace gets its picture back, and its controls never stop', { timeout: 118_000 }, async t => {
  const reach = reachIn(t);
  const { tv, phone, errors, join } = await launch(t);
  await join();
  await start(tv, reach);
  const picture = () => phone.evaluate(() => {
    const canvas = document.querySelector('.nc-canvas');
    const context = canvas.getContext('webgl2');
    // Read in the same task as a frame, because the picture is not kept afterwards.
    return new Promise(done => { requestAnimationFrame(() => done(Boolean(context) && !context.isContextLost() && window.meddle.colours('.nc-canvas') > 8)); });
  });
  await until(picture, 'the palace');
  await walks(phone, reach);

  // Given back after a moment, as when a phone wakes.
  await phone.evaluate(() => { const giveBack = window.meddle.lose(); setTimeout(giveBack, 300); });
  await until(picture, 'the picture to return');
  await walks(phone, reach);
  // Never given back.
  await phone.evaluate(() => { window.meddle.lose(); });
  await walks(phone, reach);
  await until(picture, 'a new picture');
  assert.equal(await phone.locator('.nc-phone').getAttribute('data-flat'), null);

  // Drawing fails for a while.
  await phone.evaluate(() => {
    const { drawElements } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.drawElements = () => { throw new Error('no picture today'); };
    window.repair = () => { WebGL2RenderingContext.prototype.drawElements = drawElements; };
  });
  await walks(phone, reach);
  await phone.evaluate(() => { window.repair(); });
  await until(picture, 'drawing to work again');

  // The 3D goes while a close-up is open. Its plain version takes over, and the next one is in 3D again.
  const sitAtScales = () => reach.change(next => { const { x, z } = stationOf('scales'); Object.assign(next.players[0], { x, z, at: 'scales', release: false }); });
  const stepAway = async () => {
    await phone.getByRole('button', { name: 'Step away' }).click();
    await until(() => reach.state.players[0].at === null, 'him to step away');
  };
  sitAtScales();
  await phone.locator('.nc-body:not([data-flat]) .nc-bench').waitFor();
  await phone.evaluate(() => { window.meddle.lose(); });
  await phone.locator('.nc-body[data-flat] .nc-bags button').first().waitFor();
  await stepAway();
  await until(picture, 'the palace after the scales');

  // No 3D at all: walking, a close-up and the button still work.
  await phone.evaluate(() => { window.meddle.refuse = true; window.meddle.lose(); });
  await phone.locator('.nc-phone[data-flat]').waitFor();
  await walks(phone, reach);
  sitAtScales();
  await phone.locator('.nc-body[data-flat] .nc-bags button').first().waitFor();
  if (process.env.SOFA_SHOTS) await phone.screenshot({ path: `${process.env.SOFA_SHOTS}/flat-scales.png` });
  await stepAway();
  await phone.waitForTimeout(1600);
  if (process.env.SOFA_SHOTS) await phone.screenshot({ path: `${process.env.SOFA_SHOTS}/flat-palace.png` });
  await phone.evaluate(() => { window.meddle.refuse = false; });
  await until(picture, 'the palace again', 35_000);
  assert.deepEqual(errors, []);
});

test('a phone comes back by itself from a dead connection and from a long sleep', { timeout: 118_000 }, async t => {
  const reach = reachIn(t);
  let ahead = 0;
  const partyClock = { now: () => performance.now() + ahead, setTimeout, clearTimeout };
  const { fixture, room, tv, phone, errors, join } = await launch(t, { partyClock });
  // The night only goes on without him because Lydia is still up.
  const lydia = await fixture.connect(await fixture.join(room.code, 7, 'Lydia'));
  lydia.send({ type: 'ready', value: true });
  // The network between this phone and the host. When it is cut, the host notices and the phone is not told.
  let cut = false;
  let links = 0;
  const hosts = [];
  let drop;
  const cutOff = async () => { cut = true; await hosts.at(-1).close(); };
  await phone.routeWebSocket(/realtime\/party/, link => {
    links++;
    if (cut) return;
    const mine = links;
    drop = () => link.close({ code: 4000 });
    const host = link.connectToServer();
    hosts.push(host);
    link.onMessage(message => { if (!cut && mine === links) host.send(message); });
    host.onMessage(message => { if (!cut && mine === links) link.send(message); });
    host.onClose(code => { if (!cut && mine === links) void link.close({ code }); });
  });
  await join();
  await start(tv, reach);
  await phone.locator('.nc-stick').waitFor();
  await walks(phone, reach);
  const jon = () => tv.view.players.find(({ name }) => name === 'Jon');
  const { id } = jon();
  // A connection that drops for an instant does not even make him lift his thumb or lose sight of the room.
  await walks(phone, reach, async () => {
    const before = links;
    await phone.evaluate(() => { window.blinks = 0; new MutationObserver(() => { window.blinks++; }).observe(document.querySelector('[data-controls]'), { attributes: true, attributeFilter: ['hidden'] }); });
    await drop();
    await hosts.at(-1).close();
    await until(() => links > before && jon().connected, 'the next connection');
  });
  assert.equal(await phone.evaluate(() => window.blinks), 0);

  // Awake with a dead connection nobody told it about: the game stays in sight with a small note, and he walks on afterwards.
  await walks(phone, reach, async () => {
    await cutOff();
    await phone.locator('.party-lost').waitFor();
    assert.equal(await phone.locator('.nc-stick').isVisible(), true);
    cut = false;
    await phone.locator('.party-lost').waitFor({ state: 'hidden' });
    await until(() => jon().connected, 'the connection after the note');
  });
  assert.equal(await phone.evaluate(() => window.blinks), 0);
  assert.equal(jon().id, id);

  const sleep = () => phone.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const wake = () => phone.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });

  // Asleep for a moment: the old connection is dead, and nobody told the phone.
  await sleep();
  await cutOff();
  await phone.waitForTimeout(500);
  cut = false;
  links++;
  await wake();
  await walks(phone, reach);
  assert.equal(jon().id, id);

  // Asleep for so long that the seat has gone. It sits down again as the same person.
  const { look, style } = jon();
  await sleep();
  await cutOff();
  for (let n = 0; n < 50 && jon(); n++) { ahead += 900; await phone.waitForTimeout(100); }
  await until(() => !jon(), 'the seat to go');
  cut = false;
  await wake();
  await until(() => jon()?.connected && reach.state.players.length === 2, 'Jon to come back');
  assert.notEqual(jon().id, id);
  assert.equal(jon().look, look);
  await until(() => jon().style === style, 'his own clothes');
  await phone.locator('.nc-stick').waitFor();
  await walks(phone, reach);

  // The browser put the page away, then showed it again without starting it afresh.
  const seat = jon().id;
  await Promise.all([
    phone.waitForEvent('load'),
    phone.evaluate(() => { window.dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange')); }),
  ]);
  await phone.locator('.nc-stick').waitFor();
  await walks(phone, reach);
  assert.equal(jon().id, seat);

  // Someone the TV sends away stays away.
  tv.send({ type: 'kick', playerId: jon().id });
  await phone.getByText('Your seat has closed.').waitFor();
  await phone.waitForTimeout(1500);
  assert.equal(jon(), undefined);
  assert.deepEqual(errors, []);
});

test('clothes chosen while the connection is down reach the TV, and two quick drops still count as one blink', { timeout: 118_000 }, async t => {
  const { tv, phone, errors, join } = await launch(t);
  let refuse = 0;
  let cut = false;
  const links = [];
  await phone.routeWebSocket(/realtime\/party/, link => {
    if (refuse-- > 0) { void link.close({ code: 4000 }); return; }
    const host = link.connectToServer();
    links.push([link, host]);
    link.onMessage(message => { if (!cut) host.send(message); });
    host.onMessage(message => { if (!cut) link.send(message); });
  });
  await join();
  const me = () => tv.view.players[0];
  const sheet = phone.locator('.nc-wardrobe');
  const tap = name => sheet.getByRole('button', { name, exact: true }).click();
  const drop = async () => { for (const end of links.at(-1)) await end.close({ code: 4000 }); };

  // The first try to come back fails as well. The screen stays as it was.
  await phone.evaluate(() => { window.said = []; new MutationObserver(() => { window.said.push(document.querySelector('[data-status]').textContent); }).observe(document.querySelector('[data-status]'), { childList: true, characterData: true, subtree: true }); });
  refuse = 1;
  await drop();
  await until(() => links.length === 2 && me().connected, 'the next connection');
  await phone.waitForTimeout(300);
  assert.deepEqual(await phone.evaluate(() => window.said.filter(text => text === 'Reconnecting…')), []);

  // Nothing reaches the host any more, and the phone has not been told.
  await phone.getByRole('button', { name: 'Change your character' }).click();
  await tap('Clothes');
  await tap('Tunic');
  await until(() => me().style?.[6] === '0', 'the tunic');
  cut = true;
  await tap('Work apron');
  await phone.waitForTimeout(500);
  await tap('Done');
  assert.notEqual(me().style[6], '4');
  await drop();
  cut = false;
  await until(() => me().style[6] === '4', 'the apron to reach the TV');
  assert.deepEqual(errors, []);
});

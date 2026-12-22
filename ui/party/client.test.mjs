import test from 'node:test';
import assert from 'node:assert/strict';
import * as client from './client.mjs';

test('the phone clock uses the lowest round-trip sample and refreshes periodically', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let time = 0;
  const advance = ms => {
    time += ms;
    t.mock.timers.tick(ms);
  };
  const sent = [];
  assert.equal(typeof client.createPartyClockSync, 'function');
  const sync = client.createPartyClockSync(packet => sent.push(packet), () => time);
  assert.equal(sync.serverNow(), null);
  sync.start();
  assert.deepEqual(sent, [{ type: 'clock-ping', id: 0 }]);
  advance(80);
  sync.receive({ id: 999, serverAt: 9000 });
  sync.receive({ id: 0, serverAt: 1045 });
  assert.equal(sync.serverNow(), 1085);
  advance(100);
  advance(10);
  sync.receive({ id: 1, serverAt: 1185 });
  assert.equal(sync.serverNow(), 1190);
  advance(100);
  advance(60);
  sync.receive({ id: 2, serverAt: 1330 });
  assert.equal(sync.serverNow(), 1350);
  advance(30_000);
  assert.equal(sent.length, 4);
  advance(350);
  sync.receive({ id: 3, serverAt: 900_000 });
  assert.equal(sync.serverNow(), 31_700);
  advance(100);
  advance(20);
  sync.receive({ id: 4, serverAt: 30_930 });
  assert.equal(sync.serverNow(), 30_940);
  sync.stop();
  advance(30_000);
  assert.equal(sent.length, 5);
});

/** A page and its sockets, without a browser. `sockets` are the connections the client has opened, newest last. */
function pretendPage(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const sockets = [];
  const parties = [];
  t.after(() => parties.forEach(party => party.dispose()));
  class FakeSocket extends EventTarget {
    static CONNECTING = 0;
    static OPEN = 1;
    readyState = 0;
    sent = [];
    constructor() { super(); sockets.push(this); }
    send(text) { this.sent.push(JSON.parse(text)); }
    close() { this.readyState = 2; }
    open() { this.readyState = 1; this.dispatchEvent(new Event('open')); }
    hear(packet) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(packet) })); }
    end(code) { this.readyState = 3; this.dispatchEvent(Object.assign(new Event('close'), { code })); }
    welcome() { this.open(); this.hear({ type: 'welcome', view: { round: 0 } }); }
  }
  const page = Object.assign(new EventTarget(), { hidden: false });
  const values = { WebSocket: FakeSocket, document: page, window: new EventTarget(), location: new URL('http://tv.local/') };
  for (const [name, value] of Object.entries(values)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => { if (old) Object.defineProperty(globalThis, name, old); else delete globalThis[name]; });
  }
  const statuses = [];
  const views = [];
  const start = (onView = view => views.push(view)) => {
    const party = client.connectParty({ credential: { code: 'ABCDEF', token: 'x' }, onView, onStatus: value => statuses.push(value), onError() {} });
    parties.push(party);
    return party;
  };
  return { sockets, page, statuses, views, start, tick: ms => t.mock.timers.tick(ms) };
}
const snapshot = { type: 'snapshot', view: { round: 0 } };

test('a phone leaves a connection that has gone silent and opens another', t => {
  const { sockets, statuses, views, start, tick } = pretendPage(t);
  const party = start();
  sockets[0].welcome();
  for (let n = 0; n < 20; n++) { tick(1000); sockets[0].hear(snapshot); }
  assert.equal(sockets.length, 1, 'a live connection is left alone');
  for (let n = 0; n < 5; n++) tick(1000);
  assert.equal(sockets.length, 2);
  assert.equal(statuses.at(-1), 'reconnecting');
  sockets[1].welcome();
  assert.equal(statuses.at(-1), 'connected');
  assert.equal(party.input({ kind: 'act' }), true);
  assert.equal(sockets[1].sent.at(-1).seq, 0);
  // The old one may still say something, and ends at last. Nobody listens.
  const heard = views.length;
  sockets[0].hear(snapshot);
  assert.equal(views.length, heard);
  sockets[0].end(1006);
  assert.equal(statuses.at(-1), 'connected');
  party.dispose();
  for (let n = 0; n < 20; n++) tick(1000);
  assert.equal(sockets.length, 2);
});

test('a phone that wakes up asks at once whether its connection is alive', t => {
  const { sockets, page, start, tick } = pretendPage(t);
  start();
  sockets[0].welcome();
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  for (let n = 0; n < 60; n++) tick(1000);
  assert.equal(sockets.length, 1, 'a sleeping page does not keep dialling');
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  tick(1000);
  assert.equal(sockets.length, 2);
  // Awake with a live connection, it stays.
  sockets[1].welcome();
  page.dispatchEvent(new Event('visibilitychange'));
  tick(900);
  sockets[1].hear(snapshot);
  tick(1000);
  assert.equal(sockets.length, 2);
});

test('waking or finding the network again skips the wait before the next try', t => {
  const { sockets, start, tick } = pretendPage(t);
  start();
  for (const wait of [250, 500, 1000, 2000]) { sockets.at(-1).end(1006); tick(wait); }
  const before = sockets.length;
  sockets.at(-1).end(1006);
  window.dispatchEvent(new Event('online'));
  assert.equal(sockets.length, before + 1);
});

test('a connection that never opens is given up', t => {
  const { sockets, start, tick } = pretendPage(t);
  start();
  for (let n = 0; n < 7; n++) tick(1000);
  assert.equal(sockets.length, 2);
  assert.equal(sockets[0].readyState, 2);
});

test('an error while showing a view does not cost the phone its connection', t => {
  const { sockets, statuses, start } = pretendPage(t);
  t.mock.method(console, 'error', () => {});
  let shown = 0;
  start(() => { shown++; throw new Error('no picture'); });
  sockets[0].welcome();
  assert.equal(statuses.at(-1), 'connected');
  sockets[0].hear(snapshot);
  assert.equal(shown, 2);
});

test('nothing dials again after the seat has gone', t => {
  const { sockets, page, statuses, start, tick } = pretendPage(t);
  start();
  sockets[0].welcome();
  sockets[0].end(4403);
  page.dispatchEvent(new Event('visibilitychange'));
  for (let n = 0; n < 10; n++) tick(1000);
  assert.equal(statuses.at(-1), 'seat-lost');
  assert.equal(sockets.length, 1);
});

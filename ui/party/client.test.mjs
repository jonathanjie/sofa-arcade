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

test('a line that goes silent is replaced, though the browser never says it closed', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const sockets = [];
  class FakeSocket extends EventTarget {
    static CONNECTING = 0;
    static OPEN = 1;
    readyState = 1;
    constructor() { super(); sockets.push(this); }
    send() {}
    close() { this.readyState = 3; }
    hear(packet) { this.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify(packet) })); }
  }
  Object.assign(globalThis, { WebSocket: FakeSocket, location: { origin: 'http://tv.local', protocol: 'http:' } });
  t.after(() => { delete globalThis.WebSocket; delete globalThis.location; });
  const heard = [];
  const party = client.connectParty({ credential: { code: 'ABCDEF', token: 'x' }, onView() {}, onStatus: status => heard.push(status), onError() {} });
  sockets[0].hear({ type: 'welcome', view: { round: 1 } });
  for (let n = 0; n < 10; n++) { t.mock.timers.tick(1000); sockets[0].hear({ type: 'snapshot', view: { round: 1 } }); }
  assert.deepEqual(heard, ['connecting', 'connected']);
  t.mock.timers.tick(6000);
  assert.deepEqual(heard, ['connecting', 'connected', 'reconnecting']);
  assert.equal(sockets[0].readyState, 3);
  t.mock.timers.tick(300);
  assert.equal(sockets.length, 2);
  // The old line may still say something. Nobody listens to it.
  sockets[0].hear({ type: 'snapshot', view: { round: 1 } });
  sockets[1].hear({ type: 'welcome', view: { round: 1 } });
  assert.equal(heard.at(-1), 'connected');
  party.dispose();
  t.mock.timers.tick(20_000);
  assert.equal(sockets.length, 2);
});

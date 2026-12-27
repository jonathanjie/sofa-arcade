import assert from 'node:assert/strict';
import test from 'node:test';
import { createPartyRooms } from '../../../server/party/rooms.mjs';
import { LIT } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { moonReel } from '../../../ui/party/games/void-deck-cats/night-canal.mjs';
import { market, school, schoolAligned } from '../../../ui/party/games/void-deck-cats/night-court.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { voidDeckCats as game } from './rules.mjs';

// Use the real room envelope here. The 8 KiB check includes the seat, clock,
// connection status and JSON wrapper as well as the scene itself.
function party(t, count, durationMs = game.durationMs) {
  let now = 0,
    seq = 0;
  const rooms = createPartyRooms({
    now: () => now,
    seed: () => 'moonlit1',
    resolveGame: () => ({ ...game, durationMs }),
  });
  t.after(() => rooms.close());
  const room = rooms.find(rooms.create({ gameId: game.id, requestId: 'h'.repeat(32) }).code);
  rooms.attach(room.host, {});
  const seats = [];
  function join(look) {
    const name = '🐱'.repeat(12);
    const ticket = rooms.join(room, { look, name, requestId: String(++seq).padStart(32, '0') });
    const seat = rooms.authorize(room, ticket.token);
    rooms.attach(seat, { lastSeq: 0 });
    rooms.command(room, seat, { type: 'dress', look, style: '7367' });
    rooms.command(room, seat, { type: 'ready', value: true });
    seats[look] = seat;
  }
  function host(message) {
    rooms.command(room, room.host, message);
  }
  function send(i, input) {
    const seat = seats[i];
    const msg = { type: 'input', round: room.round, seq: ++seq, input };
    assert.ok(rooms.acceptInput(room, seat, msg, seat.connection));
  }
  const tick = () => rooms.tick((now += 50));
  function until(done, limit = 700) {
    for (let i = 0; i < limit && !done(); i++) tick();
    assert.ok(done());
  }
  const phone = (i) => rooms.project(room, seats[i]).state;
  const tv = () => rooms.project(room, room.host).scene;
  function start() {
    host({ type: 'start', round: room.round });
    until(() => room.phase === 'playing');
  }
  function walk(points) {
    points.forEach(({ x, z }, i) => send(i, { kind: 'go', x, z }));
    tick();
    until(() => room.activeRound.state.cats.every((cat) => !cat.route.length));
  }
  function checkPhones() {
    const scene = tv();
    for (const seat of seats) {
      const view = rooms.project(room, seat);
      const bytes = Buffer.byteLength(JSON.stringify({ type: 'snapshot', view }));
      assert.ok(bytes <= game.phoneSnapshotBytes, seat.id + ' received ' + bytes + ' bytes');
      assert.equal(view.state.me, seat.id);
      assert.equal(view.state.cats.length, seats.length);
      assert.deepEqual(view.state.night, scene.night);
      assert.deepEqual(view.state.invites, scene.invites);
    }
  }
  for (let i = 0; i < count; i++) join(i);
  start();
  // Skip daylight and deliberately put the two timed stalls in the same festival.
  const s = room.activeRound.state;
  s.lights = LIT;
  s.night.order = [1, 2, 5];
  tick();
  return { seats, join, host, send, tick, until, phone, tv, start, walk, checkPhones, room };
}

test('pairs at three different stalls can play on one tick while a new cat replaces the striker', (t) => {
  const a = party(t, 6);
  const s = a.phone(0);
  const g = s.night.games;
  const fruit = market.target(s, g[1]);
  const chalk = school.target(s, g[2]);
  const reel = moonReel(s, g[5], 0).bank;
  a.walk([fruit, fruit, chalk, chalk, reel, reel]);
  a.until(() => {
    const p = a.phone(0);
    return schoolAligned(p, p.night.games[2]) && moonReel(p, p.night.games[5], 0).aligned;
  });
  for (const [i] of a.seats.entries()) a.send(i, { kind: i < 2 ? 'jump' : 'paw' });
  a.tick();
  const before = a.tv();
  assert.ok(before.night.games[2].kick);
  assert.equal(before.night.games[5].score, 1);
  const playerId = a.seats[2].id;
  a.host({ type: 'kick', playerId });
  a.join(2);
  a.tick();
  assert.notEqual(a.seats[2].id, playerId);
  assert.ok(a.phone(2).night.games[2].kick);
  assert.equal(
    a.phone(2).cats.some((c) => c.id === playerId),
    false,
  );
  a.checkPhones();
  a.until(() => a.phone(2).night.games[1].score === 1, 55);
  const after = a.tv();
  assert.deepEqual(
    Object.values(after.night.games).map((v) => v.score),
    [1, 1, 1],
  );
  assert.equal(after.cats.find((c) => c.id === a.seats[2].id).help, 0);
  assert.equal(
    after.cats.reduce((n, c) => n + c.help, 0),
    2,
  );
  a.checkPhones();
});

test('six shared pins and sixteen cats gathered at one stall fit on every phone', (t) => {
  const a = party(t, 16);
  const { STOPS } = plan(a.phone(0));
  a.walk(STOPS);
  for (const [i] of STOPS.entries()) a.send(i, { kind: 'rally' });
  a.tick();
  const s = a.phone(0);
  assert.equal(s.invites.length, 6);
  const stall = market.target(s, s.night.games[1]);
  a.walk(a.seats.map(() => stall));
  for (const [i] of a.seats.entries()) a.send(i, { kind: 'meow' });
  a.tick();
  for (const [i] of a.seats.entries()) a.send(i, { kind: 'jump' });
  a.tick();
  const crowd = a.phone(0);
  assert.equal(crowd.invites.length, 6);
  assert.ok(crowd.cats.every((cat) => !cat.far && cat.jumping && cat.style === '7367'));
  assert.equal(crowd.events.length, 5);
  a.checkPhones();
});

test('a rematch changes two stalls even with a repeated seed and starts with a clean card', (t) => {
  const a = party(t, 2, 300);
  for (let round = 1; round <= 4; round++) {
    const old = a.phone(0).night;
    assert.equal(new Set(old.order).size, 3);
    // Both districts complete on the same tick. Record them in programme
    // order, then carry only the old programme into the next afternoon.
    const games = a.room.activeRound.state.night.games;
    games[old.order[0]].score = games[old.order[1]].score = 3;
    a.tick();
    assert.deepEqual(a.phone(0).night.stamps, old.order.slice(0, 2));
    a.until(() => a.room.phase === 'results');
    a.start();
    assert.equal(a.tv().night, undefined);
    const s = a.room.activeRound.state;
    s.lights = LIT;
    a.tick();
    const next = a.phone(0).night;
    assert.equal(next.order.filter((i) => old.order.includes(i)).length, 1);
    assert.deepEqual(next.stamps, []);
    assert.ok(next.order.every((i) => next.games[i].score === 0));
    assert.equal(a.tv().night.order.length, 3);
    a.checkPhones();
  }
});

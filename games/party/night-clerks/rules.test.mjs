import assert from 'node:assert/strict';
import test from 'node:test';
import { DOOR, SOLIDS, STATIONS, HALL_SPOTS, STORE_SPOTS, CLERK_RADIUS, deskSeat, DESKS, DESK_SEATS, heightAt, moveClerk } from '../../../ui/party/games/night-clerks/world.mjs';
import { ORDERS, createArchive, createRack } from './puzzles.mjs';
import { CAUGHT_COST_MS, NIGHT_MS, nightClerks as game } from './rules.mjs';

const roster = count => Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Clerk ${i + 1}`, look: i }));
const start = (count = 1, seed = 'test') => ({ ...game.createRound(roster(count), seed), stage: 'play' });
const send = (state, playerId, input) => {
  const clean = game.normalizeInput(input);
  assert.ok(clean, JSON.stringify(input));
  return game.step(state, [{ playerId, input: clean }], 50);
};
/** Keep the captain away so a test can look at one rule. */
const calm = state => { state.captain = { ...state.captain, phase: 'away', ms: 1e9 }; return state; };
const put = (state, x, z, n = 0) => { Object.assign(state.players[n], { x, z }); return state; };
const at = (state, id, n = 0) => { const s = STATIONS.find(station => station.id === id); return put(state, s.x, s.z, n); };

function seeded(n) {
  let word = n * 7919 + 1;
  return () => { word = Math.imul(word, 48271) % 2147483647; return (word >>> 0) % 2147483647 / 2147483647; };
}

test('every generated puzzle has complete clues', () => {
  for (let n = 0; n < 150; n++) {
    const archive = createArchive(seeded(n));
    assert.equal(archive.scrolls.length, 12);
    assert.equal(new Set(archive.letters).size, 3);
    const rack = createRack(seeded(n));
    assert.equal(rack.clues.length, 3);
    assert.ok(ORDERS.includes(rack.answer));
    assert.notDeepEqual(rack.tiles, rack.answer);
  }
});

test('clerks can walk to every station, seat and letter, and never through walls', () => {
  const clear = (x, z) => SOLIDS.every(([x0, z0, x1, z1]) =>
    Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) >= CLERK_RADIUS - 0.03);
  const seen = new Set();
  const queue = [{ x: 11, z: 5.5 }];
  while (queue.length) {
    const spot = queue.pop();
    const key = `${Math.round(spot.x * 4)},${Math.round(spot.z * 4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    assert.ok(clear(spot.x, spot.z), `inside a wall at ${key}`);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) queue.push(moveClerk(spot, { x, y }, 0.06));
  }
  const reached = (x, z, r) => [...seen].some(key => { const [a, b] = key.split(',').map(v => v / 4); return Math.hypot(a - x, b - z) <= r && Math.abs(heightAt(a, b) - heightAt(x, z)) < 1; });
  for (const { id, x, z, r } of STATIONS) assert.ok(reached(x, z, r * 0.8), id);
  for (const [x, z] of [...HALL_SPOTS, ...STORE_SPOTS]) assert.ok(reached(x, z, 0.8), `spot ${x},${z}`);
  for (const desk of DESKS) for (let side = 0; side < DESK_SEATS; side++) { const seat = deskSeat(desk, side); assert.ok(reached(seat.x, seat.z, 0.5), desk.id); }
  assert.ok(reached(DOOR.x, 0.5, 0.4), 'door');
});

test('one clerk can solve the whole night', () => {
  let s = calm(start());
  for (let n = 0; n < 3; n++) {
    const letter = s.floor.find(({ id }) => id.startsWith('letter'));
    s = send(put(s, letter.x, letter.z), 'p1', { kind: 'act' });
    assert.equal(s.players[0].item, letter.id);
    s = send(at(s, 'lamp'), 'p1', { kind: 'act' });
    s = send(s, 'p1', { kind: 'read' });
  }
  assert.ok(s.clues.every(Boolean));
  s = send(at(s, 'archive'), 'p1', { kind: 'act' });
  s = send(s, 'p1', { kind: 'take', n: s.archive.answer });
  s = send(at(s, 'door'), 'p1', { kind: 'act' });
  assert.equal(s.locks.scroll, true);
  s = send(at(s, 'scales'), 'p1', { kind: 'act' });
  const { heavy } = s.scales;
  for (let n = 0; n < 6; n++) s = send(s, 'p1', { kind: 'put', n, pan: n < 3 ? 1 : 2 });
  s = send(s, 'p1', { kind: 'weigh' });
  assert.equal(s.scales.log[0].tilt, heavy < 3 ? -1 : heavy < 6 ? 1 : 0);
  s = send(s, 'p1', { kind: 'take', n: heavy });
  s = send(at(s, 'door'), 'p1', { kind: 'act' });
  assert.equal(s.locks.gold, true);
  for (const [i, id] of ['rackA', 'rackB'].entries()) {
    s = send(at(s, id), 'p1', { kind: 'act' });
    assert.equal(s.players[0].at, id);
    for (let a = 0; a < 4; a++) {
      const b = s.racks[i].tiles.indexOf(s.racks[i].answer[a]);
      if (a !== b) s = send(s, 'p1', { kind: 'swap', a, b });
    }
    s = send(s, 'p1', { kind: i ? 'pull' : 'leave' });
  }
  assert.notEqual(s.openedMs, null);
  s = put(s, DOOR.x, 1.05);
  s = send(s, 'p1', { kind: 'move', x: 1, y: -1 });
  s = game.step(s, [], 50);
  assert.deepEqual([s.won, s.stage, s.over], [true, 'end', false]);
  for (let i = 0; i < 200; i++) s = game.step(s, [], 50);
  assert.equal(s.over, true);
});

test('the opening comic turns by itself or by a tap, one page at a time', () => {
  let s = game.createRound(roster(2), 'story');
  s = send(s, 'p1', { kind: 'act' });
  assert.equal(s.card, 0);
  for (let i = 0; i < 20; i++) s = game.step(s, [], 50);
  s = send(s, 'p2', { kind: 'act' });
  assert.equal(s.card, 1);
  for (let i = 0; i < 400; i++) s = game.step(s, [], 50);
  assert.equal(s.stage, 'play');
});

test('a wrong bag, a third weighing or a wrong pull brings the captain', () => {
  const door = calm(start());
  door.players[0].item = `bag${(door.scales.heavy + 1) % 9}`;
  const wrong = send(at(door, 'door'), 'p1', { kind: 'act' });
  assert.deepEqual([wrong.captain.phase, wrong.locks.gold, wrong.players[0].item], ['boots', false, null]);
  let s = send(at(calm(start()), 'scales'), 'p1', { kind: 'act' });
  s = send(send(s, 'p1', { kind: 'put', n: 0, pan: 1 }), 'p1', { kind: 'put', n: 1, pan: 2 });
  s = send(send(s, 'p1', { kind: 'weigh' }), 'p1', { kind: 'weigh' });
  assert.equal(s.captain.phase, 'away');
  assert.equal(send(s, 'p1', { kind: 'weigh' }).captain.phase, 'boots');
  const rack = send(at(calm(start()), 'rackB'), 'p1', { kind: 'act' });
  assert.equal(send(rack, 'p1', { kind: 'pull' }).captain.phase, 'boots');
});

test('the captain catches clerks he sees unless they are at a desk', () => {
  const s = start(2);
  s.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: Math.PI / 2, route: [[21.4, 6.6]], visits: 1, costly: true };
  s.players[0].item = 'letter0';
  s.floor = s.floor.filter(({ id }) => id !== 'letter0');
  put(s, 6, 6.6);
  let next = send(put(s, 7.4, 5.45, 1), 'p2', { kind: 'act' });
  assert.equal(next.players[1].at, 'desk1');
  for (let i = 0; i < 20; i++) next = game.step(next, [], 50);
  assert.deepEqual(next.players.map(({ caught }) => caught), [1, 0]);
  assert.equal(next.players[0].item, null);
  assert.ok(next.floor.some(({ id }) => id === 'letter0'));
  assert.equal(next.lostMs, CAUGHT_COST_MS);
});

test('one clerk holds a station, three share a desk and the stick leaves it', () => {
  let s = calm(start(4));
  for (const n of [0, 1]) s = send(at(s, 'scales', n), `p${n + 1}`, { kind: 'act' });
  assert.deepEqual(s.players.map(({ at: station }) => station), ['scales', null, null, null]);
  assert.match(game.projectForPhone(s, 'p2').prompt.label, /help Clerk 1/);
  s = send(s, 'p1', { kind: 'leave' });
  for (const n of [0, 1, 2, 3]) s = send(at(s, 'desk2', n), `p${n + 1}`, { kind: 'act' });
  assert.deepEqual(s.players.map(({ at: station }) => station), ['desk2', 'desk2', 'desk2', null]);
  assert.equal(new Set(s.players.slice(0, 3).map(({ x }) => x)).size, 3, 'nobody sits on a lap');
  s = send(s, 'p1', { kind: 'move', x: 1, y: 0 });
  assert.equal(s.players[0].at, null, 'the first push gets up');
  s = send(at(send(at(s, 'door'), 'p1', { kind: 'move', x: 1, y: 0 }), 'desk4'), 'p1', { kind: 'act' });
  s = send(s, 'p1', { kind: 'move', x: 1, y: 0 });
  assert.equal(s.players[0].at, 'desk4', 'a thumb already on the stick stays seated');
  s = send(send(s, 'p1', { kind: 'move', x: 0, y: 0 }), 'p1', { kind: 'move', x: 1, y: 0 });
  assert.equal(s.players[0].at, null);
});

test('one visit costs the group once, a wrong bag jams its lock, and items find their way home', () => {
  let s = start(3);
  s.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: Math.PI / 2, route: [[21.4, 6.6]], visits: 1, costly: true };
  for (const n of [0, 1, 2]) put(s, 6 + n * 0.8, 6.6, n);
  for (let i = 0; i < 20; i++) s = game.step(s, [], 50);
  assert.deepEqual(s.players.map(({ caught }) => caught), [1, 1, 1]);
  assert.equal(s.lostMs, CAUGHT_COST_MS);

  s = calm(start());
  const [wrong, next] = [0, 1, 2].filter(n => n !== s.scales.heavy);
  s.players[0].item = `bag${wrong}`;
  s = calm(send(at(s, 'door'), 'p1', { kind: 'act' }));
  s.players[0].item = `bag${next}`;
  s = send(s, 'p1', { kind: 'act' });
  assert.equal(s.players[0].item, `bag${next}`, 'a jammed lock takes nothing');
  assert.match(game.projectForPhone(s, 'p1').prompt.label, /Jammed for \d+ s/);
  assert.equal(game.projectForPhone(at(s, 'scales'), 'p1').prompt.label, 'Put the bag back');
  s = send(s, 'p1', { kind: 'act' });
  assert.deepEqual([s.players[0].item, s.players[0].at], [null, 'scales']);

  // A phone put down with a letter in hand cannot hold up everyone else.
  s = put(calm(start()), 11, 6);
  s.floor = s.floor.filter(({ id }) => id !== 'letter0');
  s.players[0].item = 'letter0';
  for (let i = 0; i < 620; i++) s = game.step(s, [], 50);
  assert.equal(s.players[0].item, null);
  assert.ok(s.floor.some(({ id }) => id === 'letter0'));
});

test('projections hide answers and stay inside the packet limit with 16 clerks', () => {
  const s = calm(start(16));
  for (const player of s.players) player.style = '12345670';
  s.clues = [...s.archive.letters];
  for (const station of ['scales', 'archive', 'rackA', 'lamp', 'desk0', 'door']) {
    s.players[0].at = station;
    const view = game.projectForPhone(s, 'p1');
    assert.ok(Buffer.byteLength(JSON.stringify(view)) < game.phoneSnapshotBytes - 300, station);
    assert.doesNotMatch(JSON.stringify(view), /heavy|answer/);
  }
  s.clues = [null, null, null];
  assert.ok(!JSON.stringify(game.projectForTv(s)).includes(s.archive.letters[0]));
});

test('dawn ends the round, departures free their item, and bad input is refused', () => {
  let s = calm(start(2));
  s.players[0].item = 'letter1';
  s.floor = s.floor.filter(({ id }) => id !== 'letter1');
  s = game.step(s, [], 50, { departures: [{ playerId: 'p1', reason: 'expired' }] });
  assert.ok(s.floor.some(({ id }) => id === 'letter1'));
  s.elapsedMs = NIGHT_MS;
  s = game.step(s, [], 50);
  assert.deepEqual([s.stage, s.won], ['end', false]);
  for (const bad of [null, [], {}, { kind: 'move', x: 2, y: 0 }, { kind: 'move', x: NaN, y: 0 }, { kind: 'act', x: 1 }, { kind: 'take', n: 12 }, { kind: 'swap', a: 1, b: 1 }, { kind: 'put', n: 1 }]) assert.equal(game.normalizeInput(bad), null);
});

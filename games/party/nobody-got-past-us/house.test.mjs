import assert from 'node:assert/strict';
import test from 'node:test';
import { houseMap, SIGNS } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { createJars, firstMove, moveJar, sortedJars } from './house-puzzles.mjs';
import { isReady } from './house.mjs';
import { FULL_HINT } from './hints.mjs';
import { nobodyGotPastUs as game, startPart } from './rules.mjs';

function serve(count = 6, seed = 'open house') {
  const roster = Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: `Guard ${i}`, look: i }));
  const state = game.createRound(roster, seed);
  startPart(state, 3);
  return Object.assign(state, { stage: 'play', page: null, pages: [], then: null });
}

const phone = (state, n) => game.projectForPhone(state, `p${n}`);
const action = (n, value) => {
  const input = game.normalizeInput(typeof value === 'string' ? { kind: value } : value);
  assert.ok(input, JSON.stringify(value));
  return { playerId: `p${n}`, input };
};
const send = (state, n, value) => game.step(state, [action(n, value)], 50);
function wait(state, ms) {
  for (let t = 0; t < ms; t += 50) state = game.step(state, [], 50);
  return state;
}
/** Put a player beside an object and use the same button as a phone. */
function visit(state, n, id) {
  const { x, z } = houseMap(state.p3.room).stations.find(station => station.id === id);
  Object.assign(state.players.find(player => player.id === `p${n}`), { x, z, at: null });
  assert.equal(phone(state, n).prompt.id, id);
  return send(state, n, 'act');
}

test('the jar hint leads out of every arrangement, even after arbitrary moves', () => {
  // Count every possible shelf layout independently of the hint generator.
  const queue = [[[0, 0], [1, 1], [2, 2], []]];
  const seen = new Set([JSON.stringify(queue[0])]);
  for (const jars of queue) {
    for (const [from, rack] of jars.entries()) {
      for (let to = 0; to < 4; to++) {
        const next = jars.map(stack => stack.slice());
        if (!rack.length || !moveJar(next, { from, to, mark: rack.at(-1), height: rack.length })) continue;
        const key = JSON.stringify(next);
        if (!seen.has(key)) { seen.add(key); queue.push(next); }
      }
    }
    let steps = 0;
    while (!sortedJars(jars)) {
      assert.ok(++steps < 20, 'hints never cycle');
      assert.ok(moveJar(jars, firstMove(jars)));
    }
    assert.equal(firstMove(jars), null);
  }
  assert.equal(seen.size, 900);
});

test('a blocked bar can start with one spare shelf or two tight gaps, always six to ten moves from home', () => {
  const starts = new Set(), distances = new Set();
  let word = 12345;
  const random = () => ((word = Math.imul(1664525, word) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 160; i++) {
    const jars = createJars(random);
    assert.ok(jars[3].length);
    assert.deepEqual(jars.flat().sort(), [0, 0, 1, 1, 2, 2]);
    assert.ok(jars.every((rack, n) => !rack.includes(n)));
    starts.add(jars.map(rack => rack.length).slice(0, 3).sort().join(''));
    let turns = 0;
    while (!sortedJars(jars)) {
      assert.ok(++turns <= 10);
      assert.ok(moveJar(jars, firstMove(jars)));
    }
    assert.ok(turns >= 6);
    distances.add(turns);
  }
  assert.deepEqual(starts, new Set(['022', '112', '122']));
  assert.deepEqual(distances, new Set([6, 7, 8, 9, 10]));
});

test('a shelf move names the pot, and a latch names its window', () => {
  const move = { kind: 'jar', from: 0, to: 3, mark: 1, height: 2 };
  for (const patch of [{ from: 4 }, { to: -1 }, { mark: 3 }, { height: 0 }, { height: 3 }, { mark: '1' }, { to: 0.5 }, { extra: true }]) {
    assert.equal(game.normalizeInput({ ...move, ...patch }), null);
  }
  for (const n of [-1, 4, 0.1, '1']) assert.equal(game.normalizeInput({ kind: 'pin', n }), null);
  assert.deepEqual(game.normalizeInput(move), move);
});

test('two hands lifting the same jar never take the matching one underneath', () => {
  let state = visit(visit(serve(), 0, 'back'), 1, 'back');
  state.p3.jars = [[1, 1], [], [0, 0], [2, 2]];
  const move = { kind: 'jar', from: 0, to: 1, mark: 1, height: 2 };
  state = send(state, 2, move);
  assert.equal(state.p3.jars[1].length, 0, 'a bystander cannot move jars');
  state = game.step(state, [action(0, move), action(1, move)], 50);
  assert.deepEqual(state.p3.jars, [[1], [1], [0, 0], [2, 2]]);
  assert.deepEqual(state.p3.locks.back.by.map(({ id }) => id), ['p0']);
  assert.equal(state.news.kind, 'pot', 'a collision carries no penalty');
});

test('players can trade the back door without losing their work or bypassing the jars', () => {
  let state = visit(visit(serve(16), 0, 'back'), 1, 'back');
  assert.deepEqual(state.p3.jars, serve(16).p3.jars);
  assert.ok(state.p3.jars.every((shelf, i) => shelf.every(mark => mark !== i)));
  state = send(state, 0, 'drag');
  assert.equal(state.p3.ready.back[0], 0);
  let n = 0;
  while (state.p3.jars) {
    assert.ok(n < 20);
    const { act } = phone(state, n % 2);
    assert.equal(act.kind, 'jar');
    const move = firstMove(act.jars);
    assert.match(FULL_HINT.jar(state), new RegExp(`shelf ${move.from + 1} to shelf ${move.to + 1}`));
    state = wait(send(state, n++ % 2, { kind: 'jar', ...move }), 200);
    if (n === 2) state = JSON.parse(JSON.stringify(state));
  }
  assert.equal(phone(state, 0).act.kind, 'ready');
  assert.equal(phone(state, 1).act.kind, 'ready');
  assert.equal(isReady(state, 'back'), false);
  for (let i = 0; i < 3; i++) state = wait(send(state, i % 2, 'drag'), 650);
  assert.equal(isReady(state, 'back'), true);
  assert.equal(phone(state, 0).act, null);
  assert.equal(phone(state, 1).act, null);
});

test('only the roof sees the patrol and only the back door sees the jars', () => {
  let state = visit(visit(visit(serve(), 0, 'hatch'), 1, 'win2'), 2, 'back');
  state.p3.ready.win2[0] = 2;
  while (!isReady(state, 'hatch')) state = wait(send(state, 0, 'drag'), 250);
  const other = structuredClone(state);
  other.p3.lane.reverse();
  other.p3.jars.reverse();
  assert.deepEqual(game.projectForTv(state), game.projectForTv(other));
  assert.deepEqual(phone(state, 1), phone(other, 1), 'no answer on a window');
  assert.deepEqual(phone(state, 3), phone(other, 3), 'no answer on a passing phone');
  assert.deepEqual(phone(state, 0).act, { kind: 'lookout', lane: state.p3.lane, done: 0 });
  assert.deepEqual(phone(state, 2).act, { kind: 'jar', jars: state.p3.jars });
});

test('pins need both shutters, a lookout and the right order, with a short recovery after a clatter', () => {
  let state = serve(6);
  state.p3.lane = [2, 0, 1, 3];
  for (let n = 0; n < 4; n++) state = visit(state, n, `win${n}`);
  state.p3.ready.win0[0] = 2;
  state = send(state, 0, { kind: 'pin', n: 0 });
  assert.equal(state.p3.pinned, 0);
  assert.equal(phone(state, 0).act.roof, 0);
  state.p3.ready.hatch[0] = state.p3.ready.hatch[1];
  state = visit(state, 4, 'lookout');
  assert.equal(phone(state, 0).act.roof, 2);
  state = send(state, 2, { kind: 'pin', n: 2 });
  assert.equal(state.p3.pinned, 0, 'open shutters cannot be pinned');
  for (const n of [1, 2, 3]) state.p3.ready[`win${n}`][0] = 2;
  assert.equal(isReady(state, 'shutters'), false);
  state = send(state, 0, { kind: 'pin', n: 2 });
  assert.equal(state.p3.pinned, 0, 'a phone cannot slide another window’s pin');
  state = send(state, 0, { kind: 'pin', n: 0 });
  assert.equal(state.news.kind, 'clatter');
  assert.equal(phone(state, 0).act.wrong, 1);
  state = send(state, 2, { kind: 'pin', n: 2 });
  assert.equal(phone(state, 4).act.done, 1);
  assert.equal(game.projectForTv(state).pins, '0010');
  state = send(state, 0, { kind: 'pin', n: 0 });
  assert.equal(state.p3.pinned, 1, 'the slipped pin still needs a moment');
  state = wait(state, 1_200);
  for (const n of [0, 1, 3]) {
    assert.match(FULL_HINT.lane(state), new RegExp(SIGNS[n]));
    state = send(state, n, { kind: 'pin', n });
  }
  assert.equal(isReady(state, 'shutters'), true);
  assert.equal(game.projectForTv(state).pins, '1111');
  assert.ok(state.players.every(player => !player.at));
  assert.ok(state.p3.locks.shutters.by.some(({ id }) => id === 'p4'), 'the lookout signed too');
  assert.ok(!phone(state, 4).places.includes('lookout'));
});

test('after the lookout leaves, one remaining phone can climb and keep the route', () => {
  let state = serve(5);
  state.p3.ready.hatch[0] = state.p3.ready.hatch[1];
  for (let n = 0; n < 4; n++) state.p3.ready[`win${n}`][0] = 2;
  state = visit(state, 0, 'lookout');
  state = visit(state, 4, 'win1');
  state.players[4].job = 'shutters';
  state = game.step(state, [], 50, { departures: [0, 1, 2, 3].map(n => ({ playerId: `p${n}` })) });
  assert.equal(phone(state, 4).act.roof, 3);
  assert.equal(phone(state, 4).act.lane, undefined);
  state = send(state, 4, 'leave');
  assert.equal(phone(state, 4).aim, 'lookout');
  state = send(visit(state, 4, 'lookout'), 4, 'leave');
  for (const n of state.p3.lane) {
    assert.equal(phone(state, 4).aim, `win${n}`);
    state = visit(state, 4, `win${n}`);
    assert.equal(phone(state, 4).act.lane[phone(state, 4).act.done], n);
    state = send(state, 4, { kind: 'pin', n });
  }
  assert.equal(isReady(state, 'shutters'), true);
});

test('crews spread among the handles and windows, even before anyone gets there', () => {
  for (const count of [2, 3, 4, 8, 16]) {
    const state = wait(serve(count), 100);
    const aims = state.players.map((_, n) => phone(state, n).aim);
    assert.ok(aims.every(Boolean));
    const beam = aims.filter(id => id.startsWith('beam'));
    const windows = aims.filter(id => id.startsWith('win'));
    assert.ok(beam.length >= 2);
    assert.equal(new Set(beam).size, beam.length);
    assert.equal(new Set(windows).size, windows.length);
    if (count === 16) {
      assert.equal(windows.length, 4);
      assert.ok(aims.includes('wall') && aims.includes('door'));
    }
  }
});

test('the first knock borrows two free hands at any crew size, and a lone phone remembers the wall', () => {
  for (let count = 1; count <= 16; count++) {
    let state = wait(serve(count), 100);
    state.p3.steps++;
    state = wait(state, 50);
    assert.ok(state.p3.knock);
    const aims = state.players.map((_, n) => phone(state, n).aim);
    assert.equal(aims.filter(id => id === 'wall').length, 1);
    assert.equal(aims.filter(id => id === 'door').length, count === 1 ? 0 : 1);
    if (count === 1) {
      state = send(visit(state, 0, 'wall'), 0, 'leave');
      assert.equal(phone(state, 0).aim, 'door');
      assert.ok(phone(visit(state, 0, 'door'), 0).act.wall);
    }
  }
});

test('a knock waits until at least one of two carriers lets go', () => {
  const state = serve(2);
  state.players.forEach((person, i) => { person.at = `beam${i}`; });
  state.p3.steps++;
  const carrying = wait(state, 100);
  assert.equal(carrying.p3.knock, null);
  const free = send(carrying, 1, 'leave');
  assert.ok(free.p3.knock);
  assert.equal(phone(free, 0).act.kind, 'beam');
  assert.equal(phone(free, 1).aim, 'wall');
});

test('a patrol can shake a shutter loose, but the four pins stay in order', () => {
  let state = serve(4);
  state.p3.pinned = 4;
  state.p3.seen = true;
  for (const [id, pulls] of Object.entries(state.p3.ready)) if (id.startsWith('win')) pulls[0] = pulls[1];
  state.p3.visits[0].friend = null;
  state.p3.steps++;
  state = visit(state, 0, 'door');
  state = wait(send(state, 0, { kind: 'answer', say: 'open' }), 2_000);
  assert.equal(state.p3.jolt, 'shutters');
  assert.equal(isReady(state, 'shutters'), false);
  state = visit(state, 1, 'win1');
  assert.deepEqual(phone(state, 1).act, { kind: 'ready', lock: 'shutters', done: 0, need: 1, jolt: 1 });
  state = send(state, 1, 'drag');
  assert.equal(isReady(state, 'shutters'), true);
  assert.equal(game.projectForTv(state).pins, '1111');
});

test('escorting a friend is voluntary, speeds their steps and leaves the other puzzles alone', () => {
  const state = visit(serve(3), 1, 'back');
  const walk = { x: 1, z: 12.5, dir: Math.PI / 2, route: [[3, 12.5]], wait: 0, guide: null };
  state.p3.walkers = [{ ...walk, seat: 5 }, { ...walk, seat: 6, z: 12.6 }];
  Object.assign(state.players[0], { x: 1, z: 12.05 });
  const still = wait(state, 50);
  const moving = send(state, 0, { kind: 'move', x: 0.707, y: 0.707 });
  assert.ok(moving.p3.walkers[0].x > still.p3.walkers[0].x);
  assert.equal(moving.p3.walkers[1].x, still.p3.walkers[1].x, 'one hand for one friend');
  assert.equal(phone(moving, 1).act.kind, 'jar');
  assert.deepEqual(game.projectForTv(moving).friends.map(friend => friend.slice(3)), [[5, 0], [6, -1]]);
  assert.ok(phone(moving, 0).you.say);
  assert.ok(moving.p3.locks.bolt.by.some(({ id }) => id === 'p0'));
  const left = game.step(moving, [], 50, { departures: [{ playerId: 'p0' }] });
  assert.equal(game.projectForTv(left).friends[0][4], -1);
  assert.equal(wait(left, 1_500).p3.inside, 7, 'nobody is stranded when a guide leaves');
});

test('the chalk stays covered until the last friend arrives upstairs', () => {
  const state = serve(1);
  const { p3 } = state;
  Object.assign(p3, { jars: null, next: p3.visits.length, pinned: 4, seen: true });
  p3.beam.ready = true;
  for (const pulls of Object.values(p3.ready)) pulls[0] = pulls[1];
  p3.walkers.push({ x: 1, z: 12.5, dir: Math.PI / 2, route: [[3, 12.5]], wait: 0, seat: 5, guide: null });
  const walking = wait(state, 100);
  assert.equal(walking.phase, 'work');
  assert.ok(Array.isArray(phone(walking, 0).aim));
  const seated = wait(walking, 1_000);
  assert.equal(seated.phase, 'count');
  assert.equal(phone(seated, 0).act.kind, 'tally');
  assert.equal(seated.p3.inside, 6);
});

test('late arrivals share unfinished locks without moving anyone’s current lock', () => {
  let state = serve(1);
  state.phase = 'count';
  state.p3.poll.shownMs = 4_000;
  state = wait(state, 50);
  state = visit(state, 0, 'shut-beam');
  for (let n = 1; n <= 5; n++) state = game.addPlayer(state, { id: `p${n}`, name: `Late ${n}`, look: n });
  state = wait(state, 50);
  assert.equal(phone(state, 0).act.lock, 'beam');
  assert.equal(new Set(state.p3.jobs.map(job => job.id)).size, 5);
  assert.equal(state.p3.jobs.length, 5);
  assert.equal(phone(state, 5).you.auto, 1);
  assert.equal(phone(state, 5).lock, null);
  state = game.step(state, [], 50, { departures: [1, 2, 3, 4, 5].map(n => ({ playerId: `p${n}` })) });
  assert.ok(state.p3.jobs.every(job => job.id === 'p0'));
  assert.equal(phone(state, 0).act.lock, 'beam');
});

test('handing over a lock never changes which door a pull closes', () => {
  let state = serve(5);
  state.phase = 'count';
  state.p3.poll.shownMs = 4_000;
  state = visit(wait(state, 50), 1, 'shut-back');
  state = game.step(state, [action(1, 'drag')], 50, { departures: [{ playerId: 'p0' }] });
  assert.ok(state.p3.locks.back.shut);
  assert.ok(!state.p3.locks.beam.shut);
  assert.equal(phone(state, 1).aim, 'shut-beam');
  state = visit(state, 4, 'shut-bolt');
  state = game.step(state, [action(4, 'drag')], 50, { departures: [1, 2, 3].map(n => ({ playerId: `p${n}` })) });
  assert.equal(phone(state, 4).act, null, 'the last player can walk off to the unfinished locks');
  assert.ok(state.p3.jobs.filter(job => !job.done).every(job => !state.p3.locks[job.lock].shut));
});

test('one person finishing a big game has at most one pull left per lock', () => {
  let state = serve(16);
  state.phase = 'count';
  state.p3.poll.shownMs = 4_000;
  state = wait(state, 50);
  assert.equal(state.p3.jobs.length, 16);
  const departures = state.players.slice(0, -1).map(({ id }) => ({ playerId: id }));
  state = game.step(state, [], 50, { departures });
  assert.equal(state.p3.jobs.length, 5);
  assert.equal(new Set(state.p3.jobs.map(job => job.lock)).size, 5);
  assert.ok(state.p3.jobs.every(job => job.id === 'p15'));
});

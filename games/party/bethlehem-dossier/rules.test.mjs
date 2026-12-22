import assert from 'node:assert/strict';
import test from 'node:test';
import { DOOR, SOLIDS, STATIONS, GREAT_KEYS, HALL_SPOTS, STORE_SPOTS, STUDY_DOOR, CLERK_RADIUS, deskSeat, DESKS, DESK_SEATS, heightAt, moveClerk } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { MESSAGE, STONES, boxTilt, createBox, createArchive, createMarch, createRings, createStar, printed, skyOf, turnRing } from './puzzles.mjs';
import { BAR, CAUGHT_COST_MS, NIGHT_MS, STUN_MS, bethlehemDossier as game } from './rules.mjs';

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

test('every generated puzzle has complete clues and one answer', () => {
  for (let n = 0; n < 150; n++) {
    const archive = createArchive(seeded(n));
    assert.equal(archive.scrolls.length, 12);
    assert.equal(new Set(archive.letters).size, 3);

    const star = createStar(seeded(n));
    assert.equal(star.skies.length, 3);
    star.skies.forEach((sky, i) => {
      assert.notEqual(sky.notch, i ? star.skies[i - 1].notch : star.n, 'each star needs a turn');
      const seen = skyOf(star, sky);
      const fits = [...Array(12).keys()].filter(notch => seen.every(({ beast, mark }) => star.rim[(star.ring.indexOf(beast) + notch) % 12] === mark));
      assert.deepEqual(fits, [sky.notch]);
    });

    const march = createMarch(seeded(n));
    assert.equal(new Set(march.counts).size, 3);
    const count = (place, kind) => march.passing[place].filter(([k]) => k === kind).length;
    const seen = { spear: count('gate', 0), torch: count('gate', 1), horse: count('road', 0) };
    assert.deepEqual(march.marks.map(mark => seen[mark]), march.counts);
    assert.ok(march.loop < 30_000, `a march lasts ${march.loop}`);

    assert.notEqual(printed(createRings(seeded(n))), MESSAGE);

    const box = createBox(seeded(n));
    const sets = [...Array(64).keys()].filter(set => boxTilt({ ...box, put: STONES.map((_, i) => set >> i & 1) }) === 0);
    assert.equal(sets.length, 1, 'only one set of stones balances the box');
  }
  assert.equal(printed([0, 0, 0, 0]), MESSAGE);
  assert.deepEqual(turnRing([9, 0, 5, 0], 0, 1), [0, 1, 5, 0]);
  assert.deepEqual(turnRing([0, 0, 0, 0], 3, -1), [0, 0, 0, 9]);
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
  assert.ok([...seen].every(key => Number(key.split(',')[1]) >= 0), 'nobody slides through the wall into the study');
});

const idle = (state, ms) => { for (let t = 0; t < ms; t += 50) state = game.step(state, [], 50); return state; };
const act = (state, id, n = 0) => send(at(state, id, n), `p${n + 1}`, { kind: 'act' });
/** Turn the story page that is showing. */
const turn = state => { assert.equal(state.stage, 'story'); return send(idle(state, 1_000), 'p1', { kind: 'act' }); };
const carry = (state, id, n = 0) => { state.floor = state.floor.filter(item => item.id !== id); state.players[n].item = id; return state; };

/** Read the signs at the lamp, then add stones from the greatest down, taking back any that is too heavy. */
function openBox(s) {
  s = act(carry(s, 'box'), 'lamp');
  const { signs } = game.projectForPhone(s, 'p1').act;
  s = send(s, 'p1', { kind: 'read' });
  assert.deepEqual(game.projectForTv(s).box.signs, signs);
  s = act(s, 'scales');
  for (const name of signs.toReversed()) {
    const n = STONES.indexOf(name);
    s = send(s, 'p1', { kind: 'put', n, pan: 2 });
    if (s.box.open) break;
    if (game.projectForPhone(s, 'p1').act.tilt > 0) s = send(s, 'p1', { kind: 'put', n, pan: 0 });
  }
  assert.ok(s.box.open);
  assert.equal(s.news.kind, 'lock', 'working it out never brings the captain');
  assert.equal(s.players[0].item, `great${s.great.need - 1}`);
  return s;
}

const JOBS = {
  star(s, helper) {
    for (let i = 0; i < 3; i++) {
      s = act(s, 'dial');
      if (helper) s = act(s, 'window', 1);
      s = send(s, 'p1', { kind: 'turn', n: s.star.skies[i].notch });
      if (helper) s = send(s, 'p2', { kind: 'hold', on: true });
      s = idle(send(s, 'p1', { kind: 'hold', on: true }), 2_000);
      assert.equal(s.star.done, i + 1);
    }
    return s;
  },
  scroll(s) {
    for (const n of [0, 1, 2]) s = send(act(carry(s, `letter${n}`), 'lamp'), 'p1', { kind: 'read' });
    assert.ok(s.clues.every(Boolean));
    return send(act(s, 'archive'), 'p1', { kind: 'take', n: s.archive.answer });
  },
  bag(s) {
    for (const { id } of s.floor.filter(item => item.id.startsWith('bag'))) s = send(act(carry(s, id), 'scales'), 'p1', { kind: 'leave' });
    s = act(s, 'scales');
    return send(s, 'p1', { kind: 'take', n: s.scales.heavy });
  },
  soldiers(s) {
    s = act(s, 'abacus');
    s.march.counts.forEach((n, rod) => { s = send(s, 'p1', { kind: 'bead', rod, n }); });
    return send(s, 'p1', { kind: 'pull' });
  },
};

for (const [count, jobs] of [[1, ['star', 'scroll']], [2, ['bag', 'star']], [4, ['star', 'scroll', 'soldiers']], [8, ['bag', 'soldiers', 'star']]]) {
  test(`${count} can play the whole night by its rules`, () => {
    let s = calm(start(count));
    s = act(carry(s, 'key0'), 'press');
    assert.equal(s.keys.got, 1);
    for (const job of jobs) {
      s = calm(JOBS[job](s, count > 1));
      assert.equal(s.jobs[job], true, job);
      assert.match(s.players[0].item, /^key/);
      s = calm(act(s, 'press'));
    }
    assert.equal(s.phase, 'rings');
    s = act(turn(s), 'press');
    // Undo the rings from the first to the last, as players must discover.
    for (const ring of [0, 1, 2, 3]) {
      s = send(s, 'p1', { kind: 'grab', ring });
      while (s.rings[ring]) s = send(s, 'p1', { kind: 'ring', by: -1 });
    }
    assert.equal(s.phase, 'latch');
    assert.equal(game.projectForTv(s).printing.text, MESSAGE);
    s = turn(act(s, 'study'));
    assert.equal(s.phase, 'study');
    for (const { id } of s.floor.filter(item => item.id.startsWith('great'))) s = act(carry(s, id), 'door');
    assert.equal(s.great.need - s.great.got, 1, 'the last great key is in the box');
    s = openBox(s);
    s = act(s, 'door');
    s = calm(turn(s));
    assert.equal(s.phase, 'heave');
    s.players.forEach((_, n) => { s = act(s, 'door', n); });
    for (let beat = 0; beat < BAR + 1 && s.phase === 'heave'; beat++) {
      while (s.phase === 'heave' && s.heave.since < 2_050) s = game.step(s, [], 50);
      for (const { id } of s.players) s = send(s, id, { kind: 'heave' });
      s = idle(s, 600);
    }
    assert.equal(s.phase, 'run');
    for (const player of s.players) Object.assign(player, { x: DOOR.x, z: 1, stick: { x: 0.7, y: -0.7 }, stickAt: s.elapsedMs });
    s = idle(s, 400);
    assert.ok(s.won);
    assert.equal(s.stage, 'end');
    assert.ok(game.isRoundOver(idle(s, 8_100)));
  });
}

test('the star needs two hands, and a wrong hold clouds the sky', () => {
  let s = act(act(calm(start(2)), 'dial'), 'window', 1);
  s = send(s, 'p1', { kind: 'turn', n: s.star.skies[0].notch });
  s = idle(send(s, 'p1', { kind: 'hold', on: true }), 3_000);
  assert.equal(s.star.done, 0, 'the dial alone is not enough');
  assert.equal(game.projectForPhone(s, 'p2').act.turned, 2);
  s = send(send(s, 'p1', { kind: 'hold', on: false }), 'p1', { kind: 'turn', n: (s.star.skies[0].notch + 1) % 12 });
  s = idle(send(send(s, 'p1', { kind: 'hold', on: true }), 'p2', { kind: 'hold', on: true }), 2_100);
  assert.equal(s.star.done, 0);
  assert.equal(game.projectForPhone(s, 'p2').act.cloud, 1);
});

test('the scales grey out bags proved light, and a wrong bag jams them', () => {
  let s = act(calm(start(1)), 'scales');
  s.scales.heavy = 4;
  for (const [n, pan] of [[0, 1], [1, 1], [2, 1], [3, 2], [4, 2], [5, 2]]) s = send(s, 'p1', { kind: 'put', n, pan });
  s = send(s, 'p1', { kind: 'weigh' });
  assert.deepEqual(s.scales.light, [0, 1, 2, 6, 7, 8]);
  s = calm(send(s, 'p1', { kind: 'take', n: 3 }));
  assert.equal(game.projectForPhone(s, 'p1').act.jam, 30);
  s = send(s, 'p1', { kind: 'take', n: 4 });
  assert.equal(s.jobs.bag, false, 'a jammed job takes nothing');
  s = send(idle(s, 30_000), 'p1', { kind: 'take', n: 4 });
  assert.equal(s.jobs.bag, true);

  // Someone else can hand a bag over while the scales are busy.
  s = calm(start(3));
  s = act(s, 'scales');
  const bag = s.floor.find(({ id }) => id.startsWith('bag')).id;
  s = act(carry(s, bag, 1), 'scales', 1);
  assert.deepEqual([s.players[1].item, s.players[1].at], [null, null]);
  assert.ok(!game.projectForPhone(s, 'p1').act.gone.includes(Number(bag.slice(3))));
});

test('Herod catches only clerks who move while he is awake, and takes his key back', () => {
  let s = calm(start(3));
  Object.assign(s, { phase: 'study' });
  s.floor = [{ id: 'great1', x: 1, z: 6 }];
  s.players[0].item = 'great0';
  s = put(put(s, 18, -2), 19, -2, 1);
  Object.assign(s.herod, { mood: 'stir', ms: 50 });
  s = game.step(s, [], 50);
  assert.equal(s.herod.mood, 'awake');
  assert.equal(game.projectForTv(s).herod, 'awake');
  assert.doesNotMatch(JSON.stringify(game.projectForPhone(s, 'p2')), /awake/, 'phones never give him away');
  s.players[0].stick = { x: 1, y: 0 };
  s.players[0].stickAt = s.elapsedMs;
  s = idle(s, 250);
  assert.equal(s.players[0].caught, 0, 'a slow connection gets a moment to stop');
  s = idle(s, 200);
  assert.deepEqual(s.players.map(({ caught }) => caught), [1, 0, 0]);
  assert.ok(s.players[0].z > 0, 'thrown out into the hall');
  assert.deepEqual(s.floor.find(({ id }) => id === 'great0'), { id: 'great0', x: GREAT_KEYS[0][0], z: GREAT_KEYS[0][1] });
  assert.equal(s.lostMs, CAUGHT_COST_MS);
});

test('the doorway carries a clerk between the hall and the study', () => {
  let s = calm(start(1));
  s.phase = 'study';
  s = put(s, STUDY_DOOR.hall[0], 0.6);
  const push = (state, x, y) => { Object.assign(state.players[0], { stick: { x, y }, stickAt: state.elapsedMs }); return state; };
  s = idle(push(s, 0.7, -0.7), 150);
  assert.ok(s.players[0].z < 0);
  s = idle(push(s, -0.7, 0.7), 600);
  assert.ok(s.players[0].z > 0);
  s.phase = 'latch';
  s = idle(push(put(s, STUDY_DOOR.hall[0], 0.6), 0.7, -0.7), 600);
  assert.ok(s.players[0].z > 0, 'shut until the key turns');
});

test('the box waits on the scales for anyone, goes home when Herod catches its thief, and clangs bring the captain', () => {
  let s = calm(start(2));
  s.phase = 'study';
  s.floor = [];
  s.players[0].item = 'box';
  assert.deepEqual([act(s, 'scales', 1).players[1].at, game.projectForPhone(at(s, 'scales', 1), 'p2').prompt.label], [null, 'The scales wait']);
  s = send(act(s, 'scales'), 'p1', { kind: 'leave' });
  s = act(s, 'scales', 1);
  assert.equal(game.projectForPhone(s, 'p2').act.kind, 'stones');
  s.box.weight = 1;
  const big = s.box.order[5];
  for (let i = 0; i < 5; i++) {
    assert.equal(s.captain.phase, 'away');
    s = send(s, 'p2', { kind: 'put', n: big, pan: 2 });
    if (i < 4) s = send(s, 'p2', { kind: 'put', n: big, pan: 0 });
  }
  assert.equal(s.captain.phase, 'boots');

  s = calm(start(1));
  Object.assign(s, { phase: 'study', floor: [] });
  s.players[0].item = 'box';
  s = put(s, 18, -2);
  Object.assign(s.herod, { mood: 'stir', ms: 50 });
  s = game.step(s, [], 50);
  Object.assign(s.players[0], { stick: { x: 1, y: 0 }, stickAt: s.elapsedMs });
  s = idle(s, 500);
  const [x, z] = GREAT_KEYS[s.great.need - 1];
  assert.deepEqual(s.floor.find(({ id }) => id === 'box'), { id: 'box', x, z });
});

test('a weak heave slips but keeps the last quarter', () => {
  let s = calm(start(4));
  s.phase = 'heave';
  s.heave.bar = 4;
  s = act(act(s, 'door'), 'door', 1);
  const beat = (state, ids) => {
    while (state.heave.since < 2_050) state = game.step(state, [], 50);
    for (const id of ids) state = send(state, id, { kind: 'heave' });
    return idle(state, 600);
  };
  s = beat(s, ['p1', 'p2']);
  assert.deepEqual([s.heave.bar, s.heave.last], [5, 'good']);
  for (let i = 0; i < 4; i++) s = beat(s, ['p1']);
  assert.deepEqual([s.heave.bar, s.heave.last], [3, 'weak']);
});

test('hints wait until a job has gone a while without progress', () => {
  let s = act(calm(start(1)), 'scales');
  s = idle(s, 59_000);
  assert.equal(game.projectForPhone(s, 'p1').act.hint, undefined);
  s = idle(s, 2_000);
  assert.match(game.projectForPhone(s, 'p1').act.hint, /weigh the same/);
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

  // Frozen for the full half minute, then free again.
  next = calm(next);
  const push = () => send(next, 'p1', { kind: 'move', x: 1, y: 0 });
  const { x } = next.players[0];
  next = idle(next, STUN_MS - 2_000);
  next = push();
  assert.equal(next.players[0].x, x);
  next = idle(next, 2_000);
  next = push();
  assert.ok(next.players[0].x > x);
});

test('nobody stays frozen for the whole run to the door', () => {
  let s = put(start(2), 6, 6.6);
  Object.assign(s, { phase: 'run', openedMs: 0 });
  s.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: Math.PI / 2, route: [[21.4, 6.6]], visits: 1, costly: true };
  s = idle(s, 1_000);
  assert.equal(s.players[0].caught, 1);
  assert.ok(s.players[0].stunMs <= 4_000);
});

test('one clerk holds a station, three share a desk and the stick leaves it', () => {
  let s = calm(start(4));
  for (const n of [0, 1]) s = send(at(s, 'scales', n), `p${n + 1}`, { kind: 'act' });
  assert.deepEqual(s.players.map(({ at: station }) => station), ['scales', null, null, null]);
  assert.match(game.projectForPhone(s, 'p2').prompt.label, /Clerk 1 is here/);
  s = send(s, 'p1', { kind: 'leave' });
  for (const n of [0, 1, 2, 3]) s = send(at(s, 'desk2', n), `p${n + 1}`, { kind: 'act' });
  assert.deepEqual(s.players.map(({ at: station }) => station), ['desk2', 'desk2', 'desk2', null]);
  assert.equal(new Set(s.players.slice(0, 3).map(({ x }) => x)).size, 3, 'nobody sits on a lap');
  s = send(s, 'p1', { kind: 'move', x: 1, y: 0 });
  assert.equal(s.players[0].at, null, 'the first push gets up');
  s = send(at(send(s, 'p1', { kind: 'move', x: 1, y: 0 }), 'desk4'), 'p1', { kind: 'act' });
  s = send(s, 'p1', { kind: 'move', x: 1, y: 0 });
  assert.equal(s.players[0].at, 'desk4', 'a thumb already on the stick stays seated');
  s = send(send(s, 'p1', { kind: 'move', x: 0, y: 0 }), 'p1', { kind: 'move', x: 1, y: 0 });
  assert.equal(s.players[0].at, null);
});

test('one visit costs the group once, and a dropped or forgotten item stays within reach', () => {
  let s = start(3);
  s.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: Math.PI / 2, route: [[21.4, 6.6]], visits: 1, costly: true };
  for (const n of [0, 1, 2]) put(s, 6 + n * 0.8, 6.6, n);
  s = idle(carry(s, 'key0'), 1_000);
  assert.deepEqual(s.players.map(({ caught }) => caught), [1, 1, 1]);
  assert.equal(s.lostMs, CAUGHT_COST_MS);
  assert.ok(s.floor.some(({ id, x }) => id === 'key0' && Math.abs(x - 6) < 0.1), 'it falls at their feet');

  // A phone put down with a letter in hand cannot hold up everyone else.
  s = idle(carry(put(calm(start()), 11, 6), 'letter0'), 31_000);
  assert.equal(s.players[0].item, null);
  assert.ok(s.floor.some(({ id }) => id === 'letter0'));
});

test('projections hide answers and stay inside the packet limit with 16 clerks', () => {
  const s = calm(start(16));
  for (const player of s.players) player.style = '12345670';
  s.clues = [...s.archive.letters];
  for (const station of ['scales', 'archive', 'dial', 'window', 'abacus', 'gate', 'lamp', 'desk0', 'press']) {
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

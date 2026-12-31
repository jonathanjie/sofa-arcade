import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAPTAIN_ROUTES, CLERK_RADIUS, DESKS, DESK_SEATS, DOOR, GREAT_KEYS, HALL_SPOTS, PALACE, SOLIDS, STATIONS, STORE_SPOTS, STUDY_DOOR, cellAt, cellSpot, deskSeat, floorEdge, moveClerk, sameFloor,
  walk, within,
} from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { STREETS, HOUSES, LAMB_SPOTS, LINKS, NODES, PATROLS, TOWN } from '../../../ui/party/games/bethlehem-dossier/town-map.mjs';
import { ROAD_MEMORY, pressMemory, storyPage, SHEPHERDS, CARRY, ENDING, PAGES, PHASES, PRINT_AT, STORY, TALES, awaited, carryCard, clerkLine, goalLine, orderLines, timesText } from '../../../ui/party/games/bethlehem-dossier/copy.mjs';
import { HINT_AT, LATE_MS, STUN_MS, canSee, lateness, stationOf, turnPage } from './core.mjs';
import { FULL_HINT, HINTS, nextPiece } from './hints.mjs';
import { MESSAGE, STONES, boxTilt, createBox, createArchive, createMarch, createRings, createStar, printed, skyOf, turnRing } from './puzzles.mjs';
import { mouldHolds, shaftStep } from './puzzles-new.mjs';
import { INTRO_CARDS, bethlehemDossier as game, finishPart, startPart } from './rules.mjs';
import { playTown } from './walkers.mjs';

const roster = count => Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Clerk ${i + 1}`, look: i }));
/** Straight into play, without the few safe seconds everyone gets first. */
const serve = (count = 1, seed = 'test') => {
  const state = { ...game.createRound(roster(count), seed), stage: 'play' };
  for (const player of state.players) player.freeMs = 0;
  return state;
};
/** The same, in the escape from the palace. */
const start = (count = 1, seed = 'test') => {
  const state = serve(count, seed);
  startPart(state, 2);
  for (const player of state.players) player.freeMs = 0;
  return state;
};
const send = (state, playerId, input) => {
  const clean = game.normalizeInput(input);
  assert.ok(clean, JSON.stringify(input));
  return game.step(state, [{ playerId, input: clean }], 50);
};
/** Keep the captain away so a test can look at one rule. */
const calm = state => { if (state.p2) Object.assign(state.p2.captain, { phase: 'away', ms: 1e9 }); return state; };
const put = (state, x, z, n = 0) => { Object.assign(state.players[n], { x, z }); return state; };
const at = (state, id, n = 0) => { const { x, z } = stationOf(id); return put(state, x, z, n); };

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

/** Every spot a clerk can walk to from here, in quarter metres. */
function explore(map, from) {
  const clear = (x, z) => map.solids.every(([x0, z0, x1, z1]) =>
    Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) >= CLERK_RADIUS - 0.03);
  const seen = new Set();
  const queue = [from];
  while (queue.length) {
    const spot = queue.pop();
    const key = `${Math.round(spot.x * 4)},${Math.round(spot.z * 4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    assert.ok(clear(spot.x, spot.z), `inside a wall at ${key}`);
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) queue.push(moveClerk(spot, { x, y }, 0.06, undefined, map));
  }
  const spots = [...seen].map(key => { const [x, z] = key.split(',').map(value => value / 4); return { x, z }; });
  const reached = (x, z, r) => spots.some(spot => Math.hypot(spot.x - x, spot.z - z) <= r && sameFloor(spot, { x, z }, map));
  for (const { id, x, z, r } of map.stations) assert.ok(reached(x, z, r * 0.8), id);
  for (let i = 0; i < 16; i++) { const { x, z } = map.spawn(i); assert.ok(clear(x, z) && reached(x, z, 0.3), `spawn ${i}`); }
  return { spots, clear, reached };
}

test('clerks can walk to every station, seat and letter, and never through walls', () => {
  const { spots, reached } = explore(PALACE, { x: 11, z: 5.5 });
  for (const [x, z] of [...HALL_SPOTS, ...STORE_SPOTS, [15.6, 11.2]]) assert.ok(reached(x, z, 0.8), `spot ${x},${z}`);
  for (const seed of 'abcdef') for (const { id, x, z } of [...serve(16, seed).floor, ...start(16, seed).floor]) assert.ok(reached(x, z, 0.8), `${id} at ${x},${z}`);
  for (const desk of DESKS) for (let side = 0; side < DESK_SEATS; side++) { const seat = deskSeat(desk, side); assert.ok(reached(seat.x, seat.z, 0.5), desk.id); }
  assert.ok(reached(DOOR.x, 0.5, 0.4), 'door');
  assert.ok(spots.every(({ z }) => z >= 0), 'nobody slides through the wall into the study');
  for (const [x, z] of [...HALL_SPOTS, ...STORE_SPOTS]) assert.ok(floorEdge(x, z) > 0.3, `${x},${z} is clear of the mosaic`);
  // The captain has room to walk past the well and the kiln.
  const gap = (x, z) => Math.min(...SOLIDS.map(([x0, z0, x1, z1]) => Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z)))));
  CAPTAIN_ROUTES.both.slice(1).forEach(([x, z], n) => {
    const [fromX, fromZ] = CAPTAIN_ROUTES.both[n];
    for (let i = 0; i <= 40; i++) assert.ok(gap(fromX + (x - fromX) * i / 40, fromZ + (z - fromZ) * i / 40) >= CLERK_RADIUS, `on the way to ${x},${z}`);
  });
});

test('Bethlehem can be walked from end to end, and every street is wide enough', () => {
  const { spots, clear, reached } = explore(TOWN, TOWN.spawn(0));
  for (const [x, z] of LAMB_SPOTS) assert.ok(clear(x, z) && reached(x, z, 0.3), `lamb ${x},${z}`);
  for (const { id, x, z, box: [x0, , x1, z1] } of HOUSES) assert.ok(x > x0 && x < x1 && z > z1 && clear(x, z) && reached(x, z, 0.3), id);
  for (const { id, x, z } of TOWN.stations.filter(({ kind }) => kind === 'hay')) for (const side of [-1, 0, 1]) assert.ok(reached(x + side * 0.45, z, 0.5), id);
  assert.ok(spots.some(spot => within(TOWN.exit, spot)), 'the Egypt road');
  assert.equal(HOUSES.length, 12);
  assert.equal(new Set([...PALACE.stations, ...TOWN.stations].map(({ id }) => id)).size, PALACE.stations.length + TOWN.stations.length);

  // Patrols keep to the crossings, half a metre clear of everything.
  const gap = ([x, z]) => Math.min(...TOWN.solids.map(([x0, z0, x1, z1]) => Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z)))));
  const between = ([ax, az], [bx, bz]) => Array.from({ length: 41 }, (_, i) => [ax + (bx - ax) * i / 40, az + (bz - az) * i / 40]);
  assert.equal(LINKS.flat().length, 2 * (3 * 4 + 2 * 5));
  LINKS.forEach((next, n) => next.forEach(m => assert.ok(between(NODES[n], NODES[m]).every(spot => gap(spot) >= 0.5), `${n} to ${m}`)));
  for (const { kind, loop } of PATROLS) for (const [x, z] of loop) assert.ok(NODES.some(node => node[0] === x && node[1] === z), kind);
});

test('a house blocks sight, and the well and the palm do not', () => {
  const guard = (x, z, dir) => ({ x, z, dir });
  assert.equal(canSee(guard(7, 3.9, Math.PI / 2), { x: 10, z: 3.9 }, TOWN), true);
  assert.equal(canSee(guard(7, 1, Math.PI / 2), { x: 12.6, z: 1 }, TOWN), false, 'through a house');
  assert.equal(canSee(guard(13.6, 13.7, Math.PI / 2), { x: 16, z: 13.7 }, TOWN), false, 'through the tower');
  assert.equal(canSee(guard(10.5, 8.3, Math.PI / 2), { x: 12.6, z: 8.3 }, TOWN), true, 'over the well');
  assert.equal(canSee(guard(10.5, 2.5, Math.PI / 2), { x: 12.5, z: 2.5 }, TOWN), true, 'past the palm');
  assert.equal(canSee(guard(7, 3.9, Math.PI / 2), { x: 12.5, z: 3.9 }, TOWN, { sight: 5, cos: Math.cos(40 * Math.PI / 180) }), false, 'patrols see less far');
});

const idle = (state, ms) => { for (let t = 0; t < ms; t += 50) state = game.step(state, [], 50); return state; };
const act = (state, id, n = 0) => send(at(state, id, n), `p${n + 1}`, { kind: 'act' });
/** Whoever holds the TV asks for the next page, or skips the rest of the comic. */
const remote = (state, skip = false) => game.step(state, [{ host: true, playerId: null, input: { kind: 'page', n: state.turn, skip } }], 50);
/** Turn the story page that is showing. */
const turn = state => { assert.equal(state.stage, 'story'); return remote(idle(state, 1_000)); };
/** Turn every page of this comic. In the middle of play there are never more than three. */
const readAll = state => { for (let pages = 0; state.stage === 'story'; state = turn(state)) assert.ok(++pages <= 3, state.page); return state; };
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
    if (s.p2.box.open) break;
    if (game.projectForPhone(s, 'p1').act.tilt > 0) s = send(s, 'p1', { kind: 'put', n, pan: 0 });
  }
  assert.ok(s.p2.box.open);
  assert.equal(s.news.kind, 'lock', 'working it out never brings the captain');
  assert.equal(s.players[0].item, `great${s.p2.great.need - 1}`);
  return s;
}

/** Each job of part one, with a second clerk where there is one. The first clerk ends up holding the report. */
const REPORTS = {
  star(s, helper) {
    for (let i = 0; i < 2; i++) {
      s = act(s, 'dial');
      if (helper) s = act(s, 'window', 1);
      s = send(s, 'p1', { kind: 'turn', n: s.p1.star.skies[i].notch });
      if (helper) s = send(s, 'p2', { kind: 'hold', on: true });
      s = idle(send(s, 'p1', { kind: 'hold', on: true }), 2_000);
      assert.equal(s.p1.star.done, i + 1);
    }
    return s;
  },
  soldiers(s) {
    s = act(s, 'abacus');
    s.p1.march.counts.forEach((n, rod) => { s = send(s, 'p1', { kind: 'bead', rod, n }); });
    return send(s, 'p1', { kind: 'pull' });
  },
  tribute(s) {
    for (const { id } of s.floor.filter(item => item.id.startsWith('bag'))) s = send(act(carry(s, id), 'scales'), 'p1', { kind: 'leave' });
    return send(act(s, 'scales'), 'p1', { kind: 'take', n: s.p1.scales.heavy });
  },
};
const handIn = s => calm(act(s, 'press'));
/** All three reports, then everyone on the press. */
function print(s) {
  for (const job of Object.keys(REPORTS)) s = handIn(REPORTS[job](calm(s), s.players.length > 1));
  return pull(s);
}
function pull(s) {
  assert.equal(s.phase, 'pull');
  s.players.forEach((_, n) => { s = act(s, 'pull', n); });
  s = idle(s, 2_000);
  assert.equal(s.stage, 'print');
  return s;
}
function readScroll(s) {
  for (const n of [0, 1, 2]) if (!s.p2.clues[n]) s = send(act(carry(s, `letter${n}`), 'lamp'), 'p1', { kind: 'read' });
  return send(act(s, 'archive'), 'p1', { kind: 'take', n: s.p2.archive.answer });
}
/** Walk one thread along these tiles with the stick, as a clerk must. */
function walkThread(s, tiles, n = 0) {
  const id = `p${n + 1}`;
  const [first, ...rest] = [...tiles].map(letter => letter.charCodeAt(0) - 97);
  const { x, z } = cellSpot(first);
  s = send(put(s, x, z, n), id, { kind: 'act' });
  let from = first;
  for (const cell of rest) {
    const stick = Math.abs(cell - from) === 1 ? { x: cell - from, y: 0 } : { x: 0, y: Math.sign(cell - from) };
    for (let i = 0; i < 15 && cellAt(s.players[n].x, s.players[n].z) !== cell; i++) s = send(s, id, { kind: 'move', ...stick });
    assert.equal(cellAt(s.players[n].x, s.players[n].z), cell);
    from = cell;
  }
  return send(s, id, { kind: 'move', x: 0, y: 0 });
}
/** Wind the hook along this route, one cell at a time. */
function wind(s, route, n = 0) {
  for (let i = route.indexOf(s.p2.well.hook) + 1; i < route.length; i++) {
    const step = route[i] - s.p2.well.hook;
    s = idle(send(s, `p${n + 1}`, { kind: 'crank', axis: Number(Math.abs(step) > 1), by: Math.sign(step) }), 150);
  }
  return s;
}
/** Every way to win an iron key. The first clerk ends up holding it. */
const KEYS = {
  loose: s => carry(s, 'key0'),
  scroll: readScroll,
  mosaic(s) {
    for (const tiles of s.p2.floor.answer) s = walkThread(s, tiles);
    return s;
  },
  well: s => wind(act(s, 'crank0'), s.p2.well.route),
  mould(s) {
    for (const { id } of s.floor.filter(item => item.id.startsWith('shard'))) s = send(act(carry(s, id), 'kiln'), 'p1', { kind: 'leave' });
    s = act(s, 'kiln');
    s.p2.mould.answer.forEach(([n, turned], cell) => { s = send(s, 'p1', { kind: 'lay', n, cell, turn: turned }); });
    return send(s, 'p1', { kind: 'pour' });
  },
};
/** Win iron keys in this order until the press is free, and turn the page. */
function unchain(s, names) {
  for (const name of names) {
    if (s.phase !== 'keys') break;
    s = calm(KEYS[name](calm(s)));
    assert.match(s.players[0].item, /^key/, name);
    s = act(s, 'press');
  }
  assert.equal(s.phase, 'rings');
  return turn(s);
}
/** From the free press to the open door. `pause` runs at the start of each phase. */
function flee(s, pause = state => state) {
  s = pause(s);
  for (const { id } of s.floor.filter(item => item.id.startsWith('stone'))) s = act(carry(s, id), 'scales');
  s = act(s, 'press');
  // Undo the rings from the first to the last, as players must discover.
  for (const ring of [0, 1, 2, 3]) {
    s = send(s, 'p1', { kind: 'grab', ring });
    while (s.p2.rings[ring]) s = send(s, 'p1', { kind: 'ring', by: -1 });
  }
  assert.equal(s.phase, 'latch');
  assert.equal(game.projectForTv(s).printing.text, MESSAGE);
  s = pause(s);
  s = pause(turn(act(carry(s, 'study0'), 'study')));
  assert.equal(s.phase, 'study');
  for (const { id } of s.floor.filter(item => item.id.startsWith('great'))) s = act(carry(s, id), 'door');
  assert.equal(s.p2.great.need - s.p2.great.got, 1, 'the last great key is in the box');
  s = pause(calm(turn(act(openBox(calm(s)), 'door'))));
  assert.equal(s.phase, 'heave');
  s.players.forEach((_, n) => { s = act(s, 'door', n); });
  for (let beat = 0; beat < 13 && s.phase === 'heave'; beat++) {
    while (s.phase === 'heave' && s.p2.heave.since < 2_050) s = game.step(s, [], 50);
    for (const { id } of s.players) s = send(s, id, { kind: 'heave' });
    s = idle(s, 600);
  }
  assert.equal(s.phase, 'run');
  return s;
}
/** Everyone runs through the open door. */
function escape(s) {
  for (const player of s.players) Object.assign(player, { x: DOOR.x, z: 1, stick: { x: 0.7, y: -0.7 }, stickAt: s.elapsedMs });
  return idle(s, 400);
}
/** Read the ending, and then the TV moves on. */
const finish = state => { while (!state.over) { assert.equal(state.stage, 'end'); state = turnEnd(state); } return state; };
const turnEnd = state => remote(idle(state, 1_000));
const saved = state => JSON.parse(JSON.stringify(state));

for (const count of [1, 3, 8, 16]) {
  test(`${count} can play the whole night by its rules`, () => {
    let s = game.createRound(roster(count), `night ${count}`);
    for (let card = 0; card < INTRO_CARDS; card++) s = remote(idle(s, 1_000));
    assert.deepEqual([s.stage, s.part, s.phase, phone(s).title], ['play', 1, 'jobs', 1]);
    s = saved(print(s));
    s = idle(s, PRINT_AT.end);
    assert.deepEqual([s.stage, s.page, s.part, s.phase], ['story', 'gifts', 2, 'keys']);
    s = turn(s);
    assert.deepEqual([s.page, s.pages], ['warned', ['turn']]);
    s = calm(readAll(s));

    s = flee(saved(unchain(s, Object.keys(KEYS))));
    s = saved(escape(s));
    assert.deepEqual([s.stage, s.page, s.part, s.phase, s.won], ['story', 'reread', 3, 'find', false]);
    assert.deepEqual(s.pages, ['road', 'town'], 'the town says where they are and what to do');
    const { state: town } = playTown(readAll(s));
    assert.deepEqual([town.stage, town.page, town.pages, town.told, town.won], ['story', 'egypt', [], TALES.length, true]);
    s = turn(saved(town));
    assert.deepEqual([s.stage, s.won, s.over], ['burn', true, false]);
    for (const { id } of s.players) s = send(s, id, { kind: 'hold', on: true });
    s = idle(s, 4_000);
    assert.deepEqual([s.stage, s.page], ['end', 'ash']);
    s = finish(s);
    assert.ok(game.isRoundOver(s));
    assert.ok(game.scores(s).every(({ score }) => score === 1));
  });
}

/** The old game stopped after 39 minutes. Here everyone dawdles for ten minutes in each phase, with every guard about, and is saved each time. */
for (const count of [1, 2, 4, 8, 16]) {
  test(`${count} can take hours over the night and still save the family`, () => {
    let s = game.createRound(roster(count), `long ${count}`);
    for (let card = 0; card < INTRO_CARDS; card++) s = remote(idle(s, 1_000));
    const { case: answers } = s;
    const dawdled = [];
    const dawdle = before => {
      const { part, phase, report } = before;
      dawdled.push(phase);
      const next = saved(idle(saved(before), 10 * 60_000));
      assert.deepEqual([next.stage, next.part, next.phase, next.over, next.case, next.report], ['play', part, phase, false, answers, report], phase);
      assert.equal(next.elapsedMs, before.elapsedMs + 10 * 60_000);
      for (const player of next.players) Object.assign(player, { stunMs: 0, freeMs: 0 });
      return part === 3 ? next : calm(next);
    };
    s = dawdle(calm(s));
    for (const job of Object.keys(REPORTS)) s = handIn(REPORTS[job](s, count > 1));
    s = pull(dawdle(s));
    s = calm(readAll(idle(saved(s), PRINT_AT.end)));

    const [first, ...others] = Object.keys(KEYS);
    s = dawdle(act(KEYS[first](s), 'press'));
    s = saved(flee(unchain(s, others), dawdle));
    s = readAll(escape(s));
    assert.deepEqual([s.part, s.phase, lateness(s)], [3, 'find', 1]);
    s = dawdle(s);
    s = saved(playTown(s).state);
    assert.deepEqual([s.stage, s.page, s.won], ['story', 'egypt', true]);
    assert.deepEqual(dawdled, ['jobs', 'pull', 'keys', 'rings', 'latch', 'study', 'heave', 'find']);
    assert.ok(s.elapsedMs > 80 * 60_000, `${s.elapsedMs / 60_000} minutes of play`);
    assert.equal(s.partMs.reduce((sum, ms) => sum + ms), s.elapsedMs);
    s = readAll(s);
    assert.equal(s.stage, 'burn');
    // Nobody holds it, and it burns all the same.
    s = finish(idle(saved(s), 25_000));
    assert.ok(game.isRoundOver(s) && game.scores(s).every(({ score }) => score === 1));
    const { time, times } = game.projectForTv(s);
    assert.match(timesText({ time, times }), /^You got them away in 1:\d\d:\d\d\.\nThe\sreport\s\d+:\d\d · The\spalace\s/);
  });
}

for (const count of [1, 3, 8]) {
  test(`${count} can escape without any one of the iron keys`, () => {
    const names = Object.keys(KEYS);
    names.forEach((skipped, n) => {
      // The skipped one is last in line, so every other one is needed in turn.
      const rest = [...names.slice(n + 1), ...names.slice(0, n)];
      let s = calm(start(count, `skip ${skipped}`));
      assert.equal(s.p2.keys.need, count > 2 ? 4 : 3);
      s = unchain(s, rest);
      if (skipped !== 'loose') assert.equal(s.p2.jobs[skipped], false);
      s = escape(flee(s));
      assert.deepEqual([s.stage, s.page], ['story', 'reread'], skipped);
    });
  });
}

test('the star needs two hands, and a wrong hold clouds the sky', () => {
  let s = act(act(calm(serve(2)), 'dial'), 'window', 1);
  s = send(s, 'p1', { kind: 'turn', n: s.p1.star.skies[0].notch });
  s = idle(send(s, 'p1', { kind: 'hold', on: true }), 3_000);
  assert.equal(s.p1.star.done, 0, 'the dial alone is not enough');
  assert.equal(game.projectForPhone(s, 'p2').act.turned, 2);
  s = send(send(s, 'p1', { kind: 'hold', on: false }), 'p1', { kind: 'turn', n: (s.p1.star.skies[0].notch + 1) % 12 });
  s = idle(send(send(s, 'p1', { kind: 'hold', on: true }), 'p2', { kind: 'hold', on: true }), 2_100);
  assert.equal(s.p1.star.done, 0);
  assert.equal(game.projectForPhone(s, 'p2').act.cloud, 1);
});

test('the scales grey out bags proved light, and a wrong bag jams them', () => {
  let s = act(calm(serve(1)), 'scales');
  s.p1.scales.heavy = 4;
  for (const [n, pan] of [[0, 1], [1, 1], [2, 1], [3, 2], [4, 2], [5, 2]]) s = send(s, 'p1', { kind: 'put', n, pan });
  s = send(s, 'p1', { kind: 'weigh' });
  assert.deepEqual(s.p1.scales.light, [0, 1, 2, 6, 7, 8]);
  s = calm(send(s, 'p1', { kind: 'take', n: 3 }));
  assert.equal(game.projectForPhone(s, 'p1').act.jam, 30);
  s = send(s, 'p1', { kind: 'take', n: 4 });
  assert.equal(s.p1.reports[2], 0, 'a jammed job takes nothing');
  s = send(idle(s, 30_000), 'p1', { kind: 'take', n: 4 });
  assert.equal(s.p1.reports[2], 1);

  // Someone else can hand a bag over while the scales are busy.
  s = calm(serve(3));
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
  Object.assign(s.p2.herod, { mood: 'stir', ms: 50 });
  s = game.step(s, [], 50);
  assert.equal(s.p2.herod.mood, 'awake');
  assert.equal(game.projectForTv(s).herod, 'awake');
  assert.equal(game.projectForPhone(s, 'p2').herod, 'awake');
  s.players[0].stick = { x: 1, y: 0 };
  s.players[0].stickAt = s.elapsedMs;
  s = idle(s, 250);
  assert.equal(s.players[0].caught, 0, 'a slow connection gets a moment to stop');
  s = idle(s, 200);
  assert.deepEqual(s.players.map(({ caught }) => caught), [1, 0, 0]);
  assert.ok(s.players[0].z > 0, 'thrown out into the hall');
  assert.deepEqual(s.floor.find(({ id }) => id === 'great0'), { id: 'great0', x: GREAT_KEYS[0][0], z: GREAT_KEYS[0][1] });
  assert.equal(s.stage, 'play', 'being caught costs only the freeze');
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
  s.p2.box.read = true;
  s = act(s, 'scales', 1);
  assert.equal(game.projectForPhone(s, 'p2').act.kind, 'stones');
  s.p2.box.weight = 1;
  const big = s.p2.box.order[5];
  for (let i = 0; i < 5; i++) {
    assert.equal(s.p2.captain.phase, 'away');
    s = send(s, 'p2', { kind: 'put', n: big, pan: 2 });
    if (i < 4) s = send(s, 'p2', { kind: 'put', n: big, pan: 0 });
  }
  assert.equal(s.p2.captain.phase, 'boots');

  s = calm(start(1));
  Object.assign(s, { phase: 'study', floor: [] });
  s.players[0].item = 'box';
  s = put(s, 18, -2);
  Object.assign(s.p2.herod, { mood: 'stir', ms: 50 });
  s = game.step(s, [], 50);
  Object.assign(s.players[0], { stick: { x: 1, y: 0 }, stickAt: s.elapsedMs });
  s = idle(s, 500);
  const [x, z] = GREAT_KEYS[s.p2.great.need - 1];
  assert.deepEqual(s.floor.find(({ id }) => id === 'box'), { id: 'box', x, z });
});

test('a weak heave slips but keeps the last quarter', () => {
  let s = calm(start(4));
  s.phase = 'heave';
  s.p2.heave.bar = 4;
  s = act(act(s, 'door'), 'door', 1);
  const beat = (state, ids) => {
    while (state.p2.heave.since < 2_050) state = game.step(state, [], 50);
    for (const id of ids) state = send(state, id, { kind: 'heave' });
    return idle(state, 600);
  };
  s = beat(s, ['p1', 'p2']);
  assert.deepEqual([s.p2.heave.bar, s.p2.heave.last], [5, 'good']);
  for (let i = 0; i < 4; i++) s = beat(s, ['p1']);
  assert.deepEqual([s.p2.heave.bar, s.p2.heave.last], [3, 'weak']);
});

test('a box weighed too soon can still be carried to the lamp', () => {
  let s = calm(start(2));
  Object.assign(s, { phase: 'study', floor: [] });
  s = act(carry(s, 'box'), 'scales');
  assert.equal(phone(s).act.kind, 'stones', 'whoever brought it may try the stones first');
  assert.equal(phone(at(s, 'scales', 1), 'p2').prompt.busy, true, 'nobody takes it from under their hands');
  s = send(s, 'p1', { kind: 'leave' });
  assert.equal(phone(put(s, 11, 6, 1), 'p2').aim, 'scales');
  assert.deepEqual(phone(at(s, 'scales', 1), 'p2').prompt, { label: 'Take the box', id: 'scales' });
  s = act(s, 'scales', 1);
  assert.deepEqual([s.players[1].item, s.players[1].at, s.p2.box.on, phone(s, 'p2').aim], ['box', null, false, 'lamp']);
  s = send(act(s, 'lamp', 1), 'p2', { kind: 'read' });
  s = send(act(s, 'scales', 1), 'p2', { kind: 'leave' });
  assert.equal(act(s, 'scales').players[0].at, 'scales', 'once read it stays on the scales');
});

test('while the captain is about, the arrow leads to a free desk', () => {
  const s = put(calm(start(2)), 3, 3);
  Object.assign(s.p2.captain, { phase: 'boots', ms: 4_000 });
  const { aim } = phone(s);
  assert.ok(DESKS.some(({ id }) => id === aim), `${aim}`);
  assert.equal(phone(act(s, aim)).aim, null, 'someone at a desk is safe');
});

test('two clerks with one job left are both sent to it', () => {
  const s = put(calm(serve(2)), 3, 3);
  s.floor = [];
  Object.assign(s.p1, { reports: [2, 2, 0] });
  const { aim } = phone(s);
  assert.ok(aim);
  assert.equal(phone(act(s, aim, 1)).aim, aim);
});

test('nobody is sent back into the study once it is empty', () => {
  const base = Object.assign(calm(start(3)), { phase: 'study', floor: [{ id: 'great1', x: 19.7, z: -3.7 }] });
  base.stuckMs = { study: 120_000, stones: 120_000 };
  Object.assign(base.p2.box, { on: true, read: true });
  assert.deepEqual([phone(base).places, phone(base).hint], [['study', 'door', 'scales'], HINTS.study[1]]);
  assert.match(goalLine(phone(base)), /Stand still when he stirs/);

  const s = structuredClone(base);
  s.floor = [];
  assert.deepEqual([phone(s).places, phone(s).hint, phone(s).aim], [['door', 'scales'], HINTS.stones[1], 'scales']);
  assert.match(goalLine(phone(s)), /Open the sealed box/);
  assert.equal(phone(carry(s, 'great1', 1), 'p2').hint, HINTS.great[1]);
  // The box is open and its key is on the way to the door.
  Object.assign(s.p2.box, { on: true, open: true });
  assert.deepEqual([phone(s).places, phone(s).hint], [['door'], HINTS.great[1]]);
  assert.match(goalLine(phone(s)), /great door/);
});

test('one clerk alone gets hints that need no partner', () => {
  const s = calm(serve(1));
  s.stuckMs.star = 60_000;
  for (const id of ['dial', 'window']) assert.equal(phone(act(structuredClone(s), id)).act.hint, HINTS.starAlone[0]);
  s.stuckMs.star = 120_000;
  assert.equal(phone(act(s, 'dial')).act.hint, HINTS.starAlone[1]);

  const well = calm(start(1));
  well.stuckMs.well = 60_000;
  assert.equal(phone(act(structuredClone(well), 'rim')).act.hint, HINTS.wellAlone[0]);
  assert.equal(phone(act(well, 'crank1')).act.hint, HINTS.wellAlone[0]);
});

test('hints wait until a job has gone a while without progress', () => {
  let s = act(calm(serve(1)), 'scales');
  s = idle(s, 59_000);
  assert.equal(game.projectForPhone(s, 'p1').act.hint, undefined);
  s = idle(s, 2_000);
  assert.match(game.projectForPhone(s, 'p1').act.hint, /weigh the same/);
});

test('the captain catches clerks he sees unless they are at a desk', () => {
  const s = start(2);
  s.p2.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: Math.PI / 2, route: [[21.4, 6.6]], visits: 1 };
  s.players[0].item = 'letter0';
  s.floor = s.floor.filter(({ id }) => id !== 'letter0');
  put(s, 6, 6.6);
  let next = send(put(s, 7.4, 5.45, 1), 'p2', { kind: 'act' });
  assert.equal(next.players[1].at, 'desk1');
  for (let i = 0; i < 20; i++) next = game.step(next, [], 50);
  assert.deepEqual(next.players.map(({ caught }) => caught), [1, 0]);
  assert.equal(next.players[0].item, null);
  assert.ok(next.floor.some(({ id }) => id === 'letter0'));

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
  s.p2.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: Math.PI / 2, route: [[21.4, 6.6]], visits: 1 };
  s = idle(s, 1_000);
  assert.equal(s.players[0].caught, 1);
  assert.ok(s.players[0].stunMs <= 4_000);
});

test('the bar can go up while someone is frozen, and they soon run too', () => {
  let s = calm(start(3));
  s.phase = 'heave';
  s.p2.heave.bar = s.p2.heave.need - 1;
  s = act(act(s, 'door'), 'door', 1);
  s.players[2].stunMs = STUN_MS;
  while (s.p2.heave.since < 2_050) s = game.step(s, [], 50);
  for (const id of ['p1', 'p2']) s = send(s, id, { kind: 'heave' });
  while (s.phase === 'heave' && s.p2.heave.last === null) s = game.step(s, [], 50);
  assert.equal(s.phase, 'run');
  assert.ok(s.players[2].stunMs > 0 && s.players[2].stunMs <= 4_000);
});

test('one clerk holds a station, three share a desk and the stick leaves it', () => {
  let s = calm(serve(4));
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

test('being caught costs only the freeze, and a dropped or forgotten item stays within reach', () => {
  let s = start(3);
  s.p2.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: Math.PI / 2, route: [[21.4, 6.6]], visits: 1 };
  for (const n of [0, 1, 2]) put(s, 6 + n * 0.8, 6.6, n);
  s = idle(carry(s, 'key0'), 1_000);
  assert.deepEqual(s.players.map(({ caught }) => caught), [1, 1, 1]);
  assert.equal(s.stage, 'play', 'being caught costs only the freeze');
  assert.ok(s.floor.some(({ id, x }) => id === 'key0' && Math.abs(x - 6) < 0.1), 'it falls at their feet');

  // A phone put down with a letter in hand cannot hold up everyone else.
  s = idle(carry(put(calm(start()), 11, 6), 'letter0'), 31_000);
  assert.equal(s.players[0].item, null);
  assert.ok(s.floor.some(({ id }) => id === 'letter0'));
});

test('a forgotten phone gives up its seat to whoever comes for it, and then what it carries', () => {
  let s = idle(act(calm(serve(3)), 'scales'), 59_000);
  at(s, 'scales', 1);
  assert.deepEqual(phone(s, 'p2').prompt, { label: 'Clerk 1 is here', id: 'scales', busy: true }, 'people stop to think');
  s = idle(s, 1_100);
  assert.deepEqual([s.players[0].at, phone(s, 'p2').prompt], ['scales', { label: 'Take Clerk 1’s place', id: 'scales' }], 'nobody else is turned out');
  s = send(s, 'p2', { kind: 'act' });
  assert.deepEqual(s.players.map(player => player.at), [null, 'scales', null]);
  // A seat to spare turns nobody out, and hiding for a long time is only sensible.
  s = act(idle(act(calm(serve(4)), 'window'), 61_000), 'window', 1);
  assert.deepEqual([s.players[0].at, s.players[1].at], ['window', 'window']);
  s = calm(serve(4));
  for (const n of [0, 1, 2]) s = act(s, 'desk0', n);
  assert.equal(phone(at(idle(s, 61_000), 'desk0', 3), 'p4').prompt.label, 'This desk is full');

  s = idle(act(carry(calm(start(3)), 'letter0'), 'desk0'), 59_000);
  assert.equal(s.players[0].item, 'letter0');
  s = idle(s, 1_100);
  assert.deepEqual([s.players[0].item, s.players[0].at], [null, 'desk0']);
  assert.ok(s.floor.some(({ id }) => id === 'letter0'));
});

test('projections hide answers and stay inside the packet limit with 16 clerks', () => {
  /** Everyone in one place, styled and carrying something, with a second hint and the captain in view. */
  const crowded = (base, item) => {
    for (const player of base.players) Object.assign(player, { style: '12345670', x: 11.23, z: 6.27, dir: -2.35, caught: 1, item });
    base.players[0].item = null;
    if (base.p2) Object.assign(base.p2.captain, { phase: 'walk', ms: 0, x: 13.21, z: 6.61, dir: -1.57, route: [[2, 6.6]], visits: 1 });
    base.floor = base.floor.map(floorItem => ({ ...floorItem, x: 11.23, z: 6.27 }));
    for (const goal of Object.keys(HINTS)) base.stuckMs[goal] = HINT_AT[1];
    return base;
  };
  const check = (state, where) => {
    const view = phone(state);
    const bytes = Buffer.byteLength(JSON.stringify(view));
    assert.ok(bytes < game.phoneSnapshotBytes - 300, `${where}: ${bytes}`);
    for (const text of [view, game.projectForTv(state)].map(JSON.stringify)) assert.doesNotMatch(text, /"(heavy|answer|route|seeds|case|home|homes|facts|skies|counts|weight)"/, where);
    assert.ok(view.hint ?? view.act?.hint ?? ['run', null].includes(state.phase), `${where} has a hint`);
    return bytes;
  };
  const everywhere = (base, phase, places = STATIONS) => {
    for (const stuckMs of HINT_AT) {
      const s = structuredClone(base);
      s.phase = phase;
      for (const goal of Object.keys(HINTS)) s.stuckMs[goal] = stuckMs;
      check(s, phase);
      s.players[0].stunMs = 20_000;
      check(s, phase);
      s.players[0].stunMs = 0;
      for (const station of places) { s.players[0].at = station.id; check(s, `${phase} ${station.id}`); }
    }
  };
  const first = crowded(calm(serve(16)), 'bag0');
  first.p1.scales.log = Array(3).fill({ left: [0, 1, 2, 3], right: [4, 5, 6, 7], tilt: 1 });
  for (const phase of ['jobs', 'pull']) everywhere(first, phase);

  // What the reports mean stays secret until the press prints it.
  const { street, sign, facts } = first.case;
  for (const player of first.players) player.at = null;
  assert.equal(phone(first).order, undefined);
  assert.doesNotMatch(JSON.stringify([phone(first), game.projectForTv(first)]), new RegExp(`"(${[sign, ...facts.map(([, value]) => value)].join('|')})"`));

  const base = crowded(calm(start(16)), 'letter0');
  base.report = { street, sign, counts: first.case.counts, who: [base.players, base.players, base.players], pulled: base.players.map(({ id }) => id) };
  base.ink = roster(16);
  base.journal = ['gifts', 'warned', 'turn', 'orders', 'study', 'awake'];
  base.p2.clues = [...base.p2.archive.letters];
  // The longest threads, a full tray, and a fresh memory of the well.
  Object.assign(base.p2.floor, { lines: base.p2.floor.answer });
  Object.assign(base.p2.mould, { tray: base.p2.mould.answer });
  Object.assign(base.players[0], { lookedAt: base.elapsedMs = 60_000 });
  assert.equal(phone(base).mine, 15);
  for (const phase of ['keys', 'rings', 'latch', 'study', 'heave', 'run']) everywhere(base, phase);
  base.p2.box.on = true;
  everywhere(base, 'study');
  base.p2.box.on = false;
  // Only the rim, and the memory of whoever has just been there, show the shaft. Nobody hears how a puzzle ends.
  const { cells } = base.p2.well;
  base.phase = 'keys';
  for (const { id } of STATIONS) {
    base.players[0].at = id;
    assert.equal(JSON.stringify(phone(base)).includes(cells), ['rim', 'crank0', 'crank1'].includes(id), id);
  }
  Object.assign(base.players[0], { at: 'crank0', lookedAt: 0 });
  assert.ok(!JSON.stringify([phone(base), game.projectForTv(base)]).includes(cells));
  base.p2.floor.lines = ['', '', ''];
  assert.ok(base.p2.floor.answer.every(line => !JSON.stringify([phone(base), game.projectForTv(base)]).includes(line)));
  base.p2.clues = [null, null, null];
  assert.ok(!JSON.stringify(game.projectForTv(base)).includes(base.p2.archive.letters[0]));
  for (const stage of [{ stage: 'print', print: { ms: 13_550, taps: 40 } }, { stage: 'burn', burn: { ms: 1_300, totalMs: 9_050 } }]) check({ ...base, ...stage }, stage.stage);
});

test('departures free their item, and bad input is refused', () => {
  let s = carry(calm(start(2)), 'letter1');
  s = game.step(s, [], 50, { departures: [{ playerId: 'p1', reason: 'expired' }] });
  assert.ok(s.floor.some(({ id }) => id === 'letter1'));
  assert.equal(game.step(s, [], 50, { departures: [{ playerId: 'p2', reason: 'expired' }] }).over, true, 'the round ends when everyone leaves');
  for (const bad of [null, [], {}, { kind: 'move', x: 2, y: 0 }, { kind: 'move', x: NaN, y: 0 }, { kind: 'act', x: 1 }, { kind: 'take', n: 12 }, { kind: 'swap', a: 1, b: 1 }, { kind: 'put', n: 1 }, { kind: 'stop', n: 1 }, { kind: 'hold' }, { kind: 'hold', on: 1 },
    { kind: 'crank', axis: 2, by: 1 }, { kind: 'crank', axis: 0, by: 2 }, { kind: 'crank', axis: 0 }, { kind: 'lay', n: 8, cell: 0, turn: 0 }, { kind: 'lay', n: 0, cell: 7, turn: 0 },
    { kind: 'lay', n: 0, cell: 0, turn: 4 }, { kind: 'lay', n: 0, cell: 0 }, { kind: 'pour', n: 1 }]) assert.equal(game.normalizeInput(bad), null);
});

const phone = (state, id = 'p1') => game.projectForPhone(state, id);
const leave = (state, ...ids) => game.step(state, [], 50, { departures: ids.map(playerId => ({ playerId, reason: 'expired' })) });
const join = (state, id) => game.addPlayer(state, { id, name: id, look: 15 });
const ids = state => state.floor.map(({ id }) => id).sort();

test('the journal follows the TV, including skipped scenes and late arrivals, without giving away future pages', () => {
  let s = remote(game.createRound(roster(2), 'journal'), true);
  assert.equal(phone(s).journal, undefined, 'only the opening is available');
  for (const key of ['gifts', 'warned', 'turn']) turnPage(s, key);
  s = turn(s);
  assert.equal(phone(s).journal, undefined, 'no reading over the live comic');
  assert.deepEqual(s.journal, ['gifts']);
  s = join(remote(s, true), 'p3');
  const past = phone(s, 'p3').journal;
  assert.deepEqual(past, ['gifts', 'warned', 'turn']);
  past.pop();
  assert.deepEqual(phone(s).journal, ['gifts', 'warned', 'turn']);
  assert.equal(game.projectForTv(s).journal, undefined);
  assert.equal(game.normalizeInput({ kind: 'journal' }), null);
});

test('a saved v5 night without a journal or ink can resume, leave a mark and remember new scenes', () => {
  let s = saved(print(calm(serve(2))));
  delete s.journal;
  delete s.ink;
  s.print.ms = PRINT_AT.red;
  assert.equal(phone(s).ink, undefined);
  assert.equal(game.projectForTv(s).ink, undefined);
  s = send(s, 'p1', { kind: 'stop' });
  assert.equal(phone(s).ink, 1);
  s = saved(remote(idle(s, PRINT_AT.end - s.print.ms), true));
  assert.deepEqual(phone(s).journal, ['gifts', 'warned', 'turn']);
  assert.equal(phone(s).ink, 1);
  assert.equal(phone(s, 'p2').ink, undefined);
});

test('the clock counts up, and only while they play', () => {
  let s = game.createRound(roster(3), 'clock');
  s = idle(s, 3_000);
  assert.deepEqual([phone(s).time, s.elapsedMs], [0, 0], 'the comic takes no time');
  s = calm(serve(3));
  assert.equal(game.projectForTv(idle(s, 3_000)).title, 1);
  s = idle(s, 4_000);
  assert.deepEqual([phone(s).title, phone(s).time, game.projectForTv(s).time, game.projectForTv(s).times], [0, 4, 4, [4, 0, 0]]);
  s = pull(Object.assign(s, { phase: 'pull' }));
  const printed = s.elapsedMs;
  s = readAll(idle(s, PRINT_AT.end));
  assert.deepEqual([s.part, s.elapsedMs > printed + 200], [2, false], 'nor do the press and the pages');
  s = idle(calm(s), 7_000);
  assert.deepEqual([s.partMs[0], s.partMs[1] >= 7_000, s.partMs[0] + s.partMs[1]], [printed, true, s.elapsedMs]);
  // The dash through the great door has its own countdown, and still counts as play.
  const before = s.elapsedMs;
  s = idle(Object.assign(s, { phase: 'run', openedMs: s.elapsedMs }), 5_000);
  assert.deepEqual([s.elapsedMs, phone(s).open, game.projectForTv(s).escape], [before + 5_000, 1, 25]);
  // The order burns, and the clock has stopped for good.
  s.stage = 'burn';
  s.burn = { ms: 0, held: 0 };
  const { time, times } = game.projectForTv(s);
  s = idle(s, 1_000);
  assert.deepEqual([game.projectForTv(s).time, game.projectForTv(s).times], [time, times]);
  assert.ok(game.durationMs >= 3 * 60 * 60_000 && game.resumeVersion === 5);
});

test('the night grows later and the guards quicker, and then it levels off', () => {
  const state = calm(start(3));
  const late = ms => game.projectForTv({ ...state, elapsedMs: ms }).late;
  assert.deepEqual([0, LATE_MS / 2, LATE_MS, LATE_MS * 4].map(late), [0, 0.5, 1, 1]);
  /** How long the captain stays away after a visit. */
  const rest = elapsedMs => {
    let s = start(3);
    s.elapsedMs = elapsedMs;
    s.p2.captain = { phase: 'walk', ms: 0, x: 3, z: 6.6, dir: 0, route: [[3, 6.6]], visits: 1 };
    for (let i = 0; i < 40 && s.p2.captain.phase !== 'away'; i++) s = idle(s, 50);
    assert.equal(s.p2.captain.phase, 'away');
    return s.p2.captain.ms;
  };
  const [early, last, past] = [rest(0), rest(LATE_MS), rest(LATE_MS * 4)];
  assert.ok(last < early && last > early * 0.7, `${early} ${last}`);
  assert.equal(past, last);
});

/** A night stopped in each phase of part two, with something finished and something in hand. */
const STOPPED = {
  keys(s) {
    s = send(act(carry(s, 'letter0'), 'lamp'), 'p1', { kind: 'read' });
    // One thread tied and one left loose, the hook past its first ledge, and one shard delivered.
    const [first, second] = s.p2.floor.answer;
    s = walkThread(walkThread(s, first), second.slice(0, 3));
    s = send(s, 'p1', { kind: 'act' });
    const { route, ledges } = s.p2.well;
    s = wind(act(s, 'crank0'), route.slice(0, route.indexOf(ledges[0]) + 3));
    s = send(act(carry(s, s.floor.find(({ id }) => id.startsWith('shard')).id), 'kiln'), 'p1', { kind: 'lay', n: s.p2.mould.answer[0][0], cell: 2, turn: 1 });
    // One key found and never fitted, one letter in hand.
    return carry(carry(s, 'key0', 1), 'letter1');
  },
  rings(s) {
    s.p2.keys.got = s.p2.keys.need - 1;
    s = turn(act(carry(s, 'key0'), 'press'));
    s.p2.rings = [0, 0, 4, 7];
    s = act(carry(s, s.p2.stones[0].id), 'scales');
    return act(s, 'press');
  },
  latch(s) {
    s.phase = 'latch';
    s.floor = [];
    s.players[0].item = 'study0';
    return s;
  },
  study(s) {
    s = turn(act(STOPPED.latch(s), 'study'));
    s = act(carry(s, 'great0'), 'door');
    s = send(act(carry(s, 'box'), 'lamp'), 'p1', { kind: 'read' });
    return carry(act(s, 'scales'), 'great1', 1);
  },
  heave(s) {
    s.phase = 'heave';
    s.floor = [];
    s.p2.heave.bar = 7;
    return act(s, 'door');
  },
};
test('the door drops when nobody gets out, and one clerk outside is enough', () => {
  const run = count => {
    const s = calm(start(count));
    s.p2.heave.bar = s.p2.heave.need;
    return Object.assign(s, { phase: 'run', openedMs: s.elapsedMs });
  };
  for (const [count, bar] of [[1, 6], [3, 9]]) {
    const s = idle(run(count), 30_000);
    assert.deepEqual([s.stage, s.phase, s.openedMs, s.p2.heave.bar], ['play', 'heave', null, bar]);
    assert.deepEqual([s.p2.captain.phase, s.p2.captain.ms], ['away', 45_000]);
    assert.equal(phone(s).act, null);
    assert.equal(game.projectForTv(s).heave.bar, 9, 'both screens draw twelve notches');
  }
  let s = run(3);
  Object.assign(put(s, DOOR.x, 0.95).players[0], { stick: { x: 0.7, y: -0.7 }, stickAt: s.elapsedMs });
  s = idle(s, 200);
  assert.equal(s.players[0].out, true);
  for (const night of [s, leave(s, 'p1')]) {
    const { stage, page, part, won } = idle(night, 30_000);
    assert.deepEqual([stage, page, part, won], ['story', 'reread', 3, false], 'even when that clerk then leaves the game');
  }
});

test('one or two clerks lift the bar in eight heaves', () => {
  assert.equal(start(2).p2.heave.need, 8);
  assert.equal(start(3).p2.heave.need, 12);
});

test('nobody carries anything, or stays frozen, into the next part', () => {
  let s = start(5);
  carry(s, 'key0');
  Object.assign(s.players[1], { stunMs: 25_000, caught: 1 });
  Object.assign(s.players[2], { at: 'desk0', sketch: { beast: 'lion', mark: 'palm' }, out: true });
  Object.assign(s.players[3], { stick: { x: 1, y: 0 }, stickAt: s.elapsedMs });
  startPart(s, 3);
  assert.deepEqual([s.part, s.size, s.p2, s.partMs[2]], [3, 5, null, 0]);
  assert.ok(s.floor.every(({ id }) => id.startsWith('lamb')), 'nothing from the palace');
  for (const [i, player] of s.players.entries()) {
    assert.deepEqual([player.item, player.stunMs, player.at, player.sketch, player.out, player.freeMs], [null, 0, null, null, false, 20_000]);
    assert.deepEqual({ x: player.x, z: player.z, dir: player.dir }, TOWN.spawn(i));
  }
  assert.equal(s.players[1].caught, 1);

  // A thumb still on the stick must lift before it walks. A new push walks at once.
  const { x } = s.players[3];
  s = send(s, 'p4', { kind: 'move', x: -1, y: 0 });
  assert.equal(s.players[3].x, x);
  s = send(send(s, 'p4', { kind: 'move', x: 0, y: 0 }), 'p4', { kind: 'move', x: -1, y: 0 });
  assert.ok(s.players[3].x < x);
  assert.ok(send(s, 'p1', { kind: 'move', x: -1, y: 0 }).players[0].x < TOWN.spawn(0).x);

  s = join(s, 'p6');
  assert.deepEqual([s.players[5].x, s.players[5].z, s.players[5].freeMs], [TOWN.spawn(5).x, TOWN.spawn(5).z, 5_000]);
  s = leave(s, 'p1');
  assert.deepEqual([s.players.length, phone(s, 'p6').part, game.projectForTv(s).players.length], [5, 3, 5]);

  // Clerks turn against Herod where they stand.
  startPart(s, 1);
  Object.assign(s.players[0], { x: 20, z: 6 });
  startPart(s, 2);
  assert.deepEqual([s.players[0].x, s.players[0].z, s.phase], [20, 6, 'keys']);
});

test('a thumb lifted during a page counts as lifted', () => {
  let s = calm(start(1));
  s = send(s, 'p1', { kind: 'move', x: 1, y: 0 });
  startPart(s, 2);
  turnPage(s, 'orders');
  assert.equal(s.players[0].release, true);
  s = turn(send(s, 'p1', { kind: 'move', x: 0, y: 0 }));
  const { x } = s.players[0];
  assert.ok(send(s, 'p1', { kind: 'move', x: 1, y: 0 }).players[0].x > x);
});

test('nobody walks on while a page is up', () => {
  let s = act(calm(start(2)), 'study');
  Object.assign(at(carry(s, 'study0'), 'study'), { phase: 'latch' });
  put(s, 5, 6.6, 1);
  const page = [{ playerId: 'p2', input: { kind: 'move', x: 1, y: 0 } }, { playerId: 'p1', input: { kind: 'act' } }];
  s = game.step(s, page, 50);
  assert.deepEqual([s.stage, s.page, s.players[1].x], ['story', 'study', 5]);
  assert.deepEqual(game.projectForTv(s).players.map(({ w }) => w), [0, 0]);
});

test('story pages wait their turn, and joiners and leavers may come and go while one is up', () => {
  let s = calm(start(2));
  turnPage(s, 'orders');
  turnPage(s, 'study');
  s = leave(join(s, 'p3'), 'p2');
  assert.deepEqual([s.stage, s.page, s.players.map(({ id }) => id)], ['story', 'orders', ['p1', 'p3']]);
  s = turn(s);
  assert.equal(s.page, 'study');
  assert.equal(turn(s).stage, 'play');
  assert.equal(join({ ...s, stage: 'end' }, 'p4'), null);
});

test('joiners never raise a quota, and leavers lower what is left', () => {
  let s = calm(start(2));
  for (const id of ['p3', 'p4']) s = join(s, id);
  assert.deepEqual([s.size, s.p2.great.need, s.p2.heave.need], [2, 3, 8]);

  s = leave(calm(start(4)), 'p4');
  assert.deepEqual([s.size, s.p2.great.need], [4, 5], 'three clerks are still a crowd');
  assert.equal(leave(s, 'p3').p2.great.need, 3);

  s = calm(start(3));
  s = turn(act(STOPPED.latch(s), 'study'));
  s.p2.great.got = 3;
  s = put(carry(s, 'great3', 1), 18, -2, 1);
  s = leave(s, 'p3');
  assert.deepEqual([s.phase, s.page, s.players[1].item, s.floor.length], ['heave', 'awake', null, 0]);
  assert.ok(s.players[1].z > 0, 'nobody is left in the study');

  s = calm(start(3));
  Object.assign(s, { phase: 'heave' }).p2.heave.bar = 10;
  s = leave(s, 'p3');
  assert.deepEqual([s.p2.heave.need, s.p2.heave.bar, s.phase], [8, 7, 'heave'], 'one good heave is left');
});

test('each open goal keeps its own hint timer, at half speed while nobody works on it', () => {
  let s = act(calm(serve(3)), 'scales');
  s = idle(s, 60_000);
  assert.deepEqual([phone(s).act.hint, phone(s).hint], [HINTS.tribute[0], undefined], 'a panel shows its own hint');
  assert.equal(phone(s, 'p2').hint, HINTS.jobs[0], 'someone is at work, so the phase runs at full speed');
  assert.equal(phone(act(s, 'dial', 1), 'p2').act.hint, undefined, 'the star has waited at half speed');
  s = idle(s, 60_000);
  assert.equal(phone(s).act.hint, HINTS.tribute[1]);
  assert.equal(phone(act(s, 'dial', 1), 'p2').act.hint, HINTS.star[0]);
  assert.equal(phone(act(s, 'window', 1), 'p2').act.hint, HINTS.window[0], 'the window has its own words');

  // Progress starts the timer again. A hint on foot is about what you carry.
  assert.equal(phone(carry(s, 'bag0', 1), 'p2').hint, HINTS.tribute[1]);
  for (const [n, pan] of [[1, 1], [2, 2]]) s.p1.scales.put[n] = pan;
  s.floor = [];
  s = carry(send(s, 'p1', { kind: 'weigh' }), 'bag0', 1);
  assert.equal(phone(s, 'p2').hint, undefined);
  assert.equal(phone(s, 'p3').hint, HINTS.jobs[1]);
  assert.equal(phone(act(s, 'desk0', 2), 'p3').hint, HINTS.jobs[1], 'a desk has no panel');
});

/** Long past every hint. */
const stuck = state => { for (const goal of Object.keys(HINTS)) state.stuckMs[goal] = HINT_AT.at(-1); return state; };
const WAY = { left: [0, -1], right: [0, 1], up: [1, -1], down: [1, 1] };
const told = (state, id = 'p1') => { const view = phone(stuck(state), id); return view.act?.hint ?? view.hint; };

test('the last hint for every puzzle is enough to solve it', () => {
  for (const seed of Array.from({ length: 12 }, (_, n) => `told ${n}`)) {
    let s = calm(serve(1, seed));
    // The star, twice.
    for (let done = 0; done < 2; done++) {
      const [, beast, mark] = told(act(s, 'dial')).match(/the (\w+) is over the ([\w ]+)\./);
      s = act(s, 'dial');
      s = send(s, 'p1', { kind: 'turn', n: (s.p1.star.rim.indexOf(mark) - s.p1.star.ring.indexOf(beast) + s.p1.star.rim.length) % s.p1.star.rim.length });
      s = idle(send(s, 'p1', { kind: 'hold', on: true }), 2_000);
      assert.equal(s.p1.star.done, done + 1, seed);
    }
    s = handIn(s);
    s = act(s, 'abacus');
    const counts = Object.fromEntries([...told(s).matchAll(/(\d+) for the (spear|torch|horse)/g)].map(([, n, mark]) => [mark, Number(n)]));
    s.p1.march.marks.forEach((mark, rod) => { s = send(s, 'p1', { kind: 'bead', rod, n: counts[mark] }); });
    s = handIn(send(s, 'p1', { kind: 'pull' }));
    s = act(s, 'scales');
    s = send(s, 'p1', { kind: 'take', n: Number(told(s).match(/tap bag (\d+)/)[1]) - 1 });
    assert.equal(s.players[0].item, 'scroll2', seed);
    s = act(s, 'press');
    assert.equal(s.phase, 'pull');

    // The iron keys.
    s = calm(start(1, seed));
    s = act(s, 'archive');
    const [, r, seal, e] = told(s).match(/a (\w+) ribbon, a (\w+) seal and (\w+) ends/);
    const alike = s.p2.archive.scrolls.filter(scroll => FULL_HINT.scroll({ p2: { archive: { scrolls: [scroll], answer: 0 } } }).includes(`a ${r} ribbon, a ${seal} seal and ${e} ends`));
    assert.deepEqual(alike, [s.p2.archive.scrolls[s.p2.archive.answer]], 'only one scroll looks like that');
    s = calm(start(3, seed));
    // A thread laid badly has to come up first.
    s = walkThread(s, s.p2.floor.answer[1].slice(0, 3));
    s = send(s, 'p1', { kind: 'act' });
    for (let i = 0; i < 9 && !s.p2.jobs.mosaic; i++) {
      put(s, 1, 6.6);
      const text = FULL_HINT.mosaic(s);
      const colour = ['red', 'blue', 'gold'].indexOf(text.match(/the (red|blue|gold) thread/i)[1]);
      if (text.includes('in the way')) {
        const spot = cellSpot(s.p2.floor.pegs[colour * 2].charCodeAt(0) - 97);
        s = send(send(put(s, spot.x, spot.z), 'p1', { kind: 'act' }), 'p1', { kind: 'act' });
        continue;
      }
      const ends = [...s.p2.floor.pegs].slice(colour * 2, colour * 2 + 2).map(letter => letter.charCodeAt(0) - 97);
      const which = text.match(/its (upper|lower|left|right) peg/)[1];
      const measure = cell => (['upper', 'lower'].includes(which) ? Math.floor(cell / 5) : cell % 5);
      ends.sort((a, b) => measure(a) - measure(b));
      let cell = ends[['upper', 'left'].includes(which) ? 0 : 1];
      let tiles = String.fromCharCode(97 + cell);
      for (const [, way, times = 1] of text.split('Walk ')[1].matchAll(/(left|right|up|down)(?: (\d+))?/g)) for (let k = 0; k < Number(times); k++) {
        const [down, by] = WAY[way];
        cell += by * (down ? 5 : 1);
        tiles += String.fromCharCode(97 + cell);
      }
      s = walkThread(s, tiles);
    }
    assert.ok(s.p2.jobs.mosaic, `${seed}: ${FULL_HINT.mosaic(s)}`);
    s = calm(start(1, seed));
    s = act(s, 'crank0');
    for (let i = 0; i < 12 && !s.p2.jobs.well; i++) for (const [, way, times = 1] of told(s).matchAll(/(left|right|up|down)(?: (\d+))?/g)) for (let k = 0; k < Number(times); k++) {
      s = idle(send(s, 'p1', { kind: 'crank', axis: WAY[way][0], by: WAY[way][1] }), 150);
    }
    assert.ok(s.p2.jobs.well, seed);
    s = calm(start(1, seed));
    s = act(s, 'kiln');
    for (let i = 0; i < 6; i++) {
      const [n, cell] = nextPiece(s);
      stuck(s);
      assert.equal(phone(s).act.tell, n, 'the piece itself is lit');
      assert.ok(told(s).includes(['top left', 'top middle', 'top right', 'bottom left', 'bottom middle', 'bottom right'][cell]));
      // Any turn may be tried, and only one is right.
      const right = [0, 1, 2, 3].filter(t => { const next = nextPiece(send(saved(s), 'p1', { kind: 'lay', n, cell, turn: t })); return !next || next[0] !== n; });
      assert.equal(right.length, 1, seed);
      s = send(s, 'p1', { kind: 'lay', n, cell, turn: right[0] });
    }
    assert.equal(nextPiece(s), null);
    s = send(s, 'p1', { kind: 'pour' });
    assert.ok(s.p2.jobs.mould);

    // The box, and the knock at the door.
    s = calm(start(1, seed));
    s.phase = 'study';
    s = act(send(act(carry(s, 'box'), 'lamp'), 'p1', { kind: 'read' }), 'scales');
    for (const name of STONES) if (told(s).includes(`the ${name}`)) s = send(s, 'p1', { kind: 'put', n: STONES.indexOf(name), pan: 2 });
    assert.ok(s.p2.box.open, seed);
  }
});

test('trying the same thing again and again never holds back the last hint', () => {
  // The same fair weighing, once every half minute.
  let s = act(calm(serve(1)), 'scales');
  for (const [n, pan] of [[0, 1], [1, 2]]) s = send(s, 'p1', { kind: 'put', n, pan });
  for (let t = 0; t < HINT_AT.at(-1); t += 30_000) s = calm(idle(send(s, 'p1', { kind: 'weigh' }), 30_000));
  assert.match(phone(s).act.hint, /is the heavy one/);

  // The bar goes up one and slips back one.
  s = calm(start(1));
  s.phase = 'heave';
  s = act(s, 'door');
  for (let beat = 0; s.elapsedMs < HINT_AT.at(-1) + 10_000; beat++) {
    while (s.p2.heave.since < 2_050) s = game.step(s, [], 50);
    if (beat % 2) s = send(s, 'p1', { kind: 'heave' });
    s = idle(s, 600);
  }
  assert.equal(s.phase, 'heave');
  assert.match(phone(s).act.hint, /^Go to the great door/);
});

test('hints read are counted for each part, and never pushed on anyone', () => {
  let s = act(calm(serve(2)), 'scales');
  s = send(s, 'p1', { kind: 'hint' });
  assert.deepEqual(s.hints, [0, 0, 0], 'there was nothing to read yet');
  s.stuckMs.tribute = HINT_AT[0];
  s = send(send(s, 'p1', { kind: 'hint' }), 'p1', { kind: 'hint' });
  assert.deepEqual(s.hints, [1, 0, 0], 'the same words count once');
  s.stuckMs.tribute = HINT_AT[1];
  s = send(s, 'p1', { kind: 'hint' });
  assert.deepEqual(saved(s).hints, [2, 0, 0]);
  startPart(s, 2);
  s = send(act(stuck(calm(s)), 'dial'), 'p1', { kind: 'hint' });
  assert.deepEqual(s.hints, [2, 1, 0]);
  // Someone frozen can read a hint too.
  s = calm(start(1));
  Object.assign(stuck(s).players[0], { stunMs: STUN_MS });
  assert.ok(phone(s).hint);
  assert.deepEqual(send(s, 'p1', { kind: 'hint' }).hints, [0, 1, 0]);
  assert.equal(game.normalizeInput({ kind: 'hint', n: 1 }), null);
});

test('goals without a station have hints too', () => {
  for (const phase of ['rings', 'latch', 'study', 'heave']) {
    let s = Object.assign(calm(start(3)), { phase, floor: phase === 'study' ? [{ id: 'great0', x: 19.7, z: -5.3 }] : [] });
    s = idle(s, 119_000);
    assert.equal(phone(s).hint, undefined, phase);
    s = idle(s, 1_000);
    assert.equal(phone(s).hint, HINTS[phase][0]);
    s = idle(s, 120_000);
    assert.equal(phone(s).hint, HINTS[phase][1]);
    s = idle(s, 240_000);
    assert.equal(phone(s).hint, FULL_HINT[phase](s, s.players[0]));
  }
});

test('both screens hear which places matter, and finished ones go dark', () => {
  let s = calm(serve(3));
  assert.deepEqual(game.projectForTv(s).places, ['dial', 'window', 'abacus', 'scales', 'gate', 'road', 'press']);
  s = REPORTS.soldiers(s);
  assert.deepEqual(phone(s).places, ['dial', 'window', 'scales', 'press']);
  s = calm(start(3));
  assert.deepEqual(phone(s).places, ['archive', 'lamp', 'rim', 'crank0', 'crank1', 'kiln', 'mosaic', 'press']);
  assert.deepEqual(phone(readScroll(s)).places, ['rim', 'crank0', 'crank1', 'kiln', 'mosaic', 'press']);
  assert.deepEqual(phone(KEYS.well(calm(start(3)))).places, ['archive', 'lamp', 'kiln', 'mosaic', 'press']);
  assert.deepEqual(phone(KEYS.mosaic(calm(start(3)))).places, ['archive', 'lamp', 'rim', 'crank0', 'crank1', 'kiln', 'press']);
  const at = (phase, change) => { const next = Object.assign(calm(start(3)), { phase, floor: [] }); change?.(next); return phone(next).places; };
  assert.deepEqual([at('rings'), at('latch'), at('study'), at('heave'), at('run')], [['press'], ['study'], ['door'], ['door'], ['door']], 'an empty study is dark');
  const left = { id: 'great0', x: 19.7, z: -5.3 };
  assert.deepEqual(at('study', next => { next.floor = [left]; }), ['study', 'door']);
  assert.deepEqual(at('study', next => { next.floor = [left, { id: 'box', x: 12, z: 6 }]; }), ['study', 'door', 'lamp', 'scales'], 'the box is out of the study');
  assert.deepEqual(at('study', next => Object.assign(next.p2.box, { on: true, read: true })), ['door', 'scales']);
});

test('the gold arrow leads to where an item belongs, or to the nearest job with a free seat', () => {
  const base = calm(start(3));
  for (const [item, to] of [['key0', 'press'], ['letter0', 'lamp'], ['study0', 'study'], ['great0', 'door'], ['box', 'lamp'], ['shard0', 'kiln'], ['stone0', 'scales'], ['thread0', null]]) {
    assert.equal(phone(carry(structuredClone(base), item)).aim, to, item);
  }
  const read = carry(structuredClone(base), 'box');
  read.p2.box.read = true;
  assert.equal(phone(read).aim, 'scales');

  let s = calm(serve(3));
  for (const [item, to] of [['bag0', 'scales'], ['scroll1', 'press']]) assert.equal(phone(carry(structuredClone(s), item)).aim, to, item);
  s.floor = [];
  assert.equal(phone(put(s, 3, 3)).aim, 'dial');
  s = act(put(s, 3, 3), 'dial', 1);
  assert.equal(phone(s).aim, 'gate', 'that seat is taken');
  s.floor = [{ id: 'scroll0', x: 4, z: 4 }, { id: 'bag0', x: 3, z: 3 }];
  assert.deepEqual(phone(s).aim, [4, 4], 'a lost report counts as a job, and a bag can wait');
  s.phase = 'pull';
  assert.equal(phone(s).aim, 'pull');

  s = put(structuredClone(base), 3, 3);
  s.floor = [{ id: 'letter1', x: 5, z: 6 }];
  assert.deepEqual(phone(s).aim, [5, 6], 'a loose letter comes before the shelf');
  s.p2.clues = [...s.p2.archive.letters];
  s.floor = [];
  assert.equal(phone(s).aim, 'archive');
  assert.equal(phone(act(s, 'archive', 1), 'p2').aim, null, 'someone at work needs no arrow');
  s.floor = [{ id: 'key0', x: 4, z: 4 }];
  assert.deepEqual(phone(s).aim, [4, 4], 'a loose key counts as a job');
  s.floor = [];
  assert.equal(phone(put(s, 17.4, 12)).aim, 'kiln');
  s.floor = [{ id: 'shard3', x: 19, z: 15 }];
  assert.deepEqual(phone(s).aim, [19, 15], 'the kiln waits for its shards');
  s.floor = [];
  assert.equal(phone(put(s, 12, 13)).aim, 'rim');
  assert.equal(phone(put(s, 13, 6)).aim, 'mosaic');
  s.players[1].item = 'thread0';
  assert.equal(phone(s).aim, 'mosaic', 'two threads are free');
  Object.assign(s.players[2], { item: 'thread1' });
  s.p2.floor.lines[2] = s.p2.floor.answer[2];
  assert.notEqual(phone(s).aim, 'mosaic', 'nobody else is needed there');

  s = Object.assign(put(structuredClone(base), 13, 12), { phase: 'rings', floor: [{ id: 'stone2', x: 7, z: 12 }] });
  assert.equal(phone(s).aim, 'press');
  assert.deepEqual(phone(put(s, 7, 14)).aim, [7, 12]);
  s.phase = 'latch';
  assert.deepEqual(phone(s).aim, [7, 12]);
  s.floor.push({ id: 'study0', x: 15, z: 11 });
  assert.deepEqual(phone(s).aim, [15, 11], 'the study key matters most');

  s = Object.assign(structuredClone(base), { phase: 'study', floor: [{ id: 'great1', x: 19.7, z: -3.7 }, { id: 'box', x: 20.6, z: -2.2 }] });
  assert.equal(phone(s).aim, 'study');
  assert.deepEqual(phone(put(s, 20, -2)).aim, [20.6, -2.2]);
  s.players[0].item = 'great0';
  assert.deepEqual(phone(s).aim, STUDY_DOOR.study, 'the way out of the study comes first');
  Object.assign(s.players[0], { item: null, stunMs: 5_000 });
  assert.equal(phone(s).aim, null);
});

test('a frozen phone always sees the captain, and phones hear only about items nearby', () => {
  const s = start(2);
  s.p2.captain = { phase: 'walk', ms: 0, x: 2, z: 2.9, dir: 0, route: [[2, 6.6]], visits: 1 };
  s.floor = [{ id: 'letter0', x: 3, z: 6 }, { id: 'letter1', x: 21, z: 6 }];
  put(put(s, 22, 6.6), 22, 5, 1);
  assert.equal(phone(s).captain, null);
  s.players[0].stunMs = 10_000;
  assert.deepEqual(phone(s).captain, { x: 2, z: 2.9, d: 0 });
  assert.equal(phone(s, 'p2').captain, null);
  assert.deepEqual(phone(s).items.map(({ id }) => id), ['letter1']);
});

/** Stand someone on this tile. */
const goTo = (s, letter, n = 0) => { const { x, z } = cellSpot(letter.charCodeAt(0) - 97); return put(s, x, z, n); };

test('threads are laid by walking, wind back, and stay where they were let go', () => {
  let s = calm(start(3));
  const { answer, pegs } = s.p2.floor;
  assert.deepEqual(game.projectForTv(s).floor, { p: pegs, l: ['', '', ''], h: [null, null, null] });
  assert.deepEqual(phone(goTo(s, pegs[0])).prompt, { label: 'Take the red thread', id: 'thread0' });
  assert.equal(phone(goTo(s, pegs[3])).prompt.label, 'Take the blue thread');
  assert.notEqual(phone(carry(goTo(structuredClone(s), pegs[0]), 'letter0')).prompt.id, 'thread0', 'full hands cannot take a thread');

  // Two people at once, each with a thread of their own.
  const [red, blue] = answer;
  s = walkThread(s, red.slice(0, -1));
  assert.deepEqual([s.players[0].item, phone(s).you.i, phone(s).floor], ['thread0', 'thread', { p: pegs, l: [red.slice(0, -1), '', ''], h: [0, null, null] }]);
  assert.equal(phone(s).prompt.label, 'Let go of the thread');
  assert.deepEqual(phone(goTo(s, pegs[1], 1), 'p2').prompt, { label: 'Clerk 1 has this thread', id: 'thread0', busy: true });
  assert.equal(send(s, 'p2', { kind: 'act' }).players[1].item, null);
  s = walkThread(s, blue.slice(0, 3), 1);
  assert.deepEqual(phone(s).floor.h, [0, 1, null]);

  // Stepping back winds it up. Someone else's thread and the wrong peg are in the way.
  s = put(s, 0, 0, 2);
  s = goTo(s, red[1]);
  s = send(s, 'p1', { kind: 'move', x: 0.2, y: 0 });
  assert.equal(s.p2.floor.lines[0], red.slice(0, 2));
  s = goTo(s, blue[1]);
  s = send(s, 'p1', { kind: 'move', x: 0.2, y: 0 });
  assert.equal(s.p2.floor.lines[0], red.slice(0, 2));

  // The button lets go, and the thread waits at its loose end.
  s = send(s, 'p1', { kind: 'act' });
  assert.deepEqual([s.players[0].item, s.p2.floor.lines[0], ids(s).some(id => id.startsWith('thread'))], [null, red.slice(0, 2), false]);
  s = send(goTo(send(s, 'p1', { kind: 'move', x: 0, y: 0 }), red[1], 2), 'p3', { kind: 'act' });
  assert.deepEqual([s.players[2].item, s.p2.floor.lines[0]], ['thread0', red.slice(0, 2)], 'someone else goes on');
  s = send(s, 'p3', { kind: 'act' });
  s = send(goTo(s, pegs[1], 2), 'p3', { kind: 'act' });
  assert.equal(s.p2.floor.lines[0], pegs[1], 'from a peg it starts again');

  // Walking off, being caught or a forgotten phone drops it too.
  let off = structuredClone(s);
  Object.assign(off.players[2], { x: 11.5, z: 7.7 });
  for (let i = 0; i < 4; i++) off = send(off, 'p3', { kind: 'move', x: 0, y: 1 });
  assert.equal(off.players[2].item, null);
  off = structuredClone(s);
  off.p2.captain = { phase: 'walk', ms: 0, x: off.players[2].x, z: off.players[2].z + 0.5, dir: Math.PI, route: [[2, 2.9]], visits: 1 };
  off = idle(off, 500);
  assert.deepEqual([off.players[2].item, off.players[2].caught, off.p2.floor.lines[0], ids(off).includes('thread0')], [null, 1, pegs[1], false]);
  assert.equal(idle(s, 30_100).players[2].item, null);
});

test('the eagle opens only when every tile is covered', () => {
  let s = calm(start(1, 'eagle'));
  const { answer, pegs } = s.p2.floor;
  // The pegs joined with tiles left bare.
  s.p2.floor.lines = [answer[0], answer[1], ''];
  const beside = answer[2].at(-2);
  s.p2.floor.lines[2] = `${pegs[4]}${beside}`;
  s = send(goTo(s, beside), 'p1', { kind: 'act' });
  s = send(goTo(s, pegs[5]), 'p1', { kind: 'move', x: 0.2, y: 0 });
  assert.deepEqual([s.p2.jobs.mosaic, s.players[0].item, s.news.kind, s.p2.captain.phase], [false, null, 'wrong', 'away'], 'bare tiles make no noise');
  assert.equal(phone(send(s, 'p1', { kind: 'move', x: 0, y: 0 })).aim, 'mosaic');
  s = walkThread(s, answer[2]);
  assert.deepEqual([s.p2.jobs.mosaic, s.players[0].item, s.players[0].keys], [true, 'key1', 1]);
  const tv = game.projectForTv(s);
  assert.deepEqual([tv.floor, tv.eagle], [null, 1]);
  assert.notEqual(phone(goTo(send(s, 'p1', { kind: 'act' }), pegs[0])).prompt?.id, 'thread0');
});

test('a phone walks a thread exactly as the host does', () => {
  let s = calm(start(1));
  const [line] = s.p2.floor.answer;
  s = send(goTo(s, line[0]), 'p1', { kind: 'act' });
  let me = { ...s.players[0] };
  for (const stick of [{ x: 0.9, y: 0.2 }, { x: 0.1, y: -0.6 }, { x: -1, y: 0.3 }, { x: 0.2, y: 0.8 }]) {
    for (let i = 0; i < 6; i++) {
      s = send(s, 'p1', { kind: 'move', ...stick });
      if (!s.players[0].item) return;
      for (let frame = 0; frame < 4; frame++) me = walk(me, stick, 0.0125, PALACE, phone(s).you.item);
      assert.ok(Math.hypot(me.x - s.players[0].x, me.z - s.players[0].z) < 1e-9);
    }
  }
});

test('the cranks are blind, and three bumps drop the hook to the last ledge', () => {
  let s = calm(start(4));
  s = act(act(act(s, 'crank0'), 'crank1', 1), 'rim', 2);
  const { cells, route, ledges, key, hook } = s.p2.well;
  assert.deepEqual(phone(s, 'p3').act, { kind: 'shaft', cells, hook, key, ledges, bumps: 0, crew: [1, 1] });
  assert.deepEqual(phone(s).act, { kind: 'crank', axes: [1, 0], bumps: 0, jolt: 0, watched: 1, sketch: null });
  assert.deepEqual(phone(s, 'p2').act.axes, [0, 1]);
  // Each crank turns only its own way.
  const turn = (state, id, axis, by) => idle(send(state, id, { kind: 'crank', axis, by }), 150);
  const down = [[0, 1], [0, -1], [1, 1], [1, -1]].find(([axis, by]) => shaftStep(cells, hook, axis, by) === route[1]);
  assert.equal(turn(s, down[0] ? 'p1' : 'p2', ...down).p2.well.hook, hook);
  // A crank alone works both ways, and never faster than the rope.
  s = send(s, 'p2', { kind: 'leave' });
  assert.deepEqual(phone(s).act.axes, [1, 1]);
  s = wind(s, route.slice(0, 2));
  s = send(send(s, 'p1', { kind: 'crank', axis: down[0], by: -down[1] }), 'p1', { kind: 'crank', axis: down[0], by: down[1] });
  assert.equal(s.p2.well.hook, hook, 'the second turn came too soon');
  s = wind(idle(s, 150), route.slice(0, route.indexOf(ledges[0]) + 2));
  assert.equal(game.projectForTv(s).well.depth, Math.floor(s.p2.well.hook / 7));
  assert.ok(!('act' in game.projectForTv(s)) && !JSON.stringify(game.projectForTv(s)).includes(cells));

  const wall = state => [[0, 1], [0, -1], [1, 1], [1, -1]].find(([axis, by]) => shaftStep(cells, state.p2.well.hook, axis, by) === null);
  const stuck = s.p2.well.hook;
  for (const bumps of [1, 2]) {
    s = turn(s, 'p1', ...wall(s));
    assert.deepEqual([phone(s).act.bumps, phone(s, 'p3').act.bumps, s.p2.well.hook, s.p2.captain.phase], [bumps, bumps, stuck, 'away']);
  }
  s = turn(s, 'p1', ...wall(s));
  assert.deepEqual([s.p2.well.hook, phone(s).act.bumps, phone(s).act.jolt, s.p2.captain.phase], [ledges[0], 0, 3, 'boots']);
  s = wind(calm(s), route);
  assert.deepEqual([s.players[0].item, s.players[0].at, s.players[2].at, s.p2.jobs.well, game.projectForTv(s).well.depth], ['key1', null, null, true, 0]);
});

test('whoever has looked down the well remembers it for a while, so one clerk can manage', () => {
  let s = act(calm(start(1)), 'crank0');
  assert.deepEqual([phone(s).act.sketch, phone(s).you.b], [null, 'crank'], 'nobody else to call');
  s = act(send(s, 'p1', { kind: 'leave' }), 'rim');
  s = send(idle(s, 200), 'p1', { kind: 'leave' });
  s = act(s, 'crank1');
  const { cells, route, ledges, key } = s.p2.well;
  s = wind(s, route.slice(0, 4));
  assert.deepEqual(phone(s).act.sketch, { cells, hook: route[3], key, ledges }, 'the hook is live');
  s = idle(s, 24_000);
  assert.ok(phone(s).act.sketch);
  assert.equal(phone(idle(s, 1_000)).act.sketch, null);

  s = act(calm(start(2)), 'crank0');
  assert.equal(phone(s).you.b, 'help', 'a raised hand asks for eyes');
  assert.equal(phone(act(s, 'rim', 1)).you.b, 'crank');
});

test('the mould needs all its true shards, and a wrong pour cracks it', () => {
  for (const [count, out] of [[1, 0], [2, 0], [3, 6], [16, 6]]) {
    const s = start(count);
    assert.deepEqual([ids(s).filter(id => id.startsWith('shard')).length, phone(s).kiln], [out, 8 - out]);
  }
  let s = act(calm(start(3)), 'kiln');
  const { answer, shards } = s.p2.mould;
  const missing = answer.find(([n]) => phone(s).act.gone.includes(n))[0];
  assert.deepEqual([phone(s).act.shards, phone(s).act.tray, phone(s).act.jam], [shards, Array(6).fill(null), 0]);
  const lay = (n, cell, turned = 0, id = 'p1') => { s = send(s, id, { kind: 'lay', n, cell, turn: turned }); };
  lay(missing, 0);
  assert.equal(s.p2.mould.tray[0], null, 'nobody can lay what is not there');
  // Someone else brings it while the kiln is busy.
  assert.equal(phone(at(carry(s, `shard${missing}`, 1), 'kiln', 1), 'p2').prompt.label, 'Add this shard');
  s = act(s, 'kiln', 1);
  assert.deepEqual([s.players[1].item, s.players[1].at, phone(s).kiln], [null, null, 3]);
  lay(missing, 0, 1);
  lay(missing, 4, 2);
  assert.deepEqual([s.p2.mould.tray[0], s.p2.mould.tray[4]], [null, [missing, 2]], 'it moves');
  const other = [0, 1, 2, 3, 4, 5, 6, 7].find(n => n !== missing && !phone(s).act.gone.includes(n));
  lay(other, 4);
  assert.deepEqual(s.p2.mould.tray.filter(Boolean), [[other, 0]], 'the other goes back to the bench');
  lay(other, 6);
  assert.ok(s.p2.mould.tray.every(shard => shard === null));

  s = act(calm(start(2)), 'kiln');
  s = send(s, 'p1', { kind: 'pour' });
  assert.equal(s.p2.captain.phase, 'away', 'the ladle waits for six shards');
  const wrong = s.p2.mould.answer.map(([n, turned], cell) => [n, cell ? turned : (turned + 1) % 4]);
  wrong.forEach(([n, turned], cell) => lay(n, cell, turned));
  assert.equal(mouldHolds(s.p2.mould.shards, s.p2.mould.tray), false);
  s = send(s, 'p1', { kind: 'pour' });
  assert.deepEqual([phone(s).act.jam, s.p2.captain.phase, s.p2.jobs.mould], [30, 'boots', false]);
  const [[first, firstTurn]] = s.p2.mould.answer;
  lay(first, 0, firstTurn);
  assert.notDeepEqual(s.p2.mould.tray[0], [first, firstTurn], 'too hot to touch');
  s = idle(calm(s), 30_000);
  // The same mould turned half round is as good.
  s.p2.mould.answer.toReversed().forEach(([n, turned], cell) => lay(n, cell, (turned + 2) % 4));
  s = send(s, 'p1', { kind: 'pour' });
  assert.deepEqual([s.p2.jobs.mould, s.players[0].item, phone(s).kiln], [true, 'key1', null]);
});

test('the stones lie about once the press is free, and the scales wait for them', () => {
  const free = count => {
    const s = calm(start(count));
    s.p2.keys.got = s.p2.keys.need - 1;
    return turn(act(carry(s, 'key0'), 'press'));
  };
  const stones = s => ids(s).filter(id => id.startsWith('stone'));
  for (const [count, out] of [[1, 0], [2, 0], [3, 3], [5, 3], [6, 6], [16, 6]]) {
    const s = free(count);
    assert.deepEqual([stones(s).length, ids(s).length, phone(s).places], [out, out, out ? ['press', 'scales'] : ['press']], `${count} clerks`);
    assert.equal(phone(at(s, 'scales')).prompt?.label, out ? 'The scales wait' : undefined);
    for (const { x, z } of s.floor) assert.ok([...HALL_SPOTS, ...STORE_SPOTS].some(([a, b]) => a === x && b === z));
  }
  let s = free(3);
  assert.match(goalLine(phone(s)), /Bring the stones/);
  const [a, b, c] = stones(s);
  assert.equal(phone(at(carry(s, a), 'scales')).prompt.label, 'Add this stone');
  s = act(s, 'scales');
  assert.deepEqual([s.players[0].item, s.players[0].at, stones(s)], [null, null, [b, c]]);
  s.phase = 'latch';
  assert.deepEqual(phone(s).places, ['study', 'scales']);

  // Weighing can start with stones still missing.
  s = Object.assign(s, { phase: 'study' });
  s = act(carry(s, 'box'), 'scales');
  assert.deepEqual(phone(s).act.gone.sort(), [b, c].map(id => Number(id.slice(5))));
  const n = Number(b.slice(5));
  s = send(s, 'p1', { kind: 'put', n, pan: 2 });
  assert.equal(s.p2.box.put[n], 0, 'nobody can weigh what is not there');
  s = act(carry(s, b, 1), 'scales', 1);
  assert.deepEqual([s.players[1].item, s.players[1].at], [null, null], 'handed over while the scales are busy');
  s.p2.box.weight = 1e6;
  s = send(s, 'p1', { kind: 'put', n, pan: 2 });
  assert.equal(s.p2.box.put[n], 1);

  // Two clerks have none to fetch. What someone still holds is theirs to bring.
  assert.deepEqual(stones(leave(s, 'p3')), []);
  s = leave(carry(free(3), a, 1), 'p3');
  assert.deepEqual([stones(s), s.players[1].item, phone(s).places], [[], a, ['press', 'scales']]);
  // Opening the box ends their use.
  s = calm(free(3));
  Object.assign(s, { phase: 'study' });
  const need = STONES.filter((_, i) => s.p2.box.weight >> s.p2.box.order.indexOf(i) & 1);
  for (const id of stones(s)) if (need.includes(STONES[Number(id.slice(5))])) s = act(carry(s, id), 'scales');
  s = act(carry(s, 'box'), 'scales');
  for (const name of need) s = send(s, 'p1', { kind: 'put', n: STONES.indexOf(name), pan: 2 });
  assert.deepEqual([s.p2.box.open, stones(s)], [true, []]);
});

test('two clerks have no shards to fetch, and neither do three when one leaves', () => {
  let s = leave(calm(start(3)), 'p3');
  assert.deepEqual([ids(s).filter(id => id.startsWith('shard')), phone(s).kiln, s.p2.keys.need], [[], 8, 3]);
  s = join(calm(start(2)), 'p3');
  assert.deepEqual([phone(s).kiln, s.p2.keys.need], [8, 3], 'someone new brings no more work');
});

test('part one asks for less from one or two clerks', () => {
  for (const [count, bags, most] of [[1, 0, 6], [2, 0, 6], [3, 6, 9], [8, 6, 9], [9, 9, 9], [16, 9, 9]]) {
    const s = serve(count);
    assert.equal(s.floor.filter(({ id }) => id.startsWith('bag')).length, bags, `${count} clerks`);
    assert.ok(Object.values(s.case.counts).every(n => n <= most));
  }
  const s = leave(serve(3), 'p3');
  assert.deepEqual([s.size, s.floor.length], [3, 0], 'two clerks have no bags to fetch');
  assert.equal(join(serve(2), 'p3').floor.length, 0, 'someone new brings no more work');
});

test('the work is shared out among whoever is there when the comic ends', () => {
  const begin = s => { for (let card = 0; card < INTRO_CARDS; card++) s = remote(idle(s, 1_000)); return s; };
  const night = count => game.createRound(roster(count), 'intro');
  for (const [s, bags] of [[leave(night(3), 'p3'), 0], [leave(night(9), ...roster(9).slice(2).map(({ id }) => id)), 0], [join(night(2), 'p3'), 6]]) {
    const { stage, size, players, floor, elapsedMs } = begin(s);
    assert.deepEqual([stage, size, floor.length, elapsedMs], ['play', players.length, bags, 0]);
  }
});

test('the reports say where the family is, and the press asks for all three', () => {
  let s = calm(serve(3, 'case'));
  const { street, counts } = s.case;
  const last = s.p1.star.skies[1];
  assert.equal(skyOf(s.p1.star, last)[0].mark, ['palm', 'well', 'tower'][street], 'the gold beast stops over the street');
  assert.deepEqual(s.p1.march.counts, s.p1.march.marks.map(mark => counts[mark]));
  assert.deepEqual(phone(at(s, 'press')).prompt, { label: 'Three lines are missing', id: 'press', busy: true });
  assert.equal(act(s, 'press').players[0].at, null);
  for (const id of ['archive', 'lamp', 'study', 'door', 'pull']) assert.equal(phone(at(structuredClone(s), id)).prompt?.id === id, false, `${id} is shut`);

  s = REPORTS.tribute(at(s, 'press'), true);
  assert.deepEqual([s.players[0].item, phone(s).reports, phone(s).you.i], ['scroll2', [0, 0, 1], 'scroll']);
  assert.match(s.news.text, /house token/);
  assert.ok(!s.floor.some(({ id }) => id.startsWith('bag')), 'the other bags are no use');
  assert.equal(phone(at(s, 'press')).prompt.label, 'Hand in the report');
  s = act(s, 'press');
  assert.deepEqual([s.players[0].item, phone(s).reports, phone(s).prompt.label], [null, [0, 0, 2], 'Two lines are missing']);

  // A report can be lost and found.
  s = leave(at(REPORTS.soldiers(calm(s)), 'desk0'), 'p1');
  assert.ok(s.floor.some(({ id }) => id === 'scroll1'));
  assert.equal(s.phase, 'jobs');
});

test('half the clerks must stay on the press for two seconds, and never more than four', () => {
  const crew = (count, hands) => {
    let s = Object.assign(calm(serve(count)), { phase: 'pull', floor: [] });
    for (let n = 0; n < hands; n++) s = act(s, 'pull', n);
    return s;
  };
  for (const [count, need] of [[1, 1], [2, 1], [3, 2], [8, 4], [16, 4]]) {
    assert.equal(phone(crew(count, 0)).pull.need, need);
    if (need > 1) assert.equal(idle(crew(count, need - 1), 5_000).stage, 'play');
    assert.equal(idle(crew(count, need), 2_000).stage, 'print', `${count} clerks`);
  }
  let s = idle(crew(4, 2), 1_450);
  assert.deepEqual(game.projectForTv(s).pull, { crew: 2, need: 2, done: 0.75 });
  s = send(s, 'p1', { kind: 'move', x: 1, y: 0 });
  assert.equal(phone(s).pull.done, 0, 'letting go starts it again');
  assert.equal(phone(s, 'p2').act.kind, 'pull');
});

test('working for Herod stays safe even after a spill and a long wait', () => {
  let s = act(serve(1), 'scales');
  s = send(s, 'p1', { kind: 'take', n: (s.p1.scales.heavy + 1) % 9 });
  assert.equal(phone(s).act.jam, 30);
  assert.equal(phone(s).boots, 0);
  s = send(s, 'p1', { kind: 'leave' });
  for (const count of [1, 3, 16]) {
    const later = idle(count === 1 ? s : serve(count), 150_000);
    assert.equal(game.projectForTv(later).captain, null);
    assert.ok(later.players.every(player => !player.caught));
    assert.equal(phone(later).boots, 0);
  }
});

test('the order names everyone who helped, even after they leave', () => {
  let s = calm(serve(6));
  s = idle(act(s, 'gate', 5), 2_900);
  assert.equal(s.work.soldiers.length, 0, 'a glance is not enough');
  s = leave(idle(s, 100), 'p6');
  // Another looks out for a while, and a third only fetches a bag.
  s = act(carry(act(s, 'road', 2), s.floor[0].id, 3), 'scales', 3);
  s = send(s, 'p4', { kind: 'leave' });
  s = print(s);
  assert.deepEqual(s.report.who.map(names => names.map(({ id }) => id)), [['p2', 'p1'], ['p6', 'p3', 'p1'], ['p4', 'p1']]);
  assert.deepEqual(['p1', 'p2', 'p3', 'p4', 'p5'].map(id => phone(s, id).mine), [15, 9, 10, 12, 8]);
  assert.deepEqual(game.projectForTv(s).who[0], [{ name: 'Clerk 2', look: 1 }, { name: 'Clerk 1', look: 0 }]);
  const { order } = phone(s);
  const { street, sign, counts } = s.case;
  assert.deepEqual(order, [street, sign, counts.spear, counts.torch, counts.horse]);
  // Someone who joins now is given the line nobody wrote.
  s = join(s, 'p9');
  assert.equal(phone(s, 'p9').mine, 0);
  assert.deepEqual(orderLines([0, 'fish', 7, 5, 8]).map(({ text }) => text), ['The star stands over Palm Street.', 'Send 7 spears, 5 torches, 8 horses.', 'Strangers left gold at the sign of the fish.', 'Find him before dawn.']);
});

test('each hand that fought the press leaves its own ink, even after a departure', () => {
  let s = serve(16);
  finishPart(s);
  delete s.ink; // A v5 save from before handprints.
  assert.equal(game.normalizeInput({ kind: 'stop', look: 9 }), null);
  s = send(s, 'p1', { kind: 'stop' });
  assert.equal(phone(s).ink, undefined);
  s.print.ms = PRINT_AT.red;
  s = send(s, 'stranger', { kind: 'stop' });
  assert.equal(s.print.taps, 0);
  s = send(s, 'p2', { kind: 'stop' });
  assert.equal(phone(s).ink, undefined);
  assert.equal(phone(s, 'p2').ink, 1);
  s = game.step(s, roster(16).map(({ id }) => ({ playerId: id, input: { kind: 'stop' } })));
  assert.equal(s.print.taps, 17);
  const prints = game.projectForTv(s).ink;
  assert.equal(prints.length, 16);
  assert.deepEqual(prints[0], { name: 'Clerk 2', look: 1 });
  s = join(leave(s, 'p2'), 'new');
  s.print.ms = PRINT_AT.late;
  s = send(s, 'new', { kind: 'stop' });
  assert.equal(phone(s, 'new').ink, undefined);
  s = readAll(idle(s, PRINT_AT.end - s.print.ms));
  finishPart(s);
  assert.equal(s.page, 'reread');
  assert.deepEqual(game.projectForTv(s).ink, prints);
  assert.equal(phone(s).ink, 1);
  s = readAll(s);
  s.told = TALES.length;
  finishPart(s);
  s = readAll(s);
  assert.equal(s.stage, 'burn');
  assert.deepEqual(game.projectForTv(s).ink, prints);
  assert.equal(phone(s).ink, 1);
});

test('nothing stops the press', () => {
  let s = print(calm(serve(3)));
  const { report } = s;
  s = send(s, 'p1', { kind: 'stop' });
  for (let i = 0; i < 30; i++) s = send(s, 'p1', { kind: 'act' });
  assert.deepEqual([s.stage, s.print.taps, phone(s).print.stop, phone(s).act.kind], ['print', 0, 0, 'pull']);
  s = idle(s, PRINT_AT.red - s.print.ms);
  assert.deepEqual(phone(s).print, { t: 13_500, stop: 1 });
  for (const id of ['p1', 'p2', 'p2', 'p3']) s = send(s, id, { kind: 'stop' });
  assert.deepEqual(game.projectForTv(s).print, { t: 13_700, taps: 4 });
  s = join(leave(s, 'p2'), 'p7');
  s = idle(s, PRINT_AT.late - s.print.ms);
  s = send(s, 'p1', { kind: 'stop' });
  assert.deepEqual([phone(s).print.stop, s.print.taps, game.projectForTv(s).captain], [0, 4, null]);
  s = idle(s, PRINT_AT.gone - s.print.ms);
  assert.equal(game.projectForTv(s).captain, null);
  // A thumb held all the while must lift before it walks.
  s = send(s, 'p1', { kind: 'move', x: 1, y: 0 });
  s = idle(s, PRINT_AT.end - s.print.ms);
  assert.deepEqual([s.stage, s.page, s.part, s.print, s.partMs[1]], ['story', 'gifts', 2, null, 0]);
  assert.deepEqual([s.players[0].release, s.players[0].at], [true, null]);
  assert.equal(s.report.pulled.length, 3);
  s = readAll(s);
  assert.deepEqual([s.stage, s.phase, phone(s).title], ['play', 'keys', 1]);
  assert.deepEqual(s.report, report);

  // It ends when everyone leaves, like any other moment.
  assert.equal(leave(print(calm(serve(1))), 'p1').over, true);
});

test('they burn the order together, or it burns by itself, and the ending is silent at first', () => {
  const burning = count => {
    let s = print(calm(serve(count)));
    s = readAll(idle(s, PRINT_AT.end));
    startPart(s, 3);
    s.told = TALES.length;
    finishPart(s);
    assert.deepEqual([s.stage, s.page, s.won], ['story', 'egypt', true]);
    s = turn(s);
    assert.equal(s.stage, 'burn');
    return s;
  };
  let s = burning(4);
  assert.deepEqual(game.projectForTv(s).burn, { done: 0, hands: 0, need: 2 });
  s = idle(send(s, 'p1', { kind: 'hold', on: true }), 1_950);
  assert.deepEqual([s.burn.ms, phone(s).burn, phone(s, 'p2').burn.on], [0, { done: 0.08, on: 1 }, 0], 'one hand is not enough');
  s = idle(send(s, 'p2', { kind: 'hold', on: true }), 1_950);
  s = idle(send(s, 'p2', { kind: 'hold', on: false }), 1_000);
  assert.deepEqual([s.burn.ms, phone(s).burn.done], [2_000, 0.5]);
  s = join(leave(s, 'p4'), 'p8');
  assert.equal(phone(s, 'p8').mine, 0);
  s = idle(send(s, 'p8', { kind: 'hold', on: true }), 1_950);
  assert.equal(s.stage, 'end');
  assert.equal(join(s, 'p9'), null);
  // Each page turns by itself, and the last waits for the TV.
  assert.deepEqual([s.page, game.projectForTv(s).quiet], ['ash', 0]);
  s = idle(s, 9_950);
  assert.equal(s.page, 'ash');
  s = idle(s, 50);
  assert.deepEqual([s.page, game.projectForTv(s).quiet, game.projectForTv(idle(s, 3_000)).quiet], ['safe', 1, 0]);
  s = idle(s, 60_000);
  assert.deepEqual([s.page, s.over, game.projectForTv(s).last, phone(s).page], ['jesus', false, 1, 'jesus']);
  s = remote(s, true);
  assert.equal(s.over, false, 'a skip that comes late never closes the last page');
  s = remote(s);
  assert.deepEqual([s.over, s.won], [true, true]);

  s = idle(burning(2), 24_950);
  assert.deepEqual([s.stage, game.projectForTv(s).burn.done], ['burn', 1]);
  assert.equal(idle(s, 50).stage, 'end');
  assert.equal(leave(burning(1), 'p1').over, true);
});

test('people can come and go in every phase, and a saved night carries on from each', () => {
  const nights = {
    intro: () => game.createRound(roster(3), 'x'),
    jobs: () => serve(3), pull: () => Object.assign(serve(3), { phase: 'pull', floor: [] }),
    print: () => print(calm(serve(3))), gifts: () => idle(print(calm(serve(3))), PRINT_AT.end),
    ...Object.fromEntries(Object.entries(STOPPED).map(([phase, stop]) => [phase, () => stop(calm(start(3)))])),
    run: () => Object.assign(start(3), { phase: 'run', openedMs: 0 }),
    reread: () => { const s = start(3); finishPart(s); return s; },
    burn: () => { const s = start(3); startPart(s, 3); s.told = TALES.length; finishPart(s); return turn(s); },
  };
  for (const [where, night] of Object.entries(nights)) {
    let s = saved(join(night(), 'p4'));
    s = leave(s, 'p1');
    s = send(send(s, 'p4', { kind: 'move', x: 0.5, y: 0 }), 'p2', { kind: 'act' });
    assert.deepEqual(s.players.map(({ id }) => id), ['p2', 'p3', 'p4'], where);
    for (const id of ['p2', 'p4']) assert.ok(phone(s, id), where);
    assert.equal(phone(s, 'p1'), null);
    assert.equal(game.projectForTv(s).players.length, 3, where);
    assert.deepEqual(saved(game.step(saved(s), [], 50)), saved(game.step(s, [], 50)), where);
    assert.equal(leave(s, 'p2', 'p3', 'p4').over, true, where);
  }
});

test('whoever leaves gives back what they held, at every new station and with every new thing', () => {
  const things = { letter0: 'keys', key0: 'keys', shard0: 'keys', thread0: 'keys', stone0: 'rings', study0: 'latch', great0: 'study', box: 'study' };
  for (const [item, phase] of Object.entries(things)) {
    let s = carry(Object.assign(calm(start(4)), { phase }), item, 3);
    if (item === 'thread0') s.p2.floor.lines[0] = s.p2.floor.answer[0].slice(0, 2);
    s = saved(leave(put(s, 9, 6, 3), 'p4'));
    const left = s.floor.find(({ id }) => id === item);
    if (item === 'thread0') assert.deepEqual([left, s.p2.floor.lines[0].length, phone(s).floor.h], [undefined, 2, [null, null, null]], 'the thread stays laid');
    else assert.deepEqual([left.x, left.z], [9, 6], item);
  }
  for (const id of ['rim', 'crank0', 'crank1', 'kiln']) {
    let s = saved(act(calm(start(3)), id));
    assert.equal(phone(join(s, 'p4'), 'p4').act, null);
    s = send(at(leave(s, 'p1'), id), 'p2', { kind: 'act' });
    assert.equal(phone(s, 'p2').act.kind, STATIONS.find(station => station.id === id).kind, 'the seat is free at once');
  }
});

test('every page and phase has its words', () => {
  assert.equal(STORY.length, INTRO_CARDS);
  assert.ok(STORY.length <= 5);
  // Every page the rules can show, and no page that nothing shows.
  assert.deepEqual(Object.keys(PAGES).sort(), ['gifts', 'warned', 'turn', 'orders', 'study', 'awake', 'reread', 'road', 'town', ...TALES.flat(), 'name', 'dream', 'found', 'egypt', ...ENDING].sort());
  for (const [page, { text }] of Object.entries(PAGES)) assert.ok(text, page);
  assert.equal(PAGES.reread.image, undefined, 'that page shows the order');
  for (const phase of ['pull', 'keys', 'rings', 'latch', 'study', 'heave', 'run', 'find', 'lead', 'away']) assert.ok(PHASES[phase], phase);
  for (const [reports, text] of [[[0, 1, 0], 'Three lines are'], [[2, 0, 1], 'Two lines are'], [[2, 2, 0], 'One line is']]) assert.match(goalLine({ phase: 'jobs', reports }), new RegExp(`^${text} missing`));
  assert.match(goalLine({ phase: 'find', lambs: [1, 1, 0, 1] }), /lost lambs/);
  assert.match(goalLine({ phase: 'find', lambs: [1, 1, 1, 1] }), /every clue/);
  assert.match(goalLine({ phase: 'lead', wait: 'light' }), /Put out the torch/);
  assert.equal(goalLine({ phase: 'rings', places: ['press'] }), 'Work Herod’s press.');
  assert.equal(goalLine({ phase: 'rings', places: ['press', 'scales'] }), 'Work Herod’s press. Bring the stones to the scales.');
});

/** Copied from https://bible-api.com/<reference>?translation=web, the World English Bible, with line breaks as spaces. */
const WEB = {
  'Micah 5:2': 'But you, Bethlehem Ephrathah, being small among the clans of Judah, out of you one will come out to me that is to be ruler in Israel; whose goings out are from of old, from ancient times.',
  'Matthew 1:21': 'She shall give birth to a son. You shall call his name Jesus, for it is he who shall save his people from their sins.”',
  'Matthew 2:2': '“Where is he who is born King of the Jews? For we saw his star in the east, and have come to worship him.”',
  'Matthew 2:3': 'When King Herod heard it, he was troubled, and all Jerusalem with him.',
  'Matthew 2:8': 'He sent them to Bethlehem, and said, “Go and search diligently for the young child. When you have found him, bring me word, so that I also may come and worship him.”',
  'Matthew 2:11': 'They came into the house and saw the young child with Mary, his mother, and they fell down and worshiped him. Opening their treasures, they offered to him gifts: gold, frankincense, and myrrh.',
  'Matthew 2:12': 'Being warned in a dream that they shouldn’t return to Herod, they went back to their own country another way.',
  'Matthew 2:13': 'Now when they had departed, behold, an angel of the Lord appeared to Joseph in a dream, saying, “Arise and take the young child and his mother, and flee into Egypt, and stay there until I tell you, for Herod will seek the young child to destroy him.”',
  'Matthew 2:14': 'He arose and took the young child and his mother by night, and departed into Egypt,',
  'Luke 2:7': 'She gave birth to her firstborn son. She wrapped him in bands of cloth, and laid him in a feeding trough, because there was no room for them in the inn.',
  'Luke 2:10': 'The angel said to them, “Don’t be afraid, for behold, I bring you good news of great joy which will be to all the people.',
  'Luke 2:11': 'For there is born to you today, in David’s city, a Savior, who is Christ the Lord.',
  'Luke 2:14': '“Glory to God in the highest, on earth peace, good will toward men.”',
  'Luke 2:16': 'They came with haste, and found both Mary and Joseph, and the baby was lying in the feeding trough.',
  'Luke 24:6': 'He isn’t here, but is risen. Remember what he told you when he was still in Galilee,',
  'John 3:16': 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.',
  'Colossians 2:13': 'You were dead through your trespasses and the uncircumcision of your flesh. He made you alive together with him, having forgiven us all our trespasses,',
  'Romans 5:8': 'But God commends his own love toward us, in that while we were yet sinners, Christ died for us.',
};

test('every verse is word for word, with its reference, and every page is short enough to read aloud', () => {
  const words = text => text.split(/\s+/).length;
  for (const [name, { text, verse, from }] of Object.entries({ ...STORY, ...PAGES })) {
    assert.equal(Boolean(verse), Boolean(from), name);
    if (verse) assert.ok(WEB[from]?.includes(verse.replaceAll('…', '')), `${name}: ${from}`);
    if (name === 'jesus') continue; // The last page stays until somebody closes it.
    assert.ok(words(text) <= 20, `${name} has ${words(text)} words`);
    assert.ok(words(`${text} ${verse ?? ''}`.trim()) <= 32, `${name} has ${words(`${text} ${verse}`)} words with its verse`);
  }
  assert.match(PAGES.jesus.note, /clerks .* imagined/, 'the end says what is from the Bible and what is not');
});

test('only the TV turns a page, every page lasts ten seconds, and a skip goes to the right place', () => {
  let s = game.createRound(roster(3), 'pages');
  for (const input of [{ kind: 'page', n: 0, skip: false }, { kind: 'page', n: 0, skip: true }]) assert.equal(game.normalizeInput(input), null, 'no phone may send it');
  for (const bad of [null, [], { kind: 'act' }, { kind: 'move', x: 0, y: 0 }, { kind: 'page' }, { kind: 'page', n: -1, skip: false }, { kind: 'page', n: 0, skip: 1 }, { kind: 'page', n: 0, skip: true, by: 'p1' }]) {
    assert.equal(game.normalizeHostInput(bad), null, JSON.stringify(bad));
  }
  assert.deepEqual(game.normalizeHostInput({ kind: 'page', n: 3, skip: true }), { kind: 'page', n: 3, skip: true });
  // A phone's button does nothing, and even a forged page from a phone is ignored.
  s = send(idle(s, 1_000), 'p1', { kind: 'act' });
  s = game.step(s, [{ playerId: 'p1', input: { kind: 'page', n: s.turn, skip: true } }], 50);
  assert.deepEqual([s.stage, s.card], ['intro', 0]);
  s = idle(s, 9_950 - 1_100);
  assert.equal(s.card, 0);
  s = idle(s, 50);
  assert.equal(s.card, 1);
  // One eager press is not two, and a late one never turns the next page.
  assert.equal(remote(s).card, 1);
  s = idle(s, 1_000);
  const late = s.turn;
  s = remote(s);
  assert.equal(s.card, 2);
  s = game.step(idle(s, 1_000), [{ host: true, playerId: null, input: { kind: 'page', n: late, skip: true } }], 50);
  assert.deepEqual([s.stage, s.card], ['intro', 2]);

  // Skipping the opening shares the work out among whoever is here now.
  s = game.createRound(roster(8), 'pages');
  s = remote(leave(s, 'p4', 'p5', 'p6', 'p7', 'p8'), true);
  assert.deepEqual([s.stage, s.part, s.size, s.elapsedMs], ['play', 1, 3, 0]);

  // The pages of one comic go together, and lead on to play or to the fire.
  s = remote(idle(print(calm(serve(3))), PRINT_AT.end), true);
  assert.deepEqual([s.stage, s.page, s.pages, s.phase], ['play', null, [], 'keys']);
  startPart(s, 3);
  finishPart(s);
  s = remote(s, true);
  assert.equal(s.stage, 'burn');
  s = remote(idle(s, 25_000), true);
  assert.deepEqual([s.stage, s.page, s.over], ['end', 'jesus', false], 'skipping the ending still shows who the child is');
  s = remote(idle(s, 1_000));
  assert.equal(s.over, true);
});

test('every thing in hand has a name, a place to go, and an arrow there', () => {
  const s = calm(start(4));
  const homes = { key0: ['keys', 'press'], letter0: ['keys', 'lamp'], shard0: ['keys', 'kiln'], stone0: ['rings', 'scales'], study0: ['latch', 'study'], great0: ['study', 'door'], box: ['study', 'lamp'] };
  for (const [item, [phase, home]] of Object.entries(homes)) {
    const next = carry(Object.assign(saved(s), { phase }), item);
    const { aim: way, you } = phone(next);
    assert.deepEqual([way, CARRY[you.i].to], [home, home], item);
    assert.deepEqual(awaited(game.projectForTv(next)), { [home]: [you.i] }, 'the TV marks it too');
    assert.match(clerkLine(phone(next)), /^Take (this|the|Herod’s) .* to (the|Herod’s) .*\.$/, item);
  }
  const great = phone(carry(Object.assign(saved(s), { phase: 'study' }), 'great0'));
  assert.equal(clerkLine(great), 'Take this great key to the great door.');
  assert.equal(carryCard('great', great.aim).text, 'It fits the great door. Take it there.');
  assert.match(carryCard('box', 'scales').text, /Take it to the scales\.$/);
  // Only being caught, the captain and a family that has stopped speak before the thing in hand.
  assert.equal(clerkLine({ ...great, you: { ...great.you, z: -3 } }), 'Take this great key to the great door.', 'even beside Herod');
  assert.match(clerkLine({ ...great, you: { ...great.you, stun: 9_000 } }), /^Caught!/);
  assert.match(clerkLine({ ...great, boots: 1 }), /^Boots!/);
  const lantern = { phase: 'lead', you: { i: 'lantern' }, aim: [0.6, 14.7] };
  assert.match(clerkLine(lantern), /^Lead the family/);
  for (const [wait, words] of [['light', /Put out the torch/], ['lost', /Go back for them/], ['hiding', /Wait for them/]]) assert.match(clerkLine({ ...lantern, wait }), words);
  // A box that has been read goes on to the scales, though the arrow may lead to a desk for now.
  assert.equal(clerkLine({ phase: 'study', you: { i: 'box' }, aim: 'desk4', box: { signs: ['fish'] } }), 'Take Herod’s sealed box to the scales.');
  // Everyone hears about the first of each kind, and only the first.
  let found = saved(s);
  const letters = found.floor.filter(({ id }) => id.startsWith('letter'));
  found = send(put(found, letters[0].x, letters[0].z), 'p1', { kind: 'act' });
  assert.match(found.news.text, / has a sealed letter\. Take it to the lamp\.$/);
  found = send(put(found, letters[1].x, letters[1].z, 1), 'p2', { kind: 'act' });
  assert.deepEqual([found.players[1].item, found.news.text], [letters[1].id, '']);
});

test('the report follows the actual street and only credits clerks who were there', () => {
  const s = print(calm(serve()));
  const tv = game.projectForTv(s);
  assert.ok(storyPage('turn', tv).text.includes(STREETS[s.report.street].name));
  assert.ok(pressMemory(phone(s)));
  assert.equal(pressMemory(phone(join(saved(s), 'late'), 'late')), '');
});

test('both shepherds remember their own part on TV and in the journal after restoring', () => {
  const s = start();
  startPart(s, 3);
  for (const tellers of [[0, 1], [1, 0]]) {
    const state = saved({ ...s, tellers });
    for (const view of [game.projectForTv(state), phone(state)]) {
      TALES.forEach((pages, i) => {
        for (const key of pages) {
          const page = storyPage(key, view);
          assert.ok(page.text.startsWith(SHEPHERDS[tellers[i]]));
          assert.equal(page.verse, PAGES[key].verse);
          assert.ok((page.text + ' ' + page.verse).split(/\s+/).length <= 32, page.text);
          assert.equal(storyPage(key), PAGES[key]);
        }
      });
    }
  }
});

test('only phones inside the study see Herod stir and wake, even when a clerk crosses the doorway', () => {
  let s = calm(start(3));
  assert.equal(game.projectForPhone(s, 'p1').herod, null);
  s.phase = 'study';
  put(s, 18, -2);
  s.p2.herod.ms = 50;
  s = game.step(s, [], 50);
  assert.equal(game.projectForPhone(s, 'p1').herod, 'stir');
  assert.equal(game.projectForPhone(s, 'p2').herod, null);
  assert.equal(game.projectForTv(s).herod, 'stir');
  s.p2.herod.ms = 50;
  s = game.step(s, [], 50);
  s.players[2].at = 'scales';
  assert.equal(game.projectForPhone(s, 'p3').act.kind, 'stones');
  assert.equal(game.projectForPhone(s, 'p3').herod, null);
  assert.equal(game.projectForPhone(s, 'p1').herod, 'awake');
  put(s, 19, -2, 1);
  assert.equal(game.projectForPhone(s, 'p2').herod, 'awake');
  put(s, 1, 6, 1);
  assert.equal(game.projectForPhone(s, 'p2').herod, null);
  assert.equal(game.projectForTv(s).herod, 'awake');
  s.p2.herod.ms = 50;
  s = game.step(s, [], 50);
  assert.equal(game.projectForPhone(s, 'p1').herod, 'asleep');
});

test('the box approaches level from either side and only an exact match gives the key', () => {
  let s = calm(start(2));
  Object.assign(s, { phase: 'study', floor: [] });
  Object.assign(s.p2.box, { order: [0, 1, 2, 3, 4, 5], weight: 35, read: true });
  s.players[0].item = 'box';
  assert.equal(game.projectForTv(s).balance ?? 0, 0);
  s = act(s, 'scales');
  const read = () => {
    const { act, balance } = phone(s);
    assert.equal(act.tilt, balance);
    assert.equal(game.projectForTv(s).balance, balance);
    assert.equal(phone(s, 'p2').balance, balance);
    assert.ok(!s.p2.box.open);
    return balance;
  };
  const move = (n, pan = 2) => { s = send(s, 'p1', { kind: 'put', n, pan }); };
  const far = read();
  move(5);
  const near = read();
  move(1);
  const almost = read();
  assert.ok(-1 <= far && far < near && near < almost && almost < 0);
  move(2);
  assert.equal(read(), -near);
  move(1, 0);
  assert.equal(read(), -almost);
  move(2, 0);
  move(1);
  move(0);
  assert.ok(s.p2.box.open);
  assert.equal(game.projectForTv(s).balance ?? 0, 0);
  assert.match(s.players[0].item, /^great/);
});

test('tribute beam stays latched until weighed and shows the size of each difference', () => {
  let s = act(calm(serve()), 'scales');
  s.p1.scales.heavy = 0;
  const load = (n, pan) => {
    s = send(s, 'p1', { kind: 'put', n, pan });
    assert.equal(game.projectForTv(s).balance ?? 0, 0);
  };
  const weigh = () => {
    s = send(s, 'p1', { kind: 'weigh' });
    const tilt = phone(s).act.log.at(-1).tilt;
    assert.equal(game.projectForTv(s).balance, tilt);
    return tilt;
  };
  load(1, 1);
  load(2, 2);
  assert.equal(weigh(), 0);
  load(1, 0);
  load(0, 1);
  const slight = weigh();
  load(3, 1);
  const larger = weigh();
  assert.ok(-1 < larger && larger < slight && slight < 0);
  for (let n = 1; n < 9; n++) if (n !== 2 && n !== 3) load(n, 1);
  assert.equal(weigh(), -1);
  assert.deepEqual(phone(s).act.log.map(entry => entry.tilt), [slight, larger, -1]);
});

test('the road remembers one act of rescue per clerk, only on the flight page', () => {
  const state = serve(5);
  startPart(state, 3);
  state.told = 2;
  state.phase = 'away';
  ['led', 'torches', 'rings', 'lambs'].forEach((key, i) => { state.players[i][key]++; });
  state.players[0].rings++;
  finishPart(state);
  const views = state.players.map(({ id }) => phone(saved(state), id));
  assert.deepEqual(views.map(({ road }) => road), ['lantern', 'torch', 'bell', 'lamb', null]);
  assert.ok(views.slice(0, 4).every(({ road }) => ROAD_MEMORY[road]));
  state.page = 'safe';
  assert.equal(phone(state).road, undefined);
});

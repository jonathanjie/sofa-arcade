import assert from 'node:assert/strict';
import test from 'node:test';
import { AFTER_PEACE, LAST_PAGES, OPENING, PAGES, TALK, goalLine, phoneLine, placeName } from '../../../ui/party/games/nobody-got-past-us/copy.mjs';
import { GARDEN, LOCKS } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { ENDING_AT, isDark } from '../../../ui/party/games/nobody-got-past-us/timeline.mjs';
import * as garden from './garden.mjs';
import * as house from './house.mjs';
import { createCrew } from './crew.mjs';
import { SPILL_MS, nobodyGotPastUs as game, startPart } from './rules.mjs';
import { mirrored } from './puzzles.mjs';
import { shutLock, sign } from './core.mjs';

const roster = count => Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Guard ${i + 1}`, look: i }));
const run = (state, ms, inputs = []) => { for (let t = 0; t < ms; t += 50) state = game.step(state, inputs, 50); return state; };
const send = (state, playerId, input) => { const clean = game.normalizeInput(input); assert.ok(clean, JSON.stringify(input)); return game.step(state, [{ playerId, input: clean }], 50); };
const turn = (state, skip = false) => game.step(run(state, 750), [{ host: true, playerId: null, input: game.normalizeHostInput({ kind: 'page', n: state.turn, skip }) }], 50);
const serve = (count = 1, part = 1, seed = 'test') => { const state = game.createRound(roster(count), seed); startPart(state, part); return Object.assign(state, { stage: 'play', page: null, pages: [], then: null }); };
const sit = (state, id, n = 0) => { const { x, z } = GARDEN.stations.find(station => station.id === id); Object.assign(state.players[n], { x, z, at: id, release: false }); return state; };

/* Whole games, played only through what a phone may send. */

for (const count of [1, 2, 8, 16]) test(`a crew of ${count} plays the whole night`, { timeout: 110_000 }, () => {
  const crew = createCrew(count, `night-${count}`);
  assert.ok(crew.play(), `stuck in ${crew.state.stage} ${crew.state.part} ${crew.state.phase}: ${JSON.stringify(crew.log.slice(-5))}`);
  assert.equal(crew.state.won, true);
  assert.ok(crew.packets <= 2_700, `a phone packet of ${crew.packets} bytes`);
  for (const moment of ['play 1 watch1', 'play 1 last', 'quake 1 last', 'play 3 count', 'play 3 shut', 'ending 3 shut', 'past 3 home']) assert.ok(crew.times[moment], moment);
  assert.deepEqual(game.scores(crew.state).map(({ score }) => score), Array(count).fill(1));
  assert.ok(crew.state.players.every(({ pouch }) => pouch === 2), 'nobody still has the silver');
});

test('people may leave and join in the middle, down to one and up to sixteen', { timeout: 110_000 }, () => {
  const crew = createCrew(5, 'coming-and-going');
  crew.play(state => state.phase === 'watch1');
  for (const id of ['p1', 'p2', 'p3']) crew.state = game.step(crew.state, [], 50, { departures: [{ playerId: id }] });
  assert.equal(crew.state.players.length, 2);
  crew.play(state => state.part === 3 && state.stage === 'play');
  for (let n = 6; n < 9; n++) crew.join({ id: `p${n}`, name: `Late ${n}`, look: n + 4 });
  crew.play(state => state.phase === 'shut');
  crew.state = game.step(crew.state, [], 50, { departures: crew.state.players.slice(0, 2).map(({ id }) => ({ playerId: id })) });
  assert.ok(crew.play(), `stuck in ${crew.state.stage} ${crew.state.phase}`);
});

test('sixteen is the most, and an empty game closes', () => {
  const full = game.createRound(roster(16), 'full');
  assert.equal(game.addPlayer(full, { id: 'p17', name: 'One more', look: 3 }), null);
  assert.equal(game.step(game.createRound(roster(1), 'x'), [], 50, { departures: [{ playerId: 'p1' }] }).over, true);
});

/** A part's own fields are spread over the shared ones, so a name used twice would quietly replace one. */
test('no part reuses a field that both parts share', () => {
  for (const [part, module] of [[1, garden], [3, house]]) {
    const state = serve(4, part);
    const mine = Object.keys({ ...module.project(state), ...module.project(state, state.players[0], null) });
    for (const field of ['stage', 'part', 'phase', 'page', 't', 'dark', 'title', 'time', 'places', 'locks', 'won', 'you', 'others', 'items', 'prompt', 'aim', 'players', 'names', 'news', 'stamp', 'turn', 'last']) assert.ok(!mine.includes(field), field);
  }
});

/* Secrets. */

test('the TV packet does not change when an answer does', () => {
  const tv = state => JSON.stringify(game.projectForTv(state));
  const outside = serve(4);
  const changed = structuredClone(outside);
  for (const face of Object.values(changed.p1.seal.posts)) Object.assign(face, { hook: 1 - face.hook, dots: (face.dots + 1) % 4 });
  changed.p1.seal.answer = Object.values(changed.p1.seal.posts).map(mirrored).sort((a, b) => a.corner - b.corner);
  changed.p1.bells.bells.reverse();
  for (const place of Object.keys(changed.p1.bells.posts)) changed.p1.bells.posts[place] = 3 - changed.p1.bells.posts[place];
  assert.notDeepEqual(changed, outside);
  assert.equal(tv(changed), tv(outside));
  const inside = serve(4, 3);
  const other = structuredClone(inside);
  other.p3.wall.reverse();
  for (const visit of other.p3.visits) visit.groups = [...visit.groups].reverse().map(count => 4 - count);
  assert.equal(tv(other), tv(inside));
});

test('the TV says that trouble has come, and never where until somebody finds it', () => {
  const crew = createCrew(4, 'secret-trouble');
  crew.play(state => state.phase === 'watch1' && state.p1.night.list.some(({ seen }) => !seen));
  const { list } = crew.state.p1.night;
  const view = game.projectForTv(crew.state);
  assert.equal(view.rings.length, list.filter(({ seen }) => !seen).length);
  assert.equal(view.trouble.length, list.filter(({ seen }) => seen).length);
  assert.ok(!('rope' in view));
});

test('while somebody knocks, the TV carries the taps and nothing about who it is', () => {
  const crew = createCrew(5, 'who-is-it');
  crew.play(state => state.p3?.knock);
  const view = game.projectForTv(crew.state);
  assert.deepEqual(Object.keys(view.knock).sort(), ['round', 't', 'taps']);
  assert.ok(!('wall' in view) && !('visits' in view) && !('used' in view));
});

test('a phone gets its own puzzle and nobody else’s', () => {
  const state = sit(sit(serve(3), 'post-olive', 0), 'bench', 1);
  const [olive, bench, walker] = state.players.map(({ id }) => game.projectForPhone(state, id));
  assert.ok(olive.act.carving);
  assert.equal(bench.act.kind, 'seal');
  assert.ok(!('rub' in bench.act), 'with others about, the posts are read aloud');
  assert.equal(walker.act, null);
  assert.equal(game.projectForPhone(state, 'nobody'), null);
});

/* The story, and who may turn it. */

test('only the TV turns a page, one at a time, and nothing turns by itself', () => {
  let state = game.createRound(roster(2), 'pages');
  assert.equal(state.page, OPENING[0]);
  state = run(state, 60_000);
  assert.equal(state.page, OPENING[0]);
  const page = { host: true, playerId: null, input: { kind: 'page', n: state.turn, skip: false } };
  state = game.step(state, [page, page], 50);
  assert.equal(state.page, OPENING[1]);
  state = game.step(state, [page], 50);
  assert.equal(state.page, OPENING[1], 'an old press does nothing');
  assert.equal(game.normalizeInput({ kind: 'page', n: 1, skip: false }), null);
});

test('the pages after “Peace be to you” cannot be skipped, and the last page waits for Finish', () => {
  let state = Object.assign(serve(1, 3), { stage: 'ending', momentMs: ENDING_AT.end });
  state = game.step(state, [], 50);
  for (const page of AFTER_PEACE) {
    assert.equal(state.page, page);
    assert.equal(game.projectForTv(state).fixed, 1);
    assert.equal(turn(state, true).page, page);
    state = turn(state);
  }
  assert.equal(state.phase, 'home');
  assert.equal(state.players[0].pouch, 2, 'the silver is gone by “He paid.”');
  Object.assign(state, { stage: 'past', momentMs: 1e6 });
  state = turn(game.step(state, [], 50), true);
  assert.equal(state.page, LAST_PAGES.at(-1));
  assert.equal(state.over, false);
  assert.equal(turn(state).over, true);
});

test('phones go dark twice only, and the ending needs no thumbs', () => {
  assert.ok(isDark({ stage: 'quake', t: 5_000 }) && isDark({ stage: 'ending', t: 0 }));
  assert.ok(!isDark({ stage: 'play', t: 0 }) && !isDark({ stage: 'story', t: 0 }) && !isDark({ stage: 'past', t: 0 }));
  let state = Object.assign(serve(3, 3), { stage: 'ending', momentMs: 0 });
  state = run(state, ENDING_AT.end - 100);
  assert.equal(state.stage, 'ending');
  assert.equal(game.projectForPhone(state, 'p1').dark, 1);
  state = run(state, 200);
  assert.equal(state.page, AFTER_PEACE[0]);
  assert.equal(game.projectForPhone(state, 'p1').dark, 0, 'the light is back with the first page');
});

/* The silver. */

test('everyone takes the job, or it starts without them, and then the silver is on every belt', () => {
  const atJob = count => Object.assign(turn(game.createRound(roster(count), 'job'), true));
  let state = atJob(3);
  assert.equal(state.stage, 'job');
  state = run(state, 60_000);
  assert.equal(state.stage, 'job', 'nobody has pressed yet');
  state = send(state, 'p1', { kind: 'take' });
  assert.equal(state.players[0].pouch, 0);
  state = run(state, 15_000 + SPILL_MS + 100);
  assert.equal(state.stage, 'play');
  assert.deepEqual(state.players.map(({ pouch }) => pouch), [1, 1, 1]);
  state = turn(atJob(2));
  assert.equal(state.job.taken.length, 2, 'the TV can press for the phones');
});

test('silver given to the well or the table comes back, and nobody says why', () => {
  let state = serve(2);
  for (const player of state.players) player.pouch = 1;
  const well = GARDEN.stations.find(({ id }) => id === 'well');
  Object.assign(state.players[0], { x: well.x, z: well.z });
  state = send(state, 'p1', { kind: 'act' });
  assert.equal(state.players[0].pouch, 0);
  state = run(state, 4_000);
  assert.equal(state.players[0].pouch, 1);
  assert.ok(!/silver/i.test(state.news.text));
});

/* The rules of the house. */

test('nobody is ever told to fail: a wrong knock costs time and never the game', () => {
  const crew = createCrew(4, 'wrong-door');
  crew.play(state => state.p3?.knock);
  let { state } = crew;
  const { x, z } = { x: 1.4, z: 12.5 };
  const door = state.players[0];
  Object.assign(door, { x, z, at: 'door', job: 'knock' });
  const { friend } = state.p3.visits[state.p3.next];
  const { next } = state.p3;
  state = run(send(state, door.id, { kind: 'answer', say: friend === null ? 'open' : 'still' }), house.ANSWER_MS + 200);
  assert.equal(state.stage, 'play');
  if (friend !== null) assert.equal(state.p3.next, next, 'a friend waits and knocks again');
  crew.state = state;
  assert.ok(crew.play());
});

test('the count at the end is everyone who was let in and nobody else', () => {
  const crew = createCrew(6, 'count');
  crew.play(state => state.stage === 'ending');
  const { p3 } = crew.state;
  const friends = p3.visits.filter(({ friend }) => friend !== null).reduce((sum, { people }) => sum + people, 0);
  assert.equal(p3.tally, friends);
  assert.equal(p3.inside, friends + house.HERE_BEFORE);
});

/* Hints and words. */

test('a hint comes after a minute without progress, says more later, and costs nothing', () => {
  // The clock runs at full speed while somebody is there. A phone left on the table halves it.
  const think = (night, ms) => run(night, ms, [{ playerId: 'p1', input: { kind: 'move', x: 0, y: 0 } }]);
  let state = sit(serve(1), 'ropes');
  state = think(state, 55_000);
  assert.equal(game.projectForPhone(state, 'p1').hint, undefined);
  state = think(state, 10_000);
  const first = game.projectForPhone(state, 'p1').hint;
  assert.ok(first);
  state = think(state, 60_000);
  const second = game.projectForPhone(state, 'p1').hint;
  state = think(state, 120_000);
  const third = game.projectForPhone(state, 'p1').hint;
  assert.equal(new Set([first, second, third]).size, 3);
  assert.equal(send(state, 'p1', { kind: 'hint' }).hinted.length, 1);
});

test('every goal is short and the words are all there', () => {
  const words = line => line.split(/\s+/).length;
  const crew = createCrew(4, 'words');
  const seen = new Set();
  crew.play(state => {
    if (state.stage === 'play') {
      const tv = goalLine(game.projectForTv(state));
      assert.ok(tv && words(tv) <= 12, tv);
      for (const place of state.players.map(({ id }) => game.projectForPhone(state, id))) {
        const line = phoneLine(place);
        assert.ok(line && words(line) <= 13 && !/undefined|null/.test(line), line);
        if (typeof place.aim === 'string') { assert.ok(placeName(place.aim), place.aim); seen.add(place.aim); }
        if (place.talk) assert.ok(TALK[place.talk]);
      }
    }
    return state.over;
  });
  assert.ok(seen.size > 15);
  for (const id of [...OPENING, 'seal', 'evening', ...AFTER_PEACE, ...LAST_PAGES]) assert.ok(PAGES[id], id);
});

test('odd input is refused', () => {
  for (const input of [null, [], 'act', { kind: 'constructor' }, { kind: 'act', more: 1 }, { kind: 'move', x: 2, y: 0 }, { kind: 'move', x: NaN, y: 0 }, { kind: 'tie', n: 9, end: 0, ring: 0 }, { kind: 'cut', corner: 0, hook: 0, dots: 4 },
    { kind: 'answer', say: 'maybe' }, { kind: 'count', n: 1.5 }]) assert.equal(game.normalizeInput(input), null, JSON.stringify(input));
  for (const input of [null, { kind: 'page', n: -1, skip: false }, { kind: 'page', n: 0 }, { kind: 'act' }]) assert.equal(game.normalizeHostInput(input), null);
});

test('the names on a lock are the people who shut it', () => {
  const state = serve(3);
  sign(state.p1.locks.fires, state.players[1]);
  shutLock(state, 'fires');
  const { names, locks } = game.projectForTv(state);
  assert.deepEqual(names.fires, [{ name: 'Guard 2', look: 1 }]);
  assert.equal(locks, LOCKS[1].map(lock => Number(lock === 'fires')).join(''));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { AFTER_PEACE, LAST_PAGES, OPENING, PAGES, TALK, coverText, gardenCounts, goalLine, phoneLine, placeName } from '../../../ui/party/games/nobody-got-past-us/copy.mjs';
import { FIRES, GARDEN, LOCKS } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { ENDING_AT, isDark } from '../../../ui/party/games/nobody-got-past-us/timeline.mjs';
import * as garden from './garden.mjs';
import * as house from './house.mjs';
import { createCrew } from './crew.mjs';
import { SPILL_MS, nobodyGotPastUs as game, startPart } from './rules.mjs';
import { mirrored } from './puzzles.mjs';
import { shutLock, sign, stationsOf } from './core.mjs';
import * as watch from './watch.mjs';

const roster = count => Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Guard ${i + 1}`, look: i }));
const run = (state, ms, inputs = []) => { for (let t = 0; t < ms; t += 50) state = game.step(state, inputs, 50); return state; };
const send = (state, playerId, input) => { const clean = game.normalizeInput(input); assert.ok(clean, JSON.stringify(input)); return game.step(state, [{ playerId, input: clean }], 50); };
const turn = (state, skip = false) => game.step(run(state, game.projectForTv(state).hold ? 5_700 : 750), [{ host: true, playerId: null, input: game.normalizeHostInput({ kind: 'page', n: state.turn, skip }) }], 50);
const serve = (count = 1, part = 1, seed = 'test') => { const state = game.createRound(roster(count), seed); startPart(state, part); return Object.assign(state, { stage: 'play', page: null, pages: [], then: null }); };
const sit = (state, id, n = 0) => { const { x, z } = GARDEN.stations.find(station => station.id === id); Object.assign(state.players[n], { x, z, at: id, release: false }); return state; };

/* Whole games, played only through what a phone may send. */

for (const count of [1, 2, 8, 16]) test(`a crew of ${count} plays the whole night`, { timeout: 110_000 }, () => {
  const crew = createCrew(count, `night-${count}`);
  assert.ok(crew.play(), `stuck in ${crew.state.stage} ${crew.state.part} ${crew.state.phase}: ${JSON.stringify(crew.log.slice(-5))}`);
  assert.equal(crew.state.won, true);
  assert.ok(crew.packets <= 2_700, `a phone packet of ${crew.packets} bytes`);
  for (const moment of ['play 1 watch1', 'play 1 last', 'quake 1 last', 'play 2 shards', 'play 2 oath', 'play 2 witness', 'play 3 count', 'play 3 shut', 'ending 3 shut', 'past 3 home']) assert.ok(crew.times[moment], moment);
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

test('the cross and resurrection scenes wait for a fresh press after the pause', () => {
  for (const page of ['cross', 'dawn', 'witness', 'hands', 'fish']) {
    let state = Object.assign(game.createRound(roster(1), page), { page, pages: ['tomb'] });
    const press = { host: true, input: { kind: 'page', n: state.turn, skip: false } };
    state = game.step(run(state, 2_000), [press], 50);
    assert.equal(game.projectForTv(state).hold, 1, page);
    state = run(state, 2_500);
    assert.equal(state.page, page);
    assert.equal(game.projectForTv(state).hold, 0, page);
    assert.equal(game.step(state, [press], 50).page, 'tomb');
  }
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

test('repeating a page skip cannot take the job, and a guest arriving during the spill gets the silver', () => {
  const opening = game.createRound(roster(1), 'second press');
  let night = turn(opening, true);
  assert.equal(night.stage, 'job');
  night = turn(night, true);
  assert.deepEqual(night.job.taken, []);
  assert.equal(night.job.spillMs, null);
  night = send(night, 'p1', { kind: 'take' });
  assert.equal(night.job.spillMs, 0);
  night = game.addPlayer(night, roster(2)[1]);
  assert.equal(game.projectForPhone(night, 'p2').you.pouch, 1);
  night = run(night, SPILL_MS);
  assert.equal(night.stage, 'play');
  assert.deepEqual(night.players.map(p => p.pouch), [1, 1]);
});

test('skipping the Captain’s pages goes to the ledger and can never bypass it', () => {
  let night = Object.assign(serve(2), { stage: 'quake', momentMs: 17_000, kept: { locks: {}, log: [] } });
  night = game.step(night, [], 50);
  assert.equal(night.page, 'seal');
  night = turn(night, true);
  assert.equal(night.phase, 'shards');
  assert.equal(turn(night, true).phase, 'shards');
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

test('the page that says he paid waits until every pouch is empty', () => {
  let state = Object.assign(serve(2, 3), { stage: 'story', page: 'paid', pages: [], then: 'home', pageMs: 0, turn: 9 });
  const press = night => game.step(night, [{ host: true, playerId: null, input: { kind: 'page', n: night.turn, skip: false } }], 50);
  state = press(run(state, 4_000));
  assert.equal(state.page, 'paid');
  assert.equal(game.projectForTv(state).hold, 1);
  state = run(state, 1_700);
  assert.equal(game.projectForTv(state).hold, 0);
  assert.notEqual(press(state).page, 'paid');
});

/* The watches. */

const animal = (kind, place, more) => ({ id: 't90', ms: 0, work: 0, kind, coat: 'white', place, s: 0.45, seen: false, turns: 0, x: 0, to: 0.6, waitMs: 0, lamp: 0, ...more });
const onWatch = (count, n, list) => {
  const state = serve(count);
  watch.begin(state);
  state.phase = `watch${n}`;
  Object.assign(state.p1.night, { n, list, next: ['goat0'], wait: 1e9 });
  return state;
};
const seat = (state, n, id) => { const { x, z } = stationsOf(state, garden).find(station => station.id === id); Object.assign(state.players[n], { x, z, at: id, release: false, stick: { x: 0, y: 0 } }); };

test('a bell waits for somebody to stand at a post, and then never gives itself away in the first minute', () => {
  let state = onWatch(2, 1, [animal('goat', 'gate')]);
  state = run(state, 300_000);
  assert.equal(state.p1.night.list[0].seen, false, 'nobody was at a post');
  assert.equal(state.p1.night.list[0].ms, 0);
  seat(state, 0, 'post-gate');
  state = run(state, 60_000);
  assert.equal(state.p1.night.list[0].seen, false);
  assert.match(state.news.text, /match the TV/);
  state = send(state, 'p1', { kind: 'alarm' });
  assert.equal(state.p1.night.list[0].seen, true);
});

test('a right answer is never told that it is wrong, even when somebody else was first', () => {
  let state = onWatch(2, 1, [animal('goat', 'gate', { seen: true })]);
  seat(state, 0, 'post-gate');
  state = send(state, 'p1', { kind: 'alarm' });
  assert.equal(state.players[0].at, null, 'free to go and help');
  assert.match(game.projectForPhone(state, 'p1').you.say[1], /Yes/);
  state = onWatch(2, 1, []);
  seat(state, 0, 'post-gate');
  state = send(state, 'p1', { kind: 'alarm' });
  assert.equal(game.projectForPhone(state, 'p1').act.wrong, 1, 'an owl');
});

test('two people take turns to blow on a low fire, and one alone has Tirzah', () => {
  const [{ place, id }] = FIRES;
  const fire = { id: 't91', ms: 0, work: 0, kind: 'fire', place, fire: id, seen: true, last: null, restMs: 0 };
  let state = onWatch(2, 2, [{ ...fire }]);
  seat(state, 0, 'feed-t91');
  assert.equal(game.projectForPhone(state, 'p1').prompt.busy, true, 'needs a second person');
  seat(state, 1, 'shield-t91');
  const work = () => state.p1.night.list[0]?.work;
  const breathe = who => { state = run(state, 350); state = send(state, who, { kind: 'act' }); };
  breathe('p1');
  breathe('p1');
  assert.equal(work(), 1, 'not twice in a row');
  breathe('p2');
  assert.equal(work(), 2);
  state = run(state, 3_000);
  assert.ok(work() < 2, 'it cools when nobody blows');
  for (let n = 0; n < 2 * watch.BREATHS && state.p1.night.list.length; n++) breathe(n % 2 ? 'p1' : 'p2');
  assert.equal(state.p1.night.list.length, 0);
  state = onWatch(1, 2, [{ ...fire }]);
  seat(state, 0, 'feed-t91');
  for (let n = 0; n < watch.BREATHS && state.p1.night.list.length; n++) { breathe('p1'); state = run(state, 1_000); }
  assert.equal(state.p1.night.list.length, 0);
});

test('the fox leaves only while the light follows it', () => {
  let state = onWatch(2, 2, [animal('fox', 'gate', { seen: true })]);
  seat(state, 0, 'lamp-t90');
  seat(state, 1, 'open-t90');
  const still = run(state, 20_000);
  for (let t = 0; t < 20_000 && state.p1.night.list.length; t += 50) state = send(state, 'p1', { kind: 'move', x: Math.max(-1, Math.min(1, state.p1.night.list[0].x)), y: 0 });
  assert.equal(state.p1.night.list.length, 0);
  assert.ok(still.p1.night.list.length === 0 || still.p1.night.list[0].work < 3_500);
  assert.equal(state.players[0].at, null);
});

test('alone, Tirzah waits until the player has got a bell right, and never touches a bell before that', () => {
  let state = serve(1);
  state = run(state, 200_000);
  assert.ok(Object.values(state.p1.bells.hung).every(bell => bell === null));
  assert.ok(Object.values(state.p1.gaps.filled).every(rocks => !rocks.length));
  const { bells } = state.p1;
  const [place] = Object.keys(bells.posts);
  const own = bells.bells.indexOf(bells.posts[place]);
  state.floor = state.floor.filter(({ id }) => id !== `bell${own}`);
  Object.assign(bells.hung, { [place]: own });
  bells.tested[place] = 1;
  state = run(state, 30_000);
  assert.ok(Object.values(state.p1.bells.tested).filter(Boolean).length > 1, 'now she carries the next one');
});

/* The house's small twists, and the count. */

test('a half-shut window blows open, and a ladder left hanging slips', () => {
  let state = serve(2, 3);
  const pull = id => { const { x, z } = stationsOf(state, house).find(station => station.id === id); Object.assign(state.players[0], { x, z, at: id, release: false }); state = send(run(state, 700), 'p1', { kind: 'drag' }); return state.p3.ready[id][0]; };
  const id = Object.keys(state.p3.ready).find(key => key.startsWith('win'));
  assert.equal(pull(id), 1);
  state = run(state, 4_000);
  assert.equal(state.p3.ready[id][0], 0);
  assert.equal(pull(id) + pull(id), 3);
  state = run(state, 10_000);
  assert.equal(state.p3.ready[id][0], 2, 'both halves hold');
  if (state.p3.ready.hatch) { pull('hatch'); pull('hatch'); state = run(state, 3_000); assert.equal(state.p3.ready.hatch[0], 1); }
});

test('the count is a vote: nobody sees the answer first, and a wrong one costs nothing', () => {
  let state = serve(3, 3);
  Object.assign(state, { phase: 'count' });
  state.p3.tally = 7;
  const seen = id => game.projectForPhone(state, id);
  assert.equal(seen('p1').act.kind, 'tally');
  state = send(state, 'p1', { kind: 'count', n: 5 });
  assert.equal(JSON.stringify([game.projectForTv(state).tally, game.projectForTv(state).poll]), '[0,{"shown":null,"said":[1,null,null],"done":0}]');
  state = send(state, 'p1', { kind: 'count', n: 4 });
  state = send(state, 'p2', { kind: 'count', n: 7 });
  state = send(state, 'p3', { kind: 'count', n: 7 });
  state = run(state, 7 * house.CHALK_MS + 200);
  assert.deepEqual(game.projectForTv(state).poll, { shown: 7, said: [4, 7, 7], done: 1 });
  assert.match(goalLine(game.projectForTv(state)), /2 of 3/);
  state = run(state, 5_000);
  assert.equal(state.phase, 'shut');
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

test('the board counts finished work and the phone measures the gap under the button', () => {
  const view = {
    part: 1, stage: 'play', phase: 'locks', fires: '011', ropes: { ends: [[2, 4], [null, 1]] },
    hung: [['well', null, null], ['olive', 0, 0], ['gate', 1, 1]],
    gaps: [['gate', 5, [1, 2]], ['olive', 4, []], ['well', 3, [3]]],
  };
  assert.deepEqual(gardenCounts(view), { ropes: '1/2', bells: '1/3', fires: '2/3', gaps: '1/3' });
  assert.deepEqual(gardenCounts({ ...view, phase: 'last' }), {});
  assert.equal(placeName('gap-gate', view), 'Gate gap 3/5');
  const here = { ...view, aim: 'gap-olive', prompt: { id: 'gap-gate' } };
  assert.equal(phoneLine({ ...here, you: { i: 'rock4' } }), 'Gate gap 3/5 · Rock 4');
  assert.equal(phoneLine({ ...here, you: {} }), 'Gate gap 3/5');
});

test('a name on the watch log alone earns no memory of touching a lock', () => {
  const state = onWatch(2, 2, []);
  state.phase = 'last';
  Object.assign(state.p1.night, { coverMs: 0, mine: { p1: 'bells', p2: 'seal' } });
  seat(state, 0, 'hand-bells');
  watch.step(state, 50);
  sign(state.p1.locks.seal, state.players[1]);
  const view = id => game.projectForPhone(JSON.parse(JSON.stringify(state)), id);
  assert.equal(view('p1').memory, undefined);
  Object.assign(state, { stage: 'story', page: 'seal' });
  assert.equal(view('p1').memory, 'bells');
  assert.equal(view('p2').memory, undefined);
  assert.notEqual(coverText(view('p1')), coverText(view('p2')));
  startPart(state, 3);
  state.page = 'pouch';
  Object.assign(state.players[0], { lock: 'beam', latched: 'hatch' });
  state.players[1].lock = 'bolt';
  assert.equal(view('p1').memory, 'hatch');
  assert.equal(view('p2').memory, undefined);
  for (const memory of [...LOCKS[1], ...LOCKS[3]]) assert.notEqual(coverText({ memory }), coverText({}));
});

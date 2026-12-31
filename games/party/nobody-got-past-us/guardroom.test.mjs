import assert from 'node:assert/strict';
import test from 'node:test';
import { HINT_AT } from './core.mjs';
import { guardInputs } from './guard-crew.mjs';
import { nobodyGotPastUs as game, startPart } from './rules.mjs';

const player = n => ({ id: 'p' + n, name: 'Guard ' + n, look: n });
function enter(count = 1, seed = 'night watch', configure = () => {}) {
  const people = Array.from({ length: count }, (_, n) => player(n));
  const state = game.createRound(people, seed);
  state.kept = {
    locks: { seal: [people[0]], bells: [people.at(-1)] },
    log: ['grey goat', 'fox', 'fire', 'rope', 'white goat'].map((kind, i) => ({
      ...people[i % count], kind, watch: i < 2 ? 1 : 2, place: ['olive', 'well', 'gate', 'rock', 'thorns'][i],
    })),
  };
  configure(state.kept.log);
  startPart(state, 2);
  return Object.assign(state, { stage: 'play', page: null, pages: [], then: null });
}

const phone = (state, n = 0) => game.projectForPhone(state, 'p' + n).guard;
const tv = state => game.projectForTv(state).guard;
function tap(state, n, input) {
  assert.deepEqual(game.normalizeInput(input), input);
  return game.step(state, [{ playerId: 'p' + n, input }]);
}
function until(state, phase, single = false) {
  let turns = 0;
  while (state.stage === 'play' && state.phase !== phase) {
    assert.ok(++turns < 120, 'the crew must be able to finish');
    const inputs = guardInputs(state);
    for (const { input } of inputs) assert.deepEqual(game.normalizeInput(input), input);
    state = game.step(state, single ? inputs.slice(0, 1) : inputs, state.p2.pause || 250);
  }
  if (phase) assert.equal(state.phase, phase);
  else assert.equal(state.then, 'house');
  return state;
}

test('the seals and one altered phrase per record work for every crew size, including after a saved night', () => {
  for (let size = 1; size <= 16; size++) {
    const state = enter(size, 'shift ' + size);
    assert.deepEqual(enter(size, state.seed).p2, state.p2);
    const { rows } = state.p2;
    assert.equal(new Set(rows.map(row => row.sign)).size, rows.length);
    assert.equal(new Set(rows.map(row => row.right)).size, rows.length);
    assert.equal(new Set(tv(state).hands).size, size);
    for (const row of rows) {
      assert.notEqual(row.words[row.word], row.lie);
      assert.ok(row.words.every(word => word && !word.includes('undefined')));
    }
    assert.ok(rows.some(row => row.words.join(' ') === 'First watch Guard 0 led out a grey goat by the olives'));
    assert.ok(rows.some(row => row.words[0] === 'Second watch' && row.words[2] === 'fed the fire'));
    const last = rows.find(row => row.words[0] === 'Last watch');
    assert.equal(last.words[last.word], 'stood guard');
    assert.equal(last.lie, 'fell asleep');
    const joined = until(state, 'oath');
    const resumed = JSON.parse(JSON.stringify(joined));
    assert.deepEqual(until(resumed).p2, until(joined).p2);
  }
});

test('a letter and a number match by the three cuts, and only those two phones see the halves', () => {
  let state = enter(16);
  const views = state.players.map((_, n) => phone(state, n));
  assert.equal(views.length, 16);
  for (const view of views) {
    assert.equal(view.piece.words.length, 2);
    assert.equal(view.peek, undefined);
    assert.equal(view.mate, undefined);
    assert.deepEqual(view.piece.cuts.length, 3);
    const other = views.filter(v => String(v.piece.cuts) === String(view.piece.cuts) && v.hand !== view.hand);
    assert.equal(other.length, 1);
    assert.notEqual(other[0].hand < 8, view.hand < 8);
  }
  const publicView = tv(state);
  const hidden = structuredClone(state);
  for (const row of hidden.p2.rows) { row.words = ['private']; row.sign ^= 7; row.lie = 'private'; }
  hidden.p2.rows.reverse();
  assert.deepEqual(tv(hidden), publicView);
  const { hand } = views[0];
  const other = views.find(view => view.hand >= 8 && String(view.piece.cuts) === String(views[0].piece.cuts)).hand;
  const wrong = other === 8 ? 9 : 8;
  state = tap(state, 0, { kind: 'guardJoin', hand, other });
  assert.equal(tv(state).done, 0, 'cannot join an unseen half');
  state = tap(state, 0, { kind: 'guardTurn', hand, other: wrong });
  state = tap(state, 0, { kind: 'guardJoin', hand, other: wrong });
  assert.match(phone(state).note, /cuts/);
  assert.equal(phone(state, 1).note, '');
  assert.deepEqual(tv(state), publicView);
  state = tap(state, 0, { kind: 'guardTurn', hand, other });
  const stale = { playerId: 'p0', input: { kind: 'guardJoin', hand, other } };
  state = game.step(state, [stale, stale]);
  assert.equal(tv(state).done, 1);
  assert.equal(tv(state).ledger.filter(row => row.words).length, 1);
  for (let n = 0; n < 16; n++) {
    assert.ok(!phone(state, n).free.includes(hand));
    assert.ok(!phone(state, n).free.includes(other));
  }
});

test('one crew member can turn a record over to correct it while the TV withholds the originals', () => {
  let state = until(enter(16), 'oath');
  assert.ok(tv(state).ledger.every(row => row.right && !row.words));
  let { hand, mate, piece, copy } = phone(state);
  const { word } = state.p2.rows[hand];
  state = tap(state, 0, { kind: 'guardInk', hand, word: (word + 1) % 4 });
  assert.match(phone(state).note, /log/);
  state = tap(state, 0, { kind: 'guardTurn', hand: mate, other: 16 });
  const words = [...piece.words, ...phone(state).piece.words];
  assert.equal(words.filter((s, n) => s !== copy[n]).length, 1);
  state = tap(state, 0, { kind: 'guardInk', hand, word });
  assert.equal(tv(state).done, 0, 'late press from the other side');
  state = tap(state, 0, { kind: 'guardInk', hand: mate, word: words.findIndex((s, n) => s !== copy[n]) });
  assert.deepEqual(tv(state).ledger[hand].words, words);
  assert.equal(tv(state).done, 1);
  until(state, null, true);
});

test('a late phone can use the first slip it sees, and all sixteen phones can leave the work to one', () => {
  let state = enter(1);
  for (let n = 1; n < 16; n++) state = game.addPlayer(state, player(n));
  const previous = structuredClone(state);
  const seen = phone(state, 15);
  const other = seen.free.find(n => (n < 8) !== (seen.hand < 8));
  assert.deepEqual(state, previous, 'projections never mutate a live round');
  state = tap(state, 15, { kind: 'guardTurn', hand: seen.hand, other });
  assert.equal(phone(state, 15).other, other);
  assert.equal(state.players.at(-1).inputAt, state.elapsedMs);
  const departures = state.players.slice(0, -1).map(p => ({ playerId: p.id }));
  state = game.step(state, [], 50, { departures });
  assert.equal(state.p2.seats.length, 1);
  assert.equal(game.projectForPhone(state, 'p0'), null);
  until(state);
  until(enter(16), null, true);
});

test('the restored watches alone disprove two claims, even with repeated jobs, posts and names', () => {
  const pairs = new Set(), clocks = new Set();
  for (let i = 0; i < 60; i++) {
    let state = until(enter(i % 4 + 1, 'alibi ' + i, log => {
      if (i % 3 === 0) log[2].kind = log[0].kind;
      if (i % 5 === 0) log[2].place = log[0].place;
    }), 'alibi');
    const { ledger } = tv(state);
    const stamps = ledger.map(row => row.words[0]);
    const note = stamps.find(s => s.includes('No.'));
    clocks.add(note?.split(' ')[0] ?? 'hours');
    assert.ok(stamps.includes('Last watch'));
    if (note) assert.ok(stamps.includes('—'));
    else assert.ok(stamps.includes('First watch') && stamps.includes('Second watch'));
    assert.equal(new Set(phone(state).lines).size, 5);
    assert.equal(tv(state).lines, undefined);
    assert.equal(phone(state).ledger, undefined);
    const inputs = guardInputs(state);
    const { a, b } = inputs[0].input;
    pairs.add(a + ',' + b);
    const lines = phone(state).lines;
    state = game.step(state, inputs);
    assert.equal(tv(state).reveal.length, 2);
    assert.ok(tv(state).reveal.every(text => !lines.includes(text)));
  }
  assert.equal(pairs.size, 10);
  assert.deepEqual(clocks, new Set(['Before', 'After', 'hours']));
});

test('the two votes stay separate across a retry, a saved game and a late packet', () => {
  let state = until(enter(), 'alibi');
  const correct = guardInputs(state)[0].input;
  const [a, b] = [0, 1, 2, 3, 4].filter(n => n !== correct.a && n !== correct.b);
  state = tap(state, 0, { ...correct, kind: 'guardVote' });
  assert.equal(tv(state).count, 0);
  state = tap(state, 0, { kind: 'guardAlibi', a, b });
  assert.equal(tv(state).retry, 1);
  state = tap(state, 0, correct);
  state = game.step(JSON.parse(JSON.stringify(state)), [], 6_000);
  assert.equal(state.phase, 'witness');
  assert.equal(tv(state).retry, 0);
  state = tap(state, 0, correct);
  assert.equal(tv(state).count, 0);
  assert.equal(tv(state).reveal, undefined);
  const old = until(enter(), 'oath');
  delete old.p2.alibi;
  assert.equal(until(old, 'witness').phase, 'witness');
});

test('private votes require agreement by half the speakers, count ties and survive a quiet phone', () => {
  let state = until(enter(3), 'witness');
  const correct = guardInputs(state)[0].input;
  const [a, b] = [0, 1, 2, 3, 4].filter(n => n !== correct.a && n !== correct.b);
  const wrong = { kind: 'guardVote', a, b };
  state = tap(state, 0, { ...wrong, a: b });
  assert.equal(tv(state).count, 0);
  state = tap(state, 0, correct);
  assert.equal(tv(state).count, 1);
  assert.equal(tv(state).lines, undefined);
  assert.equal(tv(state).reveal, undefined);
  assert.equal(phone(state, 1).vote, null);
  state = tap(tap(state, 1, wrong), 2, wrong);
  assert.equal(tv(state).retry, 1);
  assert.equal(tv(state).count, 0);
  assert.equal(phone(state, 0).vote, null);
  state = game.addPlayer(state, player(3));
  state = tap(state, 3, correct);
  assert.equal(phone(state, 3).vote.length, 2);
  state = tap(state, 1, wrong);
  state = game.step(state, [], 11_899);
  assert.equal(tv(state).reveal, undefined);
  state = game.step(state, [], 1);
  assert.match(tv(state).reveal[0], /slept/);
  assert.match(tv(state).reveal[1], /faces/);
  assert.equal(phone(state, 0).lines, undefined);
  assert.equal(game.step(state, [], 6_000).then, 'house');
});

test('leaving with the only vote clears its clock and cannot decide the case', () => {
  let state = until(enter(3), 'witness');
  state = game.step(state, guardInputs(state).slice(0, 1), 6_000);
  assert.equal(tv(state).left, 6);
  state = game.step(state, [], 50, { departures: [{ playerId: 'p0' }] });
  assert.equal(tv(state).left, 0);
  assert.equal(tv(state).count, 0);
  until(state);
});

test('hints escalate privately, count once per step and fit even the longest entries in a phone packet', () => {
  let state = enter(16, 'long names', log => {
    for (const entry of log) entry.name = '👩‍🚀'.repeat(16);
  });
  for (const phase of ['shards', 'oath', 'alibi', 'witness']) {
    state = until(state, phase);
    assert.equal(phone(state).hint, null);
    const hints = new Set();
    for (const threshold of HINT_AT) {
      state = game.step(state, [], threshold - state.p2.thought);
      assert.ok(phone(state).hint);
      hints.add(phone(state).hint);
      assert.equal(tv(state).hint, undefined);
      const previous = state.hinted.length;
      state = tap(tap(state, 0, { kind: 'hint' }), 1, { kind: 'hint' });
      assert.equal(state.hinted.length, previous + 1);
      for (const p of state.players) {
        const packet = JSON.stringify(game.projectForPhone(state, p.id));
        assert.ok(Buffer.byteLength(packet) < game.phoneSnapshotBytes);
      }
    }
    assert.equal(hints.size, 3);
  }
});

test('only bounded, exact inputs reach the table', () => {
  for (const input of [
    { kind: 'guardTurn', hand: 0, other: 16 }, { kind: 'guardJoin', hand: 15, other: 1 },
    { kind: 'guardInk', hand: 4, word: 3 }, { kind: 'guardAlibi', a: 4, b: 0 }, { kind: 'guardVote', a: 4, b: 0 },
  ]) {
    assert.deepEqual(game.normalizeInput(input), input);
    assert.equal(game.normalizeInput({ ...input, extra: true }), null);
    for (const key of Object.keys(input).slice(1)) {
      for (const value of [-1, 0.5, 17, '0', null]) assert.equal(game.normalizeInput({ ...input, [key]: value }), null);
    }
  }
});

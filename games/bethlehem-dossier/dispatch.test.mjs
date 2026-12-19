import test from 'node:test';
import assert from 'node:assert/strict';
import { bethlehemEngine as engine } from './engine.mjs';

const now = 1_800;
const invalid = { code: 'invalid_action' };
const command = (state, body) => engine.normalizeAction({ matchId: state.matchId, phaseId: state.phaseId, ...body });
const apply = (state, actor, body) => engine.apply(state, actor, command(state, body), { now });
const host = (state, action) => apply(state, 'host', { type: 'HOST_COMMAND', action }).state;
const view = (state, playerId) => engine.project(state, playerId ? { role: 'player', playerId } : { role: 'host' }).game;
const clear = (source, answer) => ({ type: 'DISPATCH_CHECK', source, answer });
const accuse = answer => ({ type: 'DISPATCH_ACCUSE', answer });
const mend = ({ packet, slip }, answer) => ({ type: 'DISPATCH_REPAIR', packet, slip, answer });

function start(count, watch = 0, classic = false, legacy = false) {
  let state = engine.create({ roomCode: 'ABCD23', matchId: 'opening' });
  if (!classic) state = host(state, 'TOGGLE_TABLE');
  for (let i = 0; i < watch; i++) state = host(state, 'NEXT_WATCH');
  for (let i = 1; i <= count; i++) state = engine.join(state, 'p' + i, 'Clerk ' + i, now);
  if (legacy) delete state.game.casebookVersion;
  return host(host(state, 'START_GAME'), 'STORY_DISMISS');
}

test('Dispatch damage is fixed when the case opens and leaves classic and old cases intact', () => {
  for (const size of [1, 2, 3, 4, 7, 10, 12, 15]) {
    const state = start(size);
    const work = view(state, 'p1').dispatchWork;
    assert.equal(work.repairs.length, Math.min(10, Math.max(0, size - 2)));
    const joined = engine.join(state, 'p' + (size + 1), 'Newcomer', now + 1);
    assert.deepEqual(view(joined, 'p1').dispatchWork, work);
    assert.deepEqual(view(joined, 'p1').material.dispatches, view(state).material.dispatches);
  }
  const classic = start(3, 0, true);
  assert.equal(view(classic).dispatchWork, undefined);
  assert.throws(() => apply(classic, 'p1', clear('invoice', 'Hadas')), invalid);
  const old = start(4);
  delete old.game.dispatchWork;
  assert.deepEqual(view(old, 'p2').material.dispatches, view(classic).material.dispatches);
  assert.throws(() => apply(old, 'p1', clear('invoice', 'Hadas')), invalid);
});

test('A pre-casebook lobby can repair even a packet shuffled from a different gate', () => {
  for (const watch of [0, 1, 2]) {
    const packets = view(start(1, watch, false, true)).material.dispatches;
    let state = start(12, watch, false, true);
    for (const paper of view(state, 'p1').dispatchWork.repairs) {
      assert.doesNotMatch(paper.text, /undefined/);
      const packet = packets.find(row => row.id === paper.packet);
      const answer = String(packet[paper.field]).replace(' (Night)', '');
      assert.ok(paper.choices.includes(answer));
      state = apply(state, 'p1', mend(paper, answer)).state;
    }
    assert.deepEqual(view(state).material.dispatches, packets);
  }
});

const watches = [
  ['Hadas', 'Shalem', 'Zur', 'Tamar', 'Uri', 'Beersheba Well', 'Hora X'],
  ['Zur', 'Tamar', 'Uri', 'Hadas', 'Shalem', 'Marisa Caves', 'Hora IX'],
  ['Uri', 'Hadas', 'Shalem', 'Zur', 'Tamar', 'Beersheba Well', 'Hora VIII'],
];
for (const [watch, answers] of watches.entries()) {
  test(`Watch ${watch + 1} keeps ten independent repairs and four workshop records across a simultaneous burst`, () => {
    const first = start(16, watch);
    const initial = structuredClone(first);
    const full = view(start(1, watch)).material.dispatches;
    const desk = view(first, 'p3').dispatchWork;
    assert.equal(desk.repairs.length, 10);
    assert.equal(desk.traces.length, 4);
    assert.equal(desk.warning, undefined);
    assert.throws(() => apply(first, 'p1', accuse(answers[4])), invalid);
    let state = first;
    for (const [i, paper] of desk.repairs.entries()) {
      const actor = 'p' + (i + 3);
      const read = s => view(s).material.dispatches.find(p => p.id === paper.packet)[paper.field];
      assert.ok(!read(state));
      const packet = full.find(p => p.id === paper.packet);
      const answer = String(packet[paper.field]).replace(' (Night)', '');
      assert.ok(paper.choices.includes(answer));
      const wrong = apply(state, actor, mend(paper, paper.choices.find(s => s !== answer)));
      assert.equal(wrong.state, state);
      assert.equal(wrong.feedback.playerId, actor);
      assert.equal(wrong.feedback.ok, false);
      const action = command(first, mend(paper, answer));
      assert.equal(engine.canRebaseAction(state, actor, action), true);
      state = engine.apply(state, actor, action, { now }).state;
      assert.equal(read(state), packet[paper.field]);
      assert.equal(view(state, 'p1').dispatchWork.repairs[i].signed.by, 'Clerk ' + (i + 3));
      assert.throws(() => engine.apply(state, 'p2', action, { now }), invalid);
    }
    assert.deepEqual(first, initial);
    assert.deepEqual(view(state).material.dispatches, full);
    for (const [i, trace] of desk.traces.entries()) {
      // The optional case remains open even when Gate and Wax finish early.
      if (i === 2) {
        state = host(host(state, 'ADVANCE_PHASE'), 'STORY_DISMISS');
        assert.equal(state.game.phase, 'ACT_2_DOSSIER');
        state = JSON.parse(JSON.stringify(state));
        assert.deepEqual(view(state, 'p16').material.dispatches, []);
        assert.equal(view(state, 'p16').dispatchWork.traces[0].signed.answer, answers[0]);
      }
      const actor = 'p' + (i + 13);
      const before = state;
      const guess = apply(state, actor, clear(trace.source, answers[4]));
      assert.equal(guess.state, before);
      assert.equal(guess.feedback.playerId, actor);
      const action = clear(trace.source, answers[i]);
      state = apply(state, actor, action).state;
      assert.throws(() => apply(state, 'p3', action), invalid);
    }
    const rejected = apply(state, 'p16', accuse(answers[0]));
    assert.equal(rejected.feedback.ok, false);
    assert.equal(rejected.state, state);
    state = apply(state, 'p16', accuse(answers[4])).state;
    const work = view(state, 'p1').dispatchWork;
    assert.equal(work.forger, answers[4]);
    assert.equal(work.exposedBy, 'Clerk 16');
    assert.ok(work.warning.includes(answers[5]) && work.warning.includes(answers[6]));
    assert.throws(() => apply(state, 'p1', accuse(answers[4])), invalid);
    const reset = engine.apply(state, 'host', command(state, { type: 'HOST_COMMAND', action: 'RESET_ROOM' }),
      { now, matchId: 'new' }).state;
    assert.equal(view(reset).dispatchWork, undefined);
  });
}

test('The dispatch desk rejects fake signatures, actions outside their chapter and unknown records', () => {
  const s = start(4);
  const paper = s.game.dispatchWork.repairs[0];
  const answer = mend(paper, '12');
  for (const body of [
    { ...answer, by: 'A forged credit' }, { ...answer, packet: 'DISP-00' },
    { ...answer, slip: 'receipt' }, { ...answer, answer: 'x'.repeat(33) },
    { ...answer, hands: [{ id: 'gate', gen: 0 }] },
    clear('receipt', 'not enrolled'), clear('prototype', 'Hadas'), accuse(2),
  ]) assert.throws(() => command(s, body), invalid);
  assert.throws(() => apply(s, 'host', answer), invalid);
  assert.throws(() => apply(host(s, 'TOGGLE_PAUSE'), 'p1', answer), invalid);
  const ledgers = host(host(s, 'ADVANCE_PHASE'), 'STORY_DISMISS');
  assert.throws(() => apply(ledgers, 'p1', answer), invalid);
  const rings = host(host(ledgers, 'ADVANCE_PHASE'), 'STORY_DISMISS');
  assert.throws(() => apply(rings, 'p1', clear('invoice', 'Hadas')), invalid);
});

test('Repairs and workshop notes explain only the selected entry and retire when signed', () => {
  for (const [watch, names] of watches.entries()) {
    let state = start(16, watch);
    const help = (stage, tier = 3) => ({ type: 'LOG_HINT_USED', stage, tier });
    const read = stage => {
      for (const tier of [1, 2, 3]) {
        state = apply(state, 'p1', help(stage, tier)).state;
        const messages = view(state, 'p1').material.hints;
        assert.deepEqual(Object.keys(messages), [stage + '-' + tier]);
        assert.doesNotMatch(messages[stage + '-' + tier], /undefined|NaN/);
        assert.deepEqual(view(state, 'p2').material.hints, {});
        if (tier === 3) return messages[stage + '-3'];
      }
    };
    const desk = view(state, 'p1').dispatchWork;
    for (const [i, paper] of desk.repairs.entries()) {
      const printed = read('REPAIR_' + i).split(' · ').at(-1).replace(/( drachmae)?\.$/, '');
      if (paper.field === 'glyph') assert.match(printed, /^(Crescent|(Six|Eight)-pointed star)$/);
      const answer = printed === 'Six-pointed star' ? 'Star-6' : printed === 'Eight-pointed star' ? 'Star-8' : printed;
      assert.ok(paper.choices.includes(answer), paper.packet + ' ' + answer);
      state = apply(state, 'p1', mend(paper, answer)).state;
      assert.deepEqual(view(state, 'p1').material.hints, {});
      assert.throws(() => apply(state, 'p1', help('REPAIR_' + i)), invalid);
    }
    for (const [i, trace] of desk.traces.entries()) {
      assert.throws(() => apply(state, 'p1', help('ACCUSE')), invalid);
      const name = read('TRACE_' + i).match(/^Clear (\w+)\./)[1];
      assert.equal(name, names[i]);
      state = apply(state, 'p1', clear(trace.source, name)).state;
      assert.deepEqual(view(state, 'p1').material.hints, {});
    }
    const name = read('ACCUSE').match(/^Accuse (\w+)\./)[1];
    assert.equal(name, names[4]);
    state = apply(state, 'p1', accuse(name)).state;
    assert.deepEqual(view(state, 'p1').material.hints, {});
  }
});

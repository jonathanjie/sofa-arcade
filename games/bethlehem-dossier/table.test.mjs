import test from 'node:test';
import assert from 'node:assert/strict';
import { bethlehemEngine as engine } from './engine.mjs';

const now = 1_000;
const invalid = { code: 'invalid_action' };
const phones = ['p1', 'p2', 'p3'];

function command(state, body) {
  return engine.normalizeAction({ matchId: state.matchId, phaseId: state.phaseId, ...body });
}
function send(state, actor, body, options = {}) {
  return engine.apply(state, actor, command(state, body), { now, ...options }).state;
}
function host(state, action, options) {
  return send(state, 'host', { type: 'HOST_COMMAND', action }, options);
}
function open(act = 2, watch = 0) {
  let s = engine.create({ matchId: 'first', roomCode: 'ABCD23' });
  for (const id of phones) s = engine.join(s, id, 'Clerk ' + id, now);
  s = host(s, 'TOGGLE_TABLE');
  for (let i = 0; i < watch; i++) s = host(s, 'NEXT_WATCH');
  s = host(host(s, 'START_GAME'), 'STORY_DISMISS');
  if (act === 2) s = host(host(s, 'ADVANCE_PHASE'), 'STORY_DISMISS');
  return s;
}

const ref = (s, id) => ({ id, gen: s.game.table.items[id].gen });
const accept = transferId => ({ type: 'TABLE_ACCEPT', transferId });
const decline = transferId => ({ type: 'TABLE_DECLINE', transferId });
const giveBack = (s, id) => ({ type: 'TABLE_RETURN', ref: ref(s, id) });
const take = (s, actor, id, swap) => send(s, actor, {
  type: 'TABLE_TAKE', ...request(s, actor, id), ...(swap && { swap: ref(s, swap) })
});
const ask = (s, actor, id) => send(s, actor, { type: 'TABLE_ASK', ...request(s, actor, id) });
const offer = (s, to, id) => ({ type: 'TABLE_OFFER', ...request(s, to, id), to });
const phone = (s, playerId) => engine.project(s, { role: 'player', playerId }).game;
const tv = s => engine.project(s, { role: 'host' }).game;
const illuminate = (s, mark) => ({ type: 'TABLE_LIGHT', mark, hands: [ref(s, 'log'), ref(s, 'lamp')] });
const passage = (s, note) => ({ type: 'TABLE_NOTE', note, hands: [ref(s, 'log')] });
const weigh = (s, chest, weight) => ({ type: 'TABLE_WEIGH', chest, weight, hands: [ref(s, 'manifest'), ref(s, 'scales')] });
const share = (s, chest) => ({ type: 'TABLE_SHARE_WEIGHT', chest, hands: [ref(s, 'manifest')] });
const appeal = (release, detain) => ({ type: 'TABLE_APPEAL', release, detain });

function request(s, to, id) {
  const slot = ['gate', 'wax', 'census', 'chart', 'log', 'manifest', 'hours', 'survey', 'tariff', 'witness'].includes(id) ? 'clue' : 'tool';
  return { ref: ref(s, id), destSlotRev: s.game.table.slots[to][slot] };
}

function* permutations(entries) {
  if (!entries.length) yield [];
  for (const entry of entries) {
    for (const rest of permutations(entries.filter(other => other !== entry))) yield [entry, ...rest];
  }
}

test('All 720 deliveries of six simultaneous takes honor first valid claimant and one tool per phone', () => {
  const start = open();
  const before = structuredClone(start);
  const intents = phones.flatMap(actor => ['lamp', 'scales'].map(id => ({
    actor, id, action: command(start, { type: 'TABLE_TAKE', ...request(start, actor, id) })
  })));
  let count = 0;
  for (const order of permutations(intents)) {
    let s = start;
    const winners = new Map();
    for (const { actor, id, action } of order) {
      if (winners.has(id) || [...winners.values()].includes(actor)) {
        assert.equal(engine.canRebaseAction(s, actor, action), false);
        assert.throws(() => engine.apply(s, actor, action, { now }), invalid);
      } else {
        assert.equal(engine.canRebaseAction(s, actor, action), true);
        s = engine.apply(s, actor, action, { now }).state;
        winners.set(id, actor);
      }
    }
    assert.equal(winners.size, 2);
    assert.equal(engine.leases(s).grants.length, 2);
    for (const [id, owner] of winners) {
      assert.equal(s.game.table.items[id].owner, owner);
      assert.equal(s.game.table.items[id].gen, 1);
    }
    count++;
  }
  assert.equal(count, 720);
  assert.deepEqual(start, before);
});

test('Swapping requires an exact outgoing grant and a free target, and leaves the other hand intact', () => {
  let s = take(take(open(), 'p1', 'log'), 'p1', 'lamp');
  const swap = { type: 'TABLE_TAKE', ...request(s, 'p1', 'scales'), swap: ref(s, 'lamp') };
  const before = structuredClone(s);
  assert.throws(() => take(s, 'p1', 'scales'), invalid);
  assert.throws(() => take(s, 'p1', 'scales', 'abacus'), invalid);
  assert.throws(() => send(s, 'p1', { ...swap, swap: { id: 'lamp', gen: 0 } }), invalid);
  const occupied = take(s, 'p2', 'scales');
  assert.throws(() => send(occupied, 'p1', swap), invalid);
  assert.throws(() => take(occupied, 'p1', 'scales', 'lamp'), invalid);
  assert.equal(occupied.game.table.items.lamp.owner, 'p1');
  assert.deepEqual(s, before);
  s = send(s, 'p1', swap);
  assert.equal(s.game.table.items.lamp.owner, null);
  assert.equal(s.game.table.items.scales.owner, 'p1');
  assert.deepEqual(s.game.table.items.log, before.game.table.items.log);
  assert.equal(s.game.table.slots.p1.clue, before.game.table.slots.p1.clue);
});

test('Only the other party may accept a private request, retiring all competitors in the same move', t => {
  t.mock.method(Date, 'now', () => now);
  let s = take(open(), 'p1', 'lamp');
  assert.throws(() => ask(s, 'p1', 'lamp'), invalid);
  assert.throws(() => ask(s, 'p2', 'scales'), invalid);
  assert.throws(() => send(s, 'p2', offer(s, 'p3', 'lamp')), invalid);
  s = ask(s, 'p2', 'lamp');
  assert.throws(() => ask(s, 'p2', 'lamp'), invalid);
  s = ask(s, 'p3', 'lamp');
  const [first, second] = s.game.table.transfers;
  assert.equal(s.game.table.items.lamp.owner, 'p1');
  assert.deepEqual(phone(s, 'p1').table.transfers, [first, second]);
  assert.deepEqual(phone(s, 'p2').table.transfers, [first]);
  assert.deepEqual(phone(s, 'p3').table.transfers, [second]);
  assert.deepEqual(engine.project(s, { role: 'host' }).game.table.transfers, []);
  assert.deepEqual(engine.project(s, { role: 'public' }), {});
  for (const actor of ['p2', 'p3', 'host']) assert.throws(() => send(s, actor, accept(first.id)), invalid);
  assert.throws(() => send(s, 'p3', decline(first.id)), invalid);
  s = send(s, 'p1', accept(first.id));
  assert.deepEqual(s.game.table.transfers, []);
  assert.equal(s.game.table.items.lamp.owner, 'p2');
  assert.throws(() => send(s, 'p1', accept(second.id)), invalid);
  assert.throws(() => send(s, 'p1', accept(first.id)), invalid);
});

test('Offers may be cancelled by either party and expire at the exact 20 second boundary', t => {
  let s = take(open(), 'p1', 'lamp');
  const body = offer(s, 'p2', 'lamp');
  s = send(s, 'p1', body);
  const [{ id, expiresAtMs }] = s.game.table.transfers;
  assert.equal(expiresAtMs, now + 20_000);
  t.mock.method(Date, 'now', () => expiresAtMs);
  assert.deepEqual(phone(s, 'p2').table.transfers, []);
  assert.throws(() => send(s, 'p1', accept(id)), invalid);
  assert.throws(() => send(s, 'p2', accept(id), { now: expiresAtMs }), invalid);
  const accepted = send(s, 'p2', accept(id), { now: expiresAtMs - 1 });
  assert.equal(accepted.game.table.items.lamp.owner, 'p2');
  for (const actor of ['p1', 'p2']) {
    const cancelled = send(s, actor, decline(id));
    assert.equal(cancelled.game.table.items.lamp.owner, 'p1');
    assert.throws(() => send(cancelled, 'p2', accept(id)), invalid);
  }
  const renewed = send(s, 'p1', body, { now: expiresAtMs });
  assert.equal(renewed.game.table.transfers.length, 1);
  assert.notEqual(renewed.game.table.transfers[0].id, id);
  assert.throws(() => send(renewed, 'p2', accept(id), { now: expiresAtMs + 1 }), invalid);
});

test('An offer never reserves the recipient’s hand or survives a fill and empty cycle', () => {
  let s = take(open(), 'p1', 'lamp');
  const body = offer(s, 'p2', 'lamp');
  s = send(s, 'p1', body);
  const [{ id }] = s.game.table.transfers;
  s = take(s, 'p2', 'scales');
  assert.deepEqual(s.game.table.transfers, []);
  assert.throws(() => send(s, 'p1', offer(s, 'p2', 'lamp')), invalid);
  s = send(s, 'p2', giveBack(s, 'scales'));
  assert.throws(() => send(s, 'p2', accept(id)), invalid);
  assert.throws(() => send(s, 'p1', body), invalid);
  assert.equal(s.game.table.items.lamp.owner, 'p1');
});

test('A two-way handoff invalidates a delayed offer and lease even when both original hands are restored', () => {
  let s = take(open(), 'p1', 'lamp');
  const delayed = command(s, offer(s, 'p3', 'lamp'));
  const due = engine.leases(s).grants;
  for (const [from, to] of [['p1', 'p2'], ['p2', 'p1']]) {
    s = send(s, from, offer(s, to, 'lamp'));
    const [{ id }] = s.game.table.transfers;
    s = send(s, to, accept(id));
  }
  assert.equal(s.game.table.items.lamp.owner, 'p1');
  assert.equal(s.game.table.slots.p3.tool, delayed.destSlotRev);
  assert.equal(engine.canRebaseAction(s, 'p1', delayed), false);
  assert.throws(() => send(s, 'p1', delayed), invalid);
  assert.equal(engine.expireLeases(s, due, now), s);
  assert.equal(send(s, 'p1', offer(s, 'p3', 'lamp')).game.table.transfers.length, 1);
});

test('A grant protects returns, host recalls, lease expiry and queued work across a round trip', () => {
  let s = take(take(open(), 'p1', 'log'), 'p1', 'lamp');
  const light = illuminate(s, 'lodging');
  const recall = { type: 'HOST_RECALL', ref: ref(s, 'lamp') };
  const release = giveBack(s, 'lamp');
  const due = engine.leases(s).grants;
  assert.equal(engine.isHostAction(command(s, recall)), true);
  assert.throws(() => send(s, 'p2', release), invalid);
  assert.throws(() => send(s, 'host', release), invalid);
  assert.throws(() => send(s, 'p1', recall), invalid);
  assert.throws(() => send(s, 'p2', light), invalid);
  s = send(s, 'p1', light);
  s = ask(s, 'p2', 'lamp');
  s = send(s, 'host', recall);
  assert.deepEqual(s.game.table.transfers, []);
  s = take(s, 'p1', 'lamp');
  for (const body of [light, release]) assert.throws(() => send(s, 'p1', body), invalid);
  assert.throws(() => send(s, 'host', recall), invalid);
  const marks = phone(s, 'p1').tableWork.marks;
  assert.deepEqual(Object.keys(marks), ['lodging']);
  assert.equal(phone(s, 'p2').tableWork.marks, undefined);
  s = ask(s, 'p2', 'log');
  s = engine.expireLeases(s, [...due, { ...ref(s, 'lamp'), playerId: 'p2' }], now);
  assert.equal(s.game.table.items.lamp.owner, 'p1');
  assert.equal(s.game.table.items.log.owner, null);
  assert.deepEqual(s.game.table.transfers, []);
  assert.equal(phone(s, 'p1').tableWork.marks, undefined);
  s = take(s, 'p2', 'log');
  assert.deepEqual(phone(s, 'p2').tableWork.marks, marks);
});

test('Only the discovered fold follows the log, even when the original reader keeps the lamp', () => {
  let s = take(take(open(), 'p1', 'log'), 'p1', 'lamp');
  const light = illuminate(s, 'customs');
  const pending = illuminate(s, 'lodging');
  const pin = passage(s, 'customs');
  s = send(s, 'p1', light);
  const { marks } = phone(s, 'p1').tableWork;
  assert.match(marks.customs, /gold/i);
  assert.equal(marks.lodging, undefined);
  assert.deepEqual(send(s, 'p1', light), s, 'A second gesture does not advance the page twice');
  s = send(s, 'p1', offer(s, 'p2', 'log'));
  assert.equal(phone(s, 'p2').tableWork.marks, undefined);
  s = send(s, 'p2', accept(s.game.table.transfers[0].id));
  for (const view of [tv(s), phone(s, 'p1'), phone(s, 'p3')]) {
    assert.equal(view.tableWork.marks, undefined);
    assert.equal(JSON.stringify(view).includes(marks.customs), false);
  }
  assert.deepEqual(phone(s, 'p2').tableWork.marks, marks);
  for (const old of [pin, pending]) {
    assert.equal(engine.canRebaseAction(s, 'p1', command(s, old)), false);
    assert.throws(() => send(s, 'p1', old), invalid);
  }
  assert.throws(() => send(s, 'p2', illuminate(s, 'lodging')), invalid);
  assert.throws(() => send(s, 'p2', passage(s, 'lodging')), invalid);
  s = send(s, 'p2', passage(s, 'customs'));
  assert.deepEqual(tv(s).tableWork.notes.customs, { text: marks.customs, by: 'Clerk p2' });
  assert.throws(() => send(s, 'p2', passage(s, 'customs')), invalid);
  s = ask(s, 'p2', 'lamp');
  s = send(s, 'p1', accept(s.game.table.transfers[0].id));
  s = send(s, 'p2', illuminate(s, 'lodging'));
  assert.deepEqual(Object.keys(phone(s, 'p2').tableWork.marks).sort(), ['customs', 'lodging']);
  assert.equal(tv(s).tableWork.notes.lodging, undefined);
});

test('A pre-appeal save with a lit lamp restores both private passages without relighting them', () => {
  let s = take(open(), 'p1', 'log');
  s.game.tableWork = { lit: true, measured: {}, notes: {} };
  assert.equal(tv(s).tableWork.marks, undefined);
  assert.equal(phone(s, 'p2').tableWork.marks, undefined);
  const { marks } = phone(s, 'p1').tableWork;
  for (const note of ['lodging', 'customs']) {
    assert.ok(marks[note]);
    s = send(s, 'p1', passage(s, note));
    assert.equal(phone(s, 'p2').tableWork.notes[note].text, marks[note]);
  }
});

test('A kick clears both grants and pending requests without giving a replacement old permissions', () => {
  let s = take(take(open(), 'p1', 'log'), 'p1', 'lamp');
  s = take(s, 'p3', 'chart');
  const oldOffer = offer(s, 'p2', 'chart');
  s = send(s, 'p3', oldOffer);
  s = ask(s, 'p2', 'lamp');
  const [{ id }] = s.game.table.transfers;
  s = send(s, 'host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p2' });
  assert.deepEqual(s.game.table.transfers, []);
  assert.equal(s.game.table.slots.p2, undefined);
  s = engine.join(s, 'p2', 'New clerk', now);
  assert.throws(() => send(s, 'p3', oldOffer), invalid);
  assert.throws(() => send(s, 'p2', accept(id)), invalid);
  s = ask(s, 'p2', 'lamp');
  const queued = command(s, { type: 'TABLE_TAKE', ...request(s, 'p1', 'scales'), swap: ref(s, 'lamp') });
  s = send(s, 'host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p1' });
  assert.deepEqual(s.game.table.transfers, []);
  assert.deepEqual(engine.leases(s).grants, [{ ...ref(s, 'chart'), playerId: 'p3' }]);
  assert.throws(() => send(s, 'p1', queued), invalid);
});

test('Pause and story cancel proposals and suspend expiry, then changing chapter retires both items', () => {
  const initial = take(take(open(), 'p1', 'log'), 'p1', 'lamp');
  const due = engine.leases(initial).grants;
  for (const [begin, end] of [['TOGGLE_PAUSE', 'TOGGLE_PAUSE'], ['REPLAY_STORY', 'STORY_DISMISS']]) {
    const pending = ask(initial, 'p2', 'lamp');
    const [{ id }] = pending.game.table.transfers;
    const blocked = host(pending, begin);
    assert.equal(engine.leases(blocked).suspended, true);
    assert.deepEqual(blocked.game.table.transfers, []);
    assert.throws(() => send(blocked, 'p1', giveBack(blocked, 'lamp')), invalid);
    const resumed = host(engine.expireLeases(blocked, due, now), end);
    assert.deepEqual(engine.leases(resumed), { suspended: false, grants: due });
    assert.throws(() => send(resumed, 'p1', accept(id)), invalid);
  }
  const next = host(host(initial, 'ADVANCE_PHASE'), 'STORY_DISMISS');
  assert.deepEqual(engine.leases(next).grants, []);
  assert.throws(() => take(next, 'p1', 'lamp'), invalid);
  assert.equal(take(next, 'p1', 'ring0').game.table.items.ring0.owner, 'p1');
});

test('Filing a report retires its slip, preserves authorship through replacement and clears on reset', () => {
  let s = take(open(1), 'p1', 'gate');
  const old = command(s, giveBack(s, 'gate'));
  s = ask(s, 'p2', 'gate');
  s = send(s, 'p1', { type: 'SUBMIT_ACT1', slip: 'gate', hands: [ref(s, 'gate')], dispatchIds: ['DISP-53', 'DISP-68'] });
  assert.deepEqual(engine.leases(s).grants, []);
  assert.deepEqual(s.game.table.transfers, []);
  assert.throws(() => take(s, 'p1', 'gate'), invalid);
  s = send(s, 'host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p1' });
  s = engine.join(s, 'p1', 'Replacement', now);
  assert.equal(s.game.reportAuthors.gate, 'Clerk p1');
  s = ask(take(s, 'p3', 'wax'), 'p2', 'wax');
  const fresh = host(s, 'RESET_ROOM', { matchId: 'second' });
  assert.deepEqual(fresh.game.players, s.game.players);
  assert.deepEqual(engine.leases(fresh).grants, []);
  assert.deepEqual(fresh.game.table.transfers, []);
  assert.equal(fresh.game.reportAuthors?.gate, undefined);
  assert.equal(engine.canRebaseAction(fresh, 'p1', old), false);
  assert.throws(() => send(fresh, 'p1', old), { code: 'stale_match' });
});

test('Normalization rejects forged authority, malformed grants and illegal swaps with a stable retry key', () => {
  const s = open();
  const raw = { type: 'TABLE_TAKE', ...request(s, 'p1', 'lamp') };
  for (const fields of [
    { playerId: 'p1' }, { force: true }, { hands: [] }, { destSlotRev: -1 }, { destSlotRev: 2.5 },
    { ref: null }, { ref: { id: '__proto__', gen: 1 } }, { ref: { ...raw.ref, owner: 'p1' } },
    { ref: { id: 'lamp', gen: Number.MAX_SAFE_INTEGER + 1 } }, { ref: { id: 'lamp', gen: '0' } },
    { swap: ref(s, 'lamp') }, { swap: ref(s, 'log') }, { type: 'TABLE_OFFER', to: 'p17' }
  ]) assert.throws(() => command(s, { ...raw, ...fields }), invalid);
  assert.throws(() => command(s, accept(0)), invalid);
  const reordered = { destSlotRev: raw.destSlotRev, ref: { gen: 0, id: 'lamp' }, type: raw.type };
  assert.equal(engine.actionKey(command(s, raw)), engine.actionKey(command(s, reordered)));
});

test('A phone names the mark, chest or pair only, never the text, weight or author', () => {
  const s = open();
  const correct = appeal('CHEST-1', 'CHEST-5');
  for (const body of [
    { type: 'TABLE_LIGHT' }, illuminate(s, 'both'), illuminate(s, '__proto__'),
    { ...illuminate(s, 'customs'), text: 'Forged' },
    share(s, 'CHEST-7'), { ...share(s, 'CHEST-1'), gross: 22 },
    { ...correct, by: 'Forger' }, { ...correct, hands: [ref(s, 'log')] },
    appeal('CHEST-1', ' chest-1 '), appeal('CHEST-1', null), appeal(['CHEST-1'], 'CHEST-5')
  ]) assert.throws(() => command(s, body), invalid);
  const key = body => engine.actionKey(command(s, body));
  assert.equal(key(correct), key({ detain: 'chest-5', type: 'TABLE_APPEAL', release: ' CHEST-1' }));
  assert.notEqual(key(correct), key(appeal('CHEST-5', 'CHEST-1')));
  assert.notEqual(key(illuminate(s, 'customs')), key(illuminate(s, 'lodging')));
});

test('Packet faces are public, but only the current holder can read inside a shared slip', () => {
  const s = take(take(open(1), 'p1', 'gate'), 'p2', 'wax');
  const a = phone(s, 'p1').material;
  const b = phone(s, 'p2').material;
  const free = phone(s, 'p3').material;
  assert.equal(a.dispatches.length, 5);
  assert.deepEqual(a.dispatches, free.dispatches);
  assert.equal(a.book.slip.gate, 'Fish Gate');
  assert.equal(a.book.slip.glyph, '');
  assert.equal(b.book.slip.gate, '');
  assert.equal(b.book.slip.glyph, 'Star-8');
  assert.deepEqual(free.book.slip, { gate: '', hour: '', weight: 0, wax: '', glyph: '' });
  assert.deepEqual(engine.project(s, { role: 'host' }).game.material.book.slip, free.book.slip);
  assert.deepEqual(phone(send(s, 'p1', giveBack(s, 'gate')), 'p1').material.book.slip, free.book.slip);
});

test('Handing off a ledger moves private readings, preserves public pins and rejects the old hand', () => {
  let s = take(take(open(), 'p1', 'manifest'), 'p1', 'scales');
  const hands = [ref(s, 'manifest'), ref(s, 'scales')];
  const weighing = { type: 'TABLE_WEIGH', chest: 'CHEST-5', weight: 19, hands };
  s = send(s, 'p1', weighing);
  s = take(s, 'p2', 'tariff');
  s = send(s, 'p2', { type: 'TABLE_NOTE', note: 'tariff', hands: [ref(s, 'tariff')] });
  s = send(s, 'p2', giveBack(s, 'tariff'));
  const before = phone(s, 'p1');
  const observer = phone(s, 'p3');
  assert.equal(before.tableWork.measured['CHEST-5'], 19);
  assert.deepEqual(observer.tableWork.measured, {});
  assert.equal(observer.material.book.chests.every(c => !c.gross && !c.seal), true);
  assert.deepEqual(observer.material.book.census, []);
  assert.deepEqual(observer.tableWork.notes.tariff, before.tableWork.notes.tariff);
  const row = before.material.book.chests.find(c => c.id === 'CHEST-5');
  row.gross = 999;
  s = ask(s, 'p2', 'manifest');
  s = send(s, 'p1', accept(s.game.table.transfers[0].id));
  assert.deepEqual(phone(s, 'p1').tableWork.measured, {});
  assert.deepEqual(phone(s, 'p2').tableWork.measured, { 'CHEST-5': 19 });
  assert.equal(phone(s, 'p2').material.book.chests.find(c => c.id === 'CHEST-5').gross, 0);
  assert.throws(() => send(s, 'p1', weighing), invalid);
  s = ask(s, 'p2', 'scales');
  s = send(s, 'p1', accept(s.game.table.transfers[0].id));
  s = send(s, 'p2', { type: 'PIN_FINDING', tray: 'D', code: 'F-13', evidence: 19,
    hands: [ref(s, 'manifest'), ref(s, 'scales')] });
  assert.equal(phone(s, 'p3').pinnedFindings.D.evidence, 19);
});

test('The new manifest holder can sign a verified reading without the scales but cannot sign an unweighed chest', () => {
  let s = take(take(open(), 'p1', 'manifest'), 'p1', 'scales');
  const delayed = share(s, 'CHEST-1');
  assert.throws(() => send(s, 'p1', delayed), invalid);
  s = send(s, 'p1', weigh(s, 'CHEST-1', 24));
  s = send(s, 'p1', weigh(s, 'CHEST-5', 19));
  s = ask(s, 'p2', 'manifest');
  s = send(s, 'p1', accept(s.game.table.transfers[0].id));
  assert.equal(engine.canRebaseAction(s, 'p1', command(s, delayed)), false);
  assert.throws(() => send(s, 'p1', delayed), invalid);
  assert.throws(() => send(s, 'p2', delayed), invalid);
  assert.throws(() => send(s, 'p2', share(s, 'CHEST-2')), invalid);
  assert.equal(tv(s).tableWork.weighings?.['CHEST-1'], undefined);
  s = send(s, 'p2', share(s, 'CHEST-1'));
  assert.throws(() => send(s, 'p2', share(s, 'CHEST-1')), invalid);
  s = send(s, 'p2', giveBack(s, 'manifest'));
  for (const view of [tv(s), ...phones.map(id => phone(s, id))]) {
    assert.deepEqual(view.tableWork.measured, {});
    assert.deepEqual(view.tableWork.weighings, {
      'CHEST-1': { id: 'CHEST-1', seal: 'G-18', category: 'Gold', net: 18, gross: 24, by: 'Clerk p2' }
    });
    assert.equal(JSON.stringify(view).includes('F-13'), false);
  }
});

test('An appeal needs both signed weights and a published rule, and remains optional through phase changes', () => {
  let s = take(take(open(), 'p1', 'manifest'), 'p1', 'scales');
  s = take(take(s, 'p2', 'log'), 'p2', 'lamp');
  s = send(s, 'p2', illuminate(s, 'customs'));
  s = send(s, 'p1', weigh(s, 'CHEST-1', 24));
  s = send(s, 'p1', weigh(s, 'CHEST-5', 19));
  const verdict = command(s, appeal('CHEST-1', 'CHEST-5'));
  const published = send(s, 'p2', passage(s, 'customs'));
  for (const only of ['CHEST-1', 'CHEST-5']) {
    const partial = send(published, 'p1', share(published, only));
    assert.throws(() => send(partial, 'p3', verdict), invalid);
    s = send(s, 'p1', share(s, only));
  }
  assert.throws(() => send(s, 'p3', verdict), invalid);
  s = send(s, 'p2', passage(s, 'customs'));
  assert.throws(() => send(s, 'host', verdict), invalid);
  const cipher = host(host(s, 'ADVANCE_PHASE'), 'STORY_DISMISS');
  assert.throws(() => send(cipher, 'p3', verdict), { code: 'stale_phase' });
  const late = send(cipher, 'p3', appeal('CHEST-1', 'CHEST-5'));
  assert.equal(late.game.phase, 'TWIST_CIPHER');
  assert.equal(late.game.tableWork.appeal.by, 'Clerk p3');
  assert.throws(() => send(cipher, 'p3', { type: 'TABLE_REGISTER', edition: 'dusk' }), invalid);
  const won = send(s, 'p3', verdict);
  assert.equal(engine.canRebaseAction(won, 'p1', verdict), false);
  assert.throws(() => send(won, 'p1', verdict), invalid);
  const fresh = host(won, 'RESET_ROOM', { matchId: 'next' });
  assert.deepEqual(fresh.game.tableWork, { measured: {}, notes: {} });
  assert.throws(() => send(fresh, 'p3', verdict), { code: 'stale_match' });
});

test('Both gold porters have a defense in each watch, with no penalty or leaked feedback for other pairings', () => {
  for (const [watch, suspect] of ['CHEST-5', 'CHEST-6', 'CHEST-2'].entries()) {
    let s = take(take(open(2, watch), 'p1', 'manifest'), 'p1', 'scales');
    s = take(take(s, 'p2', 'log'), 'p2', 'lamp');
    s = send(s, 'p2', illuminate(s, 'customs'));
    s = send(s, 'p2', passage(s, 'customs'));
    const { chests, edition } = phone(s, 'p1').material.book;
    assert.equal(edition, watch);
    assert.equal(chests.length, 6);
    for (const { id, gross } of chests) {
      s = send(s, 'p1', weigh(s, id, gross));
      s = send(s, 'p1', share(s, id));
    }
    const before = structuredClone(s);
    // Try all 15 pairs in both directions from the same point, without holding any items.
    for (const { id: release } of chests) {
      for (const { id: detain } of chests) {
        if (release === detain) continue;
        const action = command(s, appeal(release, detain));
        const { state, feedback } = engine.apply(s, 'p3', action, { now });
        if (detain === suspect && ['CHEST-1', 'CHEST-4'].includes(release)) {
          const expected = { release, detain, by: 'Clerk p3' };
          assert.deepEqual(tv(state).tableWork.appeal, expected);
          assert.deepEqual(phone(state, 'p1').tableWork.appeal, expected);
          assert.deepEqual(state.game.pinnedFindings, before.game.pinnedFindings);
        } else {
          assert.equal(feedback.playerId, 'p3');
          assert.equal(feedback.ok, false);
          assert.deepEqual(state, before);
        }
      }
    }
    assert.deepEqual(s, before);
  }
});

test('Loose references can be read independently of four occupied desks and are private until pinned', () => {
  let s = open();
  for (let n = 4; n <= 12; n++) s = engine.join(s, 'p' + n, 'Clerk ' + n, now);
  const objects = ['census', 'chart', 'log', 'manifest', 'abacus', 'astrolabe', 'lamp', 'scales',
    'survey', 'tariff', 'hours', 'witness'];
  for (const [i, id] of objects.entries()) s = take(s, 'p' + (i + 1), id);
  assert.equal(engine.leases(s).grants.length, 12);
  assert.equal(phone(s, 'p1').material.book.survey, 0);
  assert.equal(phone(s, 'p4').material.book.rate, 0);
  assert.equal(phone(s, 'p9').material.book.survey, 195);
  assert.equal(phone(s, 'p10').material.book.rate, 4);
  for (const [i, note] of objects.slice(8).entries()) {
    const pin = { type: 'TABLE_NOTE', note, hands: [ref(s, note)] };
    assert.throws(() => send(s, 'p' + (i + 1), pin), invalid);
    s = send(s, 'p' + (i + 9), pin);
    assert.equal(phone(s, 'p1').tableWork.notes[note].by, 'Clerk ' + (i + 9));
  }
});

test('Hint content follows a desk or instrument and opening it needs a live hand', () => {
  let s = take(take(open(), 'p1', 'scales'), 'p2', 'manifest');
  const hint = { type: 'LOG_HINT_USED', stage: 'TRAY_D', tier: 3 };
  const action = { ...hint, hands: [ref(s, 'scales')] };
  assert.throws(() => send(s, 'p1', hint), invalid);
  assert.throws(() => send(s, 'p2', action), invalid);
  assert.throws(() => send(s, 'p1', { ...action, stage: 'TRAY_C' }), invalid);
  s = send(s, 'p1', action);
  assert.match(phone(s, 'p1').material.hints['TRAY_D-3'], /F-13/);
  assert.deepEqual(phone(s, 'p2').material.hints, {});
  const other = { ...hint, tier: 1, hands: [ref(s, 'manifest')] };
  s = send(s, 'p2', other);
  assert.deepEqual(Object.keys(phone(s, 'p2').material.hints), ['TRAY_D-1']);
  assert.match(phone(s, 'p1').material.hints['TRAY_D-3'], /F-13/);
  assert.deepEqual(tv(s).material.hints, {});
  assert.equal(s.game.hintsUsedCount, 2);
  s = take(send(s, 'p1', giveBack(s, 'scales')), 'p1', 'scales');
  assert.deepEqual(phone(s, 'p1').material.hints, {});
  assert.throws(() => send(s, 'p1', action), invalid);
  // A delayed request was signed on the scales. Picking up the page in
  // the meantime must not move that reading to a different hand.
  s = take(send(s, 'p2', giveBack(s, 'manifest')), 'p1', 'manifest');
  const sign = { ...hint, hands: [ref(s, 'scales')] };
  s = send(s, 'p1', sign);
  assert.match(phone(s, 'p1').material.hints['TRAY_D-3'], /F-13/);
  assert.deepEqual(phone(s, 'p2').material.hints, {});
  s = send(s, 'p1', giveBack(s, 'scales'));
  assert.deepEqual(phone(s, 'p1').material.hints, {});
  assert.equal(s.game.hintsUsedCount, 2);
});

test('A delayed host removal cannot vacate a replacement in the same seat', () => {
  let s = open();
  const remove = { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p1', targetJoinedAt: s.game.players.p1.joinedAt };
  s = send(s, 'host', remove);
  s = engine.join(s, 'p1', 'New clerk', now + 1);
  assert.throws(() => send(s, 'host', remove), invalid);
});

const tools = { A: 'abacus', B: 'astrolabe', C: 'lamp', D: 'scales' };
const pages = { A: 'census', B: 'chart', C: 'log', D: 'manifest' };
const reading = (s, tray, evidence, chest) => ({
  type: 'TABLE_READING', tray, evidence, ...(chest && { chest }), hands: [ref(s, tools[tray])]
});
const file = (s, tray, code, evidence) => ({
  type: 'PIN_FINDING', tray, code, evidence, hands: [ref(s, pages[tray])]
});

test('Sixteen independent contributions complete the four ledgers without moving a single item, on every watch', () => {
  const cases = [
    { A: ['F-47', 4], B: ['B-31', 105], C: ['CAVE-06', 8], D: ['F-13', 19, 'CHEST-5'] },
    { A: ['F-58', 3], B: ['B-38', 120], C: ['CAVE-04', 7], D: ['M-12', 18, 'CHEST-6'] },
    { A: ['F-63', 6], B: ['B-24', 90], C: ['CAVE-02', 6], D: ['F-14', 20, 'CHEST-2'] }
  ];
  for (const [watch, entries] of cases.entries()) {
    let s = open(2, watch);
    const slips = ['survey', 'tariff', 'hours', 'witness'];
    for (let n = 4; n <= 16; n++) s = engine.join(s, 'p' + n, 'Clerk p' + n, now);
    const objects = [...Object.values(pages), ...Object.values(tools), ...slips];
    for (const [i, id] of objects.entries()) s = take(s, 'p' + (i + 1), id);
    const grants = engine.leases(s).grants;
    for (const [i, note] of slips.entries()) {
      s = send(s, 'p' + (i + 9), { type: 'TABLE_NOTE', note, hands: [ref(s, note)] });
    }
    s = send(s, 'p13', { type: 'TABLE_CENSUS', folio: 'F-24' });
    s = send(s, 'p14', { type: 'TABLE_REGISTER', edition: watch === 1 ? 'dawn' : 'dusk' });
    s = send(s, 'p15', { type: 'TABLE_FLASH', hour: entries.C[1] - 1 });
    s = send(s, 'p7', { type: 'TABLE_LIGHT', mark: 'customs', hands: [ref(s, 'lamp')] });
    assert.deepEqual(phone(s, 'p7').tableWork.litMarks, ['customs']);
    assert.equal(phone(s, 'p7').tableWork.marks, undefined);
    assert.equal(tv(s).tableWork.litMarks, undefined);
    assert.match(phone(s, 'p3').tableWork.marks.customs, /gold/i);
    s = send(s, 'p3', passage(s, 'customs'));
    s = send(s, 'p6', { type: 'SET_ASTROLABE_ROTATION', rotationDeg: entries.B[1] - 30, hands: [ref(s, 'astrolabe')] });
    const actions = Object.entries(entries).map(([tray, [, value, chest]]) =>
      command(s, reading(s, tray, value, chest)));
    for (const [i, action] of actions.entries()) {
      const actor = 'p' + (i + 5);
      assert.equal(engine.canRebaseAction(s, actor, action), true);
      s = send(s, actor, action);
    }
    assert.equal(tv(s).projectedBearingDeg, entries.B[1]);
    s = send(s, 'p6', { type: 'STEP_ASTROLABE', step: 1, hands: [ref(s, 'astrolabe')] });
    assert.notEqual(s.game.astrolabeRotationDeg + 30, entries.B[1]);
    s = send(s, 'p8', reading(s, 'D', 24, 'CHEST-1'));
    for (const chest of ['CHEST-1', entries.D[2]]) s = send(s, 'p4', share(s, chest));
    s = send(s, 'p16', appeal('CHEST-1', entries.D[2]));
    const work = tv(s).tableWork;
    assert.deepEqual([work.census.by, work.register.by, work.flash.by, work.appeal.by],
      ['Clerk p13', 'Clerk p14', 'Clerk p15', 'Clerk p16']);
    assert.deepEqual(engine.leases(s).grants, grants);
    s = JSON.parse(JSON.stringify(s));
    for (const [i, [tray, [code, value]]] of Object.entries(entries).entries()) {
      s = send(s, 'p' + (i + 1), file(s, tray, code, value));
      const finding = tv(s).pinnedFindings[tray];
      assert.equal(finding.pinnedBy, 'Clerk p' + (i + 1));
      assert.equal(finding.readBy, 'Clerk p' + (i + 5));
    }
    assert.equal(s.game.phase, 'TWIST_CIPHER');
    assert.deepEqual(engine.leases(s).grants, []);
    const reset = host(s, 'RESET_ROOM', { matchId: 'next' });
    assert.deepEqual(reset.game.tableWork, { measured: {}, notes: {} });
    assert.throws(() => send(reset, 'p5', actions[0]), { code: 'stale_match' });
  }
});

test('Private measurements cannot be filed from a page alone. Signed readings survive handoffs without changing credit', () => {
  let s = take(take(open(), 'p1', 'abacus'), 'p1', 'census');
  const pair = [ref(s, 'census'), ref(s, 'abacus')];
  s = send(s, 'p1', { type: 'TABLE_RATE', rate: 4, hands: pair });
  const privatePin = command(s, { ...file(s, 'A', 'F-47', 4), hands: pair });
  s = send(s, 'p1', offer(s, 'p2', 'abacus'));
  s = send(s, 'p2', accept(s.game.table.transfers[0].id));
  assert.equal(phone(s, 'p2').tableWork.rate, undefined);
  assert.throws(() => send(s, 'p1', file(s, 'A', 'F-47', 4)), invalid);
  const signed = command(s, reading(s, 'A', 4));
  assert.throws(() => send(s, 'p1', signed), invalid);
  s = send(s, 'p2', signed);
  assert.equal(engine.canRebaseAction(s, 'p1', privatePin), false);
  assert.throws(() => send(s, 'p1', privatePin), invalid);
  const oldPage = command(s, file(s, 'A', 'F-47', 4));
  for (const [actor, id] of [['p2', 'abacus'], ['p1', 'census']]) {
    s = send(s, actor, giveBack(s, id));
    s = take(s, actor, id);
  }
  for (const [actor, stale] of [['p2', signed], ['p1', oldPage]]) {
    assert.equal(engine.canRebaseAction(s, actor, stale), false);
    assert.throws(() => send(s, actor, stale), invalid);
  }
  s = send(s, 'host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p2' });
  s = take(s, 'p3', 'abacus');
  s = send(s, 'p3', reading(s, 'A', 4));
  s = send(s, 'p3', reading(s, 'A', 6));
  assert.deepEqual(tv(s).tableWork.readings, [
    { tray: 'A', evidence: 4, by: 'Clerk p2' },
    { tray: 'A', evidence: 6, by: 'Clerk p3' }
  ]);
  assert.throws(() => send(s, 'p1', file(s, 'A', 'F-47', 3)), invalid);
  const wrong = send(s, 'p1', file(s, 'A', 'F-47', 6));
  assert.equal(wrong.attempts.A.count, 1);
  assert.equal(wrong.game.pinnedFindings.A, undefined);
  assert.equal(send(wrong, 'p1', file(wrong, 'A', 'F-47', 4)).game.pinnedFindings.A.readBy, 'Clerk p2');
});

test('Only the live astrolabe can sign, and a later turn does not invalidate the saved sighting', () => {
  let s = take(take(open(), 'p1', 'astrolabe'), 'p2', 'chart');
  const delayed = command(s, reading(s, 'B', 30));
  const rotate = { type: 'SET_ASTROLABE_ROTATION', rotationDeg: 75, hands: [ref(s, 'astrolabe')] };
  s = send(s, 'p1', rotate);
  assert.throws(() => send(s, 'p1', delayed), invalid);
  assert.throws(() => send(s, 'p2', file(s, 'B', 'B-31', 105)), invalid);
  const current = command(s, reading(s, 'B', 105));
  s = send(s, 'p1', current);
  s = send(s, 'p1', { ...rotate, rotationDeg: 60 });
  s = send(s, 'p1', reading(s, 'B', 90));
  s = take(send(s, 'p1', giveBack(s, 'astrolabe')), 'p2', 'astrolabe');
  assert.equal(engine.canRebaseAction(s, 'p1', current), false);
  assert.throws(() => send(s, 'p1', current), invalid);
  assert.throws(() => send(s, 'p2', current), invalid);
  const hands = [ref(s, 'chart'), ref(s, 'astrolabe')];
  s = send(s, 'p2', { ...file(s, 'B', 'B-31', 105), hands });
  assert.equal(tv(s).pinnedFindings.B.readBy, 'Clerk p1');
  assert.equal(s.game.astrolabeRotationDeg, 60);
});

test('A scales signature discloses the weight alone and cannot stand for another chest of equal weight', () => {
  let s = take(take(open(), 'p1', 'scales'), 'p2', 'manifest');
  const operator = phone(s, 'p1').material;
  assert.deepEqual(operator.scales.find(c => c.id === 'CHEST-5'), { id: 'CHEST-5', gross: 19 });
  assert.equal(operator.book.chests.every(c => !c.gross && !c.seal), true);
  assert.equal(phone(s, 'p3').material.scales, undefined);
  assert.equal(tv(s).material.scales, undefined);
  assert.throws(() => send(s, 'p1', reading(s, 'D', 20, 'CHEST-6')), invalid);
  s = send(s, 'p1', reading(s, 'D', 19, 'CHEST-6'));
  assert.deepEqual(tv(s).tableWork.readings, [{ tray: 'D', evidence: 19, chest: 'CHEST-6', by: 'Clerk p1' }]);
  assert.deepEqual(phone(s, 'p2').tableWork.measured, { 'CHEST-6': 19 });
  assert.throws(() => send(s, 'p2', file(s, 'D', 'F-13', 19)), invalid);
  assert.throws(() => send(s, 'p2', share(s, 'CHEST-5')), invalid);
  s = send(s, 'p1', reading(s, 'D', 19, 'CHEST-5'));
  s = send(s, 'p2', file(s, 'D', 'F-13', 19));
  assert.equal(tv(s).pinnedFindings.D.readBy, 'Clerk p1');
  s = send(s, 'p1', reading(s, 'D', 24, 'CHEST-1'));
  assert.equal(phone(s, 'p2').tableWork.measured['CHEST-1'], 24);
});

test('Public cross-checks accept no forged author, refuse hidden sources and preserve the first valid signature', () => {
  let s = open();
  const flash = { type: 'TABLE_FLASH', hour: 7 };
  const register = { type: 'TABLE_REGISTER', edition: 'dusk' };
  const census = { type: 'TABLE_CENSUS', folio: 'F-24' };
  const a = reading(s, 'A', 4);
  const d = reading(s, 'D', 19, 'CHEST-5');
  for (const body of [
    { ...a, by: 'Other' }, { ...a, hands: [ref(s, 'census')] }, { ...a, chest: 'CHEST-1' },
    { ...a, tray: 'Z' }, { ...a, evidence: 13 }, { ...a, evidence: 4.5 },
    reading(s, 'B', 360), reading(s, 'C', 0), reading(s, 'D', 19), { ...d, chest: 'CHEST-7' },
    { ...register, edition: '__proto__' }, { ...flash, hour: '7' }, { ...census, folio: 'F-63' }
  ]) assert.throws(() => command(s, body), invalid);
  assert.equal(engine.actionKey(command(s, d)), engine.actionKey(command(s, { ...d, chest: ' chest-5 ' })));
  for (const note of ['hours', 'witness']) {
    assert.throws(() => send(s, 'p1', flash), invalid);
    s = take(s, 'p2', note);
    s = send(s, 'p2', { type: 'TABLE_NOTE', note, hands: [ref(s, note)] });
    s = send(s, 'p2', giveBack(s, note));
  }
  for (const wrong of [{ ...flash, hour: 8 }, { ...register, edition: 'dawn' }, { ...census, folio: 'F-47' }]) {
    const failed = engine.apply(s, 'p1', command(s, wrong), { now });
    assert.deepEqual(failed.state, s);
    assert.equal(failed.feedback.ok, false);
    assert.equal(failed.feedback.playerId, 'p1');
  }
  for (const body of [flash, register, census]) {
    s = send(s, 'p1', body);
    assert.throws(() => send(s, 'p2', body), invalid);
  }
  assert.deepEqual(tv(s).tableWork.flash, { hour: 7, by: 'Clerk p1' });
});

test('Shared side cases use tonight’s evidence and wait for signed notes before revealing a verdict', () => {
  for (const [watch, stamp] of ['F-13', 'M-12', 'F-14'].entries()) {
    let s = open(2, watch);
    function read(stage, actor = 'p3', item) {
      const hints = [];
      for (const tier of [1, 2, 3]) {
        const body = { type: 'LOG_HINT_USED', stage, tier, ...(item && { hands: [ref(s, item)] }) };
        s = send(s, actor, body);
        const messages = phone(s, actor).material.hints;
        assert.deepEqual(Object.keys(messages), [stage + '-' + tier]);
        assert.doesNotMatch(messages[stage + '-' + tier], /undefined|NaN/);
        hints.push(messages[stage + '-' + tier]);
      }
      assert.equal(new Set(hints).size, 3);
      assert.deepEqual(tv(s).material.hints, {});
      return hints[2];
    }
    const roll = read('GUILD').match(/F-\d+/)[0];
    s = send(s, 'p3', { type: 'TABLE_CENSUS', folio: roll });
    assert.equal(s.game.tableWork.census.folio, roll);
    const register = read('OIL').match(/dusk|dawn/)[0];
    s = send(s, 'p3', { type: 'TABLE_REGISTER', edition: register });
    assert.equal(s.game.tableWork.register.edition, register);
    const expectedHour = ['VII', 'VI', 'V'][watch];
    for (const item of ['hours', 'witness', 'tariff', 'survey']) {
      if (item === 'hours' || item === 'witness') assert.doesNotMatch(read('FLASH'), /Hora/);
      s = take(s, 'p1', item);
      const text = read(item.toUpperCase(), 'p1', item);
      if (item === 'hours' || item === 'witness') assert.ok(text.includes('= Hora ' + expectedHour + '.'));
      s = send(s, 'p1', { type: 'TABLE_NOTE', note: item, hands: [ref(s, item)] });
      s = send(s, 'p1', giveBack(s, item));
    }
    assert.ok(read('FLASH').includes('Mark Hora ' + expectedHour));
    s = send(s, 'p3', { type: 'TABLE_FLASH', hour: 7 - watch });
    assert.equal(s.game.tableWork.flash.hour, 7 - watch);
    assert.deepEqual(phone(s, 'p3').material.hints, {});
    assert.doesNotMatch(read('APPEAL'), /Release|Detain/);
    s = take(take(s, 'p2', 'log'), 'p2', 'lamp');
    assert.match(read('LAMP', 'p2', 'lamp'), /door.*knot/i);
    assert.match(read('TRAY_C', 'p2', 'log'), /CAVE-/);
    s = send(s, 'p2', illuminate(s, 'customs'));
    s = send(s, 'p2', passage(s, 'customs'));
    assert.doesNotMatch(read('APPEAL'), /Release|Detain/);
    s = take(take(s, 'p1', 'manifest'), 'p1', 'scales');
    const boxes = phone(s, 'p1').material.book.chests;
    for (const { id, gross } of boxes.filter(row => row.seal === stamp || row.id === 'CHEST-1')) {
      s = send(s, 'p1', weigh(s, id, gross));
      s = send(s, 'p1', share(s, id));
    }
    const [release, detain] = read('APPEAL').match(/CHEST-\d/g);
    s = send(s, 'p3', appeal(release, detain));
    assert.equal(s.game.tableWork.appeal.detain, detain);
    assert.deepEqual(phone(s, 'p3').material.hints, {});
  }
});

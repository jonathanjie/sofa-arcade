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
function open(act = 2) {
  let s = engine.create({ matchId: 'first', roomCode: 'ABCD23' });
  for (const id of phones) s = engine.join(s, id, 'Clerk ' + id, now);
  s = host(s, 'TOGGLE_TABLE');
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
  const light = { type: 'TABLE_LIGHT', hands: [ref(s, 'log'), ref(s, 'lamp')] };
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
  assert.equal(phone(s, 'p1').tableWork.lit, true);
  assert.equal(phone(s, 'p2').tableWork.lit, undefined);
  s = ask(s, 'p2', 'log');
  s = engine.expireLeases(s, [...due, { ...ref(s, 'lamp'), playerId: 'p2' }], now);
  assert.equal(s.game.table.items.lamp.owner, 'p1');
  assert.equal(s.game.table.items.log.owner, null);
  assert.deepEqual(s.game.table.transfers, []);
  assert.equal(phone(s, 'p1').tableWork.lit, undefined);
  s = take(s, 'p2', 'log');
  assert.equal(phone(s, 'p2').tableWork.lit, true);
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
  assert.equal(phone(s, 'p2').material.book.chests.find(c => c.id === 'CHEST-5').gross, 19);
  assert.throws(() => send(s, 'p1', weighing), invalid);
  s = ask(s, 'p2', 'scales');
  s = send(s, 'p1', accept(s.game.table.transfers[0].id));
  s = send(s, 'p2', { type: 'PIN_FINDING', tray: 'D', code: 'F-13', evidence: 19,
    hands: [ref(s, 'manifest'), ref(s, 'scales')] });
  assert.equal(phone(s, 'p3').pinnedFindings.D.evidence, 19);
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
  let s = take(open(), 'p1', 'scales');
  const hint = { type: 'LOG_HINT_USED', stage: 'TRAY_D', tier: 3 };
  const action = { ...hint, hands: [ref(s, 'scales')] };
  assert.throws(() => send(s, 'p1', hint), invalid);
  assert.throws(() => send(s, 'p2', action), invalid);
  assert.throws(() => send(s, 'p1', { ...action, stage: 'TRAY_C' }), invalid);
  s = send(s, 'p1', action);
  assert.match(phone(s, 'p1').material.hints['TRAY_D-3'], /F-13/);
  assert.deepEqual(phone(s, 'p2').material.hints, {});
  s = take(send(s, 'p1', giveBack(s, 'scales')), 'p1', 'scales');
  assert.throws(() => send(s, 'p1', action), invalid);
});

test('A delayed host removal cannot vacate a replacement in the same seat', () => {
  let s = open();
  const remove = { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p1', targetJoinedAt: s.game.players.p1.joinedAt };
  s = send(s, 'host', remove);
  s = engine.join(s, 'p1', 'New clerk', now + 1);
  assert.throws(() => send(s, 'host', remove), invalid);
});

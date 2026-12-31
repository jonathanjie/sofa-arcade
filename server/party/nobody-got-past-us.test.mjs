import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { challenge } from '../../games/party/nobody-got-past-us/guard-crew.mjs';
import { nobodyGotPastUs as game } from '../../games/party/nobody-got-past-us/rules.mjs';
import { launchPartyHarness } from '../../tests/party/harness.mjs';
import { QUAKE_AT } from '../../ui/party/games/nobody-got-past-us/timeline.mjs';

const slip = phone => phone.view.state?.guard;
const turn = (phone, other) => phone.input({ kind: 'guardTurn', hand: slip(phone).hand, other });
const joinSlip = phone => phone.input({ kind: 'guardJoin', hand: slip(phone).hand, other: slip(phone).other });
const skip = tv => tv.input({ kind: 'page', n: tv.view.scene.turn, skip: true });

// Only shorten the walk through the garden. From the quake onward the room
// advances through the LAN server and the same inputs that the screens send.
function startAtQuake(t) {
  const { createRound } = game;
  t.mock.method(game, 'createRound', (...args) => {
    const state = createRound(...args);
    for (const player of state.players) player.pouch = 1;
    const name = look => state.players.find(p => p.look === look).name;
    const log = [
      { name: name(0), watch: 1, kind: 'fox', place: 'well' },
      { name: name(1), watch: 2, kind: 'rope', place: 'gate' },
    ];
    return { ...state, stage: 'quake', momentMs: QUAKE_AT.end, page: null, pages: [], then: null, kept: { locks: {}, log } };
  });
}

async function addPhones(room, code, looks) {
  return Promise.all(looks.map(async look => {
    const name = look < 2 ? 'Guard ' + look : '🌟'.repeat(10) + look;
    const phone = await room.connect(await room.join(code, look, name));
    phone.send({ type: 'ready', value: true });
    return phone;
  }));
}

// Find partners solely by what two players could read aloud from their slips.
function partner(phones, phone) {
  const { hand, piece } = slip(phone);
  const match = phones.find(other => (slip(other).hand < 8) !== (hand < 8)
    && String(slip(other).piece.cuts) === String(piece.cuts));
  assert.ok(match, 'the other half is in the room');
  return match;
}

test('sixteen phones keep their Guardroom evidence across late seats, reconnects and a LAN restart', { timeout: 30_000 }, async t => {
  const folder = await mkdtemp(join(tmpdir(), 'sofa-guardroom-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const options = { gameId: game.id, databasePath: join(folder, 'rooms.sqlite') };
  let saved;

  // Each harness closes its sockets and SQLite database after its subtest.
  await t.test('a small watch grows to sixteen and joins the first slip', async t => {
    startAtQuake(t);
    const room = await launchPartyHarness(t, options);
    const host = await room.create();
    const tv = await room.connect(host);
    const phones = await addPhones(room, host.code, [0, 1]);
    await room.until(() => tv.view.players.filter(p => p.ready).length === 2, { ticks: 20 });
    tv.send({ type: 'start', round: 0 });
    await room.until(() => tv.view.phase === 'playing' && tv.view.scene.page === 'seal', { ticks: 90 });
    phones.push(...await addPhones(room, host.code, Array.from({ length: 13 }, (_, i) => i + 2)));
    await room.until(() => tv.view.scene.players.length === 15, { ticks: 20 });
    skip(tv);
    await room.until(() => phones.every(p => slip(p)?.piece), { ticks: 20 });
    const firstHands = phones.map(p => slip(p).hand);
    phones.push(...await addPhones(room, host.code, [15]));
    await room.until(() => tv.view.scene.players.length === 16 && slip(phones[15])?.piece, { ticks: 20 });
    assert.deepEqual(phones.slice(0, 15).map(p => slip(p).hand), firstHands);
    assert.equal(new Set(phones.map(p => slip(p).hand)).size, 16);
    assert.deepEqual(tv.view.scene.guard.ledger, Array.from({ length: 8 }, () => ({})));
    for (const key of ['piece', 'peek', 'copy', 'cuts', 'mate']) assert.ok(!(key in tv.view.scene.guard), key);
    for (const phone of phones) {
      assert.equal(phone.view.waiting, false);
      assert.equal(slip(phone).piece.words.length, 2);
      assert.equal(slip(phone).piece.cuts.length, 3);
      for (const key of ['peek', 'mate', 'copy', 'ledger', 'hands']) assert.ok(!(key in slip(phone)), key);
    }

    const late = phones[15];
    const other = partner(phones, late);
    turn(late, slip(other).hand);
    await room.until(() => slip(late).peek, { ticks: 20 });
    assert.deepEqual(slip(late).peek, slip(other).piece);
    assert.ok(phones.slice(0, 15).every(p => !slip(p).peek));
    await late.disconnect();
    await room.until(() => tv.view.players.some(p => p.id === late.playerId && !p.connected), { ticks: 20 });
    phones[15] = await room.connect(late.credential);
    assert.deepEqual(slip(phones[15]), slip(late));
    joinSlip(phones[15]);
    await room.until(() => tv.view.scene.guard.done === 1 && phones.every(p => slip(p).done === 1), { ticks: 20 });
    assert.equal(tv.view.scene.guard.ledger.filter(row => row.words).length, 1);

    turn(phones[0], slip(partner(phones, phones[0])).hand);
    await room.until(() => slip(phones[0]).peek, { ticks: 20 });
    // A kick removes the seat immediately. Restart before the next tick can
    // remove that player from the game, while the other evidence stays live.
    const kicked = phones.pop();
    tv.send({ type: 'kick', playerId: kicked.playerId });
    assert.equal(await kicked.disconnected, 4403);
    saved = { host, kicked: kicked.playerId, seats: phones.map(p => p.credential), hands: phones.map(slip), ledger: tv.view.scene.guard.ledger };
  });
  if (!saved) return;

  await t.test('the restored crew finishes its log, votes privately and reaches the house', async t => {
    const room = await launchPartyHarness(t, options);
    const tv = await room.connect(saved.host);
    await room.until(() => tv.view.paused, { ticks: 20 });
    assert.equal(tv.view.scene.phase, 'shards');
    assert.deepEqual(tv.view.scene.guard.ledger, saved.ledger);
    const phones = await Promise.all(saved.seats.map(seat => room.connect(seat)));
    assert.deepEqual(phones.map(slip), saved.hands);
    await room.until(() => !tv.view.paused, { ticks: 20 });
    assert.ok(!tv.view.scene.players.some(p => p.id === saved.kicked), 'the pending departure survived the restart');
    const [replacement] = await addPhones(room, saved.host.code, [15]);
    await room.until(() => tv.view.scene.players.length === 16 && slip(replacement)?.piece, { ticks: 20 });
    assert.notEqual(replacement.playerId, saved.kicked);
    assert.equal(replacement.view.waiting, false);
    phones.push(replacement);
    joinSlip(phones[0]);
    await room.until(() => phones.every(p => slip(p).done === 2), { ticks: 20 });
    // Two or more phones may be reading the same slip after a pair is joined.
    const left = slip(phones[0]).free.filter(hand => hand < 8).map(hand => phones.find(p => slip(p).hand === hand));
    assert.equal(left.length, 6);
    for (const phone of left) turn(phone, slip(partner(phones, phone)).hand);
    await room.until(() => left.every(p => slip(p).peek), { ticks: 20 });
    left.forEach(joinSlip);
    await room.until(() => tv.view.scene.guard.pause, { ticks: 20 });
    const originals = tv.view.scene.guard.ledger.map(row => row.words);
    assert.ok(originals.some(row => row.includes('Guard 0') && row.includes('chased a fox')));
    assert.ok(originals.some(row => row.includes('Guard 1') && row.includes('hauled a rope')));

    await room.until(() => tv.view.scene.phase === 'oath' && phones.every(p => slip(p).copy), { ticks: 70 });
    assert.ok(tv.view.scene.guard.ledger.every(row => !row.words));
    for (const phone of phones) {
      const { hand, mate, piece, copy } = slip(phone);
      const row = originals[Math.min(hand, mate)];
      const start = hand < 8 ? 0 : 2;
      assert.deepEqual(piece.words, row.slice(start, start + 2));
      const changed = piece.words.findIndex((text, i) => copy[start + i] !== text);
      if (changed >= 0) phone.input({ kind: 'guardInk', hand, word: start + changed });
    }
    await room.until(() => tv.view.scene.guard.done === 8, { ticks: 20 });
    assert.deepEqual(tv.view.scene.guard.ledger.map(row => row.words), originals);

    await room.until(() => tv.view.scene.phase === 'alibi' && phones.every(p => slip(p).lines), { ticks: 70 });
    const alibi = challenge(tv.view.scene.guard.ledger, slip(phones[0]).lines);
    for (const phone of phones) phone.input(alibi);
    await room.until(() => tv.view.scene.guard.reveal, { ticks: 20 });
    await room.until(() => tv.view.scene.phase === 'witness' && phones.every(p => slip(p).lines), { ticks: 140 });
    const { lines } = slip(phones[0]);
    const a = lines.findIndex(s => s.includes('slept'));
    const b = lines.findIndex(s => s.includes('faces'));
    assert.ok(a >= 0 && b >= 0 && a !== b);
    const vote = { kind: 'guardVote', a, b };
    phones[0].input(vote);
    await room.until(() => tv.view.scene.guard.count === 1 && phones.every(p => slip(p).count === 1), { ticks: 20 });
    assert.deepEqual(slip(phones[0]).vote, [a, b]);
    assert.ok(phones.slice(1).every(p => slip(p).vote === null));
    for (const key of ['lines', 'vote', 'reveal']) assert.ok(!(key in tv.view.scene.guard), key);
    for (const phone of phones.slice(1)) phone.input(vote);
    await room.until(() => tv.view.scene.guard.reveal, { ticks: 20 });
    assert.equal(tv.view.scene.guard.count, 16);
    assert.deepEqual(tv.view.scene.guard.reveal, [lines[a], lines[b]]);
    await room.until(() => tv.view.scene.page === 'witness', { ticks: 140 });
    skip(tv);
    await room.until(() => tv.view.scene.part === 3 && phones.every(p => p.view.state?.part === 3), { ticks: 20 });
    assert.equal(tv.view.scene.players.length, 16);
    assert.ok(phones.every(p => !slip(p) && p.view.state.stage === 'play'));
  });
});

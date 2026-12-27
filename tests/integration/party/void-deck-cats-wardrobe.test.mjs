import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { voidDeckCats as game } from '../../../games/party/void-deck-cats/rules.mjs';
import { createPartyRooms } from '../../../server/party/rooms.mjs';
import { PAYPHONE } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { launchPartyHarness } from '../../party/harness.mjs';

const dress = (phone, look, style) => phone.send({ type: 'dress', look, style });
const ready = (phone) => phone.send({ type: 'ready', value: true });
const short = { ticks: 24 };

test('cat and clerk wardrobes share seats without sharing incompatible styles', async (t) => {
  const lan = await launchPartyHarness(t, { gameId: game.id });
  const host = await lan.create();
  const tv = await lan.connect(host);
  const phone = await lan.connect(await lan.join(host.code, 1));
  const other = await lan.connect(await lan.join(host.code, 2));
  const see = async (gameId, style) => {
    await lan.until(
      () =>
        phone.view.gameId === gameId &&
        tv.view.gameId === gameId &&
        tv.view.players.some((p) => p.id === phone.playerId && p.look === 15),
      short,
    );
    assert.equal(phone.view.self.style, style);
    assert.equal(tv.view.players.find((p) => p.id === phone.playerId).style, style);
  };
  const select = async (gameId, style) => {
    tv.send({ type: 'select', round: 0, gameId });
    await see(gameId, style);
  };

  dress(phone, 15, '04');
  await lan.until(() => phone.view.self.look === 15, short);
  await see(game.id, '04');
  // A conflicting collar cannot steal a seat, and a rejected wardrobe
  // command cannot modify a working outfit. Ready follows on the same socket.
  dress(phone, 2, '43');
  for (const style of [
    '',
    '3',
    '70 ',
    '007',
    '08',
    '80',
    '162',
    '107',
    '122',
    '112',
    '145',
    '177',
    '12367',
    '01234501',
    33,
    null,
  ])
    dress(phone, 1, style);
  ready(phone);
  await lan.until(() => phone.view.self.ready, short);
  assert.equal(phone.view.self.look, 15);
  assert.equal(other.view.self.look, 2);
  await see(game.id, '04');
  await select('tap-race', undefined);
  await select(game.id, '04');
  await select('bethlehem-dossier', undefined);
  dress(phone, 15, '01234501');
  await lan.until(() => phone.view.self.style === '01234501', short);
  await select('nobody-got-past-us', '01234501');
  await select(game.id, undefined);
  tv.send({ type: 'start', round: 0 });
  await lan.until(() => phone.view.phase === 'playing', { ticks: 90 });
  assert.equal(tv.view.roster[0].style, undefined);
  assert.equal(phone.view.state.cats[0].style, undefined);
});

test(
  'sixteen cats with three matching accessories each survive drop-in, reconnect and a LAN host restart',
  { timeout: 25_000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'sofa-cat-coats-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const options = { gameId: game.id, databasePath: join(dir, 'rooms.sqlite') };
    const outfits = (cats) => {
      assert.equal(cats.length, 16);
      assert.equal(new Set(cats.map((c) => c.look)).size, 16);
      assert.ok(cats.every((c) => c.style === '6157'));
    };
    let host, seats, elapsed;
    await t.test('dress before ready, including a late guest', async (round) => {
      const lan = await launchPartyHarness(round, options);
      host = await lan.create();
      const tv = await lan.connect(host);
      // All phones scanned the same QR code before anyone hit Ready.
      const joinCat = async () => {
        const phone = await lan.connect(await lan.join(host.code, 0, '🐾'.repeat(12)));
        dress(phone, phone.view.self.look, '6157');
        ready(phone);
        return phone;
      };
      const phones = await Promise.all(Array.from({ length: 15 }, joinCat));
      phones.sort((a, b) => a.view.self.look - b.view.self.look);
      await lan.until(() => tv.view.players.filter((p) => p.ready).length === 15, short);
      tv.send({ type: 'start', round: 0 });
      await lan.until(() => tv.view.phase === 'playing', { ticks: 90 });
      phones.push(await joinCat());
      await lan.until(() => phones.every((p) => p.view.state?.cats.length === 16), short);
      outfits(tv.view.roster);
      outfits(tv.view.scene.cats);
      seats = phones.map((p) => p.credential);
      await phones[0].disconnect();
      phones[0] = await lan.connect(seats[0]);
      assert.equal(phones[0].view.self.style, '6157');
      dress(phones[0], 0, '00');
      // Mix remote map markers, nearby characters with effects and a
      // full roster of long names. Include the frame header in the budget.
      const { STOPS } = plan(tv.view.scene);
      for (const [i, { x, z }] of STOPS.entries()) phones[i].input({ kind: 'go', x, z });
      await lan.until(() => phones.slice(1, 6).every((p) => p.view.state.to), short);
      await lan.until(() => phones.every((p) => !p.view.state.to), { ticks: 500 });
      for (const p of phones.slice(0, 6)) p.input({ kind: 'rally' });
      for (const p of phones.slice(6)) p.input({ kind: 'meow' });
      await lan.until(() => phones.every((p) => p.view.state.invites?.length === 6), short);
      for (const p of phones) {
        assert.equal(p.view.self.style, '6157');
        outfits(p.view.state.cats);
        assert.ok(p.view.state.cats.some((c) => c.far));
      }
      // A crowd uses larger cat records than the compact map markers.
      // Bring everyone back before the calls expire, then flood the phone
      // booth with meows and check all 16 actual downstream frames.
      for (const p of phones) p.input({ kind: 'go', x: PAYPHONE.x, z: PAYPHONE.z });
      await lan.until(() => phones[5].view.state.to, short);
      await lan.until(() => phones.every((p) => !p.view.state.to), { ticks: 500 });
      for (const p of phones) p.input({ kind: 'meow' });
      await lan.until(() => phones.every((p) => p.view.state.events.some((e) => e.kind === 'receiver')), short);
      let peak = 0;
      for (const p of phones) {
        assert.equal(p.view.state.invites.length, 6);
        assert.ok(p.view.state.cats.every((c) => !c.far));
        outfits(p.view.state.cats);
        const frames = p.packets.filter((f) => f.phase === 'playing');
        assert.ok(frames.length);
        peak = Math.max(peak, ...frames.map((f) => f.bytes));
      }
      assert.ok(peak <= game.phoneSnapshotBytes + 4, 'phone budget including the WebSocket header');
      round.diagnostic('Peak playing packet with 16 dressed cats and six calls: ' + peak + ' bytes');
      elapsed = tv.view.scene.t;
    });
    await t.test('the same cats regroup from the saved room', async (restart) => {
      const lan = await launchPartyHarness(restart, options);
      const tv = await lan.connect(host);
      assert.equal(tv.view.phase, 'playing');
      assert.equal(tv.view.round, 1);
      outfits(tv.view.roster);
      outfits(tv.view.scene.cats);
      const phones = await Promise.all(seats.map((seat) => lan.connect(seat)));
      await lan.until(() => tv.view.scene.t > elapsed, short);
      for (const [look, p] of phones.entries()) {
        assert.equal(p.view.state.me, p.playerId);
        assert.equal(p.view.self.look, look);
        assert.equal(p.view.self.style, '6157');
        outfits(p.view.state.cats);
      }
      // A replacement can use the same collar without inheriting its
      // previous wearer's accessories, including on other phones' maps.
      const leaving = phones[3];
      tv.send({ type: 'kick', playerId: leaving.playerId });
      assert.equal(await leaving.disconnected, 4403);
      const guest = await lan.connect(await lan.join(host.code, 3, 'Kaya'));
      assert.equal(guest.view.self.style, undefined);
      dress(guest, 3, '127');
      ready(guest);
      const byCollar = (scene) => scene?.cats.find((c) => c.look === 3);
      await lan.until(
        () =>
          byCollar(guest.view.state)?.id === guest.playerId &&
          byCollar(phones[0].view.state)?.id === guest.playerId &&
          byCollar(tv.view.scene)?.id === guest.playerId,
        short,
      );
      for (const scene of [guest.view.state, phones[0].view.state, tv.view.scene]) {
        assert.equal(scene.cats.length, 16);
        assert.equal(byCollar(scene).style, '127');
        assert.ok(scene.cats.every((c) => c.id !== leaving.playerId));
      }
    });
  },
);

test('an automatically assigned badge is stable when a join response gets lost', () => {
  const rooms = createPartyRooms({ now: () => 0 });
  const host = rooms.create({ gameId: game.id, requestId: 'h'.repeat(32) });
  const room = rooms.find(host.code);
  const ask = { look: 3, name: 'Kopi', requestId: 'a'.repeat(32) };
  rooms.join(room, { ...ask, requestId: 'b'.repeat(32) });
  const seat = rooms.join(room, ask);
  const assigned = rooms.authorize(room, seat.token).look;
  assert.equal(assigned, 0);
  assert.deepEqual(rooms.join(room, ask), seat);
  assert.equal(rooms.lookup(room).occupiedLooks.length, 2);
  assert.throws(() => rooms.join(room, { ...ask, look: assigned }), { code: 'retry_mismatch' });
});

test('a rematch uses the last accepted outfit, including a new choice between rounds', () => {
  // Shorten the three-hour host limit to exercise real results and replay.
  const quick = { ...game, durationMs: 150 };
  let now = 0;
  const rooms = createPartyRooms({ now: () => now, resolveGame: () => quick });
  const host = rooms.create({ gameId: game.id, requestId: 'h'.repeat(32) });
  const room = rooms.find(host.code);
  const cats = [0, 1].map((look) => {
    const seat = rooms.join(room, { look, name: 'Kopi', requestId: String(look).repeat(32) });
    const player = rooms.authorize(room, seat.token);
    rooms.attach(player, {});
    rooms.command(room, player, { type: 'dress', look, style: '00' });
    rooms.command(room, player, { type: 'ready', value: true });
    return player;
  });
  rooms.attach(room.host, {});
  const advance = (ms) => {
    for (const end = now + ms; now < end; ) rooms.tick((now += 50));
  };
  rooms.command(room, room.host, { type: 'start', round: 0 });
  advance(3300);
  assert.equal(room.phase, 'results');
  rooms.command(room, cats[1], { type: 'dress', look: 1, style: '7367' });
  assert.equal(rooms.project(room, room.host).scene.cats[1].style, '00', 'last round stays intact');
  rooms.command(room, room.host, { type: 'start', round: 1 });
  advance(3050);
  assert.equal(room.phase, 'playing');
  for (const seat of cats) {
    const view = rooms.project(room, seat);
    assert.equal(view.round, 2);
    assert.deepEqual(
      view.state.cats.map((c) => c.style),
      ['00', '7367'],
    );
  }
  rooms.close();
});

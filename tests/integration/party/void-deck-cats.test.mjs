import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchPartyHarness } from '../../party/harness.mjs';
import { voidDeckCats as game } from '../../../games/party/void-deck-cats/rules.mjs';
import { SLIPPER, distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';

for (const count of [1, 2, 8, 16]) {
  test(
    count + ' phones can split up, reconnect and replace a player in the same afternoon',
    { timeout: 25000 },
    async (t) => {
      const lan = await launchPartyHarness(t, { gameId: game.id });
      const host = await lan.create();
      const tv = await lan.connect(host);
      const join = async (look, name) => {
        const phone = await lan.connect(await lan.join(host.code, look, name));
        phone.send({ type: 'ready', value: true });
        return phone;
      };
      const phones = await Promise.all(Array.from({ length: count }, (_, look) => join(look)));
      const ready = () => tv.view.players.filter((p) => p.ready && p.connected).length;
      await lan.until(() => ready() === count, { ticks: 20 });
      tv.send({ type: 'start', round: 0 });
      await lan.until(() => phones.every((p) => p.view.phase === 'playing'), { ticks: 99 });
      assert.equal(tv.view.scene.cats.length, count);
      const { STOPS, district } = plan(tv.view.scene);
      const first = phones[0];
      const me = (phone) => phone.view.state?.cats.find((c) => c.id === phone.playerId);
      for (const [i, phone] of phones.entries()) {
        assert.equal(phone.view.state.me, phone.playerId);
        assert.equal(phone.view.state.layout, tv.view.scene.layout);
        assert.equal(phone.view.state.jobs, tv.view.scene.jobs);
        const { x, z } = i ? STOPS[i % 6] : SLIPPER;
        phone.input({ kind: 'go', x, z });
      }
      await lan.until(() => first.view.state.prompt.act === 'take' && distance(me(first), SLIPPER) < 30, { ticks: 82 });
      first.input({ kind: 'paw' });
      await lan.until(() => me(first).item === 'slipper', { ticks: 15 });
      assert.equal(first.view.state.things.find((t) => t.key === 'slipper').by, first.playerId);
      const oldId = first.playerId;
      await first.disconnect();
      await lan.until(() => tv.view.players.find((p) => p.id === oldId)?.connected === false, { ticks: 20 });
      const back = await lan.connect(first.credential);
      assert.equal(back.view.waiting, false);
      assert.equal(back.view.state.layout, tv.view.scene.layout);
      assert.equal(back.view.state.jobs, tv.view.scene.jobs);
      assert.equal(back.view.state.me, oldId);
      phones[0] = back;
      tv.send({ type: 'kick', playerId: oldId });
      assert.equal(await back.disconnected, 4403);
      const guest = await join(0, 'Kopi');
      phones[0] = guest;
      await lan.until(
        () => guest.view.state && !guest.view.waiting && tv.view.scene.cats.some((p) => p.id === guest.playerId),
        { ticks: 32 },
      );
      assert.equal(tv.view.scene.cats.length, count);
      assert.ok(!tv.view.scene.cats.some((p) => p.id === oldId));
      assert.ok(!guest.view.state.things.some((item) => item.by === oldId));
      assert.equal(guest.view.round, 1);
      assert.ok(guest.view.state.t > 0);
      for (const p of phones) p.input({ kind: 'meow' });
      await lan.until(() => tv.view.scene.cats.every((c) => c.calls > 0), { ticks: 25 });
      await lan.until(() => phones.every((p) => !p.view.state.to), { ticks: 450 });
      for (const [i, p] of phones.entries()) {
        assert.equal(district(me(p)).index, i % 6);
        assert.equal(p.view.state.me, p.playerId);
        assert.equal(p.view.state.cats.length, count);
        const packets = p.packets.filter((packet) => packet.phase === 'playing');
        assert.ok(packets.length > 0);
        assert.ok(packets.every((packet) => packet.bytes <= game.phoneSnapshotBytes + 4));
        if (count > 5) assert.ok(p.view.state.cats.some((c) => c.far));
      }
      assert.equal(tv.view.phase, 'playing');
    },
  );
}

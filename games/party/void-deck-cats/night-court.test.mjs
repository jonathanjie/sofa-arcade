import assert from 'node:assert/strict';
import test from 'node:test';
import { distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { LIT } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import {
  court,
  courtLens,
  FLIGHT,
  fruitBarrow,
  market,
  school,
  schoolAligned,
  steadyPartner,
  swing,
} from '../../../ui/party/games/void-deck-cats/night-court.mjs';
import { LAYOUTS, plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { startAfternoon, voidDeckCats as game } from './rules.mjs';

function party(layout = 0, count = 1, seed = 'last bell') {
  const players = Array.from({ length: count }, (_, look) => ({ id: 'p' + look, look, style: '6157' }));
  let s = startAfternoon(players, seed, { layout, festival: [1, 2, 0] });
  s.lights = LIT;
  const order = (input, i = 0) => ({
    playerId: players[i].id,
    input: game.normalizeInput(typeof input === 'string' ? { kind: input } : input),
  });
  function step(...orders) {
    s = game.step(s, orders);
  }
  function wait(ms) {
    for (let i = 0; i < ms; i += 50) step();
  }
  function until(done, limit = 650) {
    for (let n = 0; n < limit && !done(); n++) step();
    assert.ok(done());
  }
  function walk(p, i = 0) {
    step(order({ kind: 'go', x: p.x, z: p.z }, i));
    until(() => !s.cats[i].route.length);
  }
  function phone(i = 0) {
    return game.projectForPhone(s, players[i].id);
  }
  const view = (id, i = 0) => phone(i).night.games[id];
  const target = (id, i = 0) => {
    const scene = phone(i);
    const me = scene.cats.find((c) => c.id === scene.me);
    return (id === 1 ? market : school).target(scene, scene.night.games[id], me);
  };
  step();
  return {
    get s() {
      return s;
    },
    step,
    order,
    walk,
    wait,
    until,
    phone,
    view,
    target,
  };
}

for (const [layout, count] of [
  [0, 1],
  [11, 2],
  [22, 16],
]) {
  test(
    (count === 1 ? 'one cat' : count + ' cats') +
      ' can roll all three durians and kick through all three hoops using the phone map',
    () => {
      const a = party(layout, count, 'rattan' + count);
      let rolls = 0;
      while (a.view(1).score < 3 && rolls < 10) {
        const i = rolls++ % count;
        a.walk(a.target(1, i), i);
        assert.equal(a.phone(i).prompt.label, 'Roll');
        a.step(a.order('paw', i));
        a.wait(1550);
      }
      assert.deepEqual(a.view(1).fruit, [null, null, null]);
      assert.deepEqual(a.s.night.stamps, [1]);
      const drums = new Set();
      for (let n = 0; n < 3; n++) {
        const i = n % count;
        a.walk(a.target(2, i), i);
        const prompt = a.phone(i).prompt;
        assert.equal(prompt.label, 'Kick');
        drums.add(prompt.key);
        a.until(() => schoolAligned(a.s, a.view(2)), 60);
        a.step(a.order('paw', i));
        assert.equal(a.view(2).score, n);
        a.wait(FLIGHT);
        assert.equal(a.view(2).score, n + 1);
      }
      assert.equal(drums.size, 3);
      assert.deepEqual(a.s.night.stamps, [1, 2]);
      assert.ok(a.s.cats.slice(0, Math.min(count, 3)).every((c) => c.help > 0));
    },
  );
}

test('each seed keeps the fruit and the three serves reachable with compact views', () => {
  const patterns = new Set();
  for (let layout = 0; layout < LAYOUTS; layout++) {
    const a = party(layout, 2, 'night-market-' + layout);
    const w = plan(a.s);
    const { starts, basket } = fruitBarrow(a.s);
    for (const p of [...starts, basket]) {
      assert.equal(w.district(p).index, 1);
      assert.ok(w.onFloor(p.x, p.z, 31));
    }
    const order = [];
    for (let score = 0; score < 3; score++) {
      const { spot, stand, support, i } = court(a.s, { score });
      assert.equal(w.district(stand).index, 2);
      assert.ok(w.onFloor(stand.x, stand.z));
      assert.ok(distance(spot, stand) < 110);
      assert.ok(w.onFloor(support.x, support.z, 25));
      assert.ok(distance(spot, support) < 100);
      order.push(i);
    }
    patterns.add(order.join(''));
    for (const id of [1, 2]) assert.ok(Buffer.byteLength(JSON.stringify(a.view(id))) <= 80);
    assert.equal(courtLens(a.phone(), a.s.cats[0], 844, 390, true), null);
  }
  assert.ok(patterns.size >= 4);
});

test('touching a fruit or hoop walks to a safe approach, then the target itself becomes a paw button', () => {
  const a = party(2);
  const [[fruit, , , approach]] = market.taps(a.phone());
  assert.ok(distance(fruit, approach) <= 87);
  a.walk(approach);
  const taps = market.taps(a.phone());
  assert.deepEqual(taps[0][3], a.phone().prompt.spot);
  assert.deepEqual(taps.at(-1)[3], a.phone().prompt.spot);
  a.step(a.order('paw'));
  a.wait(300);
  const roll = a.view(1);
  const [x, z, turn, pitch] = roll.fruit[0];
  assert.ok(x > fruit.x && z < fruit.z);
  assert.ok(turn > 0 && pitch > 0);
  assert.ok(Buffer.byteLength(JSON.stringify(roll)) <= 80);
  const [, [, , , serve]] = school.taps(a.phone());
  assert.deepEqual(serve, a.target(2));
  a.walk(serve);
  for (const tap of school.taps(a.phone())) assert.deepEqual(tap[3], a.phone().prompt.spot);
  a.step(a.order('paw'));
  assert.deepEqual(school.taps(a.phone()), []);
});

test('either side of the serve still launches a solo kick in a full room', () => {
  const a = party(17, 16);
  const { stand, support } = court(a.s, a.view(2));
  const first = a.target(2, 0);
  const second = a.target(2, 1);
  assert.notDeepEqual(first, second);
  const i = first.x === support.x ? 0 : 1;
  assert.deepEqual(a.target(2, i), support);
  a.walk(support, i);
  assert.equal(a.phone(i).prompt.label, 'Kick');
  assert.deepEqual(a.target(2, 1 - i), stand);
  a.until(() => schoolAligned(a.s, a.view(2)), 60);
  a.step(a.order('paw', i));
  a.wait(FLIGHT);
  assert.equal(a.view(2).score, 1);
  assert.equal(a.s.cats[i].help, 1);
});

test('a partner can steady a swinging hoop when the striker would miss, and a direct ball tap still selects the kick', () => {
  const a = party(9, 8);
  const lane = court(a.s, a.view(2));
  a.walk(lane.stand);
  assert.deepEqual(a.target(2, 1), lane.support);
  a.walk(a.target(2, 1), 1);
  a.until(() => Math.abs(swing(a.s, a.view(2))) > 113, 60);
  const p = a.phone(1);
  assert.equal(p.prompt.key, 'school-hold');
  assert.equal(a.phone(0).prompt.label, 'Kick');
  assert.ok(steadyPartner(p, p.night.games[2], p.cats[1], lane));
  assert.ok(steadyPartner(a.s, a.s.night.games[2], a.s.cats[1], lane));
  const [ball, hoop] = school.taps(p);
  assert.deepEqual(ball[3], lane.stand);
  assert.deepEqual(hoop[3], p.prompt.spot);
  a.step(a.order('paw', 1));
  assert.equal(a.view(2).hold, a.s.t + 1700);
  assert.equal(a.view(2).kick, undefined);
  assert.equal(a.s.cats[1].help, 0);
  a.step(a.order('paw', 0));
  assert.equal(a.view(2).aim, 0);
  a.wait(FLIGHT);
  assert.equal(a.view(2).score, 1);
  assert.deepEqual(
    a.s.cats.map((c) => c.help),
    [1, 1, 0, 0, 0, 0, 0, 0],
  );
});

test('a departing partner releases the secondary position and a small group keeps the ordinary kick', () => {
  for (const n of [4, 6]) {
    const a = party(11, n);
    const { stand, support } = court(a.s, a.view(2));
    a.walk(stand);
    a.walk(support, 1);
    assert.equal(a.phone(1).prompt.label, n === 4 ? 'Kick' : 'Steady');
    const s = game.step(a.s, [], 50, { departures: [{ playerId: 'p0' }] });
    assert.equal(game.projectForPhone(s, 'p1').prompt.label, 'Kick');
  }
});

test('a missed kick rebounds and one call holds the hoop for a partner', () => {
  const a = party(5, 3);
  a.walk(a.target(2));
  const old = a.view(2);
  const { hoop } = court(a.s, old);
  a.walk(hoop, 1);
  a.walk(a.target(2, 2), 2);
  a.until(() => Math.abs(swing(a.s, a.view(2))) > 110, 60);
  a.step(a.order('paw'), a.order('paw', 2));
  assert.equal(a.s.events.filter((e) => e.kind === 'kick' && e.t === a.s.t).length, 1);
  a.wait(FLIGHT);
  assert.equal(a.view(2).score, 0);
  assert.ok(a.view(2).kick);
  a.wait(FLIGHT);
  assert.equal(a.view(2).kick, undefined);
  assert.equal(a.phone().prompt.label, 'Kick');
  a.step(a.order('meow', 1));
  assert.ok(a.view(2).hold > a.s.t);
  assert.equal(swing(a.s, a.view(2)), 0);
  a.step(a.order('paw'), a.order('paw', 2));
  const saved = JSON.parse(JSON.stringify(a.s));
  const live = a.view(2);
  assert.ok(Buffer.byteLength(JSON.stringify(live)) <= 80);
  assert.equal(live.helper, undefined);
  a.wait(FLIGHT);
  let replay = saved;
  while (replay.t < a.s.t) replay = game.step(replay, []);
  assert.deepEqual(game.projectForTv(replay), game.projectForTv(a.s));
  assert.equal(a.view(2).score, 1);
  assert.deepEqual(
    a.s.cats.map((c) => c.help),
    [1, 1, 0],
  );
});

test('a call can pull back a durian, then another cat can finish the roll', () => {
  const a = party(0, 2);
  const { basket, starts } = fruitBarrow(a.s);
  const first = starts[0];
  const pos = (f) => ({ x: f[0], z: f[1] });
  const d = distance(first, basket);
  const midway = { x: first.x + ((basket.x - first.x) * 215) / d, z: first.z + ((basket.z - first.z) * 215) / d };
  a.walk(midway);
  a.step(a.order('meow'));
  a.wait(1050);
  assert.ok(distance(pos(a.view(1).fruit[0]), midway) < 65);
  for (let n = 0; n < 3 && a.view(1).fruit[0]; n++) {
    const q = a.view(1);
    a.walk(market.target(a.s, q, pos(q.fruit[0])), 1);
    assert.equal(a.phone(1).prompt.key, 'market0');
    a.step(a.order('paw', 1));
    a.wait(1550);
  }
  assert.equal(a.view(1).score, 1);
  assert.deepEqual(
    a.s.cats.map((c) => c.help),
    [1, 1],
  );
});

test('a solo pounce launches the ball when the cat lands, using the hoop position at impact', () => {
  const a = party(4);
  a.walk(a.target(2));
  a.until(() => Math.abs(swing(a.s, a.view(2))) > 75 && schoolAligned({ ...a.s, t: a.s.t + 550 }, a.view(2)), 60);
  a.step(a.order('jump'));
  a.wait(400);
  assert.equal(a.view(2).kick, undefined);
  a.wait(100);
  assert.equal(a.view(2).kick, a.s.t);
  assert.ok(schoolAligned(a.s, a.view(2)));
  a.wait(FLIGHT);
  assert.equal(a.view(2).score, 1);
  assert.equal(a.s.cats[0].help, 1);
});

test('a kick in flight still scores if its player disconnects', () => {
  const a = party(1, 2);
  a.walk(a.target(2));
  a.until(() => schoolAligned(a.s, a.view(2)), 60);
  a.step(a.order('paw'));
  let s = game.step(a.s, [], 50, { departures: [{ playerId: 'p0' }] });
  for (let t = 50; t < FLIGHT; t += 50) s = game.step(s, []);
  assert.equal(s.night.games[2].score, 1);
  assert.equal(s.cats[0].help, 0);
  assert.ok(game.projectForPhone(s, 'p1').night.games[2]);
});

test('an errant roll behind a produce stall stays in bounds and can be banked back into the aisle', () => {
  const a = party(0, 1, '328');
  const f = fruitBarrow(a.s).starts[0];
  a.walk({ x: f.x + 63, z: f.z + 27 });
  a.step(a.order('paw'));
  a.wait(1550);
  const w = plan(a.s);
  for (let n = 0; n < 6 && a.view(1).fruit[0]; n++) {
    const [x, z] = a.view(1).fruit[0];
    const target = market.target(a.s, a.view(1), { x, z });
    assert.equal(w.district(target).index, 1);
    a.walk(target);
    assert.equal(a.phone().prompt.key, 'market0');
    a.step(a.order('paw'));
    a.wait(1550);
  }
  assert.equal(a.view(1).fruit[0], null);
});

test('three cats can pounce on separate durians at the same instant', () => {
  const a = party(0, 3);
  const { starts } = fruitBarrow(a.s);
  for (const [i, f] of starts.entries()) a.walk(market.target(a.s, a.view(1, i), f), i);
  a.step(...starts.map((f, i) => a.order('jump', i)));
  a.wait(2450);
  assert.equal(a.view(1).score, 3);
  assert.deepEqual(
    a.s.cats.map((c) => c.help),
    [1, 1, 1],
  );
  assert.deepEqual(a.s.night.stamps, [1]);
});

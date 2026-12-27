import assert from 'node:assert/strict';
import test from 'node:test';
import { distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { LIT } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import {
  home,
  garden,
  perches,
  pool,
  receivers,
  station,
} from '../../../ui/party/games/void-deck-cats/night-garden.mjs';
import { LAYOUTS, plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { startAfternoon, voidDeckCats as game } from './rules.mjs';

function party(count = 1, layout = 0, seed = 'SG0') {
  const players = Array.from({ length: count }, (_, look) => ({ id: 'cat' + look, look, style: '2367' }));
  let s = startAfternoon(players, seed, { layout, festival: [0, 3, 5] });
  s.lights = LIT;
  const phone = (i = 0) => game.projectForPhone(s, players[i].id);
  function step(...orders) {
    s = game.step(
      s,
      orders.map(([i, input]) => ({
        playerId: players[i].id,
        input: game.normalizeInput(typeof input === 'string' ? { kind: input } : input),
      })),
    );
  }
  function walk(...orders) {
    step(...orders.map(([i, { x, z }]) => [i, { kind: 'go', x, z }]));
    for (let n = 0; n < 800 && s.cats.some((c) => c.route.length); n++) step();
    for (const [i, p] of orders)
      assert.ok(
        distance(
          p,
          s.cats.find((c) => c.id === players[i].id),
        ) < 2,
        'walk reached the stall',
      );
  }
  function target(area, i = 0) {
    const scene = phone(i);
    const cat = scene.cats.find((c) => c.id === scene.me);
    return (area === 0 ? home : garden).target(scene, scene.night.games[area], cat);
  }
  step();
  return {
    get s() {
      return s;
    },
    get line() {
      return s.night.games[0];
    },
    get moths() {
      return s.night.games[3];
    },
    leave(i) {
      s = game.step(s, [], 50, { departures: [{ playerId: players[i].id }] });
    },
    wait(ms) {
      for (let j = 0; j < ms; j += 50) step();
    },
    step,
    walk,
    phone,
    target,
  };
}

for (const [seed, layout] of [
  ['SG0', 0],
  ['SG1', 17],
]) {
  test('a solo cat can follow both phone maps to three replies and three lanterns on layout ' + layout, () => {
    const a = party(1, layout, seed);
    for (let i = 0; i < 6; i++) {
      a.walk([0, a.target(0)]);
      assert.equal(a.phone().prompt.label, i % 2 ? 'Answer' : 'Call');
      a.step([0, 'paw']);
      a.wait(800);
      assert.equal(a.line.score, Math.floor((i + 1) / 2));
    }
    for (let i = 0; i < 3; i++) {
      a.walk([0, a.target(3)]);
      assert.equal(a.phone().prompt.label, 'Coax');
      a.step([0, 'paw']);
      a.walk([0, a.target(3)]);
      a.wait(1900);
      assert.equal(a.moths.score, i + 1);
    }
    assert.deepEqual(a.phone().night.stamps, [0, 3]);
    assert.equal(a.s.cats[0].help, 6);
  });
}

test('all routes stay on walkable ground and repeat the same matching dots on the TV and phones', () => {
  const matches = new Set(),
    routes = new Set();
  const a = party();
  const tv = game.projectForTv(a.s),
    phone = a.phone();
  for (let layout = 0; layout < LAYOUTS; layout++) {
    tv.layout = phone.layout = layout;
    tv.night.seed = phone.night.seed = layout;
    const w = plan(tv);
    const targets = [0, 1, 2].map((i) => pool(tv, i));
    matches.add(targets.map((p) => p.x - w.STREETS[3].x).join());
    assert.equal(new Set(targets.map((p) => p.x)).size, 3);
    for (const p of [...receivers, ...perches(tv), ...targets]) assert.ok(w.onFloor(p.x, p.z, 25));
    assert.deepEqual(
      targets,
      [0, 1, 2].map((i) => pool(phone, i)),
    );
    const line = [0, 1, 2, 3].map((i) => station(tv, i));
    routes.add(line.join());
    assert.deepEqual(line.sort(), [0, 0, 1, 2]);
  }
  assert.equal(matches.size, 6);
  assert.equal(routes.size, 2);
});

test('phone framing follows the cat past the stall and elevated taps lead to walkable spots', () => {
  const a = party(1, 0, 'SG1');
  const phone = a.phone();
  const [cat] = phone.cats;
  const w = 568;
  const h = 320;
  // A small phone needs room for Jump beside the last tin without
  // losing a cat arriving from the far side of the kopi stall.
  for (const p of [{ x: 220, z: 320 }, ...receivers]) {
    const { x, k } = home.lens(phone, p, w, h, true);
    assert.ok(Math.abs((x - p.x) * k) < w / 2 - 40);
  }
  const line = phone.night.games[0];
  line.until = phone.t + 9000;
  const point = home.target(phone, line);
  const { x, k } = home.lens(phone, receivers[0], w, h, true);
  assert.ok(w / 2 + (point.x - x) * k < w - 180);
  assert.deepEqual(home.taps(phone)[0][3], point);
  const moths = phone.night.games[3];
  assert.deepEqual(
    garden.taps(phone).map((t) => t[3]),
    perches(phone),
  );
  moths.guides[0] = cat.look;
  assert.deepEqual(garden.taps(phone)[0][3], garden.target(phone, moths, cat));
});

test('a missed call retries the same link with more time and a chorus can only answer once', () => {
  const a = party(3);
  const first = a.target(0);
  const second = receivers[station(a.s, 1)];
  a.walk([0, first], [1, second], [2, second]);
  a.step([0, 'paw'], [1, 'meow'], [2, 'meow']);
  const window = a.line.until - a.s.t;
  assert.equal(a.line.score, 0);
  a.wait(window + 50);
  assert.deepEqual(a.target(0), first);
  assert.ok(a.s.events.some((e) => e.word === 'Missed it!'));
  a.step([0, 'meow']);
  assert.ok(a.line.until - a.s.t > window);
  a.wait(600);
  a.step([1, 'paw'], [2, 'meow']);
  assert.equal(a.line.score, 1);
  assert.equal(a.line.until, 0);
  assert.deepEqual(
    a.s.cats.map((c) => c.help),
    [1, 1, 0],
  );
  assert.deepEqual(a.target(0), second);
  a.wait(700);
  a.step([2, 'paw']);
  assert.ok(a.line.until - a.s.t > window, 'hand-off earns extra time');
  a.leave(2);
  a.walk([1, a.target(0)]);
  a.step([1, 'paw']);
  assert.equal(a.line.score, 2);
});

test('three cats can coax different moths in one tick and their friends can land them', () => {
  const a = party(16, 11, 'SG1');
  const points = perches(a.s);
  const targets = points.map((_, i) => pool(a.s, i));
  const at = points.map((p, i) => [i, p]);
  a.walk(...at, [3, points[0]], [4, targets[0]], [5, targets[0]]);
  a.step([0, 'paw'], [1, 'meow'], [2, 'paw'], [3, 'paw']);
  assert.deepEqual(a.moths.guides, [0, 1, 2]);
  assert.deepEqual(
    [0, 1, 2].map((i) => a.target(3, i)),
    targets,
  );
  a.walk([0, targets[0]]);
  assert.equal(a.phone(4).prompt.label, 'Coax');
  a.step([4, 'paw'], [5, 'meow']);
  assert.deepEqual(a.moths.guides, [-2, 1, 2]);
  assert.equal(a.s.cats[4].help, 1);
  assert.equal(a.s.cats[5].help, 0);
  a.walk([1, targets[1]], [2, targets[2]]);
  a.wait(1800);
  assert.deepEqual(a.moths.guides, [-2, -2, -2]);
  assert.deepEqual(a.phone().night.stamps, [3]);
  assert.ok(Buffer.byteLength(JSON.stringify(a.phone())) < 8192);
  assert.ok(JSON.stringify(a.phone().night.games[3]).length < 80);
});

test('wrong lights, walking off a ring, disconnects and idle cats leave every moth recoverable', () => {
  const a = party(2);
  const [p] = perches(a.s);
  a.walk([0, p], [1, p]);
  a.step([0, 'paw']);
  a.walk([0, pool(a.s, 1)]);
  a.wait(1900);
  assert.equal(a.moths.score, 0);
  a.walk([0, pool(a.s, 0)]);
  a.wait(750);
  assert.ok(a.moths.settle[0]);
  a.step([0, { kind: 'move', x: 1, z: 0 }]);
  assert.equal(a.moths.settle[0], 0);
  a.leave(0);
  assert.deepEqual(a.moths.guides, [-1, -1, -1]);
  a.step([1, 'paw']);
  assert.equal(a.moths.guides[0], 1);
  a.wait(18100);
  assert.deepEqual(a.moths.guides, [-1, -1, -1]);
  assert.equal(a.phone(1).prompt.label, 'Coax');
});

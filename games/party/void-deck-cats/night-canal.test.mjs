import assert from 'node:assert/strict';
import test from 'node:test';
import { distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { LIT } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { LAYOUTS, plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { canal, moonReel } from '../../../ui/party/games/void-deck-cats/night-canal.mjs';
import { startAfternoon, voidDeckCats as game } from './rules.mjs';

function festival(layout, count = 1) {
  const players = Array.from({ length: count }, (_, look) => ({ id: 'p' + look, look }));
  let s = startAfternoon(players, 'full moon ' + layout, { layout, festival: [0, 3, 5] });
  s.lights = LIT;
  s.boat.aboard = 7;
  function step(orders = []) {
    s = game.step(s, orders);
  }
  step();
  function wait(until) {
    for (let i = 0; i < 600 && !until(); i++) step();
    assert.ok(until(), 'Timed out at ' + s.t);
  }
  const press = (kind, ...players) => step(players.map((i) => ({ playerId: 'p' + i, input: { kind } })));
  const g = () => s.night.games[5];
  const reel = (i) => moonReel(s, g(), i);
  const walk = (...targets) => {
    step(targets.map(({ x, z }, i) => ({ playerId: s.cats[i].id, input: { kind: 'go', x, z } })));
    wait(() => s.cats.every((c) => !c.route.length));
  };
  return {
    get s() {
      return s;
    },
    get g() {
      return g();
    },
    wait,
    press,
    reel,
    walk,
    leave(i) {
      s = game.step(s, [], 50, { departures: [{ playerId: 'p' + i }] });
    },
    join(i) {
      s = game.addPlayer(s, { id: 'p' + i, look: i });
    },
  };
}

test('a solo cat can mend the moon from land or water using the next point shown on the phone', () => {
  for (const [layout, boat] of [
    [0, false],
    [13, true],
    [17, false],
    [23, true],
  ]) {
    const a = festival(layout);
    if (boat) {
      a.walk(plan(a.s).JETTY);
      a.press('paw', 0);
      assert.equal(a.s.boat.on, 'p0');
    }
    for (let score = 0; score < 3; score++) {
      const view = game.projectForPhone(a.s, 'p0');
      const p = canal.target(view, view.night.games[5], view.cats[0]);
      a.walk(p);
      const i = [0, 1, 2].find((i) => distance(a.reel(i)[boat ? 'boat' : 'bank'], p) < 1);
      assert.notEqual(i, undefined);
      if (!boat) assert.equal(game.projectForPhone(a.s, 'p0').prompt.key, 'moon' + i);
      a.wait(() => a.reel(i).perfect);
      a.press(boat ? 'jump' : 'paw', 0);
      assert.equal(a.g.score, score + 1);
      assert.ok(a.g.star & (1 << i));
    }
    assert.deepEqual(a.s.night.stamps, [5]);
    assert.equal(a.s.cats[0].help, 3);
    if (boat) {
      a.press('paw', 0);
      a.wait(() => !a.s.boat.on);
    }
  }
});

test('first arrivals choose the nearest bank, then a large room spreads out without reserving lines', () => {
  for (const count of [4, 16]) {
    const a = festival(0, count);
    const banks = [0, 1, 2].map((i) => a.reel(i).bank);
    const target = (i) => {
      const s = game.projectForPhone(a.s, 'p' + i);
      const fromPhone = canal.target(s, s.night.games[5], s.cats[i]);
      assert.deepEqual(fromPhone, canal.target(a.s, a.g, a.s.cats[i]));
      return fromPhone;
    };
    const nearest = (i) => {
      const me = game.projectForPhone(a.s, 'p' + i).cats[i];
      return banks.reduce((a, b) => (distance(me, a) <= distance(me, b) ? a : b));
    };
    for (const [i] of a.s.cats.entries()) assert.deepEqual(target(i), nearest(i));
    const taken = target(1);
    a.walk(taken);
    assert.deepEqual(target(0), taken);
    if (count === 4) assert.deepEqual(target(1), taken);
    else assert.notDeepEqual(target(1), taken);
    // Even in a crowded room, a tap on the occupied float still walks
    // straight to it. An unclaimed line is only a suggestion.
    const p = game.projectForPhone(a.s, 'p1');
    assert.ok(canal.taps(p, p.cats[1]).some((t) => distance(t[3], taken) === 0));
    a.walk(taken, taken);
    assert.deepEqual(target(1), taken);
    assert.equal(game.projectForPhone(a.s, 'p1').prompt.key, game.projectForPhone(a.s, 'p0').prompt.key);
  }
});

test('a miss gives a wider catch without double-counting a whole room tugging the same line', () => {
  const a = festival(6, 16);
  const users = a.s.cats.map((_, i) => i);
  a.walk(...users.map(() => a.reel(1).bank));
  a.wait(() => distance(a.reel(1).fragment, a.reel(1).ring) > 133);
  const radius = a.reel(1).radius;
  a.press('paw', ...users);
  assert.equal(a.g.score, 0);
  assert.deepEqual(a.g.miss, [0, 1, 0]);
  assert.ok(a.reel(1).radius > radius);
  a.wait(() => a.reel(1).aligned);
  a.press('paw', ...users);
  assert.equal(a.g.score, 1);
  assert.equal(a.g.hit, 2);
  assert.equal(
    a.s.cats.reduce((sum, c) => sum + c.help, 0),
    1,
  );
  assert.ok(JSON.stringify(game.projectForPhone(a.s, 'p0').night.games[5]).length <= 80);
});

test('a pilot and shore cats can split the catch across a disconnect and a late arrival', () => {
  const a = festival(19, 2);
  a.walk(plan(a.s).JETTY, a.reel(2).bank);
  a.press('paw', 0);
  a.walk(a.reel(0).boat);
  a.wait(() => a.reel(0).perfect);
  a.press('meow', 0, 1);
  assert.equal(a.g.score, 0);
  a.press('jump', 0);
  assert.equal(a.g.hit, 1);
  a.leave(0);
  assert.equal(a.s.boat.on, '');
  a.join(2);
  a.wait(() => a.reel(2).aligned);
  a.press('paw', 1);
  assert.equal(a.g.hit, 5);
  a.walk(a.reel(2).bank, a.reel(1).bank);
  a.wait(() => a.reel(1).perfect);
  a.press('paw', 2);
  assert.equal(a.g.hit, 7);
  assert.deepEqual(a.s.night.stamps, [5]);
  assert.equal(a.s.cats.find((c) => c.id === 'p2').help, 1);
});

test('three lines can land in one tick and the phone keeps the whole lantern after the flight', () => {
  const a = festival(0, 3);
  const ids = [0, 1, 2];
  a.walk(...ids.map((i) => a.reel(i).bank));
  a.wait(() => ids.every((i) => a.reel(i).aligned));
  a.press('paw', ...ids);
  assert.equal(a.g.score, 3);
  assert.deepEqual(
    a.s.cats.map((c) => c.help),
    [1, 1, 1],
  );
  assert.deepEqual(a.s.night.stamps, [5]);
  const at = a.s.t;
  const shot = game.projectForPhone(a.s, 'p0');
  assert.deepEqual(shot.night.games[5].at, [at, at, at]);
  assert.ok(canal.lens(shot, shot.cats[0], 812, 375, true));
  a.wait(() => a.s.t - at > 1600);
  const after = game.projectForPhone(a.s, 'p1').night.games[5];
  assert.deepEqual(after.at, [0, 0, 0]);
  assert.equal(after.hit, 7);
  assert.equal(after.star, a.g.star);
});

test('all 32 tides on every bank stay accessible in all layouts', () => {
  const g = { at: [0, 0, 0], miss: [0, 0, 0], hit: 0 };
  for (let layout = 0; layout < LAYOUTS; layout++) {
    const world = plan({ layout });
    for (const i of [0, 1, 2]) {
      const positions = new Set();
      for (let n = 0; n < 32; n++) {
        const s = { layout, night: { at: 50, seed: n << (5 * i) }, t: 50 };
        const { bank, boat, ring } = moonReel(s, g, i);
        positions.add(JSON.stringify(bank));
        assert.ok(world.onFloor(bank.x, bank.z, 24));
        assert.ok(boat.x >= world.BOARD.x && boat.x <= world.BOARD.x + 1076);
        assert.ok(boat.z >= world.BOARD.z - 307 && boat.z <= world.BOARD.z + 350);
        assert.ok(distance(boat, ring) < 171);
        assert.ok(distance(bank, world.JETTY) > 350);
      }
      assert.ok(positions.size >= 5);
    }
  }
});

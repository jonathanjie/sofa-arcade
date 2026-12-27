import assert from 'node:assert/strict';
import test from 'node:test';
import { FLAG, JOB } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { startAfternoon, voidDeckCats as game } from './rules.mjs';

function neighbours(count, jobs = 0) {
  const cats = Array.from({ length: count }, (_, look) => ({ id: 'p' + look, look }));
  let state = startAfternoon(cats, '328', { layout: 4, jobs });
  function tick(orders = []) {
    state = game.step(state, orders);
  }
  function waitUntil(done) {
    for (let i = 0; i < 600 && !done(); i++) tick();
    assert.ok(done());
  }
  function walk(points) {
    tick(points.map(({ x, z }, i) => ({ playerId: cats[i].id, input: { kind: 'go', x, z } })));
    waitUntil(() => state.cats.every((c) => !c.route.length));
  }
  function press(...players) {
    tick(players.map((i) => ({ playerId: cats[i].id, input: { kind: 'paw' } })));
  }
  return {
    get s() {
      return state;
    },
    walk,
    press,
    tick,
    waitUntil,
  };
}

for (const [count, jobs] of [
  [8, 0],
  [16, JOB.dance],
]) {
  test(count + ' cats can share both phrases without double-counting a beat', () => {
    const a = neighbours(count, jobs);
    const { GONG, DRUMS } = plan(a.s);
    a.walk([GONG, ...a.s.cats.slice(1).map((_, i) => DRUMS[i % 3])]);
    a.press(0);
    for (const length of [3, 5]) {
      a.waitUntil(() => a.s.band.phase === 'echo');
      const phrase = a.s.band.tune;
      assert.equal(phrase.length, length);
      for (const [i, key] of phrase.entries()) {
        const group = a.s.cats.map((_, j) => j).filter((j) => j > 0 && (j - 1) % 3 === key);
        const start = a.s.t;
        a.press(...group);
        a.waitUntil(() => !a.s.cats.some((c) => c.leap));
        assert.equal(a.s.events.filter((e) => e.t > start && e.kind === 'drum' + key).length, 1);
        if (i + 1 < phrase.length) {
          assert.equal(a.s.band.phase, 'echo');
          assert.equal(a.s.band.beat, i + 1);
          // Give each cat time to lift its paw before a repeated note.
          a.waitUntil(() => a.s.t >= start + 200);
        }
      }
    }
    assert.ok(a.s.lights & FLAG.school);
    assert.ok(a.s.cats.slice(1).every((cat) => cat.help > 0));
  });
}

test('separate drums play in quick succession and a later wrong beat still restarts rehearsal', () => {
  const a = neighbours(5);
  const { GONG, DRUMS } = plan(a.s);
  const [first, second] = a.s.band.tune;
  a.walk([GONG, DRUMS[first], DRUMS[second], DRUMS[first], DRUMS[first]]);
  a.press(0);
  a.waitUntil(() => a.s.band.phase === 'echo');
  a.press(1);
  a.press(2);
  a.press(3); // Another cat played the first drum 100 ms behind the leader.
  assert.equal(a.s.band.phase, 'echo');
  assert.equal(a.s.band.beat, 2);
  assert.deepEqual(a.s.band.players, ['p1', 'p2', 'p3']);
  a.press(4);
  assert.equal(a.s.band.phase, 'again');
});

test('the main tap and two wheels turn together while a shared wheel turns only once', () => {
  const a = neighbours(4);
  const { TAP, VALVES } = plan(a.s);
  a.walk([TAP, VALVES[0], VALVES[0], VALVES[1]]);
  assert.equal(a.s.pipes, 4);
  a.press(0, 1, 2, 3);
  assert.equal(a.s.water, true);
  assert.equal(a.s.pipes, 7);
  assert.ok(a.s.lights & FLAG.garden);
  assert.deepEqual(a.s.growers, ['p0', 'p1', 'p3']);
});

test('a saved shared cooldown expires before each valve gets its own spring', () => {
  const a = neighbours(5);
  const { VALVES } = plan(a.s);
  a.walk([VALVES[0], VALVES[0], VALVES[1], VALVES[1], VALVES[1]]);
  const start = a.s.t;
  a.s.taps = start + 100;
  a.press(0);
  assert.equal(a.s.pipes, 4);
  a.press(1);
  a.press(2);
  assert.equal(a.s.pipes, 7);
  a.press(3);
  assert.equal(a.s.pipes, 7);
  a.waitUntil(() => a.s.t === start + 400);
  a.press(4);
  assert.equal(a.s.pipes, 5);
});

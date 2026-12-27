import assert from 'node:assert/strict';
import test from 'node:test';
import { cries, panOf, streetMix } from './ambience.mjs';
import { BELL, NEST } from './block.mjs';
import { karungGuni, collectorPose, collectorCry, hornTimes, squeezes, callDelay } from './karung-guni.mjs';
import { LAYOUTS, plan } from './plan.mjs';

const state = (cats, layout = 0, t = 0) => ({
  t,
  layout,
  cats,
  dusk: 0,
  lights: 0,
  boat: {},
  band: { phase: 'idle' },
});
const levels = (s) => Object.fromEntries(streetMix(s).nearby.map(([key, , volume]) => [key, volume]));

test('one source per activity whether one or sixteen cats are listening, across all layouts', () => {
  for (let layout = 0; layout < LAYOUTS; layout++) {
    const { STREETS, LAKE } = plan({ layout });
    const here = (i) => ({ x: STREETS[i].x + 920, z: STREETS[i].z + 610 });
    const solo = state([LAKE], layout);
    const crowd = state(Array(16).fill(LAKE), layout);
    assert.deepEqual(levels(solo), levels(crowd));
    const water = levels(solo).water;
    assert.ok(water > 0);
    assert.equal(levels(state([BELL], layout)).water, 0);
    const scattered = state([BELL, here(1), here(2), here(3), LAKE, here(4)], layout);
    const wide = levels(scattered);
    for (const name of ['market', 'school', 'tree', 'water', 'kopi']) assert.ok(wide[name] > 0);
    assert.ok(wide.water < water);
    assert.equal(wide.rain, 0);
    assert.ok(levels({ ...scattered, rain: 1 }).rain > 0);
    assert.ok(levels({ ...scattered, band: { phase: 'show' } }).school < wide.school / 5);
    const ending = { ...scattered, won: true, kaya: NEST };
    assert.deepEqual(levels(ending), levels({ ...ending, cats: [NEST] }));
    assert.ok(levels(ending).water < water * 0.13);
    // Two adjoining districts can overlap slightly along a short edge.
    assert.ok(levels(solo).market < water / 20);
    const market = state([here(1)], layout);
    assert.ok(levels(market).market > 0.09);
    assert.ok(levels(market).school < levels(market).market / 20);
  }
});

test('cart keeps its place and its phrasing on an irregular host clock', () => {
  const heard = [];
  let previous = 0;
  for (let ms = 0; ms < 300000; ms += 83) {
    const p = karungGuni(state([NEST], 0, ms));
    heard.push(...cries(p, ms - previous));
    previous = ms;
  }
  assert.deepEqual(
    heard,
    [0, 1, 2].flatMap((pass) => hornTimes.flatMap((_, i) => ['horn', 'honk', 'horn', 'honk', collectorCry(pass, i)])),
  );
  assert.equal(new Set(heard).size, 5);
  const first = karungGuni(state([NEST], 0, 2400 + hornTimes[0] + callDelay));
  assert.deepEqual(cries(first, 0), []);
  assert.deepEqual(cries(first, 1200), []);
  assert.deepEqual(cries(first, 50), ['shout']);
  assert.equal(karungGuni({ t: 12600, won: true }), null);
  const gesture = (delta) => collectorPose(karungGuni({ t: 2400 + hornTimes[0] + delta }));
  for (const ms of squeezes) {
    assert.ok(gesture(ms + 100).honk > 0.5);
    assert.equal(gesture(ms + 220).honk, 0);
  }
  // A stalled frame must never play two squeezes on the same tick.
  const late = karungGuni({ t: 2400 + hornTimes[0] + squeezes[1] + 30 });
  assert.deepEqual(cries(late, 310), ['honk']);
  assert.ok(gesture(callDelay + 250).mouth > 0.5);
  assert.equal(collectorPose(first, true).mouth, 0);
  const tip = karungGuni({ t: 8250, cats: [{ ...karungGuni({ t: 8250 }), meow: 325 }] });
  assert.ok(collectorPose(tip).nod > 0.95);
});

test('the first snapshot after opening the map can centre a source before the lens is ready', () => {
  const s = state([{ x: 400 }, { x: 1800 }]);
  assert.equal(panOf({ x: 1100, z: 130 }, s), 0);
  assert.ok(panOf(BELL, s) < 0);
  assert.equal(panOf(null, s), 0);
  assert.equal(panOf(BELL, state([])), 0);
});

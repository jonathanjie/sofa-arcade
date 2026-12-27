import assert from 'node:assert/strict';
import test from 'node:test';
import { voidDeckCats as game, startAfternoon } from './rules.mjs';
import { programme } from './festival.mjs';
import { noise } from './reactions.mjs';
import { ARCH, LIT } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { NEEDS } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { festivalSpotlight } from '../../../ui/party/games/void-deck-cats/festival.mjs';
import { LAYOUTS, plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';

const player = { id: 'pip', name: 'Pip', look: 1 };
const paw = [{ playerId: player.id, input: { kind: 'paw' } }];
const phone = (s) => game.projectForPhone(s, player.id);
function square() {
  const s = startAfternoon([player], 'pm', { festival: [0, 2, 5] });
  s.lights = LIT;
  s.done = NEEDS;
  Object.assign(s.cats[0], ARCH);
  return s;
}

test('daylight hides the programme, then only three stamps open the walk', () => {
  let s = square();
  s.lights = 15;
  s = game.step(s, []);
  assert.equal(phone(s).night, undefined);
  assert.equal(game.projectForTv(s).night, undefined);
  s.lights = LIT;
  s = game.step(s, paw);
  assert.equal(s.parade, 0);
  assert.ok(s.night.at > 0);
  const [a, b, c] = s.night.order;
  s.night.games[c].score = 3;
  s.night.games[b].score = 3;
  s = game.step(s, []);
  assert.deepEqual(phone(s).night.stamps, [b, c]);
  s.cats[0].paw = 0;
  s = game.step(s, paw);
  assert.equal(s.parade, 0);
  s.night.games[a].score = 3;
  s = game.step(s, []);
  s.cats[0].paw = 0;
  s = game.step(s, paw);
  assert.equal(s.parade, 1);
  const saved = JSON.parse(JSON.stringify(s));
  const scene = game.projectForTv(game.step(saved, []));
  assert.deepEqual(scene.night.stamps, [b, c, a]);
  assert.deepEqual(scene.night.games, {});
  assert.deepEqual(scene.night, phone(s).night);
});

test('a saved afternoon from before the festival keeps its original parade', () => {
  let s = square();
  delete s.night;
  s = game.step(s, paw);
  assert.equal(s.parade, 1);
  assert.equal(phone(s).night, undefined);
  assert.equal(game.rematch(s), undefined);
  assert.equal(game.step(JSON.parse(JSON.stringify(s)), []).parade, 1);
  const next = game.createRound([player], 'fresh', 2, { rematch: game.rematch(s) });
  assert.equal(new Set(next.night.order).size, 3);
});

test('a remote stamp still reaches a busy phone through a chorus of meows', () => {
  let s = square();
  Object.assign(s.cats[0], { x: 500, z: 300 });
  s = game.step(s, []);
  s.night.games[5].score = 3;
  s = game.step(s, []);
  for (let i = 0; i < 16; ++i) noise(s, s.cats[0], 'meow');
  for (const v of [phone(s), game.projectForTv(s)]) {
    assert.deepEqual(v.night.stamps, [5]);
    assert.ok(v.events.some((e) => e.kind === 'light'));
    assert.ok(v.events.some((e) => e.kind === 'meow'));
    assert.equal(v.events.at(-1).n, s.next);
    assert.ok(v.events.every((e, i) => !i || v.events[i - 1].n < e.n));
  }
});

test('every distinct order of stalls leaves exactly two new games for next time', () => {
  const seen = new Set();
  for (let seed = 0; seed < 60; ++seed) {
    const order = programme(seed);
    assert.equal(new Set(order).size, 3);
    seen.add(order.join(','));
    for (let replay = 0; replay < 6; ++replay) {
      const next = programme(replay, order);
      assert.equal(new Set(next).size, 3);
      assert.equal(new Set([...order, ...next]).size, 5);
      assert.ok(!next.includes(4));
    }
  }
  assert.equal(seen.size, 60);
});

test('TV follows the stalls occupied by the cats, then points them to the next open one', () => {
  for (let layout = 0; layout < LAYOUTS; layout++) {
    const state = startAfternoon([player, { id: 'tom', look: 0 }], 'after-school', { layout, festival: [5, 2, 0] });
    state.lights = LIT;
    const s = game.projectForTv(game.step(state, []));
    const world = plan(s);
    const choice = beats => {
      s.t = s.night.at + beats * 6500;
      return festivalSpotlight(s, world);
    };
    for (const cat of s.cats) Object.assign(cat, world.DRUMS[0]);
    assert.deepEqual([0, 1, 2, 3].map(choice), [2, 2, 2, 2]);
    Object.assign(s.cats[0], world.STOPS[5]);
    assert.deepEqual([0, 1, 2, 3].map(choice), [5, 2, 5, 2]);
    s.night.games[2].score = 3;
    s.night.games[5].score = 3;
    s.night.stamps = [2, 5];
    assert.equal(choice(4), 0);
  }
});

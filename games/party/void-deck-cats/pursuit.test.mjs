import assert from 'node:assert/strict';
import test from 'node:test';
import { BOX, NEST, RACK, SEAT, SLIPPER, distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { startAfternoon, voidDeckCats as game } from './rules.mjs';

const across = { x: 1450, z: 763 };
const go = ({ x, z }) => ({ kind: 'go', x, z });

function play(count = 1) {
  const players = Array.from({ length: count }, (_, look) => ({ id: 'p' + look, look, style: '6157' }));
  let s = startAfternoon(players, 'tag', { layout: 0, jobs: 0 });
  function step(action, i = 0) {
    const input = typeof action === 'string' ? { kind: action } : action;
    const commands = input ? [{ playerId: players[i].id, input: game.normalizeInput(input) }] : [];
    s = game.step(s, commands);
  }
  function wait(ms) {
    for (let t = 0; t < ms; t += 50) step();
  }
  function until(done) {
    for (let n = 0; !done() && n < 160; n++) step();
    assert.ok(done());
  }
  function walk(place) {
    step(go(place));
    until(() => !s.cats[0].route.length);
  }
  return {
    get s() {
      return s;
    },
    step,
    wait,
    until,
    walk,
    cat: (i = 0) => s.cats[i],
    adult: (i = 0) => s.people[i],
    caught: () => s.events.find((e) => e.kind === 'caught')?.who,
  };
}

// Use the actual paw and map walk, including the pounce over the washing line.
function run(key, count = 1, target = key === 'tiger' ? NEST : across) {
  const a = play(count);
  const laundry = key === 'tiger';
  a.walk(laundry ? RACK : SLIPPER);
  a.step('paw');
  if (laundry) a.wait(650);
  assert.equal(a.cat().item, key);
  a.step(go(target));
  const owner = () => a.adult(laundry ? 1 : 0);
  a.until(() => owner().reach > a.s.t);
  assert.equal(owner().reach - a.s.t, 550);
  return { a, owner };
}

for (const key of ['slipper', 'tiger']) {
  test(key + ' carrier gets one visible warning, then loses the item on a straight run', () => {
    const { a, owner } = run(key, 16);
    const { target, reach, yaw } = owner();
    assert.ok(Number.isFinite(yaw));
    assert.equal(Math.sign(Math.sin(yaw)), owner().face);
    const checkpoint = JSON.parse(JSON.stringify(a.s));
    while (a.s.t < reach) {
      assert.equal(a.cat().item, key);
      assert.equal(owner().yaw, yaw);
      assert.deepEqual(owner().target, target);
      const phone = game.projectForPhone(a.s, a.cat().id);
      assert.ok(Buffer.byteLength(JSON.stringify(phone)) <= game.phoneSnapshotBytes);
      for (const view of [phone, game.projectForTv(a.s)]) {
        const visible = view.people.find((p) => p.id === owner().id);
        assert.equal(visible.reach, reach - a.s.t);
        assert.equal(visible.yaw, +yaw.toFixed(2));
        assert.equal(visible.target, undefined);
      }
      assert.equal(a.s.people.filter((p) => p.mode === 'pursuit').length, 1);
      const before = owner();
      a.step();
      assert.ok(distance(before, owner()) < 18, 'no snapping to the runner');
    }
    assert.equal(a.caught(), 'p0');
    assert.equal(a.cat().item, '');
    assert.equal(owner().carry, key);
    assert.equal(owner().reach, 0);
    assert.ok(distance(owner(), a.cat()) < 59);
    let replay = checkpoint;
    while (replay.t < reach) replay = game.step(replay, []);
    assert.deepEqual(game.projectForTv(replay), game.projectForTv(a.s));
  });

  test(key + ' carrier jumps clear at the warning, leaving time to get away', () => {
    const { a, owner } = run(key);
    a.wait(200);
    a.step('jump');
    a.wait(300);
    assert.equal(owner().reach, 0);
    assert.ok(owner().watch > a.s.t);
    assert.equal(a.caught(), undefined);
    a.until(() => !a.cat().route.length);
    assert.equal(a.cat().item, key);
    if (key === 'tiger') {
      a.step('paw');
      assert.equal(a.s.things.find((t) => t.key === key).where, 'nest');
    }
  });
}

test('a sharp turn beats the committed reach, but stopping in the open invites another try', () => {
  const { a, owner } = run('slipper');
  const first = owner().reach;
  a.wait(150);
  a.step(go({ x: a.cat().x, z: a.cat().z + 145 }));
  a.wait(350);
  assert.equal(a.cat().item, 'slipper');
  assert.ok(distance(owner(), a.cat()) > 65);
  a.until(() => owner().reach > first);
  assert.equal(owner().reach - a.s.t, 550);
  a.wait(550);
  assert.equal(a.caught(), 'p0');
});

test('a close caller gets watched, a distant call leaves the cushion free for a lone cat', () => {
  const close = play();
  close.walk(SEAT);
  close.step('meow');
  close.step('paw');
  close.walk(NEST);
  assert.equal(close.caught(), 'p0');

  const lure = play();
  lure.walk({ x: 746, z: 620 });
  lure.step('meow');
  lure.walk(SEAT);
  lure.step('paw');
  lure.walk(NEST);
  assert.equal(lure.cat().item, 'cushion');
  lure.step('paw');
  assert.ok(lure.s.done);
});

test('Lim can reach over his own stool when a cat stays beside the cushion', () => {
  const a = play();
  a.walk(SEAT);
  a.step('meow');
  a.step('paw');
  a.wait(500);
  assert.ok(a.adult().reach > a.s.t);
  assert.equal(a.adult().walk, false);
  assert.equal(a.adult().face, 1);
  a.wait(600);
  assert.equal(a.caught(), 'p0');
  assert.ok(distance(a.cat(), a.adult()) >= 48);
});

test('a friend can draw Lim away during a swipe, the runner cannot fool him with a meow', () => {
  for (const caller of [0, 1]) {
    const { a, owner } = run('slipper', 2);
    a.step('meow', caller);
    a.wait(500);
    assert.equal(owner().reach, 0);
    assert.equal(a.caught(), caller ? undefined : 'p0');
    assert.equal(a.cat().item, caller ? 'slipper' : '');
    assert.equal(a.cat(1).help, caller);
  }
});

test('a pass resets the warning for the new holder without extending the chase', () => {
  const { a, owner } = run('slipper', 2);
  const { reach, deadline } = owner();
  a.step('paw');
  assert.equal(owner().reach, 0);
  a.step('paw', 1);
  assert.equal(a.cat(1).item, 'slipper');
  a.until(() => owner().reach > reach);
  assert.equal(owner().deadline, deadline);
  assert.equal(owner().reach - a.s.t, 550);
  a.wait(550);
  assert.equal(a.caught(), 'p1');
});

test('the box breaks sight, but leaving towards Lim before he turns around restarts pursuit', () => {
  for (const wait of [300, 2100]) {
    const { a, owner } = run('slipper', 1, { x: BOX.x - 74, z: BOX.z });
    a.wait(250);
    a.step('jump');
    a.until(() => !a.cat().route.length);
    a.step('jump');
    a.until(() => a.cat().hide);
    assert.equal(owner().mode, 'look');
    a.wait(wait);
    a.step({ kind: 'move', x: -1, z: 0 });
    a.wait(700);
    assert.ok(!a.cat().hide);
    assert.equal(a.cat().item, 'slipper');
    assert.equal(owner().mode === 'pursuit', wait === 300);
  }
});

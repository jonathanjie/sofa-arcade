import assert from 'node:assert/strict';
import test from 'node:test';
import { balance, followPan, roomPan, screenPan, stereo } from './spatial.mjs';

test('the illustrated view and a rotated world use the same on-screen stereo space', () => {
  const paper = { x: -90, w: 640, k: 2 };
  assert.equal(screenPan({ x: 205 }, paper), 0);
  assert.equal(screenPan({ x: 285 }, paper), 0.36);
  const lens = { x: 270, z: 520, w: 640, k: 2, sin: 1, cos: 0 };
  assert.equal(screenPan({ x: 270, z: 440 }, lens), 0.36);
  assert.equal(screenPan({ x: 400, z: 600 }, lens), -0.36);
  assert.equal(screenPan(null, lens), 0);
  assert.equal(screenPan({ x: 200 }, null), 0);
  assert.equal(balance(NaN), 0);
  assert.equal(balance(-5), -balance(5));
  assert.ok(balance(5) < 1);
});

test('an isometric room ignores height and distance along the viewing axis', () => {
  const centre = [10, 4, 9];
  assert.equal(roomPan({ x: 16, z: 15 }, centre, 30), 0);
  assert.ok(roomPan({ x: 16, z: 10 }, centre, 30) > 0);
  assert.ok(roomPan({ x: 1, z: 10 }, centre, 30) < 0);
  assert.equal(roomPan(null, centre, 30), 0);
  assert.equal(roomPan({ x: 1, z: 5 }, centre, 0), 0);
});

test('a mono browser still feeds the host fader and a stereo browser eases across it', () => {
  let routed, changed;
  const ctx = {
    currentTime: 4,
    createGain: () => ({
      context: ctx,
      connect: (to) => {
        routed = to;
      },
      gain: { value: 1 },
    }),
  };
  const bus = { context: ctx };
  const mono = stereo(bus, 0.8);
  assert.equal(routed, bus);
  followPan(mono, -0.6);
  assert.equal(mono.gain.value, 1);
  ctx.createStereoPanner = () => ({
    ...ctx.createGain(),
    pan: {
      setTargetAtTime: (...args) => {
        changed = args;
      },
    },
  });
  const channel = stereo(bus, 1.3);
  assert.equal(channel.pan.value, balance(1.3));
  followPan(channel, -3, 0.12);
  assert.deepEqual(changed, [balance(-3), 4, 0.12]);
});

import test from 'node:test';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { SCORE, eventsForBar, eventsForEffect } from './score.mjs';
import { eventsForEffect as directEffects } from './effects.mjs';
import { measurements } from './offline-render.mjs';

const cueNames = ['menu-select', 'menu-back', 'menu-confirm'];
const bars = SCORE.bars.map((_, index) => eventsForBar(index));

function validateEvents(events, beats) {
  let previousBeat = 0;
  for (const note of events) {
    assert.deepEqual(Object.keys(note).sort(), ['beat', 'duration', 'instrument', 'level', 'pitch']);
    assert.ok(['woodwind', 'bass', 'pizzicato', 'bell', 'kick', 'rim', 'sweep', 'felt'].includes(note.instrument));
    assert.ok(Number.isInteger(note.pitch) && note.pitch >= 0 && note.pitch <= 127);
    assert.ok(Number.isFinite(note.beat) && note.beat >= previousBeat);
    assert.ok(Number.isFinite(note.duration) && note.duration > 0 && note.beat + note.duration <= beats);
    assert.ok(Number.isFinite(note.level) && note.level > 0 && note.level <= .22);
    previousBeat = note.beat;
  }
}

test('menu arrangements share safe fallback and wrap semantics and return fresh events', () => {
  for (const [index, events] of bars.entries()) {
    for (const mode of ['menu', 'lobby', 'play', 'unknown', '__proto__', 'toString', null, {}, Symbol('mode')]) {
      assert.deepEqual(eventsForBar(index, mode), events);
    }
  }
  assert.deepEqual(eventsForBar(bars.length), bars[0]);
  assert.deepEqual(eventsForBar(-1), bars.at(-1));
  assert.deepEqual(eventsForBar(-.1), bars.at(-1));
  assert.deepEqual(eventsForBar(4.9), bars[4]);
  for (const index of [NaN, Infinity, -Infinity, '2', null, undefined, {}, 1n, Symbol('index')]) {
    assert.deepEqual(eventsForBar(index), bars[0]);
  }
  function assertFrozen(value) {
    if (value && typeof value === 'object') {
      assert.ok(Object.isFrozen(value));
      Object.values(value).forEach(assertFrozen);
    }
  }
  assertFrozen(SCORE);
  const changed = eventsForBar(0);
  changed[0].pitch = 127;
  changed.pop();
  assert.deepEqual(eventsForBar(0), bars[0]);
});

test('the three navigation cues retain their G-major pitches and unrelated cues stay silent', () => {
  assert.equal(eventsForEffect, directEffects);
  for (const name of cueNames) {
    const cue = eventsForEffect(name);
    assert.ok(cue.length > 0 && cue.length <= 4);
    validateEvents(cue, 1.5);
    assert.ok(cue.every(note => [55, 67, 71, 74].includes(note.pitch)));
    const changed = eventsForEffect(name);
    changed[0].level = 1;
    changed.push({});
    assert.deepEqual(eventsForEffect(name), cue);
  }
  for (const name of [undefined, null, {}, 4, 'unknown', '__proto__', 'toString', Symbol('cue')]) {
    assert.deepEqual(eventsForEffect(name), []);
  }
});

test('runtime modules import and generate events without browser, I/O, randomness or clocks', () => {
  const url = new URL('./score.mjs', import.meta.url).href;
  const script = `
    const forbidden = () => { throw new Error('forbidden runtime dependency'); };
    Math.random = Date.now = globalThis.setTimeout = globalThis.setInterval = forbidden;
    for (const key of ['window', 'document', 'localStorage', 'AudioContext', 'fetch']) {
      Object.defineProperty(globalThis, key, { get: forbidden });
    }
    const { SCORE, eventsForBar, eventsForEffect } = await import(${JSON.stringify(url)});
    for (let bar = 0; bar < SCORE.bars.length; bar++) eventsForBar(bar, 'lobby');
    eventsForEffect('menu-confirm');
  `;
  assert.doesNotThrow(() => execFileSync(process.execPath, ['--input-type=module', '-e', script], { timeout: 10000 }));
});

test('swing moves the upbeats while the bass and drums hold the four quarters from end to end', () => {
  assert.equal(SCORE.beatsPerBar, 4);
  assert.ok(SCORE.bpm >= 80 && SCORE.bpm <= 120);
  assert.equal(bars.length % SCORE.phraseBars, 0);
  for (const events of bars) {
    validateEvents(events, SCORE.beatsPerBar);
    for (const [beat, instrument] of ['kick', 'rim', 'kick', 'rim'].entries()) {
      const hits = events.filter(note => note.beat === beat && note.instrument === instrument);
      assert.equal(hits.length, 1);
      if (instrument === 'kick') assert.ok(events.some(n => n.instrument === 'bass' && n.beat === beat));
    }
    for (const note of events) {
      assert.ok(Math.abs(note.beat * 3 - Math.round(note.beat * 3)) < 1e-9, 'triplet grid');
      if (note.instrument === 'sweep') assert.equal(Math.round(note.beat * 3) % 3, 2);
    }
  }
});

test('a recurring piano phrase frames the bridge and leads home across the loop boundary', () => {
  const parts = Map.groupBy(SCORE.bars, bar => bar.section);
  const lead = SCORE.bars.flatMap(bar => bar.melody);
  const [first, answer, bridge, last] = [...parts.values()];
  assert.equal(parts.size, 4);
  assert.deepEqual(first[0].melody, answer[0].melody);
  assert.deepEqual(first[0].melody, last[0].melody);
  assert.notDeepEqual(first, answer);
  assert.notDeepEqual(first.map(b => b.melody), last.map(b => b.melody));
  assert.ok(bridge.every(bar => bar.melody.every(n => n.instrument === 'woodwind')));
  assert.ok(lead.some(n => n.duration > 2), 'give the melody some breath');
  assert.ok(lead.every((n, i) => Math.abs(n.pitch - lead[(i + 1) % lead.length].pitch) <= 7),
    'the tune stays singable over the repeat');
  const root = bar => bar.events.find(n => n.instrument === 'bass' && n.beat === 0).pitch;
  assert.equal((root(last.at(-1)) - root(first[0]) + 12) % 12, 7, 'dominant bass returns to the tonic');
  for (const bar of SCORE.bars) {
    const held = bar.melody;
    for (let i = 1; i < held.length; i++) assert.ok(held[i - 1].beat + held[i - 1].duration <= held[i].beat);
    for (const note of held) assert.ok(bar.events.includes(note));
  }
});

test('stereo signal checks catch a jump or clipped sample on either speaker', () => {
  const pcm = samples => Buffer.from(new Float32Array(samples).buffer);
  const signal = measurements(pcm([0, .25, -.25, -.5, 0, 1]));
  assert.equal(signal.frames, 3);
  assert.equal(signal.clipped, 1);
  assert.equal(signal.boundaryStep, .75);
  assert.throws(() => measurements(pcm([0, NaN])));
  assert.throws(() => measurements(pcm([0])));
});

test('the saved stereo previews match the actual menu graph, instrument bank and gain checks', () => {
  const script = new URL('./audio-preview.mjs', import.meta.url);
  execFileSync(process.execPath, [fileURLToPath(script), '--verify'], { timeout: 10000 });
});

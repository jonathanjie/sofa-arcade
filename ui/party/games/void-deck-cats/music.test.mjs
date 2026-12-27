import test from 'node:test';
import assert from 'node:assert/strict';
import { themes, cue } from './music.mjs';

test('the lobby and street band share a downbeat and a home key when the room starts', () => {
  const { lobby, street } = themes;
  const beat = 60 / lobby.SCORE.bpm;
  assert.equal(lobby.SCORE.bpm, street.SCORE.bpm);
  assert.equal(lobby.SCORE.key, street.SCORE.key);
  assert.equal(lobby.SCORE.suite, street.SCORE.suite);
  assert.equal(lobby.SCORE.beatsPerBar, street.SCORE.beatsPerBar);
  const { bars, url } = street.SCORE.opening;
  // The acoustic performance resolves at 48 seconds. A silent or late load
  // must still carry the pianist through the same number of measures.
  assert.equal(bars * street.SCORE.beatsPerBar * beat, 48);
  assert.ok(lobby.SCORE.preload.includes(url));
  const reply = street.eventsForBar(bars);
  assert.ok(reply.some(n => n.beat === 0 && n.instrument === 'bass' && n.pitch % 12 === 5));
  assert.ok(reply.some(n => n.instrument === 'lute'));
  for (const bar of lobby.SCORE.bars) {
    for (const [beat, drum] of ['kick', 'rim', 'kick', 'rim'].entries()) {
      assert.ok(bar.some(n => n.beat === beat && n.instrument === drum));
    }
    for (const attack of bar) assert.ok(Number.isInteger(attack.beat * 2), 'straight eighths');
  }
});

test('the five movements keep a complete playable score if the audio files cannot load', () => {
  const tunes = new Set();
  for (const { SCORE, eventsForBar } of Object.values(themes)) {
    assert.ok(SCORE.preload.includes(SCORE.kit));
    assert.deepEqual(eventsForBar(SCORE.bars.length), eventsForBar(0));
    tunes.add(JSON.stringify(SCORE.bars.map(bar => bar.filter(n => ['felt', 'woodwind'].includes(n.instrument)).map(n => n.pitch))));
    for (let i = 0; i < SCORE.bars.length; i++) {
      const bar = eventsForBar(i);
      assert.ok(bar.some(n => n.instrument === 'bass' && n.beat === 0));
      for (const n of bar) {
        assert.ok(n.beat >= 0 && n.duration > 0 && n.beat + n.duration <= SCORE.beatsPerBar);
        assert.ok(Number.isInteger(n.pitch) && n.pitch > 0 && n.pitch < 128);
        assert.ok(n.level > 0 && n.level < .25);
      }
    }
  }
  assert.equal(tunes.size, Object.keys(themes).length);
  assert.equal(cue({ night: { at: 0 } }), 'street');
  assert.equal(cue({ night: { at: 0 }, rain: 20 }), 'rain');
  assert.equal(cue({ night: { at: 20 } }), 'festival');
  assert.equal(cue({ night: { at: 20 }, parade: 1 }), 'walk');
  assert.equal(cue({ parade: 1 }), 'walk');
});

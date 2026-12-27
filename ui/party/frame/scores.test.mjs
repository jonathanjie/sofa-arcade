import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTY_GAMES } from '../../../games/party/registry.mjs';
import { contact, roundScore } from './scores.mjs';

test('each short game has a distinct loop, while story games keep their own conductor', () => {
  const scores = new Set();
  for (const { id } of PARTY_GAMES) {
    const music = roundScore(id);
    if (['bethlehem-dossier', 'nobody-got-past-us', 'void-deck-cats'].includes(id)) {
      assert.equal(music, null);
      continue;
    }
    const { bars, beatsPerBar, bpm } = music.SCORE;
    assert.ok(bpm > 60 && bpm < 180);
    assert.equal(bars.length, 16);
    assert.deepEqual(music.eventsForBar(bars.length), music.eventsForBar(0));
    for (const bar of bars) {
      assert.ok(bar.length);
      for (const note of bar) {
        assert.ok(Number.isFinite(note.pitch) && note.pitch >= 30 && note.pitch <= 90);
        assert.ok(note.beat >= 0 && note.beat + note.duration <= beatsPerBar);
        assert.ok(note.level > 0 && note.level < .15);
        if (id === 'tug-of-yarn') assert.equal(note.instrument, 'viol');
      }
    }
    scores.add(JSON.stringify(bars));
  }
  assert.equal(scores.size, 11);
});

test('a repeated host snapshot or round change cannot replay a hit', () => {
  for (const [gameId, cue, scene] of [
    ['balloon-bop', 'bop', n => ({event:{id:n}})],
    ['timber-rush', 'chop', n => ({trees:[{id:'t',logs:n}]})],
    ['head-hop', 'hop', n => ({players:[{id:'p',hits:n}]})],
    ['paper-skies', 'wind', n => ({events:[{id:n,kind:'loop'}]})],
  ]) {
    const before = { gameId, phase:'playing', round:1, scene:scene(1) };
    const after = { ...before, scene:scene(2) };
    assert.equal(contact(after, before), cue);
    assert.ok(!contact(after, after));
    assert.ok(!contact({ ...after, round:2 }, before));
    assert.ok(!contact(after, undefined));
  }
});

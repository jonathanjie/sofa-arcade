import assert from 'node:assert/strict';
import test from 'node:test';
import { AFTER_GUARD, AFTER_PEACE, LAST_PAGES, OPENING } from './copy.mjs';
import { conduct, cueOf, music } from './music.mjs';

const story = page => ({ stage: 'story', page });
const play = (part, phase) => ({ stage: 'play', part, phase });

test('one musical clock follows the watches and leaves room for the knocks and the last bolt', () => {
  for (const page of OPENING) assert.equal(cueOf(story(page)), 'opening');
  assert.equal(cueOf({ stage: 'job' }), 'opening');
  assert.equal(cueOf(play(1, 'locks')), 'garden');
  for (const phase of ['watch1', 'watch2']) assert.equal(cueOf(play(1, phase)), 'watch');
  for (const scene of [play(1, 'last'), { stage: 'quake' }, story('seal'), story('dawn')]) assert.equal(cueOf(scene), null);
  for (const page of ['bargain', 'ledger', ...AFTER_GUARD]) assert.equal(cueOf(story(page)), 'guard');
  assert.equal(cueOf(play(2, 'table')), 'guard');
  for (const phase of ['work', 'count', 'shut']) assert.equal(cueOf(play(3, phase)), null);
  assert.equal(cueOf({ stage: 'ending' }), null);
});

test('Peace runs from the first page after the bolt through going home, the credits and the last page', () => {
  const changes = [];
  const score = conduct({
    setScore(id, movement) {
      assert.equal(id, 'nobody-got-past-us');
      changes.push(movement);
    },
    setContext({ role, view }) {
      assert.equal(role, 'host');
      changes.push(view);
    },
  });
  const scenes = [
    play(3, 'shut'), { stage: 'ending' }, ...AFTER_PEACE.map(story), play(3, 'home'),
    { stage: 'past' }, ...LAST_PAGES.map(story), { ...story(LAST_PAGES.at(-1)), won: true },
  ];
  for (const scene of scenes) {
    score(cueOf(scene));
    score(cueOf(scene));
  }
  assert.deepEqual(changes, ['waiting', music.peace, 'game']);
  score(cueOf(story(OPENING[0])));
  assert.deepEqual(changes.slice(3), [music.opening, 'game']);
});

test('the 40-second performance and its instrumental fallback end on the same downbeat', () => {
  const { opening, bpm, beatsPerBar } = music.peace.SCORE;
  assert.equal(opening.bars * beatsPerBar * 60 / bpm, 40);
  assert.ok(opening.bars < music.peace.SCORE.bars.length);
  for (const movement of Object.values(music)) {
    const { SCORE, eventsForBar, eventsForEffect } = movement;
    assert.equal(SCORE.suite, music.peace.SCORE.suite);
    assert.ok(SCORE.preload.includes(opening.url));
    assert.deepEqual(eventsForBar(SCORE.bars.length), eventsForBar(0));
    for (const bar of SCORE.bars) {
      assert.ok(bar.length);
      for (const note of bar) {
        assert.ok(note.beat >= 0 && note.beat < SCORE.beatsPerBar);
        assert.ok(note.duration > 0 && note.level > 0 && Number.isFinite(note.pitch));
        if (note.take) assert.ok(SCORE.preload.includes(note.take) && note.rate > 0);
      }
    }
    for (const name of ['join', 'move', 'bank']) {
      assert.ok(eventsForEffect(name).length);
      const seconds = ({ duration }) => Math.round(duration * 60_000 / SCORE.bpm);
      assert.deepEqual(eventsForEffect(name).map(seconds), music.peace.eventsForEffect(name).map(note => Math.round(note.duration * 60_000 / bpm)));
    }
  }
});

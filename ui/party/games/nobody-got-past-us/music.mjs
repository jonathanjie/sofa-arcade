/**
 * Behind Closed Doors. The four rising notes of the last scene are heard first
 * in minor, over the wages on the bench. The garden and the guards keep
 * interrupting that last note. Only the friends at supper get the whole tune.
 *
 * The first 12 bars of Peace are a 40 s acoustic performance made with Sound.
 * All movements, including a fallback for those bars, use the arcade clock.
 */
import { AFTER_GUARD, AFTER_PEACE, LAST_PAGES } from './copy.mjs';

const morning = '/assets/party/nobody-got-past-us/morning.mp3';
const drum = '/assets/party/nobody-got-past-us/skin.mp3';
const chords = {
  d: [38, 50, 57, 65], a: [45, 52, 57, 60], g: [43, 50, 58, 62], s: [45, 52, 57, 62],
  B: [46, 53, 58, 62], F: [41, 53, 57, 60], C: [48, 52, 55, 62], A: [45, 52, 57, 61],
  D: [38, 54, 57, 62], G: [43, 50, 59, 62], b: [47, 54, 59, 62], e: [40, 52, 59, 67],
};
// Each line is a chord followed by [pitch, start, length] in quarter notes.
// Empty space is where someone in the room will be speaking.
const silver = [
  ['d', [62, .5, .63], [64, 1.25, .62], [65, 2, 1.72]], ['a', [69, .04, 2.43]],
  ['B', [65, 1, .73], [64, 1.8, .4], [62, 2.26, 1.42]], ['F', [60, 0, 1.86]],
  ['g', [58, .51, .7], [60, 1.33, .56], [62, 2, 1.5]], ['d', [57, 0, .93], [65, 1.48, 1.46]],
  ['s', [64, .53, .87], [62, 1.53, 1.41]], ['A', [61, 0, 1.73]],
];
const oil = [
  ['d', [57, .5, .48], [62, 1, .47], [64, 1.54, .37], [65, 2, .86]], ['g', [67, .51, 1.44], [62, 2.5, .8]],
  ['C', [64, 0, 1.43], [67, 1.5, .46], [69, 2.03, 1.22]], ['F', [65, .02, 1.86]],
  ['B', [62, .5, .46], [65, 1, .42], [69, 1.51, .9], [70, 2.5, .95]], ['g', [67, 0, 1.2], [65, 1.51, .43], [62, 2.06, 1.34]],
  ['A', [64, 0, .48], [62, .52, .42], [61, 1, .84], [57, 2, .85]], ['d', [62, 0, 2.3]],
];
const footsteps = [
  ['d', [50, 0, .76], [57, 1.52, .43], [62, 2, 1.07]], ['d', [64, .04, .88], [65, 1, .77]],
  ['B', [65, .51, .42], [62, 1, .95], [58, 2, .92]], ['s'],
  ['g', [55, 0, .98], [58, 1.52, .43], [62, 2, .97]], ['C', [60, .04, .88], [64, 1, 1.75]],
  ['s', [62, .52, .82], [64, 1.5, .46], [62, 2, .89]], ['A', [61, 0, 1.24]],
];
const torn = [
  ['a', [64, .51, .71], [60, 1.5, .42], [57, 2, 1.61]], ['B', [58, .02, .73], [62, 1, 1.48]],
  ['d', [65, 0, .95], [64, 1.51, .39], [62, 2, 1.14]], ['s', [57, .5, 1]],
  ['g', [62, 0, .93], [58, 1.52, .68], [55, 2.5, 1.09]], ['B', [53, 0, 1.42], [58, 1.55, .44], [60, 2, .84]],
  ['s', [62, .54, 1.36], [64, 2, .89]], ['A'],
];
const table = [
  ['D', [62, .5, .46], [64, 1, .44], [66, 1.5, 2.33]], ['D'],
  ['D', [62, .5, .46], [64, 1, .44], [66, 1.5, .8], [69, 2.5, 1.48]], ['D', [69, 0, 1.87]],
  ['D', [62, .5, .46], [64, 1, .44], [66, 1.5, 2.1]], ['D'],
  ['G', [67, .51, .46], [66, 1.02, .43], [62, 1.5, 2.1]], ['D'],
  ['b', [67, .58, .43], [69, 1.04, .46], [73, 1.52, .84], [74, 2.5, 1.45]], ['A', [73, 0, 1.72], [69, 2, 1.57]],
  ['G', [71, .03, 1.86], [67, 2.02, .92]], ['D', [62, 0, 2.75]],
];
const light = [
  ['D', [62, .5, .67], [64, 1.26, .62], [66, 2, 1.72]], ['G', [69, .03, 1.52], [67, 2, 1.1]],
  ['b', [66, 0, .93], [69, 1, .47], [74, 1.52, 1.92]], ['A', [73, .01, 1.4], [69, 1.5, 1.42]],
  ['G', [71, .51, .92], [69, 1.5, .45], [67, 2, 1.8]], ['e', [64, .03, 1.84], [62, 2, .84]],
  ['A', [61, .5, .45], [64, 1, 1.4], [69, 2.5, .78]], ['D', [62, 0, 2.76]],
];

function play(lines, lead, strength, pulse = 0) {
  return lines.map(([chord, ...melody], i) => {
    const [bass, middle, fifth, high] = chords[chord];
    const bar = [];
    function add(instrument, pitch, beat, duration, level) {
      const note = { instrument, pitch, beat, duration, level: level * strength };
      if (instrument === 'frame') Object.assign(note, { take: drum, rate: pitch === 38 ? .82 : pitch === 45 ? 1.12 : 1.39 });
      bar.push(note);
    }
    const rest = i % 4 === 3;
    add('viol', bass, 0, rest ? 2.94 : 3.85, .049);
    if (rest || i % 2 || lead === 'flute') add('viol', middle, .18, 3.14, .022);
    if (i % 2 === 0 || !melody.length) add('lute', fifth, .04, 2.16, .059);
    if (!rest) {
      add('pizzicato', middle, 1.52, .82, .052);
      add('lute', high, i % 2 ? 2.52 : 3.01, 1.09, .045);
    } else if (i !== lines.length - 1) add('lute', high + 12, 2.5, 1.45, .039);
    if (pulse) {
      add('frame', 38, .01, .76, .122 * pulse);
      if (!rest) add('frame', 45, 2.02, .48, .068 * pulse);
      if (i % 4 === 2) add('frame', 50, 3.54, .29, .053 * pulse);
    }
    for (const [key, at, hold] of melody) {
      add(lead, key, at, hold, (lead === 'flute' ? .045 : .089) * (hold < .5 ? .82 : 1));
    }
    return bar.sort((a, b) => a.beat - b.beat);
  });
}

// The same sounds stay the same length when the movements change tempo.
const effects = {
  stamp: [['bass', 43, 0, .28, .14], ['pizzicato', 56, .017, .14, .09]],
  pin: [['pizzicato', 62, 0, .21, .083], ['sine', 69, .09, .36, .041]],
  detent: [['pizzicato', 71, 0, .087, .075], ['sine', 83, .035, .1, .026]],
  balance: [['sine', 78, 0, .32, .046], ['sine', 90, .087, .4, .027]],
  slide: [['brush', 83, 0, .15, .053], ['pizzicato', 53, .1, .1, .04]],
  twist: [['pizzicato', 57, 0, .25, .087], ['bass', 50, .12, .32, .07]],
  beacon: [['bass', 50, 0, .5, .1], ['sine', 62, .13, .5, .063], ['sine', 69, .22, .45, .044]],
  error: [['bass', 53, 0, .26, .085], ['bass', 50, .14, .27, .072]],
  truth: [['pizzicato', 62, 0, .42, .09], ['sine', 64, .19, .47, .04], ['sine', 66, .4, .65, .053]],
};
const calls = { join: 'pin', move: 'detent', bank: 'balance' };

function movement(title, bpm, bars, opening) {
  return {
    SCORE: { title, bpm, bars, beatsPerBar: 4, suite: 'Behind Closed Doors', preload: [morning, drum], opening },
    eventsForBar: index => bars[index % bars.length],
    eventsForEffect(name) {
      const sound = Object.hasOwn(calls, name) ? calls[name] : name;
      if (!Object.hasOwn(effects, sound)) return [];
      return effects[sound].map(([instrument, pitch, at, length, level]) => ({ instrument, pitch, beat: at * bpm / 60, duration: length * bpm / 60, level }));
    },
  };
}

export const music = {
  opening: movement('A Handful of Silver', 72, [
    ...play(silver, 'lute', .92), ...play(torn, 'pizzicato', .81), ...play(silver, 'flute', .72), ...play(footsteps, 'lute', .74),
  ]),
  garden: movement('Wick and Oil', 88, [
    ...play(oil, 'lute', .95, .74), ...play(silver, 'flute', .85), ...play(footsteps, 'pizzicato', .89, .67), ...play(oil, 'flute', .9, .52),
    ...play(torn, 'lute', .81), ...play(silver, 'pizzicato', .86, .45),
  ]),
  watch: movement('The Second Watch', 106, [
    ...play(footsteps, 'pizzicato', .92, 1), ...play(oil, 'lute', .87, .81), ...play(footsteps, 'lute', .91, .78), ...play(torn, 'pizzicato', .85, .86),
  ]),
  guard: movement('A Torn Account', 76, [
    ...play(torn, 'pizzicato', .91), ...play(footsteps, 'lute', .8, .42), ...play(silver, 'lute', .78), ...play(torn, 'flute', .76),
  ]),
  peace: movement('Peace Be to You', 72, [
    ...play(table, 'flute', .96), ...play(light, 'lute', .98), ...play(light, 'flute', .82),
  ], { url: morning, bars: 12, level: .153 }),
};

export function cueOf({ stage, page, part, phase }) {
  if (stage === 'ending' || stage === 'quake' || page === 'seal') return null;
  if (stage === 'past' || AFTER_PEACE.includes(page) || LAST_PAGES.includes(page) || phase === 'home') return 'peace';
  if (stage === 'story' || stage === 'job') {
    if (page === 'dawn') return null;
    return AFTER_GUARD.includes(page) || page === 'bargain' || page === 'ledger' ? 'guard' : 'opening';
  }
  if (part === 2) return 'guard';
  if (part === 3 || phase === 'last') return null;
  return phase === 'locks' ? 'garden' : 'watch';
}

export function conduct(sound) {
  let cue;
  return next => {
    if (next === cue) return;
    cue = next;
    if (cue) sound.setScore('nobody-got-past-us', music[cue]);
    sound.setContext({ role: 'host', view: cue ? 'game' : 'waiting' });
  };
}

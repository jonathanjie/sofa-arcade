/** The Good Seats · G major · 4/4. The quarter is the clock.
 * Each melody row has eight places. A dash sustains, a dot leaves a breath.
 * Only the offbeat moves, to the last third of a triplet on the shelf. */
export { eventsForEffect } from './effects.mjs';

export const brushKit = '/media/ensemble/porch.mp3';
const H = '-', R = '.';
const D = 62, E = 64, F = 65, Fs = 66, G = 67, Gs = 68, A = 69, B = 71;
const c = 72, cs = 73, d = 74, e = 76, fs = 78, g = 79;


// One chord per bar. The bass plays the first two numbers and a small
// section of strings answers with the three inner voices. The last number,
// when present, is a quiet bass approach to the following downbeat.
const A1 = [
  ['G6',   [43,50, 55,59,64],    [B, d, e, H, R, d, B, H]],
  ['Em9',  [40,47, 55,62,66,44], [A, G, E, H, H, R, G, A]],
  ['Am9',  [45,52, 55,60,64],    [B, c, e, H, H, c, B, A]],
  ['D9',   [38,45, 54,60,64,46], [Fs,H, H, H, R, R, D, Fs]],
  ['Bm7',  [47,42, 57,62,66],    [A, B, d, H, R, B, A, H]],
  ['E7',   [40,47, 56,59,62,44], [Gs, B, e, H, d, H, B, H]],
  ['Am7',  [45,48, 55,60,64],    [c, H, A, G, E, H, H, R]],
  ['D13',  [38,45, 48,54,59,42], [R, E, Fs,A, H, H, R, R]],
];

const A2 = [
  A1[0],
  ['G7/F', [41,47, 55,59,62],    [A, G, F, H, D, R, F, G]],
  ['Cmaj9',[48,43, 55,59,64],    [B, c, e, H, H, d, B, G]],
  ['Cm6',  [48,43, 55,57,63,48], [A, H, G, H, R, 63, D, R]],
  ['G/B',  [47,50, 55,59,62],    [G, A, B, H, R, d, B, A]],
  ['E7',   [40,47, 56,59,62,44], [Gs, H, B, d, e, H, d, B]],
  ['Am7',  [45,52, 55,60,64],    [c, H, H, R, A, G, E, H]],
  ['D9',   [38,45, 54,60,64,47], [Fs,H, H, H, R, R, A, B]],
];

// The reed takes over. A stepwise line in the bass crosses under the
// long notes, lifting into the only high G, then falling back to the keys.
const bridge = [
  ['Cmaj7',[48,47, 55,59,64],    [c, H, H, e, d, H, B, H]],
  ['Bm7',  [47,45, 54,57,62],    [A, H, H, R, R, Fs,G, A]],
  ['Am7',  [45,43, 55,60,64],    [c, H, H, e, d, H, c, H]],
  ['G6',   [43,47, 55,59,64],    [B, H, H, H, R, G, A, B]],
  ['A9',   [45,52, 55,59,61],    [cs,H, e, H, fs,H, e, cs]],
  ['Am9',  [45,48, 55,60,64],    [c, H, e, H, g, H, H, e]],
  ['D9sus',[38,45, 55,60,64],    [d, H, H, c, A, H, G, H]],
  ['D9',   [38,50, 54,60,64,42], [Fs,H, H, H, H, R, R, R]],
];

const home = [
  A1[0],
  A1[1],
  ['Am9',  [45,52, 55,60,64],    [B, c, e, H, fs, e, d, c]],
  ['D13',  [38,45, 48,54,59,46], [B, H, A, H, R, Fs,G, A]],
  ['Bm7',  [47,42, 54,57,62],    [B, H, d, H, R, A, B, H]],
  ['Am7',  [45,48, 55,60,64],    [c, B, A, G, E, H, D, H]],
  ['G6',   [43,50, 55,59,64],    [G, H, H, H, H, R, R, R]],
  ['D9',   [38,45, 54,60,64,42], [R, R, R, R, R, D, Fs,A]],
];

const freeze = Object.freeze;
const accent = [1, .73, .88, .76, .95, .74, .82, .76];

// The shelf and Angsana's lobby use the same players. Keep time here in
// beats, so a sample still loading can never hold up the rest of the band.
export function comboBar([harmony, part, tune], section, i, straight = false) {
  const beat = (n) => Math.floor(n / 2) + (n % 2 ? (straight ? .5 : 2 / 3) : 0);
  const melody = [], events = [];
  const put = (instrument, pitch, at, duration, level) => {
    const note = freeze({ instrument, pitch, beat: at, duration, level });
    events.push(note);
    return note;
  };
  const reed = section === 'B';
  const ending = i === 7;
  const [root, thirdBeat, low, middle, high, approach] = part;
  tune.forEach((pitch, j) => {
    if (typeof pitch !== 'number') return;
    let end = j + 1;
    while (tune[end] === H) end++;
    const duration = (beat(end) - beat(j)) * (tune[end] === R ? .77 : .91);
    melody.push(put(reed ? 'woodwind' : 'felt', pitch, beat(j), duration, (reed ? .066 : .132) * accent[j]));
  });
  put('bass', root, 0, 1.38, .119);
  put('bass', thirdBeat, 2, approach ? 1.13 : 1.36, .094);
  if (approach) put('bass', approach, beat(7), (4 - beat(7)) * .89, .067);

  const off = straight ? (i % 2 ? [1, 4, 6] : [1, 3, 6]) : (i % 2 ? [2, 5] : [2, 6]);
  const chord = reed ? 'felt' : 'pizzicato';
  for (const n of off) {
    if (ending && n > 4) continue;
    const gain = (reed ? .043 : .049) * (n % 2 ? .81 : 1);
    const length = n === off[0] ? .58 : .46;
    [low, middle, high].forEach((pitch, voice) =>
      put(chord, pitch, beat(n), length, gain * [1,.92,.81][voice]));
  }

  // A second player answers in the rests. Leave the opening eight bars
  // to the pianist, and let the reed lay out on the last turnaround.
  if (!straight && section === 'A′') {
    if (i === 1 || i === 3 || i === 6) {
      put('woodwind', high, 2, .58, .033);
      put('woodwind', middle, beat(5), i === 6 ? 1.14 : .65, .028);
    }
  }
  if (reed && (i === 1 || i === 3 || ending)) {
    put('pizzicato', high + 12, beat(3), .35, .036);
    put('pizzicato', middle + 12, beat(4), .56, .028);
  }
  if (section === 'A″' && i !== 7) {
    put('woodwind', middle, i % 2 ? 0 : 2, i % 2 ? 2.51 : 1.83, i === 6 ? .036 : .027);
  }

  // The kick and rim trade quarters. Brushes thin out under the reed
  // and pick up into each new phrase, keeping every quarter in place.
  const touch = reed ? .86 : .97 + [0, -.05, .08, .02][i % 4];
  put('kick', 36, 0, .72, .19 * touch);
  put('rim',  60, 1, .32, (i % 2 ? .087 : .079) * touch);
  put('kick', 36, 2, .72, .142 * touch);
  put('rim',  61, 3, .32, (ending ? .072 : .085) * touch);
  const swishes = reed ? [1, 5] : i % 2 ? [1, 3, 7] : [1, 3, 5, 7];
  for (const n of swishes) {
    if (ending && n === 7) continue;
    put('sweep', i % 2 ? 70 : 72, beat(n), .31, (n % 4 === 3 ? .023 : .014) * touch);
  }
  if ((straight && i % 2 === 0) || i === 3) put('kick', 36, beat(3), .31, .076);
  if (ending) put('rim', 60, beat(7), .26, .052);
  return freeze({ harmony, section, melody: freeze(melody), events: freeze(events.sort((a,b) => a.beat - b.beat)) });
}

const parts = [['A', A1], ['A′', A2], ['B', bridge], ['A″', home]];
const bars = freeze(parts.flatMap(([section, strain]) => strain.map((row, i) => comboBar(row, section, i))));
export const SCORE = freeze({
  title: 'The Good Seats', key: 'G major', meter: '4/4', bpm: 96, beatsPerBar: 4, phraseBars: 4,
  form: parts.map(([name]) => name).join(' '), scenes: freeze(['menu', 'lobby']),
  bars, kit: brushKit, preload: freeze([brushKit]),
});

export function eventsForBar(index) {
  const cursor = Number.isFinite(index) ? Math.floor(index) : 0;
  return bars[((cursor % bars.length) + bars.length) % bars.length].events.map((note) => ({ ...note }));
}

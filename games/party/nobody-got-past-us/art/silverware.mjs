/** Silver changes hands three times. Keep the bird and struck rim consistent under
 * the counting-room lamp, on the bench, and next to the broken seal. */
import { g, rng, cut, edge, dot, oval, tone, ink, place, INK, GOLD, IVORY } from './print.mjs';

export function silver(spots, seed = 7) {
  const random = rng(seed);
  return g('silver', spots.map(([x, y, r = 33, angle = random() * 18 - 9], index) => {
    const cold = random() < .26;
    const face = cold ? '#a0a3b2' : '#e2d5c5';
    const crest = index % 5 !== 1;
    return place('piece of silver', x, y, [
      dot(15, 15, 38, 14, '#110e1a', .86),
      cut('M-35 -1v8a35 15 0 0 0 70 0v-8Z', '#242131'),
      cut('M-35 -1v8Q-33 17 -10 21L-11 9Z', '#837a80'),
      ...[-32, -28, -23, -17, -10, -2, 7, 16, 23, 29].map(s => {
        const t = Math.round(13 * Math.sqrt(1 - (s / 35) ** 2));
        return edge(`M${s} ${t}l1 6`, IVORY, .9, .27);
      }),
      tone(oval(0, 0, 35, 15), [-22, -10, 18, 19], face, '#85808b', '#414051'),
      edge('M-30 7C-49 -9 -10 -21 17 -13', cold ? '#abc8e2' : IVORY, 2.4),
      edge('M-23 0C-20 -12 22 -12 23 0C21 11 -21 12 -23 0Z', '#453d4b', 1.2),
      edge('M-22 0C-16 -12 13 -11 22 -3', face, 1.5),
      edge('M-32 7C-17 18 14 17 30 8', face, 1.25, .71),
      crest ? [
        cut('-12,-5 -4,-3 -2,-6 4,-6 2,-3 13,-5 8,1 4,2 6,6 0,4 -6,6 -4,2 -9,0', '#484557'),
        cut('-12,-5 -5,-4 -1,-1 5,-3 13,-5 6,0 1,2 -3,4 -4,2 -9,1', face, .79),
      ] : edge('M-16 -3Q-3 -7 13 -3L9 2L1 3L-8 5', face, 1.6),
      dot(-23, -7, 4, 1.25, IVORY, .72),
    ], r / 35, angle);
  }));
}

function pan(x) {
  const chain = (a, b) => [
    edge(`0,0 ${a},${b}`, '#421e1c', 3.5), edge(`0,0 ${a},${b}`, GOLD, 1.6),
    ...Array.from({ length: 11 }, (_, i) => {
      const k = (i + .5) / 11;
      return place('chain link', a * k, b * k, [
        edge('M-1 0a1.3 3 0 1 0 2.6 0a1.3 3 0 1 0 -2.6 0Z', '#bb6421', 1.3),
        edge('M-1 1L-1 -2', IVORY, .8),
      ], 1, -Math.atan2(a, b) * 180 / Math.PI);
    }),
  ];
  return place('weighing dish', x, 0, [
    dot(0, 1, 5, 6, '#c07a25'), dot(0, 1, 3, 4, INK),
    edge('M-5 1Q-3 -6 1 -4', IVORY, 1.5),
    chain(-40, 76), chain(40, 76), chain(0, 78),
    tone('M-45 77Q0 108 45 77Z', [-44, 78, 40, 86], '#ffbf52', '#81401e', '#251526', '#bb641a'),
    dot(0, 77, 44, 3.2, '#f2a931'), dot(2, 76.5, 40, 1.5, '#5b2917'),
    edge('-43,78 -25,79~ -13,79', IVORY, 1.6),
  ]);
}

export function scales(x, y, s) {
  return place('bronze balance', x, y, [
    cut('-54,154 24,143 120,162 176,192 72,169', INK, .72),
    tone('M-7 129L-5 -14H5L7 129Z', [-7, 0, 7, 0], '#743922', GOLD, '#67311a', '#160f20'),
    dot(0, -18, 6.5, 7.5, '#ac5c22'), dot(2, -18, 4.4, 6, '#23111c'),
    edge('M-5 -19Q-3 -27 2 -24', IVORY, 1.6),
    cut('-94,-2 0,-9 94,-2 94,3 -94,3', '#241420'),
    edge('-94,-1 -2,-7 94,-1', '#df771c', 2), edge('-90,-1 -8,-6', IVORY, 1.3),
    ink([['#b3661e', '-10,-10 10,-10 9,8 -9,8'], [INK, '-6,-9 9,-9 8,6 -6,6']]),
    dot(0, 0, 3, 3, GOLD), dot(.7, .6, 2, 2, '#743b1b'),
    pan(-95), pan(95),
    cut('-60,154 -49,144 -25,143 -21,133 -12,131 -9,120 10,120 14,131 23,133 27,143 49,144 62,154', '#120e1d'),
    cut('-59,153 -47,142 -22,143 -22,132 -12,131 -11,121 3,121 -6,125 -7,134 -17,135 -18,145 -43,145 -50,153', '#c37220'),
    edge('-57,152 -50,144 -10,144', GOLD, 1.5), edge('-20,134 -13,132 16,132', '#a15524', 2),
    edge('-11,123 -10,120 10,120', GOLD, 1.5),
  ], s);
}

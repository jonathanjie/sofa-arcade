// The hill that went dark is now on the horizon at first light. No figures in the garden.
import { FRAME, INK, GOLD, IVORY, mask, cut, edge, g, dot, place, patch, tone, light, rng, panel, vignette } from '../print.mjs';
import { city, hill } from '../jerusalem.mjs';
import { rays, scrub, olive } from '../hillside.mjs';
import { rock, boulder, foldsOfLinen, gravel } from '../rock.mjs';

function poppy(x, y, size, angle, seed) {
  const random = rng(seed);
  return place('spring poppy', x, y, [
    edge('M-31 117Q-18 53 -3 14L0 1', '#54472c', 4),
    cut('-22,76 -61,43 -39,54 -56,25 -27,52', '#69602e'),
    cut('-16,63 2,30 15,13 8,38 18,34', '#413c29'),
    ...Array.from({ length: 5 }, (_, i) =>
      place('scarlet petal', 0, 0, [
        tone('M-2 0C-13 2 -38 -23 -32 -38Q-20 -60 -7 -54Q10 -60 22 -44Q38 -18 0 0Z',
          [0, -52, 0, 0], '#ff5721', '#bb1f19', '#641422'),
        cut('M-2 0Q16 -24 12 -47Q26 -14 5 -2L-13 -38L2 -5', '#691124'),
        edge('M-32 -38Q-20 -60 -7 -54Q9 -58 19 -46', GOLD, 1.7),
      ], .63 + random() * .24, -78 + i * 38)),
    dot(-1, 0, 14, 7, '#340f19'),
    ...Array.from({ length: 12 }, () => dot((random() - .5) * 23, -random() * 7, 1, 1.45, '#ffad26')),
    tone('M-42 -12Q-15 -24 3 0Q17 -19 38 -8Q30 18 -2 15Q-33 21 -42 -12Z', [-5, -13, 14, 19], '#ff5321', '#ba1e19', '#4c1022'),
    edge('M-36 -14Q-14 -21 3 0L14 -9', '#ff7b2d', 1.8),
  ], size, angle);
}

const sunrise = g('sunrise in the garden', [
  tone(FRAME, [133, 5, 134, 319], '#14152b', '#92371e', '#ff9d23', '#ffdd72'),
  rays(499, 273, 15, 182, 355, '#ffbb31', 76, 1),
  light(319, 244, 219, '#ffb630', .9),
  hill(144, 151, .53),
  tone('-6,209 83,186 207,204 307,174 421,246 698,348 -6,465', [160, 207, 115, 361], '#51203c', INK),
  city(42, 204, .7),
  cut('-6,265 53,233 128,245 254,232 388,218 530,330 21,437', '#1b192c'),
  scrub(221, 244, 1.2),
]);

export default panel([
  sunrise,
  rock(493, 327, 1.115, { sun: true }),
  mask('morning inside the tomb', 'M385 322V235C392 109 590 112 602 235V322Z', [
    tone('M388 322V235C391 114 589 111 599 235V322Z', [524, 152, 497, 267], '#56301b', '#c26e1d', '#ffb032'),
    rays(487, 257, 11, 196, 346, '#ffda57', 1, .99),
    light(489, 271, 155, '#ffda5c', .97),
    dot(489, 264, 43, 43, '#fff4d0'),
    patch(386, 248, 214, 73, '#69341e'),
    tone('385,248 603,248 603,279 386,279', [489, 251, 118], '#efa046', '#754020'),
    patch(391, 281, 211, 41, '#241825'),
    patch(386, 275, 213, 7, '#d5893e'), patch(387, 273, 213, 3, GOLD),
    foldsOfLinen(482, 276, .97),
  ]),
  boulder(673, 232, 103, true),
  gravel(330, 512, { seed: 27, lit: '#d58533' }),
  cut('360,330 602,330 704,490 281,490', '#ffb131', .32),
  light(471, 307, 140, GOLD, .47), edge('358,326 561,325', IVORY, 3),
  olive(0, 4, 1.02, 6, true), olive(781, 452, 1.05, -113, true),
  ...[[40, 393, 1.2, -13], [96, 352, .88, 25], [161, 425, 1.12, -15], [211, 384, .72, 17], [276, 402, .58, 14], [685, 411, .99, 35], [747, 381, .67, -6]].map((p, i) => poppy(...p, i + 6)),
  vignette(389, .61),
]);

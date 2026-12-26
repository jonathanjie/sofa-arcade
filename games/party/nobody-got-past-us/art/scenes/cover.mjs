// The cover is also the last picture on the TV. Three ropes, three knots, one seal.
import { panel, light, tone, cut, vignette } from '../print.mjs';
import { night, olive, scrub } from '../hillside.mjs';
import { rock, boulder, watchFire, gravel } from '../rock.mjs';
import { fastening, stamp } from '../cords.mjs';

export default panel([
  night(720, 77, 47),
  tone('-5,117 68,95 134,87 270,194 670,147 724,132 842,162 842,470 -5,475', [667, 151, 647, 309],
    '#494554', '#1d2337', '#0d162a'),
  cut('504,197 697,145 742,147 839,201 840,355 484,317', '#101524'),
  rock(396, 379, 1.31, { closed: true }),
  boulder(401, 221, 168),
  gravel(385, 513, { lit: '#945d39' }),
  light(561, 345, 204, '#ff7a08', .44),
  fastening(253, 121, 542, 115, 397),
  fastening(222, 200, 581, 217, 364),
  fastening(241, 301, 566, 313, 393),
  stamp(517, 214, 49),
  watchFire(625, 401, 1.17),
  olive(-6, 4, 1, 6),
  scrub(137, 396, 1.54, true), scrub(760, 383, 1.34, true),
  cut('-2,385 46,361 91,368 120,395 243,421 -6,430', '#101525'),
  cut('-5,379 42,359 92,367 113,392 72,372 49,380 27,373', '#4c4347'),
  vignette(388, .74),
]);

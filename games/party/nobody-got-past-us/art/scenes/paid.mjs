// Nobody touches the money. The two loose drawstrings have fallen away from each mouth.
import { panel, light, vignette } from '../print.mjs';
import { oak, room } from '../workshop.mjs';
import { emptyBag } from '../purses.mjs';

export default panel([
  room(138, 452, 59, 780, { high: '#ffc560', base: '#bc551c' }),
  oak(138, [396, 136, 630], { sunny: true, width: 116 }),
  light(457, 48, 330, '#ffdc94', .86),
  emptyBag(238, 162, .61, 11, false, 1.17),
  emptyBag(590, 158, .65, -14, true, .94),
  emptyBag(146, 255, .78, -8, true, .83),
  emptyBag(679, 251, .74, 13, false, .83),
  emptyBag(421, 247, 1, -3, false, 1.1),
  vignette(304),
]);

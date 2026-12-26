// The split seal and the pay sit together in the house.
import { K } from '../props.mjs';
import { panel, light, vignette } from '../print.mjs';
import { oak, room, shutter } from '../workshop.mjs';
import { silver } from '../silverware.mjs';
import { bag } from '../purses.mjs';
import { stamp } from '../cords.mjs';

export default panel([
  room(159, 602, 121, 365, { high: '#9a4f1c' }),
  shutter(670, -20, 97, 91),
  oak(159, [498, 178, 467]),
  K.beam(663, 86, { angle: 149, spread: 15, w0: 18, len: 380, k: .44 }),
  light(520, 128, 258, '#ffbe3b', .55),
  stamp(232, 213, 83, true, -8),
  bag(522, 110, .99),
  silver([[384, 268, 44], [432, 300, 42], [680, 249, 41, -17], [619, 282, 44, -4], [556, 317, 45, 7]]),
  vignette(298),
]);

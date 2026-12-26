// The first payment is counted. The later bribe is deliberately unnumbered.
import { panel, light, vignette } from '../print.mjs';
import { room, oak, oilLamp } from '../workshop.mjs';
import { silver, scales } from '../silverware.mjs';

const thirty = [
  [352, 167, 32], [417, 163, 33], [486, 166, 32], [546, 174, 33],
  [309, 189, 33], [374, 188, 34], [435, 185, 33], [500, 192, 34], [561, 198, 33], [618, 192, 33],
  [276, 212, 35], [341, 211, 34], [406, 206, 35], [467, 217, 35], [530, 220, 35], [591, 224, 35], [651, 215, 35],
  [238, 240, 36], [306, 237, 36], [375, 236, 36], [444, 243, 36], [511, 248, 36], [578, 253, 36], [649, 246, 36],
  [274, 265, 38], [346, 262, 38], [412, 267, 38], [493, 277, 40], [614, 279, 39], [704, 281, 40],
];

export default panel([
  room(152, 204, 137, 236),
  oak(152, [203, 183, 610], { vanishing: 319, width: 85 }),
  light(186, 137, 194, '#ffad24', .63),
  oilLamp(168, 160, 1.1), scales(441, 27, .81),
  silver(thirty), vignette(346),
]);

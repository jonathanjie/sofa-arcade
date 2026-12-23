// Thirty pieces of silver on a table, and the scales they were weighed on. Count them: there are thirty.
import { K, coins, table, wall, foreground, wash } from '../props.mjs';
const { C, g, poly, line } = K;
const Y = 330;
const SPOTS = [ // [x, y, size, turn]
  [724, 372, .8], [820, 362, .8], [914, 368, .8], [1012, 360, .8], [1108, 372, .8],
  [668, 418, .88], [772, 414, .88], [874, 410, .88], [972, 416, .88], [1076, 412, .88], [1182, 424, .88],
  [622, 470, .96], [734, 464, .96], [844, 462, .96], [952, 468, .96], [1064, 462, .96], [1172, 476, .96], [1282, 468, .94],
  [574, 530, 1.04], [694, 524, 1.04], [812, 520, 1.04], [932, 528, 1.04], [1050, 520, 1.04], [1170, 534, 1.04], [1292, 526, 1.04],
  [646, 592, 1.12], [776, 588, 1.12], [908, 594, 1.12], [1040, 588, 1.12], [1384, 576, 1.1],
];
if (SPOTS.length !== 30) throw new Error('Thirty pieces of silver.');
const scales = `<g transform="translate(-110 0)">${g('scales', [
  poly('1392,346 1562,346 1534,322 1420,322', C.ink), poly('1470,324 1484,324 1482,60 1472,60', C.ink), poly('1470,324 1475,324 1475,60 1472,60', C.amber),
  poly('1310,74 1474,54 1640,96 1638,106 1474,68 1312,86', C.ink), line('1312,77 1474,56 1640,97', C.amber, 3), K.poly('1464,60 1477,34 1490,60', C.ink),
  ...[[1316, 78, 196], [1634, 100, 226]].flatMap(([x, top, y]) => [line([{ x, y: top }, { x: x - 58, y }], C.amberDeep, 3), line([{ x, y: top }, { x: x + 58, y }], C.amberDeep, 3), line([{ x, y: top }, { x, y }], C.rust, 2), poly([{ x: x - 68, y }, { x: x + 68, y }, { x: x + 42, y: y + 24, sm: true }, { x, y: y + 32, sm: true }, { x: x - 42, y: y + 24, sm: true }], C.ink), poly([{ x: x - 68, y }, { x: x + 68, y }, { x: x + 62, y: y + 7 }, { x: x - 62, y: y + 7 }], C.amber)]),
])}</g>`;
export default K.picture([
  wall(-30, Y), K.glow(330, 180, 620, C.amber, 0.9), wash(C.ink, [1700, 0, 900, 0], 0.9, [-30, -30, 1702, Y]),
  table(Y), K.glow(420, 380, 760, C.amberLit, 0.75), wash(C.navy, [1720, 700, 1000, 480], 1, [-30, Y, 1702, 971]),
  scales, K.oilLamp({ x: 300, y: 392, s: 2.5, glare: 0.9 }),
  coins(SPOTS, 62), foreground(620),
]);

// The pouches lie open, and there is nothing in them. Morning light, and nobody's hand anywhere near.
import { K, pouch, table, wall, wash, foreground } from '../props.mjs';
const { C } = K;
export default K.picture([
  wall(-30, 260, { base: C.amberDeep, tint: [C.amber, C.sand], joint: C.rust }), K.glow(836, -40, 1000, C.amberLit, 1), K.smoothGlow(836, -80, 640, C.creamLit, 1),
  table(260, { lit: '#d98a32', base: '#b8702a' }), ...[[248, 9], [262, 7], [278, 8], [292, 9]].map(([a, spread]) => K.beam(836, -200, { angle: a - 180, spread, len: 1050, color: C.cream, k: 0.7 })), K.glow(836, 380, 760, C.amberLit, 0.9), K.smoothGlow(836, 360, 520, C.cream, 0.6),
  wash(C.rust, [-60, 600, 420, 400], 1, [-30, 260, 1000, 971]), wash(C.rust, [1740, 600, 1260, 400], 1, [700, 260, 1702, 971]),
  pouch(470, 372, 190, { full: false }), pouch(1190, 366, 190, { full: false, flip: true }), pouch(836, 520, 360, { full: false }), pouch(330, 540, 250, { full: false, flip: true, rot: -4 }), pouch(1400, 536, 250, { full: false, rot: 5 }),
  foreground(570),
]);

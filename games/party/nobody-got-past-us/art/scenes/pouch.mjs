// What the crew has in front of it: their own broken seal, and the silver they took.
import { K, coins, pouch, seal, table, wall, wash, foreground } from '../props.mjs';
const { C } = K;
export default K.picture([
  wall(-30, 280, { base: '#241c34', tint: [C.navyMid, C.crimsonDeep] }), K.glow(1420, 90, 760, C.amber, 0.7), wash(C.ink, [-60, 0, 700, 0], 1, [-30, -30, 1702, 280]),
  table(280, { lit: '#8d4a1f', base: '#5f3420' }), K.glow(1180, 380, 720, C.amberLit, 0.75), wash(C.navy, [-60, 600, 640, 420], 1, [-30, 280, 1100, 971]),
  seal(500, 400, 156, { broken: true, gap: 46, rot: -10 }),
  pouch(1080, 520, 400), coins([[830, 500, 1.1], [900, 556, 1.2], [1336, 528, 1.15], [1424, 474, 1], [1260, 590, 1.25]], 60), foreground(590),
]);

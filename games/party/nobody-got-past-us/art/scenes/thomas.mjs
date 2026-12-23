// Eight days later. The beam is still across the door, and Thomas is on his knees before a light we cannot see the source of.
import { K, P, rect, wash, foreground } from '../props.mjs';
const { C, g, poly, stipple, draw } = K;
const F = 660, warm = { skin: '#8a5230', skinLit: C.creamLit, rim: C.creamLit };
export default K.picture([
  rect(-30, -30, 1702, 971, '#4a2430'), K.joints(-30, -30, 1702, F, { tint: ['#6a3436', '#8a4a36'], row: 84, len: 190, color: '#2a1426', seed: 12 }), K.glow(1760, 240, 1300, C.amberLit, 1), K.smoothGlow(1740, 220, 760, C.creamLit, 1), wash(C.navy, [-80, 0, 560, 0], 1, [-30, -30, 1702, F]),
  // the street door, and the beam in its brackets
  g('barred door', [poly('150,70 560,70 560,662 150,662', C.sand), poly('150,70 560,70 560,110 150,110', C.cream), poly('190,110 520,110 520,662 190,662', '#5a301f'), ...[0, 1, 2, 3].map(i => poly([{ x: 250 + i * 66, y: 110 }, { x: 257 + i * 66, y: 110 }, { x: 257 + i * 66, y: 662 }, { x: 250 + i * 66, y: 662 }], C.ink)), stipple('190,110 520,110 520,662 190,662', C.ink, [190, 400, 460, 400], { k: 1 }),
    poly('96,356 640,340 640,408 96,424', '#9a5a2c'), poly('96,356 640,340 640,354 96,370', C.amberLit), poly('96,410 640,394 640,408 96,424', C.ink), ...[172, 540].map(x => g('bracket', [rect(x - 16, 326, x + 16, 444, C.ink), rect(x + 10, 326, x + 16, 444, C.amber)]))]),
  P.fade('floor', `-30,${F} 1702,${F} 1702,971 -30,971`, '#c8782a', C.navy, [1600, F, 300, 820], 0.6, C.rust),
  ...[[K.josephStanding, 716, 690, 372, false, {}], [P.womanWalking, 596, 704, 350, false, {}], [K.shepherdStanding, 850, 696, 380, false, K.SHEPHERD.crimson]].flatMap(([who, x, y, h, flip, dye]) => [K.shadow(who, { x, y, h, flip, hide: ['crook'] }, { angle: 176, len: 0.8, color: C.ink, op: 0.6 }), draw(who, { x, y, h, flip, hide: ['crook'], tones: { ...warm, ...dye }, rim: { dx: 5, dy: -2, color: C.creamLit } })]),
  K.shadow(K.shepherdKneeling, { x: 1150, y: 748, h: 330 }, { angle: 176, len: 0.9, color: C.ink, op: 0.7 }), draw(K.shepherdKneeling, { x: 1150, y: 748, h: 330, tones: { ...K.SHEPHERD.rust, ...warm }, rim: { dx: 6, dy: -2, color: C.creamLit } }),
  foreground(700),
]);

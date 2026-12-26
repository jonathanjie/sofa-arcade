// The same doorway twice. In one, a lamb, on the first Passover night. In the other, his open hands.
import { K, P, hand, sleeve, rect, foreground } from '../props.mjs';
const { C, g, poly, stipple, draw } = K;
const frame = (x, { stone, lit, shade, inside, light }) => { const X = q => K.parse(q).map(p => ({ x: x + p.x, y: p.y })); return g('doorway', [
  poly(X('-270,640 -270,60 270,60 270,640'), stone), poly(X('-270,60 270,60 270,140 -270,140'), lit), poly(X('-270,140 -196,140 -196,640 -270,640'), lit), poly(X('196,140 270,140 270,640 196,640'), shade),
  poly(X('-196,140 196,140 196,640 -196,640'), inside), K.line(X('-270,140 270,140'), C.ink, 4), ...[-90, 90].map(u => K.line(X(`${u},60 ${u},140`), C.ink, 3)), ...[270, 400, 530].flatMap(y => [K.line(X(`-270,${y} -196,${y}`), C.ink, 3), K.line(X(`196,${y + 20} 270,${y + 20}`), C.ink, 3)]),
  light ? K.glow(x, 330, 330, light, 1) : '', stipple(X('-270,640 -270,60 270,60 270,640'), C.navy, [x, 700, x, 380], { k: 0.9 }),
]); };
const L = 440, R = 1232;
export default K.picture([
  rect(-30, -30, 1702, 971, C.navy), K.night({ low: '#24355c', y: 660 }), K.stars({ n: 46, x1: 800, y1: 420, seed: 11 }), K.moon(44, 96, 28),
  g('the house by night', [poly('110,-30 780,-30 800,660 90,660', '#2f3a5e'), K.joints(110, -30, 790, 660, { tint: ['#3e4a72', '#4d5a84'], row: 78, len: 170, color: C.ink, seed: 4 })]), stipple('110,-30 780,-30 800,660 90,660', C.ink, [80, 0, 520, 300], { k: 1 }),
  frame(L, { stone: C.stone, lit: C.sand, shade: C.stoneDark, inside: C.rust, light: C.amber }),
  P.inside('light side', '836,-30 1702,-30 1702,971 836,971', [
    rect(836, -30, 1702, 971, C.amberDeep), K.joints(836, -30, 1702, 660, { tint: [C.amber, C.sand], row: 78, len: 170, color: C.rust, seed: 4 }), stipple('836,-30 1702,-30 1702,660 836,660', C.rust, [1720, 0, 1200, 340], { k: 1 }),
    frame(R, { stone: C.sand, lit: C.creamLit, shade: C.stone, inside: C.amberLit, light: C.cream }),
    P.inside('in the doorway', `${R - 196},140 ${R + 196},140 ${R + 196},700 ${R - 196},700`, [K.smoothGlow(R, 300, 300, C.creamLit, 1),
      hand(R - 74, 274, 1.1, { rot: 5 }), sleeve(R - 71, 240, 0.76, { rot: 4 }),
      hand(R + 71, 260, 1.1, { rot: -9, flip: true }), sleeve(R + 66, 226, 0.76, { rot: -7, flip: true })]),
  ]),
  P.fade('step', '-30,640 1702,640 1702,971 -30,971', '#2a2a4a', C.navy, [0, 640, 0, 800], 0.5), P.fade('light on the step', `${R - 200},640 ${R + 200},640 ${R + 330},971 ${R - 330},971`, C.amber, C.navy, [0, 640, 0, 830], 0.5), P.fade('light on the step', `${L - 200},640 ${L + 200},640 ${L + 300},971 ${L - 300},971`, C.amberDeep, C.navy, [0, 640, 0, 760], 0.5),
  K.shadow(K.sheepStand, { x: L, y: 646, h: 205 }, { angle: 40, len: 0.35, color: C.ink, op: 0.6 }), draw(K.sheepStand, { x: L, y: 646, h: 205, tones: { wool: C.creamLit, woolShade: C.sand, woolDark: C.stone, face: C.stoneDark }, rim: { dx: 3, dy: -3, color: C.amberLit } }),
  K.line('836,-30 836,971', C.creamLit, 8), foreground(650),
]);

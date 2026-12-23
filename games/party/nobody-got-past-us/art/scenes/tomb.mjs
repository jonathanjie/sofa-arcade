// Joseph at the shut tomb, from behind. Beside it, the seal on the cord, close up.
import { K, P, seal, cord, wash, foreground, round } from '../props.mjs';
const { C, poly, stipple, draw } = K;
const SIDE = '1130,-30 1702,-30 1702,971 1030,971';
export default K.picture([
  K.night({ low: '#3b3a5e', y: 640 }), K.stars({ n: 60, y1: 280, seed: 5 }), K.moon(150, 130, 56),
  K.ridge(K.RIDGES.soft(560), { base: C.navyMid, lit: '#2a3d63', light: -1, depth: 50 }), K.cypress(92, 660, 330, { light: -1, lit: C.slate }), K.cypress(210, 650, 230, { light: -1, lit: C.slate }),
  K.tomb({ x: 640, y: 650, s: 1.06, open: 0, light: false, rockC: '#39405c', rockLit: '#6d7489', rockCream: '#c9ccd2', side: -1 }),
  poly('-30,670 300,656 1200,660 1200,971 -30,971', C.navy), stipple('-30,670 300,656 1200,660 1200,760 -30,760', C.slate, [0, 640, 0, 760], { k: 0.8 }),
  K.torch({ x: 860, y: 690, h: 250 }), K.scrub(980, 690, 80, { color: C.stoneDark }),
  K.shadow(K.shepherdBack, { x: 372, y: 742, h: 330 }, { angle: 160, len: 0.7, color: C.ink, op: 0.7 }),
  draw(K.shepherdBack, { x: 372, y: 742, h: 330, tones: { cloak: '#355071', cloakLit: C.cream, cloakShade: '#1c2c4a', wrap: C.stone, wrapLit: C.cream, wrapShade: C.stoneDark }, rim: { dx: 3, dy: -2, color: C.amberLit } }),
  P.inside('seal close up', SIDE, [
    poly(SIDE, '#59627a'), K.joints(1010, -30, 1702, 971, { tint: null, row: 230, len: 480, color: C.navy, seed: 3, w: 4 }),
    poly('1060,-30 1420,-30 1240,300 1060,520 1000,520', '#aeb4c2'), stipple('1060,-30 1420,-30 1240,300 1060,520 1000,520', '#59627a', [1420, 300, 1120, 100], { k: 1.1 }), stipple(SIDE, C.navy, [1700, 700, 1240, 260], { k: 1.1 }),
    cord('980,250~ 1180,306~ 1390,322~ 1560,300~ 1740,250', 30), cord('1000,520~ 1190,400~ 1390,322~ 1580,250~ 1740,140', 30),
    poly(round(150, 144, { x: 1404, y: 338 }), C.ink, { op: 0.45 }), seal(1392, 318, 142, { sign: 'palm' }),
  ]),
  K.line('1130,-30 1030,971', C.creamLit, 9), K.line('1142,-30 1042,971', C.navy, 6), wash(C.navy, [0, 960, 0, 600], 1, [-30, 560, 1702, 971]), foreground(600),
]);

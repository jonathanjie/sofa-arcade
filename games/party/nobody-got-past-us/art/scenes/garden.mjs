// The lobby: the garden after sunset, with room in front for sixteen people to stand.
import { K, P, round, wash } from '../props.mjs';
const { C, g, poly, stipple } = K;
const olive = (x, y, s, flip = 1) => { const m = K.chain(K.move(x, y), K.scale(s * flip, s)); return g('olive tree', [
  poly('-26,0 -14,-70~ -40,-130 -20,-128 0,-92 14,-150 30,-146 18,-80~ 26,0', C.ink, { m }), poly('18,-80~ 26,0 14,0 8,-70 26,-146 30,-146', '#7d8ab0', { m, op: 0.7 }),
  ...[[-96, -180, 74], [-30, -150, 62], [96, -184, 78], [40, -150, 60], [-40, -236, 84], [52, -246, 88], [128, -226, 60]].flatMap(([a, b, r], i) => [
    poly(round(r, r * 0.74, { x: a, y: b, n: 11, wobble: 0.2, seed: i + 3 }), i % 2 ? '#15223f' : '#1a294a', { m }),
    poly(round(r * 0.6, r * 0.3, { x: a + r * 0.2, y: b - r * 0.38, n: 9, wobble: 0.3, seed: i + 9 }), '#5a6a94', { m, op: 0.75 }), stipple(round(r, r * 0.74, { x: a, y: b, n: 11, wobble: 0.2, seed: i + 3 }), '#0b1428', [a - r, b + r * 0.6, a + r * 0.3, b - r * 0.2], { m, k: 0.9 })])]); };
export default K.picture([
  K.night({ low: '#33416a', y: 700 }), K.stars({ n: 90, y1: 330, seed: 15 }), K.moon(1180, 118, 62, { halo: 0.6 }),
  K.ridge(K.RIDGES.soft(500), { base: C.navyMid, lit: '#2a3d63', light: 1, depth: 50 }),
  K.tomb({ x: 590, y: 610, s: 0.98, open: 0, light: false, rockC: '#39405c', rockLit: '#6d7489', rockCream: '#c9ccd2', side: 1 }),
  K.cypress(96, 640, 420, { light: 1, lit: '#3c4663' }), K.cypress(206, 630, 300, { light: 1, lit: '#3c4663' }),
  olive(1130, 650, 0.95), olive(1530, 700, 1.3, -1),
  // the old wall, with a gap in it
  g('garden wall', [poly('880,600 1050,592 1050,664 880,668', '#4a5472'), poly('880,600 1050,592 1050,602 880,610', '#9aa5c0'), poly('1200,596 1702,580 1702,690 1200,676', '#4a5472'), poly('1200,596 1702,580 1702,592 1200,607', '#9aa5c0'), K.joints(1200, 604, 1702, 690, { tint: ['#5a658a', '#283453'], row: 28, len: 60, color: C.ink, seed: 2 }), K.joints(880, 608, 1050, 668, { tint: ['#5a658a', '#283453'], row: 28, len: 60, color: C.ink, seed: 5 })]),
  P.fade('ground', '-30,640 500,618 1000,650 1702,670 1702,971 -30,971', '#3a4870', C.navy, [0, 630, 0, 930], 0.6),
  ...['100,700~ 400,686~ 760,700~ 420,712~', '900,742~ 1240,724~ 1600,744~ 1230,756~', '-30,800~ 300,780~ 640,800~ 280,816~'].map(q => poly(q, '#7f8fb8', { op: 0.16 })),
  K.fire(300, 720, 96), K.fire(1130, 730, 110, { glare: 0.9 }), ...[[60, 780, 90], [820, 690, 60], [1420, 770, 100], [1640, 830, 130]].map(([x, y, h]) => K.scrub(x, y, h, { color: C.ink })),
  K.branch(-30, 90, 1.7, { color: C.ink }), wash(C.navy, [0, 990, 0, 820], 0.9, [-30, 800, 1702, 971]),
]);

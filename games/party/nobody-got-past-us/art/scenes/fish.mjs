// He takes the plate: broiled fish and honeycomb. One hand and one sleeve, at a table by lamplight.
import { K, sleeve, table, wall, wash, foreground, FLESH, round } from '../props.mjs';
const { C, g, poly, line, stipple } = K;
const X = 700, Y = 400;
const plate = g('plate', [poly(round(390, 122, { x: X + 26, y: Y + 40, n: 24 }), C.ink, { op: 0.7 }), poly(round(380, 118, { x: X, y: Y + 16, n: 24 }), C.rust), poly(round(380, 112, { x: X, y: Y, n: 24 }), '#c9854a'), stipple(round(380, 112, { x: X, y: Y, n: 24 }), C.rust, [X + 360, Y + 90, X - 60, Y], { k: 1 }), poly(round(300, 82, { x: X, y: Y + 6, n: 24 }), '#a8622f'), stipple(round(300, 82, { x: X, y: Y + 6, n: 24 }), C.rust, [X - 260, Y - 60, X + 60, Y + 30], { k: 1 }), line(round(380, 110, { x: X, y: Y - 2, n: 24 }).slice(11, 22), C.amberLit, 7, { cap: 'round' })]);
const fish = (x, y, s, rot) => { const m = K.chain(K.move(x, y), K.turn(rot), K.scale(s)), B = (q, c, o) => poly(q, c, { m, ...o }); return g('broiled fish', [
  B('-150,10~ -90,-34~ 0,-46~ 90,-26~ 146,-4 214,-46 200,2 218,46 146,14 80,36~ -10,48~ -100,38~', C.ink, { op: 0.5 }), B('-156,0~ -96,-42~ 0,-54~ 90,-34~ 142,-10 210,-54 196,-4 214,38 142,8 80,28~ -10,40~ -104,30~', '#b9783a'),
  B('-156,0~ -96,-42~ 0,-54~ 90,-34~ 142,-10 60,-16~ -20,-24~ -96,-14~', '#5b2f1c'), B('-104,30~ -10,40~ 80,28~ 142,8 60,12~ -20,18~ -110,12~', C.cream), stipple('-156,0~ -96,-42~ 0,-54~ 90,-34~ 142,-10 80,28~ -104,30~', C.amberDeep, [40, -50, 0, 20], { m, k: 0.8 }),
  B('-20,-52 14,-84~ 66,-72 58,-42', '#5b2f1c'), ...[-50, -14, 22, 58, 92].map(q => line(`${q},-42~ ${q + 8},-10~ ${q - 4},26`, C.ink, 5, { m, op: 0.75 })), line('-104,-36~ -90,-4~ -102,28', C.ink, 4, { m }), B(round(8, 8, { x: -126, y: -8, n: 10 }), C.creamLit), B(round(4, 4, { x: -126, y: -8, n: 8 }), C.ink)]); };
const comb = g('honeycomb', [poly('520,366 640,330 700,356 676,420 560,440 506,410', C.ink, { op: 0.5 }), poly('508,352 630,318 692,344 668,404 552,426 498,396', C.amber), poly('498,396 552,426 668,404 666,424 552,448 498,416', C.amberDeep), ...[0, 1, 2].flatMap(j => [0, 1, 2, 3].map(i => poly(Array.from({ length: 6 }, (_, k) => ({ x: 540 + i * 34 + j * 14 - 4 + Math.cos(k * Math.PI / 3) * 14, y: 366 - i * 7 + j * 21 + Math.sin(k * Math.PI / 3) * 9 })), j % 2 === i % 2 ? '#8a4a10' : C.amberDeep))), line('520,356 630,325', C.creamLit, 5, { cap: 'round' }), poly('590,440~ 600,470~ 590,486~ 580,470~', C.amberLit)]);
// The hand comes from the right: fingers under the rim, the thumb over it.
const F = FLESH, taking = g('his hand', [
  poly('1400,356~ 1250,336~ 1150,350~ 1066,378~ 1010,410~ 1004,450~ 1050,480~ 1130,496~ 1240,492~ 1420,500', C.ink, { op: 0.4 }),
  poly('1440,300 1270,306~ 1180,318~ 1100,344~ 1040,392~ 1012,432~ 1030,462~ 1090,480~ 1180,480~ 1290,462~ 1440,470', F.base), stipple('1440,300 1270,306~ 1180,318~ 1100,344~ 1040,392~ 1012,432~ 1030,462~ 1090,480~ 1180,480~ 1290,462~ 1440,470', F.shade, [1220, 500, 1190, 350], { k: 1.1 }),
  poly('1440,300 1270,306~ 1180,318~ 1100,344~ 1040,392~ 1070,384~ 1140,352~ 1270,332~ 1440,330', F.lit),
  ...['1150,470~ 1100,476~ 1040,464~ 1016,442', '1180,452~ 1110,456~ 1050,440~ 1026,418'].map(q => line(q, F.deep, 4, { op: 0.6 })),
  // thumb
  poly('1210,352~ 1130,346~ 1050,342~ 990,346~ 962,362~ 968,382~ 1002,390~ 1070,392~ 1140,404~ 1210,410~', F.base), poly('1210,352~ 1130,346~ 1050,342~ 990,346~ 962,362~ 1000,360~ 1070,360~ 1140,366~ 1200,372~', F.lit), poly('964,366~ 976,356~ 1004,354~ 1010,366~ 998,376~ 974,378~', F.nail), line('1064,346~ 1072,362~ 1068,384', F.deep, 3, { op: 0.7 }),
  // the mark on the back of the hand
  poly(round(19, 15, { x: 1246, y: 392, wobble: 0.18, seed: 5 }), F.shade), poly(round(11, 9, { x: 1246, y: 393, wobble: 0.2, seed: 9 }), F.mark), line('1230,384~ 1240,378~ 1256,379', F.glow, 4, { cap: 'round' }),
]);
export default K.picture([
  wall(-30, 270, { base: '#3a2226', tint: [C.rust, C.crimsonDeep] }), K.glow(1500, 60, 1000, C.amberLit, 1), K.smoothGlow(1560, 40, 620, C.cream, 0.9), wash(C.ink, [-60, 0, 520, 0], 1, [-30, -30, 1702, 270]),
  table(270, { lit: '#c06a1c', base: '#8d4a1f' }), K.glow(1100, 380, 800, C.amberLit, 0.8), wash(C.navy, [-60, 640, 460, 440], 1, [-30, 270, 1000, 971]),
  K.oilLamp({ x: 170, y: 330, s: 1.7, glare: 0.8 }), plate, comb, fish(800, 404, 1.05, 6), taking, sleeve(1372, 392, 1.35, { rot: 84 }), foreground(560),
]);

// He takes the plate: broiled fish and honeycomb. One hand and one sleeve, at a table by lamplight.
import { K, sleeve, table, wall, wash, foreground, FLESH, round } from '../props.mjs';
const { C, g, poly, line, stipple } = K;
const X = 700, Y = 400;
const shadow = poly(round(390, 122, { x: X + 26, y: Y + 40, n: 24 }), C.ink, { op: .7 });
const plate = g('plate', [poly(round(380, 118, { x: X, y: Y + 16, n: 24 }), C.rust), poly(round(380, 112, { x: X, y: Y, n: 24 }), '#c9854a'), stipple(round(380, 112, { x: X, y: Y, n: 24 }), C.rust, [X + 360, Y + 90, X - 60, Y], { k: 1 }), poly(round(300, 82, { x: X, y: Y + 6, n: 24 }), '#a8622f'), stipple(round(300, 82, { x: X, y: Y + 6, n: 24 }), C.rust, [X - 260, Y - 60, X + 60, Y + 30], { k: 1 }), line(round(380, 110, { x: X, y: Y - 2, n: 24 }).slice(11, 22), C.amberLit, 7, { cap: 'round' })]);
const fish = (x, y, s, rot) => { const m = K.chain(K.move(x, y), K.turn(rot), K.scale(s)), B = (q, c, o) => poly(q, c, { m, ...o }); return g('broiled fish', [
  B('-150,10~ -90,-34~ 0,-46~ 90,-26~ 146,-4 214,-46 200,2 218,46 146,14 80,36~ -10,48~ -100,38~', C.ink, { op: 0.5 }), B('-156,0~ -96,-42~ 0,-54~ 90,-34~ 142,-10 210,-54 196,-4 214,38 142,8 80,28~ -10,40~ -104,30~', '#b9783a'),
  B('-156,0~ -96,-42~ 0,-54~ 90,-34~ 142,-10 60,-16~ -20,-24~ -96,-14~', '#5b2f1c'), B('-104,30~ -10,40~ 80,28~ 142,8 60,12~ -20,18~ -110,12~', C.cream), stipple('-156,0~ -96,-42~ 0,-54~ 90,-34~ 142,-10 80,28~ -104,30~', C.amberDeep, [40, -50, 0, 20], { m, k: 0.8 }),
  B('-20,-52 14,-84~ 66,-72 58,-42', '#5b2f1c'), ...[-50, -14, 22, 58, 92].map(q => line(`${q},-42~ ${q + 8},-10~ ${q - 4},26`, C.ink, 5, { m, op: 0.75 })), line('-104,-36~ -90,-4~ -102,28', C.ink, 4, { m }), B(round(8, 8, { x: -126, y: -8, n: 10 }), C.creamLit), B(round(4, 4, { x: -126, y: -8, n: 8 }), C.ink)]); };
const comb = g('honeycomb', [poly('520,366 640,330 700,356 676,420 560,440 506,410', C.ink, { op: 0.5 }), poly('508,352 630,318 692,344 668,404 552,426 498,396', C.amber), poly('498,396 552,426 668,404 666,424 552,448 498,416', C.amberDeep), ...[0, 1, 2].flatMap(j => [0, 1, 2, 3].map(i => poly(Array.from({ length: 6 }, (_, k) => ({ x: 540 + i * 34 + j * 14 - 4 + Math.cos(k * Math.PI / 3) * 14, y: 366 - i * 7 + j * 21 + Math.sin(k * Math.PI / 3) * 9 })), j % 2 === i % 2 ? '#8a4a10' : C.amberDeep))), line('520,356 630,325', C.creamLit, 5, { cap: 'round' }), poly('590,440~ 600,470~ 590,486~ 580,470~', C.amberLit)]);
// The lip of the dish sits between the curled fingers and the thumb.
// Position the grip below the fish so the thumb rests on bare clay.
const F = FLESH;
const wrist = '1430,310 1340,316~ 1278,330~ 1182,338~ 1135,355~ 1076,368~ 977,397~ 920,424~ 889,463~ 902,502~ 973,536~ 1022,551~ 1076,552~ 1150,536~ 1228,505~ 1301,487~ 1440,478';
const under = g('the dish rests in his hand', [
  poly('1420,407 1352,537 1254,530 1092,576 998,569 884,518 894,467 1118,405', C.ink, { op: .55 }),
  poly(wrist, F.base), stipple(wrist, F.shade, [1150, 526, 1170, 376], { k: 1 }),
  poly('1440,311 1340,316~ 1278,330~ 1182,338~ 1135,355~ 1076,368~ 1057,389 1196,363~ 1272,353~ 1360,350 1440,341', F.lit),
  poly('893,458 992,431 1095,428 1138,466 1089,511~ 1011,525~ 920,511', F.deep, { op: .85 }),
  // Each finger turns back under the plate. The knuckles break the edge of the shadow.
  ...[[874, 496], [915, 482], [959, 465], [1001, 443]].map(([x, y], i) => {
    const m = K.chain(K.move(x, y), K.turn(-i * 5));
    return g('finger under the rim', [
      poly('-13,-40 -7,9~ 5,27~ 36,42~ 69,39~ 95,19 58,-24', F.shade, { m }),
      poly('-6,6 7,21~ 31,31~ 60,26 47,37 32,38~ 5,27~', F.base, { m }),
      poly('-4,8 14,17 23,25 6,20', F.lit, { m, op: .68 }),
      line('16,28~ 23,23~ 31,22', F.deep, 2.4, { m, op: .66 }),
      line('2,24~ 24,38~ 43,41~ 62,37', F.deep, 3.5, { m, op: .86 }),
    ]);
  }),
  // The small healed mark remains visible below the cuff.
  poly(round(19, 16, { x: 1246, y: 403, wobble: .18, seed: 5 }), F.shade),
  poly(round(11, 9, { x: 1246, y: 404, wobble: .2, seed: 9 }), F.mark),
  line('1230,395~ 1240,389~ 1256,390', F.glow, 4, { cap: 'round' }),
  line('1284,340 1286,365~ 1293,379', F.shade, 3, { op: .75 }),
]);
const thumb = '1200,376 1156,370~ 1095,391~ 1052,423~ 992,440~ 961,448~ 947,466~ 952,486~ 971,494~ 1015,493~ 1061,481~ 1102,474~ 1136,459~ 1170,432~ 1202,426';
const taking = g('the thumb over the rim', [
  poly('1101,449 1058,441~ 993,449~ 953,459~ 940,476~ 950,501~ 989,510~ 1061,494~ 1103,475', F.deep, { op: .77 }),
  poly(thumb, F.base), stipple(thumb, F.shade, [1051, 495, 1037, 433], { k: .91 }),
  poly('1197,375 1156,370~ 1095,391~ 1052,423~ 992,440~ 961,448~ 947,466~ 951,478 968,461~ 1011,452~ 1061,443~ 1108,412~ 1150,391~', F.lit),
  poly('956,468 972,455~ 1001,449~ 1010,455~ 1011,474~ 1005,481~ 967,485~ 957,480~', F.nail),
  line('959,467 973,458~ 998,453', F.glow, 4, { cap: 'round' }),
  line('1043,433 1056,444~ 1061,455', F.deep, 3.4, { op: .66 }),
  line('1037,441 1045,452', F.deep, 2.4, { op: .48 }),
  line('1123,464 1153,445~ 1173,423', F.shade, 3, { op: .68 }),
]);
export default K.picture([
  wall(-30, 270, { base: '#3a2226', tint: [C.rust, C.crimsonDeep] }), K.glow(1500, 60, 1000, C.amberLit, 1), K.smoothGlow(1560, 40, 620, C.cream, 0.9), wash(C.ink, [-60, 0, 520, 0], 1, [-30, -30, 1702, 270]),
  table(270, { lit: '#c06a1c', base: '#8d4a1f' }), K.glow(1100, 380, 800, C.amberLit, 0.8), wash(C.navy, [-60, 640, 460, 440], 1, [-30, 270, 1000, 971]),
  K.oilLamp({ x: 170, y: 330, s: 1.7, glare: 0.8 }), shadow, under, plate, comb, fish(753, 384, .92, 4), taking, sleeve(1372, 392, 1.35, { rot: 84 }), foreground(560),
]);

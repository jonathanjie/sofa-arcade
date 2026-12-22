// Comic 17: the hill with three crosses. Painted back to front.
import * as K from '../kit/index.mjs'; import * as P from './ending-figures.mjs';
const { C, g, poly, stipple, draw } = K; const { plane } = P;

const MAIN = { x: 1010, y: 520, h: 410 };              // the middle cross
const PEOPLE = 122;                                    // height of a standing person
const CROWD = [                                        // [who, { place, height, fall: shadow direction in degrees, from/to: its ends at the feet, len }]
  [P.mournerStanding, { x: 812, y: 556, h: PEOPLE * .96, fall: 128, from: -26, to: 22, len: 74 }],
  [P.mournerKneeling, { x: 940, y: 578, h: PEOPLE * .72, fall: 116, from: -40, to: 42, len: 46 }],
  [P.mournerCouple, { x: 876, y: 572, h: PEOPLE * 1.04, fall: 122, from: -38, to: 38, len: 54 }],
  [P.centurion, { x: 1168, y: 560, h: PEOPLE * 1.1, flip: true, fall: 106, from: -14, to: 26, len: 66 }],
];
// a long blade of shadow, as in comics 03 and 08
const shard = ({ x, y, fall, from, to, len }) => { const a = fall * Math.PI / 180, dx = Math.cos(a) * len, dy = Math.sin(a) * len, mid = (from + to) / 2, tip = (to - from) * .16;
  return poly([{ x: x + from, y: y - 1 }, { x: x + to, y: y - 1 }, { x: x + mid + dx + tip, y: y + dy }, { x: x + mid + dx - tip, y: y + dy - 4 }], C.navy, { name: 'shadow' }); };
const LIGHT = { deep: C.amberDeep, amber: C.amber, pale: C.cream };
const VIOLET = '#241a33';

const sky = [
  K.night({ low: '#1a2c4e', y: 620 }),
  plane('crimson behind the light', '700,-20 1500,-20 1440,240 1700,470 1700,620 420,620 560,400', C.crimsonDeep, C.navy, [900, -20, 900, 440], 1.1),
  plane('far shaft, down to the town', '1130,-20 1170,-20 520,590 130,590', '#74351c', C.navy, [260, 640, 900, 160], .95),
  plane('wide shaft', '1120,-20 1290,-20 1400,600 560,600', LIGHT.deep, C.navy, [1200, -20, 1010, 420], .9),
  plane('amber shaft', '1140,-20 1262,-20 1262,600 690,600', LIGHT.amber, C.amberDeep, [700, 560, 1000, 200], .8),
  plane('pale shaft', '1168,-20 1236,-20 1140,600 838,600', LIGHT.pale, LIGHT.amber, [1200, -20, 1090, 230], 1),
  stipple('1160,300 1240,-20 1140,600 838,600', C.amber, [0, 505, 0, 270], { k: 1.25 }),
];
const clouds = g('torn cloud', [
  plane('left bank', '-30,262 90,236 250,166 340,178 480,112 570,146 706,152 812,204 900,156 1006,100 1092,40 1160,-30 -30,-30', C.navyMid, C.navy, [260, 0, 420, 220], .9),
  poly('480,112 640,88 860,96 1000,54 1100,-30 1160,-30 1092,40 1006,100 900,156 812,204 706,152 570,146', C.crimsonDeep), poly('570,146 760,122 884,112 1010,66 1120,-30 1160,-30 1092,40 1006,100 900,156 812,204 706,152', C.crimson),
  poly('812,204 872,146 984,88 1076,18 1132,-30 1160,-30 1092,40 1006,100 900,156', C.amberLit),
  poly('90,236 250,166 340,178 220,192', C.slate),
  plane('left bank, front', '-30,150 110,120 200,64 330,74 470,30 610,64 800,48 930,-30 -30,-30', C.ink, C.navyMid, [500, 130, 440, -10], .4),
  plane('right bank', '1240,-30 1296,64 1390,120 1450,112 1560,176 1620,170 1700,232 1700,-30', C.navyMid, C.navy, [1600, -30, 1440, 130], .9),
  poly('1240,-30 1296,64 1390,120 1450,112 1560,176 1620,170 1700,232 1700,196 1600,128 1480,72 1400,74 1310,20 1284,-30', C.crimsonDeep), poly('1240,-30 1296,64 1390,120 1450,112 1560,176 1450,92 1386,96 1304,38 1266,-30', C.crimson),
  poly('1232,-30 1290,68 1390,120 1370,96 1302,48 1256,-30', C.amberLit),
  plane('right bank, front', '1350,-30 1420,24 1500,22 1610,84 1700,96 1700,-30', C.ink),
]);
const far = g('far land', [
  K.ridge('-30,566 120,540 300,560 470,526 640,560 800,560', { base: VIOLET, lit: C.crimsonDeep, light: 1, depth: 30 }),
  K.bethlehem({ x: 262, y: 622, w: 440, rows: 3, seed: 5, t: { ...K.TOWN.dim, front: '#3a3350', frontLit: C.sand, side: C.navy, roof: C.cream }, light: 1, hill: null, trees: true }),
  plane('valley', '-30,612 240,600 520,624 760,590 760,960 -30,960', C.navy),
  plane('valley light', '60,650 300,626 520,640 420,700 190,690', C.crimsonDeep, C.navy, [150, 700, 420, 630], 1),
]);
const cliff = (name, pts, col, down) => { const ys = K.parse(pts).map(p => p.y); return plane(name, pts, col, C.navy, [0, down, 0, Math.min(...ys) + 10], 1.15); };
const hill = g('the hill', [
  poly('300,760 420,690 560,600 690,516 800,496 960,488 1110,492 1290,484 1420,506 1560,470 1700,440 1700,960 -30,960 -30,800', C.navy),
  poly('1400,508 1560,470 1700,440 1700,606 1540,650', C.crimsonDeep), stipple('1400,508 1560,470 1700,440 1700,606 1540,650', C.navy, [1700, 560, 1420, 530], { k: 1.1 }),
  plane('path down to the town', '560,612 690,646 560,700 470,742 330,770 250,768 400,706', C.sand, C.navy, [250, 780, 640, 620], 1.1),
  // the front faces turn away from the light, so they stay dark and warm; only thin edges catch it
  cliff('cliff, crimson', '690,644 560,706 470,748 400,812 540,838 640,800 700,750', C.crimson, 845),
  cliff('cliff, deep crimson', '688,642 832,606 862,700 812,830 640,800 700,750', C.crimsonDeep, 830),
  cliff('cliff, rust', '830,606 962,642 990,740 900,830 812,830 862,700', C.rust, 820),
  cliff('cliff, crimson', '958,642 1108,610 1150,712 1090,830 900,830 990,740', C.crimson, 830),
  cliff('cliff, deep crimson', '1104,610 1242,650 1290,760 1236,820 1090,830 1150,712', C.crimsonDeep, 820),
  cliff('cliff, crimson', '1238,650 1394,600 1440,696 1400,806 1290,760', C.crimson, 840), cliff('cliff, deep crimson', '1390,600 1540,648 1562,740 1500,800 1440,696', C.crimsonDeep, 820),
  cliff('far cliff', '1544,648 1700,598 1700,740 1620,790 1562,740', C.navyMid, 800),
  ...['690,645 832,609 838,628 760,650', '960,645 1106,613 1114,632 1030,656', '1240,653 1392,603 1399,620 1310,652'].map(q => poly(q, C.amber, { name: 'lit edge' })),
  plane('hill top', '560,612 690,516 800,496 960,488 1110,492 1290,484 1420,506 1392,604 1240,654 1106,614 960,646 832,610 690,646', C.cream, C.sand, [560, 640, 860, 520], 1),
  stipple('1180,488 1290,484 1420,506 1392,604 1240,654', C.amberDeep, [1420, 560, 1200, 560], { k: .9 }),
]);
const slope = g('dark slope in front', [            // hides the feet of the cliff and keeps the caption area calm
  poly('-30,800 180,784 400,800 560,774 664,744 800,772 940,722 1090,764 1240,716 1400,770 1540,716 1700,744 1700,960 -30,960', C.navy),
  plane('faint light on the slope', '400,800 560,774 664,744 800,772 700,800 560,836', C.crimsonDeep, C.navy, [560, 850, 640, 740], 1.2),
  plane('faint light on the slope', '1090,764 1240,716 1400,770 1300,806 1180,800', C.navyMid, C.navy, [1200, 830, 1240, 730], 1.1),
  plane('faint light on the slope', '1400,770 1540,716 1700,744 1700,800 1560,790', C.crimsonDeep, C.navy, [1560, 830, 1560, 720], 1.2),
]);
const shadows = g('long shadows', [
  P.strip(1004, 524, -44, 126, 26, 48), P.strip(738, 526, -86, 104, 20, 34), P.strip(1288, 520, -30, 136, 20, 36),
  ...CROWD.map(([, at]) => shard(at)),
]);
const wedges = (x, y, w) => g('stones wedged at the foot', [poly([{ x: x - w, y: y + 7 }, { x: x - w * .7, y: y - 7 }, { x: x - w * .1, y: y - 13 }, { x: x + w * .2, y: y + 9 }], C.navy), poly([{ x: x - w * .1, y: y - 13 }, { x: x + w * .65, y: y - 9 }, { x: x + w, y: y + 6 }, { x: x + w * .2, y: y + 9 }], C.stoneDark), poly([{ x: x + w * .3, y: y - 11 }, { x: x + w * .65, y: y - 9 }, { x: x + w, y: y + 6 }, { x: x + w * .62, y: y + 3 }], C.amber)]);
export default K.picture([
  sky, clouds, far, hill, slope, shadows,
  P.cross({ x: 742, y: 528, h: 308, lean: -3, light: 1, name: 'cross, left' }),
  P.cross({ x: 1290, y: 522, h: 304, lean: 3, light: -1, name: 'cross, right' }),
  P.cross({ ...MAIN, edge: C.amber, name: 'cross of Jesus' }),
  g('board with the charge, left blank', [poly('982,132 1040,136 1038,164 984,162', C.ink), poly('1034,136 1040,136 1038,164 1033,164', C.creamLit)]),
  wedges(742, 526, 22), wedges(1290, 520, 22), wedges(MAIN.x, MAIN.y, 32),
  ...CROWD.map(([who, at]) => draw(who, at)),
]);

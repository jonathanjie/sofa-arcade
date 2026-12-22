// Comic 18: the empty tomb at sunrise. Painted back to front.
import * as K from '../kit/index.mjs'; import * as P from './ending-figures.mjs';
const { C, g, poly, stipple, draw } = K; const { plane } = P;
const SHELF = 646;                                     // top of the shelf where he lay
const SUN = { x: 1010, y: SHELF, r: 108 };             // the light inside: comic-08's sunrise, rising from the shelf
const DUSK = '#332d3b';

const DOOR = '846,752 838,610 850,480 884,430 1000,414 1120,424 1168,470 1184,600 1178,752';
const FRAME = [ // the cut edge of the rock round the door, one plane per side: [colour, corners]
  [C.cream, '800,752 788,600 804,450 850,480 838,610 846,752'], [C.sand, '804,450 852,384 1006,362 1000,414 884,430 850,480'], [C.stone, '1006,362 1150,376 1214,448 1168,470 1120,424 1000,414'], [C.sand, '1214,448 1236,600 1226,752 1178,752 1184,600 1168,470'] ];

const SHAFTS = [[188.5, 6], [201, 10], [217, 8], [232, 11], [249, 7], [292, 7], [308, 10], [324, 8], [339, 9]];   // [angle, width]
const sky = [K.dawn(SUN.x, SUN.y, { sun: false, shafts: [] }), ...SHAFTS.map(([angle, spread]) => P.shaft(SUN.x, SUN.y, { angle, spread, len: 1250, far: .5 }))];
const land = g('garden and far hill', [
  K.ridge('-30,560 90,520 190,486 300,500 400,560 560,590 700,600', { base: C.crimsonDeep, lit: C.crimson, light: 1, depth: 40, spray: C.navy }),
  P.cross({ x: 150, y: 506, h: 44, wood: C.navy, edge: C.navy }), P.cross({ x: 196, y: 492, h: 58, wood: C.navy, edge: C.navy }), P.cross({ x: 244, y: 498, h: 44, wood: C.navy, edge: C.navy }),
  K.cypress(58, 690, 330, { light: 1, lit: C.rust }), K.cypress(610, 690, 250, { lit: C.rust }),
  P.fade('garden ground', '-30,640 200,622 420,640 700,630 700,960 -30,960', C.crimson, '#2c1430', [600, 640, 20, 770], .5),
]);
const ROCK = '520,762 556,610 640,500 660,380 756,276 800,150 940,70 1120,46 1290,88 1400,190 1530,232 1610,350 1700,390 1700,960 520,960';
const rock = P.inside('rock face', ROCK, [
  poly(ROCK, C.navy),
  plane('foot, left', '556,610 640,500 752,524 806,640 760,762 518,762', C.stoneDark, C.navy, [520, 700, 800, 600], 1.1),
  plane('shoulder, left', '640,500 660,380 756,276 846,360 822,470 752,524', DUSK, C.navy, [650, 330, 830, 480], .8),
  plane('brow, left', '756,276 800,150 940,70 976,196 846,360', C.stoneDark, C.navy, [800, 100, 950, 330], .9),
  plane('crown', '940,70 1120,46 1186,170 976,196', DUSK, C.navy, [1000, 30, 1080, 190], .8),
  plane('crown, right', '1120,46 1290,88 1340,214 1186,170', C.stoneDark, C.navy, [1260, 40, 1220, 210], 1),
  plane('far shoulder', '1290,88 1400,190 1530,232 1500,300 1340,214', C.stoneDark, C.navy, [1560, 20, 1450, 230], 1),
  plane('lintel rock', '846,360 976,196 1186,170 1236,306 1214,450 1150,378 1006,364 852,386 804,452 822,440', C.stone, C.navy, [1080, 170, 1040, 380], 1),
  plane('right of the door', '1186,170 1340,214 1500,300 1440,420 1236,306', DUSK, C.navy, [1480, 220, 1240, 310], .9),
  plane('right wall', '1236,306 1440,420 1560,560 1580,762 1190,762 1200,400', C.stoneDark, C.navy, [1580, 560, 1230, 520], 1.1),
  plane('far wall', '1500,300 1530,232 1610,350 1700,390 1700,620 1560,560 1440,420', DUSK, C.navy, [1700, 460, 1480, 400], 1),
  g('seams in the rock', [ // long thin wedges where the planes meet
    '976,196 1092,184 1186,170 1090,180', '976,196 910,276 846,360 906,272', '1186,170 1206,236 1236,306 1212,234', '1236,306 1340,362 1440,420 1344,357', '1340,214 1424,254 1500,300 1420,260', '1500,300 1472,360 1440,420 1467,358', '640,500 700,509 752,524 698,514', '1290,88 1318,150 1340,214 1312,152',
  ].map(q => poly(q, C.ink))),
  // broken planes along the edge that catch the dawn; each narrows to a point so it never reads as an outline
  plane('dawn on the foot', '520,762 556,610 640,500 648,548 604,632 612,690 566,762', C.amber, C.rust, [580, 780, 600, 540], 1),
  plane('dawn on the cheek', '640,500 660,380 756,276 752,330 706,392 716,436 672,476', C.sand, C.rust, [700, 480, 690, 340], 1),
  plane('dawn on the shoulder', '756,276 800,150 940,70 918,122 850,172 846,226 796,262 784,318', C.amber, C.rust, [790, 330, 850, 130], 1),
  plane('dawn on the crown', '940,70 1120,46 1290,88 1140,74 1040,104 996,92 960,128', C.sand, C.rust, [980, 130, 1040, 50], .9),
  plane('lit rock left of the door', '800,752 788,600 804,450 772,500 742,590 756,660 730,752', C.stone, C.navy, [720, 640, 806, 620], 1),
]);
const tomb = g('the doorway', [
  ...FRAME.map(([c, p]) => poly(p, c)), stipple('804,450 852,384 1006,362 1150,376 1214,448 1236,600 1184,600 1120,424 884,430 850,480', C.rust, [0, 356, 0, 440], { k: .9 }),
  poly(DOOR, C.amber),
  P.inside('inside the tomb', DOOR, [
    K.glow(SUN.x, SUN.y, 300, C.amberLit, 1),
    // walls and ceiling of the chamber, so the door opens into a room and not onto the sky
    plane('ceiling', '830,400 1200,400 1200,440 1126,474 898,474 830,440', C.amberDeep, C.rust, [1010, 400, 1010, 480], .9),
    plane('left wall', '820,420 898,474 890,650 820,700', '#dd8212', C.amberDeep, [835, 560, 905, 560], .9), plane('right wall', '1204,420 1126,474 1134,650 1204,700', '#dd8212', C.amberDeep, [1190, 560, 1120, 560], .9),
    K.glow(SUN.x, SUN.y - 30, 230, C.amberLit, 1),
    ...[196, 220, 246, 270, 294, 320, 344].map((a, i) => K.beam(SUN.x, SUN.y, { angle: a, spread: i % 2 ? 7 : 10, len: 330, color: C.cream, k: .9 })),
    `<circle data-name="sun" cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="${C.creamLit}"/>`,
    plane('shelf front', `820,${SHELF + 10} 1200,${SHELF + 10} 1200,760 820,760`, C.rust, C.navy, [0, 760, 0, SHELF - 10], 1.1),
    poly(`820,${SHELF - 4} 1200,${SHELF - 4} 1200,${SHELF + 14} 820,${SHELF + 14}`, C.amberLit),
    P.linen({ x: 868, y: SHELF + 9, s: 1 }), P.headCloth({ x: 1086, y: SHELF + 6, s: 1 }),
  ]),
]);
const ground = g('ground', [
  plane('dark ground', '-30,770 300,756 700,752 1700,752 1700,960 -30,960', C.navy),
  P.fade('light, left', '840,752 900,752 420,960 60,960 -30,880 -30,820', C.amber, C.navy, [820, 740, 160, 930], .5, C.crimson),
  P.fade('light, right', '1130,752 1182,752 1700,850 1700,930', C.amber, C.navy, [1200, 760, 1640, 890], .5, C.crimson),
  P.fade('light, middle', '862,752 1160,752 1420,960 560,960', C.cream, C.navy, [0, 775, 0, 930], .5, '#a06a35'),
]);
const step = g('threshold and track', [poly('796,752 1560,752 1596,766 1500,771 1330,767 1120,772 930,767 766,771', C.sand), poly('766,771 930,767 1120,772 1330,767 1500,771 1596,766 1590,786 1390,784 1180,790 960,784 774,788', C.rust), stipple('790,752 1600,752 1630,770 770,770', C.navy, [1620, 760, 1180, 760], { k: 1.1 })]);
const A = { x: 372, y: 806, h: 340 }, B = { x: 560, y: 826, h: 226 }, S = { angle: 168, len: 1 };   // walking, kneeling; S = where shadows fall
export default K.picture([
  sky, land, rock, ground, tomb, step,
  P.roundStone({ x: 1390, y: 764, r: 172 }),
  K.shadow(P.womanWalking, A, S), K.shadow(P.womanKneeling, B, S),
  draw(P.womanWalking, { ...A, rim: { dx: 3, dy: -1, color: C.creamLit } }), draw(P.womanKneeling, { ...B, rim: { dx: 3, dy: -1, color: C.creamLit } }),
]);

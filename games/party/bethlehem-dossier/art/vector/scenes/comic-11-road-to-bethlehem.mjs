// Luke 2:4-5. Joseph leads Mary, who is expecting, up the evening road to Bethlehem among the other travellers.
import * as K from '../kit/index.mjs'; import { F, S, maryExpectingOnDonkey, walkerPack, walkerWoman, walkerChild } from './magi-figures.mjs';
const { C, g, draw, shadow } = K;

// ---- tune here
const SUN = { x: 352, y: 392, r: 84 };
const LIGHT = { angle: 14, len: 1.15, color: '#2b2338' };            // ground shadows: away from the sun, long
const MARY = { x: 560, y: 708, h: 236 }, JOSEPH = { x: 784, y: 707, h: 214 };
const TOWNPOS = { x: 1290, y: 338, w: 500, seed: 12 };
const TOWN = { front: '#e9b567', frontLit: C.creamLit, side: '#5a1f2c', roof: C.creamLit, window: C.navy, dark: C.navy, spray: C.amberDeep };
const HILL = { dark: '#1b2340', mid: '#33304c' }, SKIN = '#7d4a30';
const OUTSKIRTS = [[1062, 356, 44, 34, 3], [1276, 366, 54, 44, 4], [1352, 384, 46, 40, 6], [1430, 368, 60, 48, 8], [1524, 378, 44, 38, 9]]; // x, y, w, h, seed: houses spilling down the slope
const PEOPLE = [ // figure, x, y, height, colours
  [walkerPack, 1052, 636, 104, {}], [walkerWoman, 1112, 630, 96, {}], [walkerChild, 1146, 630, 56, {}],
  [walkerWoman, 1012, 548, 50, { cloak: C.navyMid }], [walkerPack, 978, 551, 52, { cloak: C.crimsonDeep }],
  [walkerPack, 1112, 482, 32, {}], [walkerWoman, 1132, 477, 30, {}], [walkerPack, 1222, 424, 22, {}],
  [walkerWoman, 168, 690, 132, { cloak: C.navyMid, robe: C.stone }], [walkerPack, 92, 694, 142, { cloak: '#5a2f2c', robe: C.stone }],
];
const sky = K.linear(0, 0, 0, 470, [[0, C.navy], [.3, '#1c2645'], [.55, '#54344a'], [.78, '#b8562a'], [1, C.amber]]);
const olive = (x, y, h, seed, dark = C.navy, lit = '#5d5a3c') => { // round-headed olive tree, lit from the left
  const s = h / 100, P = q => K.parse(q).map(p => ({ x: x + p.x * s, y: y + p.y * s, sm: p.sm }));
  return g('olive tree', [F(P('-6,0 -3,-26 -12,-44 -6,-46 1,-32 10,-48 15,-44 6,-24 9,0'), dark), F(P('-44,-52 -50,-68~ -36,-84 -18,-98~ 8,-102 30,-94~ 44,-76 52,-58~ 34,-42 6,-46 -20,-38'), dark), F(P('-44,-52 -50,-68~ -36,-84 -18,-98~ 8,-102 -4,-84 -22,-72 -18,-58'), lit)]);
};

export default K.picture([
  g('evening sky', [`<defs>${sky.def}</defs><rect x="-40" y="-40" width="1752" height="560" fill="${sky.url}"/>`,
    K.stars({ x0: 760, y1: 170, n: 26, seed: 5 }), K.glow(SUN.x, SUN.y, 620, C.amber, .9),
    ...[[-14, 8], [-36, 11], [-64, 7], [-97, 10], [-128, 8], [-156, 9]].map(([a, sp]) => K.beam(SUN.x, SUN.y, { angle: a, spread: sp, len: 1300, k: 1 })),
    K.smoothGlow(SUN.x, SUN.y, 230, C.amberLit, .8), `<circle data-name="sun" cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="${C.creamLit}"/>`]),
  g('far hills', [
    F('-30,392 90,366 190,384 300,402 470,396 600,372 740,398 880,376 1000,400 1100,392 1100,520 -30,520', '#6b2f35'),
    F('90,366 190,384 300,402 240,430 150,410', '#8d3f33'), F('600,372 740,398 700,424 640,404', '#8d3f33'),
    F('-30,430 160,408 330,436 520,420 720,446 930,424 1000,430 1000,560 -30,560', '#3a2238')]),
  g('the hill of Bethlehem', [
    F('740,560 850,480 930,446 1000,384 1036,340 1060,322 1160,316 1300,296 1440,308 1530,318 1600,366 1660,372 1710,404 1710,760 740,760', HILL.dark),
    F('740,560 850,480 930,446 1000,384 1036,340 1080,336 1180,342 1150,398 1118,446 1050,494 940,560', C.amber), F('850,480 930,446 1000,384 1036,340 1056,336 1058,350 1010,398 960,446 900,476', C.cream),
    F('1108,342 1180,342 1150,398 1118,446 1050,494 940,560 900,560 1010,470 1062,410', C.amberDeep), S('1108,342 1180,342 1150,398 1118,446 1050,494 940,560 900,560 1010,470 1062,410', HILL.dark, [1150, 470, 1050, 410], 1),
    F('1470,340 1530,330 1600,366 1588,430 1530,470 1500,420', HILL.mid), F('1600,366 1660,372 1710,404 1710,470 1640,440', HILL.mid),
    // terraces: broken stone walls following the slope, each with a lit lip
    ...[['1286,452 1360,440 1476,446 1560,462 1470,460 1370,454', 1], ['1270,506 1370,492 1500,502 1640,520 1500,516 1360,506', .8]].map(([p, op]) => F(p, C.sand, { op })),
    F('1286,456 1370,454 1470,460 1560,464 1540,486 1430,478 1330,484', '#2a2844'), F('1270,508 1360,506 1500,516 1640,522 1600,548 1420,536 1300,540', '#2a2844'),
    S('740,760 1710,760 1710,340 1080,346 740,560', C.navy, [0, 700, 0, 440], 1),
    olive(1420, 440, 44, 1), olive(1556, 512, 54, 2), olive(1470, 494, 40, 3), olive(1290, 424, 30, 4), K.cypress(1636, 446, 92, { light: -1, lit: '#5d3a3c' }), K.cypress(1660, 452, 70, { light: -1, lit: '#5d3a3c' })]),
  K.bethlehem({ ...TOWNPOS, t: TOWN, hill: null, light: 1 }),
  g('outskirts', OUTSKIRTS.map(([x, y, w, h, seed]) => K.house(x, y, w, h, { t: TOWN, light: 1, door: 1, lit: seed % 3 === 0, seed }))),
  g('the plain', [
    F('-30,470 200,448 420,474 640,456 860,500 1010,540 1300,560 1710,540 1710,900 -30,900', C.amberDeep),
    F('-30,520 260,484 560,510 820,540 640,590 300,600 -30,640', C.amber), F('260,484 560,510 690,524 420,534 220,520', C.amberLit, { op: .7 }), F('-30,640 300,600 640,590 560,640 200,690 -30,730', '#8a3325'),
    F('1300,560 1480,536 1710,520 1710,780 1420,760 1240,660', C.crimsonDeep), F('1300,560 1480,536 1710,520 1710,570 1520,600 1380,640', HILL.dark),
    olive(396, 586, 58, 5, '#4a2428', C.amberDeep), olive(906, 604, 50, 6, '#4a2428', C.amberDeep), olive(452, 580, 42, 7, '#4a2428', C.amberDeep),
    S('-30,470 860,470 1710,520 1710,900 -30,900', C.navy, [0, 860, 0, 600], .8)]),
  g('the road', [
    F('-30,690 240,676 620,664 960,640 1160,612 1230,590 1170,572 1000,560 940,548 960,530 1090,490 1180,452 1218,424 1192,402 1228,348 1222,330 1252,330 1258,350 1222,400 1252,424 1218,460 1124,504 1020,536 1040,546 1200,556 1330,584 1300,628 1160,676 900,730 560,770 200,800 -30,812', C.cream),
    F('-30,740 220,716 540,730 840,700 1010,690 900,730 560,770 200,800 -30,812', C.sand, { op: .55 }),
    S('-30,690 620,664 1160,612 1330,584 1300,628 900,730 560,770 -30,812', C.sand, [0, 800, 0, 660], .8)]),
  shadow(K.donkeyWalk, { x: MARY.x, y: MARY.y, s: MARY.h / 474 }, LIGHT), shadow(K.maryRiding, { x: MARY.x, y: MARY.y, s: MARY.h / 474 }, LIGHT), shadow(K.josephWalking, JOSEPH, LIGHT),
  ...PEOPLE.map(([f, x, y, h]) => shadow(f, { x, y, h }, LIGHT)),
  g('other travellers', PEOPLE.map(([f, x, y, h, tones]) => draw(f, { x, y, h, tones: { skin: SKIN, ...tones }, rim: { dx: -1.4, dy: -.6, color: C.creamLit } }))),
  maryExpectingOnDonkey({ ...MARY, maryTones: { ...K.MARY.creamVeil, skin: SKIN }, donkeyTones: { blanket: C.navy } }), draw(K.josephWalking, { ...JOSEPH, tones: { skin: SKIN } }), K.leadRope(MARY, JOSEPH),
  g('foreground', [ // calm and dark: captions sit here
    F('-30,806 200,794 420,784 560,766 780,748 900,722 1060,700 1160,672 1240,650 1310,614 1400,606 1470,632 1580,596 1710,570 1710,980 -30,980', C.navy),
    F('1240,650 1310,614 1400,606 1360,640 1290,668 1230,704', C.sand), F('1310,614 1400,606 1470,632 1440,676 1360,640', C.cream), F('1470,632 1580,596 1710,570 1710,606 1590,640 1500,700 1440,676', C.amber),
    F('1290,668 1360,640 1440,676 1400,760 1300,800 1230,704', '#1c2745'), F('1500,700 1590,640 1710,606 1710,760 1580,800', '#1c2745'),
    F('-30,806 200,794 420,784 330,812 210,824 120,862 -30,872', C.crimson), F('120,862 210,824 330,812 420,784 560,766 520,800 380,836 240,900 160,941 60,941', '#1c2745'),
    F('560,766 780,748 900,722 820,770 700,800 600,860 520,870', '#152039'),
    F('240,900 380,836 520,800 600,860 520,870 400,880 300,941 160,941', '#101a34'), F('380,836 520,800 560,766 572,770 536,808 392,846 250,910 240,900', '#3b4260'), F('700,800 820,770 900,722 912,728 836,780 712,812 612,872 600,860', '#2c3452'),
    F('1300,800 1400,760 1440,676 1500,700 1580,800 1500,850 1360,860', '#141f3c'), F('1400,760 1440,676 1450,680 1414,768 1306,810 1300,800', '#4a4c66'), F('1580,800 1710,760 1710,774 1590,814', '#3b4260'),
    K.scrub(1500, 712, 60, { color: C.amberDeep, seed: 9 }), K.scrub(70, 812, 58, { color: C.amber, seed: 4 }), S('-30,980 1710,980 1710,640 -30,800', C.navy, [0, 900, 0, 740], 1.1)]),
]);

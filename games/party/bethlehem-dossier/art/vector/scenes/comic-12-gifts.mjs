// Matthew 2:11. In the house the wise men bow low before the young child and open their gifts.
import * as K from '../kit/index.mjs'; import { F, S, flags, bentGold, bentIncense, maryAndYoungChild } from './magi-figures.mjs';
const { C, g, draw, shadow, line, stipple } = K;

// ---- tune here
const LAMP = { x: 936, y: 236, h: 56 }, STAR = { x: 300, y: 212, r: 72 };
const SH = { len: .5, color: '#1a1626' };
const MARYP = { x: 1234, y: 716, h: 392, flip: true }, JOSEPHP = { x: 1462, y: 700, h: 452, flip: true };
const INCENSE = { x: 122, y: 690, h: 244 }, GOLD = { x: 560, y: 712, h: 276 }, MYRRH = { x: 768, y: 752, h: 176 };
const BROWN = '#5f352c', JOSEPH_CLOTHES = { cloak: '#25304c', cloakLit: '#525a72', cloakShade: C.navy }; // Joseph wears the dark cloak of the stable night
const FL = 628; // where the wall meets the floor
const wall = { dark: '#231d30', mid: '#4a3036', warm: '#74412c', lit: '#b5661d', bright: C.amber };

const WM = { m: K.chain(K.move(300, 372), K.scale(.9), K.move(-300, -372)) }; // window size
const BEAM = '437,180 437,276 1130,508 1130,452';
const cast = (f, o, op) => shadow(f, o, { angle: -90, len: 1, color: wall.dark, op }); // upright shadow on the wall
const jug = (x, y, h, a, b, c) => { const s = h / 100, P = q => K.parse(q).map(p => ({ x: x + p.x * s, y: y + p.y * s, sm: p.sm })); // household water jar
  return g('water jar', [F(P('-14,-100 14,-100 12,-88 10,-78 34,-56~ 38,-30~ 18,0 -18,0 -38,-30~ -34,-56~ -10,-78 -12,-88'), a), F(P('-14,-100 0,-100 -2,-78 -16,-52~ -16,-24~ -6,0 -18,0 -38,-30~ -34,-56~ -10,-78 -12,-88'), b), F(P('-14,-100 14,-100 13,-94 -13,-94'), c)]); };

const stool = g('stool', [F('1290,600 1364,600 1364,616 1290,616', C.amberDeep), F('1290,616 1364,616 1364,624 1290,624', '#4a2426'), F('1344,624 1357,624 1366,700 1352,700', '#4a2426')]);

export default K.picture([
  g('back wall', [
    F('-30,-30 1710,-30 1710,700 -30,700', wall.mid), F('-30,-30 540,-30 330,628 -30,628', wall.dark),
    F('1180,-30 1420,-30 1710,300 1710,628 1360,628', wall.warm), F('640,-30 1180,-30 1420,628 430,628', wall.lit), F('800,-30 1070,-30 1290,628 640,628', wall.bright),
    K.glow(LAMP.x + 52, LAMP.y - 50, 560, C.amber, .95), K.smoothGlow(LAMP.x + 52, LAMP.y - 50, 200, C.amberLit, .7),
    S('-30,-30 1710,-30 1710,628 -30,628', wall.dark, [0, 20, 0, 230], .8), S('1710,-30 1710,628 1300,628 1300,-30', wall.dark, [1710, 0, 1350, 0], .9),
    ...['560,150 584,176 578,206 600,232', '1096,96 1080,130 1092,158 1070,190', '1384,300 1400,330 1392,352'].map(q => line(q, wall.dark, 2.4, { op: .5 }))]), // cracks in the plaster
  g('shadows thrown on the wall', [ // the lamp stands between them, so Joseph's shadow falls outward, larger than life
    cast(K.josephStanding, { ...JOSEPHP, x: JOSEPHP.x + 104, y: 700, h: 560 }, .5)]),
  g('window with the star', [
    F('112,372 112,170 130,112~ 190,70~ 300,56~ 410,70~ 470,112~ 488,170 488,372', C.sand, WM), F('112,170 130,112~ 190,70~ 300,56~ 410,70~ 470,112~ 488,170 452,170 430,128~ 370,100~ 300,92~ 230,100~ 170,128~ 148,170', C.cream, WM),
    F('148,340 148,170 170,128~ 230,100~ 300,92~ 370,100~ 430,128~ 452,170 452,340', C.navy, WM), stipple('148,340 148,170 300,92 452,170 452,340', '#28406a', [0, 350, 0, 170], WM),
    K.stars({ x0: 188, y0: 150, x1: 424, y1: 280, n: 12, seed: 3 }), K.star(STAR.x, STAR.y, STAR.r, { halo: .6 }),
    F('148,340 148,308 190,300 190,290 226,290 226,304 262,298 262,282 300,282 300,306 342,302 342,292 380,292 380,308 452,314 452,340', '#16223f', WM), F('240,316 247,316 247,327 240,327', C.amberLit, WM), F('356,312 363,312 363,323 356,323', C.amberLit, WM),
    F('412,117 436,136 452,170 452,340 428,340 428,178 418,146', C.stone, WM), F('98,340 502,340 516,366 84,366', C.cream, WM), F('84,366 516,366 504,386 96,386', '#8a5c3c', WM)]),
  g('starlight to the child', [F(BEAM, C.creamLit, { op: .3 }), S(BEAM, C.creamLit, [452, 220, 1120, 480], .7)]),
  g('ceiling', [F('-30,-30 1710,-30 1710,46 -30,62', C.ink), // roof beams running back over our heads
    ...[-2, -1.45, -.95, -.48, 0, .48, .95, 1.45, 2].map(u => { const x = LAMP.x + u * 400, X = LAMP.x + u * 520, lit = u < 0 ? 1 : -1; return g('roof beam', [F(`${X - 34},-30 ${X + 34},-30 ${x + 22},52 ${x - 22},52`, C.rust), F(`${X + 34 * lit},-30 ${X + 12 * lit},-30 ${x + 8 * lit},52 ${x + 22 * lit},52`, Math.abs(u) < 1 ? C.amber : C.amberDeep)]); }),
    F('-30,54 1710,38 1710,62 -30,80', '#5a2f22'), F('560,49 1360,42 1360,48 560,55', C.amber), F('-30,80 1710,62 1710,70 -30,90', wall.dark)]),
  g('niche and shelf', [
    F('1186,170 1200,150~ 1240,136~ 1280,150~ 1296,170 1296,292 1186,292', wall.dark), F('1174,292 1308,292 1314,304 1168,304', C.amberLit), jug(1218, 292, 74, C.amberDeep, C.amber, C.amberLit), jug(1262, 292, 52, C.rust, C.amberDeep, C.amber),
    F('1560,250 1710,262 1710,276 1560,262', C.amberDeep), jug(1606, 254, 82, C.rust, C.amberDeep, C.amberDeep), jug(1670, 260, 60, '#4a2a26', C.rust, C.rust)]),
  g('floor', [
    F('-30,628 1710,628 1710,980 -30,980', '#3d2428'), F('700,628 1260,628 1500,760 1560,980 380,980 520,740', C.rust), F('800,628 1180,628 1420,980 560,980', C.amberDeep),
    F('-30,628 1710,628 1710,636 -30,636', wall.dark, { op: .7 }),
    flags(LAMP.x, FL, '#1f1626', .6),
    F('980,690 1580,690 1660,772 930,772', C.crimsonDeep), F('980,690 1580,690 1586,696 976,696', C.sand), F('936,764 1652,764 1660,772 930,772', C.sand), F('962,718 1606,718 1614,726 956,726', C.amberDeep), F('950,736 1624,736 1634,746 942,746', C.navy),
    S('-30,980 1710,980 1710,690 -30,690', C.navy, [0, 850, 0, 716], 1.3)]),
  g('hanging lamp', [line([{ x: LAMP.x - 40, y: 60 }, { x: LAMP.x - 34, y: LAMP.y - 30 }], C.navy, 3), line([{ x: LAMP.x + 30, y: 60 }, { x: LAMP.x + 34, y: LAMP.y - 30 }], C.navy, 3), K.oilLamp({ ...LAMP, tones: { clay: '#5a2618', clayLit: C.creamLit, clayDark: '#33182a', flameOut: C.creamLit } })]),
  shadow(K.josephStanding, JOSEPHP, { ...SH, angle: 14 }), shadow(maryAndYoungChild, MARYP, { ...SH, angle: 16 }), shadow(bentGold, GOLD, { ...SH, angle: 166 }), shadow(bentIncense, INCENSE, { ...SH, angle: 168 }), shadow(K.bowElder, MYRRH, { ...SH, angle: 160 }),
  draw(K.josephStanding, { ...JOSEPHP, tones: { ...K.LIGHT.warm, ...JOSEPH_CLOTHES, wood: '#2e1a22', skinLit: C.skinLit } }), stool, draw(maryAndYoungChild, { ...MARYP, tones: { ...K.LIGHT.warm, skinLit: C.skinLit } }),
  draw(bentIncense, { ...INCENSE, tones: { skin: BROWN, skinLit: C.skinLit } }), draw(bentGold, { ...GOLD, tones: { skin: BROWN, skinLit: C.skinLit, gift: '#ffe08a', giftShade: '#8f4a12' } }), draw(K.bowElder, { ...MYRRH, hide: ['face light', 'brow'], tones: { skin: BROWN, wrapShade: C.stone, skinLit: C.skinLit } }),
  draw(K.jar, { x: 1016, y: 752, h: 76 }),
  g('incense smoke', [F('345,500 356,476~ 341,452~ 354,428~ 349,398 366,428~ 354,452~ 368,478~ 354,500', C.cream, { op: .5 })]),
]);

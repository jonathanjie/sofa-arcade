// A story runs through the streets. Left, a whisper. Centre, the patrol. Right, Tirzah turns to listen.
import { K, P, foreground, wash } from '../props.mjs';
const { C, draw, poly, line, stipple } = K;
const earshot = '-30,-30 671,-30 478,971 -30,971';
const answer = '1183,-30 1702,-30 1702,971 982,971';

const whisper = P.inside('a rumour', earshot, [
  P.fade('sandstone', earshot, '#dda05d', '#582737', [310, 282, 128, 610]),
  K.joints(-30, -30, 670, 696, { tint: ['#a84c2a'], row: 154, len: 410, color: '#723134', seed: 4 }),
  K.glow(364, 272, 440, C.amberLit, 1),
  poly('314,356 512,369 700,441 696,788 204,884 263,498', '#354460'),
  poly('314,356 503,369 373,447 249,653 263,498', '#637598'),
  draw(K.heads.elderBare, { x: 480, y: 444, h: 356, flip: true, rot: 11, tones: { skin: '#773f2f', skinLit: C.cream, wrapShade: '#eee1bf' }, rim: { dx: -5, dy: -3, color: C.creamLit } }),
  poly('220,253 320,493 348,570 346,888 -30,878 -30,296', '#45293b'),
  draw(K.heads.hood, { x: 110, y: 503, h: 420, rot: 10, tones: { skin: '#5f302b', skinLit: '#ffcc83', wrap: C.crimsonDeep, wrapShade: '#481e30', wrapDark: '#8e2c31' }, rim: { dx: 5, dy: -4, color: C.creamLit } }),
  // The back of a hand hides the speaker’s mouth.
  P.plane('raised arm', '89,684 211,528 278,403 338,431 279,610 214,731', '#663032', C.crimsonDeep, [220, 467, 160, 600]),
  poly('268,446 245,384 251,331 276,281 298,240 308,242 312,249 300,284 328,247 339,249 341,260 326,290 347,274 355,280 352,293 326,332 351,318 357,331 341,361 338,401 327,465', '#a45636'),
  poly('313,391 327,336 347,318 357,331 341,361 338,401 327,465 300,456', '#74302d'),
  line('300,286 280,320 273,352', '#62312a', 5),
  line('327,289 305,326 301,350', '#62312a', 5),
  line('326,331 321,348', '#62312a', 5),
  line('252,332 276,281 298,240 308,242 312,249', '#ffca7a', 5),
  poly('216,478 250,414 334,455 314,531 242,642 105,796 -30,850 -30,640', '#63213c'),
  poly('251,411 334,455 327,475 237,433', C.amber),
  wash(C.ink, [-30, 616, 372, 310], .9),
]);

const runner = {
  name: 'Tirzah', height: 400, anchor: [169, 400], tones: { ...K.MARY.creamVeil, skin: '#965836', skinLit: C.cream },
  layers: [
    ['cloak', 'robe', '179,94 252,127~ 262,179 238,278 282,420 -10,418 34,271 91,159 100,130'],
    ['fold', 'robeShade', '94,185 195,139 89,233 16,417 -10,418'],
    ['throat', 'skin', '122,72 186,72 193,121 141,149 128,120'],
    ['shadow', 'robeShade', '130,78 176,105 152,120 148,141 135,119'],
    ['collar', 'base', '102,124 141,143 204,104 200,125 145,164 96,141'],
    ['collar edge', 'robeLit', '102,124 141,143 204,104 163,141 140,151 96,135'],
    ['cloth', 'veilShade', '105,26~ 136,1~ 198,6~ 240,52~ 278,109 338,174 262,155 216,100 145,83 92,66'],
    ['forehead', 'skin', '161,17 104,32 103,59 90,80 101,83 100,89 106,93 103,98 112,113~ 139,108 177,69 181,36'],
    ['face light', 'skinLit', '130,31 104,32 103,59 90,80 101,83 100,89 106,93 103,98 112,113~ 118,112 111,102 109,96 112,83 104,77 111,62 112,48'],
    ['temple', 'hair', '151,37 178,60 198,119 166,81'],
    ['eye', 'hair', '108,63 124,62 112,67'],
    ['eyebrow', 'hair', '107,57 120,52 131,64 119,58'],
    ['mouth', 'line', '101,92 113,90 119,94 104,94'],
    ['veil', 'veil', '96,44 117,14~ 173,1~ 218,20~ 255,61 252,110 269,178 320,238 266,222 195,174 176,98 158,65 128,41 117,36'],
    ['veil in shade', 'veilShade', '176,98 204,130 255,166 220,114 231,81 257,61 252,110 269,178 320,238 266,222 195,174'],
    ['veil rim', 'veilLit', '96,44 117,14~ 173,1~ 196,8 147,10 113,33 129,31 164,60 176,98 158,65 128,41 117,36'],
    ['veil fold', 'veilShade', '162,24 192,54 211,105 185,76 181,49'],
    ['mantle', 'robeShade', '265,212 217,236 164,288 83,390 127,420 213,399 225,305'],
    ['rim', 'robeLit', '265,212 217,236 164,288 123,340 152,291 204,231 253,205'],
  ],
};
const tirzah = P.inside('the warning', answer, [
  P.fade('alley', answer, '#243451', '#10152c', [1240, 160, 1510, 570]),
  K.joints(967, -30, 1702, 789, { row: 135, len: 292, color: C.navy, tint: [C.slate, C.navyMid], seed: 21 }),
  K.glow(1284, 297, 475, C.amber, .77),
  draw(runner, { x: 1466, y: 992, h: 876, rim: { dx: -6, dy: -2, color: C.amberLit } }),
  stipple('1637,-30 1702,-30 1702,901 1229,870', C.ink, [1690, 389, 1477, 300], { k: .98 }),
]);
const guards = [[709, 562, 172], [829, 603, 211], [946, 570, 185]];
export default K.picture([
  K.dawn(758, 382, { r: 64, top: '#713147', shafts: [] }),
  K.bethlehem({ x: 812, y: 437, w: 774, rows: 3, seed: 18, hill: C.amberDeep,
    t: { ...K.TOWN.lit, front: '#c56b3a', window: C.ink, side: '#713141' } }),
  K.house(476, 571, 174, 498, { dp: 70, t: K.TOWN.dim }),
  K.house(1087, 575, 184, 525, { dp: 71, light: -1, t: K.TOWN.dim }),
  P.fade('street', '433,439 1221,439 1433,847 464,790', '#c86933', C.navy, [820, 395, 812, 707]),
  poly('731,436 935,436 1120,637 528,656', C.amberLit, { op: .38 }),
  ...guards.map(([x, y, h]) => K.shadow(P.centurion, { x, y, h }, { angle: 82, len: 1.34, color: C.navy, op: .84 })),
  ...guards.map(([x, y, h]) => draw(P.centurion, { x, y, h, rim: { dx: -2, dy: -2, color: C.creamLit } })),
  whisper, tirzah,
  ...[[671, 478], [1183, 982]].flatMap(([x, end]) => [
    line([{ x, y: -30 }, { x: end, y: 971 }], C.navy, 19),
    line([{ x, y: -30 }, { x: end, y: 971 }], C.cream, 8),
  ]),
  foreground(620),
]);

// Barabbas walks out of prison. Through the door behind the day, three crosses are waiting on the hill.
import { K, P, rect, wash, foreground } from '../props.mjs';
const { C, g, poly, line, draw } = K;
const A = K.arch({ x: 960, y: 640, w: 470, h: 560, ring: 40, reveal: 54, side: 1, stone: '#2b3350', stoneLit: C.sand, inside: C.amber, joint: C.ink, wallSpray: C.ink, seed: 14 });
const link = (x, y, rot) => { const m = K.chain(K.move(x, y), K.turn(rot)); return [line('-17,0~ -9,-10~ 9,-10~ 17,0~ 9,10~ -9,10~ -17,0~', C.ink, 9, { m }), line('-17,0~ -9,-10~ 9,-10~ 17,0', '#9fb0cc', 4, { m })]; };
// Bare-headed and in rags, one cuff still on. Nobody should take him for Joseph on the next page.
const barabbas = { ...K.shepherdBack, name: 'Barabbas', tones: { ...K.shepherdBack.tones, cloak: '#5a3324', cloakLit: C.sand, cloakShade: C.ink, skin: '#6b3f2c', skinLit: C.sand }, layers: [
  ['left arm', 'cloak', '52,96 32,128~ 16,190 14,214 40,216 50,180 66,130'], ['left hand', 'skin', '16,212 12,236~ 20,252~ 34,250~ 40,232~ 38,214'],
  ['left leg', 'skin', '70,262 100,262 96,300 66,302'], ['right leg', 'skin', '128,262 158,262 162,300 130,302'],
  ['body', 'cloak', '84,78 58,90~ 48,130 50,200 40,250 56,268 66,252 78,274 92,256 106,276 120,256 136,274 148,254 164,270 180,248 172,190 176,126~ 166,92~ 138,78'],
  ['back shade', 'cloakShade', '58,90 48,130 50,200 40,250 56,268 66,252 72,190 74,130 84,96'], ['fold', 'cloakShade', '112,110 120,190 106,276 92,256 102,190'], ['light', 'cloakLit', '138,78 166,92~ 176,126~ 172,190 180,248 164,270 156,200 158,130 146,98'], ['belt', 'line', '50,186 173,180 173,192 50,198'],
  ['right arm', 'cloak', '160,90 186,116~ 202,166 206,206 182,210 172,170 162,130'], ['right arm light', 'cloakLit', '170,92 188,116~ 204,166 207,206 196,208 190,166 176,120'], ['right hand', 'skinLit', '184,208 206,204 212,228~ 204,244~ 190,242~ 184,226'], ['cuff', 'line', '180,202 208,198 209,210 181,214'], ['chain', 'line', '196,212 206,232 200,250 210,268', { line: 5 }],
  ['neck', 'skin', '96,56 126,56 132,84 90,84'], ['hair', 'hair', '110,-6~ 134,0~ 146,22~ 142,50~ 132,72 122,64 112,76 100,64 88,72 78,48~ 76,22~ 88,2~'], ['hair light', 'cloakLit', '120,-5~ 136,2~ 147,22~ 143,50~ 134,68 136,40~ 132,14~'],
] };
export default K.picture([
  rect(-30, -30, 1702, 971, C.navy), A.back,
  K.dawn(1080, 470, { r: 0, sun: false, shafts: [205, 232, 258, 282, 306, 334], spread: 10 }),
  P.plane('hill', '640,520 760,440 880,396 1000,382 1120,398 1240,470 1300,660 600,660', C.crimson, C.crimsonDeep, [800, 640, 1000, 400], 1),
  P.cross({ x: 1030, y: 390, h: 184, wood: C.ink, edge: C.creamLit }), P.cross({ x: 946, y: 398, h: 126, lean: -2, wood: C.ink, edge: C.cream }), P.cross({ x: 1110, y: 400, h: 126, lean: 2, wood: C.ink, edge: C.cream }),
  P.plane('road', '852,660 930,560 980,470 1000,470 1010,560 1090,660', C.cream, C.sand, [960, 660, 980, 480]),
  A.front,
  // the prison door, thrown back against the wall
  g('open door', [poly('1228,96 1452,30 1452,720 1228,646', '#3a2620'), ...[0, 1, 2, 3].map(i => poly([{ x: 1240 + i * 54, y: 98 - i * 16 }, { x: 1246 + i * 54, y: 96 - i * 16 }, { x: 1246 + i * 54, y: 648 + i * 18 }, { x: 1240 + i * 54, y: 646 + i * 18 }], C.ink)), poly('1228,170 1452,120 1452,156 1228,202', C.ink), poly('1228,520 1452,560 1452,598 1228,552', C.ink), poly('1228,96 1238,93 1238,650 1228,646', C.amberLit)]),
  P.fade('floor', '-30,640 1702,640 1702,971 -30,971', '#2a2136', C.navy, [0, 640, 0, 840], 0.6),
  P.fade('light on the floor', '726,641 1194,641 1420,971 420,971', C.amberLit, '#5a3020', [960, 641, 880, 900], 0.5, C.amberDeep),
  g('broken chain', [[470, 700, 8], [500, 706, -14], [530, 704, 20], [600, 724, -30], [628, 716, 12], [656, 720, -6], [686, 714, 30]].flatMap(q => link(...q))),
  P.strip(800, 706, -150, 190, 46, 90, C.ink),
  draw(barabbas, { x: 800, y: 712, h: 390, rim: { dx: 5, dy: -3, color: C.amberLit } }),
  wash(C.ink, [-30, 0, 620, 0], 1, [-30, -30, 700, 971]), foreground(650),
]);

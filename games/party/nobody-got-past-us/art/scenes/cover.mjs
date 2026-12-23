// The cover: a cold garden, a sealed stone under a full moon, ropes across it, and one small fire.
import { K, seal, cord, knot, wash, round } from '../props.mjs';
const { C, g, poly, stipple } = K;
const S = { x: 836, y: 452, r: 262 };
export default K.picture([
  K.night({ low: '#3b4a76', y: 760 }), K.stars({ n: 80, y1: 330, seed: 5 }), K.moon(1370, 150, 92, { halo: 0.7 }),
  K.ridge(K.RIDGES.soft(560), { base: C.navyMid, lit: '#2a3d63', light: 1, depth: 60 }),
  g('rock face', [poly('120,800 170,560 270,430 300,270 440,150 640,70 850,40 1060,80 1200,170 1290,330 1420,430 1500,600 1540,800', '#2b3452'), poly('1060,80 1200,170 1290,330 1180,360 1090,230 960,140', '#8c97b4'), poly('850,40 1060,80 960,140 800,110 700,96', '#cdd3de'), poly('1290,330 1420,430 1500,600 1380,560 1270,460 1180,360', '#66718f'), poly('440,150 640,70 700,96 600,190 480,280 300,270', '#3f4a6b'), stipple('120,800 170,560 300,270 640,70 850,40 1200,170 1420,430 1540,800', C.ink, [300, 760, 900, 200], { k: 1 })]),
  poly(round(S.r + 46, S.r + 40, { x: S.x - 24, y: S.y + 8, n: 20 }), C.ink),
  poly(round(S.r, S.r, { x: S.x, y: S.y, n: 18, wobble: 0.02 }), '#7f89a3'), poly('700,240~ 836,192~ 980,232~ 1060,310~ 1096,420~ 1010,380~ 900,300~ 780,280~', '#dfe1e2'), stipple(round(S.r, S.r, { x: S.x, y: S.y, n: 18 }), C.navy, [640, 660, 960, 300], { k: 1.1 }),
  // three ropes, each from ring to ring, and none of them crossing, as in the game
  ...[[[604, 236], [1072, 224]], [[548, 366], [1130, 470]], [[596, 640], [1064, 660]]].flatMap(([[ax, ay], [bx, by]], n) => [
    cord([{ x: ax, y: ay, sm: true }, { x: (ax * 2 + bx) / 3, y: (ay * 2 + by) / 3 + 7, sm: true }, { x: (ax + bx * 2) / 3, y: (ay + by * 2) / 3 + 7, sm: true }, { x: bx, y: by, sm: true }], 27, { shadow: 13 }), ...[[0.36, 0.5, 0.64], [0.22, 0.34, 0.46], [0.5]][n].map((u, i) => knot(ax + (bx - ax) * u, ay + (by - ay) * u + 6, 27, i * 40 - 30)),
    ...[[ax, ay], [bx, by]].map(([x, y]) => g('ring', [K.line([...round(21, 23, { x, y }), { x: x + 21, y, sm: true }], C.ink, 14), K.line(round(21, 23, { x, y }).slice(8, 15), '#cdd6e8', 5)]))]),
  seal(1082, 452, 92),
  poly('-30,770 300,722 700,730 1100,722 1702,760 1702,971 -30,971', '#111b34'), stipple('-30,770 300,722 1100,722 1702,760 1702,850 -30,850', '#56668c', [0, 712, 0, 850], { k: 0.8 }),
  K.branch(-20, 60, 1.9, { color: C.ink }), K.branch(1700, 330, 1.5, { color: C.ink, flip: true }), ...[[250, 790, 90], [1500, 810, 110], [620, 800, 60]].map(([x, y, h]) => K.scrub(x, y, h, { color: C.ink })),
  K.fire(1270, 800, 150), wash(C.ink, [0, 980, 0, 800], 1, [-30, 780, 1702, 971]),
]);

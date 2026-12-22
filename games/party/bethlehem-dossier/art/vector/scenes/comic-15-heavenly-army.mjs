// Luke 2:13-14  Suddenly there was with the angel a multitude of the heavenly army praising God.
import * as K from '../kit/index.mjs'; import * as L from './light-figures.mjs'; import { hostAngel } from './host-figures.mjs'; import * as S from './shepherd-figures.mjs';
const { C, g, poly, draw, shadow, stipple, ridge, smoothGlow, rng } = K;

// ---- tune here
const HEART = { x: 905, y: 262 };                    // the heart of the glory: every rank faces it and rises toward it
const HERALD = { x: 905, y: 408, h: 236 };           // the angel of comic 14, still there: "suddenly there was WITH THE ANGEL a multitude"
const RANKS = [                                      // far to near. r = distance from the heart, h = height of an angel, n = how many would go round the full circle, turn = where the rank starts, haze = light lying over it
  { r: 150, h: 58, n: 30, turn: 3, depth: 'far', detail: 0, haze: .5 }, { r: 200, h: 78, n: 30, turn: 9, depth: 'far', detail: 0, haze: .35 }, { r: 262, h: 104, n: 28, turn: 2, depth: 'far', detail: 0, haze: .22 },
  { r: 338, h: 142, n: 26, turn: 8, depth: 'mid', haze: .12 }, { r: 440, h: 194, n: 23, turn: 3, depth: 'mid' }, { r: 575, h: 268, n: 20, turn: 11, depth: 'near' }, { r: 760, h: 380, n: 17, turn: 0, depth: 'near' },
];
const WIDE = 1.3, LEAN = 13, FLOOR = 548;            // the host is wider than tall; figures lean toward the heart (degrees, at the sides); none hangs below FLOOR
const OPEN = 40;                                     // half-width in degrees of the gap below the heart, where the light falls on Bethlehem
const TOWN = { x: 905, y: 632, w: 330 };
const PEOPLE = [                                     // on the near hill, small against the sky; sh = shadow length
  { f: S.shielding, x: 318, y: 742, h: 138, sh: 1.5, tones: S.DYE.crimson }, { f: S.wondering, x: 448, y: 762, h: 96, sh: 1.7 }, { f: S.boyWithLamb, x: 386, y: 768, h: 74, sh: 1.6 }, { f: S.prostrate, x: 552, y: 774, h: 36, sh: 2.2, tones: S.DYE.rust },
  { f: S.wondering, x: 1296, y: 778, h: 98, flip: true, sh: 1.6, tones: S.DYE.crimson },
];
const FLOCK = [[0, 212, 734, 34, 0], [2, 150, 726, 30, 0], [0, 660, 784, 34, 0], [2, 722, 778, 28, 0], [0, 1140, 790, 36, 1], [2, 1206, 784, 30, 1], [0, 1392, 770, 36, 1], [0, 1484, 758, 36, 1], [2, 1554, 748, 32, 1]];

const BROW = '-30,694 90,706 200,722 330,734 470,758 600,770 700,790 860,800 1000,790 1150,784 1290,762 1420,754 1560,730 1710,722';
const TERRACES = [   // lit fields on the valley side, broken where the slope turns away
  ['520,646 700,630 905,620 1090,632 1290,652 1180,664 1060,654 905,648 720,656 600,668', C.amber], ['430,684 600,672 720,662 780,666 690,690 560,704 470,706', C.amberDeep], ['1050,668 1190,668 1360,664 1420,686 1230,694 1090,690 990,694', C.amberDeep],
  ['560,712 690,696 720,714 790,744 700,758 580,744', C.amber], ['920,712 1080,700 1240,704 1330,722 1180,744 1040,744', C.amber], ['700,768 860,764 890,800 720,800', C.amberDeep], ['1040,756 1180,752 1290,744 1240,790 1070,800', C.amberDeep],
];
const deg = Math.PI / 180, r = rng(14);
const ranks = RANKS.map(({ r: R, h, n, turn: t0, depth, detail, haze }, i) => { const out = [];
  for (let k = 0; k < n; k++) { const a = k / n * 360 + t0 + (r() - .5) * 5, below = Math.abs(((a - 90) % 360 + 540) % 360 - 180), H = h * (.92 + r() * .16), x = HEART.x + Math.cos(a * deg) * R * WIDE, y = HEART.y + Math.sin(a * deg) * R + H * .28;
    const pose = (k + i) % 3, spread = (r() - .5) * 16, flip = x > HEART.x; if (below < OPEN || y + H * .2 > FLOOR || x < -h * .5 || x > K.W + h * .5 || y < -h * .2) continue;
    out.push({ x, y, h: H, pose, flip, depth, detail, spread, rot: Math.cos(a * deg) * -LEAN }); }
  return g('rank ' + (i + 1), [out.sort((p, q) => p.y - q.y).map(hostAngel), haze ? smoothGlow(HEART.x, HEART.y, R * 1.7, C.amberLit, haze) : '']); });
const herald = g('the angel of the Lord', [L.wings(K.chain(K.move(HERALD.x, HERALD.y), K.scale(HERALD.h / 600))), smoothGlow(HEART.x, HEART.y - 10, 130, C.creamLit, .8), draw(L.greatAngel, HERALD)]);
const away = (x, y) => Math.atan2(y - TOWN.y + 10, x - TOWN.x) / deg, cast = (f, o, len) => shadow(f, o, { angle: away(o.x, o.y), len, color: C.ink });
const shaft = (a, sp, color = C.amberDeep, k = 1.2, L = 1200) => { const p = b => ({ x: HEART.x + Math.cos(b * deg) * 1700, y: HEART.y + Math.sin(b * deg) * 1700 });
  return stipple([HEART, p(a - sp / 2), p(a + sp / 2)], color, [HEART.x, HEART.y, HEART.x + Math.cos(a * deg) * L, HEART.y + Math.sin(a * deg) * L], { k, name: 'shaft' }); };

export default K.picture([
  K.night({ y: 700, low: '#1a2c50' }), K.stars({ y1: 560, n: 80, seed: 5, size: .9 }),
  g('shafts', Array.from({ length: 24 }, (_, i) => shaft(i * 15 + 6.5, i % 2 ? 4 : 8))),
  smoothGlow(HEART.x, HEART.y, 420, C.amber, .7), smoothGlow(HEART.x, HEART.y, 230, C.amberLit, 1),
  g('light falling on Bethlehem', [stipple([{ x: HEART.x - 16, y: HEART.y }, { x: HEART.x + 16, y: HEART.y }, { x: TOWN.x + 250, y: 650 }, { x: TOWN.x - 250, y: 650 }], C.amber, [HEART.x, HEART.y, TOWN.x, 820], { k: 1.6 }), stipple([{ x: HEART.x - 8, y: HEART.y }, { x: HEART.x + 8, y: HEART.y }, { x: TOWN.x + 120, y: 650 }, { x: TOWN.x - 120, y: 650 }], C.creamLit, [HEART.x, HEART.y, TOWN.x, 760], { k: 1.6 })]),
  ...ranks, herald,
  // ---- the hills of Bethlehem
  ridge('-30,560 130,528 260,556 420,532 560,580 700,600 905,612', { base: '#13233f', lit: C.amberDeep, light: 1, depth: 40 }), ridge('905,612 1100,598 1230,556 1340,574 1480,528 1590,552 1710,520', { base: '#13233f', lit: C.amberDeep, light: -1, depth: 40 }),
  g('valley', [poly('-30,640 200,618 460,636 700,622 905,612 1120,626 1380,612 1710,640 1710,980 -30,980', C.navy),
    g('terraces', TERRACES.map(([pts, col]) => g('terrace', [poly(pts, col), stipple(pts, C.navy, [TOWN.x - 420, 700, TOWN.x - 160, 690], { k: 1.3 }), stipple(pts, C.navy, [TOWN.x + 470, 700, TOWN.x + 170, 690], { k: 1.3 })]))),
    poly('862,634 940,632 1016,652 1030,664 900,688 838,706 880,726 1010,752 1060,800 900,800 880,762 750,724 734,704 800,680 950,658', C.creamLit, { name: 'road to Bethlehem' }), stipple('862,634 940,632 1016,652 1030,664 900,688 838,706 880,726 1010,752 1060,800 900,800 880,762 750,724 734,704 800,680 950,658', C.amber, [900, 810, 890, 700], { k: 1.1 })]),
  K.bethlehem({ ...TOWN, rows: 4, seed: 3, t: K.TOWN.lit, hill: null }),
  g('near hill', [poly(BROW + ' 1710,980 -30,980', C.navy),
    poly(BROW + ' 1710,770 1560,772 1430,796 1290,792 1160,822 1010,826 880,848 720,826 600,834 470,800 330,800 190,762 80,764 -30,736', C.amber),
    stipple('-30,736 80,764 190,762 330,800 470,800 600,834 720,826 880,848 1010,826 1160,822 1290,792 1430,796 1560,772 1710,770 1710,870 1300,900 905,930 520,900 -30,860', C.amberDeep, [905, 790, 905, 935], { k: 1.5 })]),
  K.rock(70, 768, 150, 84, { lit: C.amberLit, mid: C.amberDeep, dark: C.ink, light: 1 }), K.rock(1628, 790, 170, 96, { lit: C.creamLit, mid: C.amber, dark: C.ink }), K.rock(1530, 792, 74, 40, { lit: C.creamLit, mid: C.amber, dark: C.ink }),
  g('shadows', [...FLOCK.map(([p, x, y, h, f]) => cast(S.SHEEP[p], { x, y, h, flip: !!f }, 1.6)), ...PEOPLE.map(({ f, sh, ...o }) => cast(f, o, sh))]),
  g('flock', FLOCK.map(([p, x, y, h, f]) => draw(S.SHEEP[p], { x, y, h, flip: !!f }))), g('shepherds', PEOPLE.map(({ f, ...o }) => draw(f, o))),
  K.wedge('-30,810 1710,810 1710,980 -30,980', C.ink, { st: [0, 950, 0, 820], k: 1.3 }),
]);

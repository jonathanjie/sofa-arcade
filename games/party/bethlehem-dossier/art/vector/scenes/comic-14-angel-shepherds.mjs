// Luke 2:9  An angel of the Lord stood before them, and the glory of the Lord shone round them, and they were filled with fear.
import * as K from '../kit/index.mjs'; import * as L from './light-figures.mjs'; import * as S from './shepherd-figures.mjs';
const { C, g, poly, draw, shadow, stipple, ridge, smoothGlow } = K;

// ---- tune here
const ANGEL = { x: 1085, y: 572, h: 492 };                       // feet and height
const LIGHT = { x: 1085, y: 330 };                               // centre of the glory
const FOOT = { x: 1085, y: 572 };                                // where the light meets the ground: every shadow runs away from it
const PEOPLE = [                                                  // back to front; sh = shadow length, times the figure's height
  { f: S.prostrate, x: 812, y: 722, h: 88, sh: 2.4, tones: S.DYE.navy },
  { f: S.wondering, x: 630, y: 748, h: 246, sh: 2 },
  { f: S.boyWithLamb, x: 410, y: 796, h: 220, sh: 1.7 },
  { f: S.thrown, x: 1450, y: 800, h: 268, flip: true, sh: 1.7 },
  { f: S.shielding, x: 200, y: 826, h: 486, sh: 1.2, tones: S.DYE.crimson },
];
const FLOCK = [ // [pose, x, y, height, flip]
  [0, 706, 668, 42, 0], [2, 775, 652, 34, 0], [0, 946, 668, 40, 0], [1, 1285, 700, 50, 0], [2, 1340, 656, 38, 1], [0, 1560, 672, 50, 1], [1, 1630, 706, 58, 0], [0, 985, 752, 68, 0], [2, 1160, 726, 52, 1],
];
const RAYS = [[186, 9], [199, 5], [211, 10], [226, 5], [240, 9], [255, 4], [286, 5], [300, 9], [315, 5], [330, 10], [343, 5], [354, 8], [168, 6], [151, 11], [134, 6], [117, 10], [102, 5], [78, 5], [63, 10], [46, 6], [29, 11], [12, 6]]; // [angle, spread]

const away = (x, y) => Math.atan2(y - FOOT.y, x - FOOT.x) * 180 / Math.PI;
const cast = (f, o, len) => shadow(f, o, { angle: away(o.x, o.y), len, color: C.ink });
const shaft = ([a, sp]) => { const r = Math.PI / 180, p = (b, l) => ({ x: LIGHT.x + Math.cos(b * r) * l, y: LIGHT.y + Math.sin(b * r) * l }), pts = [LIGHT, p(a - sp / 2, 1500), p(a + sp / 2, 1500)], e = p(a, 1150);
  return stipple(pts, C.amberDeep, [LIGHT.x, LIGHT.y, e.x, e.y], { k: 1.3, name: 'shaft of glory' }); };
const lit = (name, pts, color, st) => g(name, [poly(pts, color), st ? stipple(pts, C.navy, st, { k: 1.25 }) : '']);

export default K.picture([
  K.night({ y: 640, low: '#1a2c50' }), K.stars({ y1: 480, n: 70, seed: 9 }),
  g('shafts', RAYS.map(shaft)),
  smoothGlow(LIGHT.x, LIGHT.y, 560, C.amberDeep, .45), smoothGlow(LIGHT.x, LIGHT.y, 300, C.amber, .7), 
  ridge('-30,566 120,540 250,556 420,520 560,548 700,560 860,588 1010,604', { base: '#13233f', lit: C.amberDeep, light: 1, depth: 34 }),
  ridge('1160,604 1290,572 1410,540 1520,556 1710,508', { base: '#13233f', lit: C.amberDeep, light: -1, depth: 34 }),
  K.farTown({ x: 418, y: 552, w: 190 }),
  // ---- the field, lit from the angel outward
  g('field', [
    poly('-30,634 200,606 420,612 640,592 860,600 1085,590 1300,598 1480,584 1710,604 1710,980 -30,980', C.navy),
    lit('field far light', '330,640 640,600 860,604 1085,594 1300,602 1500,596 1640,640 1480,700 1290,690 1085,720 800,700 560,690', C.amberDeep, [330, 640, 720, 640]),
    lit('field near light', '-30,776 180,742 360,736 640,740 1085,740 1540,736 1710,740 1710,880 1500,916 1240,890 1085,926 820,896 560,922 260,890 -30,906', C.amberDeep, [740, 990, 860, 800]),
    lit('field light', '520,664 800,616 1085,600 1330,612 1560,650 1710,664 1710,790 1500,782 1330,828 1085,800 860,838 600,790 200,800 60,770 340,700', C.amber, [200, 830, 760, 700]),
    lit('pool of light', '760,652 930,622 1085,612 1250,624 1420,652 1330,690 1210,684 1085,712 940,688 860,700', C.creamLit),
    poly('860,700 940,688 1085,712 1210,684 1330,690 1250,722 1085,744 930,724', C.amberLit),
  ]),
  g('shadows', [...FLOCK.map(([p, x, y, h, flip]) => cast(S.SHEEP[p], { x, y, h, flip: !!flip }, 1.6)), ...PEOPLE.map(({ f, sh, ...o }) => cast(f, o, sh))]),
  // ---- the angel
  L.wings(K.chain(K.move(ANGEL.x, ANGEL.y), K.scale(ANGEL.h / 600))),
  smoothGlow(LIGHT.x, LIGHT.y - 60, 230, C.creamLit, .75),
  draw(L.greatAngel, ANGEL),
  g('flock', FLOCK.map(([p, x, y, h, flip]) => draw(S.SHEEP[p], { x, y, h, flip: !!flip }))),
  g('shepherds', PEOPLE.map(({ f, ...o }) => draw(f, o))),
  K.wedge('-30,800 1710,800 1710,980 -30,980', C.ink, { st: [0, 960, 0, 810], k: 1.3 }),
]);

// Parts used only by the two ending pictures (the cross, the empty tomb). Built on the shared kit.
import * as K from '../kit/index.mjs';
const { C, g, poly, stipple, parse } = K;

// A flat plane of colour, optionally sprayed with a second ink. st = [x1,y1,x2,y2]: spray is full at the first point, gone at the second.
export const plane = (name, pts, fill, spray, st, k = .9) => g(name, [poly(pts, fill), spray ? stipple(pts, spray, st, { k }) : '']);

// Like the kit's spray, but mostly solid ink with a light spray on top, so big areas stay calm.
// a -> b colours along st; soft = share of smooth fade, k = strength of the dots.
export const fade = (name, pts, a, b, st, k = .45, mid = null) => { const q = K.linear(...st, mid ? [[0, a], [.5, mid], [1, b]] : [[0, a], [1, b]]); return g(name, [`<defs>${q.def}</defs>`, poly(pts, q.url), stipple(pts, a, [st[0], st[1], (st[0] + st[2]) / 2, (st[1] + st[3]) / 2], { k: k * .5 }), stipple(pts, b, [st[2], st[3], st[0], st[1]], { k })]); };
// A hard-edged shaft of light from (x,y): solid near the source, thinning with distance. angle/spread in degrees.
export function shaft(x, y, { angle, spread = 8, len = 1300, color = C.amber, farColor = '#d9821a', near = .95, far = .25, dots = .5, name = 'shaft' }) {
  const r = a => a * Math.PI / 180, pt = a => ({ x: x + Math.cos(r(a)) * len, y: y + Math.sin(r(a)) * len }), e = pt(angle), pts = [{ x, y }, pt(angle - spread / 2), pt(angle + spread / 2)];
  const q = K.linear(x, y, e.x, e.y, [[0, color, near], [1, farColor, far]]); return g(name, [`<defs>${q.def}</defs>`, poly(pts, q.url), stipple(pts, color, [x, y, e.x, e.y], { k: dots })]);
}

// ---------- the crosses
// (x,y) = where the post enters the ground, h = height. lean in degrees. light: 1 = lit edge on the right, -1 = left.
export function cross({ x, y, h = 360, lean = 0, light = 1, wood = C.ink, edge = C.amberLit, name = 'cross' }) {
  const w = h * .06, arm = h * .27, top = h * .235, t = Math.tan(lean * Math.PI / 180), s = light;
  const P = a => a.map(([u, v]) => ({ x: x + u + v * t, y: y - v }));
  const by = h - top;
  return g(name, [
    poly(P([[-w * .62, -6], [-w * .48, h * .5], [-w * .5, h], [w * .5, h - w * .22], [w * .5, h * .5], [w * .66, -6]]), wood),
    poly(P([[-arm, by - w * .5], [-arm + w * .12, by + w * .46], [arm, by + w * .5], [arm - w * .1, by - w * .44]]), wood),
    poly(P([[s * w * .5, h - (s > 0 ? w * .22 : 0)], [s * w * .5, by + w * .5], [s * w * .22, by + w * .5], [s * w * .22, h - w * .1]]), edge),
    poly(P([[s * w * .5, by - w * .46], [s * w * .5, h * .5], [s * w * .64, 0], [s * w * .3, 0], [s * w * .2, h * .5], [s * w * .22, by - w * .46]]), edge),
    poly(P([[-arm + w * .1, by + w * .48], [-w * .5, by + w * .49], [-w * .5, by + w * .26], [-arm + w * .1, by + w * .24]]), edge),
    poly(P([[w * .5, by + w * .5], [arm, by + w * .5], [arm - w * .04, by + w * .26], [w * .5, by + w * .27]]), edge),
  ]);
}
// its shadow on the ground, drawn as a shape so it can bend over an edge: list of [x,y] for the post, arms given separately
export const groundShadow = (post, arms, color = C.navy) => g('shadow of a cross', [poly(post, color), poly(arms, color)]);

// ---------- people at the cross, 100 units tall, lit from behind on the right
const small = { base: C.ink, robe: C.navyMid, robeLit: C.amberLit, robeShade: C.navy, veil: C.stoneDark, veilLit: C.creamLit, line: C.ink };
export const mournerStanding = { name: 'mourner standing, head bowed', anchor: [24, 100], height: 100, tones: small, layers: [
  ['body', 'robe', '23,3 15,5~ 12,13~ 12,22 5,30~ 3,52 0,98 14,101 38,101 46,97 42,62 41,34~ 34,24 34,17 36,10~ 31,4~'],
  ['back shade', 'robeShade', '12,22 5,30~ 3,52 0,98 14,101 16,60 18,34 24,24'],
  ['veil', 'veil', '23,3 15,5~ 12,13~ 11,24 6,40 14,38 24,26 32,22 34,17 36,10~ 31,4~'],
  ['rim', 'veilLit', '27,2 32,4~ 37,10~ 35,17 33,21 31,16 32,10~ 29,6~'],
  ['rim', 'robeLit', '34,24 41,33~ 42,62 46,97 41,99 38,62 36,38 31,28'],
  ['fold', 'line', '28,34 26,60 28,100 22,100 21,62'],
] };
export const mournerCouple = { name: 'Mary held up by John, from behind', anchor: [66, 200], height: 204, tones: { ...small, robe: C.navyMid, mary: C.crimson, maryShade: C.crimsonDeep }, layers: [
  ['John', 'robe', '44,36 26,46~ 14,80 8,130 2,198 34,204 66,202 72,120 74,60 60,38'],
  ['John shade', 'robeShade', '26,46~ 14,80 8,130 2,198 26,203 32,120 40,60 40,40'], ['John fold', 'line', '52,96 48,150 54,204 40,204 40,150'],
  ['John head', 'line', '50,2 36,6~ 31,20~ 35,34 42,44 60,44 67,30 69,18~ 62,5~'], ['John rim', 'veilLit', '56,2 63,5~ 70,18~ 68,30 63,38 60,30 63,18~ 58,7~'],
  ['Mary', 'mary', '86,28 74,34~ 67,48 62,72 56,110 54,160 46,200 84,206 122,202 132,196 124,150 119,100~ 110,72 104,58 106,44~ 98,30~'],
  ['Mary shade', 'maryShade', '86,28 74,34~ 67,48 62,72 56,110 54,160 46,200 68,204 74,150 80,100 90,60 90,40~'], ['Mary fold', 'line', '96,112 92,160 100,205 86,206 82,160'],
  ['Mary rim', 'veilLit', '92,28 99,30~ 107,44~ 105,58 111,72 107,78 98,62 100,44~'], ['Mary rim', 'robeLit', '111,72 120,100~ 125,150 133,196 122,202 114,150 110,108 102,84'],
  ['arm', 'robe', '34,62 58,54 86,82 112,92 112,106 94,110 66,102 40,88'], ['arm rim', 'robeLit', '58,54 86,82 112,92 112,97 84,90 54,62'], ['hand', 'line', '110,92 122,95 124,103 112,106'],
] };
export const mournerKneeling = { name: 'woman kneeling, face in her hands', anchor: [40, 140], height: 144, tones: { ...small, robe: C.slate, robeShade: C.navyMid, veil: C.stone }, layers: [
  ['body', 'robe', '60,38 40,46 24,78 0,116 -36,140 112,140 108,120 88,102 80,84 74,56'],
  ['back shade', 'robeShade', '40,46 24,78 0,116 -36,140 26,140 40,100 48,60'], ['fold', 'line', '62,84 56,112 72,140 48,140 44,112'],
  ['lap rim', 'robeLit', '80,84 88,102 108,120 112,140 98,140 96,124 78,108 72,90'],
  ['veil', 'veil', '70,-2 52,2~ 40,20 34,46 14,86 34,82 54,60 72,44 88,36 90,20~ 84,4~'], ['veil shade', 'robeShade', '52,2~ 40,20 34,46 14,86 26,83 44,52 52,22'],
  ['veil rim', 'veilLit', '74,-2 85,4~ 91,20~ 89,36 82,38 84,20~ 78,6~'],
  ['forearm', 'robe', '56,60 72,52 82,72 92,66 88,38 98,34 106,46 106,70 90,88 70,84'], ['forearm rim', 'robeLit', '96,35 98,34 106,46 106,70 90,88 82,86 98,66 100,48'],
] };
export const centurion = { name: 'centurion with spear', anchor: [24, 100], height: 112, tones: { ...small, robe: C.crimsonDeep, robeLit: C.amberLit }, layers: [
  ['spear', 'line', '47,-44 45,100', { line: 1.7, cap: 'butt' }], ['spear head', 'line', '47,-60 50,-48 47,-40 44,-48'],
  ['legs', 'line', '14,60 14,84 9,96 9,100 20,100 23,86 24,66 28,86 29,100 40,100 39,97 34,94 33,82 34,60'],
  ['arm', 'line', '32,20 42,34 48,44 47,50 41,49 30,36'],
  ['cloak', 'robe', '22,14 12,18~ 7,30 1,58 -8,88 6,92 20,86 30,88 35,60 38,30 34,18'],
  ['cloak shade', 'robeShade', '12,18~ 7,30 1,58 -8,88 2,91 12,54 18,28'], ['cloak fold', 'line', '26,30 22,60 22,86 16,88 17,58'],
  ['helmet', 'line', '26,-5 18,-3~ 16,8 15,15 22,14 31,17 35,8 34,1~ 31,-4~'], ['crest', 'robe', '7,8 8,-5~ 18,-13~ 31,-12 38,-5 32,-4 22,-3~ 17,2~ 14,10'],
  ['rim', 'robeLit', '32,-3 35,1~ 36,8 32,17 31,14 34,8 33,2~'], ['rim', 'robeLit', '34,18 39,30 36,60 31,88 29,86 32,60 34,32'],
] };

// ---------- the women who came to the tomb. They share the kit's walking and kneeling poses, so they match the other pictures.
const spiceJar = { name: 'jar of spices', anchor: [22, 40], height: 62, tones: { jar: C.sand, jarShade: C.rust, jarLit: C.creamLit }, layers: [
  ['jar', 'jar', '12,0 32,0 29,8 42,20~ 44,38~ 34,58 10,58 0,38~ 3,20~ 15,8'], ['jar shade', 'jarShade', '12,0 18,0 17,9 8,22~ 8,40~ 18,58 10,58 0,38~ 3,20~ 15,8'],
  ['jar light', 'jarLit', '27,0 32,0 29,8 42,20~ 44,38~ 34,58 28,58 36,38~ 34,22~ 25,8'],
] };
export const womanWalking = { ...K.maryWalking, name: 'woman walking with spices', tones: K.WOMAN.slate,
  layers: K.maryWalking.layers.map(l => l[0] === 'child' ? ['jar', 'PART', spiceJar, { x: 984, y: 392, s: 1, rot: 7 }] : l).concat([['hand on the jar', 'skin', '978,386 990,374 1002,368 1010,370 1004,376 1012,376 1006,382 1010,385 1000,390 984,396']]) };
export const womanKneeling = { ...K.maryKneeling, name: 'woman fallen to her knees', tones: K.WOMAN.amber };

// ---------- shadows: a tapering strip from the feet at (x,y), going (dx,dy), w0 wide at the feet and w1 at the far end
export const strip = (x, y, dx, dy, w0, w1 = w0, color = C.navy) => { const L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  return poly([{ x: x + nx * w0 / 2, y: y + ny * w0 / 2 * .4 }, { x: x + dx + nx * w1 / 2, y: y + dy + ny * w1 / 2 * .4 }, { x: x + dx - nx * w1 / 2, y: y + dy - ny * w1 / 2 * .4 }, { x: x - nx * w0 / 2, y: y - ny * w0 / 2 * .4 }], color, { name: 'shadow' }); };
// keep some layers inside an outline
export const inside = (name, outline, body) => { const id = 'end-clip-' + name.replace(/\W+/g, '-'); return `<clipPath id="${id}"><path d="${K.d(outline)}"/></clipPath>` + g(name, body, `clip-path="url(#${id})"`); };

// ---------- the tomb
// The great round stone, hand-cut. (x,y) = where it touches the ground, r = radius, lit from the left by the open door.
export function roundStone({ x, y, r = 170, thick = .17 }) {
  const cx = x, cy = y - r, P = s => parse(s).map(p => ({ x: cx + p.x * r / 100, y: cy + p.y * r / 100, sm: p.sm }));
  const face = '-100,-6 -95,-36 -78,-66 -50,-88 -16,-100 20,-98 54,-84 80,-60 96,-28 100,8 92,42 72,71 42,91 6,100 -32,94 -64,76 -88,47';
  const edge = parse(face).map(p => ({ x: cx + (p.x + thick * 100) * r / 100, y: cy + (p.y - 3) * r / 100 }));
  return g('round stone', [
    poly(edge, C.ink), poly(P(face), C.stoneDark),
    poly(P('-100,-6 -95,-36 -78,-66 -50,-88 -16,-100 -6,-74 -40,-58 -62,-34 -70,-2 -62,34 -42,62 -32,94 -64,76 -88,47'), C.cream),
    stipple(P('-100,-6 -95,-36 -78,-66 -50,-88 -16,-100 -6,-74 -40,-58 -62,-34 -70,-2 -62,34 -42,62 -32,94 -64,76 -88,47'), C.amber, [cx - r * .5, cy, cx - r * .98, cy], { k: 1 }),
    poly(P('-16,-100 20,-98 54,-84 30,-62 -6,-74'), C.sand), poly(P('-40,-58 -6,-74 30,-62 8,-20 -34,8 -70,-2 -62,-34'), C.stone),
    stipple(P('-40,-58 -6,-74 30,-62 8,-20 -34,8 -70,-2 -62,-34'), C.navy, [cx + r * .3, cy, cx - r * .5, cy - r * .3], { k: .9 }),
    stipple(P(face), C.navy, [cx + r * .95, cy + r * .5, cx - r * .45, cy - r * .1], { k: 1.1 }),
    poly(P('8,-20 30,-62 54,-84 80,-60 96,-28 60,-14'), C.navy, { op: .45 }), poly(P('-34,8 8,-20 60,-14 34,40 -10,56 -42,62 -62,34 -70,-2'), C.stoneDark), stipple(P('-34,8 8,-20 60,-14 34,40 -10,56 -42,62 -62,34 -70,-2'), C.navy, [cx + r * .55, cy + r * .2, cx - r * .7, cy + r * .2], { k: 1 }),
  ]);
}
// Grave linen folded on the shelf, and the head cloth rolled up by itself. Lit from behind. (x,y) = left end on the shelf, s = scale.
const scaled = (x, y, s) => q => parse(q).map(p => ({ x: x + p.x * s, y: y + p.y * s, sm: p.sm }));
export const linen = ({ x, y, s = 1 }) => { const P = scaled(x, y, s); return g('folded linen', [
  poly(P('112,-8 150,-14~ 184,-10~ 206,4~ 214,34~ 208,66 194,61 180,65 184,32~ 174,12~ 112,3'), C.cream), poly(P('184,-10~ 206,4~ 214,34~ 208,66 200,63 203,34~ 194,8~'), C.white), poly(P('112,3 174,12~ 184,32~ 180,65 187,63 192,32~ 180,6~ 112,-3'), C.stone),
  poly(P('-2,-13 -9,-6~ -3,2~ 80,3~ 146,2~ 157,-5~ 150,-13~ 74,-7~'), C.stone), poly(P('0,-27 -8,-20~ -2,-12~ 74,-7~ 142,-12~ 154,-20~ 146,-28~ 70,-22~'), C.sand), poly(P('4,-42 -5,-34~ 2,-26~ 70,-21~ 140,-26~ 152,-36~ 148,-44~ 60,-36~'), C.cream),
  poly(P('24,-64 66,-62~ 112,-67 150,-44~ 100,-38~ 48,-37~ 3,-42'), C.white), poly(P('24,-64 40,-63 58,-50~ 50,-37 3,-42'), C.cream), poly(P('66,-62~ 100,-50 146,-44 100,-39~ 78,-48~'), C.cream),
  poly(P('-2,-27 70,-21~ 132,-26 70,-17~'), C.rust), poly(P('-2,-12 74,-6~ 136,-12 74,-2~'), C.stoneDark),
]); };
export const headCloth = ({ x, y, s = 1 }) => { const P = scaled(x, y, s); return g('head cloth, rolled up by itself', [
  poly(P('10,1 2,-14~ 8,-34~ 26,-42 62,-38 76,-22~ 72,-4~ 60,2'), C.sand), poly(P('8,-34~ 26,-42 62,-38 76,-22~ 50,-26 22,-28'), C.white), poly(P('22,-28 50,-26 76,-22 48,-20'), C.stone),
  poly(P('12,1 1,-8~ 2,-26~ 14,-36~ 27,-26~ 27,-8~ 20,1~'), C.cream), poly(P('14,-6 7,-14~ 10,-26~ 19,-24~ 21,-13~ 15,-12 17,-19~ 13,-21~ 11,-14~'), C.rust),
]); };

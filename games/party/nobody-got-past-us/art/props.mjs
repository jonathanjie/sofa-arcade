/** Things that several of this story's pages show: silver, pouches, seals, cords, hands and feet. Built on the Dossier's picture kit. */
import * as K from '../../bethlehem-dossier/art/vector/kit/index.mjs';
import * as P from '../../bethlehem-dossier/art/vector/scenes/ending-figures.mjs';
export { K, P };
const { C, g, poly, line, stipple, chain, move, scale, turn, rng, W, H } = K;

export const SILVER = { lit: '#f6f4ea', face: '#b9c2d0', mid: '#7f8ca4', dark: '#35415c', ink: '#111c33' };
export const place = (x, y, s = 1, rot = 0, flip = false) => chain(move(x, y), turn(rot), scale(flip ? -s : s, s));
/** A smooth ring of points. `wobble` makes it uneven. */
export const round = (rx, ry = rx, { x = 0, y = 0, n = 16, wobble = 0, seed = 1 } = {}) => {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = 1 + (r() - 0.5) * wobble; return { x: x + Math.cos(a) * rx * k, y: y + Math.sin(a) * ry * k, sm: true }; });
};
const box = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
export const rect = (x0, y0, x1, y1, fill, o) => poly(box(x0, y0, x1, y1), fill, o);
export const wash = (color, st, k = 0.9, at = [-30, -30, W + 30, H + 30]) => stipple(box(...at), color, st, { k });

/** One struck coin lying down. `flat` is how round it looks: 1 is seen from right above. Lit from the left. */
export function coin(x, y, r = 46, { flat = 0.5, rot = 0, bird = true, light = 1 } = {}) {
  const m = place(x, y, r / 50, rot), f = flat, edge = 9;
  const o = [
    poly(round(54, 54 * f, { x: 13, y: edge + 9 }), SILVER.ink, { m, op: 0.75 }),
    poly(round(50, 50 * f, { y: edge }), SILVER.dark, { m }),
    poly([...round(50, 50 * f, { y: edge }).slice(5, 12), { x: -49, y: 0 }, { x: -20, y: 40 * f }], SILVER.mid, { m }),
    poly(round(50, 50 * f, { wobble: 0.05, seed: Math.round(x + y) }), light > 0.5 ? SILVER.face : SILVER.mid, { m }),
    stipple(round(50, 50 * f), SILVER.dark, [44, 30 * f, -16, -10 * f], { m, k: 1.05 }),
    // the bright side of the rim, narrowing to points
    poly([...round(50, 50 * f, { n: 24 }).slice(11, 20), ...round(43, 41 * f, { x: 2, y: 1, n: 24 }).slice(12, 19).reverse()], SILVER.lit, { m }),
    line([...round(36, 36 * f), { x: 36, y: 0, sm: true }], SILVER.dark, 2.2, { m, op: 0.8 }),
  ];
  // an eagle, as on the coins of Tyre
  if (bird) o.push(poly(K.parse('-4,-24 4,-22 8,-12 24,-20 18,-2 8,6 10,20 0,14 -10,20 -8,6 -20,-2 -24,-18 -8,-12').map(p => ({ x: p.x, y: p.y * f })), SILVER.dark, { m, op: 0.85 }), poly(K.parse('-4,-24 -8,-12 -24,-18 -20,-2 -8,6 -4,-4').map(p => ({ x: p.x, y: p.y * f })), SILVER.lit, { m, op: 0.9 }));
  return g('piece of silver', o);
}
/** Coins from the back to the front, so each one can be counted. `spots` are [x, y, size?, turn?]. */
export const coins = (spots, r, o = {}) => g('silver', [...spots].sort((a, b) => a[1] - b[1]).map(([x, y, k = 1, rot = 0], i) => coin(x, y, r * k, { rot: rot || (i * 47 % 34) - 17, bird: i % 3 !== 1, light: i % 5 === 3 ? 0 : 1, ...o })));

const LEATHER = { lit: '#c98a4c', mid: '#8a5230', dark: '#4a2a1f', ink: C.ink };
/** A drawstring purse. `full` stands round. Empty ones have fallen flat with the mouth open. (x, y) is the foot. */
export function pouch(x, y, h = 200, { full = true, flip = false, rot = 0, cool = false } = {}) {
  const m = place(x, y, h / 200, rot, flip), t = cool ? { ...LEATHER, lit: '#a9855f', mid: '#6b4a3a', dark: '#33253a' } : LEATHER;
  const B = (pts, c, o) => poly(pts, c, { m, ...o }), S = (pts, c, st, k = 0.9) => stipple(pts, c, st, { m, k }), T = (pts, c, w) => line(pts, c, w, { m, cap: 'round' });
  if (!full) return g('empty pouch', [ // slumped, its mouth wide open towards you, and nothing inside
    B('-150,2~ -60,-10~ 90,-10~ 210,4~ 110,22~ -60,24~', t.ink, { op: 0.75 }),
    B('-104,-92~ -132,-52~ -146,-14~ -118,10~ -40,18~ 50,18~ 122,8~ 144,-18~ 128,-56~ 102,-94', t.mid),
    S('-104,-92~ -132,-52~ -146,-14~ -118,10~ -40,18~ 50,18~ 122,8~ 144,-18~ 128,-56~ 102,-94', t.dark, [130, 30, -60, -50], 1.05),
    B('-104,-92~ -132,-52~ -146,-14~ -122,6 -104,-22~ -94,-58~ -84,-78', t.lit), B('-60,-62 -78,-20~ -70,12 -46,14 -50,-20~ -36,-58', t.lit), B('26,-58 34,-18~ 22,16 58,16 66,-22~ 58,-60', t.dark), B('-8,-58 -14,-20~ -4,16 8,16 6,-20~ 10,-58', t.dark),
    B('-112,-104 -86,-124 -66,-114 -40,-136 -12,-126 18,-140 44,-124 76,-130 90,-114 114,-102 108,-78~ 60,-58~ -4,-52~ -66,-58~ -106,-80~', t.lit),
    B('-94,-100~ -50,-118~ 8,-122~ 64,-114~ 96,-98~ 88,-80~ 50,-68~ -4,-63~ -58,-68~ -90,-84~', t.dark), B('-80,-94~ -30,-104~ 30,-104~ 84,-92~ 60,-76~ -4,-69~ -62,-76~', t.ink),
    T('-108,-84~ -66,-60~ -4,-52~ 62,-58~ 110,-82', '#e8c48a', 6), T('-106,-84~ -150,-66~ -164,-30~ -196,-14', '#e8c48a', 5), T('108,-82~ 156,-60~ 162,-22~ 200,-4', '#e8c48a', 5),
  ]);
  return g('pouch of silver', [
    B('-60,4 40,-10 190,-2 120,22 -30,22', t.ink, { op: 0.8 }),
    B('-26,-150 -92,-96~ -108,-44~ -88,2~ -20,14~ 54,12~ 98,-6~ 106,-52~ 84,-104~ 26,-152', t.mid),
    S('-26,-150 -92,-96~ -108,-44~ -88,2~ -20,14~ 54,12~ 98,-6~ 106,-52~ 84,-104~ 26,-152', t.dark, [110, 0, -50, -90], 1.1),
    B('-26,-150 -92,-96~ -108,-44~ -90,0~ -76,-44~ -62,-92~', t.lit), B('-6,-146 -34,-92~ -36,-40 -14,-90', t.lit), B('18,-148 44,-100~ 58,-44 32,-90', t.dark),
    // coins pressing against the leather
    ...[[-34, -34], [8, -20], [-4, -62], [44, -52]].map(([a, b]) => T([{ x: a - 20, y: b + 6, sm: true }, { x: a, y: b - 14, sm: true }, { x: a + 20, y: b + 4, sm: true }], t.dark, 3)),
    B('-34,-146 -56,-190 -30,-182 -14,-200 2,-184 24,-200 30,-180 54,-188 32,-146', t.mid), B('-34,-146 -56,-190 -30,-182 -20,-146', t.lit), B('6,-146 24,-200 30,-180 54,-188 32,-146', t.dark),
    T('-36,-146 0,-138 36,-148', '#e8c48a', 9), T('34,-146~ 74,-132~ 96,-150~ 118,-136', '#e8c48a', 5), T('30,-142~ 60,-112~ 74,-84', '#e8c48a', 5),
  ]);
}

const WAX = { lit: '#e2584a', mid: C.crimsonLit, base: C.crimson, dark: C.crimsonDeep, ink: '#2c0c18' };
function waxBody(m, seed, sign = 'hooks') {
  const B = (pts, c, o) => poly(pts, c, { m, ...o }), hook = (sx, sy, n) => [line(K.parse('14,40 14,16 38,16 38,28').map(p => ({ x: p.x * sx, y: p.y * sy })), WAX.dark, 6.5, { m }), line(K.parse('16,42 16,18 38,18').map(p => ({ x: p.x * sx + 1.6, y: p.y * sy + 1.6 })), WAX.lit, 2, { m }), ...Array.from({ length: n }, (_, i) => poly(round(3.6, 3.6, { x: sx * (27 + i * 9), y: sy * 40, n: 8 }), WAX.dark, { m }))];
  return [
    B(round(100, 96, { n: 18, wobble: 0.13, seed }), WAX.base), stipple(round(100, 96, { n: 18 }), WAX.dark, [80, 80, -30, -40], { m, k: 1.1 }),
    B([...round(97, 92, { n: 24 }).slice(11, 21), ...round(82, 78, { n: 24 }).slice(12, 20).reverse()], WAX.lit),
    B(round(74, 70), WAX.dark), B(round(70, 66, { x: 2, y: 3 }), WAX.mid), stipple(round(70, 66, { x: 2, y: 3 }), WAX.dark, [-60, -60, 30, 30], { m, k: 0.9 }),
    ...(sign === 'ledger' ? ledgerMarks(m) : sign === 'palm' ? palm(m) : [...hook(1, 1, 2), ...hook(-1, 1, 0), ...hook(1, -1, 1), ...hook(-1, -1, 3)]),
  ];
}
/** The log's seal repeats all three rows on both sides of the tear, like the slips on the phones. */
const ledgerMarks = m => [-1, 1].flatMap(side => [[31, -33], [31, 0], [57, 0], [31, 33]].flatMap(([u, y]) => [
  poly(round(11, 11, { x: side * u, y: y + 3 }), '#f39a65', { m }),
  poly(round(11, 11, { x: side * u, y }), WAX.ink, { m }),
  poly(round(8, 6, { x: side * u - 1, y: y + 3 }), '#6a1823', { m }),
]));
/** A palm tree: the leaders' own seal, so it cannot be taken for the crew's. */
const palm = m => ['0,48~ 5,10~ 0,-18', '0,-18~ -20,-40~ -44,-26', '0,-18~ 20,-40~ 44,-26', '0,-18~ -28,-20~ -42,4', '0,-18~ 28,-20~ 42,4', '0,-18~ -8,-38~ -18,-52', '0,-18~ 8,-38~ 18,-52', '-24,49 24,49'].flatMap(q => [line(q, WAX.dark, 7, { m, cap: 'round' }), line(q, WAX.lit, 2, { m: chain(m, move(1.8, 1.8)), cap: 'round' })]);
/** The crew's wax seal. `broken` splits it down a jagged line, and `gap` pulls the halves apart. */
export function seal(x, y, r = 120, { broken = false, gap = 26, rot = 0, seed = 4, sign }  = {}) {
  const drop = poly(round(106, 98, { x: 12, y: 16 }), C.ink, { m: place(x, y, r / 100, rot), op: 0.6 });
  if (!broken) return g('seal', [drop, ...waxBody(place(x, y, r / 100, rot), seed, sign)]);
  const crack = '8,-130 -10,-74 16,-40 -14,-6 12,26 -8,62 6,130', side = f => {
    const m = chain(move(x + f * gap / 2, y + (f > 0 ? gap * 0.3 : 0)), place(0, 0, r / 100, rot + f * gap * 0.16)), id = `gp-seal-${Math.round(x)}-${f + 1}`;
    const cut = [...K.parse(crack), { x: f * 160, y: 130 }, { x: f * 160, y: -130 }];
    return [poly(round(104, 98, { x: 12, y: 16 }).filter(p => p.x * f > -14), C.ink, { m, op: 0.55 }), `<clipPath id="${id}"><path d="${K.d(cut, m)}"/></clipPath><g clip-path="url(#${id})">${waxBody(m, seed, sign).join('')}</g>`,
      line('9,-92 -10,-74 16,-40 -14,-6 12,26 -8,62 -1,90', f > 0 ? WAX.lit : WAX.ink, 4, { m: chain(m, move(f * 2, 0)) })];
  };
  return g('broken seal', [...side(-1), ...side(1)]);
}

const HEMP = { lit: '#f0cf94', mid: '#b98a50', dark: '#5f3f2a' };
/** A laid rope along smooth points: a dark edge, the hemp, and its twist. */
export function cord(pts, w = 16, { t = HEMP, shadow = 8 } = {}) {
  const p = K.parse(pts), o = [], twist = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.floor(L / (w * 0.75))), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    if (L > w) for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, cx = a.x + (b.x - a.x) * u, cy = a.y + (b.y - a.y) * u; twist.push([cx, cy, ux, uy]); }
  }
  if (shadow) o.push(line(p.map(q => ({ ...q, x: q.x + shadow, y: q.y + shadow })), C.ink, w * 1.1, { op: 0.5, cap: 'round' }));
  o.push(line(p, t.dark, w * 1.18, { cap: 'round' }), line(p, t.mid, w * 0.9, { cap: 'round' }), line(p.map(q => ({ ...q, y: q.y - w * 0.2 })), t.lit, w * 0.3, { cap: 'round' }));
  for (const [cx, cy, ux, uy] of twist) o.push(line([{ x: cx - ux * w * 0.3 - uy * w * 0.42, y: cy - uy * w * 0.3 + ux * w * 0.42 }, { x: cx + ux * w * 0.3 + uy * w * 0.42, y: cy + uy * w * 0.3 - ux * w * 0.42 }], t.dark, w * 0.13));
  return g('rope', o);
}
export const frayed = (x, y, angle, w = 16, { t = HEMP, n = 9, seed = 3 } = {}) => { const r = rng(seed); return g('snapped end', Array.from({ length: n }, (_, i) => { const a = (angle + (i - (n - 1) / 2) * 9 + (r() - 0.5) * 8) * Math.PI / 180, L = w * (1.8 + r() * 2.2), b = a + (r() - 0.5) * 0.8;
  return line([{ x, y, sm: true }, { x: x + Math.cos(a) * L * 0.55, y: y + Math.sin(a) * L * 0.55, sm: true }, { x: x + Math.cos(b) * L, y: y + Math.sin(b) * L, sm: true }], i % 3 ? t.mid : t.lit, w * 0.17, { cap: 'round' }); })); };
export const knot = (x, y, w = 18, rot = 0, t = HEMP) => { const m = place(x, y, w / 16, rot); return g('knot', [poly(round(27, 21, { x: 5, y: 7 }), C.ink, { m, op: 0.5 }), poly(round(26, 20), t.dark, { m }), poly('-22,-4~ -8,-18~ 10,-17~ 2,-2~ -8,14~ -18,10~', t.mid, { m }), poly('12,-16~ 23,-4~ 20,10~ 4,17~ -4,14~ 8,0~', t.mid, { m }), line('-19,-3~ -8,-14~ 6,-14', t.lit, 5, { m, cap: 'round' }), line('0,12~ 10,2~ 15,-9', t.lit, 4, { m, cap: 'round' })]); };

/* His hands and feet. No face, no figure, no blood: a healed mark, plain to see. */
export const FLESH = { base: '#a8673c', shade: '#74402a', deep: '#4a2822', lit: '#eeb271', glow: '#ffdca0', nail: '#d99b63', mark: '#64291f' };
/** Palm out, fingers down. The thumb opens on the left. The wrist is at (x, y).
 * One contour runs from wrist to wrist through the webs between the fingers.
 * The little finger curls back a little more than the other three.
 */
export function hand(x, y, s = 1, { rot = 0, flip = false, mark = true, t = FLESH, arm = 130 } = {}) {
  const m = place(x, y, s, rot, flip);
  const plane = (p, c, op) => poly(p, c, { m, op });
  const crease = (p, width = 1.6, op = .52) => line(p, t.deep, width, { m, cap: 'round', op });
  const outline = `-32,${-arm} -29,-30~ -30,3~ -40,24~ -47,41~
    -60,62~ -78,76~ -86,86~ -86,94~ -80,99~ -70,98~ -56,88~ -47,81~ -42,83~
    -43,103~ -48,128~ -53,152~ -53,170~ -48,176~ -41,175~ -36,167~ -30,144~ -24,121~ -20,113~
    -19,133~ -21,166~ -20,184~ -17,191~ -10,193~ -4,189~ -1,179~ 1,154~ 3,131~ 5,115~
    7,125~ 9,151~ 12,173~ 15,182~ 21,185~ 28,182~ 30,174~ 29,154~ 28,129~ 27,110~
    31,117~ 39,139~ 46,153~ 52,157~ 58,154~ 59,146~ 53,128~ 47,107~ 47,90~ 49,70~
    47,48~ 40,28~ 32,5~ 29,-25~ 34,${-arm}`;
  const cut = K.parse(outline).map(({ x, y, sm }) => {
    const [px, py] = K.at(m, x, y);
    return { x: px, y: py, sm };
  });
  return P.inside(`open hand ${x} ${y}`, cut, [
    plane(outline, t.base),
    stipple(outline, t.shade, [73, 26, -6, 40], { m, k: .87 }),
    stipple(outline, t.shade, [0, -arm, 0, 18], { m, k: .98 }),
    // Light along the wrist and the thumb pad.
    plane(`-32,${-arm} -29,-30~ -30,3~ -40,24~ -47,41~ -60,62~ -78,76~ -86,86~ -86,94~ -80,96
      -74,86 -51,64 -39,56 -26,30 -17,2 -20,-29 -19,${-arm}`, t.lit),
    plane('-46,79 -34,63~ -30,43~ -15,22 -11,38~ -16,61~ -31,79~ -43,93', t.shade, .56),
    plane('-86,94 -78,95~ -66,88~ -61,82 -54,86 -68,99~ -80,102~', t.shade, .52),
    // Narrow shadows at the webs become planes of the individual fingers.
    plane('-20,113 -29,137 -37,164 -41,175 -36,167 -30,144 -24,121 -20,113 -19,133 -18,108 -26,100', t.shade),
    plane('5,115 -6,174 -10,192 -4,189 -1,179 1,154 3,131 5,115 7,125 6,105 0,100', t.shade),
    plane('26,99 21,114 23,163 21,185 28,182 30,174 29,154 28,129 27,110 32,119', t.shade),
    plane('38,93 44,106 47,107 53,128 59,146 58,154 52,157 51,147', t.shade),
    plane('-43,103 -48,128 -53,152 -53,170 -49,173 -47,153 -41,124 -34,102', t.lit, .83),
    plane('-19,120 -19,133 -21,166 -20,184 -17,190 -14,186 -14,159 -12,125', t.lit, .78),
    plane('7,117 9,151 12,173 15,182 18,182 15,154 13,117', t.lit, .76),
    plane('30,113 39,139 46,153 50,156 46,141 36,115', t.lit, .68),
    stipple(outline, t.glow, [-34, 188, -26, 118], { m, k: .38 }),
    // Broken, shallow creases. Leave the pads smooth at small sizes.
    plane('-40,78 -25,81~ -4,78~ 22,66~ 39,68~ 23,75~ 0,82~ -17,92~ -36,91', t.lit, .23),
    crease('-63,68 -59,71~ -57,76', 1.6),
    crease('-47,132 -41,133~ -36,136'), crease('-49,153 -43,154', 1, .42),
    crease('-15,142 -10,141~ -4,143'), crease('-16,166 -10,165~ -7,166', 1.2, .42),
    crease('12,138 17,136~ 23,136'), crease('16,161 22,159', 1.15, .42),
    crease('40,130 44,127~ 48,126', 1.4),
    crease('-20,23 -13,38~ -14,54~ -22,68~ -35,77', 1.9),
    crease('-33,71 -12,67~ 16,54~ 28,45', 1.7, .42),
    crease('42,76 25,74~ 7,78~ -9,87', 1.5, .45),
    crease('-22,1 -2,5~ 18,0', 1.7, .35),
    mark ? nail(m, 4, 38, 7.4) : '',
  ]);
}
const nail = (m, x, y, r) => g('nail mark', [poly(round(r * 1.75, r * 1.55, { x, y, wobble: 0.16, seed: 5 }), FLESH.shade, { m, op: 0.75 }), poly(round(r, r * 0.92, { x, y, wobble: 0.22, seed: 9 }), FLESH.mark, { m }), poly(round(r * 0.55, r * 0.45, { x: x + r * 0.2, y: y + r * 0.2, n: 8 }), '#2b0f14', { m }), line([{ x: x - r * 1.25, y: y - r * 0.5, sm: true }, { x: x - r * 0.4, y: y - r * 1.35, sm: true }, { x: x + r * 0.8, y: y - r * 1.2, sm: true }], FLESH.glow, r * 0.3, { m, cap: 'round' })]);
/** Weight on the outer edge, the big toe to the right. The tips of the
 * toes follow a slope across the floor, with the small toes turning back.
 */
export function foot(x, y, s = 1, { rot = 0, flip = false, t = FLESH, leg = 150 } = {}) {
  const m = place(x, y, s, rot, flip);
  const plane = (p, c, op) => poly(p, c, { m, op });
  const body = `-23,${-leg} 21,${-leg} 19,-111~ 22,-95~ 19,-84~ 23,-64~
    35,-40~ 39,-25~ 38,-15~ 42,-6~ 41,1~ 34,5~ 23,4~ 18,-1~
    17,4~ 9,6~ 2,3~ 1,-1~ -3,2~ -11,1~ -15,-4~
    -21,-2~ -27,-5~ -29,-11~ -34,-9~ -41,-13~ -42,-22~
    -35,-44~ -26,-75~ -26,-88~ -28,-95~ -25,-110~`;
  return g('foot', [
    plane(round(57, 11, { x: 8, y: -2 }), C.rust, .5),
    plane(round(43, 7, { x: 2, y: 1 }), C.ink, .88),
    plane(body, t.base),
    stipple(body, t.shade, [44, -30, -15, -40], { m }),
    stipple(body, t.shade, [0, -leg, 0, -96], { m }),
    plane(`-23,${-leg} -25,-110~ -28,-95~ -26,-88~ -26,-75~ -35,-44~ -42,-22 -31,-28 -19,-57 -13,-84 -15,-98 -13,${-leg}`, t.lit, .87),
    plane('0,-82 8,-68 20,-37 26,-14 17,-16 7,-47', t.shade, .65),
    ...['-28,-24 -18,-46~ -13,-65', '-15,-19 -9,-45~ -6,-63', '2,-15 0,-41~ 1,-59'].map(p => line(p, t.shade, 1.8, { m, op: .57 })),
    // A lit plane at the tip and a short crease where each toe joins its neighbour.
    ...[[30, -4, 1.2], [9, -2, .88], [-7, -5, .77], [-21, -9, .65], [-35, -16, .55]].flatMap(([u, v, size]) => {
      const a = chain(m, move(u, v), scale(size));
      return [
        line('-10,2 -10,-6~ -13,-12', t.deep, 1.75, { m: a, op: .82 }),
        poly('-8,-7 -6,-12~ 0,-13~ 6,-11~ 8,-8 -1,-9 -7,-3', t.lit, { m: a }),
        poly('-6,-4 -4,-7~ 3,-7~ 6,-5~ 6,0~ 0,2~ -6,0~', t.nail, { m: a }),
        line('-5,-5 -1,-6~ 4,-5', t.glow, 1.7, { m: a }),
      ];
    }),
    nail(m, 0, -53, 6.6),
  ]);
}
/** A loose sleeve that ends at (0, 0), falling from above. */
export function sleeve(x, y, s = 1, { rot = 0, flip = false } = {}) {
  const m = place(x, y, s, rot, flip), B = (pts, c, o) => poly(pts, c, { m, ...o });
  return g('sleeve', [
    B('-70,-400 90,-400 84,-120 98,34 60,56 20,42 -20,58 -66,36 -58,-120', C.sand), stipple('-70,-400 90,-400 84,-120 98,34 60,56 20,42 -20,58 -66,36 -58,-120', C.rust, [120, -60, -20, -90], { m, k: 1 }),
    B('-70,-400 -58,-120 -66,36 -40,48 -34,-100 -20,-400', C.creamLit), B('20,-400 4,-120 -4,50 14,44 28,-110 44,-400', C.cream), B('60,-400 58,-140 72,48 90,38 82,-120 84,-400', C.stoneDark, { op: 0.8 }),
    B('-66,36 -20,58 20,42 60,56 98,34 70,30 20,22 -30,30', C.ink), B('-66,36 -20,58 20,42 60,56 98,34 96,24 58,44 20,31 -22,46 -65,25', C.creamLit),
  ]);
}

/** A room seen flat: plank table from `y` down, dark above. */
export function table(y, { seed = 8, lit = C.amberDeep, base = C.rust, vx = 836 } = {}) {
  const r = rng(seed), o = [rect(-30, y, W + 30, H + 30, base)], n = 9;
  for (let i = 0; i < n; i++) {
    const X = (u, v) => vx + (u - n / 2) * (v === 0 ? 215 : 330), a = X(i, 0), b = X(i + 1, 0), c = X(i + 1, 1), e = X(i, 1);
    o.push(poly([{ x: a, y }, { x: b, y }, { x: c, y: H + 30 }, { x: e, y: H + 30 }], [lit, base, '#8d4a1f'][Math.floor(r() * 3)], { op: 0.75 }));
    o.push(line([{ x: a, y }, { x: e, y: H + 30 }], C.ink, 4));
    for (let k = 0; k < 3; k++) { const u = (k + 0.4 + r() * 0.4) / 3.4, v = 0.08 + r() * 0.6; o.push(line([{ x: a + (b - a) * u, y: y + (H - y) * v, sm: true }, { x: a + (b - a) * u + (r() - 0.5) * 16, y: y + (H - y) * (v + 0.12), sm: true }, { x: e + (c - e) * u, y: y + (H - y) * Math.min(1, v + 0.4), sm: true }], C.ink, 1.8, { op: 0.45 })); }
  }
  o.push(rect(-30, y - 5, W + 30, y + 4, C.amber, { op: 0.6 }));
  return g('table', o);
}
/** A cut stone wall in the dark. */
export const wall = (y0, y1, { base = C.navy, tint = [C.navyMid, C.slate], joint = C.ink, seed = 9, row = 74 } = {}) => g('wall', [rect(-30, y0, W + 30, y1, base), K.joints(-30, y0, W + 30, y1, { tint, row, len: 160, color: joint, seed, op: 0.8 })]);
/** Fade the foot of the picture, where the words go. */
export const foreground = (y = 560) => g('quiet foot', [stipple(box(-30, y, W + 30, H + 30), C.navy, [0, H - 90, 0, y], { k: 1.1 })]);

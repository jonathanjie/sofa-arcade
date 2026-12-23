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
    ...(sign === 'hooks' ? [...hook(1, 1, 2), ...hook(-1, 1, 0), ...hook(1, -1, 1), ...hook(-1, -1, 3)] : palm(m)),
  ];
}
/** A palm tree: the leaders' own seal, so it cannot be taken for the crew's. */
const palm = m => ['0,48~ 5,10~ 0,-18', '0,-18~ -20,-40~ -44,-26', '0,-18~ 20,-40~ 44,-26', '0,-18~ -28,-20~ -42,4', '0,-18~ 28,-20~ 42,4', '0,-18~ -8,-38~ -18,-52', '0,-18~ 8,-38~ 18,-52', '-24,49 24,49'].flatMap(q => [line(q, WAX.dark, 7, { m, cap: 'round' }), line(q, WAX.lit, 2, { m: chain(m, move(1.8, 1.8)), cap: 'round' })]);
/** The crew's wax seal. `broken` splits it down a jagged line, and `gap` pulls the halves apart. */
export function seal(x, y, r = 120, { broken = false, gap = 26, rot = 0, seed = 4, sign }  = {}) {
  const drop = poly(round(106, 98, { x: 12, y: 16 }), C.ink, { m: place(x, y, r / 100, rot), op: 0.6 });
  if (!broken) return g('seal', [drop, ...waxBody(place(x, y, r / 100, rot), seed, sign)]);
  const crack = '8,-130 -10,-74 16,-40 -14,-6 12,26 -8,62 6,130', side = f => {
    const m = chain(move(x + f * gap / 2, y + (f > 0 ? gap * 0.3 : 0)), place(0, 0, r / 100, rot + f * gap * 0.16)), id = `gp-seal-${Math.round(x)}-${f + 1}`;
    const cut = [...K.parse(crack), { x: f * 160, y: 130 }, { x: f * 160, y: -130 }];
    return [poly(round(104, 98, { x: 12, y: 16 }).filter(p => p.x * f > -14), C.ink, { m, op: 0.55 }), `<clipPath id="${id}"><path d="${K.d(cut, m)}"/></clipPath><g clip-path="url(#${id})">${waxBody(m, seed).join('')}</g>`,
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
const limb = (L, w0, w1, w2) => [{ x: -w0 / 2, y: 0 }, { x: -w1 / 2, y: L * 0.45, sm: true }, { x: -w2 * 0.5, y: L * 0.86, sm: true }, { x: -w2 * 0.27, y: L * 0.985, sm: true }, { x: 0, y: L * 1.01, sm: true }, { x: w2 * 0.27, y: L * 0.985, sm: true }, { x: w2 * 0.5, y: L * 0.86, sm: true }, { x: w1 / 2, y: L * 0.45, sm: true }, { x: w0 / 2, y: 0 }];
const FINGERS = [[-34, 84, 96, 28, 8], [-11, 90, 114, 29, 2], [13, 87, 106, 28, -4], [34.5, 76, 82, 24, -12]]; // [base x, base y, length, width, turn]
/** An open hand, palm towards you, fingers down. The thumb is on the left; `flip` makes the other hand. The wrist is at (x, y). */
export function hand(x, y, s = 1, { rot = 0, flip = false, mark = true, t = FLESH, arm = 130 } = {}) {
  const m = place(x, y, s, rot, flip), B = (pts, c, o) => poly(pts, c, { m, ...o }), S = (pts, c, st, k = 0.8) => stipple(pts, c, st, { m, k }), T = (pts, c, w, op) => line(pts, c, w, { m, cap: 'round', op });
  const palm = `-27,${-arm} 27,${-arm} 25,-30~ 29,0~ 42,32~ 48,70~ 45,96~ 24,104 0,107 -24,104 -46,96~ -47,72~ -45,44~ -36,20~ -26,-6~ -25,-34~`;
  const finger = ([fx, fy, L, w, a]) => {
    const f = chain(m, move(fx, fy), turn(a)), F = (pts, c, o) => poly(pts, c, { m: f, ...o });
    return g('finger', [
      F(limb(L, w + 1, w, w * 0.84), t.base),
      F([{ x: w * 0.5, y: 0 }, { x: w * 0.5, y: L * 0.45, sm: true }, { x: w * 0.42, y: L * 0.86, sm: true }, { x: w * 0.2, y: L * 0.98, sm: true }, { x: w * 0.24, y: L * 0.6, sm: true }, { x: w * 0.16, y: 0 }], t.shade),
      F([{ x: -w * 0.5, y: 8 }, { x: -w * 0.49, y: L * 0.45, sm: true }, { x: -w * 0.42, y: L * 0.84, sm: true }, { x: -w * 0.16, y: L * 0.98, sm: true }, { x: -w * 0.2, y: L * 0.7, sm: true }, { x: -w * 0.22, y: L * 0.35, sm: true }, { x: -w * 0.3, y: 8 }], t.lit),
      stipple(limb(L, w, w, w * 0.84), t.glow, [0, L * 1.05, 0, L * 0.55], { m: f, k: 0.55 }),
      ...[0.36, 0.67].map(u => line([{ x: -w * 0.4, y: L * u, sm: true }, { x: 0, y: L * u + 3, sm: true }, { x: w * 0.4, y: L * u - 1, sm: true }], t.deep, 1.8, { m: f, op: 0.75 })),
    ]);
  };
  return g('open hand', [
    ...FINGERS.map(finger),
    B(palm, t.base), S(palm, t.shade, [52, 40, -14, 40], 0.95), S(palm, t.shade, [0, -arm, 0, 10], 0.9),
    B(`-27,${-arm} -25,-34~ -26,-6~ -36,20~ -45,44~ -47,72~ -43,92 -36,72~ -30,40~ -16,10~ -13,-34 -15,${-arm}`, t.lit),
    B('30,46~ 46,66~ 45,96~ 26,102 32,78~', t.shade), S('-42,98~ -20,82~ 6,84~ 36,80~ 42,96 20,104 0,107 -24,104', t.lit, [0, 104, 0, 82], 1),
    // the thumb and the pad below it
    B('-34,18~ -56,34~ -76,62~ -94,92~ -99,106~ -92,115~ -82,112~ -66,92~ -44,78~ -24,68~ -14,44~ -20,22~', t.base),
    B('-34,18~ -56,34~ -76,62~ -94,92~ -99,106~ -92,115~ -86,100~ -66,72~ -42,48~ -24,32~', t.lit), S('-34,18~ -14,44~ -24,68~ -44,78~ -66,92~ -50,60~', t.shade, [-20, 74, -46, 36], 0.9),
    T('-76,66 -70,74 -66,84', t.deep, 1.8, 0.7),
    // the lines of the palm
    T('-20,20~ -8,42~ -12,68~ -28,82', t.deep, 2.3, 0.8), T('-34,72~ -8,68~ 22,54~ 36,42', t.deep, 2, 0.65), T('40,72~ 18,74~ -4,84~ -12,94', t.deep, 2, 0.65), T('-22,-6~ 0,0~ 24,-7', t.deep, 1.8, 0.6), T('-21,-13~ 0,-8~ 23,-14', t.deep, 1.4, 0.45),
    mark ? nail(m, 4, 38, 7.4) : '',
  ]);
}
const nail = (m, x, y, r) => g('nail mark', [poly(round(r * 1.75, r * 1.55, { x, y, wobble: 0.16, seed: 5 }), FLESH.shade, { m, op: 0.75 }), poly(round(r, r * 0.92, { x, y, wobble: 0.22, seed: 9 }), FLESH.mark, { m }), poly(round(r * 0.55, r * 0.45, { x: x + r * 0.2, y: y + r * 0.2, n: 8 }), '#2b0f14', { m }), line([{ x: x - r * 1.25, y: y - r * 0.5, sm: true }, { x: x - r * 0.4, y: y - r * 1.35, sm: true }, { x: x + r * 0.8, y: y - r * 1.2, sm: true }], FLESH.glow, r * 0.3, { m, cap: 'round' })]);
/** A bare foot from the front, toes towards you. The big toe is on the right; `flip` makes the other. (x, y) is under the toes. */
export function foot(x, y, s = 1, { rot = 0, flip = false, t = FLESH, leg = 150 } = {}) {
  const m = place(x, y, s, rot, flip), B = (pts, c, o) => poly(pts, c, { m, ...o });
  const body = `-24,${-leg} 22,${-leg} 23,-112~ 28,-94~ 27,-76~ 37,-42~ 45,-14 -46,-14 -36,-44~ -26,-76~ -28,-94~ -24,-112~`;
  const toe = (tx, ty, rx, ry) => g('toe', [poly(round(rx, ry, { x: tx, y: ty, n: 12 }), t.base, { m }), stipple(round(rx, ry, { x: tx, y: ty, n: 12 }), t.shade, [tx + rx, ty + ry, tx - rx * 0.3, ty - ry * 0.3], { m }), poly(round(rx * 0.6, ry * 0.42, { x: tx - rx * 0.06, y: ty + ry * 0.12, n: 10 }), t.nail, { m }), line([{ x: tx - rx * 0.7, y: ty - ry * 0.35, sm: true }, { x: tx - rx * 0.1, y: ty - ry * 0.8, sm: true }, { x: tx + rx * 0.5, y: ty - ry * 0.55, sm: true }], t.glow, 3, { m, cap: 'round' })]);
  return g('foot', [
    poly(round(62, 13, { x: 10, y: 8 }), C.ink, { m, op: 0.75 }),
    B(body, t.base), stipple(body, t.shade, [48, -30, -16, -40], { m, k: 1 }), stipple(body, t.shade, [0, -leg, 0, -96], { m, k: 1 }),
    B(`-24,${-leg} -24,-112~ -28,-94~ -26,-76~ -36,-44~ -46,-14 -30,-14 -20,-46~ -10,-76~ -14,-92~ -11,${-leg}`, t.lit),
    ...['-22,-16 -14,-46~ -6,-70', '-4,-16 0,-48~ 2,-70', '14,-16 12,-44~ 8,-68'].map(q => line(q, t.shade, 3, { m, op: 0.6 })),
    toe(-39, -10, 8.5, 10), toe(-24, -7, 9.5, 12), toe(-6, -5, 10.5, 13), toe(12, -4, 11, 14), toe(33, -6, 14.5, 16),
    nail(m, 0, -52, 6.6),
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

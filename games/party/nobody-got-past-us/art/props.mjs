/** The night log, cords, coins and wax impressions use the Dossier’s picture kit. */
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

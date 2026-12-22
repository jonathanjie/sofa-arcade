// Shapes are lists of points written by hand: 'x,y x,y~ x,y'. A plain point is a hard corner,
// a point ending in ~ is passed through smoothly. Transforms are baked into the numbers, so grain
// and rough edges are always the same size however large a figure is drawn.
import { ROLES } from './palette.mjs';

const r1 = n => Math.round(n * 10) / 10;
export const parse = s => typeof s !== 'string' ? s : s.trim().split(/\s+/).map(t => {
  const sm = t.endsWith('~'); const [x, y] = (sm ? t.slice(0, -1) : t).split(',').map(Number);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('bad point "' + t + '" in ' + s.slice(0, 60));
  return { x, y, sm };
});

// ---- affine maps: [a,b,c,d,e,f], x' = ax+cy+e, y' = bx+dy+f
export const ID = [1, 0, 0, 1, 0, 0];
export const mul = (m, n) => [m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1], m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3], m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5]];
export const move = (x, y) => [1, 0, 0, 1, x, y];
export const scale = (x, y = x) => [x, 0, 0, y, 0, 0];
export const turn = deg => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, 0, 0]; };
export const chain = (...ms) => ms.reduce(mul, ID);
export const at = (m, x, y) => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]];
export const sizeOf = m => Math.sqrt(Math.abs(m[0]*m[3] - m[1]*m[2]));

// points -> path data (Catmull-Rom through ~ points, straight elsewhere)
export function d(pts, m = ID, open = false) {
  const p = parse(pts).map(q => { const [x, y] = at(m, q.x, q.y); return { x, y, sm: q.sm }; });
  const n = p.length; if (!n) return '';
  const tan = i => { if (!p[i].sm) return [0, 0]; const a = p[open ? Math.max(0, i-1) : (i-1+n)%n], b = p[open ? Math.min(n-1, i+1) : (i+1)%n];
    return [(b.x-a.x)/6, (b.y-a.y)/6]; };
  let s = `M${r1(p[0].x)} ${r1(p[0].y)}`;
  for (let i = 0; i < (open ? n-1 : n); i++) {
    const a = p[i], b = p[(i+1)%n];
    if (!a.sm && !b.sm) { s += `L${r1(b.x)} ${r1(b.y)}`; continue; }
    const ta = tan(i), tb = tan((i+1)%n), L = Math.hypot(b.x-a.x, b.y-a.y);
    const cap = t => { const k = Math.hypot(...t); return k > L*0.4 ? [t[0]*L*0.4/k, t[1]*L*0.4/k] : t; };
    const A = cap(ta), B = cap(tb);
    s += `C${r1(a.x+A[0])} ${r1(a.y+A[1])} ${r1(b.x-B[0])} ${r1(b.y-B[1])} ${r1(b.x)} ${r1(b.y)}`;
  }
  return s + (open ? '' : 'Z');
}

// ---- drawing
export const g = (name, body, attrs = '') => `<g data-name="${name}"${attrs ? ' ' + attrs : ''}>${Array.isArray(body) ? body.flat(9).join('') : body}</g>\n`;
export const poly = (pts, fill, o = {}) => `<path${o.name ? ` data-name="${o.name}"` : ''} d="${d(pts, o.m)}" fill="${fill}"${o.op != null ? ` opacity="${o.op}"` : ''}${o.a ? ' ' + o.a : ''}/>`;
export const line = (pts, color, w, o = {}) => `<path${o.name ? ` data-name="${o.name}"` : ''} d="${d(pts, o.m, true)}" fill="none" stroke="${color}" stroke-width="${r1(w * (o.m ? sizeOf(o.m) : 1))}" stroke-linecap="${o.cap || 'butt'}" stroke-linejoin="${o.join || 'miter'}"${o.op != null ? ` opacity="${o.op}"` : ''}/>`;

// a gradient whose id comes from its own numbers: same input, same id, same pixels
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
export function linear(x1, y1, x2, y2, stops) {
  const b = stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
  const q = `gradientUnits="userSpaceOnUse" x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}"`, id = 'l' + hash(q + b);
  return { id, def: `<linearGradient id="${id}" ${q}>${b}</linearGradient>`, url: `url(#${id})` };
}
export function radial(cx, cy, r, stops) {
  const b = stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
  const q = `gradientUnits="userSpaceOnUse" cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}"`, id = 'r' + hash(q + b);
  return { id, def: `<radialGradient id="${id}" ${q}>${b}</radialGradient>`, url: `url(#${id})` };
}
// Sprayed ink: solid colour at (x1,y1) breaking up into dots by (x2,y2). The signature shading of the old comics.
export function stipple(pts, color, [x1, y1, x2, y2], o = {}) {
  const m = o.m || ID, a = at(m, x1, y1), b = at(m, x2, y2), k = o.k ?? 0.85;
  const gr = linear(a[0], a[1], b[0], b[1], [[0, color, k], [1, color, 0]]);
  return `<g${o.name ? ` data-name="${o.name}"` : ''}><defs>${gr.def}</defs><path d="${d(pts, m)}" fill="${gr.url}" filter="url(#stipple)"/></g>`;
}

// seeded random numbers, for stars, stones and other scatter
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- figures
// A figure is data: { anchor:[x,y] on the ground, height, face:1|-1 (way it was drawn), tones, layers:[[name, role, points, opts]], heads:[...] }
// layer opts: line:width (stroke, not fill) · st:[x1,y1,x2,y2] sprayed · k spray strength · op · part:'name' (can be hidden) · nosil (ignore in rim and shadow)
// draw opts: x,y (ground point) · h (height in px) or s · flip · rot · tones · hide:[parts] · head:headDef · headRot:degrees (negative looks up) · rim:{dx,dy,color,w} · m (raw map)
export function mapOf(def, o) {
  if (o.m) return o.m;
  const s = o.s ?? (o.h ? o.h / def.height : 1), f = (o.flip ? -1 : 1) * (def.face || 1);
  return chain(move(o.x || 0, o.y || 0), turn(o.rot || 0), scale(s * f, s), move(-def.anchor[0], -def.anchor[1]));
}
const pick = (tones, role) => tones[role] ?? ROLES[role] ?? (role.startsWith('#') ? role : (() => { throw new Error('no colour for role ' + role); })());

function flat(def, o, m) { // list of [name, role, pts, opts, map], heads and props included
  const hide = new Set(o.hide || []), out = [];
  for (const [name, role, pts, lo = {}] of def.layers) {
    if (hide.has(name) || (lo.part && hide.has(lo.part))) continue;
    if (role === 'HEAD') { const hd = o.head || pts; const { x, y, s = 1, rot = 0 } = lo;
      const hm = chain(m, move(x, y), turn(rot + (o.headRot || 0) * (def.face || 1)), scale(s), move(-hd.anchor[0], -hd.anchor[1]));
      for (const L of flat(hd, { hide: o.hide }, hm)) { L[5] = hd.tones; out.push(L); } continue; }
    if (role === 'PART') { const { x, y, s = 1, rot = 0, flip } = lo;
      const pm = chain(m, move(x, y), turn(rot), scale(flip ? -s : s, s), move(-pts.anchor[0], -pts.anchor[1]));
      for (const L of flat(pts, { hide: o.hide }, pm)) { L[5] = pts.tones; out.push(L); } continue; }
    out.push([name, role, pts, lo, m, null]);
  }
  return out;
}
export function draw(def, o = {}) {
  const m = mapOf(def, o), L = flat(def, o, m), parts = [];
  if (o.rim) { const { dx = 2.5, dy = -2, color, w = 0 } = o.rim, c = color || pick({ ...def.tones, ...o.tones }, 'rim');
    parts.push(g('rim', L.filter(l => !l[3].nosil && !l[3].st).map(([, , p, lo, lm]) => {
      const mm = mul(move(dx, dy), lm);
      return lo.line ? line(p, c, lo.line, { m: mm, cap: 'round' }) : poly(p, c, { m: mm, a: w ? `stroke="${c}" stroke-width="${w}"` : '' });
    }))); }
  for (const [n, role, p, lo, lm, own] of L) {
    const c = pick({ ...def.tones, ...own, ...o.tones }, role);
    parts.push(lo.st ? stipple(p, c, lo.st, { m: lm, k: lo.k, name: n }) : lo.line ? line(p, c, lo.line, { m: lm, cap: lo.cap || 'round', name: n, op: lo.op }) : poly(p, c, { m: lm, name: n, op: lo.op }));
  }
  return g(o.name || def.name || 'figure', parts);
}
// Long ground shadow of the same figure. angle: where it falls, degrees clockwise from right; len: times the figure's height.
export function shadow(def, o = {}, { angle = 160, len = 1.2, color = ROLES.base, op = 1 } = {}) {
  const m = mapOf(def, { ...o }), a = angle * Math.PI / 180, x0 = o.x || 0, y0 = o.y || 0;
  const sh = chain(move(x0, y0), [1, 0, -Math.cos(a) * len, -Math.sin(a) * len, 0, 0], move(-x0, -y0));
  return g('shadow', flat(def, o, m).filter(l => !l[3].nosil && !l[3].st).map(([, , p, lo, lm]) => {
    const mm = mul(sh, lm); return lo.line ? line(p, color, lo.line, { m: mm, cap: 'round' }) : poly(p, color, { m: mm });
  }), `opacity="${op}"`);
}

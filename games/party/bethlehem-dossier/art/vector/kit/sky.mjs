// Night sky, stars, the star of Bethlehem, moon, dawn.
import { C } from './palette.mjs';
import { g, rng, linear, stipple } from './geom.mjs';
import { W, H, glow, smoothGlow, beam } from './fx.mjs';
export const night = ({ top = C.navy, low = '#1d3358', y = H, k = 1 } = {}) => { const q = linear(0, 0, 0, y, [[0, top], [0.45, top], [1, low]]);
  return g('night sky', `<defs>${q.def}</defs><rect x="-40" y="-40" width="${W+80}" height="${y+40}" fill="${k ? q.url : top}"/>`); };
// scatter that keeps its distance from other stars, brighter ones rare
export function stars({ seed = 7, n = 90, x0 = 0, y0 = 0, x1 = W, y1 = 420, color = C.cream, size = 1, gap = 34 } = {}) {
  const r = rng(seed), out = [], put = [];
  for (let t = 0; put.length < n && t < n * 30; t++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0) , b = r();
    if (put.some(p => Math.hypot(p[0] - x, p[1] - y) < gap)) continue; put.push([x, y]);
    const s = (b > .93 ? 3.4 : b > .7 ? 2.2 : 1.35) * size; out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(1)}" fill="${color}" opacity="${(.55 + b * .45).toFixed(2)}"/>`); }
  return g('stars', out);
}
// eight faceted points, each half lit and half shaded; tail = long ray downward to the place where the child is
export function star(x, y, r = 80, { tail = 0, tailW = 26, tailAngle = 90, light = C.creamLit, shade = C.amber, halo = 1 } = {}) {
  const P = [], pt = (a, L, w) => { const t = a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    const tip = [x + c * L, y + s * L], q = b => { const u = (a + b) * Math.PI / 180; return [x + Math.cos(u) * w, y + Math.sin(u) * w]; }; const A = q(-45), B = q(45), p = v => v.map(n => n.toFixed(1)).join(',');
    P.push(`<path d="M${p([x, y])}L${p(A)}L${p(tip)}Z" fill="${light}"/><path d="M${p([x, y])}L${p(B)}L${p(tip)}Z" fill="${shade}"/>`); };
  for (const a of [45, 135, 225, 315]) pt(a, r * .42, r * .13);
  for (const [a, L] of [[0, .78], [90, 1.15], [180, .78], [270, 1]]) pt(a, r * L, r * .15);
  return g('star of Bethlehem', [halo ? glow(x, y, r * 2.4 * halo, C.amber, .55, 'star glow') : '', halo ? smoothGlow(x, y, r * .9, C.amberLit, .5) : '',
    tail ? beam(x, y, { angle: tailAngle, spread: tailW * 57 / tail, len: tail, color: C.amberLit, k: .85, name: 'star ray' }) : '', ...P]);
}
export const moon = (x, y, r = 80, { color = C.cream, shade = C.sand, halo = .3 } = {}) => g('moon', [halo ? glow(x, y, r * 2.2, C.slateLit, halo) : '', `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`,
  stipple([{ x: x - r * .7, y: y + r * .7, sm: 1 }, { x: x, y: y + r * .99, sm: 1 }, { x: x + r * .7, y: y + r * .7, sm: 1 }, { x: x + r * .99, y, sm: 1 }, { x: x + r * .7, y: y - r * .7, sm: 1 }, { x: x + r * .5, y: y + r * .3, sm: 1 }], shade, [x + r, y + r * .7, x + r * .1, y], { k: .8 })]);
// first light on the horizon at (x,y), hard shafts climbing into the dark
export const dawn = (x, y, { r = 95, sun = true, shafts = [200, 222, 246, 270, 294, 318, 340], spread = 9, color = C.amber, len = 1500, top = C.navy } = {}) => { const q = linear(0, 0, 0, y, [[0, top], [.35, '#2a2c48'], [.75, C.amberDeep], [1, C.amber]]);
  return g('dawn', [`<defs>${q.def}</defs><rect x="-40" y="-40" width="${W+80}" height="${y+42}" fill="${q.url}"/>`, glow(x, y, 760, C.amber, .95), ...shafts.map((a, i) => beam(x, y, { angle: a, spread: spread * (i % 2 ? .7 : 1), len, color, k: .95 })), smoothGlow(x, y, 330, C.amberLit, .9), sun ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.creamLit}"/>` : '']); };

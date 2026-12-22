// Hills, ledges, rocks, roads and plants.
import { C } from './palette.mjs';
import { g, poly, line, stipple, rng, parse } from './geom.mjs';
import { H } from './fx.mjs';
// A ridge from hand-placed points. Every peak gets a lit face on the side the light comes from.
// light: -1 from the left, 1 from the right. lit/spray can be null.
export function ridge(pts, { base = C.navyMid, lit = C.slate, light = 1, depth = 90, bottom = H + 30, spray = C.navy, k = .9, name = 'ridge' } = {}) {
  const P = parse(pts).sort((a, b) => a.x - b.x), out = [poly([...P, { x: P.at(-1).x, y: bottom }, { x: P[0].x, y: bottom }], base)];
  const top = Math.min(...P.map(p => p.y));
  if (lit) for (let i = 0; i < P.length; i++) { const p = P[i], q = P[i + light]; if (!q || q.y <= p.y) continue; let e = P[i + 2 * light]; if (!e || e.y <= q.y) e = null;
    const end = e || q, dx = end.x - p.x;
    out.push(poly([p, q, ...(e ? [e] : []), { x: end.x - dx * .12, y: end.y + depth * .16 }, { x: p.x + dx * .5, y: p.y + (end.y - p.y) * .52 + depth * .5 }, { x: p.x + dx * .3, y: p.y + (end.y - p.y) * .4 + depth * .22 }], lit)); }
  if (spray) out.push(stipple([...P, { x: P.at(-1).x, y: bottom }, { x: P[0].x, y: bottom }], spray, [0, top + depth * 3, 0, top + depth * .3], { k }));
  return g(name, out);
}
export const RIDGES = { // ready skylines across 1672 px; shift with y
  soft: y => `-30,${y + 40} 140,${y + 6} 260,${y + 34} 430,${y - 24} 560,${y + 20} 760,${y - 4} 900,${y + 30} 1080,${y - 30} 1230,${y + 16} 1400,${y - 14} 1560,${y + 22} 1710,${y - 10}`,
  steep: y => `-30,${y - 60} 90,${y - 90} 190,${y - 30} 300,${y - 46} 420,${y + 40} 560,${y + 20} 700,${y + 80} 900,${y + 92} 1060,${y + 60} 1180,${y + 84} 1320,${y - 10} 1430,${y - 30} 1520,${y - 90} 1710,${y - 110}`,
  field: y => `-30,${y} 300,${y - 16} 700,${y + 6} 1100,${y - 10} 1710,${y + 10}` };
// A pale rock shelf seen from slightly above: lit top, dark broken face
export function ledge(pts, { top = C.cream, side = C.navy, drop = 60, seed = 3, spray = C.sand, name = 'ledge' } = {}) {
  const P = parse(pts), r = rng(seed), n = P.length, half = Math.ceil(n / 2), front = P.slice(half - 1); // second half of the list runs along the front edge, right to left
  const face = [...front, ...[...front].reverse().map(p => ({ x: p.x + (r() - .5) * 40, y: p.y + drop * (.5 + r()) }))];
  const ys = P.map(p => p.y);
  return g(name, [poly(face, side), poly(P, top), stipple(P, spray, [0, Math.max(...ys), 0, Math.min(...ys)], { k: .8 })]);
}
export function rock(x, y, w = 160, h = 90, { lit = C.cream, mid = C.sand, dark = C.navyMid, light = -1 } = {}) { // flat-bottomed boulder, light -1 left / 1 right
  const X = u => x + (light < 0 ? u : 1 - u) * w - w / 2, Y = v => y - v * h, p = a => a.map(([u, v]) => ({ x: X(u), y: Y(v) }));
  return g('rock', [poly(p([[0, 0], [.04, .42], [.2, .8], [.46, 1], [.74, .86], [.93, .45], [1, 0]]), dark), poly(p([[.04, .42], [.2, .8], [.46, 1], [.4, .7], [.16, .34]]), lit), poly(p([[0, 0], [.04, .42], [.16, .34], [.4, .7], [.3, .2], [.34, 0]]), mid),
    stipple(p([[0, 0], [.04, .42], [.16, .34], [.4, .7], [.3, .2], [.34, 0]]), dark, [X(.3), y, X(.1), Y(.5)], { k: .8 }), poly(p([[.46, 1], [.74, .86], [.6, .6]]), mid)]);
}
export const road = (pts, { color = C.cream, spray = C.sand } = {}) => { const P = parse(pts), ys = P.map(p => p.y); return g('road', [poly(P, color), stipple(P, spray, [0, Math.min(...ys), 0, Math.max(...ys)], { k: .7 })]); };
export const cypress = (x, y, h = 160, { color = C.ink, lit = C.navyMid, light = 1 } = {}) => { const w = h * .13, p = a => a.map(([u, v, s]) => ({ x: x + u * w, y: y - v * h, sm: s }));
  return g('cypress', [poly(p([[0, 1], [.5, .72, 1], [.95, .35, 1], [.7, .06, 1], [.12, .03], [.12, 0], [-.12, 0], [-.12, .03], [-.7, .06, 1], [-.95, .35, 1], [-.5, .72, 1]]), color), poly(p([[0, 1], [light * .5, .72, 1], [light * .95, .35, 1], [light * .7, .06, 1], [light * .35, .3, 1], [light * .15, .65]]), lit)]); };
export const palm = (x, y, h = 300, { color = C.ink, lit = C.amberDeep } = {}) => { const s = h / 300, P = q => parse(q).map(p => ({ x: x + p.x * s, y: y + p.y * s, sm: p.sm }));
  const L = ['0,-290 50,-318~ 104,-300 140,-250 98,-276 60,-284', '0,-290 40,-290~ 86,-250 100,-196 66,-240 30,-268', '0,-290 -46,-322~ -100,-306 -138,-262 -96,-284 -56,-286', '0,-290 -44,-286~ -84,-244 -96,-190 -62,-238 -28,-266', '0,-290 10,-340~ 60,-362 96,-350 50,-338 20,-306', '0,-290 -14,-338~ -60,-356 -92,-344 -48,-332 -20,-306', '0,-290 14,-250~ 12,-210 -2,-180 -4,-220 -8,-262'];
  return g('palm', [poly(P('-9,0 -4,-120~ -6,-290 6,-290 8,-120~ 12,0'), color), ...L.map(q => poly(P(q), color)), poly(P('0,-290 50,-318~ 104,-300 60,-300'), lit), poly(P('4,-280 8,-120~ 12,0 6,0 4,-120~'), lit)]); };
export const scrub = (x, y, h = 70, { color = C.amber, seed = 4, n = 7 } = {}) => { const r = rng(seed), out = []; for (let i = 0; i < n; i++) { const a = (-90 + (i - (n - 1) / 2) * 24 + (r() - .5) * 12) * Math.PI / 180, L = h * (.7 + r() * .4), mx = x + Math.cos(a) * L * .5, my = y + Math.sin(a) * L * .5, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    out.push(line([{ x, y }, { x: mx, y: my }, { x: ex, y: ey }], color, h * .035)); for (const s of [-1, 1]) { const b = a + s * (.5 + r() * .2), l = L * (.28 + r() * .14); out.push(line([{ x: mx, y: my }, { x: mx + Math.cos(b) * l, y: my + Math.sin(b) * l }], color, h * .028)); } } return g('scrub', out); };
export const grass = (x, y, h = 46, { color = C.navy, n = 6, seed = 2 } = {}) => { const r = rng(seed); return g('grass', Array.from({ length: n }, (_, i) => { const u = i / (n - 1) - .5, L = h * (.6 + r() * .5), bx = x + u * h * .5; return poly([{ x: bx - h * .05, y }, { x: bx + u * h * 1.1, y: y - L }, { x: bx + h * .05, y }], color); })); };
// olive branch hanging into the frame from (x,y)
export const branch = (x, y, s = 1, { color = C.navy, flip = false } = {}) => { const f = flip ? -1 : 1, P = q => parse(q).map(p => ({ x: x + p.x * s * f, y: y + p.y * s, sm: p.sm })); const leaf = (a, b, r) => { const t = r * Math.PI / 180, R = (u, v) => ({ x: x + (a + u * Math.cos(t) - v * Math.sin(t)) * s * f, y: y + (b + u * Math.sin(t) + v * Math.cos(t)) * s }); return poly([R(0, 0), { ...R(24, -11), sm: 1 }, R(66, 0), { ...R(24, 11), sm: 1 }], color); };
  return g('olive branch', [line(P('0,0 60,30~ 130,40~ 210,80'), color, 5 * s), line(P('60,30 80,70~ 86,120'), color, 4 * s), ...[[30, 14, 100], [50, 22, -20], [66, 44, 150], [78, 70, 20], [84, 96, 130], [84, 118, 80], [84, 104, 40], [100, 36, 70], [120, 40, -30], [140, 44, 100], [160, 56, 10], [180, 66, 110], [204, 78, 50], [208, 80, 0]].map(l => leaf(...l))]); };

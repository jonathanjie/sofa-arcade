// Houses, Bethlehem, walls, arches, floors, the stable, the tomb.
import { C } from './palette.mjs';
import { g, poly, line, stipple, rng, parse, d } from './geom.mjs';
import { W, H, glow } from './fx.mjs';
import { cypress } from './land.mjs';
const R = (x0, y0, x1, y1, f) => poly([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], f);
export const TOWN = {
  moon: { front: '#5b6a86', frontLit: C.sand, side: C.navyMid, roof: C.cream, window: C.amberLit, dark: C.navy, spray: C.navy },
  lit: { front: C.cream, frontLit: C.creamLit, side: C.amberDeep, roof: C.creamLit, window: C.navy, dark: C.navy, spray: C.sand },
  dim: { front: '#24365a', frontLit: '#2f4470', side: '#142443', roof: C.slate, window: C.amber, dark: C.ink, spray: C.navy },
};
// One flat-roofed house. (x,y) bottom left of the front. light: 1 = front lit and right side dark, -1 = mirrored.
export function house(x, y, w, h, { t = TOWN.moon, dp = w * .4, light = 1, win = 1, door = 0, dome = 0, lit = false, seed = 1 } = {}) {
  const r = rng(seed), f = lit ? t.frontLit : t.front, o = [], sx = light > 0 ? x + w : x, s = light, up = dp * .22;
  o.push(poly([{ x: sx, y: y - h }, { x: sx + s * dp, y: y - h - up }, { x: sx + s * dp, y: y - up }, { x: sx, y }], t.side));
  o.push(R(x, y - h, x + w, y, f), stipple([{ x, y: y - h }, { x: x + w, y: y - h }, { x: x + w, y }, { x, y }], t.spray, [0, y + h * .1, 0, y - h * .8], { k: .75 }));
  o.push(poly([{ x: x - 1, y: y - h - 4 }, { x: x + w + 1, y: y - h - 4 }, { x: x + w + 1, y: y - h + 2 }, { x: x - 1, y: y - h + 2 }], t.roof));
  o.push(poly([{ x: sx, y: y - h - 4 }, { x: sx + s * dp, y: y - h - up - 4 }, { x: sx + s * dp, y: y - h - up }, { x: sx, y: y - h + 1 }], f));
  if (dome) o.push(poly([{ x: x + w * .14, y: y - h - 3 }, { x: x + w * .22, y: y - h - w * .3, sm: 1 }, { x: x + w * .5, y: y - h - w * .42, sm: 1 }, { x: x + w * .78, y: y - h - w * .3, sm: 1 }, { x: x + w * .86, y: y - h - 3 }], t.roof), stipple([{ x: x + w * .5, y: y - h - w * .42 }, { x: x + w * .78, y: y - h - w * .3, sm: 1 }, { x: x + w * .86, y: y - h - 3 }, { x: x + w * .3, y: y - h - 3 }], t.side, [x + w * .86, y - h, x + w * .4, y - h - w * .3], { k: .9 }));
  const ww = Math.max(4, w * .11), wh = ww * 1.7; for (let i = 0; i < win; i++) { const wx = x + w * (i + .7 + r() * .3) / (win + .6) - ww / 2, wy = y - h * (.62 + r() * .12), on = r() < .62; o.push(R(wx, wy - wh / 2, wx + ww, wy + wh / 2, on ? t.window : t.dark)); if (on && t.window !== t.dark) o.push(R(wx, wy - wh / 2, wx + ww * .25, wy + wh / 2, t.side)); }
  if (door) { const dw = w * .24, dx = x + w * (door > 0 ? .56 : .16), dh = Math.min(h * .55, dw * 2); o.push(poly([{ x: dx, y }, { x: dx, y: y - dh + dw / 2 }, { x: dx + dw * .2, y: y - dh + dw * .12, sm: 1 }, { x: dx + dw / 2, y: y - dh, sm: 1 }, { x: dx + dw * .8, y: y - dh + dw * .12, sm: 1 }, { x: dx + dw, y: y - dh + dw / 2 }, { x: dx + dw, y }], t.dark)); }
  return g('house', o);
}
// Bethlehem on its hill. (x,y) = bottom centre, w = width. Rows climb to the middle; change seed for another arrangement.
export function bethlehem({ x = 400, y = 500, w = 640, rows = 5, seed = 12, t = TOWN.moon, light = 1, trees = true, hill = C.navy, peak = .5 } = {}) {
  const r = rng(seed), o = [], u = w / 640;
  if (hill) o.push(poly([{ x: x - w * .62, y: y + 30 }, { x: x - w * .5, y: y - 6 * u }, { x: x + w * (peak - .7), y: y - rows * 36 * u }, { x: x + w * (peak - .3), y: y - rows * 37 * u }, { x: x + w * .5, y: y - 10 * u }, { x: x + w * .66, y: y + 30 }], hill));
  for (let k = rows - 1; k >= 0; k--) { const f = k / rows, span = w * (1 - f * .72), cx = x + (peak - .5) * w * f, by = y - k * 40 * u; let px = cx - span / 2; const right = cx + span / 2;
    const cells = []; while (px < right) { const hw = (54 + r() * 46) * u * (1 - f * .3); cells.push([px, hw, (46 + r() * 34) * u * (1 - f * .2), r(), Math.floor(r() * 1e6)]); px += hw * (1.12 + r() * .34); }
    for (const [hx, hw, hh, b, sd] of light > 0 ? cells.reverse() : cells) { const mid = Math.abs(hx + hw / 2 - cx) / (span / 2), lift = (1 - mid) * 26 * u;
      if (trees && b > .82) o.push(cypress(hx + hw * .1, by - lift - hh * .4, 92 * u, { lit: null || C.navyMid, light: -light }));
      o.push(house(hx, by - lift, hw, hh + (b > .9 ? 26 * u : 0), { t, light, win: hw > 70 * u ? 2 : 1, door: k === 0 || b < .3 ? (b < .15 ? -1 : 1) : 0, dome: b > .44 && b < .52, lit: b < .3, dp: hw * .42, seed: sd })); } }
  return g('Bethlehem', o);
}
// Small far-off town: silhouettes with a few lit windows
export const farTown = ({ x = 1200, y = 480, w = 300, seed = 3, t = TOWN.dim } = {}) => bethlehem({ x, y, w, rows: 4, seed, t, hill: null, trees: true });

// ---- stone. Joints between blocks, broken and uneven, inside x0..x1, y0..y1; skip(x,y) leaves gaps (for arches).
export function joints(x0, y0, x1, y1, { tint = [C.stone, C.cream], row = 62, len = 120, color = C.rust, w = 2.2, seed = 9, slope = 0, skip = () => false, op = .8 } = {}) {
  const r = rng(seed), o = []; let k = 0;
  for (let y = y0 + row * .8; y < y1 + Math.abs(slope * (x1 - x0)); y += row, k++) { const Y = x => y + (x - x0) * slope; let x = x0;
    while (x < x1) { const L = len * (.55 + r() * .6), e = Math.min(x1, x + L), j = () => (r() - .5) * 3; const m = (x + e) / 2, a = Y(x), b = Y(e), tv = r();
      if (tint && tv > .72 && !skip(m, b - row / 2) && !skip(x + 6, a - row / 2) && !skip(e - 6, b - row / 2)) o.push(poly([{ x: x + 2, y: a - row + 2 }, { x: e - 2, y: b - row + 2 }, { x: e - 2, y: b - 2 }, { x: x + 2, y: a - 2 }], tint[tv > .87 ? 1 : 0], { op: .38 }));
      if (tv < .07 && !skip(m, b - row / 2)) o.push(line([{ x: m, y: b }, { x: m + 9, y: b - row * .3 }, { x: m - 3, y: b - row * .55 }, { x: m + 6, y: b - row * .8 }], color, w * .7));
      if (!skip(m, Y(m)) && r() > .1) o.push(line([{ x, y: a + j() }, { x: m, y: Y(m) + j() }, { x: e, y: b + j() }], color, w * (.6 + r() * .7)));
      if (!skip(e, b - row / 2) && e < x1) o.push(line([{ x: e + j(), y: b - row }, { x: e + j(), y: b }], color, w * (.5 + r() * .7))); x = e; } }
  return g('stone joints', o, `opacity="${op}"`);
}
const arcPts = (cx, y, rx, ry, n = 16, a0 = 180, a1 = 360) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return { x: cx + rx * Math.cos(a), y: y + ry * Math.sin(a), sm: i > 0 && i < n }; });
// A wall with an arched opening. Draw .back, then whatever is inside, then .front.
// x = centre of the arch, y = floor, w = opening width, h = opening height; wall = outline points of the wall; reveal = thickness seen on the light side.
export function arch({ x = 836, y = 760, w = 640, h = 520, ring = 46, reveal = 46, side = -1, wall = null, stone = C.sand, stoneLit = C.cream, inside = C.amber, dark = C.navy, joint = C.rust, wallSpray = C.stoneDark, seed = 5, glowAt = null } = {}) {
  const rx = w / 2, spring = y - h + rx, open = [{ x: x - rx, y: y + 1 }, ...arcPts(x, spring, rx, rx), { x: x + rx, y: y + 1 }];
  const inner = [{ x: x - rx + (side < 0 ? reveal : 0), y: y + 1 }, ...arcPts(x + (side < 0 ? reveal / 2 : -reveal / 2), spring + reveal * .35, rx - reveal / 2, rx - reveal / 2), { x: x + rx - (side > 0 ? reveal : 0), y: y + 1 }];
  const outline = wall ? parse(wall) : [{ x: -30, y: -30 }, { x: W + 30, y: -30 }, { x: W + 30, y: y + 1 }, { x: -30, y: y + 1 }];
  const vous = Array.from({ length: 13 }, (_, i) => { const a = (180 + 180 * i / 12) * Math.PI / 180; return line([{ x: x + rx * Math.cos(a), y: spring + rx * Math.sin(a) }, { x: x + (rx + ring) * Math.cos(a), y: spring + (rx + ring) * Math.sin(a) }], joint, 2.4); });
  const ringP = [{ x: x - rx - ring, y: y + 1 }, ...arcPts(x, spring, rx + ring, rx + ring), { x: x + rx + ring, y: y + 1 }, { x: x + rx, y: y + 1 }, ...arcPts(x, spring, rx, rx).reverse(), { x: x - rx, y: y + 1 }];
  const xs = outline.map(p => p.x), ys = outline.map(p => p.y), bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const skip = (px, py) => Math.hypot(px - x, Math.min(0, py - spring)) < rx + ring + 6 && Math.abs(px - x) < rx + ring + 6 || !within(outline, px, py);
  return { back: g('arch interior', [poly(open, inside), glowAt ? glow(glowAt[0], glowAt[1], glowAt[2] || w * .6, C.amberLit, 1) : '']),
    front: g('arch wall', [`<path data-name="wall" d="${d(outline)}${d(open)}" fill="${stone}" fill-rule="evenodd"/>`, `<path data-name="reveal" d="${d(open)}${d(inner)}" fill="${dark}" fill-rule="evenodd"/>`,
      (() => { const s = stipple([{ x: bx[0], y: bx[1] }, { x: bx[2], y: bx[1] }, { x: bx[2], y: bx[3] }, { x: bx[0], y: bx[3] }], wallSpray, [side < 0 ? bx[2] : bx[0], bx[1], x, y], { k: .8 }); const id = 'cl' + Math.round(x) + '_' + Math.round(y) + '_' + Math.round(w); return `<clipPath id="${id}"><path d="${d(outline)}${d(open)}" clip-rule="evenodd"/></clipPath><g clip-path="url(#${id})">${s}${joints(bx[0], bx[1], bx[2], bx[3], { color: joint, seed, skip })}</g>`; })(),
      poly(ringP, stoneLit), stipple(ringP, stone, [side < 0 ? x + rx + ring : x - rx - ring, y - h, x, y - h * .4], { k: 1 }), ...vous, ...[0, 1, 2].flatMap(i => { const yy = spring + (y - spring) * (i + .5) / 3; return [line([{ x: x - rx - ring, y: yy }, { x: x - rx, y: yy }], joint, 2.4), line([{ x: x + rx, y: yy + 14 }, { x: x + rx + ring, y: yy + 14 }], joint, 2.4)]; })]) };
}
function within(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > y) !== (P[j].y > y) && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; }

// Timber roof and post of the stable, fitted inside a box
export const beams = ({ x0, y0, x1, y1, floor, color = C.rust, lit = C.amberDeep, post = .35 }) => { const w = x1 - x0, h = y1 - y0, X = u => x0 + u * w, Y = v => y0 + v * h, P = a => a.map(([u, v]) => ({ x: X(u), y: Y(v) })), px = X(post);
  return g('stable timbers', [poly(P([[0, .52], [1, .3], [1, .4], [0, .64]]), color), poly(P([[0, .52], [1, .3], [1, .33], [0, .555]]), lit), poly(P([[.1, 1], [.72, .02], [.78, .02], [.17, 1]]), color), poly(P([[.45, .5], [.98, .86], [.98, .95], [.42, .56]]), color),
    poly([{ x: px, y: Y(.5) }, { x: px + w * .055, y: Y(.49) }, { x: px + w * .055, y: floor }, { x: px, y: floor }], color), poly([{ x: px + w * .038, y: Y(.49) }, { x: px + w * .055, y: Y(.49) }, { x: px + w * .055, y: floor }, { x: px + w * .038, y: floor }], lit),
    poly([{ x: px + w * .05, y: Y(1.25) }, { x: px + w * .2, y: Y(.5) }, { x: px + w * .235, y: Y(.5) }, { x: px + w * .055, y: Y(1.4) }], color), poly([{ x: px + w * .005, y: Y(1.25) }, { x: px - w * .13, y: Y(.6) }, { x: px - w * .165, y: Y(.6) }, { x: px, y: Y(1.4) }], color)]); };
// Paved ground in perspective from horizon-side y0 down to y1; vanishing point vx.
export function paving({ y0 = 760, y1 = H + 20, vx = 836, vy = 420, rows = 6, cols = 15, color = C.sand, lit = C.cream, joint = C.navy, seed = 6, base = C.navy, k = .8 } = {}) {
  const r = rng(seed), o = [R(-30, y0, W + 30, y1, base)], ys = Array.from({ length: rows + 1 }, (_, i) => y0 + (y1 - y0) * Math.pow(i / rows, 1.5));
  for (let i = 0; i < rows; i++) { const a = ys[i], b = ys[i + 1], X = (u, y) => vx + u * (y - vy) / (y0 - vy), n = cols, off = r(); const span = W / 2 + Math.abs(vx - W / 2) + 80; let u = -span + off * 60;
    while (u < span) { const w = span * 2 / n * (.6 + r() * .8), g0 = 2 + i * .7, j = () => (r() - .5) * 4; const v = u + w;
      const p = [{ x: X(u, a) + g0 + j(), y: a + g0 * .6 }, { x: X(v, a) - g0 + j(), y: a + g0 * .6 + j() * .5 }, { x: X(v, b) - g0 + j(), y: b - g0 * .5 }, { x: X(u, b) + g0 + j(), y: b - g0 * .5 + j() * .5 }]; if (Math.max(...p.map(q => q.x)) > -20 && Math.min(...p.map(q => q.x)) < W + 20) o.push(poly(p, r() > .6 ? lit : color)); u = v; } }
  o.push(stipple([{ x: -30, y: y0 }, { x: W + 30, y: y0 }, { x: W + 30, y: y1 }, { x: -30, y: y1 }], joint, [0, y1, 0, y0 - 40], { k }));
  return g('paving', o);
}
// The garden tomb: rock face with a low doorway, and the great round stone. open 0..1 rolls it aside. light: beam pouring out.
export function tomb({ x = 900, y = 760, s = 1, open = 1, light = true, rockC = C.stoneDark, rockLit = C.sand, rockCream = C.cream, dark = C.navy, side = -1 } = {}) {
  const P = q => parse(q).map(p => ({ x: x - side * -1 * p.x * s, y: y + p.y * s, sm: p.sm })); // drawn with the light from the left
  const door = '-80,0 -84,-150 -70,-196~ -40,-222~ 0,-230~ 40,-222~ 70,-196~ 84,-150 80,0', sx = open * 196;
  const stone = q => parse(q).map(p => ({ x: x - side * -1 * (p.x + sx) * s, y: y + p.y * s, sm: p.sm }));
  const circ = (r, cx = 0, cy = -118, k = .94) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return `${(cx + Math.cos(a) * r * k * (1 + (i % 3 - 1) * .012)).toFixed(1)},${(cy + Math.sin(a) * r * (1 + (i % 4 - 1.5) * .008)).toFixed(1)}~`; }).join(' ');
  return g('tomb', [
    poly(P('-620,40 -600,-120 -520,-250 -430,-300 -330,-420 -200,-470 -60,-500 110,-480 250,-430 330,-330 460,-280 540,-150 640,-90 660,40'), rockC), poly(P('-330,-420 -290,-520 -170,-590 -40,-560 60,-600 170,-560 210,-470 250,-430 110,-480 -60,-500'), '#332d3b'), poly(P('-330,-420 -290,-520 -170,-590 -110,-520 -160,-482 -200,-470'), rockLit), poly(P('-40,-560 60,-600 170,-560 110,-540 80,-488 110,-480 -60,-500 -20,-530'), rockC),
    poly(P('-600,-120 -520,-250 -430,-300 -330,-420 -200,-470 -240,-380 -330,-310 -360,-210 -470,-140 -500,30 -620,40'), rockLit), poly(P('-330,-420 -200,-470 -60,-500 110,-480 40,-440 -120,-420 -240,-380'), rockCream), poly(P('-240,-380 -120,-420 40,-440 -20,-340 -140,-290 -170,-120 -190,30 -300,30 -290,-160'), rockLit),
    poly(P('110,-480 250,-430 330,-330 260,-350 170,-400 40,-440'), rockLit), poly(P('330,-330 460,-280 540,-150 440,-220 350,-250'), rockLit), poly(P('250,-430 330,-330 350,-250 300,-140 330,20 660,40 640,-90 540,-150 460,-280'), dark, { op: .55 }),
    stipple(P('-620,40 -600,-120 -430,-300 -200,-470 110,-480 330,-330 540,-150 660,40'), dark, [x, y + 60 * s, x, y - 330 * s], { k: .95 }),
    poly(P('-104,2 -108,-156 -90,-214~ -50,-248~ 0,-258~ 50,-248~ 90,-214~ 108,-156 104,2'), rockCream), poly(P('0,-258~ 50,-248~ 90,-214~ 108,-156 104,2 80,2 84,-150 70,-196~ 40,-222~ 0,-230~'), rockLit), poly(P(door), light ? C.amber : dark),
    light ? [stipple(P(door), C.creamLit, [x, y - 40 * s, x, y - 250 * s], { k: 1.2 }), poly(P('-80,0 -84,-150 -70,-196~ -40,-222~ -48,-180 -54,0'), C.amberDeep), glow(x, y - 110 * s, 330 * s, C.amber, .7)] : poly(P('-80,0 -84,-150 -70,-196~ -40,-222~ 0,-230~ -30,-190 -44,-140 -40,0'), C.navyMid),
    poly(P(`-110,2 ${sx + 150},2 ${sx + 164},18 -124,18`), rockLit), poly(P(`-124,18 ${sx + 164},18 ${sx + 168},30 -128,30`), dark),
    poly(stone(circ(122, 16)), dark), poly(stone(circ(122)), rockLit), poly(stone('-84,-196~ -40,-228~ 10,-238~ 60,-222~ 20,-212~ -30,-200~ -66,-160~ -84,-100~ -112,-110~'), rockCream), stipple(stone(circ(122)), dark, [x + (sx + 100) * s * -side * -1, y - 30 * s, x + (sx - 60) * s * -side * -1, y - 190 * s], { k: 1 }),
  ]);
}

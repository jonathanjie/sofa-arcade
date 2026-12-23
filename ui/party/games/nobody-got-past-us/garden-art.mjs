/** What moves in the garden's close-ups: ropes that sag and pull tight, bells that swing, dust, and one canvas behind the buttons. */
import { localPoint } from '../bethlehem-dossier/turn.mjs';
import { chime, SWING_MS } from './sounds.mjs';

const TAU = Math.PI * 2;
export const HAND = '"NC Hand", Georgia, serif';
export const CARVED = '"NC Carved", Georgia, serif';
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => 1 - (1 - t) ** 3;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const buzz = pattern => { try { navigator.vibrate?.(pattern); } catch { /* Not every phone can. */ } };

/** One canvas behind a whole panel. `draw(ctx, size, seconds, now)` runs every frame, and `sized(size)` first and after each change. */
export function mountCanvas(body, { draw, sized }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gp-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const size = { w: 0, h: 0, ratio: 1 };
  let frame;
  let last = performance.now();
  function measure() {
    const [w, h, ratio] = [canvas.clientWidth, canvas.clientHeight, clamp(devicePixelRatio || 1, 1, 2)];
    if (!w || (w === size.w && h === size.h && ratio === size.ratio)) return;
    Object.assign(size, { w, h, ratio });
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    sized?.(size);
  }
  function loop(now) {
    frame = requestAnimationFrame(loop);
    measure();
    if (!size.w) return;
    const seconds = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    ctx.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    draw(ctx, size, seconds, now);
  }
  frame = requestAnimationFrame(loop);
  return { canvas, size, point: event => localPoint(event, canvas), dispose: () => cancelAnimationFrame(frame) };
}
/** Where an element of the panel lies on that canvas. */
export function boxIn(node) {
  let [x, y] = [0, 0];
  for (let at = node; at && !at.matches('.nc-panel'); at = at.offsetParent) { x += at.offsetLeft; y += at.offsetTop; }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight, cx: x + node.offsetWidth / 2, cy: y + node.offsetHeight / 2 };
}

/* Ropes. */

const LINKS = 16;
export function makeRope(knots) {
  return { knots, points: null, long: 1, a: [0, 0], b: [0, 0], shake: 0 };
}
/** Both ends are held, at `a` and `b`. An end that is null hangs. */
export function moveRope(rope, a, b, long, seconds, { gravity = 1500, shake = 0, floor = Infinity } = {}) {
  const [from, to] = [a ?? b, b ?? a];
  rope.points ??= Array.from({ length: LINKS + 1 }, (_, n) => { const t = n / LINKS; const x = mix(from[0], to[0], t); const y = mix(from[1], to[1], t); return { x, y, px: x, py: y }; });
  rope.long = mix(rope.long < 2 ? long : rope.long, long, Math.min(1, seconds * 14));
  const { points } = rope;
  const link = rope.long / LINKS;
  const dt = Math.min(seconds, 1 / 30);
  for (const point of points) {
    const [vx, vy] = [(point.x - point.px) * 0.94, (point.y - point.py) * 0.94];
    point.px = point.x;
    point.py = point.y;
    point.x += vx + (shake ? (Math.random() - 0.5) * shake : 0);
    point.y += vy + gravity * dt * dt + (shake ? (Math.random() - 0.5) * shake : 0);
  }
  const pin = () => {
    if (a) Object.assign(points[0], { x: a[0], y: a[1] });
    if (b) Object.assign(points[LINKS], { x: b[0], y: b[1] });
  };
  for (let pass = 0; pass < 24; pass++) {
    pin();
    for (let n = 0; n < LINKS; n++) {
      const [p, q] = [points[n], points[n + 1]];
      const [dx, dy] = [q.x - p.x, q.y - p.y];
      const d = Math.hypot(dx, dy) || 0.001;
      // A rope pulls but never pushes.
      if (d <= link) continue;
      const by = (d - link) / d / 2;
      p.x += dx * by; p.y += dy * by; q.x -= dx * by; q.y -= dy * by;
    }
  }
  pin();
  for (const point of points) if (point.y > floor) { point.y = floor; point.px = mix(point.px, point.x, 0.6); }
}
const along = (points, t) => { const at = clamp(t, 0, 1) * LINKS; const n = Math.min(LINKS - 1, Math.floor(at)); const f = at - n; const [p, q] = [points[n], points[n + 1]]; return [mix(p.x, q.x, f), mix(p.y, q.y, f), Math.atan2(q.y - p.y, q.x - p.x)]; };
export const middle = rope => (rope.points ? along(rope.points, 0.5) : null);
export const nearRope = (rope, x, y) => (rope.points ? Math.min(...rope.points.map(point => Math.hypot(point.x - x, point.y - y))) : Infinity);

export function drawRope(ctx, rope, thick, { lit = 0, dim = 0 } = {}) {
  const { points, knots } = rope;
  if (!points) return;
  const path = new Path2D();
  path.moveTo(points[0].x, points[0].y);
  for (let n = 1; n < LINKS; n++) path.quadraticCurveTo(points[n].x, points[n].y, (points[n].x + points[n + 1].x) / 2, (points[n].y + points[n + 1].y) / 2);
  path.lineTo(points[LINKS].x, points[LINKS].y);
  const line = (width, colour, dash = []) => { ctx.setLineDash(dash); ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.stroke(path); };
  ctx.save();
  ctx.globalAlpha = 1 - dim;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.translate(thick * 0.45, thick * 0.75);
  line(thick * 1.15, '#02040a80');
  ctx.translate(-thick * 0.45, -thick * 0.75);
  if (lit) line(thick * 2.2, `rgba(255, 201, 92, ${0.5 * lit})`);
  line(thick * 1.25, '#2b1a0d');
  line(thick, lit ? '#d9a55c' : '#a97c48');
  ctx.lineCap = 'butt';
  ctx.setLineDash([]);
  // The strands: short strokes across the rope, all leaning the same way.
  const strands = Math.max(6, Math.round(rope.long / (thick * 0.62)));
  for (const [width, colour, off] of [[0.2, '#4a2e16b0', 0], [0.17, lit ? '#ffe0a0' : '#dcb783', 0.42]]) {
    ctx.lineWidth = thick * width;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    for (let n = 0; n < strands; n++) {
      const [x, y, angle] = along(points, (n + 0.5 + off) / strands);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const [u, v] = [thick * 0.26, thick * (off ? 0.3 : 0.42)];
      ctx.moveTo(x - u * c + v * s, y - u * s - v * c);
      ctx.lineTo(x + u * c - v * s, y + u * s + v * c);
    }
    ctx.stroke();
  }
  for (let n = 0; n < knots; n++) {
    const [x, y, angle] = along(points, (n + 1) / (knots + 1));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const r = thick * 1.02;
    ctx.fillStyle = '#02040a70';
    ctx.beginPath(); ctx.ellipse(thick * 0.3, thick * 0.6, r * 1.15, r * 1.05, 0, 0, TAU); ctx.fill();
    const ball = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.2);
    ball.addColorStop(0, '#ffe2a6'); ball.addColorStop(0.5, '#c5945a'); ball.addColorStop(1, '#5a3a1c');
    ctx.fillStyle = ball; ctx.strokeStyle = '#2b1a0d'; ctx.lineWidth = thick * 0.18;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.12, r, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.lineWidth = thick * 0.16; ctx.strokeStyle = '#5a3a1cc0';
    ctx.beginPath(); ctx.arc(-r * 0.9, 0, r * 1.05, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.2, -r * 0.9, r * 1.05, 0.6, 2.2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** An iron ring stapled to the stone. `state` is '', 'near', 'taken' or 'rust'. */
export function drawRing(ctx, x, y, r, words, { state = '', pulse = 0, shake = 0, over = false } = {}) {
  ctx.save();
  ctx.translate(x + shake, y);
  if (state === 'near') {
    const halo = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * (over ? 2.4 : 1.95));
    halo.addColorStop(0, `rgba(255, 196, 82, ${0.75 + 0.25 * pulse})`); halo.addColorStop(1, 'rgba(255, 176, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, r * 2.4, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#05080fb0';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, TAU); ctx.fill();
  const rust = state === 'rust';
  const [start, end] = rust ? [-0.55, 4.6] : [0, TAU];
  const arc = (width, colour, dx = 0, dy = 0) => { ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.beginPath(); ctx.arc(dx, dy, r, start, end); ctx.stroke(); };
  ctx.lineCap = 'butt';
  arc(r * 0.42, '#02040a90', r * 0.12, r * 0.22);
  arc(r * 0.42, rust ? '#2e120a' : state === 'near' ? '#5e3a08' : '#0d1119');
  const metal = ctx.createLinearGradient(-r, -r, r, r);
  if (rust) { metal.addColorStop(0, '#b5613a'); metal.addColorStop(0.5, '#7c3a20'); metal.addColorStop(1, '#4c2114'); }
  else if (state === 'near') { metal.addColorStop(0, '#fff0b8'); metal.addColorStop(0.5, '#f0b03c'); metal.addColorStop(1, '#a8701c'); }
  else { metal.addColorStop(0, '#b9c4d6'); metal.addColorStop(0.45, '#5d687c'); metal.addColorStop(1, '#272e3c'); }
  arc(r * 0.3, metal);
  if (rust) {
    ctx.fillStyle = '#9a4a28';
    for (const [a, d, s] of [[-0.8, 1.06, 0.1], [-1.15, 0.95, 0.07], [-1.45, 1.1, 0.09], [-1.0, 1.3, 0.05], [2.2, 1.32, 0.05]]) { ctx.beginPath(); ctx.arc(Math.cos(a) * r * d, Math.sin(a) * r * d, r * s, 0, TAU); ctx.fill(); }
  } else {
    ctx.lineWidth = r * 0.08; ctx.strokeStyle = '#ffffffa0';
    ctx.beginPath(); ctx.arc(0, 0, r * 1.02, -2.7, -1.6); ctx.stroke();
  }
  if (rust) {
    const d = r * 0.3;
    ctx.lineCap = 'round'; ctx.lineWidth = r * 0.17; ctx.strokeStyle = '#d99a78';
    ctx.beginPath(); ctx.moveTo(-d, -d); ctx.lineTo(d, d); ctx.moveTo(d, -d); ctx.lineTo(-d, d); ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.fillStyle = state === 'near' ? '#ffe9b4' : '#f4e7ce';
  ctx.font = `700 ${Math.max(14, Math.round(r * 1.12))}px ${HAND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(words, 0, r * 0.04);
  ctx.restore();
}

/* Bells. */

/** A weight on a string. It swings at the speed of its note, so nobody needs to hear it. */
export function makeSwing(note) {
  return { note, angle: 0, speed: 0, held: null, rings: 0, wait: 0, clap: 0 };
}
export function ringSwing(swing) {
  const omega = TAU / (SWING_MS[swing.note] / 1000);
  swing.speed = (swing.speed < 0 ? -1 : 1) * omega * 0.46;
  swing.rings = 3;
  swing.wait = SWING_MS[swing.note] / 1000;
  swing.hit = 1;
  chime(swing.note);
}
export function moveSwing(swing, seconds) {
  const omega = TAU / (SWING_MS[swing.note] / 1000);
  swing.hit = Math.max(0, (swing.hit ?? 0) - seconds * 2.4);
  if (swing.held !== null) {
    const before = swing.speed;
    const next = mix(swing.angle, swing.held, Math.min(1, seconds * 18));
    swing.speed = (next - swing.angle) / Math.max(seconds, 0.004);
    swing.angle = next;
    // Shaken by hand, it rings each time it turns round.
    swing.still = Math.max(0, (swing.still ?? 0) - seconds);
    if (before * swing.speed < 0 && Math.abs(before) > 0.6 && !swing.still) { swing.still = 0.28; swing.hit = 1; chime(swing.note); }
  } else {
    const steps = Math.max(1, Math.ceil(seconds * omega * 6));
    for (let n = 0; n < steps; n++) { const dt = seconds / steps; swing.speed += (-omega * omega * swing.angle - swing.speed * 0.32) * dt; swing.angle += swing.speed * dt; }
    if (swing.rings && (swing.wait -= seconds) <= 0) { swing.rings--; swing.wait += SWING_MS[swing.note] / 1000; if (swing.rings) { swing.hit = 0.7; chime(swing.note); } }
  }
  swing.clap = mix(swing.clap, -swing.speed / omega * 0.9 + swing.angle, Math.min(1, seconds * 16));
}
/** Hangs from `x, y`. `size` is its whole height with the strap. */
export function drawBell(ctx, x, y, size, swing, { ghost = false, glow = 0 } = {}) {
  const s = size / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing?.angle ?? 0);
  ctx.scale(s, s);
  const shape = new Path2D('M0 20C13 20 19 27 21 40C23 58 27 70 37 78C40 81 39 86 35 87H-35C-39 86-40 81-37 78C-27 70-23 58-21 40C-19 27-13 20 0 20Z');
  if (ghost) {
    ctx.setLineDash([5, 5]); ctx.lineWidth = 2.4; ctx.strokeStyle = '#f4e7ce70';
    ctx.stroke(shape); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 20); ctx.stroke();
    ctx.restore();
    return;
  }
  if (glow) { ctx.shadowColor = '#ffc95c'; ctx.shadowBlur = 34 * glow * s; }
  ctx.lineWidth = 6; ctx.strokeStyle = '#5a3a1c'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 14); ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = '#8a5a20'; ctx.beginPath(); ctx.arc(0, 16, 7, 0, TAU); ctx.stroke();
  // The tongue hangs behind the mouth and arrives late.
  ctx.save();
  ctx.translate(0, 40);
  ctx.rotate(clamp((swing?.clap ?? 0) - (swing?.angle ?? 0), -0.45, 0.45));
  ctx.lineWidth = 4; ctx.strokeStyle = '#30200f'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 50); ctx.stroke();
  ctx.fillStyle = '#4a3216'; ctx.beginPath(); ctx.arc(0, 53, 8, 0, TAU); ctx.fill();
  ctx.restore();
  const metal = ctx.createLinearGradient(-36, 0, 36, 0);
  for (const [at, colour] of [[0, '#4a2c0e'], [0.2, '#b87a2c'], [0.34, '#ffe2a0'], [0.46, '#d1923a'], [0.75, '#8a5a20'], [1, '#3a220a']]) metal.addColorStop(at, colour);
  ctx.fillStyle = metal; ctx.fill(shape);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2; ctx.strokeStyle = '#2a1706'; ctx.stroke(shape);
  ctx.save();
  ctx.clip(shape);
  for (const [at, colour, width] of [[45, '#3a220a90', 2.4], [48, '#ffe9b460', 1.4], [70, '#3a220a90', 2.4], [73, '#ffe9b460', 1.4], [82, '#ffe9b450', 2]]) { ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.beginPath(); ctx.ellipse(0, at - 6, 42, 8, 0, 0, Math.PI); ctx.stroke(); }
  ctx.restore();
  ctx.restore();
}
/** The post’s own note: a bar of iron on a cord. */
export function drawBar(ctx, x, y, size, swing) {
  const s = size / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing?.angle ?? 0);
  ctx.scale(s, s);
  ctx.lineWidth = 3; ctx.strokeStyle = '#8a6a44'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, 26); ctx.moveTo(0, 0); ctx.lineTo(7, 26); ctx.stroke();
  const iron = ctx.createLinearGradient(-13, 0, 13, 0);
  for (const [at, colour] of [[0, '#1c222e'], [0.3, '#cfd9ea'], [0.5, '#7c889e'], [1, '#1c222e']]) iron.addColorStop(at, colour);
  ctx.fillStyle = iron; ctx.strokeStyle = '#0a0e16'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-12, 24, 24, 66, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0a0e16'; ctx.beginPath(); ctx.arc(-7, 30, 2.6, 0, TAU); ctx.arc(7, 30, 2.6, 0, TAU); ctx.fill();
  ctx.restore();
}
/** Rings in the air round something that has just sounded. */
export function drawWaves(ctx, x, y, r, swing) {
  const hit = swing?.hit ?? 0;
  if (!hit) return;
  ctx.save();
  ctx.lineWidth = 3;
  for (const n of [0, 1]) { ctx.strokeStyle = `rgba(255, 214, 130, ${hit * (0.8 - n * 0.3)})`; for (const side of [0, Math.PI]) { ctx.beginPath(); ctx.arc(x, y, r * (1 + (1 - hit) * 0.5 + n * 0.28), side - 0.6, side + 0.6); ctx.stroke(); } }
  ctx.restore();
}

/* Dust, chips and sparks. */

export function makeDust() {
  let bits = [];
  return {
    burst(x, y, count, { colours = ['#cfd3da', '#8d929c'], speed = 120, up = 60, life = 0.8, size = 2.4 } = {}) {
      if (calm()) return;
      for (let n = 0; n < count; n++) {
        const a = Math.random() * TAU; const v = speed * (0.3 + Math.random() * 0.7);
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, left: life * (0.5 + Math.random() * 0.5), life, size: size * (0.5 + Math.random()), colour: colours[n % colours.length] });
      }
      bits = bits.slice(-160);
    },
    draw(ctx, seconds) {
      for (const bit of bits) {
        bit.vy += 420 * seconds; bit.x += bit.vx * seconds; bit.y += bit.vy * seconds; bit.left -= seconds;
        ctx.globalAlpha = clamp(bit.left / bit.life * 2, 0, 1); ctx.fillStyle = bit.colour;
        ctx.fillRect(bit.x - bit.size / 2, bit.y - bit.size / 2, bit.size, bit.size);
      }
      ctx.globalAlpha = 1;
      bits = bits.filter(({ left }) => left > 0);
    },
  };
}
/** A few tongues of fire. `lean` bends them, and `size` is how tall they stand. */
export function drawFlame(ctx, x, y, size, now, { lean = 0, strength = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, -size * 0.4, 0, 0, -size * 0.4, size * 1.7);
  halo.addColorStop(0, `rgba(255, 170, 70, ${0.42 * strength})`); halo.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = halo; ctx.fillRect(-size * 2, -size * 2.4, size * 4, size * 4);
  ctx.globalCompositeOperation = 'source-over';
  for (const [wide, tall, colour, rate] of [[0.34, 1, '#d8501c', 1], [0.26, 0.78, '#ff9a2e', 1.3], [0.15, 0.5, '#ffe9a0', 1.7]]) {
    const sway = Math.sin(now / 130 * rate) * 0.1 + Math.sin(now / 67 * rate) * 0.05;
    const h = size * tall * strength * (0.92 + 0.08 * Math.sin(now / 90 * rate));
    const w = size * wide * (0.7 + 0.3 * strength);
    const tip = (sway + lean) * h;
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-w * 1.5, -h * 0.12, -w * 0.9 + tip * 0.3, -h * 0.6, tip, -h);
    ctx.bezierCurveTo(w * 0.8 + tip * 0.4, -h * 0.55, w * 1.5, -h * 0.14, 0, 0);
    ctx.fill();
  }
  ctx.restore();
}

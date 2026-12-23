/** Stone, wax and wood for the phone's close-ups. A picture is a height for every pixel, so what is cut into it catches the light. */

const TILE = 256;
let tile;
/** Rough ground that repeats without a seam, the same on every device. From 0 to 1. */
function grain() {
  if (tile) return tile;
  tile = new Float32Array(TILE * TILE);
  let total = 0;
  let seed = 977;
  const random = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };
  for (const [cells, weight] of [[4, 1], [9, 0.8], [21, 0.55], [50, 0.42], [110, 0.3]]) {
    const dots = Float32Array.from({ length: cells * cells }, random);
    total += weight;
    for (let y = 0; y < TILE; y++) {
      const v = y / TILE * cells; const y0 = Math.floor(v); const fy = v - y0; const sy = fy * fy * (3 - 2 * fy);
      const top = y0 * cells; const low = (y0 + 1) % cells * cells;
      for (let x = 0; x < TILE; x++) {
        const u = x / TILE * cells; const x0 = Math.floor(u); const fx = u - x0; const sx = fx * fx * (3 - 2 * fx); const x1 = (x0 + 1) % cells;
        const a = dots[top + x0] + (dots[top + x1] - dots[top + x0]) * sx;
        const b = dots[low + x0] + (dots[low + x1] - dots[low + x0]) * sx;
        tile[y * TILE + x] += (a + (b - a) * sy) * weight;
      }
    }
  }
  for (let i = 0; i < tile.length; i++) tile[i] /= total;
  return tile;
}
const read = (x, y) => grain()[((y | 0) & 255) * TILE + ((x | 0) & 255)];

/** A quick blur, across and then down. */
function soften(values, width, height, radius) {
  const r = Math.max(1, Math.round(radius));
  const out = new Float32Array(values.length);
  const pass = (from, to, count, lines, step, stride) => {
    for (let line = 0; line < lines; line++) {
      const start = line * stride;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += from[start + Math.max(0, Math.min(count - 1, k)) * step];
      for (let i = 0; i < count; i++) {
        to[start + i * step] = sum / (2 * r + 1);
        sum += from[start + Math.min(count - 1, i + r + 1) * step] - from[start + Math.max(0, i - r) * step];
      }
    }
  };
  pass(values, out, width, height, 1, width);
  pass(out, values, height, width, width, 1);
  return values;
}

export function sheet(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/**
 * Cut a block. `shape(ctx)` fills its outline and `cuts(ctx)` draws whatever is carved, both in CSS pixels. `raised` turns cuts into ridges.
 * `rough` is how uneven it is, `stretch` pulls the grain out along one side, as in wood.
 */
export function carve(width, height, ratio, { shape, cuts, depth = 7, rough = 5, edge = 5, soft = 1.1, stretch = [1, 1], from = 0, raised = false }) {
  const canvas = sheet(width * ratio, height * ratio);
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const plane = draw => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = ctx.strokeStyle = '#fff';
    ctx.lineCap = ctx.lineJoin = 'round';
    draw(ctx);
    const { data } = ctx.getImageData(0, 0, w, h);
    const values = new Float32Array(w * h);
    for (let i = 0; i < values.length; i++) values[i] = data[i * 4 + 3] / 255;
    return values;
  };
  const alpha = plane(shape);
  const rim = soften(soften(alpha.slice(), w, h, edge * ratio), w, h, edge * ratio * 0.6);
  const cut = cuts ? soften(soften(plane(cuts), w, h, soft * ratio), w, h, soft * ratio * 0.7) : new Float32Array(w * h);
  const tall = new Float32Array(w * h);
  const step = 1 / ratio;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const u = x * step * stretch[0] + from; const v = y * step * stretch[1] + from * 0.7;
    tall[i] = (read(u * 1.1, v * 1.1) * 1.6 + read(u * 2.7 + 90, v * 2.7 + 31) * 0.5) * rough + rim[i] * edge * 2.2 + cut[i] * depth * (raised ? 1 : -1);
  }
  const nx = new Float32Array(w * h); const ny = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    nx[i] = (tall[y * w + Math.max(0, x - 1)] - tall[y * w + Math.min(w - 1, x + 1)]) * ratio * 0.5;
    ny[i] = (tall[Math.max(0, y - 1) * w + x] - tall[Math.min(h - 1, y + 1) * w + x]) * ratio * 0.5;
  }
  return { width: w, height: h, ratio, alpha, cut, nx, ny, stretch, from, canvas, ctx, image: ctx.createImageData(w, h) };
}

/**
 * Light a carved block and paint it on its own canvas. `moon` comes from far away. `lamp` is a warm flame at `[x, y, lift]` in CSS pixels.
 * `stain` is a second colour in patches, and `fill` is what lies in the cuts, and `full` how much of it.
 */
export function light(block, { tint, stain = tint, fill = null, full = 1.25, moon = [-0.55, -0.7, 0.75], moonColour = [0.86, 0.95, 1.15], ambient = 0.3, bright = 0.95, shine = 0, lamp = null, reach = 90, glow = 1.5 }) {
  const { width: w, height: h, ratio, alpha, cut, nx, ny, stretch, from, image: { data }, image, ctx, canvas } = block;
  const long = Math.hypot(...moon);
  const [mx, my, mz] = moon.map(value => value / long);
  const [ax, ay, az] = lamp ? [lamp[0] * ratio, lamp[1] * ratio, lamp[2] * ratio] : [0, 0, 0];
  const far = (reach * ratio) ** 2;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const o = i * 4;
    if (alpha[i] < 0.004) { data[o + 3] = 0; continue; }
    const size = 1 / Math.sqrt(nx[i] * nx[i] + ny[i] * ny[i] + 1);
    const lit = Math.max(0, (nx[i] * mx + ny[i] * my + mz) * size);
    const hollow = 1 - cut[i] * 0.42;
    const day = (ambient + bright * lit) * hollow;
    let r = day * moonColour[0]; let g = day * moonColour[1]; let b = day * moonColour[2];
    if (lamp) {
      const dx = ax - x; const dy = ay - y; const d2 = dx * dx + dy * dy;
      const warm = Math.max(0, (nx[i] * dx + ny[i] * dy + az) * size / Math.sqrt(d2 + az * az)) * glow * hollow / (1 + d2 / far);
      r += warm * 1.25; g += warm * 0.82; b += warm * 0.42;
    }
    const u = x / ratio * stretch[0] + from; const v = y / ratio * stretch[1] + from;
    const patch = Math.max(0, Math.min(1, (read(u * 0.7 + 40, v * 0.7 + 130) - 0.5) * 7));
    const speck = 0.72 + read(u * 3.1 + 7, v * 3.1 + 61) * 0.56;
    const inside = fill ? Math.min(1, cut[i] * full) : 0;
    const gleam = shine ? shine * lit ** 14 * 255 : 0;
    for (let k = 0; k < 3; k++) {
      const base = (tint[k] + (stain[k] - tint[k]) * patch) * speck;
      data[o + k] = (inside ? base + (fill[k] - base) * inside : base) * (k ? k > 1 ? b : g : r) + gleam;
    }
    data[o + 3] = alpha[i] * 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export const STONE = Object.freeze({ tint: [150, 148, 142], stain: [112, 118, 112] });
export const WOOD = Object.freeze({ tint: [104, 70, 42], stain: [72, 46, 28] });
export const WAX = Object.freeze({ tint: [168, 34, 30], stain: [140, 22, 24], shine: 0.5, moonColour: [1.1, 1, 1] });
export const BRONZE = Object.freeze({ tint: [170, 116, 52], stain: [120, 88, 48], shine: 0.35, moonColour: [1.08, 1, 0.9] });

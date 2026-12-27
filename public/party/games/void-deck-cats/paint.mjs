/** Shared gouache drawing primitives. Artwork lives in world units. */
export const INK = '#352b33';
export const PAPER = '#fff3d6';
export const SHADE = '#55456a';
export const DARK = '#173f46';
export const TAU = 2 * Math.PI;
export function rng(seed) {
  let n = seed;
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
export function brush(c) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  return c;
}
export function group(c, x, y, fn, sx = 1, sy = sx, rot = 0) {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  if (sx !== 1 || sy !== 1) c.scale(sx, sy);
  fn(c);
  c.restore();
}
function finish(c, fill, line, w, path) {
  if (fill) {
    c.fillStyle = fill;
    if (path) c.fill(path);
    else c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = w;
    if (path) c.stroke(path);
    else c.stroke();
  }
}
export function oval(c, x, y, w, h, fill, line, lw = 2, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, Math.abs(w), Math.abs(h), angle, 0, TAU);
  finish(c, fill, line, lw);
}
export function rect(c, x, y, w, h, color, line, lw = 2, r = 0) {
  if (!line && !r) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
    return;
  }
  c.beginPath();
  if (r) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  finish(c, color, line, lw);
}
export function poly(c, a, fill, line, w = 2) {
  c.beginPath();
  c.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  c.closePath();
  finish(c, fill, line, w);
}
export function stroke(c, color, width, ...coords) {
  c.beginPath();
  c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
const paths = new Map();
export function path(c, d, fill, line, w = 2) {
  let shape = paths.get(d);
  if (!shape) {
    shape = new Path2D(d);
    if (paths.size < 800) paths.set(d, shape);
  }
  finish(c, fill, line, w, shape);
}
export function curve(c, color, w, x, y, a, b, f, g, u, v) {
  c.beginPath();
  c.moveTo(x, y);
  c.bezierCurveTo(a, b, f, g, u, v);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
export function gradient(c, x, y, a, b, ...colors) {
  const g = c.createLinearGradient(x, y, a, b);
  for (let i = 0; i < colors.length; i++) g.addColorStop(i / (colors.length - 1), colors[i]);
  return g;
}
export function alpha(c, v, paint) {
  const old = c.globalAlpha;
  c.globalAlpha *= v;
  paint();
  c.globalAlpha = old;
}
export function shadow(c, x, y, w, depth = w * 0.32, cast = 0) {
  if (cast) oval(c, x + cast * 0.46, y + cast * 0.14, w + cast * 0.48, depth * 1.02, '#68516d40', null, 0, 0.15);
  oval(c, x, y, w * 1.03, depth, '#563b523f');
  oval(c, x + 1, y, w * 0.74, depth * 0.76, '#51364332');
}
export function type(c, str, x, y, size, color, align = 'center', font = 'sans-serif', bold = 800, width) {
  c.font = bold + ' ' + size + 'px ' + font;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  if (width) c.fillText(str, x, y, width);
  else c.fillText(str, x, y);
}
export function clip(c, d, fn) {
  c.save();
  c.clip(new Path2D(d));
  fn();
  c.restore();
}
export function ground(x, z, h = 0) {
  return { x, y: z * 0.71 - h * 0.704 };
}
export function palette(document, w, h, scale, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = brush(canvas.getContext('2d'));
  c.scale(scale, scale);
  draw(c);
  return canvas;
}

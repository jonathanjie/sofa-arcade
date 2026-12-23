/** Wood, iron, plaster and chalk for the house's close-ups, all by the light of one lamp. */
import { carve, light, sheet } from './stonework.mjs';

const TAU = Math.PI * 2;
const PINE = { tint: [150, 98, 56], stain: [104, 64, 36] };
const DARK = { tint: [104, 68, 42], stain: [70, 44, 27] };
const LIME = { tint: [196, 170, 130], stain: [150, 116, 80] };
const IRON = { tint: [82, 88, 104], stain: [70, 58, 54], shine: 0.35 };
/** The lamp hangs above the picture, a little to one side. */
const byLamp = (w, h, more) => ({ ambient: 0.16, bright: 0.42, moonColour: [0.95, 0.92, 1], lamp: [w * 0.72, -h * 0.05, Math.max(w, h) * 0.5], reach: Math.max(w, h) * 0.85, glow: 1.15, ...more });

export const plaster = (w, h, ratio) => light(carve(w, h, ratio, {
  shape: ctx => ctx.fillRect(-9, -9, w + 18, h + 18), rough: 5, edge: 1, stretch: [0.5, 0.5],
  cuts: ctx => { ctx.globalAlpha = 0.7; ctx.lineWidth = 1; for (const [x, y, s] of [[0.06, 0.1, 1], [0.93, 0.62, -1], [0.3, 0.97, 1]]) { ctx.beginPath(); ctx.moveTo(w * x, h * y); for (let k = 1; k < 6; k++) ctx.lineTo(w * x + s * k * w * 0.022, h * y + Math.sin(k * 2.3 + x * 9) * h * 0.02 + k * h * 0.012); ctx.stroke(); } },
}), { ...LIME, ...byLamp(w, h) });

/** Upright boards, with two iron straps across. */
export function boards(w, h, ratio, { count = 5, straps = [0.16, 0.86], split = 0 } = {}) {
  const wood = light(carve(w, h, ratio, {
    shape: ctx => ctx.fillRect(0, 0, w, h), rough: 9, edge: 3, stretch: [1.5, 0.09], from: 20,
    cuts: ctx => { ctx.lineWidth = 2.4; for (let k = 1; k < count; k++) { ctx.beginPath(); ctx.moveTo(w * k / count, 0); ctx.lineTo(w * k / count, h); ctx.stroke(); } if (split) { ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(w * split, 0); ctx.lineTo(w * split, h); ctx.stroke(); } },
  }), { ...DARK, ...byLamp(w, h) });
  const ctx = wood.getContext('2d');
  for (const at of straps) {
    const tall = Math.max(9, h * 0.055);
    ctx.drawImage(iron(w, tall, ratio, Array.from({ length: count }, (_, k) => (k + 0.5) / count)), 0, h * at - tall / 2, w, tall);
  }
  return wood;
}
/** A flat iron bar with nails at the given places along it. */
export const iron = (w, h, ratio, nails = []) => light(carve(w, h, ratio, {
  shape: ctx => { ctx.beginPath(); ctx.roundRect(0.5, 0.5, w - 1, h - 1, Math.min(4, h / 3)); ctx.fill(); }, rough: 3, edge: 2, raised: true, depth: 9,
  cuts: ctx => { for (const at of nails) { ctx.beginPath(); ctx.arc(w * at, h / 2, Math.min(3.4, h * 0.26), 0, TAU); ctx.fill(); } },
}), { ...IRON, ...byLamp(w, h, { ambient: 0.3, bright: 0.7, lamp: null }) });
/** A squared length of timber with two iron bands. */
export function timber(w, h, ratio, bands = [0.12, 0.88]) {
  const wood = light(carve(w, h, ratio, {
    shape: ctx => { ctx.beginPath(); ctx.roundRect(1, 1, w - 2, h - 2, 4); ctx.fill(); }, rough: 9, edge: 4, stretch: [0.09, 1.5], from: 51,
    cuts: ctx => { ctx.lineWidth = 1.2; ctx.globalAlpha = 0.7; for (let k = 0; k < 7; k++) { const [x, y] = [w * ((k * 0.37) % 0.9), h * (0.2 + ((k * 0.61) % 0.65))]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.14, y + 1); ctx.stroke(); } },
  }), { ...PINE, ...byLamp(w, h, { ambient: 0.34, bright: 0.8, lamp: null, moonColour: [1.12, 0.98, 0.8] }) });
  const ctx = wood.getContext('2d');
  for (const at of bands) { const wide = Math.max(8, h * 0.3); ctx.drawImage(iron(wide, h, ratio), w * at - wide / 2, 0, wide, h); }
  return wood;
}
/** A bracket that something drops into or slides through. */
export const hook = (w, h, ratio) => light(carve(w, h, ratio, {
  shape: ctx => { ctx.lineWidth = w * 0.3; ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.12); ctx.lineTo(w * 0.2, h * 0.8); ctx.lineTo(w * 0.8, h * 0.8); ctx.lineTo(w * 0.8, h * 0.12); ctx.stroke(); }, rough: 3, edge: 3,
}), { ...IRON, ...byLamp(w, h, { ambient: 0.34, bright: 0.8, lamp: null }) });

/** The night outside, with a few stars. */
export function night(w, h, ratio) {
  const at = sheet(w * ratio, h * ratio);
  const ctx = at.getContext('2d');
  ctx.scale(ratio, ratio);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0a1836');
  sky.addColorStop(1, '#2c4e86');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k++) { ctx.fillStyle = `rgba(226,236,255,${0.35 + (k * 0.29) % 0.6})`; ctx.beginPath(); ctx.arc(w * ((k * 0.618) % 1), h * ((k * 0.377 + 0.05) % 0.9), 0.6 + (k % 4) * 0.35, 0, TAU); ctx.fill(); }
  return at;
}

/** One knock: three groups of dots in a row, inside `w` by `h`. A used one is crossed out. */
export function drawKnock(ctx, x, y, w, h, groups, { used = false, ink = '#2a1609', most = 12, empty = null, fresh = 0 } = {}) {
  const dots = 9;
  const step = Math.min(w / (dots + 1.7), most * 2.45);
  const r = Math.min(step * 0.4, h * 0.36);
  const full = groups.reduce((sum, count) => sum + Math.max(1, count), 0) * step + step * 1.7;
  let at = x + (w - full) / 2 + step / 2;
  const from = at - step * 0.7;
  ctx.save();
  if (used) ctx.globalAlpha *= 0.42;
  let n = 0;
  const total = groups.reduce((sum, count) => sum + count, 0);
  for (const count of groups) {
    for (let k = 0; k < Math.max(1, count); k++) {
      const real = k < count;
      if (real) n++;
      const big = real && n === total ? 1 + fresh * 0.9 : 1;
      ctx.beginPath();
      // Burnt sticks do not make perfect circles.
      for (let p = 0; p <= 30; p++) { const a = p / 30 * TAU; const d = (real ? r : r * 0.55) * big * (1 + 0.05 * Math.sin(a * 3 + at) + 0.035 * Math.sin(a * 7 + at * 3)); ctx.lineTo(at + Math.cos(a) * d, y + h / 2 + Math.sin(a) * d); }
      if (real) { ctx.fillStyle = ink; ctx.fill(); } else if (empty) { ctx.strokeStyle = empty; ctx.lineWidth = 1.6; ctx.stroke(); }
      at += step;
    }
    at += step * 0.85;
  }
  ctx.restore();
  if (used) { ctx.save(); Object.assign(ctx, { strokeStyle: '#8c2a1c', lineWidth: 4, lineCap: 'round' }); ctx.beginPath(); ctx.moveTo(from, y + h * 0.62); ctx.lineTo(from + full, y + h * 0.4); ctx.stroke(); ctx.restore(); }
}

/** Who is outside. Friends have warm eyes in the lamplight; a patrol is a helmet and a stare. */
export function drawFace(ctx, x, y, w, h, friend) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(w / 100, h / 64);
  if (friend) {
    ctx.fillStyle = '#7b5b3e'; ctx.fillRect(-60, -40, 120, 90);
    ctx.fillStyle = '#b97f55'; ctx.beginPath(); ctx.ellipse(0, 6, 40, 40, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d9b98a'; ctx.beginPath(); ctx.moveTo(-60, -40); ctx.lineTo(60, -40); ctx.lineTo(60, -12); ctx.quadraticCurveTo(0, -36, -60, -12); ctx.fill();
  } else {
    ctx.fillStyle = '#0a101d'; ctx.fillRect(-60, -40, 120, 90);
    ctx.fillStyle = '#5b4437'; ctx.beginPath(); ctx.ellipse(0, 10, 32, 34, 0, 0, TAU); ctx.fill();
    const steel = ctx.createLinearGradient(-50, 0, 50, 0);
    for (const [at, colour] of [[0, '#2a3347'], [0.32, '#dfe9ff'], [0.44, '#77859f'], [1, '#1a2132']]) steel.addColorStop(at, colour);
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.moveTo(-60, -40); ctx.lineTo(60, -40); ctx.lineTo(60, 40); ctx.lineTo(34, 40); ctx.lineTo(34, -8); ctx.lineTo(5, -8); ctx.lineTo(4, 16); ctx.lineTo(-4, 16); ctx.lineTo(-5, -8); ctx.lineTo(-34, -8); ctx.lineTo(-34, 40); ctx.lineTo(-60, 40); ctx.fill();
  }
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#f7ecd8'; ctx.beginPath(); ctx.ellipse(s * 17, 3, 9.5, friend ? 7 : 4.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = friend ? '#3a1f0d' : '#0b0d14'; ctx.beginPath(); ctx.arc(s * 17, 3, friend ? 5 : 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = friend ? '#ffd98a' : '#e6f0ff'; ctx.beginPath(); ctx.arc(s * 17 + 2, 1, 1.7, 0, TAU); ctx.fill();
    Object.assign(ctx, { strokeStyle: friend ? '#3a2212' : '#17120f', lineWidth: 3, lineCap: 'round' });
    ctx.beginPath(); ctx.moveTo(s * 27, friend ? -8 : -7); ctx.quadraticCurveTo(s * 17, friend ? -14 : -5, s * 7, friend ? -9 : 0); ctx.stroke();
  }
  ctx.restore();
}

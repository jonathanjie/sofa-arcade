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

/** Four profiles cut from the same brass. The stamp on each shutter matches its sign in the street. */
export function drawSign(ctx, n, x, y, size, shade = '#ffe099') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  Object.assign(ctx, { fillStyle: shade, strokeStyle: shade, lineJoin: 'round', lineCap: 'round', lineWidth: .15 });
  ctx.beginPath();
  switch (n) {
    case 0:
      ctx.arc(0, 0, .88, .46, 4.42);
      ctx.bezierCurveTo(-.72, -.12, .04, .67, .79, .39);
      break;
    case 1:
      ctx.moveTo(-.41, .6);
      ctx.bezierCurveTo(-1.04, -.56, .39, -.47, .79, -.99);
      ctx.bezierCurveTo(.77, .14, .44, .77, -.31, .56);
      ctx.lineTo(.31, -.38);
      ctx.lineTo(-.45, .43);
      ctx.lineTo(-.8, .89);
      ctx.lineTo(-.67, .95);
      break;
    case 2:
      for (let i = 0; i < 8; i++) { ctx.moveTo(0, -.68); ctx.lineTo(0, -.96); ctx.rotate(TAU / 8); }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, .49, 0, TAU);
      break;
    case 3:
      ctx.moveTo(-1, .66); ctx.lineTo(-.54, .13);
      ctx.quadraticCurveTo(-.96, -.17, -.91, -.8);
      ctx.quadraticCurveTo(-.4, -.26, 0, -.33);
      ctx.bezierCurveTo(.33, -.46, .34, -.81, .73, -.42);
      ctx.lineTo(1.07, -.32); ctx.lineTo(.74, -.19);
      ctx.bezierCurveTo(.51, .54, -.09, .4, -.32, .48);
      ctx.lineTo(-1, .83); ctx.lineTo(-.85, .62);
  }
  ctx.fill();
  ctx.restore();
}

/** A painted jar, a pale glaze above red clay. Three markings also work in monochrome. */
export function drawPot(ctx, mark, x, feet, radius, held) {
  ctx.save();
  ctx.translate(x, feet); ctx.scale(radius, radius);
  if (held) {
    ctx.shadowColor = '#ffcc66'; ctx.shadowBlur = radius * .42;
  } else {
    ctx.fillStyle = '#0d0807af'; ctx.beginPath(); ctx.ellipse(0, -.02, .89, .13, 0, 0, TAU); ctx.fill();
  }
  const clay = ctx.createLinearGradient(-.92, 0, .92, 0);
  const glaze = [
    ['#734228', '#b96435', '#f19b65', '#faba7a', '#bf6835'],
    ['#58432f', '#9b815e', '#dac99a', '#fff2bc', '#ccb780'],
    ['#2f3236', '#4c545b', '#758e96', '#bdc6c0', '#6f7f7d'],
  ][mark];
  glaze.forEach((tint, i) => clay.addColorStop([0, .21, .58, .82, 1][i], tint));
  Object.assign(ctx, { lineCap: 'round', lineWidth: .13, fillStyle: clay, strokeStyle: glaze[2] });
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(.34 * s, -1.79);
    ctx.bezierCurveTo(1.02 * s, -1.92, 1.05 * s, -1.1, .7 * s, -.99);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-.43, -1.87); ctx.lineTo(.43, -1.87);
  ctx.bezierCurveTo(.29, -1.56, .75, -1.64, .81, -1.16);
  ctx.bezierCurveTo(.92, -.49, .52, -.39, .52, -.05);
  ctx.quadraticCurveTo(.05, .05, -.52, -.05);
  ctx.bezierCurveTo(-.52, -.39, -.92, -.49, -.81, -1.16);
  ctx.bezierCurveTo(-.75, -1.64, -.29, -1.56, -.43, -1.87);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = glaze[1]; ctx.beginPath(); ctx.ellipse(0, -1.85, .48, .12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2b1815'; ctx.beginPath(); ctx.ellipse(0, -1.86, .39, .075, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#372115';
  ctx.lineWidth = .062;
  for (const v of [-1.47, -.5]) { ctx.beginPath(); ctx.moveTo(-.6, v); ctx.quadraticCurveTo(.07, v + .12, .6, v); ctx.stroke(); }
  drawSign(ctx, mark, 0, -.97, .42, '#302018');
  ctx.restore();
}

/** From a flat roof. Narrow streets are read as a procession from left to right.
 * Only the lookout gets a view of the approaching lights. */
export function city(w, h, ratio) {
  const backdrop = night(w, h, ratio);
  const ctx = backdrop.getContext('2d');
  ctx.scale(w / 400, h / 400);
  const moon = ctx.createRadialGradient(298, 66, 24, 298, 66, 102);
  moon.addColorStop(0, '#fff5cd66'); moon.addColorStop(1, '#cfdbff00');
  ctx.fillStyle = moon; ctx.fillRect(0, 0, 400, 200);
  ctx.fillStyle = '#ffedc0'; ctx.beginPath(); ctx.arc(298, 66, 23, 0, TAU); ctx.fill();
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = ['#455d84', '#293e64', '#162646'][k];
    ctx.beginPath(); ctx.moveTo(0, 222);
    for (let i = 0; i < 403; i += 3) ctx.lineTo(i, 98 + k * 32 + Math.sin(i / 59 + k) * 17 + Math.cos(i / 16 + k) * 4);
    ctx.lineTo(400, 222); ctx.fill();
  }
  for (let row = 0; row < 2; row++) for (let i = -1; i < 15; i++) {
    const x = i * 38 + row * 14;
    const y = 128 + Math.cos(i * 4 + row) * 23 + row * 36;
    ctx.fillStyle = row ? '#132442' : '#283e62'; ctx.fillRect(x, y, 40, 100);
    ctx.fillStyle = row ? '#405479' : '#53678f';
    ctx.fillRect(x - 1, y - 2, 40, 2); ctx.fillRect(x + 26, y, 10, 100);
    if (i % 3 === 1) { ctx.beginPath(); ctx.arc(x + 15, y, 13, Math.PI, TAU); ctx.fill(); }
    ctx.fillStyle = (i + row) % 3 ? '#f2ba66' : '#152441';
    ctx.fillRect(x + 11, y + 8, 5, 9);
  }
  ctx.fillStyle = '#111d30'; ctx.fillRect(0, 198, 400, 202);
  ctx.fillStyle = '#596485'; ctx.fillRect(0, 198, 400, 4);
  ctx.fillStyle = '#344762'; ctx.fillRect(0, 287, 400, 113);
  for (let j = 0; j < 5; j++) for (let i = -1; i < 10; i++) {
    ctx.fillStyle = ['#3d506d', '#475472', '#394b65'][(i + j * 2 + 3) % 3];
    ctx.fillRect(i * 53 + j % 2 * 29, 289 + j * 16, 52, 14);
  }
  for (let i = -1; i < 5; i++) {
    const x = 53 + i * 98;
    ctx.fillStyle = '#07101f'; ctx.fillRect(x - 29, 251, 58, 36);
    ctx.beginPath(); ctx.arc(x, 251, 29, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = '#3d4d67'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, 251, 33, Math.PI, TAU); ctx.stroke();
    ctx.fillStyle = '#080f19'; ctx.fillRect(x - 4, 183, 8, 64);
    ctx.fillStyle = '#785138'; ctx.fillRect(x - 2, 183, 4, 63);
    ctx.fillStyle = '#0a1020'; ctx.fillRect(x - 39, 199, 78, 6);
  }
  // The parapet at the watcher's elbow.
  for (let i = -1; i < 5; i++) {
    ctx.fillStyle = '#15223c'; ctx.fillRect(i * 101, 370 - i % 3, 102, 33);
    ctx.fillStyle = '#62708b'; ctx.fillRect(i * 101, 361 - i % 3, 99, 10);
  }
  return backdrop;
}

export function drawPatrol(ctx, w, h, lane, at, time) {
  const r = Math.min(w, h) * .076;
  const xAt = n => w * (.1325 + n * .245);
  lane.forEach((mark, n) => {
    const x = xAt(n), y = h * .463;
    ctx.fillStyle = '#201a22';
    ctx.strokeStyle = n === Math.round(at) ? '#ffd272' : '#ab8757';
    ctx.lineWidth = r * .1;
    ctx.beginPath(); ctx.roundRect(x - r * 1.06, y - r * 1.12, r * 2.12, r * 2.24, r * .25); ctx.fill(); ctx.stroke();
    drawSign(ctx, mark, x, y, r * .78, n < Math.round(at) ? '#8e8584' : n === Math.round(at) ? '#ffd272' : '#f2e5cd');
    if (n < Math.round(at)) { ctx.lineWidth = 3; ctx.strokeStyle = '#ac5345'; ctx.beginPath(); ctx.moveTo(x - r, y + r * .75); ctx.lineTo(x + r, y - r * .75); ctx.stroke(); }
  });
  const x = xAt(at), y = h * .755;
  ctx.save(); ctx.translate(x, y); ctx.scale(r / 28, r / 28);
  const lamp = ctx.createRadialGradient(0, -47, 0, 0, -47, 110);
  lamp.addColorStop(0, '#ffdc79'); lamp.addColorStop(.2, '#ffab4944'); lamp.addColorStop(1, '#ff823500');
  ctx.fillStyle = lamp; ctx.fillRect(-110, -157, 220, 220);
  for (const dx of [-36, -13]) {
    ctx.save();
    ctx.translate(dx, dx === -36 ? 3 : 18);
    ctx.fillStyle = '#11172a'; ctx.beginPath(); ctx.ellipse(-7, 0, 20, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#100f16';
    for (const s of [-1, 1]) ctx.fillRect(s * (5 + 2 * Math.sin(time / 200)) - 2, -24, 6, 24);
    ctx.beginPath(); ctx.moveTo(-8, -43); ctx.lineTo(8, -43); ctx.lineTo(11, -13); ctx.lineTo(-14, -13); ctx.fill();
    ctx.fillStyle = '#6f403a'; ctx.fillRect(-10, -31, 18, 4);
    ctx.fillStyle = '#10111a'; ctx.beginPath(); ctx.arc(1, -46, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#847065'; ctx.fillRect(-9, -49, 20, 4);
    ctx.fillStyle = '#eab25a'; ctx.fillRect(7, -44, 3, 3);
    ctx.restore();
  }
  ctx.fillStyle = '#241a19'; ctx.fillRect(-3, -41, 5, 38);
  ctx.fillStyle = '#ffb743'; ctx.beginPath(); ctx.moveTo(-7, -42);
  ctx.quadraticCurveTo(-10, -53, 4 * Math.sin(time / 112), -64); ctx.quadraticCurveTo(11, -50, 5, -42); ctx.fill();
  ctx.fillStyle = '#fff0a6'; ctx.beginPath(); ctx.ellipse(0, -46, 3.5, 7.5, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

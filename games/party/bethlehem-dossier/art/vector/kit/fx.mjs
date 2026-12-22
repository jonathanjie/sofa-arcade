// Print effects. All seeds are fixed. Tune the numbers in PRINT; one change alters every picture.
import { C } from './palette.mjs';
import { g, poly, radial, stipple, d } from './geom.mjs';
export const W = 1672, H = 941;
export const PRINT = {
  rough: 1.4,          // how far edges wander, px
  roughFreq: 0.16,     // higher = finer wobble
  mottle: 0.17,        // paper unevenness, 0..1
  wear: 0.2,           // dark specks on light ink, 0 = none
  dust: 0.26,          // pale specks on dark ink
  stipple: 0.85,       // sprayed shading: higher = finer dots
  stippleHard: 3.2,    // sprayed shading: higher = crisper dots, lower = softer airbrush
};
export const filters = (P = PRINT) => `
<filter id="stipple" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="${P.stipple}" numOctaves="2" seed="11" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -0.8" result="na"/>
  <feComposite in="SourceAlpha" in2="na" operator="arithmetic" k1="0" k2="1" k3="1" k4="-1" result="s"/>
  <feComponentTransfer in="s" result="mask"><feFuncA type="linear" slope="${P.stippleHard}" intercept="0"/></feComponentTransfer>
  <feComponentTransfer in="SourceGraphic" result="solid"><feFuncA type="linear" slope="80" intercept="0"/></feComponentTransfer>
  <feComposite in="solid" in2="mask" operator="in"/>
</filter>
<filter id="print" filterUnits="userSpaceOnUse" x="-20" y="-20" width="${W + 40}" height="${H + 40}" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="${P.roughFreq}" numOctaves="2" seed="3" result="w"/>
  <feDisplacementMap in="SourceGraphic" in2="w" scale="${P.rough}" xChannelSelector="R" yChannelSelector="G" result="art"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.24" numOctaves="4" seed="21" result="m0"/>
  <feColorMatrix in="m0" type="matrix" values="1.3 0 0 0 -0.15  1.3 0 0 0 -0.15  1.3 0 0 0 -0.15  0 0 0 0 1" result="m1"/>
  <feComposite in="art" in2="m1" operator="arithmetic" k1="${P.mottle}" k2="${1 - P.mottle * 0.46}" k3="0" k4="0" result="paper"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.42" numOctaves="3" seed="5" result="f"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.011 0.017" numOctaves="3" seed="8" result="patch"/>
  <feColorMatrix in="f" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="fa"/>
  <feColorMatrix in="patch" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="pa"/>
  <feComposite in="fa" in2="pa" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="-0.95" result="sp"/>
  <feComponentTransfer in="sp" result="spm"><feFuncA type="linear" slope="${14 * P.wear}" intercept="0"/></feComponentTransfer>
  <feColorMatrix in="art" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 -9 0 7.6" result="notWhite"/><feComposite in="spm" in2="notWhite" operator="in" result="spn"/>
  <feFlood flood-color="${C.rust}" flood-opacity="0.75"/><feComposite in2="spn" operator="in" result="dark"/>
  <feBlend in="dark" in2="paper" mode="darken" result="worn"/>
  <feColorMatrix in="f" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 1 0 0 0" result="fb"/>
  <feComposite in="fb" in2="pa" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="-0.93" result="sq"/>
  <feComponentTransfer in="sq" result="sqm"><feFuncA type="linear" slope="${12 * P.dust}" intercept="0"/></feComponentTransfer>
  <feFlood flood-color="${C.slate}" flood-opacity="0.8"/><feComposite in2="sqm" operator="in" result="pale"/>
  <feBlend in="pale" in2="worn" mode="lighten"/>
</filter>`;

// The finished picture: layers in painting order, back to front.
export const picture = (layers, { print = PRINT, bg = C.navy, raw = false } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${filters(print)}</defs>
<g data-name="picture"${raw ? '' : ' filter="url(#print)"'}>
<rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" fill="${bg}"/>
${layers.flat(9).join('')}</g></svg>`;

// ---- light
// Soft sprayed glow around a lamp, the manger or an angel.
export function glow(x, y, r, color = C.amber, k = 0.9, name = 'glow') { // half soft light, half sprayed dots
  const stops = m => [[0, color, k * m], [0.35, color, k * m * 0.62], [0.7, color, k * m * .2], [1, color, 0]], q = radial(x, y, r, stops(1)), s = radial(x, y, r, stops(.6));
  return g(name, `<defs>${q.def}${s.def}</defs><circle cx="${x}" cy="${y}" r="${r}" fill="${s.url}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${q.url}" filter="url(#stipple)" opacity="0.7"/>`);
}
export function smoothGlow(x, y, r, color = C.amber, k = 0.8, name = 'smooth glow') {
  const q = radial(x, y, r, [[0, color, k], [0.4, color, k * 0.5], [1, color, 0]]);
  return g(name, `<defs>${q.def}</defs><circle cx="${x}" cy="${y}" r="${r}" fill="${q.url}"/>`);
}
// A hard-edged shaft of light from (x,y). angle = degrees clockwise from right, spread = degrees.
export function beam(x, y, { angle = 60, spread = 14, len = 900, color = C.amber, k = 0.8, w0 = 0, fade = true, name = 'beam' } = {}) {
  const a = (angle - spread / 2) * Math.PI / 180, b = (angle + spread / 2) * Math.PI / 180, c = angle * Math.PI / 180, nx = -Math.sin(c) * w0 / 2, ny = Math.cos(c) * w0 / 2;
  const pts = [{ x: x - nx, y: y - ny }, { x: x - nx + Math.cos(a) * len, y: y - ny + Math.sin(a) * len }, { x: x + nx + Math.cos(b) * len, y: y + ny + Math.sin(b) * len }, { x: x + nx, y: y + ny }];
  return fade ? stipple(pts, color, [x, y, x + Math.cos(c) * len, y + Math.sin(c) * len], { k, name }) : poly(pts, color, { op: k, name });
}
// Many beams from one point: dawn, the star, the angel.
export const rays = (x, y, { from = 0, to = 360, n = 12, spread = 8, len = 1200, color = C.amber, k = 0.7, jitter = [0, 3, -2, 4, -3, 1], fade = true, name = 'rays' } = {}) =>
  g(name, Array.from({ length: n }, (_, i) => beam(x, y, { angle: from + (to - from) * (i + 0.5) / n + jitter[i % jitter.length], spread: spread * (i % 2 ? 0.55 : 1), len, color, k, fade })));
// Dark or light wedge laid over anything: the diagonal shadows across walls and floors.
export const wedge = (pts, color = C.navy, o = {}) => o.st ? stipple(pts, color, o.st, { k: o.k, name: 'wedge' }) : poly(pts, color, { op: o.op, name: 'wedge' });
export { d };

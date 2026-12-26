/** The plates are drawn on an 836 × 470.5 desk, in the Dossier print frame at 2:1.
 * All colours, contours and clipping masks belong to the drawing. No raster underpainting.
 */
import { K, round } from './props.mjs';

export const { g, rng } = K;
export const INK = '#0b1120';
export const GOLD = '#ffca72';
export const IVORY = '#fff0c6';
export const FRAME = '-4,-4 840,-4 840,474 -4,474';

const path = (shape, open) => typeof shape === 'string' && shape.startsWith('M') ? shape : K.d(shape, K.ID, open);
const alpha = a => a === 1 ? '' : ` opacity="${a}"`;

export function cut(shape, color, opacity = 1) {
  return `<path fill="${color}" d="${path(shape)}"${alpha(opacity)}/>`;
}
export function edge(shape, color, width = 1, opacity = 1, cap = 'round') {
  return `<path fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round" d="${path(shape, true)}"${alpha(opacity)}/>`;
}
export function ink(planes) {
  return planes.map(([color, shape, opacity]) => cut(shape, color, opacity));
}
export const point = (x, y) => [x, y].map(n => Math.round(n * 10) / 10).join(',');
export const oval = (x, y, rx, ry = rx) => round(rx, ry, { x, y, n: 12 });
export const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
export const patch = (x, y, w, h, color, op) => cut(box(x, y, w, h), color, op);
export const dot = (x, y, rx, ry, color, op) => cut(oval(x, y, rx, ry), color, op);

// A 3-value axis is a radial wash, a 4-value axis a straight one.
export function tone(shape, axis, ...colors) {
  const stops = colors.map((c, i) => typeof c === 'string' ? [i / (colors.length - 1), c] : c);
  const paint = axis.length === 3 ? K.radial(...axis, stops) : K.linear(...axis, stops);
  return `<defs>${paint.def}</defs>${cut(shape, paint.url)}`;
}
export function light(x, y, r, color, opacity = .8) {
  return tone(box(x - r, y - r, 2 * r, 2 * r), [x, y, r], [0, color, opacity], [.37, color, opacity * .58], [1, color, 0]);
}
export function vignette(y, amount = .82, color = INK) {
  return g('foreground shadow', tone(FRAME, [0, 467, 0, y], [0, color, amount], [.36, color, amount * .65], [1, color, 0]));
}
export function place(name, x, y, contents, scale = 1, turn = 0, sy = scale) {
  return g(name, contents, `transform="translate(${x} ${y}) rotate(${turn}) scale(${scale} ${sy})"`);
}
export function mask(name, silhouette, contents) {
  const id = 'cut-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `<defs><clipPath id="${id}"><path d="${path(silhouette)}"/></clipPath></defs>` +
    g(name, contents, `clip-path="url(#${id})"`);
}

/** Repeated props can share paint definitions, even at different scales. Keep
 * definitions outside the object groups so an editor can move or delete any prop. */
export function panel(layers) {
  const defs = new Set();
  const drawing = g('illustration', layers, 'transform="scale(2)"')
    .replace(/<defs>([\s\S]*?)<\/defs>/g, (_, definition) => {
      defs.add(definition);
      return '';
    });
  const svg = K.picture([drawing]);
  return svg.replace('</defs>', [...defs].join('\n') + '</defs>');
}

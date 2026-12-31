/**
 * Herod's order. It is printed on the TV line by line, over the names of the clerks who worked it out for him.
 * Later the players read it again, and burn it. Each phone holds the lines its own player gave away.
 */
import { LOOKS } from '../../looks.mjs';
import { ORDER_SAYS, PRINT_AT, factText, orderLines } from './copy.mjs';
import { animator, calm, clamp, flameArt, gloom, glow, grain, masonry, DARK_STONE, oneFinger, seeded, setAttr, sharpen, still, strikeCoin } from './instruments.mjs';
import { RAIL, ramp, screw, stud, tarnish, timber } from './together.mjs';
import { markPath, sign as signArt } from './icons.mjs';
import { localPoint } from './turn.mjs';
import { STREETS } from './town-map.mjs';

const html = String.raw;
const TAU = Math.PI * 2;
const RED = '#a3161d';
const INK = '#24140f';
const LINES = [...PRINT_AT.lines, PRINT_AT.red];
const SOLDIERS = ['spears', 'torches', 'horses'];
const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
const buzz = pattern => { navigator.vibrate?.(pattern); };

const HOUSE = '<path d="M9 60V31H63V60Z" fill="#fff0cc" stroke="#3a2013" stroke-width="2.200"/><path d="M42 60V31H63V60Z" fill="#b08d5c"/><path d="M6 27H66V33H6Z" fill="#fff8e4" stroke="#3a2013" stroke-width="2"/><path d="M20 60V44Q26 37 32 44V60Z" fill="#3a2013"/><path d="M47 41H55V49H47Z" fill="#ffc45a"/><path d="M4 60H78" stroke="#3a2013" stroke-width="2.500"/>';
const SEEN = {
  washing: `<path d="M10 28V8M62 28V8" stroke="#3a2013" stroke-width="3"/><path d="M10 10Q36 16 62 10" stroke="#3a2013" stroke-width="1.600" fill="none"/><path d="M15 11 28 13 27 25 21 23 14 25Z" fill="#a3161d"/><path d="M31 13H42V23L36 21 31 24Z" fill="#fffaf0"/><path d="M46 13 57 11 58 22 47 25Z" fill="#2f5f86"/>`,
  palm: `<path d="M12 28V15M60 28V15" stroke="#3a2013" stroke-width="3"/><path d="M4 17C14 4 26 4 36 9 46 4 58 4 68 17 58 12 52 13 48 19 44 12 40 12 36 18 32 12 28 12 24 19 20 13 14 12 4 17Z" fill="#4c7a3f" stroke="#1f3a1c" stroke-width="2"/><path d="M8 15C18 7 27 8 36 11 45 8 54 7 64 15" fill="none" stroke="#a5c878" stroke-width="1.400"/>`,
  dome: `<path d="M16 28C16 4 56 4 56 28Z" fill="#f4dfb3" stroke="#3a2013" stroke-width="2"/><path d="M42 10C52 13 55 20 55 27H44C46 20 45 14 42 10Z" fill="#b08d5c"/><path d="M36 9V2" stroke="#3a2013" stroke-width="3"/>`,
  jars: `<g stroke="#3a1a0c" stroke-width="1.800"><path d="M60 38H70V42C77 46 76 57 71 62H59C54 57 53 46 60 42Z" fill="#b5562b"/><path d="M75 46H83V49C88 52 87 60 84 63H74C71 60 70 52 75 49Z" fill="#d0763f"/></g><path d="M58 48Q57 54 60 58" stroke="#f4b07c" stroke-width="2" fill="none"/>`,
  cart: `<path d="M48 44H88L84 54H52Z" fill="#8a5a30" stroke="#2c160b" stroke-width="2"/><path d="M50 48H86M60 44V54M73 44V54" stroke="#2c160b" stroke-width="1.400"/><path d="M50 46 38 40" stroke="#2c160b" stroke-width="3"/><circle cx="68" cy="55" r="9" fill="none" stroke="#2c160b" stroke-width="5"/><circle cx="68" cy="55" r="9" fill="none" stroke="#c08a4e" stroke-width="2"/><path d="M68 46V64M59 55H77" stroke="#c08a4e" stroke-width="1.800"/>`,
  goat: `<path d="M57 63 58 50 54 44 60 42C66 45 74 42 82 44L86 41 85 49 83 63M63 63V54M78 63V54" fill="none" stroke="#1d1a20" stroke-width="3.600" stroke-linejoin="round"/><path d="M57 42C66 45 75 41 84 44L83 55C75 57 66 57 59 55Z" fill="#efe9dc" stroke="#1d1a20" stroke-width="1.800"/><path d="M46 38C48 32 55 31 59 35L61 44 55 47 47 43Z" fill="#efe9dc" stroke="#1d1a20" stroke-width="1.800"/><path d="M55 33C56 25 62 23 67 25M51 33C50 27 54 21 60 20" fill="none" stroke="#1d1a20" stroke-width="2.600" stroke-linecap="round"/><circle cx="52" cy="38" r="1.500" fill="#1d1a20"/><path d="M49 45 48 51 52 46Z" fill="#1d1a20"/>`,
};
/** A picture of it, with a tick or a cross. */
export const factCards = marks => marks.map(mark => `<p>${clueArt(mark)}<span>${factText(mark)}</span></p>`).join('');
const clueArt = ([, value, is]) => html`<svg class="no-clue" viewBox="0 0 92 68" role="img" aria-label="${factText(['', value, is])}"><g stroke-linecap="round">${HOUSE}${SEEN[value]}</g>
  <circle cx="80" cy="13" r="11" fill="${is ? '#2f6b3a' : RED}" stroke="#fff3d6" stroke-width="2"/><path d="${is ? 'M74.500 13.500 78.500 17.500 86 9' : 'M75.500 8.500 84.500 17.500M84.500 8.500 75.500 17.500'}" fill="none" stroke="#fff3d6" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** The sheet behind the Order button: the three facts, and later what the shepherds saw. */
export function paintOrder(node, { order, marks = [], ink, you }) {
  const key = JSON.stringify([order, marks, ink && you?.look]);
  if (node.dataset.key === key) return;
  node.dataset.key = key;
  node.classList.add('no-facts');
  const [street, sign, ...counts] = order;
  node.innerHTML = html`<p><i>${signArt('star')}</i><span>${STREETS[street].name}</span></p><p><i>${signArt(sign)}</i><span>The sign of the ${sign}</span></p>
    <p class="no-counts">${counts.map((count, n) => `<span role="img" aria-label="${count} ${SOLDIERS[n]}"><canvas width="150" height="150"></canvas><b>${count}</b></span>`).join('')}</p>
    ${factCards(marks)}`;
  node.querySelectorAll('canvas').forEach((coin, n) => strikeCoin(coin.getContext('2d'), n));
  if (ink && you) node.querySelector('.no-counts').append(handprint(you.look));
}

/* ---------- The page ---------- */

const fonts = () => Promise.all([document.fonts.load('40px "NC Carved"'), document.fonts.load('40px "NC Hand"')]).catch(() => {});

/** A torn sheet of parchment, thin where it was scraped and brown where it was handled. */
function paintPaper(ctx, w, h) {
  const random = seeded(88);
  const unit = Math.min(w, h * 1.6) / 100;
  const edge = new Path2D();
  const points = [];
  const side = (x0, y0, x1, y1, steps) => { for (let n = 0; n < steps; n++) points.push([x0 + (x1 - x0) * n / steps + (random() - 0.5) * unit * 0.9, y0 + (y1 - y0) * n / steps + (random() - 0.5) * unit * 0.9]); };
  const m = unit * 0.9;
  side(m, m, w - m, m, 46);
  side(w - m, m, w - m, h - m, 26);
  side(w - m, h - m, m, h - m, 46);
  side(m, h - m, m, m, 26);
  points.forEach(([x, y], n) => (n ? edge.lineTo(x, y) : edge.moveTo(x, y)));
  edge.closePath();
  ctx.save();
  ctx.shadowColor = '#000000c0';
  ctx.shadowBlur = unit * 2;
  ctx.fillStyle = '#e9cd98';
  ctx.fill(edge);
  ctx.restore();
  ctx.save();
  ctx.clip(edge);
  const light = ctx.createRadialGradient(w * 0.44, h * 0.36, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.56);
  light.addColorStop(0, '#fbe9c2');
  light.addColorStop(0.55, '#edd3a0');
  light.addColorStop(0.86, '#c99c60');
  light.addColorStop(1, '#8a5a2c');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  for (let n = 0; n < 26; n++) glow(ctx, random() * w, random() * h, unit * (2 + random() * 9), random() > 0.5 ? '#9a642a24' : '#fff6dc30');
  ctx.lineWidth = Math.max(0.5, unit * 0.06);
  for (let n = 0; n < 340; n++) {
    ctx.strokeStyle = random() > 0.5 ? '#7a4a2028' : '#fff8e440';
    const [x, y, long] = [random() * w, random() * h, unit * (1 + random() * 4)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + long / 2, y + (random() - 0.5) * unit, x + long, y + (random() - 0.5) * unit * 0.7);
    ctx.stroke();
  }
  // It has been folded twice.
  for (const [x0, y0, x1, y1] of [[w * 0.503, 0, w * 0.497, h], [0, h * 0.497, w, h * 0.503]]) {
    for (const [shift, colour] of [[0, '#6e431c50'], [unit * 0.22, '#fffbe880']]) { ctx.beginPath(); ctx.moveTo(x0 + shift, y0 + shift); ctx.lineTo(x1 + shift, y1 + shift); ctx.strokeStyle = colour; ctx.lineWidth = unit * 0.2; ctx.stroke(); }
  }
  // Herod's eye is pressed into the paper itself.
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(h / 62, h / 62);
  ctx.strokeStyle = '#8a572018';
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D(markPath('eye')));
  ctx.stroke(new Path2D(markPath('crown')));
  ctx.restore();
  grain(ctx, w, h, 0.45);
  ctx.strokeStyle = '#6a3c1690';
  ctx.lineWidth = unit * 0.5;
  ctx.stroke(edge);
  ctx.restore();
}

/**
 * Words in carved capitals, as large as `size` if they fit in `lines` rows no taller than `tall` together.
 * Numbers are written by hand, because the carved ones are hard to tell apart, and they never part from their noun.
 */
function setWords(ctx, text, x, y, width, size, colour, { centre = false, lines = 1, tall = Infinity, draw = true } = {}) {
  const gap = size * 0.28;
  const words = text.toUpperCase().split(/(?<!\d) /).map(word => {
    const parts = word.split(' ').map(part => {
      const font = /^\d/.test(part) ? `400 ${size * 1.2}px "NC Hand", Georgia, serif` : `400 ${size}px "NC Carved", Cinzel, serif`;
      ctx.font = font;
      return { part, font, wide: ctx.measureText(part).width };
    });
    return { parts, wide: parts.reduce((sum, { wide }) => sum + wide + gap, -gap) };
  });
  const rows = [[]];
  let used = 0;
  for (const word of words) {
    if (used && used + word.wide > width) { rows.push([]); used = 0; }
    rows.at(-1).push(word);
    used += word.wide + gap;
  }
  const wides = rows.map(row => row.reduce((sum, { wide }) => sum + wide + gap, -gap));
  if (size > 9 && (rows.length > lines || Math.max(...wides) > width || size * (rows.length * 1.12 - 0.2) > tall)) return setWords(ctx, text, x, y, width, size * 0.96, colour, { centre, lines, tall, draw });
  if (!draw) return { size, rows: rows.length };
  const random = seeded(text.length + 3);
  ctx.fillStyle = colour;
  ctx.textBaseline = 'alphabetic';
  rows.forEach((row, n) => {
    let at = x + (centre ? (width - wides[n]) / 2 : 0);
    for (const { part, font, wide } of row.flatMap(word => word.parts)) {
      ctx.font = font;
      ctx.save();
      ctx.translate(at, y + size * (0.82 + n * 1.12) + (random() - 0.5) * size * 0.05);
      ctx.rotate((random() - 0.5) * 0.012);
      ctx.fillText(part, 0, 0);
      ctx.restore();
      at += wide + gap;
    }
  });
  return { size, rows: rows.length };
}

/** A gold seal with a sign on it. */
function seal(ctx, x, y, r, mark) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 75, r / 75);
  const disc = (size, fill) => { ctx.beginPath(); ctx.arc(0, 0, size, 0, TAU); ctx.fillStyle = fill; ctx.fill(); };
  disc(75, '#1a0d07');
  disc(71, ramp(ctx, -50, -70, 40, 70, [[0, '#fff0b8'], [0.42, '#d9a24a'], [1, '#8a5220']]));
  ctx.strokeStyle = '#5b3414';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 60, 0, TAU);
  ctx.stroke();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.scale(2.35, 2.35);
  const path = new Path2D(markPath(mark));
  ctx.translate(0.7, 1);
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 4;
  ctx.stroke(path);
  ctx.translate(-0.7, -1);
  ctx.strokeStyle = '#3a1a0c';
  ctx.stroke(path);
  ctx.restore();
}

/** A clerk's thumb, in the colour of their robe. */
function thumb(ctx, x, y, r, colour, n) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.3 + (n % 3) * 0.28);
  ctx.scale(r / 10, r / 10);
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 10, 0, 0, TAU);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = '#2c140aa0';
  ctx.lineWidth = 1.1;
  for (let ring = 1; ring < 7; ring++) { ctx.beginPath(); ctx.ellipse(0.8, 2 - ring * 0.2, ring * 1.6, ring * 2.1, 0.2, Math.PI * 0.86, TAU * 1.06); ctx.stroke(); }
  ctx.restore();
}

// The ink dragged down as they tried to hold the page. A ragged heel, gaps
// at the knuckles and a trace of the same colour as their signed thumb.
function stain(ctx, x, y, radius, look) {
  const random = seeded(look + 83);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((random() - 0.5) * 0.55);
  ctx.scale(radius / 50, radius / 50);
  ctx.fillStyle = '#2b1412';
  const dab = (u, v, a, b, angle = 0) => {
    ctx.beginPath();
    ctx.ellipse(u, v, a, b, angle, 0, TAU);
    ctx.fill();
  };
  ctx.globalAlpha = 0.86;
  dab(-14, 17, 11, 19, -0.48);
  dab(11, 16, 13, 20, 0.25);
  dab(1, 4, 24, 10);
  for (const [u, v, tilt] of [[-35, 4, -0.55], [-22, -23, -0.19], [-7, -29, -0.06], [8, -27, 0.12], [24, -17, 0.31]]) {
    dab(u, v, 5, 11, tilt);
    dab(u + Math.sin(tilt) * 18, v - Math.cos(tilt) * 18, 5.5, 7, tilt);
  }
  for (let n = 0; n < 54; n++) {
    ctx.globalAlpha = 0.08 + random() * 0.48;
    const u = random() * 48 - 24;
    dab(u, random() * 48 - 5, random() * 2, 1 + random() * 8, 0.12);
  }
  ctx.globalAlpha = 0.85;
  thumb(ctx, -1, 20, 11, LOOKS[look]?.colour ?? RED, look);
  ctx.restore();
}

export function handprint(look) {
  const mark = document.createElement('canvas');
  mark.className = 'no-hand';
  mark.width = mark.height = 180;
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', 'Your handprint from the press.');
  stain(mark.getContext('2d'), 90, 90, 80, look);
  return mark;
}

/** The names under a line: up to four, and then how many more. */
function setNames(ctx, by, people, x, y, width, size) {
  if (!people?.length) return;
  ctx.font = `400 ${size}px "NC Hand", Georgia, serif`;
  ctx.textBaseline = 'alphabetic';
  const parts = people.slice(0, 4).map(({ name, look }) => ({ name, colour: LOOKS[look]?.colour ?? '#5a3416' }));
  // Leave enough room for the prints in the margins, even with long names.
  let more;
  while (parts.length) {
    more = people.length > parts.length ? `+${people.length - parts.length}` : '';
    const room = parts.reduce((sum, { name }) => sum + ctx.measureText(name).width + size * 1.75, ctx.measureText(`${by} ${more}`).width + size * 0.6);
    if (room <= width || size <= 4) break;
    if (parts.length === 1) { setNames(ctx, by, people, x, y, width, size * 0.94); return; }
    parts.pop();
  }
  ctx.fillStyle = '#5a3416';
  ctx.fillText(by, x, y);
  let at = x + ctx.measureText(by).width + size * 0.4;
  parts.forEach(({ name, colour }, n) => {
    thumb(ctx, at + size * 0.5, y - size * 0.32, size * 0.56, colour, n);
    ctx.fillStyle = INK;
    ctx.fillText(name, at + size * 1.2, y);
    at += ctx.measureText(name).width + size * 1.75;
  });
  ctx.fillStyle = '#5a3416';
  ctx.fillText(more, at, y);
}

/** One printed line inside its own strip of the page. */
function paintLine(ctx, { mark, text, by, red, people, order }, x, y, w, h, lines) {
  if (red) {
    const { size, rows } = setWords(ctx, text, x, y, w, Math.min(h * 0.68, w * 0.16), RED, { lines, tall: h * 0.8, draw: false });
    const top = y + (h - size * (rows * 1.12 - 0.2)) / 2;
    setWords(ctx, text, x, top, w, size, RED, { lines, centre: true });
    // Too much ink. It runs.
    const random = seeded(9);
    ctx.fillStyle = RED;
    const from = top + size * (0.76 + (rows - 1) * 1.12);
    const { a: scale } = ctx.getTransform();
    const foot = ctx.getImageData(0, Math.round((from - size * 0.05) * scale), ctx.canvas.width, 1).data;
    const feet = Array.from({ length: Math.floor(w) }, (_, n) => x + n).filter(at => [-0.03, 0, 0.03].every(by => foot[Math.round((at + size * by) * scale) * 4 + 3] > 200));
    for (let n = 0; n < 9 && feet.length; n++) {
      const [at, long, wide] = [feet[Math.floor((n + random()) / 9 * feet.length)], size * (0.12 + random() * 0.4), size * 0.035];
      ctx.beginPath();
      ctx.moveTo(at - wide, from);
      ctx.lineTo(at - wide * 0.6, from + long);
      ctx.arc(at, from + long, wide * 1.2, Math.PI, 0, true);
      ctx.lineTo(at + wide, from);
      ctx.fill();
    }
    return;
  }
  const r = Math.min(h * 0.36, w * 0.09);
  const middle = y + h / 2;
  if (mark === 'soldiers') {
    SOLDIERS.forEach((_, n) => {
      const coin = document.createElement('canvas');
      coin.width = coin.height = 150;
      strikeCoin(coin.getContext('2d'), n);
      const small = r * 1.24;
      ctx.drawImage(coin, x + r + [-0.5, 0.62, 0.06][n] * r * 0.95 - small / 2, middle + [-0.42, -0.42, 0.5][n] * r - small / 2, small, small);
    });
  } else if (mark) seal(ctx, x + r, middle, r, mark);
  const left = mark ? x + r * 2 + w * 0.022 : x;
  const named = people?.length > 0;
  const wide = x + w - left;
  const fit = setWords(ctx, text, left, y, wide, Math.min(h * (named ? 0.4 : 0.56), w * 0.115), INK, { lines, tall: h * (named ? 0.5 : 0.82), draw: false });
  const tall = fit.size * (fit.rows * 1.12 - 0.2) + (named ? h * 0.3 : 0);
  const top = middle - tall / 2;
  setWords(ctx, text, left, top, wide, fit.size, INK, { lines, centre: !mark });
  if (named) setNames(ctx, by, people, left, top + tall - h * 0.02, wide, h * 0.2);
  if (order > 0) { ctx.fillStyle = '#6e431c60'; ctx.fillRect(x, y, w, Math.max(1, h * 0.012)); }
}

/** Ink that did not quite take, so it looks pressed and not typed. */
function wear(ctx, w, h) {
  const random = seeded(17);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let n = 0; n < w * h / 260; n++) { ctx.fillStyle = `rgba(0,0,0,${0.15 + random() * 0.5})`; const size = 0.5 + random() ** 4 * 2.6; ctx.fillRect(random() * w, random() * h, size, size * (0.6 + random())); }
  ctx.restore();
}

/** Where each strip begins, as shares of the height. The red line gets the most room. */
function strips(lines) {
  const weights = lines.map(line => (line.red && lines.length > 1 ? 1.12 : 1));
  const all = weights.reduce((sum, weight) => sum + weight, 0);
  const edges = [0.045];
  for (const weight of weights) edges.push(edges.at(-1) + 0.91 * weight / all);
  return edges;
}
function paintInk(ctx, w, h, lines, wrap, margin = 0.05) {
  const edges = strips(lines);
  const side = w * margin;
  lines.forEach((line, n) => paintLine(ctx, { ...line, order: n }, side, edges[n] * h, w - side * 2, (edges[n + 1] - edges[n]) * h, wrap));
  wear(ctx, w, h);
}

/* ---------- Fire ---------- */

/** When each speck of the page catches, from 0 to 1. It starts along the bottom and eats upwards unevenly. */
function burnField(w, h, columns = 200) {
  const rows = Math.max(20, Math.round(columns * h / w));
  const random = seeded(123);
  const layers = [7, 17, 40].map(size => {
    const across = Math.ceil(size) + 2;
    const dots = Float32Array.from({ length: across * across }, random);
    return (x, y) => {
      const [u, v] = [x * size, y * size * rows / columns];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [u - i, v - j].map(t => t * t * (3 - 2 * t));
      const at = (n, m) => dots[(m % across) * across + (n % across)];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  });
  const field = new Float32Array(columns * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const [u, v] = [x / columns, y / rows];
      const far = Math.min(Math.hypot((u - 0.24) * 1.1, 1 - v), Math.hypot((u - 0.86) * 1.2, (1 - v) * 1.05 + 0.08));
      const value = far + layers[0](u, v) * 0.42 + layers[1](u, v) * 0.2 + layers[2](u, v) * 0.1;
      field[y * columns + x] = value;
    }
  }
  // Spread the moments evenly, so that half way through the holding half the page is gone.
  const order = Float32Array.from(field).sort();
  for (let n = 0; n < field.length; n++) {
    let [from, to] = [0, order.length - 1];
    while (from < to) { const middle = (from + to) >> 1; if (order[middle] < field[n]) from = middle + 1; else to = middle; }
    field[n] = from / order.length;
  }
  return { field, columns, rows };
}

/** Burns a painted page away. `draw(share)` shows it that far gone, with the edge still alive. */
function createFire(canvas) {
  const [holes, char] = [document.createElement('canvas'), document.createElement('canvas')];
  let page;
  let burn;
  let size;
  let marks;
  return {
    /** `layers` are the canvases that make up the page. */
    load(w, h, layers) {
      page = layers;
      size = [w, h];
      burn = burnField(w, h);
      for (const node of [holes, char]) { node.width = burn.columns; node.height = burn.rows; }
      marks = [holes, char].map(node => node.getContext('2d').createImageData(burn.columns, burn.rows));
    },
    draw(share, now) {
      if (!page) return;
      const [w, h] = size;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (share >= 1) return;
      for (const layer of page) ctx.drawImage(layer, 0, 0, w, h);
      if (share <= 0) return;
      const front = share * 1.2 - 0.17;
      const flicker = Math.sin(now / 90) * 0.2 + Math.sin(now / 37) * 0.12;
      const [hole, tint] = marks.map(image => image.data);
      for (let n = 0; n < burn.field.length; n++) {
        const over = burn.field[n] - front;
        const at = n * 4;
        hole[at + 3] = over < 0 ? 255 : over < 0.008 ? 255 * (1 - over / 0.008) : 0;
        let paint = [0, 0, 0, 0];
        if (over < 0.02) paint = [255, 176 + flicker * 120, 62, 255];
        else if (over < 0.036) paint = [214, 62, 14, 240];
        else if (over < 0.075) paint = [18, 9, 6, 245];
        else if (over < 0.17) paint = [58, 26, 8, 215 * (1 - (over - 0.075) / 0.095)];
        for (let i = 0; i < 4; i++) tint[at + i] = paint[i];
      }
      holes.getContext('2d').putImageData(marks[0], 0, 0);
      char.getContext('2d').putImageData(marks[1], 0, 0);
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      ctx.globalCompositeOperation = 'source-atop';
      ctx.drawImage(char, 0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(holes, 0, 0, w, h);
      ctx.restore();
    },
    /** A point on the burning edge near a column, for a flame to stand on. */
    edge(share, across) {
      if (!burn || share <= 0 || share >= 1) return null;
      const front = share * 1.2 - 0.17;
      const x = clamp(Math.floor(across * burn.columns), 0, burn.columns - 1);
      for (let y = burn.rows - 1; y >= 0; y--) if (burn.field[y * burn.columns + x] > front) return y === burn.rows - 1 && front < 0.02 ? null : (y + 1) / burn.rows;
      return null;
    },
  };
}

/** Flames that stand along the edge, and sparks that leave it. */
function createFlames(node, count) {
  node.innerHTML = Array.from({ length: count }, (_, n) => html`<svg viewBox="-34 -100 68 110" style="--n:${n}">${flameArt}</svg>`).join('') + '<i></i>'.repeat(count);
  const [flames, sparks] = [[...node.querySelectorAll('svg')], [...node.querySelectorAll('i')]];
  return (fire, share, now) => {
    flames.forEach((flame, n) => {
      const across = (n + 0.5) / count + Math.sin(n * 7.3) * 0.02;
      const y = fire.edge(share, across);
      flame.style.opacity = y === null ? 0 : 1;
      if (y === null) return;
      const lick = calm() ? 1 : 0.86 + Math.sin(now / 83 + n * 2.1) * 0.16 + Math.sin(now / 41 + n) * 0.08;
      flame.style.transform = `translate(-50%, -88%) scale(${(0.8 + (n * 37 % 10) / 20).toFixed(2)}, ${(lick * (0.8 + (n * 53 % 10) / 14)).toFixed(3)})`;
      flame.style.left = `${across * 100}%`;
      flame.style.top = `${y * 100}%`;
      const rise = (now / 1500 + n * 0.37) % 1;
      const spark = sparks[n];
      spark.style.left = `${across * 100 + Math.sin(rise * 6 + n) * 3}%`;
      spark.style.top = `${y * 100 - rise * 60}%`;
      spark.style.opacity = calm() ? 0 : 1 - rise;
    });
    if (share <= 0 || share >= 1) [...flames, ...sparks].forEach(part => { part.style.opacity = 0; });
  };
}

/* ---------- The TV ---------- */

/** The strokes of the press before it prints anything. */
const HAMMERS = [0, 380, 760, 1140];
/** How long the roller takes over a line. The last one is slow, and it stops for nobody. */
const ROLLS = [950, 950, 950, 3600];
const easeOut = t => 1 - (1 - t) ** 3;

/** The press's frame, painted once: a dark wall, two posts and the bed the page lies on. */
function paintFrame(ctx, w, h) {
  const unit = Math.min(w / 100, h / 56.25);
  ctx.fillStyle = '#0b0706';
  ctx.fillRect(0, 0, w, h);
  masonry(ctx, 0, 0, w, h, { ...DARK_STONE, course: unit * 7, seed: 51 });
  gloom(ctx, w, h, '#050202e0', [[w * 0.5, h * 0.35, h * 0.95, 0.7]]);
  glow(ctx, w * 0.5, h * 0.3, h * 0.9, '#8a1a1038');
  const [left, right] = [w / 2 - unit * 41.5, w / 2 + unit * 41.5];
  ctx.fillStyle = '#070403';
  ctx.fillRect(left - unit, 0, right - left + unit * 2, h);
  timber(ctx, left, 0, right - left, h, 210, [[0, '#3a2214'], [0.5, '#2a170d'], [1, '#160b06']]);
  gloom(ctx, w, h, '#05020290', [[w * 0.5, h * 0.4, h * 0.8, 0.9]]);
  for (const x of [left - unit * 3.6, right - unit * 0.4]) {
    timber(ctx, x, -4, unit * 4, h + 8, 220 + Math.round(x), [[0, '#7c5030'], [0.35, '#4d2d18'], [1, '#1c0f08']]);
    ctx.fillStyle = '#080403';
    ctx.fillRect(x + unit * 1.45, 0, unit * 1.1, h);
    for (let n = 0; n < 7; n++) screw(ctx, x + unit * (n % 2 ? 0.75 : 3.3), h * (0.06 + n * 0.145), unit * 0.42, n * 1.3);
  }
}

/** An iron roller cut with letters. `turn` is how far it has rolled, in radians. */
function paintRoller(ctx, w, h, turn, heat) {
  const cap = h * 0.62;
  ctx.clearRect(0, 0, w, h);
  const [top, tall] = [h * 0.13, h * 0.74];
  // The axle and its brass collars.
  ctx.fillStyle = ramp(ctx, 0, h * 0.36, 0, h * 0.64, RAIL);
  ctx.fillRect(0, h * 0.36, w, h * 0.28);
  const iron = [[0, '#0f1014'], [0.16, '#565c69'], [0.27, '#a9b1bf'], [0.4, '#535966'], [0.74, '#1f2229'], [1, '#07080a']];
  ctx.beginPath();
  ctx.roundRect(cap, top, w - cap * 2, tall, h * 0.06);
  ctx.fillStyle = ramp(ctx, 0, top, 0, top + tall, iron);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineCap = ctx.lineJoin = 'round';
  const cut = ['star', 'fish', 'crown', 'eye', 'sun', 'wave', 'jar', 'moon', 'wheel', 'palm'];
  for (let ring = 0; ring < 6; ring++) {
    const angle = ((turn + ring * TAU / 6) % TAU + TAU) % TAU;
    if (angle > Math.PI) continue;
    const y = top + tall / 2 - Math.cos(angle) * tall / 2;
    const squash = Math.sin(angle);
    const across = Math.floor((w - cap * 2) / (h * 0.62));
    for (let n = 0; n < across; n++) {
      ctx.save();
      ctx.translate(cap + (n + 0.5) * (w - cap * 2) / across, y);
      ctx.scale(h / 118, h / 118 * squash);
      const path = new Path2D(markPath(cut[(n * 3 + ring * 7) % cut.length]));
      ctx.strokeStyle = `rgba(214,222,236,${0.34 * squash})`;
      ctx.lineWidth = 5;
      ctx.translate(0.8, 1.4);
      ctx.stroke(path);
      ctx.translate(-0.8, -1.4);
      ctx.strokeStyle = heat ? `rgba(${Math.round(70 + heat * 150)},14,16,.95)` : 'rgba(8,9,12,.92)';
      ctx.stroke(path);
      ctx.restore();
    }
  }
  ctx.fillStyle = ramp(ctx, 0, top, 0, top + tall, [[0, '#000000b0'], [0.24, '#ffffff10'], [0.6, '#00000050'], [1, '#000000d0']]);
  ctx.fillRect(cap, top, w - cap * 2, tall);
  ctx.restore();
  for (const x of [cap - h * 0.13, w - cap - h * 0.13]) {
    ctx.beginPath();
    ctx.roundRect(x, h * 0.04, h * 0.26, h * 0.92, h * 0.05);
    ctx.fillStyle = ramp(ctx, 0, h * 0.04, 0, h * 0.96, RAIL);
    ctx.fill();
    ctx.strokeStyle = '#120905';
    ctx.lineWidth = h * 0.025;
    ctx.stroke();
    stud(ctx, x + h * 0.13, h * 0.26, h * 0.05);
  }
}

/** What the TV shows of the order at this moment, from the scene the host sends. Null when it is not showing. */
export function orderView({ stage, page, order, who, ink, print: press, burn: flame }) {
  if (!order) return null;
  if (stage === 'print' && press) return { page: 'print', order, who, ink, t: press.t, taps: press.taps };
  if (stage === 'burn' && flame) return { page: 'burn', order, who, ink, burn: flame.done };
  return stage === 'story' && page === 'reread' ? { page, order, who, ink } : null;
}

/**
 * The order on the TV. `update(view, seconds)` is called on every frame with what `orderView` gives.
 * view = { page: 'print' | 'reread' | 'burn', order: [street, sign, spear, torch, horse], who: [[{ name, look }…]×3], t, taps, burn }
 */
export function mountTvOrder(root, { sound, still: frozen = calm } = {}) {
  const node = document.createElement('section');
  node.className = 'no-tv';
  node.hidden = true;
  node.innerHTML = html`<canvas class="no-frame"></canvas><div class="no-dim"></div><div class="no-page" role="img"><canvas class="no-paper"></canvas><canvas class="no-ink"></canvas><canvas class="no-stains"></canvas><canvas class="no-ash"></canvas><div class="no-flames" aria-hidden="true"></div></div><canvas class="no-roller"></canvas><div class="no-say" role="status"></div>`;
  root.append(node);
  const find = selector => node.querySelector(selector);
  const [page, paper, ink, ash, roller, say] = ['.no-page', '.no-paper', '.no-ink', '.no-ash', '.no-roller', '.no-say'].map(find);
  const stains = find('.no-stains');
  let printed;
  const fire = createFire(ash);
  const flames = createFlames(find('.no-flames'), 13);
  const unframe = still(find('.no-frame'), paintFrame);
  const play = kind => sound?.effect?.(kind);
  let view = null;
  let key;
  let edges = [];
  let clock = 0;
  let told;
  let heard;
  let taps = 0;
  /** The page is on springs: a stroke or a tap knocks it, and it comes back. */
  let knock = [0, 0, 0, 0];
  let burnt = 0;
  let painted = '';
  let ready = false;
  fonts().then(() => { ready = true; painted = ''; });

  function paint() {
    const [w, h] = [page.clientWidth, page.clientHeight];
    const hands = view.ink ?? [];
    const now = `${key} ${w} ${h} ${ready}`;
    // Keep the wet ink separate. A new hand should never mean reprinting the paper.
    if (!w || !h) return;
    const wet = JSON.stringify([now, hands]);
    if (painted === now && printed === wet) return;
    const lines = orderLines(view.order).map((line, n) => ({ ...line, people: view.who?.[n] ?? [] }));
    if (printed !== wet) {
      printed = wet;
      const ctx = sharpen(stains, w, h, 1.5);
      hands.forEach(({ look }, n) => {
        const row = (n >> 1) % 8;
        stain(ctx, w * (n % 2 ? 0.047 : 0.953), h * (0.56 + [0, -1, 1, -2, 2, -3, 3, -4][row] * 0.115), h * 0.046, look);
      });
      const names = hands.length ? ` Handprints from the press. ${hands.map(hand => hand.name).join(', ')}.` : '';
      const words = lines.map(({ text, by, people }) => `${text} ${people.length ? `${by} ${people.map(({ name }) => name).join(', ')}.` : ''}`).join(' ');
      setAttr(page, 'aria-label', `Herod’s order. ${words}${names}`);
    }
    if (painted === now) return;
    painted = now;
    edges = strips(lines);
    paintPaper(sharpen(paper, w, h, 1.5), w, h);
    paintInk(sharpen(ink, w, h, 1.5), w, h, lines, 1, 0.08);
    sharpen(ash, w, h, 1);
    fire.load(w, h, [paper, ink, stains]);
    burnt = -1;
  }
  function speak(rows) {
    const said = JSON.stringify(rows);
    if (say.dataset.key === said) return;
    say.dataset.key = said;
    say.replaceChildren(...rows.map((text, loud) => { const line = document.createElement(loud ? 'strong' : 'p'); line.textContent = text; return line; }));
  }
  const thump = (x, y) => { knock[2] += x; knock[3] += y; };

  /** Plays what falls between two moments, unless the TV has only just joined. */
  function cues(from, to) {
    if (to < from || to - from > 600) return;
    const passed = at => from < at && at <= to;
    if (HAMMERS.some(passed)) { play('stamp'); thump(0, 90); }
    LINES.slice(0, 3).forEach(at => { for (let n = 0; n < 3; n++) if (passed(at + 250 + n * 290)) { play(n ? 'detent' : 'stamp'); thump(n % 2 ? 14 : -14, 60); } });
    for (let n = 0; n < 9; n++) if (passed(LINES[3] + 100 + n * 400)) { play(n % 3 ? 'detent' : 'stamp'); thump(n % 2 ? 9 : -9, 34); }
    if (passed(PRINT_AT.late)) { play('twist'); thump(0, 150); }
    if (passed(PRINT_AT.gone)) play('slide');
  }

  /** Where the middle of the roller is, and how far down the ink shows, both as shares of the page. */
  function rolling(t) {
    const half = roller.clientHeight / 2 / (page.clientHeight || 1);
    let [at, shown] = [-half * 0.3, 0];
    LINES.forEach((from, n) => {
      if (t < from) return;
      const [top, bottom] = [n ? edges[n] : 0, n === 3 ? 1 : edges[n + 1]];
      const rest = n ? top + half : -half * 0.3;
      const back = clamp((t - from) / 250, 0, 1);
      const raw = clamp((t - from - 250) / ROLLS[n], 0, 1);
      // Three strokes to a line. The last line comes in nine short ones.
      const strokes = n === 3 ? 9 : 3;
      const share = raw >= 1 ? 1 : (Math.floor(raw * strokes) + easeOut((raw * strokes) % 1)) / strokes;
      at = rest + (top - rest) * back + (bottom + half - top) * share;
      shown = clamp(at, top, bottom);
    });
    return { at, shown };
  }

  return {
    update(next, seconds = 0) {
      if (!next) {
        if (view) { view = null; key = undefined; node.hidden = true; }
        return;
      }
      const fresh = !view || view.page !== next.page;
      view = next;
      node.hidden = false;
      const quiet = frozen();
      const now = performance.now();
      if (fresh) {
        node.dataset.page = view.page;
        clock = view.t ?? 0;
        heard = clock > 600 ? clock : -1;
        told = view.t;
        taps = view.taps ?? 0;
        knock = [0, 0, 0, 0];
        burnt = -1;
        speak([]);
      }
      key = JSON.stringify([view.order, view.who]);
      paint();
      // The host's clock moves in steps, so run our own between them and follow gently.
      clock += seconds * 1000;
      if (view.t !== told) { told = view.t; clock = Math.abs(clock - told) > 400 ? told : clock + (told - clock) * 0.15; }
      for (let left = Math.min(seconds, 0.1); left > 0; left -= 1 / 120) {
        const slice = Math.min(left, 1 / 120);
        for (const n of [0, 1]) { knock[n + 2] += (-knock[n] * 900 - knock[n + 2] * 16) * slice; knock[n] += knock[n + 2] * slice; }
      }
      const printing = view.page === 'print';
      if (printing) {
        const t = clock;
        cues(heard, t);
        heard = Math.max(heard, t);
        if ((view.taps ?? 0) > taps) { const hits = Math.min(4, view.taps - taps); thump((view.taps % 2 ? 1 : -1) * 70 * hits, -46 * hits); play('click'); }
        taps = view.taps ?? 0;
        const { at, shown } = rolling(t);
        const gone = clamp((t - PRINT_AT.gone) / 1300, 0, 1) ** 2;
        ink.style.clipPath = `inset(0 0 ${((1 - shown) * 100).toFixed(2)}% 0)`;
        const [x, y] = quiet ? [0, 0] : knock;
        page.style.transform = `translate(${x.toFixed(2)}px, ${(y - gone * (page.offsetTop + page.clientHeight) * 1.05).toFixed(2)}px) rotate(${(x * 0.09).toFixed(3)}deg)`;
        roller.style.transform = `translateY(${(page.offsetTop + at * page.clientHeight - roller.clientHeight / 2 + y * 0.35 + gone * node.clientHeight * 0.8).toFixed(1)}px)`;
        const face = `${at.toFixed(4)} ${roller.clientWidth} ${t > LINES[3]}`;
        if (roller.dataset.face !== face && roller.clientWidth) {
          roller.dataset.face = face;
          if (roller.dataset.size !== `${roller.clientWidth} ${roller.clientHeight}`) { roller.dataset.size = `${roller.clientWidth} ${roller.clientHeight}`; sharpen(roller, roller.clientWidth, roller.clientHeight, 1.5); }
          paintRoller(roller.getContext('2d'), roller.clientWidth, roller.clientHeight, at * page.clientHeight / (roller.clientHeight * 0.37), clamp((t - PRINT_AT.silence) / 1500, 0, 1));
        }
        node.toggleAttribute('data-hush', t >= PRINT_AT.silence);
        node.toggleAttribute('data-gone', t >= PRINT_AT.gone + 500);
        speak(t >= PRINT_AT.gone + 900 ? ORDER_SAYS.print : []);
      } else {
        node.removeAttribute('data-hush');
        node.removeAttribute('data-gone');
        ink.style.clipPath = '';
        page.style.transform = '';
        speak(ORDER_SAYS[view.page]);
      }
      const burning = view.page === 'burn';
      node.toggleAttribute('data-burning', burning);
      if (burning) {
        const goal = clamp(view.burn ?? 0, 0, 1);
        burnt = burnt < 0 ? goal : goal >= 1 ? Math.min(1, burnt + seconds * 0.6) : burnt + (goal - burnt) * Math.min(1, seconds * 5);
        fire.draw(burnt, quiet ? 0 : now);
        flames(fire, burnt, now);
        node.style.setProperty('--burn', burnt.toFixed(3));
      }
    },
    dispose() { unframe(); node.remove(); },
  };
}

/* ---------- The phone ---------- */

function panel(body, name, inside) {
  const root = document.createElement('div');
  root.className = `nc-i no-phone no-${name}`;
  root.innerHTML = inside;
  body.append(root);
  return { root, find: selector => root.querySelector(selector) };
}
/** The panel a phone opens for the order, from the state the host sends. Null when there is none. */
export function orderAct({ stage, page, order, print: press, burn: flame }) {
  if (!order) return null;
  if (stage === 'print' && press) return { kind: 'print', ...press };
  if (stage === 'burn' && flame) return { kind: 'burn', burn: flame.done };
  return stage === 'story' && page === 'reread' ? { kind: 'reread' } : null;
}
/** The lines this player gave Herod, one bit each in `mine`, or what is left for somebody who gave him none. */
function ownLines(state, otherwise) {
  const lines = orderLines(state.order).map((line, n) => ({ ...line, at: LINES[n] }));
  const mine = lines.slice(0, 3).filter((_, n) => (state.mine >> n) & 1);
  return mine.length ? mine : [otherwise(lines)];
}

/** A page on the phone, with its two layers of paper and ink. */
function mountPage(find, done) {
  const [paper, ink] = [find('.no-paper'), find('.no-ink')];
  let lines;
  let hand;
  let ready = false;
  const box = find('.no-page');
  function paint() {
    const [w, h] = [box.clientWidth, box.clientHeight];
    if (!w || !h || !lines) return;
    paintPaper(sharpen(paper, w, h), w, h);
    const radius = hand == null ? 0 : Math.min(w, h) * 0.085;
    const ctx = sharpen(ink, w, h);
    paintInk(ctx, w, h - radius * 1.8, lines, 3);
    if (radius) stain(ctx, w * 0.76, h - radius * 1.28, radius, hand);
    done?.(w, h, [paper, ink]);
    if (!ready) fonts().then(() => { if (!ready) { ready = true; paint(); } });
  }
  const watcher = new ResizeObserver(paint);
  watcher.observe(box);
  return {
    /** Paints again only when the words change. */
    show(next, state) {
      hand = state.ink ? state.you.look : null;
      const key = JSON.stringify([next.map(line => line.text), hand]);
      if (box.dataset.key === key) return;
      box.dataset.key = key;
      lines = next;
      box.setAttribute('aria-label', next.map(line => line.text).join(' ') + (hand == null ? '' : ' Your handprint from the press.'));
      paint();
    },
    /** How many of the lines have been struck. */
    reveal(count) { ink.style.clipPath = `inset(0 0 ${((1 - (count ? count >= lines.length ? 1 : strips(lines)[count] : 0)) * 100).toFixed(2)}% 0)`; },
    dispose() { watcher.disconnect(); },
  };
}
const PAGE = '<div class="no-page" role="img"><canvas class="no-paper"></canvas><canvas class="no-ink"></canvas><i class="no-wax" aria-hidden="true"></i></div>';
const backdrop = (ctx, w, h) => {
  timber(ctx, 0, 0, w, h, 77, [[0, '#452917'], [0.5, '#301b0f'], [1, '#170c07']]);
  gloom(ctx, w, h, '#060203d8', [[w * 0.42, h * 0.45, Math.max(w, h) * 0.62, 0.9]]);
};

function print(body, send) {
  const { root, find } = panel(body, 'print', html`<canvas class="nc-stone"></canvas>${PAGE}<p class="nc-riddle" role="status"></p>
    <div class="no-stop"><canvas></canvas><button type="button"><span>Stop the press</span></button></div>`);
  const sheet = mountPage(find);
  const button = find('.no-stop button');
  const undraw = [still(find('.nc-stone'), backdrop), still(find('.no-stop canvas'), (ctx, w, h) => {
    ctx.fillStyle = ramp(ctx, 0, 0, w * 0.4, h, [[0, '#6d7583'], [0.3, '#3a404b'], [0.7, '#23272f'], [1, '#0e1014']]);
    ctx.fillRect(0, 0, w, h);
    tarnish(ctx, w, h, 0.5);
    grain(ctx, w, h, 0.7);
    gloom(ctx, w, h, '#050203c0', [[w * 0.45, h * 0.45, Math.max(w, h) * 0.6, 0.95]]);
    for (const x of [18, w - 18]) for (const y of [18, h - 18]) screw(ctx, x, y, 7, x + y);
  })];
  let act;
  let struck = 0;
  let live = false;
  function press() {
    if (!act?.stop || button.disabled) return;
    send({ kind: 'stop' });
    buzz(35);
    if (!calm()) root.animate([{ transform: 'translate(0)' }, { transform: `translate(${Math.random() > 0.5 ? 5 : -5}px, 4px)` }, { transform: 'translate(-2px, -2px)' }, { transform: 'translate(0)' }], 160);
  }
  // Every hit counts, so it answers on the way down.
  button.addEventListener('pointerdown', event => { if (!event.button) press(); });
  button.addEventListener('click', event => { if (event.detail === 0) press(); });
  return {
    update(next, state) {
      const first = !act;
      act = next;
      const lines = ownLines(state, all => (state.mine & 8 ? { text: 'You pulled the press.', at: LINES[2] } : all[3]));
      sheet.show(lines, state);
      const count = lines.filter(line => act.t >= line.at).length;
      sheet.reveal(count);
      if (count > struck && !first) {
        buzz([40, 60, 90]);
        if (!calm()) find('.no-page').animate([{ transform: 'scale(1.06)' }, { transform: 'scale(.985)' }, { transform: 'scale(1)' }], 260);
      }
      struck = count;
      root.toggleAttribute('data-told', count > 0);
      setText(find('.nc-riddle'), !count ? 'Look at the TV.' : lines[0].mark ? 'You told him this.' : 'Look at the TV.');
      const late = act.t >= PRINT_AT.late || (live && !act.stop);
      root.toggleAttribute('data-stop', Boolean(act.stop) || late);
      root.toggleAttribute('data-late', late);
      if (state.ink && !button.querySelector('.no-hand')) {
        const mark = handprint(state.you.look);
        mark.setAttribute('aria-hidden', 'true');
        button.append(mark);
      }
      if (act.stop && !live) { live = true; buzz([80, 50, 80]); button.focus({ preventScroll: true }); }
      if (late && !button.disabled) { button.disabled = true; if (!first) buzz(260); }
      setText(button.firstElementChild, late ? 'Too late.' : 'Stop the press');
    },
    dispose() { sheet.dispose(); undraw.forEach(stop => stop()); root.remove(); },
  };
}

function reread(body) {
  const { root, find } = panel(body, 'reread', html`<canvas class="nc-stone"></canvas>${PAGE}<p class="nc-riddle"></p>`);
  const sheet = mountPage(find);
  const undraw = still(find('.nc-stone'), backdrop);
  root.toggleAttribute('data-told', true);
  return {
    update(_, state) {
      const lines = ownLines(state, all => all[3]);
      sheet.show(lines, state);
      setText(find('.nc-riddle'), lines[0].red ? 'He is looking for them.' : 'You told him this.');
    },
    dispose() { sheet.dispose(); undraw(); root.remove(); },
  };
}

function burn(body, send) {
  const { root, find } = panel(body, 'burn', html`<canvas class="nc-stone"></canvas><div class="no-hold" role="button" tabindex="0" aria-label="Hold to burn it">${PAGE}<canvas class="no-ash"></canvas><div class="no-flames" aria-hidden="true"></div></div>
    <svg class="no-taper" viewBox="-34 -100 68 150" aria-hidden="true"><g>${flameArt}</g><path d="M-1.500 2V-14" stroke="#120805" stroke-width="3"/><path d="M-10 6Q0-2 10 6V52H-10Z" fill="#e8d3a4" stroke="#2a160b" stroke-width="2"/><path d="M-9 10Q-6 22-7 30M4 7Q8 14 6 20" stroke="#fff6dc" stroke-width="3" fill="none" stroke-linecap="round"/></svg>
    <p class="nc-riddle">Hold to burn it</p>`);
  const hold = find('.no-hold');
  const taper = find('.no-taper');
  const ash = find('.no-ash');
  const fire = createFire(ash);
  const flames = createFlames(find('.no-flames'), 7);
  const undraw = still(find('.nc-stone'), backdrop);
  let act;
  let burnt = -1;
  let holding = false;
  let told = false;
  let tick = 0;
  const sheet = mountPage(find, (w, h, layers) => { sharpen(ash, w, h, 1.5); fire.load(w, h, layers); motion.run(); });
  const motion = animator(seconds => {
    if (!act) return false;
    const now = performance.now();
    const goal = clamp(act.burn ?? 0, 0, 1);
    burnt = burnt < 0 ? goal : goal >= 1 ? Math.min(1, burnt + seconds * 0.6) : burnt + (goal - burnt) * Math.min(1, seconds * 5);
    fire.draw(burnt, calm() ? 0 : now);
    flames(fire, burnt, now);
    root.toggleAttribute('data-gone', burnt >= 1);
    if (holding && now - tick > 420) { tick = now; buzz(8); }
    return true;
  });
  /** Tells the host only when it changes, and tries again if the message was not sent. */
  function tell() { if (told !== holding && send({ kind: 'hold', on: holding }) !== false) told = holding; }
  function light(on) {
    if (holding === on) return;
    holding = on;
    root.toggleAttribute('data-held', on);
    if (!on) taper.removeAttribute('style');
    tell();
  }
  const follow = event => {
    const { x, y } = localPoint(event, root);
    taper.style.left = `${x}px`;
    taper.style.top = `${y}px`;
  };
  oneFinger(hold, { start(event) { if (!act || act.burn >= 1) return false; light(true); follow(event); return true; }, move: follow, end: () => light(false) });
  const isHold = event => event.key === ' ' || event.key === 'Enter';
  hold.addEventListener('keydown', event => { if (isHold(event)) { event.preventDefault(); if (act && !(act.burn >= 1)) light(true); } });
  hold.addEventListener('keyup', event => { if (isHold(event)) { event.preventDefault(); light(false); } });
  hold.addEventListener('blur', () => light(false));
  return {
    update(next, state) {
      const first = !act;
      act = next;
      sheet.show(ownLines(state, all => all[3]), state);
      tell();
      motion.run();
      setText(find('.nc-riddle'), act.burn >= 1 ? '' : 'Hold to burn it');
      if (first) hold.focus({ preventScroll: true });
    },
    dispose() { light(false); motion.stop(); sheet.dispose(); undraw(); root.remove(); },
  };
}

export const ORDER = { print, reread, burn };

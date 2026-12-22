/**
 * The two jobs everybody does together: the four-ring press and the bar on the great door.
 * Phones get TOGETHER (same shape as ACTIVITIES); the TV gets one overlay for each. Both screens share the same painted machine.
 * Nothing here explains itself in words. The press only carries a riddle, and its chains show which ring drags which.
 */
import { LOOKS } from '../../looks.mjs';
import { localPoint } from './turn.mjs';

const html = String.raw;
const RIDDLE = 'It speaks its master’s name first.';
/** How long to trust a move made here before going back to what the host says. */
const TRUST_MS = 1200;
const SEND_MS = 70;
/** A chained ring starts to move just after the one that drags it, so the eye sees which is which. */
const TUG_DELAY = 0.1;
const TUG_SECONDS = 0.8;
const NOTCHES = 12;
/** The host allows 350 ms each way. Judge a little tighter here, to allow for the trip. */
const ON_BEAT_MS = 300;
const PULL_GAP_MS = 250;
/** What even the quickest message spends on the way from the host. */
const TRIP_MS = 40;

const mod = (value, size) => ((value % size) + size) % size;
/** The short way round a circle, from -size/2 to size/2. */
const wrap = (value, size) => mod(value + size / 2, size) - size / 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
const setLabel = (node, value) => { if (node.getAttribute('aria-label') !== value) node.setAttribute('aria-label', value); };

/* ---------- Shared plumbing ---------- */

/** Reduced motion can come from the device or from the arcade's own setting on the TV. */
function motion(node) {
  const media = node.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  return () => media.matches || Boolean(node.closest('[data-still]'));
}

function animate(draw) {
  let last = performance.now();
  let frame = requestAnimationFrame(function step(now) {
    frame = requestAnimationFrame(step);
    const seconds = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    draw(seconds, now);
  });
  return () => cancelAnimationFrame(frame);
}

/** Size a canvas to its box in real pixels. Returns null while it has no size. */
function fit(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const scale = Math.min(2, canvas.ownerDocument.defaultView.devicePixelRatio || 1);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext('2d');
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  return { pen, width, height, scale };
}

/** A clerk's badge as a little mosaic, so the shape reads without the colour. */
function mosaic(look) {
  const stones = LOOKS[look].badge.flatMap((row, y) => [...row].map((dot, x) => (dot === '#' ? `<rect x="${x + 0.05}" y="${y + 0.05}" width=".9" height=".9" rx=".16"/>` : ''))).join('');
  return `<svg viewBox="-1.3 -1.3 9.6 9.6" aria-hidden="true">${stones}</svg>`;
}
const GLOVE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 45V33L6 25c-3-3 1-7 4-5l6 5V9c0-4 5-4 5 0v11V5c0-4 6-4 6 0v15V7c0-4 5-4 5 0v14l1-9c0-4 5-3 5 0v17c0 5-3 8-4 11v5Z"/><path d="M14 38h21M21 20v5m6-5v5m5-4v4"/></svg>';

/* ---------- Paint: metal, timber, rope and chain ---------- */

function seeded(seed) {
  let state = seed;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

function blank(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

let grime;
/** Soft blotches of tarnish and fine pits, made once and laid over everything painted here. */
function grimeTile() {
  if (grime) return grime;
  const size = 256;
  const random = seeded(71);
  const layers = [8, 16, 32, 64].map(cells => ({ cells, dots: Array.from({ length: cells * cells }, random) }));
  grime = blank(size, size);
  const pen = grime.getContext('2d');
  const image = pen.createImageData(size, size);
  const ease = t => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let value = 0;
      layers.forEach(({ cells, dots }, depth) => {
        const u = (x / size) * cells;
        const v = (y / size) * cells;
        const left = Math.floor(u);
        const top = Math.floor(v);
        const at = (a, b) => dots[(b % cells) * cells + (a % cells)];
        const across = ease(u - left);
        value += mix(mix(at(left, top), at(left + 1, top), across), mix(at(left, top + 1), at(left + 1, top + 1), across), ease(v - top)) / 2 ** (depth + 1);
      });
      const pit = random() > 0.985 ? 0.3 : 0;
      image.data.set([14, 12, 14, clamp((value - 0.4) * 1.5 + pit, 0, 0.62) * 255], (y * size + x) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  return grime;
}
function tarnish(pen, width, height, strength) {
  pen.save();
  pen.globalCompositeOperation = 'source-atop';
  pen.globalAlpha = strength;
  pen.fillStyle = pen.createPattern(grimeTile(), 'repeat');
  pen.fillRect(0, 0, width, height);
  pen.restore();
}

function ramp(pen, x0, y0, x1, y1, stops) {
  const gradient = pen.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, colour]) => gradient.addColorStop(at, colour));
  return gradient;
}
function glow(pen, x, y, radius, colour, clear) {
  const gradient = pen.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, colour);
  gradient.addColorStop(1, clear);
  pen.fillStyle = gradient;
  pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
const RAIL = [[0, '#2b170b'], [0.16, '#8c5f2b'], [0.27, '#e9c07a'], [0.42, '#b07b39'], [0.74, '#5c3517'], [1, '#170c08']];
const PLATE = [[0, '#4a2c14'], [0.13, '#b98645'], [0.24, '#8a5b28'], [0.5, '#c79a58'], [0.78, '#7e5122'], [0.9, '#ad7c3d'], [1, '#432610']];

function box(pen, x, y, width, height, radius, fill, stroke, line = 2) {
  pen.beginPath();
  pen.roundRect(x, y, width, height, radius);
  if (fill) { pen.fillStyle = fill; pen.fill(); }
  if (stroke) { pen.lineWidth = line; pen.strokeStyle = stroke; pen.stroke(); }
}
/** A round bar lying across, lit from above. */
const rail = (pen, x, y, width, height) => box(pen, x, y, width, height, 2, ramp(pen, 0, y, 0, y + height, RAIL), '#150b07', Math.max(1, height * 0.06));

function screw(pen, x, y, radius, turn) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.beginPath(); pen.arc(0, 0, radius, 0, 7);
  pen.fillStyle = ramp(pen, 0, -radius, 0, radius, RAIL); pen.fill();
  pen.lineWidth = radius * 0.22; pen.strokeStyle = '#150b07'; pen.stroke();
  pen.beginPath(); pen.moveTo(-radius * 0.65, 0); pen.lineTo(radius * 0.65, 0);
  pen.lineWidth = radius * 0.3; pen.strokeStyle = '#26130a'; pen.stroke();
  pen.restore();
}
function stud(pen, x, y, radius) {
  const dome = pen.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.1, x, y, radius);
  dome.addColorStop(0, '#f0c98a'); dome.addColorStop(0.35, '#8a6233'); dome.addColorStop(1, '#1b0f08');
  pen.beginPath(); pen.arc(x, y + radius * 0.18, radius * 1.15, 0, 7); pen.fillStyle = '#040305a0'; pen.fill();
  pen.beginPath(); pen.arc(x, y, radius, 0, 7); pen.fillStyle = dome; pen.fill();
}

/** Links along a hanging curve. `sag` is how far the middle drops, and `heat` warms the links near `spot` (0 to 1 along). */
function chain(pen, from, to, sag, size, heat, spot) {
  const span = Math.hypot(to.x - from.x, to.y - from.y);
  const count = Math.max(3, Math.round((span * 1.2) / (size * 0.82)));
  const at = t => ({ x: mix(from.x, to.x, t), y: mix(from.y, to.y, t) + sag * 4 * t * (1 - t) });
  pen.save();
  pen.lineCap = 'round';
  // Edge-on links first, so the flat ones overlap them on both sides.
  for (const flat of [false, true]) {
    for (let n = 0; n < count; n += 1) {
      if ((n % 2 === 0) !== flat) continue;
      const a = at(n / count);
      const b = at((n + 1) / count);
      const warm = heat * Math.max(0, 1 - Math.abs((n + 0.5) / count - spot) * 1.6);
      pen.save();
      pen.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
      pen.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      const long = Math.hypot(b.x - a.x, b.y - a.y) * 0.5 + size * 0.24;
      const wide = size * 0.34;
      const trace = (width, colour, lift) => {
        pen.beginPath();
        if (flat) pen.roundRect(-long, -wide + lift, long * 2, wide * 2, wide); else { pen.moveTo(-long * 0.85, lift); pen.lineTo(long * 0.85, lift); }
        pen.lineWidth = width; pen.strokeStyle = colour; pen.stroke();
      };
      trace(size * 0.42, '#07080c', 0);
      trace(size * 0.27, `rgb(${mix(104, 255, warm)}, ${mix(112, 176, warm)}, ${mix(130, 74, warm)})`, 0);
      trace(size * 0.08, warm > 0.05 ? '#fff3c4' : '#c3ccda', -size * 0.06);
      pen.restore();
    }
  }
  pen.restore();
}

/** A twisted rope between two points. `twist` slides the strands along as it runs. */
function rope(pen, x0, y0, x1, y1, width, twist) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  pen.save();
  pen.translate(x0, y0);
  pen.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
  pen.beginPath(); pen.rect(-width / 2, 0, width, length); pen.clip();
  pen.fillStyle = ramp(pen, -width / 2, 0, width / 2, 0, [[0, '#3a2413'], [0.3, '#c09257'], [0.48, '#e8c78c'], [0.72, '#94683a'], [1, '#28170c']]);
  pen.fillRect(-width / 2, 0, width, length);
  const step = width * 0.62;
  for (let y = mod(twist, step) - step * 2; y < length + step * 2; y += step) {
    const strand = (shift, colour, line) => {
      pen.beginPath();
      pen.moveTo(-width * 0.55, y + shift + width * 0.42);
      pen.bezierCurveTo(-width * 0.1, y + shift + width * 0.36, width * 0.1, y + shift - width * 0.3, width * 0.55, y + shift - width * 0.38);
      pen.lineWidth = line; pen.strokeStyle = colour; pen.stroke();
    };
    strand(0, '#2a170bcc', width * 0.13);
    strand(width * 0.1, '#ffe7b555', width * 0.05);
    strand(width * 0.3, '#5d3c1c66', width * 0.03);
  }
  pen.restore();
}

/** Old cedar: long wavering grain, a knot and a few splits. */
function timber(pen, x, y, width, height, seed, tone) {
  const random = seeded(seed);
  const along = width > height;
  const long = along ? width : height;
  const wide = along ? height : width;
  pen.save();
  pen.beginPath(); pen.rect(x, y, width, height); pen.clip();
  pen.translate(x, y);
  if (!along) pen.transform(0, 1, 1, 0, 0, 0);
  pen.fillStyle = ramp(pen, 0, 0, 0, wide, tone);
  pen.fillRect(0, 0, long, wide);
  const knot = { x: long * (0.2 + random() * 0.6), y: wide * (0.3 + random() * 0.4), size: wide * 0.16 };
  const lines = Math.round(clamp(wide / 1.7, 14, 60));
  for (let n = 0; n < lines; n += 1) {
    const base = (n + random()) * (wide / lines);
    const phase = random() * 6;
    pen.beginPath();
    for (let s = 0; s <= long + 12; s += 12) {
      const near = Math.exp(-(((s - knot.x) / (knot.size * 2.6)) ** 2));
      const bend = near * (base < knot.y ? -1 : 1) * knot.size * Math.exp(-Math.abs(base - knot.y) / (knot.size * 2));
      pen.lineTo(s, base + Math.sin(s / (long * 0.13) + phase) * wide * 0.012 + bend);
    }
    pen.lineWidth = 0.5 + random() * 1.3;
    pen.strokeStyle = random() > 0.32 ? `rgba(12, 5, 4, ${0.18 + random() * 0.4})` : `rgba(255, 205, 140, ${0.05 + random() * 0.1})`;
    pen.stroke();
  }
  pen.beginPath(); pen.ellipse(knot.x, knot.y, knot.size * 1.05, knot.size * 0.55, 0, 0, 7);
  pen.fillStyle = '#0f0706b0'; pen.fill();
  pen.restore();
}

/* ---------- The press ---------- */

/**
 * Ten carved marks go round each ring. They start in a different place on every ring, and they aren't numerals:
 * the answer is all four rings at nought, so numerals (or four matching marks) would give it away without reading the paper.
 */
const MARKS = [
  ['star', 'm0-17 5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1Z'],
  ['moon', 'M6-16a17 17 0 1 0 9 26A14 14 0 0 1 6-16Z'],
  ['fish', 'M-18 0c8-13 20-13 27 0C2 13-10 13-18 0ZM9 0l9-9V9ZM-9-2v1'],
  ['jar', 'M-8-16H8M-5-16v7c-11 6-9 20-2 25H7c7-5 9-19-2-25v-7M-11 2h22'],
  ['sun', 'M-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M0-18v5M0 13v5M-18 0h5M13 0h5M-13-13l4 4M9 9l4 4M-13 13l4-4M9-9l4-4'],
  ['eye', 'M-19 0C-10-14 10-14 19 0 10 12-10 12-19 0ZM-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0'],
  ['palm', 'M0 17C2 6 1 0 0-6M0-7c-5-9-13-7-16-1M0-7c5-9 13-7 16-1M0-7c-9-1-13 4-13 10M0-7c9-1 13 4 13 10M0-7v-9'],
  ['wave', 'M-18-6c6-9 11-9 13-2s7 6 11 0 9-5 12-1M-18 8c6-9 11-9 13-2s7 6 11 0 9-5 12-1'],
  ['crown', 'M-15 13h30M-15 8-17-10l10 8L0-15 7-2l10-8-2 18Z'],
  ['wheel', 'M-16 0a16 16 0 1 0 32 0a16 16 0 1 0-32 0M0-16v32M-14-8l28 16M-14 8 14-8'],
];
const STARTS = [3, 8, 1, 6];
const markOn = (ring, value) => MARKS[(value + STARTS[ring]) % 10][0];

/** Project the engraving round the cylinder: face-on at the pointer, foreshortened as it rolls away. */
function engraving(offset) {
  const distance = wrap(offset, 10);
  const angle = Math.min(2.5, Math.abs(distance)) * Math.PI / 5;
  const depth = Math.max(0, Math.cos(angle));
  return `translate(50 ${64 + Math.sign(distance) * 84 * Math.sin(angle)}) scale(${Math.max(0.001, depth ** 1.4)} ${Math.max(0.001, depth ** 2.4)})`;
}

let drums = 0;
function createDrum(ring) {
  drums += 1;
  const id = `nt-drum-${drums}`;
  const node = document.createElement('span');
  node.className = 'nt-drum';
  node.innerHTML = html`<svg viewBox="0 0 100 128" aria-hidden="true"><defs>
    <linearGradient id="${id}-gold" x2="0" y2="1"><stop stop-color="#1c0d07"/><stop offset=".1" stop-color="#6b4319"/><stop offset=".24" stop-color="#b98440"/><stop offset=".36" stop-color="#f7dc9e"/><stop offset=".52" stop-color="#e2b768"/><stop offset=".68" stop-color="#b98240"/><stop offset=".85" stop-color="#683d18"/><stop offset="1" stop-color="#180b06"/></linearGradient>
    <linearGradient id="${id}-edge"><stop stop-color="#120804" stop-opacity=".8"/><stop offset=".22" stop-color="#fff1b8" stop-opacity=".06"/><stop offset=".5" stop-color="#ffefb9" stop-opacity=".16"/><stop offset=".78" stop-color="#fff7b8" stop-opacity=".03"/><stop offset="1" stop-color="#120702" stop-opacity=".8"/></linearGradient>
    <filter id="${id}-worn" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".42 .02" numOctaves="4" seed="${ring + 4}"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .05  0 0 0 0 .03  2.4 0 0 0 -.95"/></filter>
    <clipPath id="${id}-window"><rect x="19" y="3" width="62" height="122"/></clipPath><clipPath id="${id}-all"><rect x="5" y="1" width="90" height="126" rx="7"/></clipPath></defs>
    <rect x="5" y="1" width="90" height="126" rx="7" fill="url(#${id}-gold)" stroke="#0d0604" stroke-width="2"/>
    <g clip-path="url(#${id}-all)"><rect x="5" y="1" width="90" height="126" filter="url(#${id}-worn)" opacity=".5"/></g>
    <rect x="6" y="2" width="88" height="124" rx="7" fill="url(#${id}-edge)"/>
    <path class="nt-flange" d="M11.500 3v122m77-122v122" stroke-width="9"/>
    <path d="M12 6v116m76-116v116" stroke="#1b0b06" stroke-dasharray="2 3.800" stroke-width="9" opacity=".8"/>
    <path d="M12 8v116m76-116v116" stroke="#fff0bd" stroke-dasharray=".85 4.950" stroke-width="9" opacity=".5"/>
    <path d="M16.500 3v122M83.500 3v122" stroke="#2c1508" stroke-width="2"/><path d="M18.500 3v122M81.500 3v122" stroke="#fff0b0" opacity=".55"/>
    <g clip-path="url(#${id}-window)" fill="none" stroke-linejoin="round" stroke-linecap="round">${MARKS.map((_, digit) => {
      const path = MARKS[(digit + STARTS[ring]) % 10][1];
      return `<g data-mark><path d="M-48 27h96" stroke="#3f1f0d" stroke-width="1.6"/><path d="M-48 28.300h96" stroke="#ffeeb0" opacity=".6"/><path d="${path}" transform="translate(.6 1.800)" stroke="#fff3c6" stroke-width="4.600"/><path d="${path}" stroke="#1d0e07" stroke-width="4.600"/></g>`;
    }).join('')}</g>
    <path d="M0 55h12l15 9-15 9H0m100-18H88l-15 9 15 9h12" fill="#5a0f17" stroke="#1f0806" stroke-width="1.500"/><path d="M0 56h12l14 8H0m100-8H88l-14 8h26" fill="#c9352b"/><path d="M0 56h12l14 8m74-8H88l-14 8" fill="none" stroke="#ff9d6b" stroke-width="1.600"/></svg>`;
  const marks = [...node.querySelectorAll('[data-mark]')];
  let place = 0; // Where the ring is drawn, unwound so it never spins the long way back.
  let goal = 0;
  let speed = 0;
  let wait = 0;
  let drawn;
  return {
    node,
    /** Extra turn from a finger that hasn't reached the next notch. */
    lean: 0,
    set(value, { delay = 0, snap = false } = {}) {
      goal += wrap(value - goal, 10);
      if (delay) wait = delay;
      if (snap) { place = goal; speed = 0; }
    },
    frame(seconds, still) {
      wait -= seconds;
      const aim = goal + this.lean;
      if (still) { place = aim; speed = 0; } else if (wait <= 0) {
        for (let left = seconds; left > 0; left -= 0.008) {
          const step = Math.min(left, 0.008);
          speed += ((aim - place) * 520 - speed * 30) * step;
          place += speed * step;
        }
        if (Math.abs(aim - place) < 0.002 && Math.abs(speed) < 0.02) { place = aim; speed = 0; }
      }
      if (drawn === place) return;
      drawn = place;
      marks.forEach((mark, digit) => {
        const offset = digit - place;
        const seen = Math.abs(wrap(offset, 10)) < 2.5;
        mark.style.display = seen ? '' : 'none';
        if (seen) mark.setAttribute('transform', engraving(offset));
      });
    },
  };
}

/** The strip of paper. Letters that change drop into place, tinted by whoever moved them. */
function createPaper() {
  const node = document.createElement('div');
  node.className = 'nt-paper';
  const line = document.createElement('div');
  line.className = 'nt-line';
  line.setAttribute('aria-hidden', 'true');
  const spoken = document.createElement('p');
  spoken.className = 'nt-hidden';
  spoken.setAttribute('role', 'status');
  node.append(line, spoken);
  let shown = '';
  let speaking;
  return {
    node,
    set(text, tints, still) {
      if (text === shown) return;
      const fresh = text.length !== shown.length;
      if (fresh) line.replaceChildren(...[...text].map(letter => { const cell = document.createElement('span'); cell.textContent = letter; cell.toggleAttribute('data-gap', !/[A-Z]/.test(letter)); return cell; }));
      let letters = 0;
      [...text].forEach((letter, n) => {
        const ring = letters % 4;
        if (/[A-Z]/.test(letter)) letters += 1;
        if (fresh || letter === shown[n]) return;
        const cell = line.children[n];
        if (still) { cell.textContent = letter; return; }
        const start = (letter.charCodeAt(0) + n * 7) % 26;
        cell.innerHTML = `<i><b>${letter}</b><b>${String.fromCharCode(65 + start)}</b><b>${String.fromCharCode(65 + ((start * 5 + 3) % 26))}</b></i>`;
        const delay = n * 14;
        const tint = tints[ring] ?? '#a3221f';
        cell.firstChild.animate([{ transform: 'translateY(-66.660%)' }, { transform: 'none' }], { delay, duration: 420, easing: 'cubic-bezier(.2,.75,.3,1.12)', fill: 'backwards' });
        cell.firstChild.animate([{ color: tint }, { color: tint, offset: 0.55 }, { color: '#2a1410' }], { delay, duration: 1100, fill: 'backwards' });
      });
      shown = text;
      // Several people turn at once. Read the paper aloud only when it settles.
      clearTimeout(speaking);
      speaking = setTimeout(() => setText(spoken, `The paper reads: ${text}`), 900);
    },
    dispose() { clearTimeout(speaking); },
  };
}

/** Herod's face in bronze: crowned, bearded, blank-eyed. Drawn as one half, twice. */
function paintFace(pen, x, y, size) {
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 108, size / 108);
  pen.beginPath(); pen.arc(0, 0, 54, 0, 7);
  pen.fillStyle = ramp(pen, -40, -50, 40, 54, PLATE); pen.fill();
  pen.lineWidth = 3; pen.strokeStyle = '#150b07'; pen.stroke();
  pen.beginPath(); pen.arc(0, 0, 47, 0, 7); pen.fillStyle = '#120c0f'; pen.fill();
  pen.strokeStyle = '#d9ad66'; pen.lineWidth = 1; pen.stroke();
  for (const side of [-1, 1]) {
    pen.save();
    pen.scale(side, 1);
    const bronze = pen.createRadialGradient(side * -8, -10, 4, 0, 0, 52);
    bronze.addColorStop(0, '#d8a964'); bronze.addColorStop(0.45, '#9a6a34'); bronze.addColorStop(1, '#321b0d');
    // Beard, in long ringlets.
    pen.fillStyle = bronze; pen.strokeStyle = '#1c0e07'; pen.lineWidth = 1.4;
    for (let n = 3; n >= 0; n -= 1) {
      pen.beginPath(); pen.moveTo(n * 6.5, 12);
      pen.bezierCurveTo(n * 7 + 9, 20, n * 6 + 8, 36 - n * 4, n * 6 + 1, 44 - n * 5);
      pen.bezierCurveTo(n * 6 - 4, 38 - n * 4, n * 6 - 3, 22, n * 6.5, 12);
      pen.fill(); pen.stroke();
    }
    // Hair beside the face.
    for (let n = 0; n < 4; n += 1) { pen.beginPath(); pen.arc(27 + n * 0.8, -10 + n * 8, 6.5 - n * 0.4, 0, 7); pen.fill(); pen.stroke(); }
    // Long narrow face, hollow under the cheekbone.
    pen.beginPath(); pen.moveTo(0, -24); pen.lineTo(20, -24); pen.bezierCurveTo(24, -10, 21, 4, 14, 15); pen.quadraticCurveTo(8, 24, 0, 25); pen.closePath(); pen.fill();
    pen.beginPath(); pen.moveTo(21, -3); pen.quadraticCurveTo(12, 1, 12, 13); pen.quadraticCurveTo(18, 8, 21, -3); pen.fillStyle = '#2a140aa0'; pen.fill();
    // Heavy brow over a blank, pale eye.
    pen.beginPath(); pen.moveTo(4, -8); pen.quadraticCurveTo(11, -15, 19, -9); pen.quadraticCurveTo(12, -3, 4, -8); pen.fillStyle = '#e9d9b4'; pen.fill();
    pen.lineWidth = 2; pen.strokeStyle = '#0d0605'; pen.stroke();
    pen.beginPath(); pen.moveTo(2, -11); pen.quadraticCurveTo(9, -14, 21, -15); pen.quadraticCurveTo(12, -21, 2, -14); pen.fillStyle = '#2a140a'; pen.fill();
    // Straight nose with a lit ridge.
    pen.beginPath(); pen.moveTo(0, -13); pen.lineTo(2, -11); pen.lineTo(2.4, 1); pen.lineTo(5, 5); pen.lineTo(0, 6.5); pen.fillStyle = '#eac182'; pen.fill();
    pen.beginPath(); pen.moveTo(2.4, 1); pen.quadraticCurveTo(6.5, 3, 5, 5.6); pen.lineTo(1, 6.5); pen.strokeStyle = '#2a140a'; pen.lineWidth = 1; pen.stroke();
    // Drooping moustache and a thin, shut mouth.
    pen.beginPath(); pen.moveTo(0, 9); pen.bezierCurveTo(6, 8, 11, 12, 14, 22); pen.bezierCurveTo(9, 15, 5, 14, 0, 13); pen.fillStyle = '#4a2a13'; pen.fill();
    pen.beginPath(); pen.moveTo(0, 16.5); pen.quadraticCurveTo(4, 16, 7, 18.5); pen.lineWidth = 1.8; pen.strokeStyle = '#120706'; pen.stroke();
    // Crown.
    pen.beginPath(); pen.moveTo(0, -24); pen.lineTo(25, -21); pen.lineTo(30, -37); pen.lineTo(19, -31); pen.lineTo(13, -43); pen.lineTo(7, -32); pen.lineTo(0, -46); pen.closePath();
    pen.fillStyle = ramp(pen, 0, -46, 0, -21, [[0, '#ffe0a0'], [0.5, '#b88140'], [1, '#4d2c13']]); pen.fill();
    pen.strokeStyle = '#1c0e07'; pen.lineWidth = 1.4; pen.stroke();
    pen.beginPath(); pen.arc(16, -26, 2.2, 0, 7); pen.fillStyle = '#8f1d1f'; pen.fill();
    pen.restore();
  }
  pen.restore();
}

function driveWheel(pen, x, y, radius, turn) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.fillStyle = '#7a4f24'; pen.strokeStyle = '#150b07'; pen.lineWidth = radius * 0.05;
  for (let n = 0; n < 24; n += 1) { pen.rotate(Math.PI / 12); pen.beginPath(); pen.rect(-radius * 0.07, -radius, radius * 0.14, radius * 0.2); pen.fill(); pen.stroke(); }
  pen.beginPath(); pen.arc(0, 0, radius * 0.88, 0, 7); pen.fillStyle = ramp(pen, 0, -radius, 0, radius, PLATE); pen.fill(); pen.stroke();
  pen.restore();
}

/** Everything about the press that doesn't move. `spots` are the four rings' boxes, `bands` the casing round them. */
function paintPress({ pen, width, height }, spots, bands, tv) {
  pen.clearRect(0, 0, width, height);
  const { x, y, right, bottom, head, foot, ends } = bands;
  const wide = right - x;
  const tall = bottom - y;
  if (tv) {
    driveWheel(pen, x + ends * 0.1, y + tall * 0.5, Math.min(tall * 0.4, x + ends * 0.1 - 2), 0.1);
    driveWheel(pen, right - ends * 0.1, y + tall * 0.5, Math.min(tall * 0.4, x + ends * 0.1 - 2), 0.24);
  }
  box(pen, x, y, wide, tall, tv ? tall * 0.08 : 0, ramp(pen, x, y, x + wide, y + tall * 0.5, PLATE), '#170c08', 3);
  // Dark enamel between the brass bands, with the slot the rings sit in.
  const inset = tv ? tall * 0.035 : 0;
  const top = y + head;
  const low = bottom - foot;
  box(pen, x + inset, top, wide - inset * 2, low - top, tv ? tall * 0.04 : 0, ramp(pen, 0, top, 0, low, [[0, '#0b1419'], [0.45, '#1d3034'], [1, '#080d12']]), '#2a160b', 3);
  box(pen, x + inset + 5, top + 5, wide - inset * 2 - 10, low - top - 10, tv ? tall * 0.03 : 0, null, '#a37d4377', 1.5);
  const axle = spots[0].y + spots[0].height / 2;
  const pit = Math.max(...spots.map(spot => spot.height)) / 2;
  const left = Math.max(x + 8, spots[0].x - spots[0].width * 0.12);
  const end = spots[3].x + spots[3].width * 1.12;
  box(pen, left, axle - pit * 0.82, end - left, pit * 1.64, pit * 0.1, ramp(pen, 0, axle - pit, 0, axle + pit, [[0, '#020203'], [0.5, '#17100e'], [1, '#050304']]), '#8b683a', 2);
  rail(pen, left, axle - pit * 0.17, end - left, pit * 0.34);
  spots.slice(1).forEach((spot, n) => {
    const middle = (spots[n].x + spots[n].width + spot.x) / 2;
    rail(pen, middle - pit * 0.08, axle - pit * 0.27, pit * 0.16, pit * 0.54);
  });
  // Shadow under each ring, so it sits in the machine.
  for (const spot of spots) glow(pen, spot.x + spot.width / 2, axle, spot.height * 0.72, '#000000d0', '#00000000');
  if (tv) {
    const edge = tall * 0.05;
    [[x + edge, y + edge], [right - edge, y + edge], [x + edge, bottom - edge], [right - edge, bottom - edge]].forEach(([a, b], n) => screw(pen, a, b, tall * 0.022, 0.5 + n * 1.3));
    paintFace(pen, x + ends * 0.54, mix(top, low, 0.5), ends * 0.86);
    paintFace(pen, right - ends * 0.54, mix(top, low, 0.5), ends * 0.86);
  }
  // Light catches the edge where the band meets the enamel, and the paper has its slot.
  pen.fillStyle = '#ffe6a880'; pen.fillRect(x + inset, top - 4, wide - inset * 2, 1.5);
  const slot = Math.min(foot * 0.3, 12);
  box(pen, left, bottom - foot / 2 - slot / 2, end - left, slot, slot / 2, '#050304', '#5b371a', 2);
  tarnish(pen, width, height, 0.9);
  const random = seeded(9);
  pen.save();
  pen.globalCompositeOperation = 'source-atop';
  for (let n = 0; n < 46; n += 1) {
    const a = x + random() * wide;
    const b = random() > 0.5 ? y + random() * head : bottom - random() * foot;
    pen.beginPath(); pen.moveTo(a, b); pen.lineTo(a + 6 + random() * 28, b + (random() - 0.5) * 9);
    pen.lineWidth = 0.7; pen.strokeStyle = random() > 0.5 ? '#ffe9b530' : '#15090650'; pen.stroke();
  }
  // Light falls from the upper left and dies towards the far end.
  pen.fillStyle = ramp(pen, x, y, right, bottom, [[0, '#ffbf6a26'], [0.35, '#00000000'], [1, '#02040ab0']]);
  pen.fillRect(0, 0, width, height);
  pen.restore();
}

/** The machine itself, shared by the phone and the TV. */
function createPress(host, { tv }) {
  const still = motion(host);
  const node = document.createElement('div');
  node.className = 'nt-press';
  node.innerHTML = html`<canvas class="nt-face" aria-hidden="true"></canvas><p class="nt-riddle">${RIDDLE}</p><div class="nt-rings"></div><canvas class="nt-chains" aria-hidden="true"></canvas>`;
  const face = node.querySelector('.nt-face');
  const links = node.querySelector('.nt-chains');
  const row = node.querySelector('.nt-rings');
  const riddle = node.querySelector('.nt-riddle');
  const paper = createPaper();
  node.append(paper.node);
  const rings = [0, 1, 2, 3].map(n => {
    const holder = document.createElement(tv ? 'div' : 'button');
    if (!tv) holder.type = 'button';
    holder.className = 'nt-ring';
    const drum = createDrum(n);
    const seat = document.createElement('span');
    seat.className = 'nt-seat';
    holder.append(drum.node, seat);
    row.append(holder);
    return { node: holder, drum, seat };
  });
  host.append(node);
  let shown; // The last thing drawn, to work out which ring somebody turned.
  let spots;
  let sheet;
  let dirty = true;
  const tugs = [9, 9, 9]; // Seconds since each chain was last pulled.

  function measure() {
    const front = fit(face);
    sheet = fit(links);
    if (!front || !sheet) { spots = undefined; return; } // Hidden. It's measured again when it shows.
    spots = rings.map(({ drum: { node: drum }, node: holder }) => ({ x: row.offsetLeft + holder.offsetLeft + drum.offsetLeft, y: row.offsetTop + holder.offsetTop + drum.offsetTop, width: drum.offsetWidth, height: drum.offsetHeight }));
    const edge = tv ? front.width * 0.045 : 0;
    const bottom = front.height * (tv ? 0.985 : 1);
    paintPress(front, spots, {
      x: edge, y: 0, right: front.width - edge, bottom, ends: row.offsetLeft - edge,
      head: riddle.offsetTop + riddle.offsetHeight, foot: bottom - (row.offsetTop + row.offsetHeight),
    }, tv);
    dirty = true;
  }
  const observer = new ResizeObserver(measure);
  observer.observe(node);

  function drawChains() {
    const { pen, width, height } = sheet;
    const quiet = still();
    pen.clearRect(0, 0, width, height);
    const size = (spots[1].x + spots[1].width / 2 - spots[0].x - spots[0].width / 2) * 0.095;
    for (let n = 0; n < 3; n += 1) {
      const a = spots[n];
      const b = spots[n + 1];
      const age = tugs[n];
      const active = age < TUG_SECONDS;
      // Snap tight, hold while the next ring is dragged round, then fall slack with a swing.
      const slack = !active ? 1 : quiet || (age >= 0.07 && age < 0.3) ? 0 : age < 0.07 ? 1 - age / 0.07 : 1 - Math.exp(-(age - 0.3) * 9) * Math.cos((age - 0.3) * 22);
      const from = { x: a.x + a.width * 0.93, y: a.y + a.height * 0.72 };
      const to = { x: b.x + b.width * 0.07, y: b.y + b.height * 0.72 };
      const heat = active ? Math.min(1, (TUG_SECONDS - age) * 3) : 0;
      chain(pen, from, to, Math.hypot(to.x - from.x, to.y - from.y) * 0.36 * slack, size, heat, quiet ? 0.5 : clamp(age / 0.25, 0, 1));
      screw(pen, from.x, from.y, size * 0.52, 0.4);
      screw(pen, to.x, to.y, size * 0.52, 1.8);
    }
  }

  const stop = animate(seconds => {
    if (!spots || !shown) return;
    const quiet = still();
    for (const { drum } of rings) drum.frame(seconds, quiet);
    for (let n = 0; n < 3; n += 1) if (tugs[n] < TUG_SECONDS) { tugs[n] += seconds; dirty = true; }
    if (!dirty) return;
    dirty = false;
    drawChains();
  });

  return {
    node, rings, still,
    /** `mine` makes one ring large on a phone. */
    show({ rings: values, who, text, mine = null }) {
      // Each turn moves its own ring and drags the next, so the changes say who pulled.
      let dragged = 0;
      values.forEach((value, n) => {
        if (!shown) { rings[n].drum.set(value, { snap: true }); return; }
        const turned = mod(value - shown.values[n] - dragged, 10);
        rings[n].drum.set(value, { delay: dragged && !turned ? TUG_DELAY : 0 });
        if (turned && n < 3) tugs[n] = 0;
        dragged = turned;
      });
      who.forEach((look, n) => {
        const { node: holder, seat } = rings[n];
        const key = String(look);
        if (seat.dataset.who === key) return;
        seat.dataset.who = key;
        holder.toggleAttribute('data-held', look !== null);
        holder.style.setProperty('--who', look === null ? 'transparent' : LOOKS[look].colour);
        seat.innerHTML = look === null ? GLOVE : mosaic(look);
      });
      rings.forEach(({ node: holder }, n) => holder.toggleAttribute('data-mine', n === mine));
      paper.set(text, who.map(look => (look === null ? undefined : `color-mix(in srgb, ${LOOKS[look].colour} 40%, #5c0f0c)`)), still());
      const grown = shown?.mine !== mine;
      shown = { values: [...values], mine };
      if (grown) measure();
    },
    dispose() { stop(); observer.disconnect(); paper.dispose(); node.remove(); },
  };
}

function press(body, send) {
  const wrapper = document.createElement('div');
  wrapper.className = 'nt-panel';
  body.append(wrapper);
  const machine = createPress(wrapper, { tv: false });
  const { rings } = machine;
  const keys = document.createElement('div');
  keys.className = 'nt-keys';
  keys.innerHTML = [1, -1].map(by => `<button type="button" data-by="${by}"><svg viewBox="0 0 32 20" aria-hidden="true"><path d="M3 17 16 3l13 14-13-6Z"/></svg></button>`).join('');
  wrapper.append(keys);
  const [up, down] = keys.children;
  let act;
  let look = 0;
  let grabbing = null; // A ring this phone has asked for.
  let grabTimer;
  let ahead = 0; // Turns shown here that the host hasn't confirmed.
  let aheadTimer;
  let unsent = 0;
  let sentAt = -SEND_MS;
  let pump;
  let drag = null;

  const mine = () => grabbing ?? act?.mine ?? null;

  /** The host's letters, moved on by the turns it hasn't seen yet. */
  function readAhead(own) {
    let letters = 0;
    return act.text.replace(/[A-Z]/g, letter => {
      const ring = letters % 4;
      letters += 1;
      return ring === own || ring === own + 1 ? String.fromCharCode(65 + mod(letter.charCodeAt(0) - 65 + mod(act.rings[ring] + ahead, 10) - act.rings[ring], 26)) : letter;
    });
  }
  function paint() {
    const own = mine();
    const values = act.rings.map((value, n) => (own !== null && (n === own || n === own + 1) ? mod(value + ahead, 10) : value));
    const who = [...act.who];
    if (grabbing !== null) { if (act.mine !== null) who[act.mine] = null; who[grabbing] = look; }
    machine.show({ rings: values, who, text: own === null ? act.text : readAhead(own), mine: own });
    rings.forEach(({ node }, n) => {
      const taken = who[n] !== null && n !== own;
      node.disabled = taken;
      setLabel(node, `Ring ${n + 1}, showing the ${markOn(n, values[n])}. ${n === own ? 'You hold it. Swipe it, or use the up and down arrow keys.' : taken ? `Held by ${LOOKS[who[n]].name}.` : 'Free. Take hold of it.'}${n < 3 ? ` A chain runs to ring ${n + 2}.` : ''}`);
    });
    for (const key of keys.children) key.disabled = own === null;
    if (own === null) return;
    setLabel(up, `Turn ring ${own + 1} up`);
    setLabel(down, `Turn ring ${own + 1} down`);
    keys.style.setProperty('--who', LOOKS[look].colour);
  }

  /** Offline: take the move back and rattle the ring. */
  function refuse() {
    ahead = 0;
    unsent = 0;
    const own = mine();
    if (own !== null && !machine.still()) rings[own].drum.node.animate([{ translate: '0 0' }, { translate: '-5px 0' }, { translate: '5px 0' }, { translate: '0 0' }], 160);
    paint();
  }
  function flush() {
    pump = undefined;
    if (!unsent) return;
    const by = Math.sign(unsent);
    if (send({ kind: 'ring', by }) === false) { refuse(); return; }
    sentAt = performance.now();
    unsent -= by;
    clearTimeout(aheadTimer);
    aheadTimer = setTimeout(() => { ahead = unsent; paint(); }, TRUST_MS);
    if (unsent) pump = setTimeout(flush, SEND_MS);
  }
  function turn(by) {
    if (!act || mine() === null) return;
    ahead += by;
    unsent += by;
    paint();
    if (pump !== undefined) return;
    const wait = sentAt + SEND_MS - performance.now();
    if (wait <= 0) flush(); else pump = setTimeout(flush, wait);
  }
  function grab(ring) {
    clearTimeout(grabTimer);
    if (!act || ring === mine() || act.who[ring] !== null) return;
    // Finish the old ring's turns first, or they'd land on the new one.
    if (unsent) { grabTimer = setTimeout(grab, SEND_MS, ring); return; }
    if (send({ kind: 'grab', ring }) === false) { refuse(); return; }
    ahead = 0;
    grabbing = ring;
    grabTimer = setTimeout(() => { grabbing = null; ahead = 0; paint(); }, TRUST_MS);
    paint();
  }

  rings.forEach(({ node, drum }, n) => {
    const release = event => { if (event.pointerId === drag?.pointer) { drag = null; drum.lean = 0; } };
    node.addEventListener('click', () => grab(n));
    node.addEventListener('pointerdown', event => {
      if (drag || event.button || n !== mine()) return;
      node.setPointerCapture(event.pointerId);
      drag = { pointer: event.pointerId, from: localPoint(event, node).y, done: 0, pitch: drum.node.offsetHeight * 0.2 };
    });
    node.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.pointer) return;
      if (n !== mine()) { release(event); return; }
      const travel = (drag.from - localPoint(event, node).y) / drag.pitch;
      // It clicks over a little past halfway, so it doesn't chatter there.
      while (travel - drag.done > 0.6) { drag.done += 1; turn(1); }
      while (travel - drag.done < -0.6) { drag.done -= 1; turn(-1); }
      drum.lean = travel - drag.done;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(type, release);
  });
  for (const key of keys.children) key.addEventListener('click', () => turn(Number(key.dataset.by)));
  const onKey = event => {
    const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    const side = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!by && !side) return;
    event.preventDefault();
    event.stopPropagation(); // The thumbstick listens for arrows too.
    if (by) { turn(by); return; }
    if (!act) return;
    for (let n = (mine() ?? (side > 0 ? -1 : 4)) + side; n >= 0 && n < 4; n += side) {
      if (act.who[n] === null) { grab(n); rings[n].node.focus(); return; }
    }
  };
  document.addEventListener('keydown', onKey);

  return {
    update(next, state) {
      look = state?.you?.look ?? look;
      if (act && next.mine !== null && next.mine === act.mine && ahead) {
        // Only this phone turns its ring, so work out how many of its turns have landed.
        let turned = 0;
        for (let n = 0; n <= next.mine; n += 1) turned = mod(next.rings[n] - act.rings[n] - turned, 10);
        turned = wrap(turned, 10);
        if (turned * ahead > 0) ahead = Math.sign(ahead) * Math.max(0, Math.abs(ahead) - Math.abs(turned));
      }
      act = next;
      // The host gave it to us, or to somebody quicker.
      if (grabbing !== null && (act.mine === grabbing || act.who[grabbing] !== null)) { clearTimeout(grabTimer); grabbing = null; }
      paint();
    },
    dispose() {
      for (const timer of [grabTimer, aheadTimer, pump]) clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      machine.dispose();
      wrapper.remove();
    },
  };
}

export function mountTvPress(root) {
  const node = document.createElement('section');
  node.className = 'nt-tv-press';
  node.hidden = true;
  setLabel(node, 'Herod’s press');
  root.append(node);
  const machine = createPress(node, { tv: true });
  const verdict = document.createElement('div');
  verdict.className = 'nt-verdict';
  verdict.setAttribute('role', 'status');
  node.append(verdict);
  let printed = false;
  return {
    update(data) {
      node.hidden = !data;
      if (data) {
        machine.show(data);
        machine.rings.forEach(({ node: ring }, n) => { ring.setAttribute('role', 'img'); setLabel(ring, `Ring ${n + 1}, ${data.who[n] === null ? 'free' : `held by ${LOOKS[data.who[n]].name}`}`); });
      }
      const solved = Boolean(data?.solved);
      if (solved === printed) return;
      printed = solved;
      node.toggleAttribute('data-solved', solved);
      verdict.replaceChildren();
      if (!solved) return;
      // The first sentence is the shock, so it gets its own line and lands first.
      const sheet = document.createElement('div');
      for (const line of data.text.match(/[^.]+\./g) ?? [data.text]) { const p = document.createElement('p'); p.textContent = line.trim(); sheet.append(p); }
      verdict.append(sheet);
    },
    dispose() { machine.dispose(); node.remove(); },
  };
}

/* ---------- Heave ---------- */

/**
 * A steady clock for the drum. The host's `beat` arrives late and in 50 ms steps, so listen to several, trust the least delayed,
 * and drift towards them by running slightly fast or slow. It never jumps and never runs backwards.
 */
export function beatClock() {
  let origin = null; // A moment the drum was struck.
  let every = 2200;
  let heard = [];
  let last;
  let previous;
  return {
    hear({ beat, every: length, n }, now) {
      const key = `${beat}/${n}`;
      if (key === last) return; // The TV may repeat its last scene every frame.
      last = key;
      if (length !== every) { every = length; heard = []; }
      const strike = now + beat - TRIP_MS;
      if (origin === null) { origin = strike; previous = now; }
      heard = [...heard.slice(-9), strike];
    },
    /** Where we are in the beat. `off` is the distance to the nearest strike: negative is early. */
    tick(now) {
      if (origin === null) return null;
      const seconds = clamp((now - previous) / 1000, 0, 0.1);
      previous = Math.max(previous, now);
      const errors = heard.map(moment => wrap(moment - origin, every)).sort((a, b) => a - b);
      const best = errors.slice(0, Math.ceil(errors.length / 3));
      const error = best.reduce((sum, value) => sum + value, 0) / best.length;
      const limit = clamp(Math.abs(error) * 0.9, 40, 380) * seconds;
      origin += clamp(error, -limit, limit);
      const since = mod(now - origin, every);
      return { since, until: every - since, every, off: wrap(now - origin, every) };
    },
  };
}

const CEDAR = [[0, '#2a150d'], [0.5, '#4a2918'], [1, '#1f0f0a']];
const BEAM = [[0, '#2b150b'], [0.14, '#a9713c'], [0.32, '#87542a'], [0.75, '#55301a'], [1, '#1a0c07']];
const POST = [[0, '#150b08'], [0.4, '#5d3b25'], [0.7, '#3d2417'], [1, '#0f0705']];

/** Top edge of the bar at a notch, 0 at the bottom. */
const barLevel = ({ low, high }, notch) => mix(low, high, notch / NOTCHES);

/** The inside of the great door. `frame` is the doorway between the two notched posts. */
function paintDoor(width, height, scale, frame, soft) {
  const back = blank(width * scale, height * scale);
  const pen = back.getContext('2d');
  pen.scale(scale, scale);
  const { x, right, post } = frame;
  const wide = right - x;
  const planks = 8;
  for (let n = 0; n < planks; n += 1) {
    const at = x + (wide / planks) * n;
    timber(pen, at, 0, wide / planks + 0.5, height, 31 + n * 17, CEDAR);
    pen.fillStyle = '#050305'; pen.fillRect(at - 1.2, 0, 2.4, height);
    pen.fillStyle = '#d6975a24'; pen.fillRect(at + 1.4, 0, 1, height);
  }
  // Where the two leaves meet, a thread of moonlight.
  pen.fillStyle = '#04050a'; pen.fillRect(x + wide / 2 - 3, 0, 6, height);
  pen.fillStyle = '#8fb1e060'; pen.fillRect(x + wide / 2 - 0.7, 0, 1.4, height);
  const strap = height * 0.075;
  for (const at of [0.12, 0.5, 0.88]) {
    const top = height * at - strap / 2;
    box(pen, x, top, wide, strap, 0, ramp(pen, 0, top, 0, top + strap, [[0, '#0c0b0f'], [0.2, '#5a5147'], [0.5, '#37322f'], [1, '#0b090b']]), '#050406', 1.5);
    for (let n = 0; n < planks * 2; n += 1) stud(pen, x + (wide / planks) * (n / 2 + 0.25), top + strap / 2, strap * 0.27);
  }
  // Old scratches at the height of a hand.
  const random = seeded(23);
  pen.lineCap = 'round';
  pen.lineWidth = height * 0.005; pen.strokeStyle = '#c98f5c55';
  for (let group = 0; group < 4; group += 1) {
    const a = x + wide * (0.12 + random() * 0.76);
    const b = height * (0.2 + random() * 0.4);
    for (let n = 0; n < 4; n += 1) { pen.beginPath(); pen.moveTo(a + n * height * 0.022, b + random() * 5); pen.lineTo(a + n * height * 0.022 - height * 0.03, b + height * (0.1 + random() * 0.05)); pen.stroke(); }
  }
  for (const [at, side] of [[x - post * 0.75, 1], [right - post * 0.25, -1]]) {
    timber(pen, at, 0, post, height, side + 90, POST);
    box(pen, at, 0, post, height, 0, null, '#060304', 2);
    const inner = side > 0 ? at + post : at;
    for (let n = 0; n <= NOTCHES; n += 1) {
      const level = barLevel(frame, n) + frame.beam / 2;
      pen.beginPath(); pen.moveTo(inner, level - post * 0.11); pen.lineTo(inner - side * post * 0.42, level + post * 0.05); pen.lineTo(inner, level + post * 0.14); pen.closePath();
      pen.fillStyle = '#030203'; pen.fill();
      pen.beginPath(); pen.moveTo(inner - side * post * 0.42, level + post * 0.06); pen.lineTo(inner, level + post * 0.15);
      pen.lineWidth = 1.5; pen.strokeStyle = '#d9a26a'; pen.stroke();
    }
  }
  tarnish(pen, width, height, 0.8);
  pen.globalCompositeOperation = 'source-atop';
  glow(pen, x + wide * 0.1, height * 0.25, wide * 0.42, '#ff9a3d50', '#ff9a3d00');
  glow(pen, x + wide * 0.92, height * 0.3, wide * 0.36, '#ff8a3038', '#ff8a3000');
  pen.fillStyle = ramp(pen, 0, 0, 0, height, [[0, '#04050bd0'], [0.3, '#04050b20'], [0.7, '#04050b30'], [1, '#04050be0']]);
  pen.fillRect(0, 0, width, height);
  if (soft) {
    // On the TV the palace shows round it, so the door throws a shadow and fades away at the top.
    pen.globalCompositeOperation = 'destination-over';
    pen.fillStyle = ramp(pen, 0, 0, width, 0, [[0, '#04050b00'], [0.15, '#04050bd0'], [0.85, '#04050bd0'], [1, '#04050b00']]);
    pen.fillRect(0, 0, width, height);
    pen.globalCompositeOperation = 'destination-in';
    pen.fillStyle = ramp(pen, 0, 0, 0, height, [[0, '#0000'], [0.24, '#000'], [1, '#000']]);
    pen.fillRect(0, 0, width, height);
  }
  return back;
}

function paintBeam(width, tall, scale) {
  const back = blank(width * scale, (tall + 14) * scale);
  const pen = back.getContext('2d');
  pen.scale(scale, scale);
  timber(pen, 0, 0, width, tall, 7, BEAM);
  pen.fillStyle = '#ffd99a70'; pen.fillRect(0, 1.5, width, 1.5);
  for (const at of [0.075, 0.27, 0.73, 0.925]) {
    const band = tall * 0.5;
    box(pen, width * at - band / 2, 0, band, tall, 2, ramp(pen, 0, 0, 0, tall, [[0, '#26282f'], [0.18, '#98a0ad'], [0.4, '#565c68'], [1, '#0d0e13']]), '#060609', 2);
    for (const spot of [0.27, 0.73]) stud(pen, width * at, tall * spot, tall * 0.1);
  }
  tarnish(pen, width, tall, 0.55);
  pen.fillStyle = ramp(pen, 0, tall, 0, tall + 14, [[0, '#000000d0'], [1, '#00000000']]);
  pen.fillRect(0, tall, width, 14);
  return back;
}

/** The scene behind both screens: the bar climbs, slips and settles on its own spring. */
function createDoor(canvas, frameFor, soft) {
  let view;
  let frame;
  let back;
  let beam;
  let wide;
  let place = null;
  let speed = 0;
  let shake = 0;
  let dust = [];
  let bar = 0;
  let last;
  return {
    resize() {
      view = fit(canvas);
      if (!view) return;
      frame = frameFor(view.width, view.height);
      wide = frame.right - frame.x + frame.post * 0.7;
      back = paintDoor(view.width, view.height, view.scale, frame, soft);
      beam = paintBeam(wide, frame.beam, view.scale);
    },
    get view() { return view; },
    /** The host settles each beat a moment after it strikes. */
    settle(next) {
      const rose = next.bar > bar;
      const slipped = next.bar < bar || (next.last === 'weak' && last !== 'weak');
      if (last !== undefined && frame) {
        if (rose || slipped) shake = rose ? 1 : 0.6;
        if (rose) dust = Array.from({ length: 26 }, (_, n) => ({ x: (n % 2 ? frame.x : frame.right) + (Math.random() - 0.5) * frame.post, y: 0, dx: (Math.random() - 0.5) * 60, dy: Math.random() * -30, age: Math.random() * 0.2, size: 1 + Math.random() * 3 }));
      }
      ({ bar, last } = next);
    },
    draw(seconds, still) {
      const { pen, width, height } = view;
      if (place === null || still) { place = bar; speed = 0; shake = 0; dust = []; }
      for (let left = seconds; left > 0; left -= 0.01) { const step = Math.min(left, 0.01); speed += ((bar - place) * 190 - speed * 17) * step; place += speed * step; }
      shake = Math.max(0, shake - seconds * 3.5);
      pen.clearRect(0, 0, width, height);
      pen.drawImage(back, 0, 0, width, height);
      const top = barLevel(frame, place) + Math.sin(shake * 34) * shake * height * 0.006;
      const x = frame.x - frame.post * 0.35;
      // The ropes that lift it, one at each end.
      for (const end of [0.17, 0.83]) rope(pen, x + wide * end, soft ? height * 0.1 : 0, x + wide * end, top + frame.beam * 0.4, frame.beam * 0.26, top);
      pen.drawImage(beam, x, top, wide, frame.beam + 14);
      for (const end of [0.17, 0.83]) for (const lap of [-0.13, 0.13]) rope(pen, x + wide * end + frame.beam * lap, top - 2, x + wide * end + frame.beam * lap, top + frame.beam + 2, frame.beam * 0.25, 3);
      // Notches already won burn like lamps.
      for (let n = 1; n <= NOTCHES; n += 1) {
        const y = barLevel(frame, n) + frame.beam / 2;
        const won = n <= bar;
        for (const at of [frame.x - frame.post * 0.42, frame.right + frame.post * 0.42]) {
          if (won) glow(pen, at, y, frame.post * 0.5, '#ffb34a80', '#ffb34a00');
          pen.beginPath(); pen.arc(at, y, frame.post * (won ? 0.13 : 0.08), 0, 7);
          pen.fillStyle = won ? '#ffe2a0' : '#0a0607'; pen.fill();
          pen.lineWidth = 1; pen.strokeStyle = won ? '#fff6d8' : '#a8784a'; pen.stroke();
        }
      }
      dust = dust.filter(speck => speck.age < 1);
      pen.fillStyle = '#e8c79a';
      for (const speck of dust) {
        speck.age += seconds; speck.dy += 190 * seconds; speck.x += speck.dx * seconds; speck.y += speck.dy * seconds;
        pen.globalAlpha = clamp(1 - speck.age, 0, 1) * 0.7;
        pen.beginPath(); pen.arc(speck.x, top + frame.beam * 0.5 + speck.y, speck.size, 0, 7); pen.fill();
      }
      pen.globalAlpha = 1;
    },
  };
}

/** The ring closes on the mark exactly on the beat. With reduced motion it fills like an hourglass instead. */
function beatRing(pen, x, y, radius, { since, until, every }, still) {
  const near = 1 - until / every;
  const struck = Math.max(0, 1 - since / 380);
  const circle = (reach, width, colour) => { pen.beginPath(); pen.arc(x, y, reach, 0, 7); pen.lineWidth = width; pen.strokeStyle = colour; pen.stroke(); };
  pen.save();
  circle(radius, radius * 0.16, '#08060ad0');
  circle(radius, radius * mix(0.07, 0.15, struck), struck ? '#fff0c0' : '#e2a94c');
  if (still) {
    pen.beginPath(); pen.arc(x, y, radius * 1.24, -Math.PI / 2, -Math.PI / 2 + near * Math.PI * 2);
    pen.lineWidth = radius * 0.13; pen.strokeStyle = '#f4e7ce'; pen.stroke();
  } else {
    const reach = radius * mix(2.1, 1, near);
    pen.globalAlpha = clamp(near * 2.2, 0, 1);
    circle(reach, radius * mix(0.05, 0.14, near) + 4, '#08060aa0');
    circle(reach, radius * mix(0.05, 0.14, near), '#f4e7ce');
    pen.globalAlpha = struck * 0.8;
    if (struck) circle(radius * mix(1.55, 1, struck), radius * 0.1 * struck, '#ffcf6e');
  }
  pen.restore();
}

const VERDICTS = { good: 'Good!', early: 'Early', late: 'Late' };

function heave(body, send) {
  const node = document.createElement('div');
  node.className = 'nt-panel nt-heave';
  node.innerHTML = html`<canvas aria-hidden="true"></canvas><p class="nt-verdict-word" role="status"></p><p class="nt-hidden"></p><button type="button" class="nt-pull">Heave!</button>`;
  body.append(node);
  const canvas = node.querySelector('canvas');
  const word = node.querySelector('.nt-verdict-word');
  const spoken = node.querySelector('.nt-hidden');
  const button = node.querySelector('.nt-pull');
  const still = motion(node);
  const clock = beatClock();
  const door = createDoor(canvas, (width, height) => {
    const post = Math.max(34, width * 0.052);
    return { x: post * 1.7, right: width - post * 1.7, post, beam: height * 0.13, low: height * 0.8, high: height * 0.1 };
  }, false);
  let pulledAt = -1e4;
  let hold = 0; // How far down the finger has the rope, in pixels.
  let shown = 0;
  let speed = 0;
  let clearing;
  let drag = null;

  const hush = () => { clearTimeout(clearing); word.removeAttribute('data-verdict'); setText(word, ''); };
  function pull() {
    const now = performance.now();
    const beat = clock.tick(now);
    if (!beat || now - pulledAt < PULL_GAP_MS) return;
    pulledAt = now;
    hush();
    if (send({ kind: 'heave' }) === false) return;
    const verdict = Math.abs(beat.off) <= ON_BEAT_MS ? 'good' : beat.off < 0 ? 'early' : 'late';
    word.dataset.verdict = verdict;
    setText(word, VERDICTS[verdict]);
    if (!still()) word.animate([{ scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 130, easing: 'ease-out' });
    clearing = setTimeout(hush, 1100);
  }

  canvas.addEventListener('pointerdown', event => {
    if (drag || event.button) return;
    canvas.setPointerCapture(event.pointerId);
    const { y } = localPoint(event, canvas);
    drag = { pointer: event.pointerId, top: y, low: y, armed: true };
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.pointer) return;
    const { y, height } = localPoint(event, canvas);
    const reach = height * 0.14;
    drag.top = Math.min(drag.top, y);
    drag.low = Math.max(drag.low, y);
    if (drag.armed && y - drag.top > reach) { drag.armed = false; drag.low = y; pull(); }
    // Let it back up and it's ready again, without lifting the finger.
    if (!drag.armed && drag.low - y > reach) { drag.armed = true; drag.top = y; }
    // It's heavy: the rope gives less the further it comes.
    hold = height * 0.34 * (1 - Math.exp((drag.top - y) / (height * 0.3)));
  });
  const release = event => { if (event.pointerId === drag?.pointer) { drag = null; hold = 0; } };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, release);
  // On touch, not on release: the timing is the game.
  button.addEventListener('pointerdown', event => { if (!event.button) pull(); });
  // A screen reader's own "press" arrives as a click with no pointer behind it.
  button.addEventListener('click', event => { if (event.detail === 0) pull(); });
  const onKey = event => {
    if (event.key !== 'ArrowDown') {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      // Leave the frame's own buttons alone.
      if (event.target.closest?.('button, a') && event.target !== button) return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) pull();
  };
  document.addEventListener('keydown', onKey);
  const observer = new ResizeObserver(() => door.resize());
  observer.observe(node);

  const stop = animate((seconds, now) => {
    const beat = clock.tick(now);
    if (!beat || !door.view) return;
    const quiet = still();
    door.draw(seconds, quiet);
    const { pen, width, height } = door.view;
    const x = width * 0.42;
    const y = height * 0.44;
    const aim = Math.max(hold, height * 0.24 * Math.max(0, 1 - (now - pulledAt) / 420));
    if (quiet) shown = hold; else { const step = Math.min(seconds, 0.03); speed += ((aim - shown) * 300 - speed * 24) * step; shown += speed * step; }
    const thick = Math.max(20, height * 0.085);
    const knot = y + shown;
    const sway = quiet ? 0 : Math.sin(now / 900) * 3;
    glow(pen, x, y, height * 0.62, '#04050bc0', '#04050b00');
    rope(pen, x, -6, x + sway, knot, thick, shown);
    rope(pen, x + sway, knot, x + sway * 2.5, height + 8, thick, shown);
    // The grip: rope bound round itself.
    for (let lap = -2; lap <= 2; lap += 1) rope(pen, x + sway - thick * 0.95, knot + lap * thick * 0.42 + 4, x + sway + thick * 0.95, knot + lap * thick * 0.42 - 4, thick * 0.5, lap * 5);
    beatRing(pen, x, y, height * 0.185, beat, quiet);
  });

  return {
    update(next) {
      door.settle(next);
      clock.hear(next, performance.now());
      setText(spoken, `The bar is at notch ${next.bar} of ${NOTCHES}.`);
    },
    dispose() {
      stop();
      clearTimeout(clearing);
      observer.disconnect();
      document.removeEventListener('keydown', onKey);
      node.remove();
    },
  };
}

/** Hooded clerks hauling on one long rope, leaning back together on the beat. A place still to fill is a dotted outline. */
function paintCrew(pen, width, y, size, crew, need, lean) {
  const places = Math.max(crew, need);
  const start = width * 0.115;
  const gap = Math.min(size * 0.78, (width * 0.21) / Math.ceil(places / 2));
  for (const side of [-1, 1]) {
    pen.save();
    pen.translate(width / 2 + side * lean * size * 0.12, y);
    pen.scale(side, 1);
    rope(pen, start - size * 0.7, -size * 0.52, start + gap * Math.ceil(places / 2) + size * 0.1, -size * 0.5, size * 0.1, side * lean * size * 0.4);
    pen.restore();
  }
  for (let n = places - 1; n >= 0; n -= 1) {
    const here = n < crew;
    const side = n % 2 ? 1 : -1;
    pen.save();
    pen.translate(width / 2 + side * (start + Math.floor(n / 2) * gap), y);
    pen.scale(side * size, size);
    pen.lineJoin = 'round';
    // Feet stay planted while the body tips back from the drum.
    const tip = here ? 0.1 + lean * 0.22 : 0.1;
    pen.transform(1, 0, -tip, 1, 0, 0);
    pen.beginPath();
    // A robe with a wide hem, square shoulders, and a hood that falls to a point behind.
    pen.moveTo(-0.22, 0); pen.bezierCurveTo(-0.17, -0.2, -0.2, -0.4, -0.19, -0.56); pen.quadraticCurveTo(-0.17, -0.66, -0.08, -0.68);
    pen.bezierCurveTo(-0.2, -0.76, -0.19, -0.96, -0.02, -0.98); pen.bezierCurveTo(0.12, -1, 0.2, -0.88, 0.26, -0.7);
    pen.quadraticCurveTo(0.22, -0.68, 0.18, -0.64); pen.bezierCurveTo(0.27, -0.45, 0.26, -0.2, 0.38, 0); pen.closePath();
    pen.lineWidth = 0.055;
    if (here) {
      pen.strokeStyle = '#120809'; pen.stroke();
      pen.fillStyle = ramp(pen, -0.2, 0, 0.3, 0, [[0, '#f3bf78'], [0.35, '#a7652f'], [1, '#45210f']]); pen.fill();
      // Dark inside the hood, a fold down the robe, and both arms on the rope.
      pen.beginPath(); pen.ellipse(-0.085, -0.815, 0.062, 0.1, -0.1, 0, 7); pen.fillStyle = '#1a0c0c'; pen.fill();
      pen.beginPath(); pen.moveTo(0.05, -0.55); pen.quadraticCurveTo(0.04, -0.25, 0.12, -0.02); pen.lineWidth = 0.025; pen.strokeStyle = '#5a2f17'; pen.stroke();
      pen.beginPath(); pen.moveTo(0.06, -0.6); pen.lineTo(-0.1, -0.44); pen.lineTo(-0.36, -0.51); pen.lineCap = 'round';
      pen.lineWidth = 0.14; pen.strokeStyle = '#120809'; pen.stroke(); pen.lineWidth = 0.09; pen.strokeStyle = '#cf8f4a'; pen.stroke();
    } else { pen.lineWidth = 0.035; pen.setLineDash([0.08, 0.06]); pen.strokeStyle = '#ffcb7a'; pen.stroke(); }
    pen.restore();
  }
}

export function mountTvHeave(root) {
  const node = document.createElement('section');
  node.className = 'nt-tv-heave';
  node.hidden = true;
  setLabel(node, 'The bar on the great door');
  node.innerHTML = html`<canvas aria-hidden="true"></canvas><strong class="nt-shout">Heave!</strong><p class="nt-hidden"></p>`;
  root.append(node);
  const canvas = node.querySelector('canvas');
  const shout = node.querySelector('.nt-shout');
  const spoken = node.querySelector('.nt-hidden');
  const still = motion(node);
  const door = createDoor(canvas, (width, height) => {
    const post = width * 0.026;
    return { x: width * 0.17, right: width * 0.83, post, beam: height * 0.115, low: height * 0.72, high: height * 0.13 };
  }, true);
  const clock = beatClock();
  let data = null;
  const observer = new ResizeObserver(() => door.resize());
  observer.observe(node);
  const stop = animate((seconds, now) => {
    const beat = data && clock.tick(now);
    if (!beat || !door.view) return;
    const quiet = still();
    door.draw(seconds, quiet);
    const { pen, width, height } = door.view;
    const y = height * 0.5;
    const radius = height * 0.235;
    const struck = Math.max(0, 1 - beat.since / 380);
    // The drum hangs in front of the door.
    glow(pen, width / 2, y, radius * 2.1, '#04050bd8', '#04050b00');
    const skin = pen.createRadialGradient(width / 2 - radius * 0.3, y - radius * 0.35, radius * 0.1, width / 2, y, radius);
    skin.addColorStop(0, struck ? '#ffe9bd' : '#c9a878'); skin.addColorStop(0.7, struck ? '#e0ad66' : '#8c6640'); skin.addColorStop(1, '#3a2014');
    pen.beginPath(); pen.arc(width / 2, y, radius, 0, 7); pen.fillStyle = skin; pen.fill();
    beatRing(pen, width / 2, y, radius, beat, quiet);
    paintCrew(pen, width, height * 0.99, height * 0.21, data.crew, data.need ?? 0, quiet ? 0 : Math.max(0, 1 - Math.abs(beat.off) / 420));
    shout.toggleAttribute('data-now', Math.abs(beat.off) < 330);
    shout.style.scale = quiet ? '1' : String(1 + 0.22 * struck);
  });
  return {
    update(next) {
      node.hidden = !next;
      data = next;
      if (!next) return;
      door.settle(next);
      clock.hear(next, performance.now());
      setText(spoken, `${next.crew} on the rope. The bar is at notch ${next.bar} of ${NOTCHES}.`);
    },
    dispose() { stop(); observer.disconnect(); node.remove(); },
  };
}

export const TOGETHER = { press, heave };

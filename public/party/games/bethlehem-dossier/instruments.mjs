/**
 * The old instruments, on a phone: the star dial, the window, the abacus and the lookout. They explain themselves by how they
 * move, so nothing here gives directions. At most, a riddle is carved into the object.
 * The dial and its brass come from the Dossier's AstrolabeFace and BrassAstrolabe, and the beads from its Census and CoinAbacus.
 */
import { localPoint } from './turn.mjs';

/** How long to trust a move made here before going back to what the host says. */
const TRUST_MS = 1200;
/** Echoes of earlier moves are still arriving when the host first agrees. */
const ECHO_MS = 300;
const SEND_MS = 75;
/** People arrive here tapping. The chain waits a moment. */
const ARRIVE_MS = 450;
const NOTCH = 30;
const CROSS_MS = 4000;
const TAU = Math.PI * 2;
const MARKS = ['spear', 'torch', 'horse'];
const html = String.raw;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const mod = (value, size) => ((value % size) + size) % size;
/** The signed turn, from -180 up to 180, that takes one angle to another. */
const shortest = (from, to) => mod(to - from + 180, 360) - 180;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const setAttr = (node, name, value) => { if (node.getAttribute(name) !== String(value)) node.setAttribute(name, value); };
const fixed = value => value.toFixed(2);
let uses = 0;

/** The same pictures every time, so nothing is ever drawn from Math.random. */
function seeded(seed) {
  let a = seed * 7919 + 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Star-beasts ---------- */

/** Lines between stars in a 100 by 100 box. The first line is the body, and stars sit at the corners. */
const BEASTS = {
  lion: ['62,16 75,9 89,15 96,29 91,44 77,52 63,45 56,30 62,16', '79,22 90,32 80,38', '56,30 38,35 20,38 12,54 20,70 12,82 18,95', '20,70 44,64 64,66 77,52', '64,66 62,82 68,95', '77,52 82,74 80,95', '20,38 7,31 4,15 14,6', '4,15 0,4'],
  wolf: ['88,3 71,15 60,3 54,20 41,37 26,55 19,76 26,95 49,95 45,77 56,63 60,95 72,95 70,61 73,42 74,29 88,3', '71,15 74,29', '19,76 5,82 1,66 11,55'],
  fish: ['97,51 80,33 56,25 33,38 8,16 17,50 8,84 33,63 56,76 80,69 97,51', '83,47', '68,29 62,51 68,72', '56,25 46,8 72,29', '56,76 50,90'],
  whale: ['3,56 8,38 28,28 52,32 72,48 81,32 63,16 82,17 98,3 95,26 90,54 73,74 42,82 14,75 3,56', '3,56 20,62 34,60', '27,47', '29,28 27,12 15,3', '27,12 39,3', '46,64 52,80 38,70'],
  bull: ['8,36 32,37 55,20 71,31 79,42 87,62 79,70 68,60 60,69 32,65 12,62 8,36', '71,31 69,12 83,3', '79,42 95,35 98,16', '8,36 1,53 5,76', '12,62 17,78 12,95', '32,65 30,95', '60,69 64,80 59,95', '60,69 74,80 74,95'],
  goat: ['72,26 92,36 85,44 73,44 66,60 51,65 25,63 20,46 55,45 72,26', '72,26 62,9 43,2', '79,29 74,8 58,0', '85,44 85,62', '20,46 10,34', '25,63 17,77 21,96', '25,63 33,78 31,96', '56,64 54,96', '66,60 68,78 66,96'],
  ram: ['62,33 53,22 42,29 31,20 21,30 9,33 11,47 3,58 16,66 28,61 39,70 51,62 61,67 66,54', '79,39 72,45 64,37 70,24 84,21 95,33 92,50 78,58 66,54', '92,50 99,68 88,72 78,58', '16,66 18,95', '28,61 30,95', '51,62 52,95', '61,67 65,95'],
  crab: ['28,55 40,46 60,46 72,55 71,68 58,78 42,78 29,68 28,55', '28,55 14,43 15,27 4,9', '15,27 28,10', '72,55 86,43 85,27 96,9', '85,27 72,10', '29,62 9,60 1,75', '30,70 14,77 9,95', '71,62 91,60 99,75', '70,70 86,77 91,95', '43,46 41,33', '57,46 59,33'],
  scorpion: ['30,66 45,58 60,62 63,75 48,83 32,79 30,66', '60,62 78,65 91,54 95,36 86,19 70,10 56,17 59,32', '30,66 17,59 14,43 3,35', '14,43 25,33', '32,79 17,84 10,97', '17,84 2,82', '40,82 36,97', '49,83 50,98', '58,78 66,95'],
  eagle: ['50,30 34,19 17,8 1,13 6,31 13,29 14,46 23,42 27,59 36,53 43,64 50,56 57,64 64,53 73,59 77,42 86,46 87,29 94,31 99,13 83,8 66,19 50,30', '50,30 44,17 53,7 68,16 55,20 50,30', '43,64 34,93 50,84 66,93 57,64'],
  snake: ['4,77 14,91 31,94 43,83 41,68 26,59 18,45 25,30 42,27 53,38 54,55 62,71 77,75 90,64 88,47 77,37 74,21 82,9 95,12 97,23 86,28 74,21', '97,23 100,34', '97,23 91,36'],
  horse: ['72,10 84,14 99,27 93,35 79,30 74,44 70,60 48,63 28,72 14,64 18,48 36,42 52,40 60,22 72,10', '72,10 70,1', '72,10 57,11 60,22 46,22 52,40 40,33', '18,48 4,46 0,62 4,76', '14,64 22,80 12,98', '28,72 38,82 32,98', '74,44 92,46 97,60', '70,60 86,66 82,80'],
};
/** Open first lines, which can't be filled as a body. */
const OPEN = ['ram', 'snake'];
const STARS = Object.fromEntries(Object.entries(BEASTS).map(([name, lines]) => [name, [...new Set(lines.flatMap(line => line.split(' ')))].map(at => at.split(',').map(Number))]));

/** Lines and dots. `blaze` gives the stars rays, so the brightest differs in shape as well as colour. */
function beastArt(name, { blaze = false, dot = 2.6 } = {}) {
  const lines = BEASTS[name];
  const ray = (x, y, r) => {
    const s = r * 0.2;
    return `M${x} ${y - r}l${s} ${r - s} ${r - s} ${s} ${s - r} ${s} ${-s} ${r - s} ${-s} ${s - r} ${s - r} ${-s} ${r - s} ${-s}Z`;
  };
  return `${OPEN.includes(name) ? '' : `<path class="nc-b-body" d="M${lines[0]}Z"/>`}<path class="nc-b-line" d="${lines.map(line => `M${line}`).join('')}"/>
    <g class="nc-b-star">${STARS[name].map(([x, y], n) => (blaze ? `<path d="${ray(x, y, n % 4 ? 5 : 8.5)}"/>` : '')
      + `<circle cx="${x}" cy="${y}" r="${fixed(dot * (n % 4 ? 0.85 : 1.35))}"/>`).join('')}</g>`;
}

/* ---------- Landmarks ---------- */

/** Silhouettes standing on y = 100. Tones: body, lit side, hollow, flame, and thin scored lines. */
const LANDMARKS = {
  tower: [['body', 'M31 100 37 38H29V20H37V26H45V20H55V26H63V20H71V38H63L69 100Z'], ['lit', 'M54 38H63L69 100H57Z'], ['hollow', 'M45 50Q49 43 53 50V62H45ZM47 76h5v11h-5Z'], ['flame', 'M50 21C40 14 47 10 49 0 56 7 60 14 50 21Z']],
  palm: [['body', 'M45 100C50 78 50 60 46 41L53 40C58 60 59 80 58 100Z'],
    ['body', 'M49 41C39 19 17 20 3 43 19 32 36 34 49 41ZM49 41C32 33 14 43 9 67 22 50 36 44 49 41ZM49 41C46 21 35 8 17 5 31 16 41 27 49 41Z'],
    ['lit', 'M51 41C61 19 83 20 97 43 81 32 64 34 51 41ZM51 41C68 33 86 43 91 67 78 50 64 44 51 41ZM51 41C54 21 65 8 83 5 69 16 59 27 51 41Z'],
    ['line', 'M48 54 55 52M50 65 57 63M50 76 58 74M49 87 58 85'], ['body', 'M41 43a5 5 0 1 0 10 0ZM49 44a5 5 0 1 0 10 0Z']],
  camel: [['body', 'M12 60C14 47 22 44 28 43 32 28 39 20 46 20 54 20 58 33 61 44 67 50 72 50 74 42 77 33 74 26 77 17 79 11 87 9 90 13L99 19C100 24 96 26 92 25L86 27C86 41 86 54 78 61 74 65 70 66 69 69L71 84 74 100H66L62 83 58 69C48 73 38 72 32 69L35 84 32 100H24L25 84 20 68C18 76 16 80 12 84 11 75 11 67 12 60Z'],
    ['body', 'M36 68 45 84 42 100H49L51 83 47 68ZM55 68 53 84 56 100H62L60 84 63 68Z'], ['lit', 'M46 20C54 20 58 33 61 44 67 50 72 50 74 42 72 56 62 60 56 56 54 44 52 28 46 20Z'], ['line', 'M34 44 38 64M54 46 54 64']],
  arch: [['body', 'M10 100V46C10-2 90-2 90 46V100H69V50C69 24 31 24 31 50V100Z'], ['lit', 'M69 100V50C69 38 62 31 54 31L58 10C78 12 90 26 90 46V100Z'], ['line', 'M10 58H31M10 79H31M69 58H90M69 79H90M32 40 14 30M41 32 31 14M59 32 69 14M68 40 86 30M50 30V10']],
  well: [['body', 'M22 100 17 68H83L78 100Z'], ['body', 'M22 70V26H30V70ZM70 70V26H78V70ZM10 14H90V27H10Z'], ['lit', 'M56 68H83L78 100H58Z'], ['hollow', 'M20 68a30 5 0 0 1 60 0Z'], ['body', 'M48 27h4V44h8L57 60H43L40 44h8Z'], ['line', 'M20 84H80M38 69 40 84M61 69 60 84M48 85V100']],
  tent: [['body', 'M2 100 46 24V12H53V24L98 100Z'], ['lit', 'M53 24 98 100H66Z'], ['hollow', 'M50 38 64 100H37Z'], ['line', 'M44 30 16 100M46 34 28 100M57 32 77 100M59 32 88 100']],
  ship: [['body', 'M47 4H53V72H47Z'], ['body', 'M2 60C18 76 74 78 98 52 96 80 86 98 70 98H28C14 98 6 82 2 60Z'], ['lit', 'M17 14H83C92 30 90 48 82 60H18C26 46 26 28 17 14Z'], ['line', 'M39 14C46 30 46 46 39 60M61 14C68 30 67 46 61 60M12 80H90'], ['hollow', 'M24 84h5v5h-5ZM40 84h5v5h-5ZM56 84h5v5h-5ZM72 84h5v5h-5Z']],
  gate: [['body', 'M2 100V20H10V28H18V20H26V28H34V20H37V44H63V20H66V28H74V20H82V28H90V20H98V100Z'], ['lit', 'M66 28H74V20H82V28H90V20H98V100H72V44H66Z'], ['hollow', 'M34 100V74C34 52 66 52 66 74V100ZM15 44h7v13h-7ZM79 44h7v13h-7Z'], ['line', 'M42 62V100M50 58V100M58 62V100M34 74H66M34 87H66']],
  hill: [['body', 'M-6 100C18 96 22 42 50 40 78 42 82 96 106 100Z'], ['lit', 'M50 40C78 42 82 96 106 100H60C74 84 40 74 62 62 70 56 52 50 50 40Z'], ['line', 'M31 58Q42 64 50 58M24 72Q38 80 50 72M15 86Q30 95 46 87']],
  dome: [['body', 'M8 100V64H92V100ZM17 64V56H83V64ZM21 57C19 12 81 12 79 57ZM47 24V8H53V24Z'], ['lit', 'M50 23C76 24 80 40 79 57H83V64H92V100H66V57C66 42 60 30 50 23Z'], ['body', 'M45 10a5 5 0 1 0 10 0a5 5 0 1 0-10 0'], ['hollow', 'M20 100V82a6 6 0 0 1 12 0V100ZM44 100V82a6 6 0 0 1 12 0V100ZM70 100V82a6 6 0 0 1 12 0V100Z']],
  tree: [['body', 'M38 100C46 86 40 76 30 63L37 58 47 71 49 52 56 52 58 72 70 60 76 65C62 78 60 88 68 100Z'], ['body', 'M20 62C2 62 0 42 14 37 10 18 34 8 46 17 58 4 84 12 83 31 100 35 102 58 84 63 74 70 62 67 56 61 46 70 30 70 20 62Z'], ['lit', 'M83 31C100 35 102 58 84 63 74 70 62 67 56 61 70 60 76 52 72 44 80 42 84 37 83 31ZM46 17C58 4 84 12 83 31 76 22 62 22 56 30 56 24 52 19 46 17Z']],
  wall: [['body', 'M-4 100V52H10V62H20V52H32V62H42V52H52L56 66 64 70 68 80 82 82V74H92V82H104V100Z'], ['lit', 'M52 52 56 66 64 70 68 80 82 82V74H92V82H104V100H74L60 84 50 70Z'], ['line', 'M-4 74H52M-4 87H64M8 62V74M28 62V74M44 62V74M18 74V87M38 74V87M8 87V100M30 87V100M50 87V100M78 91H104']],
};
const markArt = name => LANDMARKS[name].map(([tone, d]) => `<path class="nc-m-${tone}" d="${d}"/>`).join('');
/** The same silhouettes on a canvas. */
function paintMark(ctx, name, tones) {
  for (const [tone, d] of LANDMARKS[name]) {
    const path = new Path2D(d);
    if (tone === 'line') { ctx.strokeStyle = tones.line; ctx.lineWidth = 1.6; ctx.stroke(path); } else { ctx.fillStyle = tones[tone]; ctx.fill(path); }
  }
}

/* ---------- Shared pieces ---------- */

/** A value shown at once and kept until the host agrees, or taken back when it stays silent. */
function trust(repaint) {
  let hope = null;
  let timer;
  let agreed = false;
  const clear = () => { clearTimeout(timer); hope = null; agreed = false; };
  const wait = ms => { clearTimeout(timer); timer = setTimeout(() => { clear(); repaint(); }, ms); };
  return {
    set(value) { hope = value; agreed = false; wait(TRUST_MS); },
    over(truth) {
      if (hope === null) return truth;
      if (hope === truth && !agreed) { agreed = true; wait(ECHO_MS); }
      return hope;
    },
    clear,
  };
}

/** At most one send every SEND_MS, and the last value always goes. */
function paced(send, failed) {
  let at = -Infinity;
  let timer;
  let next = null;
  function go() {
    clearTimeout(timer);
    timer = undefined;
    const value = next;
    next = null;
    if (value === null) return;
    at = performance.now();
    if (send(value) === false) failed();
  }
  return {
    push(value) {
      next = value;
      const wait = at + SEND_MS - performance.now();
      if (wait <= 0) go(); else timer ??= setTimeout(go, wait);
    },
    flush: go,
  };
}

/** Calls step(seconds) on each frame until it returns false. The browser pauses this when the page is hidden. */
function animator(step) {
  let frame = 0;
  let last = 0;
  function tick(now) {
    const seconds = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    frame = 0;
    if (step(seconds) !== false) frame = requestAnimationFrame(tick);
  }
  return {
    run() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } },
    stop() { cancelAnimationFrame(frame); frame = 0; },
  };
}

/** Keep a canvas as sharp as the screen, and draw it again only when its size changes. */
function still(canvas, paint) {
  let size = '';
  const watcher = new ResizeObserver(() => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h || size === `${w} ${h}`) return;
    size = `${w} ${h}`;
    paint(sharpen(canvas, w, h), w, h);
  });
  watcher.observe(canvas);
  return () => watcher.disconnect();
}
function sharpen(canvas, w, h, most = 2) {
  const ratio = Math.min(most, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return ctx;
}

/** One finger on a control, from its first touch to however it ends. `end` is told whether the finger was really lifted. */
function oneFinger(node, { start, move, end }) {
  let finger = null;
  node.addEventListener('pointerdown', event => {
    if (finger !== null || event.button || start(event) === false) return;
    finger = event.pointerId;
    node.setPointerCapture(finger);
  });
  node.addEventListener('pointermove', event => { if (event.pointerId === finger) move?.(event); });
  const stop = event => {
    if (event.pointerId !== finger) return;
    finger = null;
    end(event.type === 'pointerup', event);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(type, stop);
}

let speck;
/** The comics are printed with a dry, sooty grain. */
function grain(ctx, w, h, alpha) {
  if (!speck) {
    speck = document.createElement('canvas');
    speck.width = speck.height = 192;
    const g = speck.getContext('2d');
    const image = g.createImageData(192, 192);
    const random = seeded(5);
    for (let i = 0; i < image.data.length; i += 4) {
      const light = random() > 0.5;
      image.data.set(light ? [255, 226, 176] : [0, 0, 8], i);
      image.data[i + 3] = random() ** 3 * (light ? 60 : 120);
    }
    g.putImageData(image, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ctx.createPattern(speck, 'repeat');
  ctx.scale(0.5, 0.5);
  ctx.fillRect(0, 0, w * 2, h * 2);
  ctx.restore();
}

/** Coursed stone: uneven blocks with a lit top edge and a few long cracks. */
function masonry(ctx, x, y, w, h, { tones, seam, shine, course = 40, seed = 1 }) {
  const random = seeded(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = seam;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 1;
  for (let top = y; top < y + h; top += course) {
    for (let left = x - random() * course * 1.6; left < x + w;) {
      const wide = course * (1.3 + random() * 1.2);
      const [a, b, c, d] = [random() * 3, random() * 3, random() * 3, random() * 3];
      ctx.beginPath();
      ctx.moveTo(left + 1 + a, top + 1);
      ctx.lineTo(left + wide - 1 - b, top + 1 + a * 0.4);
      ctx.lineTo(left + wide - 1, top + course - 1 - c);
      ctx.lineTo(left + 1 + d, top + course - 1);
      ctx.lineTo(left + 1, top + 3 + b);
      ctx.fillStyle = tones[Math.floor(random() * tones.length)];
      ctx.fill();
      ctx.strokeStyle = shine;
      ctx.beginPath();
      ctx.moveTo(left + 2 + a, top + 2);
      ctx.lineTo(left + wide - 3 - b, top + 2 + a * 0.4);
      ctx.stroke();
      if (random() < 0.2) {
        ctx.strokeStyle = seam;
        ctx.beginPath();
        let [cx, cy] = [left + wide * random(), top];
        ctx.moveTo(cx, cy);
        for (let i = 0; i < 4; i++) { cx += (random() - 0.5) * course * 0.5; cy += course * 0.24; ctx.lineTo(cx, cy); }
        ctx.stroke();
      }
      left += wide;
    }
  }
  ctx.restore();
}

/** Darkness over a picture, with pools of light cut out of it. */
function gloom(ctx, w, h, colour, pools) {
  const shade = document.createElement('canvas');
  shade.width = Math.ceil(w / 2);
  shade.height = Math.ceil(h / 2);
  const g = shade.getContext('2d');
  g.scale(0.5, 0.5);
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  for (const [x, y, r, power = 1] of pools) {
    const pool = g.createRadialGradient(x, y, 0, x, y, r);
    pool.addColorStop(0, `rgba(0,0,0,${power})`);
    pool.addColorStop(0.35, `rgba(0,0,0,${power * 0.72})`);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = pool;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.drawImage(shade, 0, 0, w, h);
}

function glow(ctx, x, y, r, colour) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, colour);
  light.addColorStop(1, `${colour.slice(0, 7)}00`);
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function cobweb(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#d9e2ea38';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  const spokes = [[0.04, 1], [0.32, 0.86], [0.66, 0.94], [1, 0.8], [1.28, 0.96], [1.53, 0.9]].map(([angle, long]) => ({ angle, long: long * r }));
  const at = ({ angle, long }, share) => [Math.cos(angle) * long * share, Math.sin(angle) * long * share];
  for (const spoke of spokes) { ctx.moveTo(0, 0); ctx.lineTo(...at(spoke, 1)); }
  for (let ring = 0.25; ring < 0.95; ring += 0.17) for (let n = 1; n < spokes.length; n++) {
    const [a, b] = [spokes[n - 1], spokes[n]];
    ctx.moveTo(...at(a, ring));
    // Each thread sags towards the corner.
    ctx.quadraticCurveTo(...at({ angle: (a.angle + b.angle) / 2, long: r }, ring * 0.74), ...at(b, ring));
  }
  ctx.stroke();
  ctx.restore();
}

/** The dark stone of the palace behind an instrument, with lamplight where the hands are. */
const DARK_STONE = { tones: ['#46434a', '#3c3b44', '#4c4747', '#373943'], seam: '#0c0e15', shine: '#c9ab8030', course: 62 };

const PALM = '<path d="M-20 14C-26-2-23-14-14-18L16-20C24-14 25 2 21 16 17 32 10 40-1 40-12 40-17 28-20 14Z"/><path class="nc-finger" d="M-15-14-19-41M-4-18-5-50M8-18 9-47M18-13 24-35M-17 16-34-2"/>';
const CREASES = '<path d="M-13 2C-4-4 8-4 17 0M-14 12C-4 6 6 8 14 14M-8-10C-14 4-12 20-4 32M-18-26l5-1M-6-32h5M7-31h5M19-24l5 2"/>';

/**
 * The seal: two hands pressed into bronze, a partner's on the left and yours on the right. The partner's print warms when someone is
 * there and blazes when their hand is down. A thread of light joins the two while both hold.
 */
function handSeal(root, send, label) {
  const id = `nc-p${++uses}`;
  const plate = document.createElement('button');
  plate.type = 'button';
  plate.className = 'nc-palms';
  plate.setAttribute('aria-pressed', 'false');
  plate.innerHTML = html`<svg viewBox="0 0 300 120" aria-hidden="true"><defs>
      <linearGradient id="${id}a" x2=".3" y2="1"><stop stop-color="#b98a4c"/><stop offset=".3" stop-color="#6d4a29"/><stop offset=".72" stop-color="#4a301c"/><stop offset="1" stop-color="#7d5630"/></linearGradient>
      <radialGradient id="${id}b"><stop stop-color="#ffd98a" stop-opacity=".95"/><stop offset=".45" stop-color="#f09a2c" stop-opacity=".45"/><stop offset="1" stop-color="#c04a12" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}d" gradientUnits="userSpaceOnUse" x1="-20" y1="-46" x2="22" y2="40"><stop stop-color="#0d0503"/><stop offset=".55" stop-color="#26130a"/><stop offset="1" stop-color="#5b3a1f"/></linearGradient></defs>
    <path d="M10 5H290L296 14V106L288 118H12L4 106V14Z" fill="#100906"/><path d="M12 3H288L295 12V103L287 112H13L5 103V12Z" fill="url(#${id}a)" stroke="#d9ac64" stroke-width="1.2"/>
    <path d="M19 10H281L287 17V98L280 105H20L13 98V17Z" fill="none" stroke="#24140c" stroke-width="2"/><path d="M20 12H280L285 18" fill="none" stroke="#efc67d" stroke-opacity=".35"/>
    <g fill="#e6bc74" stroke="#2a180d" stroke-width="1.4"><circle cx="19" cy="17" r="3.4"/><circle cx="281" cy="17" r="3.4"/><circle cx="19" cy="98" r="3.4"/><circle cx="281" cy="98" r="3.4"/></g>
    <path d="M20 84C30 82 34 92 46 96 50 102 36 105 24 104L14 97ZM250 11C262 20 270 14 281 24L286 30V18L280 11Z" fill="#3f7a66" opacity=".3"/>
    <path class="nc-thread" d="M112 60Q150 30 188 60" pathLength="100"/><path class="nc-thread nc-thread-lit" d="M112 60Q150 30 188 60" pathLength="100"/>
    ${['nc-theirs', 'nc-mine'].map((name, n) => html`<g class="${name}"><circle class="nc-halo" cx="${n ? 228 : 72}" cy="58" r="62" fill="url(#${id}b)"/>
      <g transform="translate(${n ? 228 : 72} 62) scale(${n ? 1.02 : -1.02} 1.02)"><g class="nc-dent-edge" transform="translate(1.4 1.8)">${PALM}</g><g fill="url(#${id}d)" stroke="url(#${id}d)">${PALM}</g><g class="nc-ember">${PALM}</g><g class="nc-crease">${CREASES}</g></g></g>`).join('')}</svg>`;
  root.append(plate);
  const lit = plate.querySelector('.nc-thread-lit');
  const releaseLater = () => { clearTimeout(owed); owed = setTimeout(tellRelease, 250); };
  let on = false;
  let owed;
  /** The release matters more than anything else here, so it is tried again until the host has it. */
  function tellRelease() { if (send({ kind: 'hold', on: false }) === false) releaseLater(); }
  function press() {
    if (on || send({ kind: 'hold', on: true }) === false) return;
    clearTimeout(owed);
    on = true;
    show();
  }
  function release() {
    if (!on) return;
    on = false;
    show();
    tellRelease();
  }
  function show() {
    plate.toggleAttribute('data-held', on);
    setAttr(plate, 'aria-pressed', on);
  }
  oneFinger(plate, { start: () => { press(); return on; }, end: release });
  const isPress = event => event.key === ' ' || event.key === 'Enter';
  plate.addEventListener('keydown', event => { if (isPress(event)) { event.preventDefault(); if (!event.repeat) press(); } });
  plate.addEventListener('keyup', event => { if (isPress(event)) { event.preventDefault(); release(); } });
  plate.addEventListener('blur', release);
  const hidden = () => { if (document.hidden) release(); };
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', hidden);
  return {
    get held() { return on; },
    update(partner, hold) {
      setAttr(plate, 'data-partner', partner);
      setAttr(plate, 'aria-label', `${label}. ${['Nobody is at the other hand', 'Someone is at the other hand', 'The other hand is held'][partner]}.`);
      const offset = fixed(100 - clamp(hold || 0, 0, 1) * 100);
      if (lit.style.strokeDashoffset !== offset) lit.style.strokeDashoffset = offset;
    },
    dispose() {
      release();
      clearTimeout(owed);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', hidden);
    },
  };
}

const SOCKET = 'M0-10 2.4-2.8 10 0 2.4 2.8 0 10-2.4 2.8-10 0-2.4-2.8Z';
/** One socket for each star. `place` says where the nth goes. The newest flares. */
function starSockets(node, place) {
  let shown;
  let before = 0;
  return (done, need) => {
    if (shown === `${done}/${need}`) return;
    const fresh = shown !== undefined && done > before ? done - 1 : -1;
    shown = `${done}/${need}`;
    before = done;
    node.innerHTML = Array.from({ length: need }, (_, n) => { const [x, y] = place(n, need); return `<g transform="translate(${fixed(x)} ${fixed(y)})"${n < done ? ` data-lit${n === fresh ? '="new"' : ''}` : ''}><path d="${SOCKET}"/></g>`; }).join('');
  };
}

/* ---------- The brass dial ---------- */

const C = 160; // The centre of the 320 by 320 face.
const onFace = (radius, degrees) => {
  const turn = (degrees - 90) * Math.PI / 180;
  return [C + radius * Math.cos(turn), C + radius * Math.sin(turn)];
};
const point = (radius, degrees) => onFace(radius, degrees).map(fixed).join(' ');
const twelve = make => Array.from({ length: 12 }, (_, n) => make(n * 30, n)).join('');
const GRADUATIONS = Array.from({ length: 180 }, (_, n) => {
  const degrees = n * 2;
  const [inner, width, opacity] = degrees % 30 === 0 ? [112, 1.8, 1] : degrees % 10 === 0 ? [115, 0.9, 0.75] : [117, 0.5, 0.45];
  return `<path d="M${point(inner, degrees)}L${point(120, degrees)}" stroke-width="${width}" stroke-opacity="${opacity}"/>`;
}).join('');
const TRACERY = Array.from({ length: 24 }, (_, n) => point(n % 2 ? 40 : 49, n * 15)).join(' ');
const STARDUST = (() => {
  const random = seeded(11);
  return Array.from({ length: 40 }, () => { const [x, y] = onFace(56 + random() * 50, random() * 360); return `<circle cx="${fixed(x)}" cy="${fixed(y)}" r="${fixed(0.25 + random() * 0.5)}"/>`; }).join('');
})();
const brassDefs = id => html`<defs><linearGradient id="${id}brass" x1="0" y1="0" x2=".55" y2="1"><stop stop-color="#8f6230"/><stop offset=".24" stop-color="#f3cf84"/><stop offset=".59" stop-color="#b98a48"/><stop offset=".8" stop-color="#ecc884"/><stop offset="1" stop-color="#8f6130"/></linearGradient>
  <radialGradient id="${id}enamel" cx="40%" cy="25%" r="78%"><stop stop-color="#203852"/><stop offset="1" stop-color="#0a1525"/></radialGradient></defs>`;

/** Three layers, so turning the ring moves a finished picture and never draws the brass again. */
function dialFace(root) {
  const id = `nc-d${++uses}`;
  root.innerHTML = html`<svg class="nc-rim" viewBox="0 0 320 320" aria-hidden="true">${brassDefs(id)}
      <circle cx="160" cy="163" r="156" fill="#2b180c"/><circle cx="160" cy="160" r="156" fill="url(#${id}brass)" stroke="#ecd398" stroke-width="1.6"/>
      <circle cx="160" cy="160" r="151.5" fill="none" stroke="#604020" stroke-opacity=".65"/><circle cx="160" cy="160" r="121" fill="#172332" stroke="#693f1f" stroke-width="1.8"/>
      <path d="${twelve(at => `M${point(123, at + 15)}L${point(150, at + 15)}`)}" stroke="#7b5329" opacity=".8"/>
      <g stroke="#E5A024">${GRADUATIONS}</g><g class="nc-rim-marks"></g></svg>
    <div class="nc-ring"><svg viewBox="0 0 320 320" aria-hidden="true">${brassDefs(`${id}r`)}
      <circle cx="160" cy="160" r="109" fill="url(#${id}renamel)" stroke="url(#${id}rbrass)" stroke-width="3"/><circle cx="160" cy="160" r="105" fill="none" stroke="#F4E7CE" stroke-opacity=".18" stroke-width=".8"/>
      <g fill="#cfe0f2" opacity=".5">${STARDUST}</g><path d="${twelve(at => `M${point(52, at + 15)}L${point(108, at + 15)}`)}" stroke="#E5A024" stroke-opacity=".24" stroke-width=".8"/>
      <circle cx="160" cy="160" r="50" fill="#0B1628" stroke="#E5A024"/><polygon points="${TRACERY}" fill="none" stroke="#E5A024" stroke-opacity=".5" stroke-width=".9"/>
      <path class="nc-tips" d="${twelve(at => `M${point(113, at)}L${point(103.5, at - 3.2)} ${point(103.5, at + 3.2)}Z`)}"/></svg><div class="nc-houses"></div></div>
    <svg class="nc-hub" viewBox="0 0 320 320" aria-hidden="true">${brassDefs(`${id}h`)}<circle cx="160" cy="162.5" r="37" fill="#00000080"/>
      <circle cx="160" cy="160" r="36" fill="#060D18" stroke="url(#${id}hbrass)" stroke-width="3.4"/><circle cx="160" cy="160" r="27" fill="none" stroke="#E5A024" stroke-opacity=".3" stroke-width=".6" stroke-dasharray="1 2.6"/>
      <circle class="nc-hub-hold" cx="160" cy="160" r="31" pathLength="100" transform="rotate(-90 160 160)"/><g class="nc-hub-stars"></g></svg>`;
  const find = selector => root.querySelector(selector);
  const ring = find('.nc-ring');
  const arc = find('.nc-hub-hold');
  const stars = starSockets(find('.nc-hub-stars'), (n, need) => (need === 1 ? [C, C] : onFace(14, n * 360 / need)));
  let drawn = '';
  let turned;
  return {
    /** Beasts and landmarks stay upright, whatever the ring does. */
    fill(beasts, rim) {
      const key = `${beasts}|${rim}`;
      if (key === drawn) return;
      drawn = key;
      find('.nc-rim-marks').innerHTML = rim.map((name, n) => { const [x, y] = onFace(135.5, n * 30); return `<g transform="translate(${fixed(x - 15)} ${fixed(y - 15)}) scale(.3)" data-mark="${n}">${markArt(name)}</g>`; }).join('');
      find('.nc-houses').innerHTML = beasts.map((name, n) => { const [x, y] = onFace(81, n * 30); return `<svg viewBox="-6 -6 112 112" data-house="${n}" style="left:${fixed(x / 3.2)}%;top:${fixed(y / 3.2)}%">${beastArt(name, { dot: 2.7 })}</svg>`; }).join('');
    },
    turn(angle) {
      const value = fixed(angle);
      if (value !== turned) ring.style.setProperty('--turn', `${turned = value}deg`);
    },
    light(done, need, hold) {
      stars(done, need);
      const offset = fixed(100 - clamp(hold || 0, 0, 1) * 100);
      if (arc.style.strokeDashoffset !== offset) arc.style.strokeDashoffset = offset;
    },
  };
}

/** A heavy ring: it swings a little past each notch and settles. */
function weight() {
  let at = 0;
  let speed = 0;
  return {
    get at() { return at; },
    jump(to) { at = to; speed = 0; },
    step(to, seconds) {
      for (let left = seconds; left > 0; left -= 1 / 120) {
        const slice = Math.min(left, 1 / 120);
        speed += ((to - at) * 560 - speed * 27) * slice;
        at += speed * slice;
      }
      if (Math.abs(to - at) > 0.05 || Math.abs(speed) > 1) return true;
      at = to;
      speed = 0;
      return false;
    },
  };
}

function dial(body, send) {
  const root = document.createElement('div');
  root.className = 'nc-i nc-i-dial';
  root.innerHTML = html`<canvas class="nc-stone"></canvas><div class="nc-dial" tabindex="0" role="slider" aria-label="Star ring. Left and right turn it. Up and down choose a beast." aria-valuemin="0" aria-valuemax="11"></div>
    <div class="nc-crystal" aria-hidden="true"></div><div class="nc-sketch" role="img" hidden></div>
    <p class="nc-riddle"><span>As it is above,</span> <span>so let it be below.</span></p>`;
  body.append(root);
  const find = selector => root.querySelector(selector);
  const knob = find('.nc-dial');
  const face = dialFace(knob);
  const seal = handSeal(root, value => { if (value.on) turns.flush(); return send(value); }, 'Hold your hand on the seal');
  const hope = trust(() => paint());
  const turns = paced(n => send({ kind: 'turn', n }), () => { hope.clear(); paint(); });
  const unstone = still(find('.nc-stone'), (ctx, w, h) => {
    masonry(ctx, 0, 0, w, h, { ...DARK_STONE, seed: 3 });
    grain(ctx, w, h, 0.8);
    gloom(ctx, w, h, '#04060cd8', [[h * 0.5, h * 0.5, h * 0.85, 0.6], [w * 0.74, h * 0.6, h * 0.75, 0.8]]);
    glow(ctx, w * 0.74, h * 0.7, h * 0.8, '#d0701c40');
    cobweb(ctx, 0, 0, h * 0.24);
  });
  let act;
  /** The ring's angle without wrapping, so going from notch 11 to 0 is one step forwards. */
  let goal = 0;
  let grip = null;
  let chosen = 0;
  let seen = '';
  const ring = weight();
  const motion = animator(seconds => {
    const moving = ring.step(grip ? grip.shown : goal, seconds);
    face.turn(ring.at);
    return moving;
  });
  function settle(to) {
    if (!calm()) { motion.run(); return; }
    ring.jump(to);
    face.turn(to);
  }
  /** Look at one beast: it brightens on the ring, and the crystal shows what it stands over. */
  function look() {
    const n = mod(Math.round(goal / NOTCH), 12);
    const [beast, mark] = [act.ring[chosen], act.rim[(chosen + n) % 12]];
    setAttr(knob, 'aria-valuenow', n);
    setAttr(knob, 'aria-valuetext', `${beast} over ${mark}`);
    if (seen === `${chosen} ${beast} ${mark}`) return;
    seen = `${chosen} ${beast} ${mark}`;
    root.querySelectorAll('[data-house]').forEach((node, i) => node.toggleAttribute('data-on', i === chosen));
    root.querySelectorAll('[data-mark]').forEach((node, i) => node.toggleAttribute('data-on', i === (chosen + n) % 12));
    find('.nc-crystal').innerHTML = html`<svg viewBox="0 0 200 200"><defs><radialGradient id="nc-cry" cx="36%" cy="24%" r="85%"><stop stop-color="#3b5b80"/><stop offset=".55" stop-color="#14263f"/><stop offset="1" stop-color="#060c18"/></radialGradient><clipPath id="nc-cut"><circle cx="100" cy="100" r="84"/></clipPath>
        <linearGradient id="nc-cbr" x2=".5" y2="1"><stop stop-color="#a5763a"/><stop offset=".28" stop-color="#f6d58d"/><stop offset=".62" stop-color="#a87a3d"/><stop offset="1" stop-color="#e0b566"/></linearGradient></defs>
      <circle cx="100" cy="103" r="96" fill="#0c0704b0"/><circle cx="100" cy="100" r="95" fill="url(#nc-cbr)" stroke="#f3d99c" stroke-width="1.4"/><circle cx="100" cy="100" r="86" fill="#3a2413"/><circle cx="100" cy="100" r="84" fill="url(#nc-cry)"/>
      <g clip-path="url(#nc-cut)"><path d="M0 172Q60 164 100 171T200 168V200H0Z" fill="#070b13"/><g class="nc-far" transform="translate(70 111) scale(.6)">${markArt(mark)}</g><g class="nc-near" transform="translate(57 21) scale(.86)">${beastArt(beast)}</g>
        <path d="M34 78C40 46 66 26 96 22 68 36 50 56 46 84Z" fill="#fff" opacity=".1"/><path d="M150 152Q168 136 172 112" stroke="#fff" stroke-opacity=".14" stroke-width="5" fill="none" stroke-linecap="round"/></g></svg>`;
  }
  function move(to) {
    if (to === goal) return;
    goal = to;
    const n = mod(goal / NOTCH, 12);
    hope.set(n);
    navigator.vibrate?.(9);
    turns.push(n);
    look();
  }
  const reading = event => {
    const at = localPoint(event, knob);
    const [x, y] = [at.x - at.width / 2, at.y - at.height / 2];
    return { angle: Math.atan2(y, x) * 180 / Math.PI, reach: Math.hypot(x, y) / (at.width / 2) };
  };
  oneFinger(knob, {
    start(event) {
      if (!act) return false;
      const { angle, reach } = reading(event);
      if (reach > 1.08) return false;
      grip = { last: angle, raw: goal, shown: goal };
      knob.toggleAttribute('data-held', true);
      // Whatever is under the finger is what you're turning.
      if (reach > 0.24) { chosen = mod(Math.round((angle + 90 - goal) / NOTCH), 12); look(); }
      return true;
    },
    move(event) {
      const { angle, reach } = reading(event);
      if (reach > 0.14) grip.raw += shortest(grip.last, angle);
      grip.last = angle;
      // A hand on the seal locks the ring, so it only strains against the pawl.
      if (seal.held) { grip.shown = goal + clamp(grip.raw - goal, -40, 40) * 0.08; grip.raw = clamp(grip.raw, goal - 40, goal + 40); settle(calm() ? goal : grip.shown); return; }
      const notch = Math.round(grip.raw / NOTCH) * NOTCH;
      const past = (grip.raw - notch) / (NOTCH / 2);
      // The pawl resists, then lets go.
      grip.shown = calm() ? notch : notch + Math.sign(past) * Math.abs(past) ** 1.9 * (NOTCH / 2);
      move(notch);
      settle(grip.shown);
    },
    end() {
      grip = null;
      knob.removeAttribute('data-held');
      turns.flush();
      paint();
      settle(goal);
    },
  });
  knob.addEventListener('keydown', event => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const pick = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if ((!step && !pick) || !act) return;
    event.preventDefault();
    event.stopPropagation();
    if (pick) { chosen = mod(chosen + pick, 12); look(); return; }
    if (seal.held) return;
    move(goal + step * NOTCH);
    settle(goal);
  });
  function paint() {
    if (!act) return;
    const shown = hope.over(act.n);
    if (!grip) {
      const from = goal;
      goal += Math.round(shortest(goal, shown * NOTCH));
      if (goal !== from) settle(goal);
    }
    look();
  }
  return {
    update(next) {
      const first = !act;
      act = next;
      if (first) { goal = act.n * NOTCH; ring.jump(goal); face.turn(goal); }
      face.fill(act.ring, act.rim);
      face.light(act.done, act.need, act.hold);
      seal.update(act.watched, act.hold);
      const sketch = find('.nc-sketch');
      const key = act.sketch ? `${act.sketch.beast} over ${act.sketch.mark}` : '';
      if ((sketch.dataset.key ?? '') !== key) {
        sketch.dataset.key = key;
        sketch.hidden = !key;
        sketch.setAttribute('aria-label', `A scrap of parchment. It shows a ${key}.`);
        if (key) sketch.innerHTML = `<svg viewBox="-8 -6 116 176"><g>${beastArt(act.sketch.beast)}</g><g transform="translate(19 108) scale(.62)">${markArt(act.sketch.mark)}</g><path d="M4 169Q50 164 96 170" class="nc-ground"/></svg>`;
      }
      paint();
      if (first) knob.focus({ preventScroll: true });
    },
    dispose() {
      turns.flush();
      seal.dispose();
      hope.clear();
      motion.stop();
      unstone();
      root.remove();
    },
  };
}

/* ---------- The window ---------- */

/** Where the land meets the sky, and the top of the sill, as shares of the height. */
const LAND = 0.735;
/** One twelfth of the horizon: stars, far hills, the sleeping city and its landmark. Neighbours meet exactly. */
function paintHorizon(ctx, w, h, name, n) {
  const random = seeded(40 + n);
  const ground = h * LAND;
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#050a16');
  sky.addColorStop(0.55, '#0b1a33');
  sky.addColorStop(1, '#2a4664');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    ctx.globalAlpha = 0.12 + random() * 0.4;
    ctx.fillStyle = random() > 0.8 ? '#ffe3b0' : '#dbe8f7';
    ctx.beginPath();
    ctx.arc(random() * w, random() ** 1.3 * ground, 0.4 + random() * 0.75, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Whole numbers of waves round the horizon, so the last cell joins the first.
  const ridge = (x, base, size) => base - size * (Math.sin((n + x / w) / 12 * TAU * 5 + 1) * 0.6 + Math.sin((n + x / w) / 12 * TAU * 11) * 0.4);
  const trace = (base, size) => { ctx.beginPath(); for (let x = -2; x <= w + 4; x += 6) ctx.lineTo(x, ridge(x, base, size)); };
  const far = ground - h * 0.075;
  trace(far, h * 0.035);
  ctx.lineTo(w + 6, h);
  ctx.lineTo(-2, h);
  ctx.fillStyle = '#1c3450';
  ctx.fill();
  for (let k = 0; k < 4; k++) {
    trace(far + k * h * 0.017, h * 0.035);
    ctx.strokeStyle = k ? '#35547250' : '#4d6d8c90';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  const size = Math.min(w * 0.6, h * 0.335);
  // A pale mist behind each landmark lifts its shape off the hills.
  glow(ctx, w / 2, ground - size * 0.45, Math.min(w / 2, size), '#8fb2cc74');
  // Rooftops crowd the edges and leave the landmark room to stand.
  for (const side of [0, 1]) for (let i = 0; i < 3; i++) {
    const wide = w * (0.075 + random() * 0.03);
    const x = side ? w - wide - i * w * 0.058 : i * w * 0.058;
    const top = ground - h * (0.085 - i * 0.02 + random() * 0.03);
    ctx.fillStyle = '#0d1b30';
    ctx.fillRect(x, top, wide, h);
    ctx.fillStyle = '#24405c';
    ctx.fillRect(x + wide * 0.64, top, wide * 0.36, h);
    ctx.fillStyle = '#5b7a96';
    ctx.fillRect(x - 1, top - 1.5, wide + 2, 1.8);
    const awake = random() < 0.4;
    ctx.fillStyle = awake ? '#f4a93a' : '#050a13';
    ctx.fillRect(x + wide * 0.25, top + 7, awake ? 3 : 4, 6);
  }
  ctx.fillStyle = '#0a1424';
  ctx.fillRect(0, ground, w, h - ground);
  ctx.save();
  ctx.translate((w - size) / 2, ground + 3 - size);
  ctx.scale(size / 100, size / 100);
  paintMark(ctx, name, { body: '#03070f', lit: '#16293d', hollow: '#4b6f8d', flame: '#ffb23e', line: '#6a8ca880' });
  ctx.restore();
  if (name === 'tower') glow(ctx, w / 2, ground - size * 0.92, size * 0.5, '#ff9a2e66');
  grain(ctx, w, h, 0.4);
}

const CLOUD = 'M20 74C-6 70 2 44 26 46 26 24 62 12 80 30 98 4 146 10 150 38 176 22 208 36 200 58 226 62 220 84 194 82 170 94 150 84 138 84 118 98 96 86 84 84 60 98 36 90 20 74Z';
const cloudArt = (id, dark) => html`<svg viewBox="-6 0 232 100" preserveAspectRatio="none"><defs><linearGradient id="${id}" x2=".2" y2="1"><stop stop-color="${dark ? '#54687f' : '#7d93aa'}"/><stop offset=".45" stop-color="${dark ? '#253448' : '#3b5068'}"/><stop offset="1" stop-color="#0c1626"/></linearGradient></defs><path d="${CLOUD}" fill="url(#${id})" stroke="#9db4c9" stroke-opacity=".3" stroke-width="1.2"/><path d="M34 62C40 48 58 46 68 56M92 44C104 26 130 28 136 46M150 62C160 50 180 50 186 62" fill="none" stroke="#a9bccd" stroke-opacity=".3" stroke-width="2.4" stroke-linecap="round"/></svg>`;

/** The stone round the window, the sill, and a stump of the bar that used to be there. */
function paintEmbrasure(ctx, w, h) {
  const sill = h * LAND;
  const side = clamp(w * 0.055, 34, 50);
  const curve = () => {
    ctx.moveTo(side, sill);
    ctx.lineTo(side, h * 0.2);
    ctx.quadraticCurveTo(side + w * 0.02, h * 0.05, w * 0.17, h * 0.035);
    ctx.quadraticCurveTo(w * 0.5, -h * 0.02, w * 0.83, h * 0.035);
    ctx.quadraticCurveTo(w - side - w * 0.02, h * 0.05, w - side, h * 0.2);
    ctx.lineTo(w - side, sill);
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  curve();
  ctx.closePath();
  ctx.clip('evenodd');
  masonry(ctx, 0, 0, w, h, { ...DARK_STONE, course: 44, seed: 8 });
  grain(ctx, w, h, 0.8);
  gloom(ctx, w, h, '#04060cd8', [[w * 0.72, h * 1.05, w * 0.42, 0.95], [0, h, w * 0.3, 0.5]]);
  glow(ctx, w * 0.72, h * 1.05, w * 0.42, '#d0701c55');
  ctx.restore();
  // The worn lip of the sill catches the light from the room.
  const random = seeded(21);
  ctx.beginPath();
  for (let x = 0; x <= w + 26; x += 26) ctx.lineTo(x, sill - 2 - random() * 2.4);
  for (let x = w + 34; x >= -34; x -= 34) ctx.lineTo(x, sill + 8 + random() * 3);
  const lip = ctx.createLinearGradient(0, 0, w, 0);
  lip.addColorStop(0, '#4c4a4c');
  lip.addColorStop(0.7, '#b98f58');
  lip.addColorStop(1, '#6d5a45');
  ctx.fillStyle = lip;
  ctx.fill();
  ctx.fillStyle = '#00000088';
  ctx.fillRect(0, sill + 11, w, 7);
  ctx.strokeStyle = '#9fc0dc55';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  curve();
  ctx.stroke();
  ctx.lineCap = 'round';
  const x = side + 26;
  for (const [shift, colour, thick] of [[0, '#05070c', 9], [3, '#6d8aa466', 1.6]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(x + shift, h * 0.06);
    ctx.quadraticCurveTo(x + shift, h * 0.17, x + shift + 9, h * 0.27);
    ctx.stroke();
  }
  cobweb(ctx, side, h * 0.08, h * 0.27);
  // A raven keeps watch on the sill.
  ctx.save();
  ctx.translate(side + w * 0.075, sill + 2);
  ctx.scale(h / 390, h / 390);
  for (const [shift, colour] of [[-1.5, '#7ea0bc'], [0, '#030509']]) {
    ctx.fillStyle = colour;
    ctx.fill(new Path2D(`M${shift} ${shift}m-30 -4c10-10 18-26 26-32 2-10 8-15 16-14 6 0 10 4 12 9l13 5-13 2c1 12-4 24-14 29l1 5h-4l-2-4-3 4h-4l1-5c-10 0-18 2-29 1Z`));
  }
  ctx.fillStyle = '#ffc24a';
  ctx.beginPath();
  ctx.arc(15, -42, 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function windowPanel(body, send) {
  const id = `nc-w${++uses}`;
  const root = document.createElement('div');
  root.className = 'nc-i nc-i-window';
  root.innerHTML = html`<div class="nc-sky" tabindex="0" role="group"><div class="nc-horizon">${'<div class="nc-cell"><canvas></canvas><div class="nc-over"></div></div>'.repeat(12)}</div>
      <div class="nc-drift" aria-hidden="true">${[0, 1, 2].map(n => cloudArt(`${id}c${n}`)).join('')}</div><div class="nc-bank" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(n => cloudArt(`${id}b${n}`, true)).join('')}</div></div>
    <canvas class="nc-frame" aria-hidden="true"></canvas><svg class="nc-sill-stars" aria-hidden="true"></svg><p class="nc-hush" role="status"></p>`;
  body.append(root);
  const find = selector => root.querySelector(selector);
  const sky = find('.nc-sky');
  const cells = [...root.querySelectorAll('.nc-cell')];
  const seal = handSeal(root, send, 'Hold your hand on the seal');
  const stars = starSockets(find('.nc-sill-stars'), n => [n * 30, 0]);
  let act;
  let rim = '';
  let beasts = '';
  let wide = 0;
  let undraw = [];
  /** Where the middle of the view looks, in twelfths of the way round. */
  let at = 0;
  let speed = 0;
  let aim = null;
  let grip = null;
  function place() {
    if (!wide) return;
    const middle = sky.clientWidth / 2;
    cells.forEach((cell, n) => {
      const x = (mod(n - at + 6, 12) - 6) * wide + middle - wide / 2;
      const shown = x > -wide && x < middle * 2;
      cell.style.visibility = shown ? '' : 'hidden';
      if (shown) cell.style.transform = `translate3d(${fixed(x)}px, 0, 0)`;
    });
  }
  const motion = animator(seconds => {
    if (grip) { place(); return false; }
    if (aim !== null) {
      at += (aim - at) * (1 - Math.exp(-9 * seconds));
      if (Math.abs(aim - at) < 0.002) { at = aim; aim = null; }
    } else {
      at += speed * seconds;
      speed *= Math.exp(-3.4 * seconds);
      if (Math.abs(speed) < 0.02) speed = 0;
    }
    place();
    return aim !== null || speed !== 0;
  });
  const measure = () => { wide = cells[0].offsetWidth; place(); };
  const sized = new ResizeObserver(measure);
  sized.observe(sky);
  const unframe = still(find('.nc-frame'), paintEmbrasure);
  oneFinger(sky, {
    start(event) {
      grip = { x: localPoint(event, sky).x, time: event.timeStamp };
      speed = 0;
      aim = null;
      sky.toggleAttribute('data-held', true);
    },
    move(event) {
      if (!wide) return;
      sky.toggleAttribute('data-searched', true);
      const { x } = localPoint(event, sky);
      const by = (grip.x - x) / wide;
      at += by;
      speed = speed * 0.6 + by / Math.max(0.004, (event.timeStamp - grip.time) / 1000) * 0.4;
      grip = { x, time: event.timeStamp };
      motion.run();
    },
    end(_, event) {
      // A finger that stopped before lifting leaves the sky where it is.
      speed = calm() || event.timeStamp - grip.time > 90 ? 0 : clamp(speed, -9, 9);
      grip = null;
      sky.removeAttribute('data-held');
      motion.run();
    },
  });
  sky.addEventListener('keydown', event => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    speed = 0;
    const to = Math.round((aim ?? at) + step);
    if (calm()) { at = to; place(); } else { aim = to; motion.run(); }
  });
  return {
    update(next) {
      const first = !act;
      act = next;
      const places = act.rim.join();
      if (places !== rim) {
        rim = places;
        undraw.forEach(stop => stop());
        undraw = cells.map((cell, n) => still(cell.firstElementChild, (ctx, w, h) => paintHorizon(ctx, w, h, act.rim[n], n)));
      }
      const shown = JSON.stringify(act.sky);
      if (shown !== beasts) {
        beasts = shown;
        cells.forEach((cell, n) => {
          const found = act.sky.find(({ mark }) => mark === act.rim[n]);
          cell.lastElementChild.innerHTML = found ? `<svg viewBox="-14 -14 128 128" aria-hidden="true"${found.gold ? ' data-gold' : ''}>${beastArt(found.beast, { blaze: Boolean(found.gold), dot: 2.2 })}</svg>` : '';
        });
        const order = [...act.sky].sort((a, b) => act.rim.indexOf(a.mark) - act.rim.indexOf(b.mark));
        sky.setAttribute('aria-label', `Night sky. Left and right look around. ${order.map(({ beast, mark, gold }) => `${gold ? 'Blazing gold' : 'Pale'} ${beast} over the ${mark}.`).join(' ')}`);
      }
      stars(act.done, act.need);
      setAttr(find('.nc-sill-stars'), 'viewBox', `-13 -13 ${act.need * 30 - 4} 26`);
      root.toggleAttribute('data-cloud', Boolean(act.cloud));
      const hush = act.cloud ? 'Clouds cover the sky.' : '';
      if (find('.nc-hush').textContent !== hush) find('.nc-hush').textContent = hush;
      seal.update(act.turned, act.hold);
      if (first) {
        // The sky is still gliding towards the gold beast when the shutters open, so it's plainly a thing that moves.
        const gold = act.rim.indexOf(act.sky.find(beast => beast.gold)?.mark);
        at = gold;
        if (!calm()) { at -= 0.8; aim = gold; motion.run(); }
        measure();
        sky.focus({ preventScroll: true });
      }
    },
    dispose() {
      seal.dispose();
      motion.stop();
      sized.disconnect();
      unframe();
      undraw.forEach(stop => stop());
      root.remove();
    },
  };
}

/* ---------- Soldiers ---------- */

const shapes = new Map();
const shape = d => { let path = shapes.get(d); if (!path) shapes.set(d, path = new Path2D(d)); return path; };
function stroke(ctx, thick, ...points) {
  ctx.lineWidth = thick;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}
/** Two joints and rounded ends. Angles are from straight down, and forwards is positive. */
function limb(ctx, x, y, upper, a, lower, b, thick, thin = thick * 0.72) {
  const knee = [x + Math.sin(upper) * a, y + Math.cos(upper) * a];
  const foot = [knee[0] + Math.sin(lower) * b, knee[1] + Math.cos(lower) * b];
  stroke(ctx, thick, [x, y], knee);
  stroke(ctx, thin, knee, foot);
  return foot;
}
const bob = phase => Math.abs(Math.cos(phase)) * 1.6;
const canter = phase => Math.sin(phase) * 3;

/** A soldier about 100 tall, facing right, standing on 0. One flat colour, like the figures in the comics. */
function soldier(ctx, phase, torch) {
  const lift = bob(phase);
  for (const way of [-1, 1]) {
    const thigh = Math.sin(phase) * 0.46 * way;
    const bend = 0.1 + Math.max(0, Math.cos(phase) * way) * 0.75;
    const [x, y] = limb(ctx, way * 1.5, -46 - lift, thigh, 23, thigh - bend, 22 + lift * 0.5, 9.5);
    stroke(ctx, 4.6, [x - 2, y], [x + 7, y + (bend > 0.4 ? 3 : 0)]);
  }
  ctx.save();
  ctx.translate(0, -lift);
  const flap = Math.sin(phase * 0.5) * 4;
  ctx.beginPath();
  ctx.moveTo(4, -83);
  ctx.quadraticCurveTo(-14, -80, -17, -58);
  ctx.quadraticCurveTo(-20, -40, -27 - flap, -24);
  ctx.lineTo(-20 - flap, -27);
  ctx.lineTo(-16 - flap * 0.7, -21);
  ctx.lineTo(-10, -27);
  ctx.lineTo(-3, -24);
  ctx.lineTo(5, -60);
  ctx.fill();
  ctx.fill(shape('M-9-81C-4-85 6-85 10-80L11-60 9-54 14-37 10-39 8-35 4-38 1-34-3-38-6-34-8-38-12-36-8-55Z'));
  stroke(ctx, 6, [1, -84], [3, -90]);
  if (torch) {
    // Hooded, and holding the light high.
    ctx.fill(shape('M-9-80C-12-94-6-105 5-105 11-105 14-100 14-96L17-91 14-88 13-84 6-79Z'));
    stroke(ctx, 6, [4, -76], [19, -72], [28, -88]);
    stroke(ctx, 3.4, [26, -78], [33, -108]);
    ctx.fill(shape('M28-107 39-104 38-111 28-113Z'));
  } else {
    ctx.fill(shape('M-6-90C-7-101 0-105 6-104 12-103 14-98 14-95L17-94 15-91 14-91 14-85 9-82 8-88 3-88 1-82-6-84-9-81Z'));
    ctx.fill(shape('M-13-91C-16-106-6-117 8-114 13-113 16-108 16-103 9-109-3-108-5-99-6-94-9-90-13-91Z'));
    stroke(ctx, 2.8, [23, -8], [16, -140]);
    ctx.fill(shape('M15.5-162C21-152 21-146 17.5-138H14C10-146 11-152 15.5-162Z'));
    ctx.fill(shape('M4-75C12-79 24-78 29-73 32-60 32-46 29-33 22-29 11-29 5-33 1-46 1-62 4-75Z'));
  }
  ctx.restore();
}

/** A rider at a canter. No spear and no torch, so nothing here can be mistaken for the men on foot. */
function rider(ctx, phase) {
  ctx.save();
  ctx.translate(0, -canter(phase));
  for (const [x, y, offset] of [[28, -56, 2.6], [34, -58, 1.9], [-30, -58, 0.5], [-24, -56, -0.3]]) {
    const front = x > 0;
    const thigh = Math.sin(phase + offset) * 0.62 + (front ? 0.16 : -0.08);
    const fold = Math.max(0, Math.cos(phase + offset)) * 1.15 + 0.08;
    const [fx, fy] = limb(ctx, x, y, thigh, 28, thigh - fold * (front ? 1 : 0.75), 26, 10.5, 5.2);
    ctx.fill(new Path2D(`M${fx - 3.4} ${fy - 2}l6-1.5 6 5.5-1 1.5h-10Z`));
  }
  const flow = Math.sin(phase + 1) * 6;
  ctx.beginPath();
  ctx.moveTo(-34, -75);
  ctx.bezierCurveTo(-52, -84 + flow, -60, -62, -76, -56 + flow);
  ctx.bezierCurveTo(-66, -48 + flow, -50, -44, -40, -60);
  ctx.fill();
  ctx.fill(shape('M-40-66C-37-78-22-79-8-75 4-73 16-77 25-86 31-94 34-108 46-114L47-122 52-115C61-111 67-101 74-95 75-88 69-85 64-88 58-88 54-86 51-81 50-68 46-56 37-49 24-43-6-47-18-49-32-47-43-54-40-66Z'));
  ctx.fill(shape('M47-118C36-116 28-108 27-98L20-100 23-91 14-91 19-83 10-82 22-76 40-96Z'));
  // The man: cloak flying, crest forward.
  ctx.beginPath();
  ctx.moveTo(3, -113);
  ctx.bezierCurveTo(-18, -114, -28, -96 + flow * 0.4, -52, -100 + flow);
  ctx.lineTo(-43, -91 + flow);
  ctx.lineTo(-49, -84 + flow);
  ctx.bezierCurveTo(-30, -78, -18, -74, -4, -76);
  ctx.fill();
  ctx.fill(shape('M-8-110C-3-115 5-115 9-110L10-86 12-72-11-72-9-88Z'));
  limb(ctx, 1, -76, 0.65, 22, -0.2, 20, 9);
  stroke(ctx, 5.6, [4, -106], [13, -94], [24, -98]);
  ctx.fill(shape('M-6-116C-8-128 0-133 6-132 13-131 15-126 15-122L18-120 15-117 14-111 8-109 3-113Z'));
  ctx.fill(shape('M-13-116C-17-132-6-144 9-141 14-140 17-135 17-130 10-136-3-135-5-126-6-121-9-116-13-116Z'));
  ctx.restore();
}

/** Lines cut into a figure's near side, where the light catches it: spear, torch, horse. */
const CUTS = ['M8-72C15-75 23-74 26-70 28-59 28-47 26-37 20-34 13-34 9-37M17-58l2.5-4 2.5 4-2.5 9ZM17.5-73V-64M17.5-47V-37M10-96H14M4-101Q9-100 11-97', 'M8-101Q13-98 13-94M5-62 11-60M-4-79Q2-74 9-77M-1-50 0-39',
  'M24-98 60-93M54-112Q56-102 51-94M60-107 57-88M-12-72Q0-66 14-70M-14-72-10-58 14-58 16-70M66-98h1M-36-70Q-30-76-16-74M10-124H15'];
/** Flame shapes from the Dossier's watch lamp, standing on 0. */
const FLAME = [['#aa3222', 'M0 2Q-21-2-12-27L-7-17Q-9-37 5-54 1-38 11-24 23-4 0 2Z'], ['#f6a127', 'M-1 0Q-11-6-6-19L-3-13 3-39Q17-5-1 0Z'], ['#fff5b0', 'M0-2Q-7-6 2-24 10-2 0-2Z']];
const flameArt = FLAME.map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('');

/** Draw a figure of a kind with its feet at x, y. `size` is the height of 100 units. */
function figure(ctx, kind, x, y, size, phase, { ink, edge, light, shadow, flicker = 1 }) {
  const body = colour => { ctx.fillStyle = ctx.strokeStyle = colour; if (kind === 2) rider(ctx, phase); else soldier(ctx, phase, kind === 1); };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineCap = ctx.lineJoin = 'round';
  if (shadow) {
    ctx.save();
    ctx.transform(1, 0, 0.75, -0.3, 0, 0);
    body(shadow);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(1.7, -1.1);
  body(edge);
  ctx.restore();
  body(ink);
  ctx.translate(0, -(kind === 2 ? canter(phase) : bob(phase)));
  ctx.strokeStyle = light;
  ctx.lineWidth = 1.5;
  ctx.stroke(shape(CUTS[kind]));
  if (kind === 1) {
    ctx.translate(33, -109);
    ctx.rotate(-0.16);
    ctx.scale(0.62, 0.62 * flicker);
    for (const [fill, d] of FLAME) { ctx.fillStyle = fill; ctx.fill(shape(d)); }
  }
  ctx.restore();
}

/* ---------- The lookout ---------- */

const FEET = 0.835;
/** Herod's gate: torchlit limestone, so that black figures stand out sharply. */
function paintGate(ctx, w, h) {
  const floor = h * 0.74;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.3);
  sky.addColorStop(0, '#050a15');
  sky.addColorStop(1, '#13263f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const random = seeded(9);
  const top = h * 0.17;
  const stone = { tones: ['#d8b06c', '#caa160', '#e3c07e', '#bd9254', '#d3aa68'], seam: '#5d3d20', shine: '#fff0c43c', course: h * 0.083 };
  const tooth = w * 0.045;
  for (let x = -tooth * 0.4, n = 0; x < w; x += tooth * 1.75, n++) masonry(ctx, x, top - h * 0.075, tooth, h * 0.08, { ...stone, seed: 200 + n });
  masonry(ctx, 0, top, w, floor - top, { ...stone, seed: 14 });
  ctx.fillStyle = '#5d3d2070';
  ctx.fillRect(0, top + h * 0.028, w, 3);
  // The gateway, with a cold street beyond it and the teeth of the grate above.
  const [cx, half, spring, border] = [w * 0.5, h * 0.25, h * 0.43, h * 0.055];
  const opening = grow => { ctx.beginPath(); ctx.moveTo(cx - half - grow, floor); ctx.arc(cx, spring, half + grow, Math.PI, 0); ctx.lineTo(cx + half + grow, floor); ctx.closePath(); };
  opening(border);
  ctx.fillStyle = '#e9cb8c';
  ctx.fill();
  ctx.strokeStyle = '#6b4826';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  for (let n = 0; n <= 12; n++) {
    const [x, y] = [Math.cos(Math.PI + n / 12 * Math.PI), Math.sin(Math.PI + n / 12 * Math.PI)];
    ctx.moveTo(cx + x * half, spring + y * half);
    ctx.lineTo(cx + x * (half + border), spring + y * (half + border));
  }
  ctx.stroke();
  ctx.save();
  opening(0);
  ctx.clip();
  const street = ctx.createLinearGradient(0, h * 0.18, 0, floor);
  street.addColorStop(0, '#0a1526');
  street.addColorStop(1, '#6787a3');
  ctx.fillStyle = street;
  ctx.fillRect(cx - half, 0, half * 2, h);
  for (const [x, y, wide] of [[-0.95, 0.44, 0.5], [-0.5, 0.52, 0.42], [0.42, 0.42, 0.6], [0.12, 0.55, 0.4], [-0.16, 0.5, 0.3]]) {
    ctx.fillStyle = '#23405c';
    ctx.fillRect(cx + x * half, h * y, wide * half, h);
    ctx.fillStyle = '#48698a';
    ctx.fillRect(cx + (x + wide * 0.62) * half, h * y, wide * half * 0.38, h);
    ctx.fillStyle = '#f0a43a';
    ctx.fillRect(cx + (x + wide * 0.2) * half, h * (y + 0.06), 3.5, 6);
  }
  ctx.fillStyle = '#8fa9bd';
  ctx.beginPath();
  ctx.moveTo(cx - half, floor);
  ctx.lineTo(cx - half * 0.2, floor - h * 0.09);
  ctx.lineTo(cx + half * 0.2, floor - h * 0.09);
  ctx.lineTo(cx + half, floor);
  ctx.fill();
  ctx.fillStyle = '#070a10';
  for (let x = cx - half * 0.91; x < cx + half; x += half * 0.273) {
    ctx.fillRect(x, 0, half * 0.085, h * 0.31);
    ctx.beginPath();
    ctx.moveTo(x - 2, h * 0.31);
    ctx.lineTo(x + half * 0.085 + 2, h * 0.31);
    ctx.lineTo(x + half * 0.042, h * 0.365);
    ctx.fill();
  }
  ctx.fillRect(cx - half, h * 0.265, half * 2, h * 0.02);
  ctx.restore();
  // Herod's eagles watch from both sides.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * w * 0.225, h * 0.265);
    ctx.scale(h * 0.0018 * side, h * 0.0018);
    ctx.fillStyle = '#6b451f';
    ctx.fill(shape('M-46-12C-30-22-14-14-4-2-6-12-2-22 6-24 14-26 20-20 22-14L12-13C10-6 8-2 8 2 18-12 34-20 48-10 44-4 36 0 30 2 34 6 30 12 22 12 24 18 18 22 12 20L16 40 2 34-10 40-4 20C-12 22-18 18-16 12-26 12-30 6-26 2-36 0-42-4-46-12Z'));
    ctx.restore();
  }
  // Worn paving, widening towards the viewer.
  ctx.fillStyle = '#7d5c34';
  ctx.fillRect(0, floor, w, h - floor);
  for (let row = 0, y = floor; y < h; y += 7 + row * 4.5, row++) {
    const wide = 24 + row * 16;
    for (let x = -random() * wide; x < w;) {
      const long = wide * (0.75 + random() * 0.6);
      ctx.fillStyle = ['#c99b58', '#b98a4b', '#a97a40', '#d3a866'][Math.floor(random() * 4)];
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, long - 2, 5 + row * 4.5, 3);
      ctx.fill();
      x += long;
    }
  }
  grain(ctx, w, h, 0.95);
  const lamps = [[w * 0.17, h * 0.44], [w * 0.83, h * 0.44]];
  gloom(ctx, w, h, '#070911e2', [...lamps.map(([x, y]) => [x, y + h * 0.05, h * 0.86, 1]), [cx, floor, h * 0.62, 0.86]]);
  for (const [x, y] of lamps) {
    glow(ctx, x, y - 6, h * 0.42, '#ffae3f66');
    // Soot above the flame, and the iron that holds it.
    glow(ctx, x, y - h * 0.17, h * 0.1, '#1a0c06aa');
    ctx.fillStyle = '#0a0a0e';
    ctx.fill(new Path2D(`M${x - 9} ${y - 4}h18l-4 14-3 24h-4l-3-24Z`));
  }
}

/** The Bethlehem road under a cold moon. */
function paintRoad(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, '#060c19');
  sky.addColorStop(0.6, '#1a3450');
  sky.addColorStop(1, '#5f819b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const random = seeded(31);
  ctx.fillStyle = '#dfeaf6';
  for (let i = 0; i < 90; i++) { ctx.globalAlpha = 0.15 + random() * 0.6; ctx.fillRect(random() * w, random() ** 1.4 * h * 0.5, 1.4, 1.4); }
  ctx.globalAlpha = 1;
  const [mx, my, mr] = [w * 0.67, h * 0.22, h * 0.115];
  const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  glow(ctx, mx, my, h * 0.5, '#bcd4e655');
  ctx.fillStyle = '#f2e3bd';
  disc(mx, my, mr);
  ctx.fillStyle = '#c9b48a70';
  for (const [x, y, r] of [[-0.3, -0.25, 0.22], [0.25, 0.1, 0.3], [-0.2, 0.42, 0.17], [0.42, -0.4, 0.12]]) disc(mx + x * mr, my + y * mr, r * mr);
  const hill = (points, fill, line) => {
    ctx.beginPath();
    ctx.moveTo(-5, h);
    ctx.lineTo(-5, points[0][1] * h);
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
      const middle = (ax + bx) / 2 * w;
      ctx.bezierCurveTo(middle, ay * h, middle, by * h, bx * w, by * h);
    }
    ctx.lineTo(w + 5, h);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };
  hill([[0, 0.44], [0.2, 0.36], [0.42, 0.5], [0.7, 0.42], [1, 0.48]], '#1d3853', '#7f9fb866');
  for (const [x, y] of [[0.12, 0.4], [0.145, 0.375], [0.175, 0.36], [0.205, 0.355], [0.235, 0.375], [0.26, 0.4]]) {
    const [wide, tall] = [w * 0.034, h * 0.2];
    const top = h * (y - 0.03 - random() * 0.03);
    ctx.fillStyle = '#7690a5';
    ctx.fillRect(x * w, top, wide, tall);
    ctx.fillStyle = '#152a41';
    ctx.fillRect(x * w, top, wide * 0.55, tall);
    ctx.fillStyle = '#ffb545';
    if (random() < 0.7) ctx.fillRect(x * w + wide * 0.2, top + 9, 3, 5);
  }
  for (let k = 0; k < 6; k++) hill([[0, 0.56 + k * 0.026], [0.25, 0.47 + k * 0.034], [0.5, 0.6 + k * 0.014], [0.75, 0.5 + k * 0.032], [1, 0.58 + k * 0.02]], k % 2 ? '#4f738c' : k ? '#5f849b' : '#40627c', '#b7cddd66');
  for (const [x, y, tall] of [[0.335, 0.57, 0.2], [0.36, 0.585, 0.26], [0.39, 0.6, 0.17], [0.865, 0.56, 0.22], [0.895, 0.57, 0.3], [0.925, 0.58, 0.19]]) {
    ctx.save();
    ctx.translate(x * w, y * h);
    ctx.scale(tall * h, tall * h);
    ctx.fillStyle = '#0a1626';
    ctx.fill(shape('M0-1C.17-.5 .13 0 0 0-.13 0-.17-.5 0-1Z'));
    ctx.fillStyle = '#2c4a63';
    ctx.fill(shape('M0-1C.17-.5 .13 0 0 0Q.05-.5 0-1Z'));
    ctx.restore();
  }
  // A pale road, so that every leg shows against it.
  const road = ctx.createLinearGradient(0, h * 0.7, 0, h);
  road.addColorStop(0, '#b3bfc4');
  road.addColorStop(0.4, '#8298a6');
  road.addColorStop(1, '#22364a');
  hill([[0, 0.72], [0.3, 0.7], [0.6, 0.725], [1, 0.705]], road, '#e6eef3aa');
  ctx.strokeStyle = '#5b748640';
  for (let i = 0; i < 46; i++) {
    const [x, y] = [random() * w, h * (0.75 + random() ** 1.5 * 0.24)];
    ctx.lineWidth = 1 + random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 30, y - 3, x + 40 + random() * 70, y + 1);
    ctx.stroke();
  }
  grain(ctx, w, h, 0.7);
}

/** The slit you're peering through. It stands in front of the soldiers. */
function paintSlit(ctx, w, h, warm) {
  const random = seeded(warm ? 50 : 60);
  const deep = clamp(w * 0.05, 30, 46);
  for (const side of [0, 1]) {
    ctx.save();
    if (side) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.beginPath();
    for (let y = -4; y <= h + 24; y += 23) ctx.lineTo(deep + (random() - 0.5) * 9 + (y / h - 0.5) ** 2 * w * 0.06, y);
    ctx.lineTo(-20, h + 24);
    ctx.lineTo(-20, -4);
    ctx.closePath();
    ctx.fillStyle = '#07090f';
    ctx.fill();
    ctx.strokeStyle = warm ? '#a0683080' : '#7d9bb270';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  for (const [from, to, dark] of [[h * 0.14, 0, '#04060be0'], [h * 0.88, h, '#04060bf0']]) {
    const fade = ctx.createLinearGradient(0, from, 0, to);
    fade.addColorStop(0, '#04060b00');
    fade.addColorStop(1, dark);
    ctx.fillStyle = fade;
    ctx.fillRect(0, Math.min(from, to), w, Math.abs(to - from));
  }
  cobweb(ctx, deep, 0, h * 0.2);
}

function lookout(body) {
  const root = document.createElement('div');
  root.className = 'nc-i nc-i-lookout';
  root.innerHTML = html`<canvas class="nc-scene" role="img"></canvas><div class="nc-sconces" aria-hidden="true">${`<svg viewBox="-20 -58 40 64">${flameArt}</svg>`.repeat(2)}</div><canvas class="nc-march"></canvas><canvas class="nc-slit"></canvas>`;
  body.append(root);
  const [scene, field, slit] = root.querySelectorAll('canvas');
  const wash = document.createElement('canvas');
  wash.width = wash.height = 128;
  glow(wash.getContext('2d'), 64, 64, 64, '#ffb03e88');
  let act;
  let zero = null;
  let undraw = [];
  let place = '';
  let wake;
  let pen;
  const quiet = calm();
  const motion = animator(() => {
    if (!act || !pen) return false;
    const [w, h, now] = [field.clientWidth, field.clientHeight, performance.now()];
    const road = place === 'road';
    const tall = h * (road ? 0.4 : 0.46);
    let next = act.loop;
    let walking = false;
    pen.clearRect(0, 0, w, h);
    act.march.forEach(([k, start], n) => {
      // Those who set off just before the loop ends are still walking after it.
      const since = mod(now - zero - start, act.loop);
      if (since >= CROSS_MS) { next = Math.min(next, act.loop - since); return; }
      walking = true;
      const kind = MARKS.indexOf(act.kinds[k]);
      const reach = tall * (kind === 2 ? 0.95 : 0.5);
      const x = -reach + since / CROSS_MS * (w + reach * 2);
      const y = h * (FEET + (n % 3) * 0.014);
      if (kind === 1) { const r = tall * 0.85; pen.drawImage(wash, x + tall * 0.33 - r, y - tall * 1.2 - r, r * 2, r * 2); }
      figure(pen, kind, x, y, tall, quiet ? 0.8 : since / 1000 * (kind === 2 ? 11 : 7.4) + n, {
        ink: '#07080d', edge: road ? '#cfe3f0' : '#ffbe5c', light: road ? '#6f90a8' : '#9c6a30', shadow: road ? '#14263899' : '#1a0d0799',
        flicker: quiet ? 1 : 1 + Math.sin(now / 70 + n * 2) * 0.12,
      });
    });
    if (!walking) wake = setTimeout(motion.run, Math.max(16, next));
    return walking;
  });
  const sized = new ResizeObserver(() => {
    if (!field.clientWidth) return;
    // The only canvas drawn on every frame, so it gives up a little sharpness.
    pen = sharpen(field, field.clientWidth, field.clientHeight, 1.5);
    motion.run();
  });
  sized.observe(field);
  return {
    update(next) {
      act = next;
      // Follow the host's clock, and take up small differences gently so that nobody jumps.
      const told = performance.now() - act.t;
      const off = zero === null ? Infinity : mod(told - zero + act.loop / 2, act.loop) - act.loop / 2;
      zero = Math.abs(off) > 250 ? told : zero + off * 0.15;
      if (place !== act.place) {
        place = act.place;
        root.dataset.place = place;
        const road = place === 'road';
        scene.setAttribute('aria-label', road ? 'The road below. Riders pass in the moonlight.' : 'Herod’s gate. Soldiers march past, some with spears and some with torches.');
        undraw.forEach(stop => stop());
        undraw = [still(scene, road ? paintRoad : paintGate), still(slit, (ctx, w, h) => paintSlit(ctx, w, h, !road))];
      }
      clearTimeout(wake);
      motion.run();
    },
    dispose() {
      clearTimeout(wake);
      motion.stop();
      sized.disconnect();
      undraw.forEach(stop => stop());
      root.remove();
    },
  };
}

/* ---------- The abacus ---------- */

const PIECES = 9;
/** The Census bead: a lozenge with its light on the upper left. The last four of nine are red and ringed, so fives are easy to see. */
const beadArt = (id, red) => html`<svg viewBox="-21 -34 42 68" aria-hidden="true"><defs><linearGradient id="${id}" x2=".35" y2="1"><stop stop-color="${red ? '#ffb489' : '#f7dc92'}"/><stop offset=".42" stop-color="${red ? '#b33c2c' : '#cf9238'}"/><stop offset="1" stop-color="${red ? '#4a110e' : '#673512'}"/></linearGradient></defs>
  <path d="M-20-9C-20-16-13-28-8-32Q-6-33.5 0-33.5T8-32C13-28 20-16 20-9V9C20 16 13 28 8 32Q6 33.5 0 33.5T-8 32C-13 28-20 16-20 9Z" fill="url(#${id})" stroke="#1d0e06" stroke-width="1.8"/>
  <path d="M-17-14Q-10-29-4-31H3Q-5-22-6-8V9Q-12 14-17 12-19 0-17-14Z" fill="${red ? '#ffc2a0' : '#fff3c4'}" opacity=".3"/><path d="M-15-15Q-9-27-5-28.5" fill="none" stroke="#fffbe6" stroke-opacity=".8" stroke-width="2.4" stroke-linecap="round"/><path d="M17 14Q12 26 6 30" fill="none" stroke="${red ? '#ff8a60' : '#ffcf7c'}" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/>
  ${red ? '<path d="M-19-4H19M-19 4H19" fill="none" stroke="#3d0d0a" stroke-width="2.4"/>' : ''}</svg>`;

/** A beam of old wood, with its grain along the longer side. */
function beam(ctx, x, y, w, h, seed) {
  const random = seeded(seed);
  const upright = h > w;
  const [long, across] = upright ? [h, w] : [w, h];
  ctx.save();
  // Draw every beam lying down, and stand the posts up.
  ctx.translate(x, y);
  if (upright) ctx.transform(0, 1, 1, 0, 0, 0);
  ctx.beginPath();
  ctx.rect(0, 0, long, across);
  ctx.clip();
  const wood = ctx.createLinearGradient(0, 0, 0, across);
  wood.addColorStop(0, '#8a5630');
  wood.addColorStop(0.35, '#653b20');
  wood.addColorStop(1, '#371d10');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, long, across);
  for (let i = 0; i < across / 2.6; i++) {
    const at = random() * across;
    ctx.strokeStyle = random() > 0.35 ? '#24110790' : '#c98d5230';
    ctx.lineWidth = 0.5 + random() * 1.1;
    ctx.beginPath();
    for (let s = 0; s <= long + 24; s += 24) ctx.lineTo(s, at + Math.sin(s / 90 + at) * 2.2 + Math.sin(s / 37 + i) * 0.7);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b06a50';
  ctx.fillRect(0, 0, long, 1.6);
  ctx.fillStyle = '#00000070';
  ctx.fillRect(0, across - 2, long, 2);
  ctx.restore();
}

/** The frame, from the Dossier's Census. */
function paintFrame(ctx, w, h, { stile, head, foot, coin, rows, row }) {
  const [left, right, bottom] = [stile + coin, w - stile, h - foot];
  const back = ctx.createLinearGradient(0, head, 0, bottom);
  back.addColorStop(0, '#04070d');
  back.addColorStop(0.25, '#152238');
  back.addColorStop(1, '#1b2a40');
  ctx.fillStyle = back;
  ctx.fillRect(4, 4, w - 8, h - 8);
  glow(ctx, w * 0.6, h * 0.45, w * 0.4, '#c8702418');
  grain(ctx, w, h, 0.5);
  ctx.fillStyle = '#00000066';
  ctx.fillRect(left, head, 9, bottom - head);
  ctx.fillRect(left, head, right - left, 8);
  for (const y of rows) {
    ctx.fillStyle = '#000000a0';
    ctx.fillRect(left, y + 3, right - left, 6);
    const rod = ctx.createLinearGradient(0, y - 4, 0, y + 4);
    rod.addColorStop(0, '#f5d698');
    rod.addColorStop(0.4, '#b98d53');
    rod.addColorStop(1, '#4d3116');
    ctx.fillStyle = rod;
    ctx.fillRect(left, y - 3.5, right - left, 7);
  }
  rows.forEach((y, n) => beam(ctx, stile, y - row / 2, coin, row, 20 + n));
  beam(ctx, 0, 0, stile, h, 5);
  beam(ctx, right, 0, stile, h, 6);
  beam(ctx, 0, 0, w, head, 7);
  beam(ctx, 0, bottom, w, foot, 8);
  // Bronze straps and nails hold the corners.
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [w, h, -1, -1]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.fillStyle = '#1b0e07';
    ctx.fill(shape('M0 0H46L40 9 46 17H17V46L9 40 0 46Z'));
    ctx.fillStyle = '#a87436';
    ctx.fill(shape('M1 1H42L36 8 41 15H15V41L8 35 1 41Z'));
    ctx.fillStyle = '#ffe0a0';
    for (const [nx, ny] of [[8, 8], [28, 8], [8, 28]]) { ctx.beginPath(); ctx.arc(nx, ny, 2.4, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  grain(ctx, w, h, 0.35);
}

/** A coin struck with the very figure that marches past the lookouts. */
function strikeCoin(ctx, kind) {
  const disc = (r, y = 75) => { ctx.beginPath(); ctx.arc(75, y, r, 0, TAU); };
  ctx.clearRect(0, 0, 150, 150);
  ctx.fillStyle = '#1a0d07';
  disc(71, 78);
  ctx.fill();
  const metal = ctx.createLinearGradient(20, 5, 110, 145);
  metal.addColorStop(0, '#fff0b8');
  metal.addColorStop(0.42, '#d9a24a');
  metal.addColorStop(1, '#8a5220');
  ctx.fillStyle = metal;
  disc(70);
  ctx.fill();
  ctx.strokeStyle = '#5b3414';
  ctx.lineWidth = 2;
  disc(61);
  ctx.stroke();
  for (let n = 0; n < 44; n++) { ctx.fillStyle = '#5b3414'; ctx.beginPath(); ctx.arc(75 + Math.cos(n / 44 * TAU) * 65.5, 75 + Math.sin(n / 44 * TAU) * 65.5, 1.7, 0, TAU); ctx.fill(); }
  ctx.save();
  disc(60);
  ctx.clip();
  figure(ctx, kind, ...[[70, 128, 68, 0.9], [64, 126, 72, 0.9], [72, 122, 68, 5.7]][kind], { ink: '#2c1408', edge: '#ffeeb4', light: '#c48a3c' });
  ctx.restore();
}

const LAMP = html`<svg viewBox="-34 -52 70 76" aria-hidden="true"><path class="nc-smoke" d="M19-12C10-22 28-28 18-40 14-46 20-50 19-52"/><circle class="nc-halo" cx="19" cy="-24" r="28"/><g class="nc-flame"><g transform="translate(19 -7) scale(.68)">${flameArt}</g></g>
  <path d="M-22 2C-34-2-30-18-20-14L-18-8C-24-10-26-4-18-2Z" fill="#6d3f20" stroke="#1b0d07"/><path d="M-20-6C-10-12 6-12 13-8L25-9C28-7 27-3 22 0 14 14 6 18-4 18-14 18-20 8-20-6Z" fill="#a5642f" stroke="#1b0d07" stroke-width="1.6"/><path d="M-17-5C-8-9 6-9 12-5 4-2-10-1-17-5Z" fill="#3b1d10"/><path d="M-16 0C-12 10-4 14 4 14" stroke="#e9ad62" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M-10 18H6L10 22H-14Z" fill="#6d3f20" stroke="#1b0d07"/></svg>`;
const LOCKS_OF_MANE = Array.from({ length: 17 }, (_, n) => `<path transform="rotate(${n * 360 / 17})" d="M-9-24C-14-38-4-47 6-46-1-41 8-34 9-24Z"/>`).join('');
const MASK = html`<svg class="nc-mask" viewBox="-50 -48 100 96" aria-hidden="true"><defs><radialGradient id="nc-lion" cx="38%" cy="26%" r="80%"><stop stop-color="#f3cd86"/><stop offset=".45" stop-color="#b17c3c"/><stop offset="1" stop-color="#4f2d15"/></radialGradient></defs>
  <circle r="30" fill="#2a150a"/><g fill="#5d3718" stroke="#1a0d07" stroke-width="1.6">${LOCKS_OF_MANE}</g><g transform="scale(.8) rotate(10)" fill="#94632e" stroke="#2a150a" stroke-width="1.6">${LOCKS_OF_MANE}</g>
  <path d="M0-29C12-30 24-24 25-10 26 2 22 10 17 18 12 27 6 30 0 30-6 30-12 27-17 18-22 10-26 2-25-10-24-24-12-30 0-29Z" fill="url(#nc-lion)" stroke="#1a0d07" stroke-width="1.6"/>
  <path d="M-23-13C-16-20-8-17-4-10L-5 4M23-13C16-20 8-17 4-10L5 4M-3-24-2-15M3-24 2-15" fill="none" stroke="#4a2810" stroke-width="2.6" stroke-linecap="round"/><path d="M-20-7Q-13-14-6-5-13-1-20-7ZM20-7Q13-14 6-5 13-1 20-7Z" fill="#120806"/><circle cx="-12.5" cy="-6.5" r="2.3" fill="#ffd36e"/><circle cx="12.5" cy="-6.5" r="2.3" fill="#ffd36e"/>
  <path d="M-7 3Q0 0 7 3 6 9 0 11-6 9-7 3Z" fill="#3a1c0c"/><path d="M-16 13C-12 7-4 9 0 12 4 9 12 7 16 13 15 24 8 29 0 29-8 29-15 24-16 13Z" fill="#0d0604" stroke="#4a2810" stroke-width="1.6"/><path d="M-12 12-9 20-6 11.5ZM12 12 9 20 6 11.5ZM-8 28-6 22-4 28.5ZM8 28 6 22 4 28.5Z" fill="#f1dcae"/>
  <path d="M-21 8-14 6M-20 13-14 10M21 8 14 6M20 13 14 10" stroke="#5a3415" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const LINKS = Array.from({ length: 15 }, (_, n) => n * 14).map((y, n) => (n % 2 ? `<path d="M45 ${y - 5}V${y + 15}" stroke="#1a0d07" stroke-width="8"/><path d="M45 ${y - 4}V${y + 14}" stroke="#c89148" stroke-width="4.5"/>`
  : `<g fill="none"><ellipse cx="45" cy="${y + 5}" rx="7.5" ry="10.5" stroke="#1a0d07" stroke-width="7"/><ellipse cx="45" cy="${y + 5}" rx="7.5" ry="10.5" stroke="#a5722f" stroke-width="4"/></g>`)).join('');
const CHAIN = html`<svg viewBox="0 0 90 270" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${LINKS}<g transform="translate(45 226)" fill="none" stroke-linecap="round"><circle r="33" stroke="#1a0d07" stroke-width="15"/><circle r="33" stroke="#a87233" stroke-width="11"/><path d="M-31-10A33 33 0 0 1 20-26" stroke="#ffe19a" stroke-width="4"/><path d="M30 13A33 33 0 0 1-22 25" stroke="#5a3215" stroke-width="4"/></g></svg>`;
const EYE = '<svg class="nc-eye" viewBox="-20 -13 40 26" aria-hidden="true"><path class="nc-socket" d="M-19 0Q0-17 19 0 0 17-19 0Z"/><g class="nc-iris"><circle r="6.4"/><ellipse rx="1.9" ry="5.4"/></g><path class="nc-lid" d="M-19 0Q0-17 19 0 0 17-19 0Z"/><path class="nc-lash" d="M-19 0Q0 13 19 0M-10 5-12 10M0 7V12M10 5 12 10"/></svg>';

function abacus(body, send) {
  const id = `nc-a${++uses}`;
  const root = document.createElement('div');
  root.className = 'nc-i nc-i-abacus';
  root.innerHTML = html`<canvas class="nc-stone"></canvas><div class="nc-rods"><canvas></canvas>
      ${[0, 1, 2].map(rod => html`<div class="nc-coin" role="img"><canvas width="150" height="150"></canvas>${EYE}</div>
        <div class="nc-rod" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="${PIECES}">${Array.from({ length: PIECES }, (_, n) => `<i>${beadArt(`${id}${rod}${n}`, n > 4)}</i>`).join('')}</div>`).join('')}
      <p class="nc-riddle">Number them as they pass.</p></div>
    <div class="nc-lamps" role="img">${LAMP.repeat(3)}</div>
    <button type="button" class="nc-chain" aria-label="Pull the chain">${MASK}<span>${CHAIN}</span></button>`;
  body.append(root);
  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const opened = performance.now();
  let act;
  let plan;
  let struck = '';
  const unstone = still(find('.nc-stone'), (ctx, w, h) => {
    masonry(ctx, 0, 0, w, h, { ...DARK_STONE, seed: 17 });
    grain(ctx, w, h, 0.8);
    gloom(ctx, w, h, '#04060cd8', [[w * 0.42, h * 0.5, w * 0.5, 0.5], [w * 0.92, h * 0.45, h * 0.7, 0.85]]);
    glow(ctx, w * 0.92, h * 0.4, h * 0.6, '#d0701c40');
  });
  const unframe = still(find('.nc-rods > canvas'), (ctx, w, h) => {
    const [stile, head, foot] = [clamp(w * 0.028, 14, 20), 18, 56];
    const row = (h - head - foot) / 3;
    const coin = Math.min(row + 4, 104);
    const run = w - stile * 2 - coin;
    plan = { stile, head, foot, row, coin, run, pitch: run / (PIECES + 2.1), rows: [0, 1, 2].map(n => head + row * (n + 0.5)) };
    paintFrame(ctx, w, h, plan);
    const lay = (node, n, left, width) => Object.assign(node.style, { left: `${left}px`, top: `${plan.rows[n] - row / 2}px`, width: `${width}px`, height: `${row}px` });
    all('.nc-coin').forEach((node, n) => lay(node, n, stile, coin));
    all('.nc-rod').forEach((node, n) => { lay(node, n, stile + coin, run); node.style.setProperty('--bead', `${plan.pitch}px`); });
    find('.nc-riddle').style.height = `${foot}px`;
    rods.forEach(rod => rod.settle());
  });

  /** Beads by the picture are counted. The rest wait at the far end. */
  function mountRod(node, rod) {
    const beads = [...node.querySelectorAll('i')];
    const hope = trust(() => settle());
    const moves = paced(n => send({ kind: 'bead', rod, n }), () => { hope.clear(); settle(); });
    let grip = null;
    let shown;
    const count = () => hope.over(act.rods[rod]);
    const home = (bead, n) => (bead < n ? (bead + 0.5) * plan.pitch + 3 : plan.run - (PIECES - bead - 0.5) * plan.pitch - 3);
    const put = places => places.forEach((x, n) => { beads[n].style.transform = `translate3d(${fixed(x)}px, 0, 0) translateX(-50%)`; });
    function settle() {
      if (!plan || !act) return;
      const n = count();
      const name = act.marks[rod];
      setAttr(node, 'aria-label', `Beads for the ${name}`);
      setAttr(node, 'aria-valuenow', n);
      setAttr(node, 'aria-valuetext', `${n} ${name}${n === 1 ? '' : name === 'torch' ? 'es' : 's'}`);
      if (grip) return;
      put(beads.map((_, bead) => home(bead, n)));
      // The bead that clicks home catches the light.
      if (shown !== undefined && shown !== n && !calm()) beads[clamp(n > shown ? n - 1 : n, 0, PIECES - 1)].firstElementChild.animate([{ filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }], 280);
      shown = n;
    }
    function choose(value) {
      const n = clamp(value, 0, PIECES);
      if (n === count()) return;
      hope.set(n);
      navigator.vibrate?.(7);
      moves.push(n);
      settle();
    }
    oneFinger(node, {
      start(event) {
        if (!act || !plan) return false;
        const { x } = localPoint(event, node);
        const homes = beads.map((_, bead) => home(bead, count()));
        const bead = homes.reduce((best, at, i) => (Math.abs(at - x) < Math.abs(homes[best] - x) ? i : best), 0);
        grip = { bead, from: x, start: count(), moved: false, homes };
        beads[bead].toggleAttribute('data-held', true);
        return true;
      },
      move(event) {
        const { bead, homes, from, start } = grip;
        const { x } = localPoint(event, node);
        grip.moved ||= Math.abs(x - from) > 7;
        if (!grip.moved) return;
        node.toggleAttribute('data-held', true);
        const [near, far] = [home(bead, PIECES), home(bead, 0)];
        const at = clamp(homes[bead] + x - from, near, far);
        // A moving bead pushes whatever is in its way.
        put(homes.map((rest, i) => (i < bead ? Math.min(rest, at - (bead - i) * plan.pitch) : i > bead ? Math.max(rest, at + (i - bead) * plan.pitch) : at)));
        choose(at < (near + far) / 2 ? Math.max(start, bead + 1) : Math.min(start, bead));
      },
      end(lifted) {
        const { bead, start, moved } = grip;
        grip = null;
        node.removeAttribute('data-held');
        beads[bead].removeAttribute('data-held');
        if (!moved && lifted) choose(bead < start ? bead : bead + 1);
        moves.flush();
        settle();
      },
    });
    node.addEventListener('keydown', event => {
      if (!act || event.ctrlKey || event.metaKey || event.altKey) return;
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      const next = step ? count() + step : { Home: 0, End: PIECES }[event.key] ?? (/^\d$/.test(event.key) ? Number(event.key) : null);
      if (next === null) return;
      event.preventDefault();
      event.stopPropagation();
      choose(next);
    });
    return { settle, flush: moves.flush, dispose() { moves.flush(); hope.clear(); } };
  }
  const rods = all('.nc-rod').map(mountRod);

  const chain = find('.nc-chain');
  let tug = null;
  let resting;
  const hang = share => { chain.lastElementChild.style.transform = share ? `translate3d(0, ${fixed(share * 46)}px, 0)` : ''; };
  function pull() {
    if (resting || performance.now() - opened < ARRIVE_MS) return;
    rods.forEach(rod => rod.flush());
    if (send({ kind: 'pull' }) === false) return;
    navigator.vibrate?.([12, 40, 24]);
    // The lamps gutter first, so a second pull that gets the same answer still visibly does something.
    light(null);
    root.toggleAttribute('data-pulled', true);
    resting = setTimeout(() => { resting = undefined; root.removeAttribute('data-pulled'); light(act.said); }, 700);
  }
  oneFinger(chain, {
    start(event) {
      tug = { from: localPoint(event, chain).y, share: 0 };
      chain.toggleAttribute('data-held', true);
      hang(0.16);
    },
    move(event) {
      tug.moved ||= Math.abs(localPoint(event, chain).y - tug.from) > 7;
      tug.share = clamp((localPoint(event, chain).y - tug.from) / 56, 0, 1);
      hang(Math.max(0.16, tug.share));
    },
    end(lifted) {
      const { share, moved } = tug;
      tug = null;
      chain.removeAttribute('data-held');
      hang(0);
      if (lifted && (share > 0.7 || !moved)) pull();
    },
  });
  // A drag or a tap pulls it. Keys and screen readers do too.
  chain.addEventListener('click', event => { if (event.detail === 0) pull(); });

  function light(said) {
    all('.nc-lamps svg').forEach((node, n) => { node.toggleAttribute('data-lit', said !== null && n < said); node.toggleAttribute('data-out', said !== null && n >= said); });
    setAttr(find('.nc-lamps'), 'aria-label', said === null ? 'Three small lamps, unlit' : `${said} of 3 lamps lit`);
  }
  return {
    update(next) {
      const first = !act;
      act = next;
      if (struck !== act.marks.join()) {
        struck = act.marks.join();
        all('.nc-coin canvas').forEach((node, n) => strikeCoin(node.getContext('2d'), MARKS.indexOf(act.marks[n])));
      }
      all('.nc-coin').forEach((node, n) => {
        node.toggleAttribute('data-seen', Boolean(act.seen[n]));
        setAttr(node, 'aria-label', `${act.marks[n]}. ${act.seen[n] ? 'Someone is watching for these' : 'Nobody is watching for these'}.`);
      });
      if (!resting) light(act.said);
      rods.forEach(rod => rod.settle());
      if (first) find('.nc-rod').focus({ preventScroll: true });
    },
    dispose() {
      rods.forEach(rod => rod.dispose());
      clearTimeout(resting);
      unstone();
      unframe();
      root.remove();
    },
  };
}

/* ---------- The dial on the TV ---------- */

/** The same dial hung from its ring, as the Dossier's BrassAstrolabe was. */
export function mountTvDial(root) {
  const hung = document.createElement('div');
  hung.className = 'nc-tv-dial';
  hung.hidden = true;
  hung.setAttribute('aria-hidden', 'true');
  hung.innerHTML = '<svg class="nc-bail" viewBox="-40 -40 80 80"><circle r="24" fill="none" stroke="#2b180c" stroke-width="15"/><circle r="24" fill="none" stroke="#d38a36" stroke-width="10"/><path d="M-22-9A24 24 0 0 1 14-20" fill="none" stroke="#ffe69d" stroke-width="4" stroke-linecap="round"/><path d="M-18 40-12 18H12L18 40Z" fill="#c08b46" stroke="#56331f" stroke-width="2.5"/></svg><div class="nc-dial"></div>';
  root.append(hung);
  const face = dialFace(hung.lastElementChild);
  const ring = weight();
  let goal = null;
  return {
    update(dial, seconds) {
      if (hung.hidden === Boolean(dial)) hung.hidden = !dial;
      if (!dial) { goal = null; return; }
      face.fill(dial.ring, dial.rim);
      face.light(dial.done, dial.need, dial.hold);
      if (goal === null) { goal = dial.n * NOTCH; ring.jump(goal); }
      goal += Math.round(shortest(goal, dial.n * NOTCH));
      if (calm()) ring.jump(goal); else ring.step(goal, clamp(seconds || 0, 0, 0.1));
      face.turn(ring.at);
      hung.toggleAttribute('data-joined', dial.hold > 0);
    },
    dispose() { hung.remove(); },
  };
}

export const INSTRUMENTS = { dial, window: windowPanel, abacus, lookout };

/** The other panels are painted with the same brushes. */
export {
  DARK_STONE, animator, calm, clamp, cobweb, figure, flameArt, gloom, glow, grain, masonry, mod, oneFinger, seeded, setAttr, sharpen, shortest, still, strikeCoin, trust, weight,
};

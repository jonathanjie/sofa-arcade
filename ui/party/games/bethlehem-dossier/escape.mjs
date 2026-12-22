/**
 * Three ways to an iron key: the well seen from its rim, the cranks that lower a hook into it, and the broken mould in the kiln.
 * As with the old instruments, the objects explain themselves and at most a riddle is carved nearby.
 */
import {
  DARK_STONE, animator, calm, clamp, cobweb, gloom, glow, grain, masonry, mod, oneFinger, seeded, setAttr, sharpen, shortest, still, trust, weight,
} from './instruments.mjs';
import { PLATE, ramp, rope, screw, stud, timber } from './together.mjs';
import { localPoint } from './turn.mjs';

const html = String.raw;
const TAU = Math.PI * 2;
const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
const buzz = pattern => { navigator.vibrate?.(pattern); };
let uses = 0;

/** Mount a panel's picture in the body and hand back the usual finders. */
function panel(body, name, inside) {
  const root = document.createElement('div');
  root.className = `nc-i ne-${name}`;
  root.innerHTML = inside;
  body.append(root);
  return { root, find: selector => root.querySelector(selector), all: selector => [...root.querySelectorAll(selector)] };
}
/** Shake a node once. Calling it again starts over. */
function shake(node, strength = 7) {
  if (calm()) return;
  const throws = [0, -1, 0.9, -0.7, 0.5, -0.3, 0].map((x, n) => ({ transform: `translate(${x * strength}px, ${(n % 2 ? 0.5 : -0.4) * x * strength}px)` }));
  node.animate(throws, 380);
}

/* ---------- The shaft ---------- */

const WIDE = 7;
const TOP = 3;
/** Open sides, as the host writes them: 1 up, 2 right, 4 down, 8 left. */
const SIDES = [[1, -WIDE, 'up'], [2, 1, 'right'], [4, WIDE, 'down'], [8, -1, 'left']];

/** Read a shaft: which sides are open, and the only way from the top to each cell. */
function survey(cells) {
  const open = [...cells].map(digit => parseInt(digit, 16));
  const from = Array(open.length).fill(null);
  const order = [TOP];
  for (const cell of order) for (const [bit, step] of SIDES) {
    if (!(open[cell] & bit) || cell + step === from[cell] || cell + step === TOP) continue;
    from[cell + step] = cell;
    order.push(cell + step);
  }
  const trail = cell => { const way = [cell]; while (from[way[0]] !== null) way.unshift(from[way[0]]); return way; };
  return { open, trail };
}
const middle = (cell, size) => [(cell % WIDE + 0.5) * size, (Math.floor(cell / WIDE) + 0.5) * size];

/** Every passage as one path. */
function tunnels(open, size) {
  const path = new Path2D();
  open.forEach((sides, cell) => {
    const [x, y] = middle(cell, size);
    path.moveTo(x, y);
    path.lineTo(x, y + 0.01);
    if (sides & 2) { path.moveTo(x, y); path.lineTo(x + size, y); }
    if (sides & 4) { path.moveTo(x, y); path.lineTo(x, y + size); }
  });
  const [x, y] = middle(TOP, size);
  path.moveTo(x, y);
  path.lineTo(x, -size);
  return path;
}

/** What waits in the dead ends. */
const DEAD_ENDS = [
  // Something is looking back.
  ctx => { ctx.fillStyle = '#e8c33a'; for (const x of [-4.6, 4.6]) { ctx.beginPath(); ctx.ellipse(x, -1, 2.9, 2, x * 0.05, 0, TAU); ctx.fill(); } ctx.fillStyle = '#090403'; for (const x of [-4.2, 4.2]) ctx.fillRect(x - 0.6, -3, 1.2, 4); },
  ctx => {
    ctx.fillStyle = '#b9ad8c';
    ctx.fill(new Path2D('M-8 1C-9-9 9-9 8 1 8 4 5 4 5 7H-5C-5 4-8 4-8 1Z'));
    ctx.fillStyle = '#0c0a0c';
    ctx.fill(new Path2D('M-5.500-1a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0M1-1a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0M0 2l1.500 2.500h-3ZM-2.500 5h1v3h-1ZM1.500 5h1v3h-1Z'));
  },
  ctx => cobweb(ctx, -11, -11, 21),
  ctx => {
    ctx.strokeStyle = '#8a6a46';
    ctx.lineWidth = 1.5;
    ctx.stroke(new Path2D('M-9-12C-8-4-12 0-7 8M-3-12C-1-6-5-2-2 3M4-12C3-3 9-2 5 9M9-12C8-7 12-5 9 0M-7 0l4 4M5-2l-4 5'));
  },
];

const KEY = new Path2D('M-1.600-3H1.600V11H8V15H5.500V18H1.600V20H-1.600ZM-8-10a8 8 0 1 1 16 0a8 8 0 1 1-16 0M-4-10a4 4 0 1 0 8 0a4 4 0 1 0-8 0');
function paintKey(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(0.5);
  ctx.translate(0, -3);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1c0e05';
  ctx.stroke(KEY);
  ctx.fillStyle = ramp(ctx, -8, -18, 6, 20, [[0, '#fff3c0'], [0.4, '#f0b344'], [1, '#8a4d14']]);
  ctx.fill(KEY, 'evenodd');
  ctx.restore();
}
/** A stone lip with a small lamp on it. If the hook slips, it lands here. */
function paintLedge(ctx, x, y, size) {
  const s = size / 34;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  glow(ctx, 0, 3, 26, '#ff9a2ecc');
  ctx.fillStyle = '#1a100b';
  ctx.fillRect(-12, 8.5, 24, 5);
  ctx.fillStyle = '#c9985c';
  ctx.fillRect(-12, 8, 24, 2.6);
  ctx.fillStyle = '#7b4522';
  ctx.fill(new Path2D('M-10 3C-8 2-6 4-4 4H8C8 7 5 8.500 1 8.500-4 8.500-7 7-10 3Z'));
  ctx.fillStyle = '#ffb23e';
  ctx.fill(new Path2D('M7 4C2 0 6-3 7-8 10-4 12 0 7 4Z'));
  ctx.fillStyle = '#fff5c0';
  ctx.fill(new Path2D('M7 3C5 1 7-1 7.400-3 9 0 9 1 7 3Z'));
  ctx.restore();
}

/** The earth cut open from top to bottom. */
function paintShaft(ctx, side, { cells, key, ledges }) {
  const size = side / WIDE;
  const { open } = survey(cells);
  const path = tunnels(open, size);
  const random = seeded([...cells].reduce((sum, digit) => sum * 3 + parseInt(digit, 16), 1) % 9973);
  masonry(ctx, 0, 0, side, side, { tones: ['#6b553f', '#5a4836', '#75593e', '#4e4238'], seam: '#1b1412', shine: '#f0c88a38', course: size * 0.62, seed: 9 });
  ctx.lineCap = ctx.lineJoin = 'round';
  // Pebbles and roots in the earth between the passages.
  for (let n = 0; n < 60; n++) { ctx.fillStyle = n % 3 ? '#2a1e1880' : '#c9a06a40'; ctx.beginPath(); ctx.ellipse(random() * side, random() * side, 1 + random() * 3.4, 1 + random() * 1.8, random() * 3, 0, TAU); ctx.fill(); }
  grain(ctx, side, side, 0.9);
  const cut = (width, colour, drop = 0) => { ctx.save(); ctx.translate(0, drop); ctx.lineWidth = size * width; ctx.strokeStyle = colour; ctx.stroke(path); ctx.restore(); };
  cut(0.8, '#150d0ac0');
  cut(0.75, '#d9a76a', size * 0.018);
  cut(0.7, '#070607');
  const air = ctx.createLinearGradient(0, 0, 0, side);
  air.addColorStop(0, '#35526e');
  air.addColorStop(0.35, '#1b2f47');
  air.addColorStop(1, '#0f1d30');
  cut(0.6, air, size * 0.03);
  // Moonlight falls in at the top.
  const [mx, my] = middle(TOP, size);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  glow(ctx, mx, my - size * 0.8, size * 2.2, '#a9cbe8b0');
  ctx.restore();
  // Water stands at the bottom.
  ctx.save();
  const water = new Path2D();
  water.rect(0, side - size * 0.42, side, size);
  ctx.clip(water);
  cut(0.6, '#2f6f7c', size * 0.03);
  ctx.strokeStyle = '#a5dfe080';
  ctx.lineWidth = 1;
  for (let n = 0; n < 16; n++) { const [x, y] = [random() * side, side - size * (0.38 - random() * 0.2)]; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + size * 0.12, y - 2, x + size * 0.26, y); ctx.stroke(); }
  ctx.restore();
  const ends = open.flatMap((sides, cell) => ([1, 2, 4, 8].includes(sides) && ![TOP, key, ...ledges].includes(cell) ? [cell] : []));
  ends.forEach((cell, n) => {
    if (n % 3 === 2 && ends.length > 6) return;
    const [x, y] = middle(cell, size);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 38, size / 38);
    ctx.globalAlpha = 0.85;
    DEAD_ENDS[(n + ends.length) % DEAD_ENDS.length](ctx);
    ctx.restore();
  });
  gloom(ctx, side, side, '#04060ca8', [[mx, 0, side * 0.6, 0.9], [side / 2, side / 2, side * 0.75, 0.62], ...[...ledges, key].map(cell => [...middle(cell, size), size * 2.4, 0.9])]);
  for (const cell of ledges) paintLedge(ctx, ...middle(cell, size), size);
  const [kx, ky] = middle(key, size);
  glow(ctx, kx, ky, size * 1.25, '#ffc24a90');
  paintKey(ctx, kx, ky, size / 46);
}

/** A twisted line down the passages, with the hook on its end. */
function paintHook(ctx, points, size, sway) {
  const [x, y] = points.at(-1);
  const line = (width, colour, dash = [], slide = 0) => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], -size);
    for (let n = 0; n < points.length - 1; n++) ctx.arcTo(...points[n], ...points[n + 1], size * 0.24);
    ctx.lineTo(x, y - size * 0.2);
    ctx.setLineDash(dash);
    ctx.lineDashOffset = slide;
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  };
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  line(size * 0.17, '#120a06');
  line(size * 0.11, '#d2a366');
  line(size * 0.11, '#7d5330', [size * 0.05, size * 0.09]);
  ctx.setLineDash([]);
  glow(ctx, x, y, size * 1.5, '#ffdf9a70');
  ctx.save();
  ctx.translate(x, y - size * 0.18);
  ctx.rotate(sway);
  ctx.scale(size / 34, size / 34);
  ctx.lineCap = 'round';
  const hook = new Path2D('M0-3a3 3 0 1 0 .100 0M0 3V9C0 12 6 11 6 15 6 21-7 21-6 13');
  for (const [width, colour] of [[6.4, '#0b0806'], [3.6, '#b9c3cf'], [1.1, '#ffffff']]) { ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.stroke(hook); }
  ctx.restore();
}

/** Three strands hold the hook. Each bump cuts one, and the third drops it. */
const strandsArt = html`<svg viewBox="0 0 64 92" aria-hidden="true">${[0, 1, 2].map(n => {
  const x = 16 + n * 16;
  const cord = d => ['#140b06', '#c9975a', '#f3cf92'].map((colour, i) => `<path d="${d}" stroke="${colour}" stroke-width="${[10, 6.500, 1.600][i]}"${i === 2 ? ' stroke-dasharray="3 6"' : ''}/>`).join('');
  return `<g data-strand fill="none" stroke-linecap="round"><g class="ne-whole">${cord(`M${x} 10V82`)}</g><g class="ne-torn">${cord(`M${x} 10V30M${x} 66V82`)}
    <path d="M${x - 4} 28l-3 10M${x} 30v12M${x + 4} 28l3 9M${x - 4} 67l-3-8M${x} 66v-11M${x + 4} 67l4-9" stroke="#c9975a" stroke-width="2"/></g></g>`;
}).join('')}<path d="M4 4H60V13H4ZM4 79H60V88H4Z" fill="#8a5f30" stroke="#140b06" stroke-width="2"/><path d="M6 6H58M6 81H58" stroke="#f3cf92" stroke-width="1.400"/></svg>`;

const HAND = 'M-9 9V1L-14-5C-16-8-13-10-11-8L-8-5V-15C-8-18-4-18-4-15V-7-18C-4-21 0-21 0-18V-7-16C0-19 4-19 4-16V-6-12C4-15 8-15 8-12V2C8 6 6 8 5 11Z';
/** A crank by the well, and the hand on it when someone is there. */
const crewArt = axis => html`<svg viewBox="-34 -34 68 68" aria-hidden="true"><circle r="31" fill="#120b08"/><circle r="27" fill="none" stroke="#6d4527" stroke-width="7"/><circle r="30" fill="none" stroke="#c79a58" stroke-width="1.400"/>
  <path d="M-24 0H24M0-24V24M-17-17 17 17M17-17-17 17" stroke="#54341d" stroke-width="4"/><g class="ne-hand" transform="translate(1 3) scale(1.150)"><path d="${HAND}"/></g>
  <g transform="rotate(${axis * 90})"><path d="M-33 0l9-7v14ZM33 0l-9-7v14Z" fill="#f0c474" stroke="#120b08" stroke-width="1.600"/></g></svg>`;

function shaft(body) {
  const { root, find, all } = panel(body, 'shaft', html`<canvas class="nc-stone"></canvas>
    <div class="ne-cut" role="img"><canvas></canvas><canvas></canvas></div>
    <aside><p class="nc-riddle"><span>It can’t see.</span> <span>You can.</span></p>
      <div class="ne-rig"><div class="ne-strands" role="img">${strandsArt}</div><div class="ne-crew" role="img">${[0, 1].map(axis => `<span>${crewArt(axis)}</span>`).join('')}</div></div></aside>
    <p class="nc-hush" role="status"></p>`);
  const cut = find('.ne-cut');
  const [earth, line] = cut.children;
  let act;
  let map;
  let drawn;
  let unearth;
  let pen;
  let size = 0;
  /** Cells still to pass through, and how far the hook is between the first two. */
  let way = [];
  let share = 0;
  let sway = 0;
  let quiver = 0;
  const unstone = still(find('.nc-stone'), (ctx, w, h) => {
    masonry(ctx, 0, 0, w, h, { ...DARK_STONE, seed: 41 });
    grain(ctx, w, h, 0.8);
    gloom(ctx, w, h, '#04060ce0', [[h * 0.8, h * 0.5, h * 0.9, 0.5], [w * 0.84, h * 0.66, h * 0.62, 0.8]]);
    glow(ctx, w * 0.84, h * 0.7, h * 0.6, '#d0701c30');
    cobweb(ctx, w, h, -h * 0.26);
  });
  const motion = animator(seconds => {
    if (!pen || !way.length) return false;
    // A slip runs away much faster than a crank turns.
    const pace = way.length > 3 ? 17 : 7.5;
    for (let left = seconds * pace; left > 0 && way.length > 1;) {
      const step = Math.min(left, 1 - share);
      share += step;
      left -= step;
      if (share > 0.999) { way.shift(); share = 0; }
    }
    if (calm()) { way = [way.at(-1)]; share = 0; }
    quiver = Math.max(0, quiver - seconds * 2.6);
    sway = calm() ? 0 : Math.sin(performance.now() / 45) * quiver * 0.7 + Math.sin(performance.now() / 620) * 0.09;
    draw();
    return !calm();
  });
  function draw() {
    const [at, next = at] = way;
    const [a, b] = [map.trail(at), map.trail(next)];
    const deeper = a.length > b.length ? a : b;
    const points = deeper.map(cell => middle(cell, size));
    const [from, to] = [middle(at, size), middle(next, size)];
    points[points.length - 1] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    pen.clearRect(0, 0, size * WIDE, size * WIDE);
    paintHook(pen, points, size, sway);
  }
  /** Lead the hook through the passages, never through the earth. */
  function lead(to) {
    const [here, there] = [map.trail(way.at(-1)), map.trail(to)];
    let shared = 0;
    while (here[shared + 1] !== undefined && here[shared + 1] === there[shared + 1]) shared++;
    way.push(...here.slice(shared, -1).toReversed(), ...there.slice(shared + 1));
  }
  const watcher = new ResizeObserver(() => {
    if (!line.clientWidth) return;
    size = line.clientWidth / WIDE;
    pen = sharpen(line, line.clientWidth, line.clientHeight);
    motion.run();
  });
  watcher.observe(line);
  /** What someone can say aloud without seeing the picture. */
  function describe() {
    const ways = SIDES.filter(([bit]) => map.open[act.hook] & bit).map(([, , name]) => name);
    const route = [...map.trail(act.key)];
    const gone = map.trail(act.hook).filter((cell, n) => route[n] === cell).length;
    const next = gone < map.trail(act.hook).length ? -SIDES.length : route[gone] - act.hook;
    const best = SIDES.find(([, step]) => step === next)?.[2] ?? 'back';
    return act.hook === act.key ? 'The hook has the key.' : `The hook can go ${ways.join(' or ')}. The key is ${best === 'back' ? 'back the way it came' : best}.`;
  }
  return {
    update(next) {
      const before = act;
      act = next;
      const key = `${act.cells} ${act.key} ${act.ledges}`;
      if (drawn !== key) {
        drawn = key;
        map = survey(act.cells);
        way = [act.hook];
        unearth?.();
        unearth = still(earth, (ctx, w) => paintShaft(ctx, w, act));
      }
      if (way.at(-1) !== act.hook) lead(act.hook);
      if (before && act.bumps !== before.bumps) { quiver = 1; shake(cut, act.bumps ? 5 : 10); buzz(act.bumps ? 18 : [30, 40, 60]); }
      all('[data-strand]').forEach((node, n) => node.toggleAttribute('data-torn', n < act.bumps));
      setAttr(find('.ne-strands'), 'aria-label', `${3 - act.bumps} of 3 strands hold the hook`);
      act.crew.forEach((there, axis) => all('.ne-crew span')[axis].toggleAttribute('data-on', Boolean(there)));
      setAttr(find('.ne-crew'), 'aria-label', ['Nobody is at the cranks', 'Someone moves the hook across', 'Someone moves the hook up and down', 'Both cranks are manned'][act.crew[0] + act.crew[1] * 2]);
      cut.toggleAttribute('data-won', act.hook === act.key);
      setAttr(cut, 'aria-label', 'The well, cut open. Passages twist down to an iron key.');
      setText(find('.nc-hush'), describe());
      motion.run();
    },
    dispose() {
      motion.stop();
      watcher.disconnect();
      unearth?.();
      unstone();
      root.remove();
    },
  };
}

/* ---------- The cranks ---------- */

/** A third of a turn moves the hook by one passage. */
const HAUL = 120;
const TICK = 40;
/** The host takes one move each way every 150 ms. */
const HAUL_MS = 165;
/** After a bump the wheel ignores the hand for this long. */
const NUMB_MS = 350;

/** An old windlass wheel, painted once and then only turned. */
function paintWheel(ctx, w) {
  const r = w / 2;
  ctx.translate(r, r);
  const ring = (outer, inner, fill) => { ctx.beginPath(); ctx.arc(0, 0, outer, 0, TAU); ctx.arc(0, 0, inner, 0, TAU, true); ctx.fillStyle = fill; ctx.fill(); };
  const wood = [[0, '#a8703c'], [0.45, '#6f4322'], [1, '#3a2010']];
  // Spokes run out past the rim, so there is always something to take hold of.
  for (let n = 0; n < 6; n++) {
    ctx.save();
    ctx.rotate(n * TAU / 6);
    ctx.beginPath();
    ctx.moveTo(-r * 0.05, 0);
    ctx.lineTo(-r * 0.036, -r * 0.8);
    ctx.lineTo(-r * 0.056, -r * 0.86);
    ctx.quadraticCurveTo(-r * 0.07, -r * 0.97, 0, -r * 0.985);
    ctx.quadraticCurveTo(r * 0.07, -r * 0.97, r * 0.056, -r * 0.86);
    ctx.lineTo(r * 0.036, -r * 0.8);
    ctx.lineTo(r * 0.05, 0);
    ctx.closePath();
    ctx.fillStyle = ramp(ctx, -r * 0.06, 0, r * 0.06, 0, wood);
    ctx.fill();
    ctx.strokeStyle = '#150b06';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  ring(r * 0.78, r * 0.56, '#150b06');
  ring(r * 0.765, r * 0.575, ramp(ctx, -r, -r, r, r, wood));
  const random = seeded(77);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.76, 0, TAU);
  ctx.arc(0, 0, r * 0.58, 0, TAU, true);
  ctx.clip();
  for (let n = 0; n < 34; n++) {
    ctx.strokeStyle = random() > 0.3 ? '#1c0d0680' : '#e0a86a30';
    ctx.lineWidth = 0.5 + random();
    const [at, from] = [r * (0.58 + random() * 0.18), random() * TAU];
    ctx.beginPath();
    ctx.arc(0, 0, at, from, from + 0.4 + random());
    ctx.stroke();
  }
  grain(ctx, w, w, 0.5);
  ctx.restore();
  // Joints, iron cramps and the tyre.
  for (let n = 0; n < 6; n++) {
    ctx.save();
    ctx.rotate((n + 0.5) * TAU / 6);
    ctx.fillStyle = '#150b06';
    ctx.fillRect(-0.8, -r * 0.77, 1.6, r * 0.2);
    ctx.fillStyle = '#2d3038';
    ctx.beginPath();
    ctx.roundRect(-r * 0.1, -r * 0.71, r * 0.2, r * 0.075, 2);
    ctx.fill();
    ctx.fillStyle = '#7e8797';
    ctx.fillRect(-r * 0.09, -r * 0.705, r * 0.18, 1.2);
    for (const x of [-0.07, 0.07]) stud(ctx, x * r, -r * 0.672, Math.max(1.6, r * 0.018));
    ctx.restore();
  }
  ring(r * 0.8, r * 0.765, '#101116');
  ring(r * 0.795, r * 0.775, ramp(ctx, -r, -r, r, r, [[0, '#8d97a8'], [0.5, '#3c424e'], [1, '#171a21']]));
  // The grip everyone uses is worn bright, with a cord round it.
  ctx.beginPath();
  ctx.arc(0, -r * 0.88, r * 0.115, 0, TAU);
  ctx.fillStyle = ramp(ctx, -r * 0.1, -r, r * 0.1, -r * 0.76, PLATE);
  ctx.fill();
  ctx.strokeStyle = '#150b06';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -r * 0.88, r * 0.075, 0, TAU);
  ctx.fillStyle = '#b8282e';
  ctx.fill();
  ctx.strokeStyle = '#3d0d0a';
  ctx.stroke();
}

const ARROW = 'M-15 0-3-11V-4.500H14V4.500H-3V11Z';
const NAMES = [['left', 'right'], ['up', 'down']];
const hubArt = axis => {
  const id = `ne-h${++uses}`;
  return html`<svg class="ne-hub" viewBox="-100 -100 200 200" aria-hidden="true"><defs><radialGradient id="${id}" cx="38%" cy="28%" r="80%"><stop stop-color="#f1cb84"/><stop offset=".45" stop-color="#a87439"/><stop offset="1" stop-color="#3b210f"/></radialGradient></defs>
    <circle r="33" cy="3" fill="#00000090"/><circle r="32" fill="url(#${id})" stroke="#170b05" stroke-width="2.500"/><circle r="26" fill="#1c100a" stroke="#e3b970" stroke-width="1.200"/>
    <g transform="rotate(${axis * 90})"><path data-way="-1" transform="translate(-12.500 0) scale(.72)" d="${ARROW}"/><path data-way="1" transform="translate(12.500 0) scale(-.72 .72)" d="${ARROW}"/></g></svg>`;
};
/** The bronze corners say which way the wheel sends the hook. */
const cornerArt = (axis, way) => html`<svg class="ne-corner" data-way="${way}" viewBox="0 0 56 56" aria-hidden="true"><g${way > 0 ? ' transform="matrix(-1 0 0 1 56 0)"' : ''}><path d="M2 2H54L49 9Q22 16 9 49L2 54Z" fill="#7b5227" stroke="#170b05" stroke-width="2"/><path d="M4 4H49" stroke="#f0cc88" stroke-width="1.600"/><circle cx="46" cy="6.500" r="1.800" fill="#f0cc88"/><circle cx="6.500" cy="46" r="1.800" fill="#f0cc88"/></g>
  <path d="${ARROW}" transform="translate(${way < 0 ? 19 : 37} 19) rotate(${axis * 90}) scale(${way < 0 ? 0.86 : -0.86} .86)"/></svg>`;

function mountWheel(slot, axis, send) {
  const node = document.createElement('div');
  node.className = 'ne-wheel';
  node.tabIndex = 0;
  node.setAttribute('role', 'slider');
  node.setAttribute('aria-label', `Crank. ${axis ? 'Up and down' : 'Left and right'} arrow keys move the hook ${axis ? 'up and down' : 'across'}.`);
  node.setAttribute('aria-valuenow', '0');
  node.setAttribute('aria-valuetext', 'Still');
  node.innerHTML = html`${cornerArt(axis, -1)}${cornerArt(axis, 1)}<canvas></canvas>${hubArt(axis)}`;
  slot.append(node);
  const face = node.querySelector('canvas');
  const unpaint = still(face, (ctx, w) => paintWheel(ctx, w));
  const wheel = weight();
  let rest = 0;
  let grip = null;
  let queue = 0;
  let sentAt = -Infinity;
  let timer;
  let shown;
  const motion = animator(seconds => {
    const moving = wheel.step(grip ? grip.raw : rest, seconds);
    const angle = wheel.at.toFixed(2);
    if (angle !== shown) face.style.rotate = `${shown = angle}deg`;
    return moving;
  });
  /** Send one move at a time. A wild spin doesn't leave the hook running on after the hand has stopped. */
  function haul() {
    clearTimeout(timer);
    timer = undefined;
    if (!queue) return;
    const wait = sentAt + HAUL_MS - performance.now();
    if (wait > 0) { timer = setTimeout(haul, wait); return; }
    const by = Math.sign(queue);
    queue -= by;
    sentAt = performance.now();
    if (send({ kind: 'crank', axis, by }) === false) { queue = 0; return; }
    if (queue) haul();
  }
  function step(by) {
    queue = clamp(Math.sign(queue) === -by ? by : queue + by, -2, 2);
    setAttr(node, 'aria-valuetext', `Turned ${NAMES[axis][Number(by > 0)]}`);
    buzz(16);
    node.querySelectorAll(`[data-way="${by}"]`).forEach(arrow => { if (!calm()) arrow.animate([{ filter: 'brightness(2.4)' }, { filter: 'brightness(1)' }], 420); });
    haul();
  }
  const angleOf = event => {
    const at = localPoint(event, node);
    const [x, y] = [at.x - at.width / 2, at.y - at.height / 2];
    return { angle: Math.atan2(y, x) * 180 / Math.PI, reach: Math.hypot(x, y) / (at.width / 2), x: x / (at.width / 2), y: y / (at.width / 2) };
  };
  const ease = () => { if (calm()) wheel.jump(grip ? grip.raw : rest); motion.run(); };
  oneFinger(node, {
    start(event) {
      const { angle, reach, x, y } = angleOf(event);
      // A tap on an arrow, on a plate or on the hub, turns the wheel for you. A tap on the rim only rocks it.
      const arrow = reach < 0.36 ? [x, y][axis] : reach > 0.85 && y < -0.5 && Math.abs(x) > 0.5 ? x : 0;
      grip = { last: angle, raw: wheel.at, tick: Math.round(wheel.at / TICK), tap: Math.sign(arrow), from: [event.clientX, event.clientY], still: true, numb: 0 };
      node.toggleAttribute('data-held', true);
    },
    move(event) {
      const { angle, reach } = angleOf(event);
      grip.still &&= Math.hypot(event.clientX - grip.from[0], event.clientY - grip.from[1]) < 8;
      if (performance.now() < grip.numb) { grip.last = angle; return; }
      node.toggleAttribute('data-held', true);
      // Near the hub the angle jumps about.
      if (reach > 0.2) grip.raw += shortest(grip.last, angle);
      grip.last = angle;
      const tick = Math.round(grip.raw / TICK);
      if (tick !== grip.tick) { grip.tick = tick; buzz(5); }
      while (Math.abs(grip.raw - rest) >= HAUL) { const by = Math.sign(grip.raw - rest); rest += by * HAUL; step(by); }
      ease();
    },
    end(up) {
      const { tap, still: tapped } = grip;
      grip = null;
      node.removeAttribute('data-held');
      if (up && tapped && tap) turn(tap);
      else if (up && tapped && !calm()) wheel.jump(rest + 16);
      ease();
    },
  });
  function turn(by) { rest += by * HAUL; step(by); ease(); }
  return {
    node,
    turn,
    /** The hook struck a wall, so the wheel jumps out of the hand that did it. A hand that stays on takes hold again. */
    kick() {
      const mine = performance.now() - sentAt < 700;
      queue = 0;
      if (!mine) return;
      if (grip) { Object.assign(grip, { raw: rest, tick: Math.round(rest / TICK), still: false, numb: performance.now() + NUMB_MS }); node.removeAttribute('data-held'); }
      wheel.jump(wheel.at - 34 * Math.sign(wheel.at - rest || 1));
      motion.run();
    },
    dispose() { clearTimeout(timer); motion.stop(); unpaint(); node.remove(); },
  };
}

/** A page of a clerk's notes: the shaft as they remember it, and the hook where it is now. */
function sketchArt({ cells, hook, key, ledges }) {
  const { open } = survey(cells);
  const at = cell => middle(cell, 20);
  const lines = open.flatMap((sides, cell) => { const [x, y] = at(cell); return [`M${x} ${y}h.010`, sides & 2 ? `M${x} ${y}h20` : '', sides & 4 ? `M${x} ${y}v20` : '']; }).join('') + `M${at(TOP).join(' ')}v-14`;
  const [[hx, hy], [kx, ky]] = [at(hook), at(key)];
  return html`<svg viewBox="-8 -8 156 156" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${lines}" stroke="#3b1b0c" stroke-width="14.500"/><path d="${lines}" stroke="#ecd29c" stroke-width="11"/></g>
    ${ledges.map(at).map(([x, y]) => `<path d="M${x - 5.5} ${y + 4.5}h11" stroke="#3b1b0c" stroke-width="3"/><path d="M${x} ${y + 3}c-6-4 0-7 0-10.500 4 4 6 7.500 0 10.500Z" fill="#c9421f"/>`).join('')}
    <g transform="translate(${kx} ${ky}) rotate(30) scale(.56)">${[['#3b1b0c', 9], ['#ffb52e', 4.5]].map(([ink, wide]) => `<path d="M-8-10a8 8 0 1 1 16 0a8 8 0 1 1-16 0M0-2V20M0 13H8M0 18H6" fill="none" stroke="${ink}" stroke-width="${wide}"/>`).join('')}</g>
    <g data-hook style="transform:translate(${hx}px, ${hy}px)"><circle class="ne-here" r="9"/><circle r="8.500" fill="#b3161f" stroke="#fff3d0" stroke-width="1.800"/><path d="M0-5.500V.5C0 2.500 3 2 3 4.500 3 7.500-4 7.500-3 3" fill="none" stroke="#fff3d0" stroke-width="2.200" stroke-linecap="round"/></g></svg>`;
}

/** The mouth of the well, far overhead. Faces lean over it when someone is there to see. */
const RIM = Array.from({ length: 18 }, (_, n) => {
  const [a, b] = [n, n + 0.9].map(at => at / 18 * TAU);
  const at = (turn, x, y) => `${(64 + Math.cos(turn) * x).toFixed(1)} ${(33 + Math.sin(turn) * y).toFixed(1)}`;
  return `<path d="M${at(a, 60, 30)}A60 30 0 0 1 ${at(b, 60, 30)}L${at(b, 46, 21)}A46 21 0 0 0 ${at(a, 46, 21)}Z" fill="${['#5a4c40', '#4b4038', '#68574a'][n % 3]}"/>`;
}).join('');
const rimArt = html`<svg viewBox="0 0 128 66" aria-hidden="true"><defs><clipPath id="ne-mouth"><ellipse cx="64" cy="33" rx="46" ry="21"/></clipPath></defs><ellipse cx="64" cy="34" rx="62" ry="32" fill="#0c0908"/>${RIM}
  <ellipse class="ne-sky" cx="64" cy="33" rx="46" ry="21"/><g clip-path="url(#ne-mouth)"><g class="ne-stars"><path d="M40 22h.010M55 17h.010M78 20h.010M94 30h.010M30 33h.010M88 42h.010M64 28h.010" stroke="#e6eefa" stroke-width="1.800" stroke-linecap="round"/></g>
    <g class="ne-faces"><path d="M26 60C24 36 32 20 45 20S64 36 62 60Z" fill="#0a0e18"/><path d="M35 40C34 29 39 26 45 26S55 30 54 40 50 50 45 50 36 48 35 40Z" fill="#04050a"/><path d="M39.500 37.500h4M46.800 37.500h4" stroke="#ffe09a" stroke-width="2.600" stroke-linecap="round"/>
      <path d="M64 60C63 40 70 28 81 28S99 42 98 60Z" fill="#101728"/><path d="M71.500 46C71.500 36 76 33 81 33S91 37 90 46 86 54 81 54 72.500 52 71.500 46Z" fill="#04050a"/><path d="M76 43.500h3.600M82.600 43.500h3.600" stroke="#ffe09a" stroke-width="2.400" stroke-linecap="round"/></g></g>
  <ellipse cx="64" cy="33" rx="46" ry="21" fill="none" stroke="#0c0908" stroke-width="2.400"/><path d="M6 26A60 30 0 0 1 122 26" fill="none" stroke="#c9ab8070" stroke-width="1.400"/></svg>`;

function crank(body, send) {
  const { root, find, all } = panel(body, 'crank', html`<canvas class="nc-stone"></canvas><div class="ne-watch" role="img">${rimArt}</div>
    <p class="nc-riddle">It hears only you.</p><div class="ne-strands" role="img">${strandsArt}</div><div class="ne-wheels"></div><div class="ne-sketch" role="img" hidden></div><p class="nc-hush" role="status"></p>`);
  const wheels = [];
  let act;
  let sketched;
  let layout;
  let unstone;
  /** The wall behind the wheels, painted again when they move. */
  const paintWall = (ctx, w, h) => {
    masonry(ctx, 0, 0, w, h, { ...DARK_STONE, seed: 23 });
    grain(ctx, w, h, 0.8);
    gloom(ctx, w, h, '#04060cdc', [[w * 0.4, h * 0.62, h * 0.95, 0.72], [w * 0.12, 0, h * 0.5, 0.5]]);
    glow(ctx, w * 0.4, h * 0.6, h * 0.8, '#d0701c38');
    // One beam carries the axles. The ropes run up from each drum, over a pulley on the other.
    const cedar = [[0, '#6e4425'], [0.4, '#4a2c17'], [1, '#1f110a']];
    const row = find('.ne-wheels');
    const axle = row.offsetTop + row.offsetHeight / 2;
    const roof = row.offsetTop - clamp(row.offsetTop - 62, 10, 40);
    timber(ctx, 0, axle - 11, w, 22, 31, cedar);
    timber(ctx, 0, roof - 13, w, 14, 36, cedar);
    all('.ne-wheel').forEach(node => {
      const [x, wide] = [row.offsetLeft + node.offsetLeft + node.offsetWidth / 2, node.offsetWidth * 0.1];
      for (const side of [-wide, wide]) rope(ctx, x + side, roof + 2, x + side, axle, 7, side * 4);
      ctx.fillStyle = '#0d0806';
      ctx.fillRect(x - wide - 8, roof - 15, wide * 2 + 16, 18);
      ctx.fillStyle = ramp(ctx, 0, roof - 13, 0, roof + 1, PLATE);
      ctx.fillRect(x - wide - 6, roof - 13, wide * 2 + 12, 14);
      for (const side of [-wide, wide]) stud(ctx, x + side, roof - 6, 3.4);
    });
    cobweb(ctx, w, h, -h * 0.24);
  };
  root.addEventListener('keydown', event => {
    const [axis, by] = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, -1], ArrowDown: [1, 1] }[event.key] ?? [];
    if (by === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    // The other arrow keys belong to somebody else's crank.
    wheels[axis]?.turn(by);
  });
  return {
    update(next) {
      const before = act;
      act = next;
      act.axes.forEach((mine, axis) => {
        if (Boolean(mine) === Boolean(wheels[axis])) return;
        if (mine) {
          wheels[axis] = mountWheel(find('.ne-wheels'), axis, send);
          if (axis === 0) find('.ne-wheels').prepend(wheels[axis].node);
        } else { wheels[axis].dispose(); wheels[axis] = undefined; }
      });
      root.dataset.wheels = act.axes.filter(Boolean).length;
      const hidden = !act.sketch;
      const sketch = find('.ne-sketch');
      if (sketch.hidden !== hidden) sketch.hidden = hidden;
      root.toggleAttribute('data-sketch', !hidden);
      if (act.sketch) {
        const { cells, key, hook, ledges } = act.sketch;
        if (sketched !== `${cells} ${key}`) { sketched = `${cells} ${key}`; sketch.innerHTML = sketchArt({ cells, key, hook, ledges }); }
        const [x, y] = middle(hook, 20);
        sketch.querySelector('[data-hook]').style.transform = `translate(${x}px, ${y}px)`;
        const ways = SIDES.filter(([bit]) => parseInt(cells[hook], 16) & bit).map(([, , name]) => name);
        setAttr(sketch, 'aria-label', `Your sketch of the well. The hook can go ${ways.join(' or ')}.`);
      }
      if (layout !== `${act.axes} ${hidden}`) {
        layout = `${act.axes} ${hidden}`;
        unstone?.();
        unstone = still(find('.nc-stone'), paintWall);
      }
      const watch = find('.ne-watch');
      watch.toggleAttribute('data-on', Boolean(act.watched));
      setAttr(watch, 'aria-label', act.watched ? 'Someone is looking down the well' : 'Nobody is looking down the well');
      all('[data-strand]').forEach((node, n) => node.toggleAttribute('data-torn', n < act.bumps));
      setAttr(find('.ne-strands'), 'aria-label', `${3 - act.bumps} of 3 strands hold the hook`);
      if (before && act.jolt !== before.jolt) {
        wheels.forEach(wheel => wheel?.kick());
        shake(find('.ne-wheels'), act.bumps ? 8 : 14);
        buzz(act.bumps ? [35, 30, 35] : [60, 40, 120]);
        setText(find('.nc-hush'), act.bumps ? `The hook hit a wall. ${3 - act.bumps} strands left.` : 'The hook slipped.');
      }
      if (!before) wheels.find(Boolean)?.node.focus({ preventScroll: true });
    },
    dispose() {
      wheels.forEach(wheel => wheel?.dispose());
      unstone?.();
      root.remove();
    },
  };
}

/* ---------- The mould ---------- */

const ACROSS = 3;
const PLACES = 6;
const BENCH = 6;
/** One quarter turn takes the north edge to the east, as on the host. */
const edgeOf = (shard, turn, side) => shard[mod(side - turn, 4)];
const seamFits = (a, b) => a !== b && a !== '0' && a.toLowerCase() === b.toLowerCase();
/** The seven seams, each with the places on either side. Across comes first. */
const SEAMS = [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5]];
/** A tongue seen from its own side, in hundredths of a shard: a knob, a dovetail and a spike. */
const TONGUES = {
  a: Array.from({ length: 13 }, (_, n) => { const turn = (n / 12 * 1.5 - 0.25) * Math.PI; return [-Math.cos(turn) * 11, 8 + Math.sin(turn) * 11]; }),
  b: [[-8, 0], [-15, 17], [15, 17], [8, 0]],
  c: [[-17, 0], [0, 21], [17, 0]],
};
const EDGE_NAMES = { 0: 'smooth', A: 'round tongue', B: 'square tongue', C: 'pointed tongue', a: 'round notch', b: 'square notch', c: 'pointed notch' };

/** The outline of a shard whose middle is 0, 0. */
function outline(edges) {
  const path = new Path2D();
  const half = 49;
  edges.forEach((edge, side) => {
    const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
    const put = (along, out, first) => {
      const [x, y] = [along * cos + (half + out) * sin, along * sin - (half + out) * cos];
      if (first) path.moveTo(x, y); else path.lineTo(x, y);
    };
    put(-half, 0, side === 0);
    if (edge !== '0') {
      const out = edge < 'a' ? 1 : -1;
      // A notch is a hair wider than the tongue that goes in it.
      for (const [along, high] of TONGUES[edge.toLowerCase()]) put(along * (out > 0 ? 0.96 : 1.05), high * out);
    }
    put(half, 0);
  });
  path.closePath();
  return path;
}

/** Fired clay, lit from the upper left whichever way round it lies. A shard still to be found is only a chalk line. */
function paintShard(canvas, size, n, edges, gone) {
  const ctx = sharpen(canvas, size, size);
  const random = seeded(200 + n);
  const path = outline(edges);
  ctx.scale(size / 144, size / 144);
  ctx.translate(72, 72);
  ctx.lineJoin = 'round';
  if (gone) {
    ctx.fillStyle = '#0a050340';
    ctx.fill(path);
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = '#f0dcb490';
    ctx.lineWidth = 2.6;
    ctx.stroke(path);
    return;
  }
  ctx.save();
  ctx.translate(2, 4);
  ctx.fillStyle = '#05030380';
  ctx.fill(path);
  ctx.restore();
  ctx.fillStyle = ramp(ctx, -50, -60, 40, 60, [[0, '#dd9159'], [0.4, '#b9653a'], [1, '#7a3a22']]);
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  for (let i = 0; i < 70; i++) { ctx.fillStyle = random() > 0.45 ? '#4d1f1366' : '#ffd29a55'; ctx.beginPath(); ctx.ellipse(random() * 140 - 70, random() * 140 - 70, 0.6 + random() * 2.6, 0.5 + random() * 1.5, random() * 3, 0, TAU); ctx.fill(); }
  // Marks of the potter's fingers, and soot.
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) { ctx.strokeStyle = i % 2 ? '#5d291838' : '#f7b98030'; ctx.beginPath(); ctx.arc(-70 + random() * 50, 80 + random() * 30, 70 + i * 13, -1.5, 0.1); ctx.stroke(); }
  glow(ctx, random() * 90 - 45, random() * 90 - 45, 46, '#1c0c0a70');
  // Outside edges are a raised, glazed rim.
  edges.forEach((edge, side) => {
    if (edge !== '0') return;
    ctx.save();
    ctx.rotate(side * TAU / 4);
    ctx.fillStyle = '#5b1b18';
    ctx.fillRect(-60, -52, 120, 15);
    ctx.fillStyle = '#a63a2c';
    ctx.fillRect(-60, -52, 120, 11);
    ctx.fillStyle = '#f0c474';
    for (let x = -42; x <= 42; x += 12) { ctx.beginPath(); ctx.arc(x, -45.500, 2, 0, TAU); ctx.fill(); }
    ctx.restore();
  });
  ctx.strokeStyle = '#ffdca0';
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.6;
  ctx.save();
  ctx.translate(2.6, 2.8);
  ctx.stroke(path);
  ctx.restore();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#2a0f0a';
  ctx.save();
  ctx.translate(-2, -2.4);
  ctx.stroke(path);
  ctx.restore();
  ctx.globalAlpha = 1;
  // A crack or two.
  ctx.strokeStyle = '#38140d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let [x, y] = [random() * 60 - 30, random() * 40 - 20];
  ctx.moveTo(x, y);
  for (let i = 0; i < 4; i++) { x += random() * 14 - 4; y += random() * 12 - 5; ctx.lineTo(x, y); }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#1c0a07';
  ctx.lineWidth = 2.6;
  ctx.stroke(path);
}

/** The mouth of the kiln: brick, embers, and an iron tray with room for six. */
function paintKiln(ctx, w, h, { tray, cell, bench }) {
  masonry(ctx, 0, 0, w, h, { ...DARK_STONE, seed: 57 });
  // The bench is one thick plank under the shards.
  timber(ctx, bench.x - 6, bench.y - 6, bench.w + 12, bench.h + 12, 64, [[0, '#7a4d2b'], [0.5, '#553319'], [1, '#2c180d']]);
  ctx.strokeStyle = '#0d0705';
  ctx.lineWidth = 2;
  ctx.strokeRect(bench.x - 6, bench.y - 6, bench.w + 12, bench.h + 12);
  ctx.fillStyle = '#ffd99a40';
  ctx.fillRect(bench.x - 5, bench.y - 5, bench.w + 10, 1.5);
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) stud(ctx, bench.x + 3 + x * (bench.w - 6), bench.y + 3 + y * (bench.h - 6), 3.4);
  grain(ctx, w, h, 0.8);
  gloom(ctx, w, h, '#04060cd0', [[tray.x + tray.w / 2, tray.y + tray.h * 0.6, tray.w * 0.95, 0.95], [bench.x + bench.w / 2, bench.y + bench.h / 2, bench.w * 0.8, 0.8]]);
  glow(ctx, tray.x + tray.w / 2, tray.y + tray.h, tray.w * 0.9, '#ff7a1c60');
  const rim = 10;
  ctx.beginPath();
  ctx.roundRect(tray.x - 1, tray.y - 1, tray.w + 2, tray.h + 2, 7);
  ctx.fillStyle = '#07080b';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(tray.x, tray.y, tray.w, tray.h, 6);
  ctx.fillStyle = ramp(ctx, tray.x, tray.y, tray.x + tray.w * 0.6, tray.y + tray.h, [[0, '#6b7280'], [0.4, '#3a3f4a'], [1, '#1a1c22']]);
  ctx.fill();
  ctx.fillStyle = '#0a0606';
  ctx.fillRect(tray.x + rim, tray.y + rim, cell * 3, cell * 2);
  // Embers show through the grate.
  const random = seeded(88);
  ctx.save();
  ctx.beginPath();
  ctx.rect(tray.x + rim, tray.y + rim, cell * 3, cell * 2);
  ctx.clip();
  for (let n = 0; n < 120; n++) {
    const [x, y, r] = [tray.x + rim + random() * cell * 3, tray.y + rim + random() * cell * 2, 3 + random() * 9];
    ctx.fillStyle = ['#2a0d08', '#3a120a', '#5a1a0c', '#170807'][n % 4];
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x - r * 0.3, y - r * 0.8);
    ctx.lineTo(x + r, y - r * 0.2);
    ctx.lineTo(x + r * 0.5, y + r * 0.7);
    ctx.fill();
    if (n % 5 === 0) glow(ctx, x, y, r * 1.7, '#ff6a1ca0');
  }
  for (let n = 0; n < PLACES; n++) {
    const [x, y] = [tray.x + rim + (n % ACROSS) * cell, tray.y + rim + Math.floor(n / ACROSS) * cell];
    ctx.strokeStyle = '#00000090';
    ctx.lineWidth = 5;
    ctx.strokeRect(x, y, cell, cell);
    ctx.strokeStyle = '#d9853a55';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
  }
  ctx.restore();
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) screw(ctx, tray.x + 5.5 + x * (tray.w - 11), tray.y + 5.5 + y * (tray.h - 11), 3.6, x + y * 2);
}

const ladleArt = html`<svg viewBox="0 0 200 72" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><defs><linearGradient id="ne-iron" x2="0" y2="1"><stop stop-color="#8b95a6"/><stop offset=".35" stop-color="#4a515e"/><stop offset="1" stop-color="#14161c"/></linearGradient>
  <radialGradient id="ne-melt" cx="50%" cy="40%" r="70%"><stop stop-color="#fffbd6"/><stop offset=".35" stop-color="#ffd05a"/><stop offset="1" stop-color="#e2571a"/></radialGradient></defs>
  <path d="M50 34H176" stroke="#0a0b0e" stroke-width="15" stroke-linecap="round"/><path d="M50 34H176" stroke="url(#ne-iron)" stroke-width="10" stroke-linecap="round"/><path d="M54 31H172" stroke="#c5cedb" stroke-width="1.600"/>
  <path d="M112 34H178" stroke="#1a0c06" stroke-width="22" stroke-linecap="round"/><path d="M112 34H178" stroke="#7d4a26" stroke-width="17" stroke-linecap="round"/><path d="M116 26V42M124 26V42M132 26V42M140 26V42M148 26V42M156 26V42M164 26V42M172 26V42" stroke="#2c160b" stroke-width="2.400"/><path d="M112 29H176" stroke="#d79a5f" stroke-width="2"/>
  <path d="M4 26H70C70 54 54 66 37 66S4 54 4 26Z" fill="url(#ne-iron)" stroke="#0a0b0e" stroke-width="2.500"/><ellipse cx="37" cy="26" rx="33" ry="11" fill="#101116" stroke="#8b95a6" stroke-width="2.400"/><ellipse class="ne-melt" cx="37" cy="26.500" rx="28" ry="8" fill="url(#ne-melt)"/>
  <path d="M14 42Q22 58 38 61" fill="none" stroke="#c5cedb" stroke-opacity=".5" stroke-width="2.500" stroke-linecap="round"/></svg>`;

/** A curved arrow, over a shard that is asking to be turned. */
const turnArt = html`<svg class="ne-turn" viewBox="-30 -30 60 60" aria-hidden="true">${[['#1c0a07', 11], ['#ffe09a', 5]].map(([colour, wide]) => `<path d="M-15 11A19 19 0 1 1 15 11M23 7 14 13 8 3" fill="none" stroke="${colour}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;

/** The hollow the shards make once every seam has closed, and the crack that ruins it. */
const CAST = html`<svg viewBox="0 0 300 200"><g class="ne-hollow"><path d="M52 100a34 34 0 1 1 66 11H238V142H222V126H208V146H190V126H116A34 34 0 0 1 52 100ZM70 100a16 16 0 1 0 32 0a16 16 0 1 0-32 0" fill="#160604" fill-rule="evenodd" stroke="#ffc05a" stroke-width="3"/><path d="M118 114H236" stroke="#ff7a1c" stroke-width="2"/></g>
  <path class="ne-crack" d="M22-4 48 42 34 66 92 88 104 128 160 112 188 150 246 138 262 176 300 190M92 88 130 52 122 20 146-4M160 112 196 70 240 78 268 40 304 34M104 128 78 160 86 204" fill="none" stroke="#050202" stroke-width="6" stroke-linejoin="bevel"/></svg>`;

function mould(body, send) {
  const { root, find, all } = panel(body, 'mould', html`<canvas class="nc-stone"></canvas><div class="ne-tray"></div><div class="ne-bench"></div>
    ${SEAMS.map(([, b], n) => `<i class="ne-seam" data-seam="${n}"${b - SEAMS[n][0] === 1 ? ' data-upright' : ''}></i>`).join('')}
    <div class="ne-shards"></div><div class="ne-cast" aria-hidden="true">${CAST}</div><p class="nc-riddle">Two of us are lying.</p>
    <button type="button" class="ne-ladle" aria-label="Pour the ladle"><span>${ladleArt}</span><em></em></button><p class="nc-hush" role="status"></p>`);
  const shards = find('.ne-shards');
  const ladle = find('.ne-ladle');
  const opened = performance.now();
  const hope = trust(() => paint());
  /** How each shard lies on the bench. Only this phone knows, until the shard is laid. */
  const lie = Array(8).fill(0);
  let pieces = [];
  let act;
  let plan;
  let matched = '';
  let lifted = null;
  /** Until someone turns a shard, one on the bench keeps showing how. */
  let turned = false;
  const coax = [setTimeout(show, 700), setInterval(show, 5000)];
  function show() {
    const n = pieces.findIndex((_, i) => where(i) === BENCH && !act.gone.includes(i));
    if (turned || n < 0 || full() || act.jam || lifted !== null) return;
    const { art, arrow } = pieces[n];
    arrow.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 1800);
    if (!calm()) art.animate([{ rotate: '0deg' }, { rotate: '0deg', offset: 0.15 }, { rotate: '94deg', offset: 0.36 }, { rotate: '90deg', offset: 0.42 }, { rotate: '90deg', offset: 0.7 }, { rotate: '0deg' }], 1800);
  }
  const tray = () => JSON.parse(hope.over(JSON.stringify(act.tray)));
  const where = n => { const at = tray().findIndex(piece => piece?.[0] === n); return at < 0 ? BENCH : at; };
  const turnOf = n => tray()[where(n)]?.[1] ?? lie[n];

  /** Everything is placed from the boxes the stylesheet gives the tray and the bench. */
  function measure() {
    const box = node => ({ x: node.offsetLeft, y: node.offsetTop, w: node.offsetWidth, h: node.offsetHeight });
    const [bench, area] = [box(find('.ne-bench')), box(find('.ne-tray'))];
    const cell = (area.w - 20) / ACROSS;
    const [cols, room] = [2, 3, 4].map(count => [count, Math.min(bench.w / count, bench.h / Math.ceil(8 / count))]).reduce((best, each) => (each[1] > best[1] + 1 ? each : best));
    const rows = Math.ceil(8 / cols);
    return {
      cell, bench, tray: area, small: Math.min(1, room / (cell * 1.34)), reach: Math.max(44, Math.min(room, cell)),
      spot: at => [area.x + 10 + (at % ACROSS + 0.5) * cell, area.y + 10 + (Math.floor(at / ACROSS) + 0.5) * cell],
      rest: n => [bench.x + (n % cols + 0.5) * bench.w / cols, bench.y + (Math.floor(n / cols) + 0.5) * bench.h / rows],
    };
  }
  const unkiln = still(find('.nc-stone'), (ctx, w, h) => {
    plan = measure();
    paintKiln(ctx, w, h, plan);
    SEAMS.forEach(([a, b], n) => {
      const [[ax, ay], [bx, by]] = [plan.spot(a), plan.spot(b)];
      Object.assign(all('.ne-seam')[n].style, { left: `${(ax + bx) / 2}px`, top: `${(ay + by) / 2}px`, height: `${plan.cell}px` });
    });
    pieces.forEach(piece => { piece.drawn = ''; });
    paint();
  });

  function lay(n, cell, turn) {
    const next = tray();
    const from = where(n);
    if (from < BENCH) next[from] = null;
    if (cell < BENCH) {
      if (next[cell]) [, lie[next[cell][0]]] = next[cell];
      next[cell] = [n, turn];
    }
    lie[n] = turn;
    // On the bench, a shard's turn is nobody else's business.
    if ((cell < BENCH || from < BENCH) && send({ kind: 'lay', n, cell, turn }) !== false) hope.set(JSON.stringify(next));
    paint();
  }
  function rotate(n) {
    turned = true;
    buzz(8);
    lay(n, where(n), (turnOf(n) + 1) % 4);
    if (!calm()) pieces[n].art.animate([{ rotate: '-90deg' }, { rotate: '4deg', offset: 0.75 }, { rotate: '0deg' }], 200);
  }
  function mountShard(n) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'ne-shard';
    node.innerHTML = `<canvas></canvas>${turnArt}`;
    shards.append(node);
    const art = node.firstElementChild;
    let grip = null;
    oneFinger(node, {
      start(event) {
        if (!act || !plan || act.jam || act.gone.includes(n)) return false;
        const at = localPoint(event, root);
        grip = { from: at, home: [node.offsetLeft, node.offsetTop], moved: false };
        node.toggleAttribute('data-pressed', true);
        return true;
      },
      move(event) {
        const at = localPoint(event, root);
        grip.moved ||= Math.hypot(at.x - grip.from.x, at.y - grip.from.y) > 8;
        if (!grip.moved) return;
        if (lifted !== n) { lifted = n; node.removeAttribute('data-pressed'); node.toggleAttribute('data-held', true); buzz(8); }
        // Hold it a little above the finger, where it can be seen.
        grip.at = [grip.home[0] + at.x - grip.from.x, grip.home[1] + at.y - grip.from.y - 10];
        node.style.translate = `${at.x - grip.from.x}px ${at.y - grip.from.y - 10}px`;
        const cell = over(grip.at);
        all('.ne-shard').forEach((other, i) => other.toggleAttribute('data-under', i !== n && cell < BENCH && where(i) === cell));
      },
      end(up) {
        const { moved, at } = grip;
        grip = null;
        node.removeAttribute('data-pressed');
        if (!moved) { if (up) rotate(n); return; }
        lifted = null;
        node.removeAttribute('data-held');
        node.style.translate = '';
        all('.ne-shard').forEach(other => other.removeAttribute('data-under'));
        const cell = up ? over(at) : where(n);
        if (cell !== where(n)) { buzz(12); lay(n, cell, turnOf(n)); } else paint();
      },
    });
    // A phone can swallow the click when a tap follows a quick drag, so only keys and screen readers use it.
    node.addEventListener('click', event => { if (event.detail === 0 && !act.jam && !act.gone.includes(n)) rotate(n); });
    node.addEventListener('keydown', event => {
      if (act.jam || act.gone.includes(n) || event.ctrlKey || event.metaKey || event.altKey) return;
      const at = where(n);
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ACROSS, ArrowDown: ACROSS }[event.key];
      let cell = /^[1-6]$/.test(event.key) ? Number(event.key) - 1 : ['0', 'Delete', 'Backspace'].includes(event.key) ? BENCH : null;
      if (step) cell = at === BENCH ? Math.max(0, tray().indexOf(null)) : at + step >= 0 && at + step < PLACES && (Math.abs(step) > 1 || Math.floor((at + step) / ACROSS) === Math.floor(at / ACROSS)) ? at + step : at;
      if (cell === null) return;
      event.preventDefault();
      event.stopPropagation();
      if (cell !== at) lay(n, cell, turnOf(n));
    });
    return { node, art, arrow: node.lastElementChild, drawn: '' };
  }
  function over([x, y]) {
    const { tray: area, cell } = plan;
    const [column, row] = [Math.floor((x - area.x - 10) / cell), Math.floor((y - area.y - 10) / cell)];
    return column >= 0 && column < ACROSS && row >= 0 && row < 2 ? row * ACROSS + column : BENCH;
  }

  /** The ladle slides along its rail, and tips at the far end. */
  let tug = null;
  let poured;
  const full = () => tray().every(Boolean);
  const slide = share => { ladle.style.setProperty('--slide', share.toFixed(3)); };
  function pour() {
    if (poured || !full() || act.jam || performance.now() - opened < 450) return;
    if (send({ kind: 'pour' }) === false) return;
    buzz([20, 30, 40]);
    root.toggleAttribute('data-pouring', true);
    poured = setTimeout(() => { poured = undefined; root.removeAttribute('data-pouring'); }, 900);
  }
  oneFinger(ladle, {
    start(event) {
      if (ladle.disabled) return false;
      tug = { from: localPoint(event, ladle).x, share: 0 };
      ladle.toggleAttribute('data-held', true);
      return true;
    },
    move(event) {
      const at = localPoint(event, ladle);
      tug.share = clamp((at.x - tug.from) / (at.width * 0.45), 0, 1);
      slide(tug.share);
    },
    end(up) {
      const { share } = tug;
      tug = null;
      ladle.removeAttribute('data-held');
      slide(0);
      if (up && share > 0.8) pour();
      // A tap shows the way it goes.
      else if (up && share < 0.1 && !calm()) {
        const [spoon, words] = ladle.children;
        spoon.animate([{ translate: '0' }, { translate: '40% 0', offset: 0.55, easing: 'ease-in-out' }, { translate: '0' }], 700);
        words.animate([{ opacity: 1 }, { opacity: 0, offset: 0.15 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], 700);
      }
    },
  });
  ladle.addEventListener('click', event => { if (event.detail === 0) pour(); });

  function paint() {
    if (!act || !plan) return;
    const laid = tray();
    pieces.forEach(({ node, art }, n) => {
      const [at, turn, gone] = [where(n), turnOf(n), act.gone.includes(n)];
      const scale = at < BENCH || lifted === n ? 1 : plan.small;
      const [x, y] = at < BENCH ? plan.spot(at) : plan.rest(n);
      const edges = [0, 1, 2, 3].map(side => edgeOf(act.shards[n], turn, side));
      const size = plan.cell * 1.44;
      const face = `${edges.join('')} ${gone}`;
      Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${at < BENCH ? plan.cell : plan.reach}px`, height: `${at < BENCH ? plan.cell : plan.reach}px`, zIndex: lifted === n ? 5 : at < BENCH ? 2 : 1 });
      art.style.width = art.style.height = `${size}px`;
      art.style.scale = scale;
      if (pieces[n].drawn !== face) { pieces[n].drawn = face; paintShard(art, size, n, edges, gone); }
      node.toggleAttribute('data-gone', gone);
      node.toggleAttribute('data-tell', act.tell === n);
      node.toggleAttribute('data-laid', at < BENCH);
      node.disabled = gone;
      setAttr(node, 'aria-label', gone ? `Shard ${n + 1} is still missing` : `Shard ${n + 1}, ${at < BENCH ? `in place ${at + 1}` : 'on the bench'}. ${['Top', 'Right', 'Bottom', 'Left'].map((side, i) => `${side} ${EDGE_NAMES[edges[i]]}`).join(', ')}.`);
    });
    const good = SEAMS.map(([a, b]) => {
      if (!laid[a] || !laid[b]) return 0;
      const across = b - a === 1;
      return Number(seamFits(edgeOf(act.shards[laid[a][0]], laid[a][1], across ? 1 : 2), edgeOf(act.shards[laid[b][0]], laid[b][1], across ? 3 : 0)));
    });
    const key = good.join('');
    if (key !== matched) {
      // A seam that goes home clicks.
      if (good.some((fits, n) => fits && matched[n] !== '1') && matched) buzz([6, 24, 14]);
      matched = key;
      all('.ne-seam').forEach((node, n) => node.toggleAttribute('data-fits', Boolean(good[n])));
    }
    const ready = full() && !act.jam;
    ladle.disabled = !ready;
    root.toggleAttribute('data-ready', ready);
    root.toggleAttribute('data-whole', key === '1111111');
    root.toggleAttribute('data-jam', Boolean(act.jam));
    setText(ladle.querySelector('em'), act.jam ? `Cracked. Cooling: ${act.jam}` : ready ? 'Slide to pour' : '');
  }
  return {
    update(next) {
      const before = act;
      act = next;
      if (!pieces.length) pieces = act.shards.map((_, n) => mountShard(n));
      // Not from act.tray: a slow host may still list a shard that has gone back to the bench and been turned there.
      tray().forEach(piece => { if (piece) [, lie[piece[0]]] = piece; });
      if (before && act.jam > before.jam) {
        hope.clear();
        shake(root, 9);
        buzz([60, 40, 90]);
        setText(find('.nc-hush'), 'The mould cracked.');
      }
      paint();
    },
    dispose() {
      hope.clear();
      for (const timer of [poured, ...coax]) clearTimeout(timer);
      unkiln();
      root.remove();
    },
  };
}

export const ESCAPE = { shaft, crank, mould };

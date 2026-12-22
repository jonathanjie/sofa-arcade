/**
 * The eagle on Herod's floor. Threads are laid across its tiles in part two, and three cords cross the hall in part one.
 *
 * The board's tiles run left to right on the screen, so it is turned an eighth. Cells are numbered from the top left.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { THREADS, smooth } from './kit.mjs';
import { dice, drawing, mason, mix, once, step, stoneSkin, times } from './palace.mjs';
import { FLOOR, HALL_HEIGHT, STAIR } from './world.mjs';

const { PI, sin, cos, max, min, abs, hypot } = Math;
const TAU = PI * 2;
const TILE = FLOOR.tile;
const EDGE = TILE * 2.5;
const MIDDLE = [FLOOR.x, HALL_HEIGHT, FLOOR.z];
const LID = 12;

/* ----------------------------------------------------------------- pictures */

/** The eagle, painted small. The mosaic takes the colour of each of its stones from this. */
function eagle(pen, size) {
  const fill = (colour, draw) => { pen.fillStyle = colour; pen.beginPath(); draw(); pen.closePath(); pen.fill(); };
  const disc = (colour, r) => fill(colour, () => pen.arc(0, 0, r, 0, TAU));
  pen.scale(size / 2, size / 2);
  pen.translate(1, 1);
  pen.fillStyle = '#d3cab4';
  pen.fillRect(-1, -1, 2, 2);
  // Little crosses in the field, as in the palaces of the time.
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) if ((i + j) % 2) fill('#8e8a86', () => pen.rect(i * 0.105 - 0.015, j * 0.105 - 0.015, 0.03, 0.03));
  for (const [colour, r] of [['#3b3034', 0.9], ['#d3cab4', 0.865], ['#6b3a32', 0.83], ['#d8cfb9', 0.76]]) disc(colour, r);
  // A twisted border between the rings.
  for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; fill(k % 2 ? '#b98a4a' : '#e3dac6', () => pen.arc(cos(a) * 0.795, sin(a) * 0.795, 0.034, 0, TAU)); }
  for (const s of [-1, 1]) {
    // Seven long feathers to a wing, in three tones.
    for (let k = 0; k < 7; k++) {
      const [turn, long] = [-0.72 + k * 0.29, 0.68 - k * 0.045];
      const [x, y] = [s * (0.1 + cos(turn) * long), -0.12 + sin(turn) * long];
      fill(['#4b3529', '#6d4a30', '#8f6638'][k % 3], () => { pen.moveTo(s * 0.05, -0.2 + k * 0.03); pen.quadraticCurveTo(s * 0.3, -0.2 + k * 0.05 - 0.09, x, y); pen.quadraticCurveTo(s * 0.28, -0.1 + k * 0.07, s * 0.04, 0.02 + k * 0.025); });
    }
    fill('#a87b40', () => { pen.moveTo(s * 0.05, -0.24); pen.quadraticCurveTo(s * 0.34, -0.4, s * 0.38, -0.2); pen.quadraticCurveTo(s * 0.25, -0.08, s * 0.05, 0.08); });
    // Legs and claws.
    fill('#b98a4a', () => pen.rect(s * 0.1 - 0.025, 0.28, 0.05, 0.16));
    for (const lean of [-1, 0, 1]) fill('#3b2a22', () => { pen.moveTo(s * 0.1 - 0.02, 0.42); pen.lineTo(s * 0.1 + 0.02, 0.42); pen.lineTo(s * 0.1 + lean * 0.07, 0.53); });
  }
  for (let k = -2; k <= 2; k++) fill(k % 2 ? '#6d4a30' : '#4b3529', () => { pen.moveTo(0, 0.2); pen.lineTo(k * 0.09 - 0.05, 0.64); pen.lineTo(k * 0.09 + 0.05, 0.64); });
  fill('#7d5733', () => pen.ellipse(0, 0.06, 0.16, 0.31, 0, 0, TAU));
  for (let j = 0; j < 4; j++) for (let i = -1; i <= 1; i++) fill('#a87b40', () => pen.arc(i * 0.085 + (j % 2) * 0.04, -0.08 + j * 0.1, 0.028, 0, TAU));
  fill('#8f6638', () => pen.ellipse(0.03, -0.36, 0.1, 0.12, 0.3, 0, TAU));
  fill('#d9ae5a', () => { pen.moveTo(0.1, -0.42); pen.quadraticCurveTo(0.25, -0.42, 0.21, -0.28); pen.quadraticCurveTo(0.17, -0.34, 0.09, -0.33); });
  fill('#1c1512', () => pen.arc(0.06, -0.39, 0.022, 0, TAU));
}

/** Small stones set by hand in mortar. Each tile of the board has a dark line of them round its edge, so it can be counted. */
const tesserae = () => drawing(1050, 1050, pen => {
  const [across, wide] = [70, 15];
  const small = document.createElement('canvas');
  small.width = small.height = 280;
  const plan = small.getContext('2d', { willReadFrequently: true });
  eagle(plan, 280);
  const { data } = plan.getImageData(0, 0, 280, 280);
  const roll = dice(29);
  pen.fillStyle = '#2b2830';
  pen.fillRect(0, 0, 1050, 1050);
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
    const at = ((j * 4 + 2) * 280 + i * 4 + 2) * 4;
    const rim = min(i % 14, 13 - i % 14, j % 14, 13 - j % 14) === 0;
    const light = roll(0.82, 1.12) * (rim ? 0.6 : 1);
    pen.fillStyle = `rgb(${[0, 1, 2].map(n => Math.round(data[at + n] * light)).join()})`;
    const corner = (dx, dy) => pen.lineTo((i + dx) * wide + roll(-1.1, 1.1), (j + dy) * wide + roll(-1.1, 1.1));
    pen.beginPath();
    corner(0.08, 0.08); corner(0.92, 0.08); corner(0.92, 0.92); corner(0.08, 0.92);
    pen.fill();
  }
});

const star = (pen, x, y, r, inner = 0.42, points = 5) => {
  pen.beginPath();
  for (let k = 0; k < points * 2; k++) { const [a, q] = [k / points * PI - PI / 2, k % 2 ? r * inner : r]; pen.lineTo(x + cos(a) * q, y + sin(a) * q); }
  pen.closePath();
};
/** What each colour's pegs show. The outline alone tells them apart. */
const SYMBOLS = [
  pen => { star(pen, 0, 4, 78); pen.fill(); },
  pen => { pen.beginPath(); pen.arc(-6, 0, 68, 0.62, TAU - 0.62); pen.bezierCurveTo(-4, -40, -4, 40, 50, 40); pen.fill(); },
  pen => { pen.beginPath(); pen.moveTo(82, 0); pen.bezierCurveTo(40, -62, -20, -52, -42, -8); pen.lineTo(-84, -44); pen.lineTo(-70, 0); pen.lineTo(-84, 44); pen.lineTo(-42, 8); pen.bezierCurveTo(-20, 52, 40, 62, 82, 0); pen.fill(); },
];
/** Each thread's pattern along its length, `t` from 0 to 1 across a tile: bars, beads or diamonds. */
const PATTERNS = [
  (pen, along) => { for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6; const [a, b] = [along(t - 0.045, -32), along(t + 0.05, 32)]; pen.lineWidth = 15; pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.stroke(); } },
  (pen, along) => {
    pen.lineWidth = 9;
    pen.beginPath();
    for (let k = 0; k <= 40; k++) pen.lineTo(...along(k / 40, sin(k / 40 * TAU * 2) * 20));
    pen.stroke();
    for (let k = 0; k < 4; k++) { pen.beginPath(); pen.arc(...along((k + 0.5) / 4, k % 2 ? 19 : -19), 9, 0, TAU); pen.fill(); }
  },
  (pen, along) => { for (let k = 0; k < 4; k++) { const t = (k + 0.5) / 4; pen.beginPath(); pen.lineTo(...along(t - 0.105, 0)); pen.lineTo(...along(t, 31)); pen.lineTo(...along(t + 0.105, 0)); pen.lineTo(...along(t, -31)); pen.closePath(); pen.fill(); } },
];
const INKS = ['#ffe9d8', '#e8f6ff', '#6b3405'];
const [STRAIGHT, BEND, END, PEG, GLOW, KNOT, PIT] = [0, 1, 2, 3, 12, 13, 14];
/** Every sprite the board needs, on one sheet four across: three rows of a thread's straight, bend, end and peg. */
const sheet = () => drawing(1024, 1024, pen => {
  const at = (cell, draw) => { pen.save(); pen.beginPath(); pen.rect(cell % 4 * 256, (cell >> 2) * 256, 256, 256); pen.clip(); pen.translate(cell % 4 * 256, (cell >> 2) * 256); draw(); pen.restore(); };
  pen.lineJoin = pen.lineCap = 'round';
  THREADS.forEach((colour, n) => {
    const thread = (cell, along, end) => at(cell, () => {
      const trace = () => { pen.beginPath(); for (let k = end ? 0 : -1; k <= 25; k++) pen.lineTo(...along(k / 24, 0)); pen.stroke(); };
      for (const [tint, wide] of [['rgba(12,8,14,.55)', 122], ['#1a0f12', 104], [colour, 84]]) { pen.strokeStyle = tint; pen.lineWidth = wide; trace(); }
      pen.strokeStyle = pen.fillStyle = INKS[n];
      pen.lineCap = 'butt';
      pen.save();
      if (end) { pen.beginPath(); pen.rect(0, 0, 150, 256); pen.clip(); }
      PATTERNS[n](pen, along);
      pen.restore();
    });
    // Straight across, round from the left edge to the bottom one, and in from the left to the middle.
    thread(n * 4 + STRAIGHT, (t, out) => [t * 256, 128 + out]);
    thread(n * 4 + BEND, (t, out) => { const a = -PI / 2 + t * PI / 2; return [cos(a) * (128 - out), 256 + sin(a) * (128 - out)]; });
    thread(n * 4 + END, (t, out) => [128 - t * 256, 128 + out], true);
    at(n * 4 + PEG, () => {
      pen.translate(128, 128);
      const disc = (tint, r) => { pen.fillStyle = tint; pen.beginPath(); pen.arc(0, 0, r, 0, TAU); pen.fill(); };
      disc('#160d0c', 126); disc('#8a5a26', 121); disc('#ffd98a', 113); disc('#b87a2c', 107); disc('#1c1218', 98);
      pen.fillStyle = colour;
      SYMBOLS[n](pen);
      pen.lineWidth = 6; pen.strokeStyle = '#fff6e0'; pen.stroke();
    });
  });
  at(GLOW, () => { const fade = pen.createRadialGradient(128, 128, 10, 128, 128, 126); fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.5, 'rgba(255,255,255,.45)'); fade.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = fade; pen.fillRect(0, 0, 256, 256); });
  // A loose end is a coil with a bright ring, because it can be picked up again.
  at(KNOT, () => { for (const [tint, wide, r] of [['#160d10', 30, 70], ['#fff', 18, 70], ['rgba(255,255,255,.7)', 9, 104]]) { pen.strokeStyle = tint; pen.lineWidth = wide; pen.beginPath(); pen.arc(128, 128, r, 0, TAU); pen.stroke(); } });
  at(PIT, () => {
    pen.fillStyle = '#080406'; pen.fillRect(0, 0, 256, 256);
    const fade = pen.createRadialGradient(128, 138, 8, 128, 138, 122);
    fade.addColorStop(0, '#fff2b8'); fade.addColorStop(0.35, '#f0a02a'); fade.addColorStop(1, 'rgba(60,16,4,0)');
    pen.fillStyle = fade; pen.fillRect(0, 0, 256, 256);
  });
});

/* -------------------------------------------------------------------- board */

const cellAt = letter => letter.charCodeAt(0) - 97;
const spot = cell => [(cell % 5 - 2) * TILE, (Math.floor(cell / 5) - 2) * TILE];

/** A stone kerb round the board, and the board itself: a grid of corners for each tile, so each can be shaded alone. */
function boardGeometry() {
  const [position, uv, order] = [[], [], []];
  for (let cell = 0; cell < 25; cell++) {
    const [x, z] = spot(cell);
    const from = position.length / 3;
    for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      const [px, pz] = [x + i * TILE / 2, z + j * TILE / 2];
      position.push(px, 0.03, pz);
      uv.push(px / EDGE / 2 + 0.5, 0.5 - pz / EDGE / 2);
    }
    if (cell !== LID) order.push(from, from + 1, from + 2, from, from + 2, from + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, n) => (n % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(order);
  return geometry;
}
function kerb(detail) {
  const m = mason(detail, () => 1);
  const roll = dice(47);
  for (let side = 0; side < 4; side++) {
    const [c, s] = [cos(side * PI / 2), sin(side * PI / 2)];
    m.within((a, h, d) => { const [x, z] = [a, EDGE + d]; return [x * c + z * s, h, z * c - x * s]; });
    for (let k = 0; k < 6; k++) {
      const [from, to] = [-EDGE + k * EDGE / 3, -EDGE + (k + 1) * EDGE / 3];
      m.block(times(k % 2 ? '#9a6a4c' : '#c9b691', roll(0.85, 1.05)), from + 0.008, 0, 0.004, to - 0.008, 0.05, 0.15, 0.02);
    }
    m.block('#d9a24a', EDGE + 0.004, 0, 0.004, EDGE + 0.15, 0.06, 0.15, 0.02);
  }
  return m.geometry();
}
/** Half of the eagle's breast, hinged on its outer edge. It lies flat until the board is solved. */
function lidGeometry(side) {
  const geometry = new THREE.BoxGeometry(TILE / 2, 0.05, TILE).translate(-side * TILE / 4, 0.0, 0);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + side * TILE / 2) / EDGE / 2 + 0.5, 0.5 - position.getZ(i) / EDGE / 2);
  return geometry;
}

/** Sprites laid on the board, all in one mesh that is written again when a thread moves. */
function createSprites(most) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(most * 12), 3).setUsage(THREE.DynamicDrawUsage);
  const colour = new THREE.BufferAttribute(new Float32Array(most * 16), 4).setUsage(THREE.DynamicDrawUsage);
  const uv = new THREE.BufferAttribute(new Float32Array(most * 8), 2).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', colour);
  geometry.setAttribute('uv', uv);
  geometry.setIndex(Array.from({ length: most }, (_, n) => [0, 1, 2, 0, 2, 3].map(i => n * 4 + i)).flat());
  let count = 0;
  return {
    geometry,
    start() { count = 0; },
    /** `place(u, v)` puts each corner, from -1 to 1 across and up the sprite. */
    add(picture, [r, g, b, a = 1], place) {
      if (count >= most) return;
      const [left, top] = [picture % 4 / 4, 1 - (picture >> 2) / 4];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], n) => {
        const i = count * 4 + n;
        position.setXYZ(i, ...place(u, v));
        colour.setXYZW(i, r, g, b, a);
        uv.setXY(i, left + (0.003 + (u + 1) / 2 * 0.994) / 4, top - (0.003 + (1 - v) / 2 * 0.994) / 4);
      });
      count++;
    },
    finish() {
      geometry.setDrawRange(0, count * 6);
      position.needsUpdate = colour.needsUpdate = uv.needsUpdate = true;
    },
  };
}
/** Quarter turns that bring a sprite's left side to face right, down, left and up. */
const flat = (x, z, size, turn, y) => (u, v) => { const [c, s] = [cos(turn * PI / 2), sin(turn * PI / 2)]; return [x + (u * c + v * s) * size, y, z + (u * s - v * c) * size]; };
const wayOf = (from, to) => ({ '-1': 0, 5: 3, 1: 2, '-5': 1 })[to - from] ?? 0;

/**
 * The board. `view.floor` is `{ p, l, h }`: the pegs in colour pairs, each colour's laid cells and who holds it.
 * Without it the eagle is only decoration. `view.eagle` is true once it has opened for good.
 */
export function createMosaic({ close = false } = {}) {
  const group = new THREE.Group();
  group.position.set(...MIDDLE);
  group.rotation.y = PI / 4;
  const kind = close ? 'close' : 'far';
  const map = once('tesserae', tesserae);
  map.anisotropy = 4;
  const stones = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.62 });
  const board = new THREE.Mesh(boardGeometry(), stones);
  const rim = new THREE.Mesh(once(`kerb ${kind}`, () => kerb(close ? 0.5 : 1)), stoneSkin());
  board.receiveShadow = rim.receiveShadow = true;
  group.add(board, rim);
  const lidStone = new THREE.MeshStandardMaterial({ map, roughness: 0.62 });
  const lids = [-1, 1].map(side => {
    const lid = new THREE.Mesh(once(`lid ${side}`, () => lidGeometry(side)), lidStone);
    lid.position.set(side * TILE / 2, 0.005, 0);
    lid.receiveShadow = true;
    group.add(lid);
    return { lid, side };
  });
  const sprites = createSprites(90);
  const threads = new THREE.Mesh(sprites.geometry, new THREE.MeshBasicMaterial({ map: once('threads', sheet), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
  threads.frustumCulled = false;
  threads.renderOrder = 1;
  group.add(threads);

  const tint = new THREE.Color();
  const colours = THREADS.map(value => new THREE.Color(value));
  const shades = Array.from({ length: 25 }, () => [0.75, 0.75, 0.75]);
  let opened = 0;
  return {
    group,
    update({ floor, eagle: solved = false }, seconds, clock, still) {
      const lines = (floor?.l ?? []).map(line => [...line].map(cellAt));
      const pegs = [...(floor?.p ?? '')].map(cellAt);
      const tied = lines.map((line, n) => line.length > 1 && [0, 1].every(k => [line[0], line.at(-1)].includes(pegs[n * 2 + k])));
      const owner = new Map(lines.flatMap((line, n) => line.map(cell => [cell, n])));
      const done = solved || (tied.length === 3 && tied.every(Boolean) && owner.size === 25);
      opened += (Number(done) - opened) * (still ? 1 : smooth(2.4, seconds));
      const ease = still ? 1 : smooth(8, seconds);
      const pulse = still ? 1 : 0.92 + 0.08 * sin(clock * 2.6);
      const { color } = board.geometry.attributes;
      for (let cell = 0; cell < 25; cell++) {
        const n = owner.get(cell);
        // Bare tiles are ash. A thread wakes them, and tying it off lights them in its own colour.
        if (done) tint.set('#ffd9a0').multiplyScalar(1.7 * pulse);
        else if (!floor) tint.setRGB(0.46, 0.36, 0.27);
        else if (n == null) tint.setRGB(0.36, 0.39, 0.47);
        else tint.copy(colours[n]).lerp(new THREE.Color(1, 1, 1), tied[n] ? 0.18 : 0.6).multiplyScalar(tied[n] ? 1.7 * pulse : 0.8);
        const shown = shades[cell];
        [tint.r, tint.g, tint.b].forEach((value, k) => { shown[k] += (value - shown[k]) * ease; });
        for (let k = 0; k < 4; k++) color.setXYZ(cell * 4 + k, ...shown);
      }
      color.needsUpdate = true;
      lidStone.color.setRGB(...shades[LID]);
      for (const { lid, side } of lids) lid.rotation.z = -side * opened * 2.0;

      sprites.start();
      if (opened > 0.01) {
        sprites.add(PIT, [pulse, pulse, pulse], flat(0, 0, TILE / 2, 0, 0.026));
        sprites.add(GLOW, [1, 0.6, 0.16, 0.6 * opened], flat(0, 0, 1.6, 0, 0.07));
      }
      lines.forEach((line, n) => {
        const bright = tied[n] ? 1.1 * pulse : 0.85;
        const white = [bright, bright, bright];
        if (tied[n]) for (const cell of line) if (cell !== LID || opened <= 0.01) sprites.add(GLOW, [colours[n].r * 1.6, colours[n].g * 1.6, colours[n].b * 1.6, 0.26], flat(...spot(cell), 0.62, 0, 0.036));
        line.forEach((cell, i) => {
          const [x, z] = spot(cell);
          const [before, after] = [line[i - 1], line[i + 1]];
          if ((before == null && after == null) || (cell === LID && opened > 0.01)) return;
          const lay = (picture, turn) => sprites.add(n * 4 + picture, white, flat(x, z, TILE / 2, turn, 0.044));
          if (before == null || after == null) { lay(END, wayOf(cell, before ?? after)); return; }
          const [a, b] = [wayOf(cell, before), wayOf(cell, after)];
          if ((a + b) % 2 === 0) lay(STRAIGHT, a);
          // A bend's picture joins its left side to its bottom one.
          else lay(BEND, (a + 3) % 4 === b ? a : b);
        });
        const loose = line.at(-1);
        if (line.length && !tied[n] && !(line.length === 1 && pegs.includes(loose))) {
          const beat = still ? 1 : 1 + 0.14 * sin(clock * 5);
          sprites.add(KNOT, [colours[n].r * 1.8, colours[n].g * 1.8, colours[n].b * 1.8, floor.h?.[n] == null ? 1 : 0.55], flat(...spot(loose), 0.27 * beat, 0, 0.05));
        }
      });
      // Pegs are bronze buttons on short stems, tipped up to face the viewer.
      pegs.forEach((cell, k) => {
        const [x, z] = spot(cell);
        const n = k >> 1;
        const lit = tied[n] ? 1.15 * pulse : 0.9;
        const lean = (u, v) => [x + u * 0.29, 0.17 + v * 0.29 * 0.86 + 0.09, z + 0.05 - v * 0.29 * 0.5];
        sprites.add(GLOW, [0, 0, 0, 0.75], flat(x, z, 0.42, 0, 0.052));
        sprites.add(n * 4 + PEG, [lit, lit, lit], lean);
      });
      sprites.finish();
    },
  };
}

/* -------------------------------------------------------------------- cords */

const PATHS = [
  [[1.6, 3.9], [1.6, 7.2], [10.6, 7.2], [10.6, 11.3], [14.9, 11.3]],
  [[22, 5.5], [22, 7.3], [12.4, 7.3], [12.4, 11.5], [14.9, 11.5]],
  [[5, 12.2], [5, 13], [12, 13], [14.9, 11.7]],
];
const TREADS = 8;
/** A twisted cord along a path on the floor. It drapes over each step on its way down the stairs. */
function cord(path, position, colour) {
  const run = (STAIR.z1 - STAIR.z0) / TREADS;
  const level = z => (z < STAIR.z0 ? HALL_HEIGHT : z >= STAIR.z1 ? 0 : HALL_HEIGHT * (1 - (Math.floor((z - STAIR.z0) / run) + 0.5) / TREADS));
  const points = [];
  path.slice(1).forEach(([x1, z1], n) => {
    const [x0, z0] = path[n];
    const long = hypot(x1 - x0, z1 - z0);
    const stops = Array.from({ length: Math.ceil(long / 0.13) + 1 }, (_, k, all = Math.ceil(long / 0.13)) => k / all);
    const falls = z0 < STAIR.z0 && z1 > STAIR.z1 ? Array.from({ length: TREADS + 1 }, (_, k) => (STAIR.z0 + run * k - z0) / long).flatMap(t => [t - 0.0001, t + 0.0001]) : [];
    for (const t of [...stops, ...falls].sort((a, b) => a - b)) {
      const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
      points.push([x + 0.02 * sin(x * 5 + z * 3), level(z), z + 0.02 * sin(x * 4 - z * 5)]);
    }
  });
  const side = points.map((point, n) => {
    const [a, b] = [points[max(0, n - 1)], points[min(points.length - 1, n + 1)]];
    const long = hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return [-(b[2] - a[2]) / long * 0.06, (b[0] - a[0]) / long * 0.06];
  });
  const section = [[-1, 0.015], [-0.4, 0.05], [0.4, 0.05], [1, 0.015]];
  for (let n = 1; n < points.length; n++) {
    const falling = abs(points[n][1] - points[n - 1][1]) > 0.01;
    for (let k = 0; k < 3; k++) {
      const at = (i, [across, high]) => [points[i][0] + side[i][0] * across, points[i][1] + high, points[i][2] + side[i][1] * across + (falling ? 0.03 : 0)];
      const [a, b, c, d] = [at(n - 1, section[k]), at(n, section[k]), at(n, section[k + 1]), at(n - 1, section[k + 1])];
      position.push(...a, ...b, ...c, ...a, ...c, ...d);
      const light = (n % 2 ? 1.2 : 0.72) * [0.62, 1.1, 0.8][k];
      for (let i = 0; i < 6; i++) colour.push(light);
    }
  }
}
/** Part one's three cords, from the dial, the abacus and the scales to the press. `view.reports` turns each one gold. */
export function createCords() {
  const [position, light, ends] = [[], [], []];
  for (const path of PATHS) { cord(path, position, light); ends.push(light.length); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  const [brown, gold] = [[0.3, 0.16, 0.08], [1.7, 0.85, 0.12]];
  const shown = [-1, -1, -1];
  return {
    group: mesh,
    update({ reports = [] }, seconds, clock, still) {
      let changed = false;
      const { color } = geometry.attributes;
      shown.forEach((was, n) => {
        const wanted = Number(Boolean(reports[n]));
        const next = was < 0 || still || abs(wanted - was) < 0.005 ? wanted : was + (wanted - was) * smooth(3, seconds);
        if (next === was) return;
        shown[n] = next;
        changed = true;
        const tone = mix(brown, gold, step(0, 1, next));
        for (let i = ends[n - 1] ?? 0; i < ends[n]; i++) color.setXYZ(i, ...times(tone, light[i]));
      });
      if (changed) color.needsUpdate = true;
    },
  };
}

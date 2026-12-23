/**
 * The garden tomb by night, cut with the Dossier's own tools: a limestone face, a rolling stone in its groove, old olives,
 * a dry stone wall and everything the watch keeps there. Nothing here moves by itself except in the wind.
 * Collision lives in maps.mjs and must keep matching.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { dice, drawing, mason, mix, once, skin, step, stoneSkin, times } from '../bethlehem-dossier/palace.mjs';
import { T, amphora, basket, carver, jar, sack, wellHead, wornMaterial } from '../bethlehem-dossier/furniture.mjs';
import { BASKET, BENCH, FIRES, GARDEN, GROWTH, HUT, PLACES, PLACE_IDS, RACK, STONE, WELL } from './maps.mjs';

const { PI, sin, cos, max, min, abs, hypot, floor } = Math;
const TAU = PI * 2;
const [WIDE, DEEP] = GARDEN.size;
/** One block of rock, and how high the ledge stands that a gap must be filled to. */
export const COURSE = 0.21;
/** The rolling stone: its middle, its size, and where it comes to rest. */
export const DISC = Object.freeze({ x: STONE.x, y: 0.82, z: 0.62, r: 0.8, thick: 0.34, rolled: 1.72 });
/** The way in, low enough that anyone must stoop. */
const DOOR = { half: 0.47, high: 1.12 };
const HEWN = { half: 2.25, high: 2.75 };

/* ------------------------------------------------------------------- noise */

const hash = (x, y, z) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
/** Soft noise from 0 to 1 anywhere in space. */
export function soft(x, y = 0, z = 0) {
  const [i, j, k] = [floor(x), floor(y), floor(z)];
  const [u, v, w] = [x - i, y - j, z - k].map(t => t * t * (3 - 2 * t));
  let sum = 0;
  for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) sum += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  return sum;
}
const rough = (x, y, z, layers = 4) => { let [sum, size, all] = [0, 1, 0]; for (let n = 0; n < layers; n++) { sum += soft(x, y, z + n * 17) * size; all += size; size *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; } return sum / all; };

/** A smooth sheet of any shape, with its colour and, where `skip` says so, holes. */
function sheet(across, up, point, tint, { skip, uv = ([x, y]) => [x / 4, y / 4] } = {}) {
  const [position, colour, spots, index] = [[], [], [], []];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) {
    const at = point(i / across, j / up);
    position.push(...at);
    colour.push(...tint(at, i / across, j / up));
    spots.push(...uv(at));
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) {
    if (skip?.((i + 0.5) / across, (j + 0.5) / up)) continue;
    const k = j * (across + 1) + i;
    index.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(spots, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ ground */

const PATHS = [
  [[14, 19], [14, 15.6], [14.3, 12.2], [14, 10.4]], [[14, 10.4], [11.4, 10], [10.6, 8.2], [11.8, 5.4], [13.4, 3], [14.8, 2.6]], [[14, 10.4], [16.6, 9.8], [17.2, 7.4], [15.6, 4.2], [14.8, 2.6]],
  ...['olive', 'rock', 'well', 'thorns'].map(place => [PLACES[place].gap, PLACES[place].trip, PLACES[place].inner, place === 'olive' ? [10.6, 7.4] : place === 'rock' ? [17.2, 7.4] : [14.2, 12]]),
  [[10.6, 5.6], [9.8, 4.6]],
];
/** How far a spot is from the nearest trodden way. */
export function fromPath(x, z) {
  let least = 9;
  for (const path of PATHS) for (let n = 1; n < path.length; n++) {
    const [[ax, az], [bx, bz]] = [path[n - 1], path[n]];
    const [dx, dz] = [bx - ax, bz - az];
    const t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    least = min(least, hypot(x - ax - dx * t, z - az - dz * t));
  }
  return least;
}
const openness = (x, z) => GARDEN.solids.reduce((least, [x0, z0, x1, z1]) => min(least, hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1))), 0.8) / 0.8;
const outside = (x, z) => max(-x, x - WIDE, z - DEEP, 0);
/** The ground beyond the wall falls into the dark at the front, and climbs away in terraces on the far side. */
export function land(x, z) {
  const out = outside(x, z);
  if (!out) return 0.03 * (rough(x * 0.7, z * 0.7, 3, 2) - 0.5);
  const back = max(-x, 0);
  const climb = step(1.4, 8, back) * 2.1 * (0.6 + soft(x * 0.3, z * 0.3, 8));
  const front = max(x - WIDE, z - DEEP, 0);
  return -0.05 - step(0, 1.4, back) * 0.35 + (floor(climb / 0.5) + step(0.5, 1, climb / 0.5 % 1)) * 0.5 - front * front * 0.05 - front * 0.12 + (soft(x, z, 5) - 0.5) * 0.24 * min(1, out);
}
/** Damp earth with grit in it, under a skin of moss and dead leaves. */
const earthLook = (out, fine, broad, stain, scar) => {
  const moss = step(0.5, 0.68, broad * 0.6 + stain * 0.4);
  const tone = 0.52 + (fine - 0.5) * 0.75 + (broad - 0.5) * 0.3;
  const pebble = step(0.4, 0.9, scar);
  out[0] = fine * 0.55 + pebble * 0.7 + moss * 0.15;
  out[1] = tone * (0.98 - moss * 0.24) + pebble * 0.2;
  out[2] = tone * (0.95 + moss * 0.02) + pebble * 0.2;
  out[3] = tone * (0.86 - moss * 0.2) + pebble * 0.2;
  out[4] = 0.98 - pebble * 0.3 - moss * 0.08;
};
function ground(close) {
  const [x0, x1, z0, z1] = [-9.5, 36, -0.8, 27];
  const size = close ? 0.36 : 0.26;
  return sheet(Math.round((x1 - x0) / size), Math.round((z1 - z0) / size), (u, v) => { const [x, z] = [x0 + (x1 - x0) * u, z1 + (z0 - z1) * v]; return [x, land(x, z) - (abs(x - STONE.x) < 3 && z < 1.15 ? 0.3 : 0), z]; }, ([x, , z]) => {
    const wobble = (soft(x * 1.7, z * 1.7, 2) - 0.5) * 0.7;
    const trod = step(1.15, 0.35, fromPath(x, z) + wobble);
    const out = outside(x, z);
    const grass = mix('#5b7565', '#6d7f5f', soft(x * 0.5, z * 0.5, 9));
    const dusk = (0.42 + 0.58 * step(0, 0.9, openness(x, z))) * (0.72 + rough(x * 0.8, z * 0.8, 6, 3) * 0.56) * (1 - step(0.4, x < 0 ? 8.5 : 5, out) * 0.93);
    return times(mix(grass, '#b3a992', trod * 0.9), dusk);
  }, { uv: ([x, , z]) => [x / 4, z / 4] });
}

/* -------------------------------------------------------------- rock face */

const brow = x => 3.3 + 1.9 * Math.exp(-(((x - 13.2) / 6.5) ** 2)) + 1.1 * Math.exp(-(((x - 21) / 3) ** 2)) + (rough(x * 0.6, 1, 4, 3) - 0.5) * 1.5;
const well = (x, h, cx, ch, wide, tall = wide) => Math.exp(-(((x - cx) / wide) ** 2) - ((h - ch) / tall) ** 2);
/** How far the rock stands out at a place on its face. */
function bulk(x, h) {
  // Limestone lies in beds, and each bed breaks into blocks that have slipped by different amounts.
  const bed = h * 1.55 + (rough(x * 0.22, h * 0.2, 2, 2) - 0.5) * 2.2 + 9;
  const [layer, up] = [floor(bed), bed % 1];
  const joint = x / (0.8 + hash(layer, 3, 1) * 1.1) + hash(layer, 7, 2) * 9 + 40;
  const slipped = (hash(floor(joint), layer, 5) - 0.5) * 0.44;
  const ledge = step(0, 0.16, up) * step(1, 0.86, up) * step(0, 0.09, joint % 1) * step(1, 0.92, joint % 1);
  const crack = abs(soft(x * 0.9 + rough(x, h, 1, 2) * 1.6, h * 0.24, 12) - 0.5);
  const lump = (rough(x * 0.42, h * 0.5, 7, 3) - 0.5) * 1.7;
  // Rain has hollowed the rock beside the tomb. Some nights the hollows seem to look back.
  const hollows = 0.62 * well(x, h, 20.35, 2.75, 0.36, 0.42) + 0.6 * well(x, h, 21.75, 2.7, 0.38, 0.4) + 0.42 * well(x, h, 21.05, 1.95, 0.2, 0.3) - 0.3 * well(x, h, 21.05, 3.35, 1.3, 0.35);
  return lump * 0.8 + slipped * ledge + ledge * 0.17 - step(0.045, 0, crack) * 0.34 - hollows + (rough(x * 2.4, h * 2.4, 3, 3) - 0.5) * 0.3 - h * 0.13;
}
const hewn = (x, h) => step(HEWN.half + 0.5, HEWN.half - 0.05, abs(x - STONE.x) + rough(x, h * 2, 31, 2) * 0.3) * step(HEWN.high + 0.45, HEWN.high - 0.1, h + rough(x * 2, h, 23, 2) * 0.2);
function cliff(close) {
  const [x0, x1] = [-8, 36];
  const face = 0.8;
  const across = close ? 190 : 330;
  const up = close ? 34 : 58;
  const place = (u, v) => {
    const x = x0 + (x1 - x0) * u;
    const top = brow(x);
    if (v > face) {
      // Over the brow and back across the hilltop.
      const t = (v - face) / (1 - face);
      const h = top + sin(min(1, t * 3) * PI / 2) * 0.35 + (rough(x * 0.5, t * 6, 44, 3) - 0.5) * 0.9 * t - t * t * 0.8;
      return [x, h, bulk(x, top) * (1 - min(1, t * 2)) * 0.9 - 7.5 * t ** 1.4];
    }
    const h = top * v / face - 0.05;
    const cut = hewn(x, h);
    const free = min(0.62, bulk(x, h));
    return [x, h, free * (1 - cut) - 0.12 * cut];
  };
  return sheet(across, up, place, ([x, h, z], u, v) => {
    if (v > face + 0.02) return times(mix('#4e6354', '#77806f', step(0.5, 0.7, soft(x * 1.4, z * 1.4, 7))), (0.75 + soft(x * 3, z * 3, 1) * 0.4) * (1 - step(-2.5, -7, z) * 0.75));
    const cut = hewn(x, h);
    const [here, about] = [bulk(x, h), (bulk(x - 0.22, h) + bulk(x + 0.22, h) + bulk(x, h - 0.2) + bulk(x, h + 0.2)) / 4];
    const cave = (1 - cut) * min(0.72, max(0, (about - here) * 5)) + 0.5 * (1 - cut) * well(x, h, 20.35, 2.75, 0.4, 0.42) + 0.5 * (1 - cut) * well(x, h, 21.75, 2.7, 0.4, 0.4);
    const wet = step(0.56, 0.72, soft(x * 1.3, h * 0.16, 15)) * 0.34;
    const moss = step(0.58, 0.76, rough(x * 0.9, h * 1.1, 19, 3)) * step(0, 1.6, h) + step(0.9, 0.99, v / face) * 0.8;
    const bare = mix(mix('#98a0b2', '#b3aa9c', rough(x * 0.35, h * 0.5, 27, 2)), '#cbc6bb', cut * 0.55);
    return times(mix(bare, '#4c6350', min(0.75, moss * (1 - cut) * 0.7)), (1 - min(0.85, cave)) * (1 - wet) * (0.42 + 0.58 * step(-0.05, 0.7, h)) * (0.9 + soft(x * 5, h * 5, 3) * 0.2));
  }, { uv: ([x, y, z]) => [x / 4, (y - z) / 4], skip: (u, v) => { const [x, h] = place(u, v); return v < face && abs(x - STONE.x) < DOOR.half + 0.32 && h < DOOR.high + 0.3; } });
}

/** The dressed front round the way in, the groove, and the chamber behind. */
function tomb({ stone }) {
  const roll = dice(33);
  const at = (a, h, d) => [STONE.x + a, h, d];
  stone.within(at);
  const pale = '#c9c4b8';
  // A band of finished stone round the doorway, each block cut to its neighbour.
  const { half, high } = DOOR;
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const wide = k % 2 ? 0.44 : 0.36;
    stone.block(times(pale, roll(0.8, 1)), s > 0 ? half : -half - wide, high * k / 4 + 0.008, -0.55, s > 0 ? half + wide : -half, high * (k + 1) / 4 - 0.008, -0.03 + roll(0, 0.02), 0.018);
  }
  stone.block(times(pale, 1.02), -half - 0.5, high, -0.55, half + 0.5, high + 0.32, 0.02, 0.03);
  stone.block(times(pale, 0.9), -half - 0.62, high + 0.32, -0.4, half + 0.62, high + 0.42, 0.1, 0.03);
  // A plain moulding, and a wreath that the mason began and never finished.
  for (let k = 0; k < 3; k++) stone.block(times(pale, 0.86 - k * 0.06), -1.95, 2.28 + k * 0.1, -0.3, 1.95, 2.36 + k * 0.1, 0.02 + k * 0.05, 0.02);
  for (const s of [-1, 1]) { stone.block(times(pale, 0.9), s * 1.86 - 0.17, 0, -0.3, s * 1.86 + 0.17, 2.26, 0.0, 0.03); stone.block(times(pale, 1), s * 1.86 - 0.23, 2.1, -0.3, s * 1.86 + 0.23, 2.28, 0.06, 0.03); stone.block(times(pale, 0.8), s * 1.86 - 0.24, 0, -0.3, s * 1.86 + 0.24, 0.2, 0.08, 0.03); }
  for (let k = 0; k < 13; k++) { const a = PI * (0.08 + 0.84 * k / 12); stone.block(times(pale, 0.95), cos(a) * 0.52 - 0.05, 1.62 + sin(a) * 0.34 - 0.03, -0.14, cos(a) * 0.52 + 0.05, 1.62 + sin(a) * 0.34 + 0.05, -0.06, 0.02); }
  // Chisel marks across the dressed face.
  for (let k = 0; k < 90; k++) { const [a, h] = [roll(-1.6, 1.6), roll(0.2, 2.2)]; if (abs(a) < half + 0.5 && h < high + 0.5) continue; const long = roll(0.1, 0.24); stone.face(times('#6c7180', roll(0.8, 1.2)), [a, h, -0.082], [a + 0.016, h, -0.082], [a + 0.016 + long * 0.4, h + long, -0.082], [a + long * 0.4, h + long, -0.082]); }
  // A sill to step over, with the rock floor before and behind it.
  stone.block('#8f8a80', -2, -0.2, -0.62, 2, 0.015, 0.32, 0.01);
  stone.block(times(pale, 0.84), -half, 0, -0.34, half, 0.2, -0.02, 0.035);
  // The groove runs both ways past the door, with a kerb to hold the stone up. It slopes, so that shutting is easy and opening is not.
  stone.block('#59606f', -1.95, -0.1, 0.3, 2.95, 0.03, 1.04, 0.01);
  for (let k = 0; k < 9; k++) stone.block(times('#a5a9b2', roll(0.78, 1)), -1.95 + k * 0.545, -0.1, 0.98, -1.95 + (k + 1) * 0.545 - 0.014, 0.2 + roll(-0.015, 0.03), 1.24, 0.04);
  for (let k = 0; k < 9; k++) stone.block(times('#8f94a0', roll(0.7, 0.95)), -1.95 + k * 0.545, -0.1, 0.2, -1.95 + (k + 1) * 0.545 - 0.014, 0.09 + roll(0, 0.02), 0.36, 0.03);
  stone.block('#9aa0ab', 2.93, -0.1, 0.24, 3.2, 0.62, 1.2, 0.05);
  // Inside: walls that keep their tool marks, and a shelf cut along the back.
  const inner = (tint, points) => stone.face(tint, ...points);
  const [w, back, tall] = [1.5, -3.1, 1.75];
  for (let k = 0; k < 8; k++) for (let j = 0; j < 5; j++) {
    const [a0, a1, h0, h1] = [-w + w * k / 4, -w + w * (k + 1) / 4, tall * j / 5, tall * (j + 1) / 5];
    const bump = (a, h) => back + (soft(a * 3 + 9, h * 3, 4) - 0.5) * 0.16;
    inner(times('#b9ad9b', roll(0.72, 0.95)), [[a0, h0, bump(a0, h0)], [a1, h0, bump(a1, h0)], [a1, h1, bump(a1, h1)], [a0, h1, bump(a0, h1)]]);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const [d0, d1] = [back + 2.6 * k / 6, back + 2.6 * (k + 1) / 6]; const wall = [[s * w, 0, d0], [s * w, 0, d1], [s * w, tall, d1], [s * w, tall, d0]]; inner(times('#a89c8b', roll(0.7, 0.9)), s < 0 ? wall.reverse().map((_, n, list) => list[n]) : wall); inner(times('#a89c8b', roll(0.7, 0.9)), s < 0 ? wall.toReversed() : wall.toReversed()); }
  inner('#8b8172', [[-w, 0.0, -0.5], [w, 0.0, -0.5], [w, 0.0, back], [-w, 0.0, back]]);
  inner('#6f675b', [[-w, tall, back], [w, tall, back], [w, tall, -0.5], [-w, tall, -0.5]]);
  for (const s of [-1, 1]) inner('#7d7466', s < 0 ? [[-w, 0, -0.5], [-half, 0, -0.5], [-half, tall, -0.5], [-w, tall, -0.5]].reverse() : [[half, 0, -0.5], [w, 0, -0.5], [w, tall, -0.5], [half, tall, -0.5]].reverse());
  stone.block('#cfc3ae', -w, 0, back, w, 0.5, back + 0.92, 0.04);
  stone.block('#dccfb8', -w, 0.5, back, w, 0.57, back + 0.98, 0.03);
}

/** Linen that kept a shape and has nothing in it: long wrappings sunk along the shelf, and one cloth rolled up by itself. */
function linens() {
  const z = -2.62;
  const y = 0.575;
  const turns = (u, s) => (u * 15 + s * 0.8 + sin(u * 23) * 0.3 + 4) % 1;
  const body = sheet(170, 26, (u, v) => {
    const a = STONE.x - 0.82 + 1.12 * u;
    const s = (v - 0.5) * 2;
    const [wide, high] = [0.27 - 0.07 * step(0.6, 1, u) + 0.02 * sin(u * 9), 0.16 * (1 - 0.35 * sin(u * PI * 1.1)) * (1 - step(0.93, 1, u)) * step(0, 0.06, u)];
    // It has settled in the middle, where a chest would be. Each turn of the strip lies over the last.
    const dome = max(0, 1 - s * s) ** 0.6;
    return [a, y + dome * (high - 0.07 * well(u, s, 0.42, 0, 0.16, 0.5) + 0.02 * turns(u, s)) + 0.006, z + s * wide * (1 + 0.03 * turns(u, s))];
  }, (_, u, v) => { const t = turns(u, (v - 0.5) * 2); return times(mix('#d9cbb0', '#fbf5e6', t), 0.3 + 0.52 * step(0, 0.35, t)); }, { uv: ([x, , d]) => [x, d] });
  const cloth = carver({ detail: 1 });
  // The end of a strip hangs over the edge of the shelf.
  cloth.cloth('#efe7d6', 0.2, 0.44, [STONE.x - 0.36, 0.6, z + 0.46], undefined, { folds: 2, seed: 5, deep: 0.02, ragged: 0.06 });
  cloth.cloth('#e6dcc8', 0.13, 0.3, [STONE.x - 0.02, 0.6, z + 0.455], undefined, { folds: 1.4, seed: 8, deep: 0.018, ragged: 0.1 });
  // The head cloth, rolled and laid apart.
  cloth.nest([STONE.x + 0.62, 0.66, z + 0.16], [0, 0.5, 0], 1, () => {
    for (let k = 0; k < 5; k++) cloth.tube(k % 2 ? '#f6efe0' : '#dfd5c0', 0.092 - k * 0.017, 0.092 - k * 0.017, 0.34 + k * 0.012, [0, 0, 0], [0, 0, PI / 2], 'weave');
    cloth.cloth('#f1e9d8', 0.33, 0.2, [0, 0.03, 0.088], [-0.5, 0, 0], { folds: 1.5, seed: 3, deep: 0.012, ragged: 0.05 });
  });
  return [body, cloth.geometry([], 0.04)];
}

/** The stone itself, standing on its rim. Its middle is the origin and it faces +z. */
function disc(close) {
  const m = mason(close ? 0.8 : 1, () => 1);
  m.within((a, h, d) => [a, h, d]);
  const { r, thick } = DISC;
  const worn = (turn, out) => r * out * (1 + (soft(cos(turn) * 2 + 5, sin(turn) * 2 + 5, 1) - 0.5) * 0.05);
  const face = (list, sides) => { for (let k = 1; k < list.length; k++) m.sheet(u => times('#b4b2ae', (0.8 + soft(cos(u * TAU) * 3 + 9, sin(u * TAU) * 3 + 9, k) * 0.35) * list[k][2]), sides, 1, (u, v) => {
    const [[p, d0], [q, d1]] = [list[k - 1], list[k]];
    const out = p + (q - p) * v;
    return [cos(u * TAU) * worn(u * TAU, out), sin(u * TAU) * worn(u * TAU, out), d0 + (d1 - d0) * v + (out < 0.9 ? (soft(cos(u * TAU) * out * 7 + 20, sin(u * TAU) * out * 7 + 20, 2) - 0.5) * 0.035 : 0)];
  }, true); };
  const h = thick / 2;
  face([[0.96, -h, 0.6], [1, -h * 0.7, 0.7], [1, h * 0.6, 0.85], [0.965, h * 0.95, 1.05], [0.9, h, 1.08], [0.72, h * 0.97, 0.98], [0.5, h * 1.0, 1], [0.27, h * 1.02, 0.96], [0.16, h * 1.02, 0.6], [0.15, h * 0.7, 0.42], [0.001, h * 0.66, 0.36]], close ? 34 : 60);
  // Pecked lines from the hollow to the rim, as a millstone has.
  for (let k = 0; k < 18; k++) { const a = k / 18 * TAU + 0.1; for (let n = 0; n < 5; n++) { const [p, w] = [0.24 + n * 0.12, 0.012]; const [c, s] = [cos(a + n * 0.03), sin(a + n * 0.03)]; m.face('#696a70', [c * p * 1.02 + s * w, s * p * 1.02 - c * w, h * 1.12], [c * (p + 0.07) + s * w, s * (p + 0.07) - c * w, h * 1.12], [c * (p + 0.07) - s * w, s * (p + 0.07) + c * w, h * 1.12], [c * p - s * w, s * p + c * w, h * 1.12]); } }
  return m.geometry();
}

/* ------------------------------------------------------------------ walls */

const HOLE = 0.86;
/** Each side of the garden: from, to, how high it stands, and which gaps it has. */
const SIDES = [
  { from: [0, 0.4], to: [0, DEEP + 0.2], high: 1.3, holes: ['olive', 'well'], axis: 1 },
  { from: [WIDE, 0.4], to: [WIDE, DEEP + 0.2], high: 0.62, holes: ['rock', 'thorns'], axis: 1 },
  { from: [-0.2, DEEP], to: [WIDE + 0.2, DEEP], high: 0.6, holes: ['gate'], axis: 0 },
];
/** The middle of each gap, on the line of the wall. */
export const gapAt = place => { const [x, z] = PLACES[place].gap; return place === 'gate' ? [x, DEEP] : x < WIDE / 2 ? [0, z] : [WIDE, z]; };
function rubble(stone, roll, axis, line, a0, a1, high, seed) {
  const put = (tint, p, h0, d0, q, h1, d1, soften) => (axis ? stone.block(tint, line + d0, h0, p, line + d1, h1, q, soften) : stone.block(tint, p, h0, line + d0, q, h1, line + d1, soften));
  for (let h = -0.12, row = 0; h < high; row++) {
    const tall = roll(0.15, 0.24) * (row ? 1 : 1.35);
    for (let a = a0 - (row % 2 ? roll(0, 0.2) : 0); a < a1;) {
      const long = min(roll(0.24, 0.56), a1 - a + 0.02);
      // Weather and goats have had the top courses.
      const sag = (soft(a * 0.55, seed, 3) - 0.35) * 0.75;
      if (h + tall < high - sag * 0.8 && long > 0.08) {
        const tint = times(mix('#8e95a5', soft(a * 2, h * 4, seed) > 0.62 ? '#6b7d68' : '#a39c90', roll(0, 0.75)), roll(0.62, 1.04) * (0.6 + 0.4 * step(-0.1, 0.45, h)));
        put(tint, max(a0, a) + 0.012, h, -0.22 + roll(-0.04, 0.05), max(a0, a) + long - 0.012, h + tall - 0.012 + roll(-0.02, 0.025), 0.22 + roll(-0.05, 0.05), 0.045);
      }
      a += long;
    }
    h += tall;
  }
}
/** A lump of rock with flat faces where it split. */
function broken(n, close) {
  const lump = new THREE.SphereGeometry(1, close ? 9 : 15, close ? 6 : 10);
  const roll = dice(n + 300);
  const cuts = Array.from({ length: 9 }, () => { const [turn, up] = [roll(0, TAU), roll(-1, 1)]; const flat = Math.sqrt(1 - up * up); return [cos(turn) * flat, up, sin(turn) * flat, roll(0.62, 0.86)]; });
  const { position } = lump.attributes;
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)];
    const reach = cuts.reduce((least, [x, y, z, far]) => { const along = at[0] * x + at[1] * y + at[2] * z; return along > 0.01 ? min(least, far / along) : least; }, 1);
    position.setXYZ(i, at[0] * reach, at[1] * reach, at[2] * reach);
  }
  lump.computeVertexNormals();
  return lump;
}
function walls({ stone }, props, close) {
  stone.within((a, h, d) => [a, h, d]);
  const roll = dice(71);
  SIDES.forEach(({ from, to, high, holes, axis }, n) => {
    const line = from[1 - axis];
    const stops = holes.map(place => gapAt(place)[axis]).sort((a, b) => a - b);
    let start = from[axis];
    for (const stop of [...stops, null]) {
      const end = stop === null ? to[axis] : stop - HOLE;
      rubble(stone, roll, axis, line, start, end, high, n * 7 + 1);
      start = (stop ?? 0) + HOLE;
    }
  });
  // What has fallen lies at the foot of the wall and of the rock.
  const lumps = [0, 1, 2, 3].map(n => broken(n, close));
  for (let k = 0; k < 150; k++) {
    const side = k % 5;
    const t = roll();
    const [x, z] = side === 0 ? [roll(0.3, 0.75), t * DEEP] : side === 1 ? [WIDE - roll(0.3, 0.7), t * DEEP] : side === 2 ? [t * WIDE, DEEP - roll(0.3, 0.7)] : [t * WIDE, roll(0.55, 1.35)];
    if (side > 2 && abs(x - STONE.x) < 3.4) continue;
    if (PLACE_IDS.some(place => hypot(gapAt(place)[0] - x, gapAt(place)[1] - z) < 1.1)) continue;
    const size = roll(0.06, 0.2) * (side > 2 ? 1.25 : 1);
    props.add(lumps[k % 4].clone(), ['#8d93a2', '#9a978f', '#747b8c'][k % 3], [x, size * 0.25, z], [roll(-0.4, 0.4), k * 1.7, roll(-0.4, 0.4)], 'stone', [size * 1.25, size * roll(0.7, 1), size]);
  }
}
/** What stands in a gap that nobody has to fill tonight. */
function patch(place) {
  const stone = mason(0.8, () => 1);
  stone.within((a, h, d) => [a, h, d]);
  const [x, z] = gapAt(place);
  const axis = place === 'gate' ? 0 : 1;
  const mid = axis ? z : x;
  rubble(stone, dice(90 + place.length), axis, axis ? x : z, mid - HOLE, mid + HOLE, x === 0 ? 1.05 : 0.55, 5);
  return stone.geometry();
}

/* ------------------------------------------------------------ olive trees */

/** A spray of olive leaves: silver beneath, dark above. */
const sprayPicture = () => drawing(256, 256, pen => {
  const roll = dice(12);
  pen.lineCap = 'round';
  const leaf = (x, y, turn, long, tint) => {
    pen.save(); pen.translate(x, y); pen.rotate(turn);
    pen.fillStyle = tint; pen.beginPath(); pen.moveTo(0, 0); pen.quadraticCurveTo(long * 0.45, -long * 0.17, long, 0); pen.quadraticCurveTo(long * 0.45, long * 0.17, 0, 0); pen.fill();
    pen.strokeStyle = 'rgba(235,245,225,.55)'; pen.lineWidth = 1.3; pen.beginPath(); pen.moveTo(2, 0); pen.lineTo(long * 0.9, 0); pen.stroke();
    pen.restore();
  };
  for (let twig = 0; twig < 7; twig++) {
    const lean = -PI / 2 + (twig - 3) * 0.44 + roll(-0.1, 0.1);
    const long = roll(92, 122);
    const [x, y] = [128 + (twig - 3) * 7, 196 - abs(twig - 3) * 8];
    const at = t => [x + cos(lean) * long * t, y + sin(lean) * long * t + t * t * 14];
    pen.strokeStyle = '#6a5a48'; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(...at(0.6), ...at(1)); pen.stroke();
    for (let n = 0; n < 11; n++) for (const side of [-1, 1]) leaf(...at((n + 0.6) / 11), lean + side * roll(0.45, 0.95), roll(27, 42), ['#d9e2d2', '#a9b9a0', '#8ba187', '#c3cfbd', '#738b74'][floor(roll(0, 5))]);
  }
});
/** Cards of leaves in clumps round the ends of the boughs. Their normals point out of the crown, so it is lit as one soft mass. */
function crown(list, close) {
  const [position, normal, colour, uv] = [[], [], [], []];
  const [a, b, c, n, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { x, z, y = 0, size, seed, many = 1 } of list) {
    const roll = dice(seed * 37 + 5);
    const clumps = Array.from({ length: 11 }, (_, k) => { const [turn, out] = [k * 2.4 + roll(-0.3, 0.3), 0.25 + 0.72 * ((k + 0.5) / 11) ** 0.6]; return [cos(turn) * out * 1.12, 2.02 + (1 - out) * 0.62 + roll(-0.16, 0.2), sin(turn) * out * 1.12, roll(0.36, 0.52)]; });
    const count = Math.round((close ? 26 : 34) * many);
    for (const [cx, cy, cz, r] of clumps) for (let k = 0; k < count; k++) {
      const [turn, tilt, out] = [roll(0, TAU), Math.acos(roll(-0.75, 1)), r * roll(0.35, 1) ** 0.5];
      n.set(sin(tilt) * cos(turn), cos(tilt), sin(tilt) * sin(turn));
      const at = [x + (cx + n.x * out) * size, y + (cy + n.y * out * 0.8) * size, z + (cz + n.z * out) * size];
      const half = roll(0.17, 0.27) * size;
      a.set(roll(-1, 1), roll(-0.4, 0.9), roll(-1, 1)).normalize();
      b.crossVectors(a, n).normalize().multiplyScalar(half);
      c.crossVectors(n, b).normalize().multiplyScalar(half);
      if (roll() > 0.5) c.lerp(n.clone().multiplyScalar(half), 0.6);
      up.set((cx * 0.6 + n.x) * 1, (cy - 1.9) * 0.8 + n.y + 0.25, (cz * 0.6 + n.z) * 1).normalize();
      const shade = (0.4 + 0.6 * step(0.3, 1, out / r)) * (0.55 + 0.45 * step(1.6, 2.6, cy + n.y * out)) * roll(0.78, 1.12);
      const tint = times(mix('#a9b685', '#d6d8bd', roll(0, 0.8)), shade);
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        position.push(at[0] + b.x * s + c.x * t, at[1] + b.y * s + c.y * t, at[2] + b.z * s + c.z * t);
        normal.push(up.x, up.y, up.z);
        colour.push(...tint);
        uv.push((s + 1) / 2, (t + 1) / 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, width] of [['position', position, 3], ['normal', normal, 3], ['color', colour, 3], ['uv', uv, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, width));
  return geometry;
}
/** An old olive: roots like knuckles, a trunk of several strands wrung round each other, a hollow, and crooked boughs. */
function trunk(props, { x, z, y = 0, size, seed, r = 0.35 }) {
  const roll = dice(seed * 91 + 3);
  props.nest([x, y, z], [0, seed * 1.3, 0], size, () => {
    const thick = r / size * 0.62;
    const strands = 5;
    for (let k = 0; k < strands; k++) {
      const start = k / strands * TAU;
      const spin = t => start + t * 2.1 + sin(t * 5 + k) * 0.25;
      const reach = t => thick * (1.05 - 0.75 * sin(min(1, t * 1.25) * PI / 2) + 0.35 * max(0, t - 0.62));
      const at = t => [cos(spin(t)) * reach(t) + 0.12 * sin(t * 4 + seed), 1.32 * t, sin(spin(t)) * reach(t) + 0.1 * sin(t * 3 + seed * 2)];
      props.limb(['#7d7466', '#8d8475', '#6f675b'][k % 3], [[cos(start - 0.5) * thick * 2.6, -0.06, sin(start - 0.5) * thick * 2.6], [cos(start - 0.2) * thick * 1.6, 0.06, sin(start - 0.2) * thick * 1.6], at(0.16), at(0.4), at(0.65), at(0.85), at(1)], t => thick * (0.62 - 0.2 * t) * (1 + 0.16 * sin(t * 19 + k * 2)) * (t < 0.08 ? 0.5 + t * 6 : 1), { rings: 26, band: 'wood' });
      const [bx, by, bz] = at(1);
      const [turn, out] = [start + 1.7 + roll(-0.3, 0.3), roll(0.62, 0.95)];
      const elbow = [bx + cos(turn) * out * 0.45, by + roll(0.16, 0.36), bz + sin(turn) * out * 0.45];
      const tip = [bx + cos(turn + 0.35) * out, by + roll(0.55, 0.9), bz + sin(turn + 0.35) * out];
      props.limb('#7a7264', [[bx, by - 0.05, bz], elbow, tip], t => thick * 0.4 * (1 - t * 0.72), { rings: 9, band: 'wood' });
      for (const s of [-0.7, 0.6]) props.limb('#6d6558', [elbow, [elbow[0] + cos(turn + s) * 0.24, elbow[1] + 0.2, elbow[2] + sin(turn + s) * 0.24], [elbow[0] + cos(turn + s * 1.5) * 0.48, elbow[1] + roll(0.3, 0.52), elbow[2] + sin(turn + s * 1.5) * 0.48]], t => thick * 0.2 * (1 - t * 0.7), { rings: 6, band: 'wood' });
    }
    // The hollow, and a wen or two.
    props.ball('#0c0b0d', thick * 0.55, [cos(PI / 4 - seed * -1.3) * thick * 0.72, 0.5, sin(PI / 4 - seed * -1.3) * thick * 0.72], [0.9, 1.5, 0.9]);
    for (let k = 0; k < 3; k++) props.ball('#857c6d', thick * roll(0.3, 0.46), [cos(k * 2.3 + seed) * thick * 0.9, roll(0.3, 1), sin(k * 2.3 + seed) * thick * 0.9], [1, 0.8, 1], 'wood');
  });
}
/** The four that stand where people walk, by their place in GROWTH. */
export const TREES = GROWTH.filter(({ kind }) => kind === 'tree').map(({ x, z, r }, n) => ({ x, z, r, size: [1.02, 1, 0.86, 0.84][n], seed: n + 1 }));
const FAR_TREES = [[-2.4, 3.2, 1.2], [-3.4, 8.4, 1.25], [-2.2, 11.4, 0.95], [-5.2, 5.4, 1.4], [-4.2, 14.8, 1.2], [-6.6, 11, 1.3], [-1.9, 18, 1], [-6.2, 0.6, 1.4], [-7, 16.4, 1.3]].map(([x, z, size], n) => ({ x, z, y: land(x, z) - 0.05, size, seed: n + 11, r: 0.36, many: 0.62 }));
const HILL_TREES = [[3.6, -3.1, 0.95], [9.6, -4.4, 0.9], [17.6, -3.6, 1], [26.2, -3, 0.95], [30, -4.4, 1.05]].map(([x, z, size], n) => ({ x, z, y: brow(x) + 0.05, size, seed: n + 31, r: 0.3, many: 0.6 }));

/* ----------------------------------------------------------------- thorns */

function thorns(props, { x, z, r }, seed, close) {
  const roll = dice(seed * 53);
  const canes = Math.round((close ? 11 : 17) * (0.6 + r));
  for (let k = 0; k < canes; k++) {
    const [turn, reach, high] = [roll(0, TAU), r * roll(0.75, 1.5), r * roll(0.75, 1.5)];
    const [sx, sz] = [x + roll(-0.4, 0.4) * r, z + roll(-0.4, 0.4) * r];
    const at = t => [sx + cos(turn + t * 0.9) * reach * t, 0.02 + sin(t * PI * 0.88) * high + roll(-0.02, 0.02), sz + sin(turn + t * 0.9) * reach * t];
    const points = [0, 0.18, 0.4, 0.62, 0.82, 1].map(at);
    props.limb(['#5d4a44', '#6f5b4e', '#4b3d3d'][k % 3], points, t => 0.028 * (1 - t * 0.62), { rings: 14, band: 'wood' });
    for (let n = 1; n < (close ? 7 : 11); n++) {
      const t = n / (close ? 7 : 11);
      const i = min(4, floor(t * 5));
      const [p, q, f] = [points[i], points[i + 1], t * 5 - i];
      const base = p.map((value, m) => value + (q[m] - value) * f);
      const way = roll(0, TAU);
      props.add(new THREE.ConeGeometry(0.014, roll(0.1, 0.17), 4).translate(0, 0.06, 0), '#b7a58c', base, [cos(way) * 1.3, 0, sin(way) * 1.3], 'plain', undefined, 0.9);
    }
  }
  for (let k = 0; k < 9; k++) props.ball(['#4d5b45', '#5e6a4d'][k % 2], roll(0.04, 0.075), [x + roll(-1, 1) * r, roll(0.15, 0.9) * r, z + roll(-1, 1) * r], [1.3, 0.5, 1]);
}

/* ------------------------------------------------------- the crew's things */

const fromBox = ([x0, z0, x1, z1]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, wide: x1 - x0, deep: z1 - z0 });
/** Where small lamps burn all night, as [x, y, z]. */
export const LAMPS = Object.freeze([[14.55, 1.02, 9.12], [10.55, 0.93, 3.3], [11.86, 0.78, 0.62], [16.55, 0.78, 0.98]]);
/** The brazier that torches are lit at. */
export const BRAZIER = Object.freeze([14, 0.72, 9.0]);

function hut(props, close) {
  const { x, z, wide, deep } = fromBox(HUT);
  const roll = dice(8);
  const [w, d] = [wide / 2 - 0.05, deep / 2 - 0.08];
  props.nest([x, 0, z], [0, 0, 0], 1, () => {
    // Four crooked poles, wattle on three sides, and black goat hair cloth over the top.
    for (const [px, pz, h] of [[-w, d, 1.42], [w, d, 1.42], [-w, -d, 1.08], [w, -d, 1.08]]) { props.limb('#7f6a50', [[px, -0.05, pz], [px + roll(-0.04, 0.04), h * 0.5, pz], [px, h, pz]], t => 0.05 - t * 0.012, { rings: 6, band: 'wood' }); for (let n = 0; n < 3; n++) props.ring(T.rope, 0.05, 0.012, [px, h - 0.06 - n * 0.028, pz], [PI / 2, 0, 0]); }
    props.rod('#7f6a50', [-w - 0.1, 1.4, d], [w + 0.1, 1.42, d], 0.04);
    props.rod('#7f6a50', [-w - 0.1, 1.06, -d], [w + 0.1, 1.06, -d], 0.04);
    const wattle = (from, to, high) => {
      const posts = Math.round(hypot(to[0] - from[0], to[1] - from[1]) / 0.24);
      const at = (t, y, out = 0) => [from[0] + (to[0] - from[0]) * t + out * (from[0] === to[0]), y, from[1] + (to[1] - from[1]) * t + out * (from[1] === to[1])];
      for (let k = 0; k <= posts; k++) props.rod('#6b563f', at(k / posts, 0), at(k / posts, high + roll(-0.05, 0.05)), 0.018);
      for (let row = 0; row < (close ? 6 : 9); row++) props.limb(row % 3 ? '#8a6f4c' : '#6f5639', Array.from({ length: posts + 1 }, (_, k) => at(k / posts, 0.06 + row * high / (close ? 6 : 9), ((k + row) % 2 ? 1 : -1) * 0.022)), () => (close ? 0.028 : 0.02), { rings: posts * 3 });
    };
    wattle([-w, -d], [w, -d], 0.98);
    wattle([-w, -d], [-w, d], 0.98);
    wattle([w, -d], [w, d * 0.35], 0.92);
    // Reeds under the cloth stick out all round.
    for (let k = 0; k < (close ? 34 : 60); k++) { const t = -w - 0.14 + (wide + 0.24) * k / (close ? 34 : 60); props.rod(k % 3 ? '#a08a5c' : '#c0a970', [t, 0.93 + roll(0, 0.02), -d - roll(0.12, 0.34)], [t + roll(-0.05, 0.05), 1.38 + roll(0, 0.02), d + roll(0.16, 0.36)], 0.018); }
    const roof = sheet(26, 16, (u, v) => { const [a, b] = [-w - 0.06 + (wide + 0.02) * u, d + 0.12 - (deep + 0.1) * v]; return [a, 1.5 - 0.36 * v - 0.075 * sin(u * PI * 3) ** 2 * sin(v * PI) + 0.012 * sin(u * 40), b]; }, () => [1, 1, 1]);
    props.add(roof, '#4b4550', [0, 0, 0], undefined, 'weave', undefined, 1);
    for (const s of [-0.62, 0.08, 0.7]) props.block('#7a4038', 0.12, 0.012, deep + 0.04, [s, 1.33, 0], [0.27, 0, 0], 'weave', 0.004);
    props.cloth('#4b4550', 0.6, 0.72, [-w + 0.26, 1.42, d + 0.1], undefined, { folds: 3, seed: 6, deep: 0.03, ragged: 0.2 });
    // Inside: a mat, a cloak on a peg, spears against the wall, and tomorrow's bread that nobody will want.
    props.block('#6a4a3c', 1, 0.03, 0.6, [-0.35, 0.02, 0.1], [0, 0.1, 0], 'weave', 0.01);
    for (const s of [0, 0.13, 0.24]) { props.rod('#a08259', [w - 0.18 + s * 0.2, 0, d - 0.1 + s * 0.3], [w - 0.08 + s * 0.3, 1.86 - s * 0.4, -0.05 + s], 0.017); props.add(new THREE.ConeGeometry(0.036, 0.2, 5), T.iron, [w - 0.08 + s * 0.3, 1.94 - s * 0.4, -0.08 + s], undefined, 'bronze'); }
    // The counter, with torches in a jar, pitch in a bowl, and the brazier between.
    props.slab('#7d6246', -0.98, 0.4, d - 0.16, -0.32, 0.46, d + 0.2);
    for (const a of [-0.92, -0.4]) props.rod('#5f4a35', [a, 0, d + 0.02], [a, 0.42, d + 0.02], 0.035);
    jar(props, T.clay, 0.13, [-0.74, 0.46, d + 0.02]);
    for (let k = 0; k < 5; k++) { props.rod('#6b4f35', [-0.74 + roll(-0.03, 0.03), 0.56, d + 0.02], [-0.74 + cos(k * 1.3) * 0.2, 1.05, d + 0.02 + sin(k * 1.3) * 0.13], 0.017); props.ball('#2a1f1b', 0.05, [-0.74 + cos(k * 1.3) * 0.2, 1.07, d + 0.02 + sin(k * 1.3) * 0.13], [0.8, 1.4, 0.8], 'weave'); }
    props.turned(T.clayDark, [[0, 0.46], [0.08, 0.46], [0.13, 0.54], [0.11, 0.54], [0, 0.5]], [-0.44, 0, d + 0.06], { crisp: true });
    // One lamp hangs from the front pole.
    props.rod(T.iron, [0.55, 1.36, d + 0.06], [0.55, 1.08, d + 0.1], 0.008);
  });
  const [bx, by, bz] = BRAZIER;
  props.turned(T.iron, [[0.05, 0.4], [0.16, 0.46], [0.25, 0.6], [0.27, 0.7], [0.24, 0.7], [0.2, 0.58]], [bx, 0, bz], { crisp: true });
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.5; props.rod(T.iron, [bx + cos(a) * 0.17, 0.52, bz + sin(a) * 0.17], [bx + cos(a) * 0.27, 0, bz + sin(a) * 0.27], 0.018); }
  for (let k = 0; k < 9; k++) props.ball(k % 3 ? '#2b1c18' : '#c8501c', 0.06, [bx + cos(k * 2.4) * 0.12, by - 0.06 + (k % 2) * 0.03, bz + sin(k * 2.4) * 0.12], undefined, 'plain');
  // Two more stand on stones at either end of the groove.
  for (const [lx, , lz] of LAMPS.slice(2)) for (let k = 0; k < 3; k++) props.ball(['#8d93a2', '#a39c90', '#7b8190'][k], 0.2 - k * 0.03, [lx, 0.1 + k * 0.22, lz], [1.05, 0.72, 1], 'stone', [0, k * 2, 0]);
  for (const [lx, ly, lz] of LAMPS) props.turned(T.clayPale, [[0.02, -0.07], [0.07, -0.05], [0.08, -0.01], [0.04, 0.01]], [lx, ly, lz], { crisp: true });
}

function bench(props) {
  const { x, z, wide, deep } = fromBox(BENCH);
  const roll = dice(21);
  props.nest([x, 0, z], [0, 0, 0], 1, () => {
    props.slab('#8a6c4b', -wide / 2, 0.72, -deep / 2, wide / 2, 0.8, deep / 2);
    props.slab('#6d5339', -wide / 2 + 0.05, 0.3, -deep / 2 + 0.08, wide / 2 - 0.05, 0.35, deep / 2 - 0.08);
    for (const a of [-1, 1]) for (const b of [-1, 1]) props.limb('#6d5339', [[a * (wide / 2 - 0.1), 0, b * (deep / 2 - 0.08)], [a * (wide / 2 - 0.13), 0.4, b * (deep / 2 - 0.1)], [a * (wide / 2 - 0.11), 0.74, b * (deep / 2 - 0.1)]], () => 0.048, { rings: 5, band: 'wood' });
    // Blanks for the seal, the cutter's tools, clay under a damp cloth, chips, and wax in a pan.
    for (const [a, b, h] of [[-0.32, 0.12, 0.13], [-0.52, -0.05, 0.1], [-0.38, -0.22, 0.1]]) { props.tube('#cbbd9f', 0.09, 0.095, h, [a, 0.8 + h / 2, b], undefined, 'stone'); props.ring('#7a6b55', 0.06, 0.008, [a, 0.8 + h, b], [PI / 2, 0, 0]); }
    for (let k = 0; k < 5; k++) { props.rod('#8c5f3b', [-0.05 + k * 0.075, 0.815, 0.24], [-0.03 + k * 0.07, 0.815, 0.12], 0.014); props.rod(T.iron, [-0.03 + k * 0.07, 0.815, 0.12], [-0.02 + k * 0.066, 0.815, -0.02], 0.007); }
    props.ball('#a2674a', 0.17, [0.42, 0.83, -0.12], [1.2, 0.62, 0.9], 'clay');
    props.cloth('#a99f8b', 0.34, 0.2, [0.47, 0.93, -0.06], [-0.85, 0.2, 0], { folds: 2, seed: 2, deep: 0.02 });
    props.turned(T.bronze, [[0, 0.8], [0.1, 0.8], [0.13, 0.86], [0.11, 0.86], [0, 0.83]], [0.42, 0, 0.26], { crisp: true });
    props.tube('#8f1d22', 0.1, 0.1, 0.01, [0.42, 0.845, 0.26]);
    for (let k = 0; k < 14; k++) props.ball('#cbbd9f', roll(0.01, 0.022), [roll(-0.7, 0.2), 0.81, roll(-0.3, 0.36)], undefined, 'stone');
    // A mallet, coils of rope underneath, and a sack.
    props.rod('#9a7750', [-0.86, 0.83, -0.2], [-0.62, 0.83, 0.18], 0.017); props.block('#6d5339', 0.13, 0.11, 0.2, [-0.88, 0.85, -0.24], [0, 0.56, 0], 'wood');
    for (let k = 0; k < 6; k++) props.ring(k % 2 ? T.rope : '#a08250', 0.2 - (k % 2) * 0.02, 0.032, [-0.48, 0.38 + k * 0.05, 0], [PI / 2, 0, 0]);
    for (let k = 0; k < 4; k++) props.ring(k % 2 ? T.rope : '#a08250', 0.17, 0.03, [0.05, 0.38 + k * 0.05, 0.05], [PI / 2, 0, 0]);
    sack(props, T.linen, 0.17, [0.62, 0.02, 0.1], {});
  });
}

function stores(props) {
  // A great flat basket of stones, with a lever and a sledge beside it.
  const { x, z } = fromBox(BASKET);
  const roll = dice(66);
  basket(props, '#a48455', 0.56, 0.42, [x, 0, z], [1.05, 1, 0.72]);
  for (let row = 0; row < 5; row++) props.ring(row % 2 ? '#8a6c42' : '#bd9c66', 0.47 + row * 0.024, 0.022, [x, 0.05 + row * 0.085, z], [PI / 2, 0, 0]);
  for (let k = 0; k < 15; k++) props.ball(['#8d93a2', '#7b8190', '#a39c90'][k % 3], roll(0.08, 0.14), [x + cos(k * 2.4) * 0.09 * (k % 5), 0.42 + (k < 6 ? 0.06 : 0), z + sin(k * 2.4) * 0.06 * (k % 5)], [1.2, 0.75, 1], 'stone');
  props.rod('#8a6a47', [x + 0.68, 0.02, z + 0.5], [x + 0.5, 1.12, z - 0.1], 0.03);
  // The rack that the bells came on: two posts and a rail with empty hooks.
  const rack = fromBox(RACK);
  props.nest([rack.x, 0, rack.z], undefined, 1, () => {
    for (const s of [-0.84, 0.84]) { props.limb('#76603f', [[s, 0, 0], [s * 0.99, 0.5, 0], [s, 1, 0]], () => 0.045, { rings: 5, band: 'wood' }); for (const b of [-0.22, 0.22]) props.rod('#6b563f', [s, 0.36, 0], [s, 0, b], 0.028); }
    for (const y of [0.95, 0.42]) props.rod('#8a7049', [-0.94, y, 0], [0.94, y, 0], 0.035);
    for (let k = 0; k < 5; k++) { const a = -0.64 + k * 0.32; props.ring(T.iron, 0.034, 0.009, [a, 0.885, 0], [0, PI / 2, 0], PI * 1.4); props.block(k % 2 ? '#94402f' : '#3f6476', 0.07, 0.15, 0.012, [a, 0.36, 0.04], [0, 0, 0], 'weave', 0.004); }
    for (let k = 0; k < 4; k++) props.ring(T.rope, 0.13, 0.02, [0.66, 0.86 - k * 0.006, 0.05 + k * 0.02], [0.15, 0, 0]);
  });
}

/** The low gate, off its hinge, and two old posts that mark the way in. */
function gate(props, { stone }) {
  const [x, z] = gapAt('gate');
  for (const s of [-1, 1]) {
    stone.within((a, h, d) => [a, h, d]);
    const px = x + s * (HOLE + 0.42);
    for (let k = 0; k < 4; k++) stone.block(times('#a3a5ad', 0.8 + (k * 7 % 3) * 0.1), px - 0.25 + k % 2 * 0.02, -0.1 + k * 0.32, z - 0.27, px + 0.25 - k % 2 * 0.03, 0.2 + k * 0.32, z + 0.27, 0.05);
    stone.block('#b5b3b4', px - 0.32, 1.17, z - 0.34, px + 0.32, 1.29, z + 0.34, 0.05);
    stone.block('#a3a5ad', px - 0.15, 1.29, z - 0.15, px + 0.15, 1.47, z + 0.15, 0.07);
  }
  props.nest([x + HOLE + 0.72, 0.02, z + 0.42], [-0.42, 0.55, 0.04], 1, () => {
    for (let k = 0; k < 5; k++) props.slab(k % 2 ? '#6d5339' : '#7d6246', k * 0.27, 0.05 + (k % 3) * 0.03, 0, k * 0.27 + 0.17, 0.95 - (k * 5 % 3) * 0.06, 0.045);
    for (const y of [0.24, 0.72]) props.slab('#5f4a35', -0.04, y, 0.045, 1.3, y + 0.1, 0.09);
    props.rod('#5f4a35', [0.05, 0.2, 0.09], [1.2, 0.85, 0.09], 0.035);
  });
}

function firePit({ stone }, props, { x, z }, n) {
  const roll = dice(120 + n);
  stone.within((a, h, d) => [a, h, d]);
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + n; props.ball(['#7f8698', '#6b7284', '#8d8a88'][k % 3], roll(0.1, 0.14), [x + cos(a) * 0.36, 0.04, z + sin(a) * 0.36], [1.15, 0.85, 1], 'stone'); }
  props.turned('#1b1719', [[0.34, 0.012], [0.2, 0.03], [0, 0.035]], [x, 0, z], { crisp: true });
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + n * 0.7; props.limb(['#5d4634', '#4a372a', '#6d5540'][k % 3], [[x + cos(a) * 0.3, 0.03, z + sin(a) * 0.3], [x + cos(a) * 0.15, 0.24, z + sin(a) * 0.15], [x - cos(a) * 0.05, 0.46, z - sin(a) * 0.05]], t => 0.036 - t * 0.012, { rings: 5, band: 'wood' }); }
  for (let k = 0; k < 5; k++) props.tube('#5d4634', 0.034, 0.04, 0.5, [x + 0.62 + (k % 2) * 0.03, 0.04 + floor(k / 3) * 0.07, z - 0.34 + (k % 3) * 0.085], [0, 0.1 * k - 0.2, PI / 2], 'wood');
}

/* ------------------------------------------------------------- the posts */

/** Turned square to the viewer, which is the way both screens look. */
export const POST_TURN = PI / 4;
export const POST = Object.freeze({ half: 0.24, high: 1.18 });
/** The picture on each post, cut into the stone. */
const DRAW = {
  olive: 'M50 92C50 70 46 52 52 14M50 78 26 66M50 60 76 48M50 44 28 30M51 30 72 18M26 66C16 60 16 50 20 46 30 50 30 58 26 66ZM76 48C86 42 88 32 84 26 74 30 72 40 76 48ZM28 30C18 26 16 16 20 10 30 14 32 22 28 30ZM72 18C80 14 82 8 80 2 72 4 70 12 72 18Z',
  rock: 'M10 84 18 50 40 26 62 20 84 44 92 84ZM40 26 48 52 34 84M48 52 84 44M62 20 66 48',
  well: 'M20 52H80V86H20ZM20 68H80M40 52V68M60 52V68M34 68V86M54 68V86M70 68V86M26 52V18M74 52V18M18 18H82M50 18V34M42 34H58L55 46H45Z',
  thorns: 'M10 78C30 20 70 20 90 78M18 50C40 74 62 74 84 46M22 58 10 48M34 38 28 22M50 32V14M66 38 74 22M78 58 92 50M38 66 32 82M62 66 68 82',
  gate: 'M18 90V24H34V90M66 90V24H82V90M12 24H40M60 24H88M34 44H66M34 78H66M42 44V78M50 44V78M58 44V78',
};
const carvingPicture = place => drawing(128, 160, pen => {
  pen.save();
  pen.translate(14, 26);
  const path = new Path2D(DRAW[place]);
  Object.assign(pen, { lineCap: 'round', lineJoin: 'round' });
  for (const [shift, tint, wide] of [[2.4, 'rgba(240,244,255,.75)', 9], [0, '#10131c', 9.5]]) { pen.save(); pen.translate(shift, shift); pen.strokeStyle = tint; pen.lineWidth = wide; pen.stroke(path); pen.restore(); }
  pen.restore();
});
function posts({ stone }, props) {
  const roll = dice(14);
  for (const place of PLACE_IDS) {
    const [x, z] = PLACES[place].post;
    const { half, high } = POST;
    const [c, s] = [Math.SQRT1_2, Math.SQRT1_2];
    stone.within((a, h, d) => [x + a * c + d * s, h, z - a * s + d * c]);
    stone.block(times('#8c92a1', roll(0.8, 0.95)), -half - 0.09, -0.1, -half - 0.09, half + 0.09, 0.12, half + 0.09, 0.05);
    stone.block('#b9bdc6', -half, 0.1, -half, half, high, half, 0.05);
    stone.block('#9aa0ae', -half - 0.05, high, -half - 0.05, half + 0.05, high + 0.1, half + 0.05, 0.04);
    stone.block('#aeb3be', -half + 0.07, high + 0.1, -half + 0.07, half - 0.07, high + 0.2, half - 0.07, 0.06);
    // An arm for a bell, on the side away from the wall.
    const [bx, bz] = BELL_AT[place];
    props.rod('#76603f', [x, high - 0.05, z], [bx, BELL_HIGH + 0.1, bz], 0.03);
    props.rod('#6b563f', [x, high - 0.4, z], [x + (bx - x) * 0.6, BELL_HIGH + 0.06, z + (bz - z) * 0.6], 0.02);
    props.ring(T.iron, 0.04, 0.011, [bx, BELL_HIGH + 0.05, bz], [0, 0.6, 0]);
  }
}
/** Bells hang beside their posts at this height, to the side that the path is on, so that they never hide the picture. */
export const BELL_HIGH = 1.32;
export const BELL_AT = Object.freeze(Object.fromEntries(PLACE_IDS.map(place => { const { post: [x, z], trip } = PLACES[place]; const side = trip[0] - x - (trip[1] - z) < 0 ? -0.44 : 0.44; return [place, [x + side, z - side]]; })));
/** The line across one path: from the post to a stake, with shells and bits of tin on it. */
function bellLine(place, close) {
  const part = carver({ detail: close ? 0.3 : 0.7 });
  const { post: [x, z], trip: [tx, tz] } = PLACES[place];
  const far = hypot(tx - x, tz - z);
  const [ex, ez] = [tx + (tx - x) / far * 0.85, tz + (tz - z) / far * 0.85];
  part.limb('#76603f', [[ex, 0, ez], [ex + 0.02, 0.35, ez], [ex, 0.68, ez]], () => 0.035, { rings: 5, band: 'wood' });
  const at = t => [x + (ex - x) * t, 0.6 - 0.22 * sin(t * PI) + 0.02, z + (ez - z) * t];
  part.limb(T.rope, [0, 0.25, 0.5, 0.75, 1].map(at), () => 0.014, { rings: 12 });
  for (let k = 1; k < 8; k++) { const [px, py, pz] = at(k / 8); part.rod(T.rope, [px, py, pz], [px, py - 0.07, pz], 0.006); part.block(k % 2 ? T.brass : '#e4dccb', 0.045, 0.06, 0.012, [px, py - 0.1, pz], [0, k, 0], k % 2 ? 'bronze' : 'plain', 0.006); }
  return part.geometry([], 0.04);
}

/* --------------------------------------------------------- moving things */

/** Rough stone in `size` courses, each scored, so that its height can be counted. */
export const rockShape = (size, close) => once(`garden rock ${size} ${close}`, () => {
  const stone = mason(0.8, (x, y) => 0.6 + 0.4 * step(0, 0.3, y));
  const roll = dice(size * 13);
  for (let k = 0; k < size; k++) {
    const [w, d, turn] = [roll(0.4, 0.44), roll(0.27, 0.31), roll(-0.07, 0.07)];
    stone.within((a, h, z) => [a * cos(turn) + z * sin(turn), h, z * cos(turn) - a * sin(turn)]);
    stone.block(times(['#a9a8a8', '#989dab', '#b3aca0', '#8f95a4'][(k + size) % 4], roll(0.9, 1.05)), -w, k * COURSE + 0.006, -d, w, (k + 1) * COURSE - 0.006, d, 0.055, true);
    // A pale chalk tick for each course.
    if (!close || size > 0) stone.face('#eef1f8', [w - 0.2, k * COURSE + COURSE * 0.42, d + 0.004], [w - 0.07, k * COURSE + COURSE * 0.42, d + 0.004], [w - 0.07, k * COURSE + COURSE * 0.6, d + 0.004], [w - 0.2, k * COURSE + COURSE * 0.6, d + 0.004]);
  }
  return stone.geometry();
});
/** One course of the stone piers that show how high a gap must be filled. */
const pierShape = () => { const stone = mason(0.8, () => 1); stone.within((a, h, d) => [a, h, d]); stone.block('#c3c2c2', -0.17, 0.006, -0.3, 0.17, COURSE - 0.006, 0.3, 0.035); return stone.geometry(); };

function grassTuft() {
  const position = [];
  const roll = dice(6);
  for (let k = 0; k < 8; k++) {
    const [turn, long, lean, wide] = [k * 2.4, roll(0.6, 1.1), roll(0.12, 0.5), roll(0.03, 0.05)];
    const [c, s] = [cos(turn), sin(turn)];
    const root = [c * 0.07, 0, s * 0.07];
    const middle = [c * (0.07 + lean * 0.35), long * 0.6, s * (0.07 + lean * 0.35)];
    const tip = [c * (0.07 + lean), long, s * (0.07 + lean)];
    const side = ([x, y, z], w) => [[x - s * w, y, z + c * w], [x + s * w, y, z - c * w]];
    const [[a, b], [d, e]] = [side(root, wide), side(middle, wide * 0.75)];
    position.push(...a, ...b, ...e, ...a, ...e, ...d, ...d, ...e, ...tip);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  const { normal } = geometry.attributes;
  // Lit from above, whichever way a blade leans.
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, normal.getX(i) * 0.25, 1, normal.getZ(i) * 0.25);
  return geometry;
}
/** A spring flower: windflowers and crocuses come up at Passover. */
function flowerShape() {
  const part = carver({ raw: true, detail: 0.2 });
  part.rod('#5f7a58', [0, 0, 0], [0.01, 0.16, 0], 0.008);
  for (let k = 0; k < 6; k++) part.ball('#ffffff', 0.032, [cos(k * TAU / 6) * 0.034, 0.175, sin(k * TAU / 6) * 0.034], [1, 0.4, 1]);
  part.ball('#1a1420', 0.016, [0, 0.19, 0]);
  return part.geometry([], 0.1);
}

/* ------------------------------------------------------------ everything */

const contact = (x, y, z, up, front) => {
  if (y < -0.06) return 0.3 + 0.7 * step(-0.6, 0, y);
  return up > 0.7 ? 1 : (0.6 + 0.4 * step(0, 0.5, y)) * (1 + 0.14 * max(0, front));
};
function build(close) {
  const crew = { stone: mason(close ? 0.7 : 1, contact) };
  const props = carver({ detail: close ? 0.3 : 0.75, room: 131072 });
  const woods = carver({ detail: close ? 0.32 : 0.75, room: 65536 });
  tomb(crew);
  walls(crew, props, close);
  posts(crew, props);
  gate(props, crew);
  hut(props, close);
  bench(props);
  stores(props);
  FIRES.forEach((fire, n) => firePit(crew, props, fire, n));
  const { x, z } = fromBox(WELL);
  wellHead(props, { x, z, rx: 0.62, rz: 0.62, bucket: true });
  for (const [k, at] of [[0, [3.6, 0, 10.9]], [1, [1.35, 0, 8.7]]]) amphora(props, k ? T.clayPale : T.clay, 0.17, at, [0, 0, 0.05], T.papyrus);
  GROWTH.forEach((item, n) => {
    if (item.kind === 'thorn') thorns(props, item, n + 1, close);
    if (item.kind !== 'boulder') return;
    const lump = new THREE.SphereGeometry(1, close ? 26 : 44, close ? 18 : 30);
    const { position } = lump.attributes;
    for (let i = 0; i < position.count; i++) { const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)]; const swell = item.r * (0.78 + rough(px * 1.3 + n * 9, py * 1.3 + 9, pz * 1.3 + 9, 4) * 0.62); position.setXYZ(i, px * swell * 1.1, py * swell * 1.02, pz * swell * 1.05); }
    lump.computeVertexNormals();
    props.add(lump, '#8f96a6', [item.x, item.r * 0.45, item.z], [0, n, 0], 'stone', undefined, 0.45);
  });
  // More thorns outside, where nobody has cut them back.
  [[29.4, 11.4, 0.9], [29.2, 14.9, 0.7], [29.6, 8.6, 0.8], [18.6, 19.1, 0.7], [7.4, 19.2, 0.8]].forEach(([bx, bz, r], n) => thorns(props, { x: bx, z: bz, r }, n + 20, close));
  TREES.forEach(tree => trunk(woods, tree));
  // The far trees stand on ground of other heights, so their trunks keep still and only their leaves stir.
  [...FAR_TREES, ...HILL_TREES].forEach(tree => trunk(props, tree));
  const flames = [...LAMPS.map(at => ({ at: new THREE.Vector3(at[0], at[1] + 0.1, at[2]), reach: 1.8, power: 1 })), { at: new THREE.Vector3(BRAZIER[0], BRAZIER[1] + 0.3, BRAZIER[2] + 0.15), reach: 2.4, power: 1.5 }];
  const [linen, strips] = linens();
  return {
    ground: ground(close), cliff: cliff(close), stone: crew.stone.geometry(), props: props.geometry(flames), woods: woods.geometry(flames), linen, strips, disc: disc(close),
    crowns: TREES.map(tree => crown([tree], close)), far: crown([...FAR_TREES, ...HILL_TREES], true),
    lines: PLACE_IDS.map(place => bellLine(place, close)), patches: PLACE_IDS.map(patch), pier: pierShape(), tuft: grassTuft(), flower: flowerShape(),
  };
}

/** Bend whatever `material` draws in the wind. `measure` says in GLSL how far up the plant a corner is, from 0. */
function windy(material, wind, measure, name, extra = '') {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, wind);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 windLean;\nuniform float windTime;\nuniform float windGust;')
      .replace('#include <project_vertex>', `{
        #ifdef USE_INSTANCING
          vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float tall = length(instanceMatrix[1].xyz);
        #else
          vec3 root = transformed; float tall = 1.0;
        #endif
        float rise = ${measure};
        float wave = sin(windTime * 1.3 + root.x * 0.5 + root.z * 0.4);
        float flutter = sin(windTime * 7.0 + root.x * 5.0 + root.y * 9.0 + root.z * 3.0);
        vec2 push = windLean * rise * (1.0 + 0.16 * wave) + vec2(0.024 * wave + flutter * (0.006 + 0.03 * windGust), 0.02 * wave) * rise;
        transformed.xz += push / tall; transformed.y -= dot(push, push) * 0.22 / tall;
      }\n#include <project_vertex>`);
    if (extra) { shader.uniforms.thin = extra; shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float thin;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) < thin) discard;'); }
  };
  material.customProgramCacheKey = () => `garden ${name}`;
  return material;
}

/** The garden's scenery. It is cut once per page and kept. */
export function createGardenWorld({ close = false } = {}) {
  const group = new THREE.Group();
  const made = once(`garden ${close}`, () => build(close));
  const wind = { windLean: { value: new THREE.Vector2() }, windTime: { value: 0 }, windGust: { value: 0 } };
  const { worn } = wornMaterial();
  const stone = stoneSkin();
  const spray = once('olive spray', sprayPicture);
  const rise = 'pow(max(0.0, (position.y - 0.35) / 1.9), 1.5)';
  const earth = skin('garden earth', 512, 61, { cracks: 2, pits: 900, relief: 2.6, repeat: 1, look: earthLook });
  const add = (geometry, material, cast = true) => { const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  const leaves = (geometry, thin, measure = rise) => {
    const material = windy(new THREE.MeshLambertMaterial({ map: spray, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide }), wind, measure, `leaves ${measure} ${Boolean(thin)}`, thin);
    const mesh = add(geometry, material);
    mesh.customDepthMaterial = windy(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: spray, alphaTest: 0.42, side: THREE.DoubleSide }), wind, measure, `leaf shadow ${measure}`);
    return mesh;
  };
  add(made.ground, earth, false);
  add(made.cliff, stone);
  add(made.stone, stone);
  add(made.props, worn);
  const bark = windy(wornMaterial().worn, wind, rise, 'bark');
  add(made.woods, bark);
  const linen = new THREE.MeshStandardMaterial({ color: '#fff', vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, emissive: '#fff3dc', emissiveIntensity: 0 });
  const wrappings = [add(made.linen, linen, false), add(made.strips, worn, false)];
  const crowns = made.crowns.map((geometry, n) => { const thin = { value: 0 }; return { mesh: leaves(geometry, thin), thin, ...TREES[n] }; });
  leaves(made.far, undefined, '0.4');

  const wheel = add(made.disc, stone);
  wheel.position.set(DISC.x, DISC.y, DISC.z);
  const lines = new Map(PLACE_IDS.map((place, n) => [place, add(made.lines[n], worn, !close)]));
  const patches = new Map(PLACE_IDS.map((place, n) => [place, add(made.patches[n], stone)]));
  const piers = new THREE.InstancedMesh(made.pier, stone, PLACE_IDS.length * 2 * 9);
  Object.assign(piers, { castShadow: true, receiveShadow: true, frustumCulled: false, count: 0 });
  group.add(piers);
  // The pictures on the posts catch what light there is.
  for (const place of PLACE_IDS) {
    const [x, z] = PLACES[place].post;
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.55), new THREE.MeshLambertMaterial({ map: once(`post ${place}`, () => carvingPicture(place)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    picture.rotation.y = POST_TURN;
    const out = POST.half + 0.012;
    picture.position.set(x + out * Math.SQRT1_2, 0.66, z + out * Math.SQRT1_2);
    group.add(picture);
  }

  // Grass, thick along the walls and worn away where people walk.
  const pose = new THREE.Object3D();
  const roll = dice(5);
  const scatter = (geometry, material, count, place) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    let n = 0;
    for (let tries = 0; n < count && tries < count * 6; tries++) if (place(pose, tries)) { pose.updateMatrix(); mesh.setMatrixAt(n, pose.matrix); mesh.setColorAt(n++, tone); }
    mesh.count = n;
    Object.assign(mesh, { receiveShadow: true, frustumCulled: false });
    group.add(mesh);
    return mesh;
  };
  const tone = new THREE.Color();
  const clear = (x, z, room) => GARDEN.solids.every(([x0, z0, x1, z1]) => x < x0 - room || x > x1 + room || z < z0 - room || z > z1 + room);
  scatter(made.tuft, windy(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), wind, 'position.y * tall * 1.3', 'grass'), close ? 2300 : 4200, item => {
    const [x, z] = [roll(-7, WIDE + 4), roll(1.1, DEEP + 5)];
    const [far, out] = [fromPath(x, z), outside(x, z)];
    const edge = min(x, WIDE - x, DEEP - z);
    const thick = out ? 0.75 : step(0.5, 1.5, far) * (0.3 + 0.7 * step(0.42, 0.62, soft(x * 0.6, z * 0.6, 14))) + step(1.1, 0.3, edge) * 0.6;
    if (roll() > thick || (!out && (far < 0.55 || !clear(x, z, 0.02))) || (out && out < 0.3)) return false;
    item.position.set(x, land(x, z) - 0.01, z);
    item.rotation.set(0, roll(0, TAU), 0);
    item.scale.setScalar(roll(0.16, 0.34) * (out ? 1.5 : 1 + step(1, 0.3, edge) * 0.5));
    tone.set('#6f8a67').lerp(new THREE.Color(roll() > 0.75 ? '#a09a6c' : '#87a08a'), roll()).multiplyScalar(roll(0.55, 1) * (1 - step(1.5, x < 0 ? 7 : 4.5, out) * 0.9));
    return true;
  });
  const petals = ['#c0303c', '#d8d3ee', '#c0303c', '#8d6cc0', '#efe9da'].map(tint => new THREE.Color(tint));
  scatter(made.flower, worn, close ? 90 : 220, (item, n) => {
    const [x, z] = [roll(0.6, WIDE - 0.6), roll(1.6, DEEP - 0.5)];
    if (fromPath(x, z) < 0.9 || !clear(x, z, 0.12) || soft(x * 0.5, z * 0.5, 21) < 0.52) return false;
    item.position.set(x, 0, z);
    item.rotation.set(roll(-0.2, 0.2), roll(0, TAU), roll(-0.2, 0.2));
    item.scale.setScalar(roll(0.8, 1.35) * (close ? 1 : 1.25));
    tone.copy(petals[n % petals.length]);
    return true;
  });

  let built = '';
  return {
    group, wind, wheel, crowns, stone, worn, linen, wrappings,
    /** Show the gaps in this game, and how high each must be filled. */
    open(gaps, paths) {
      const key = `${gaps.map(([place, need]) => place + need)}/${paths}`;
      if (key === built) return;
      built = key;
      for (const [place, mesh] of patches) mesh.visible = !gaps.some(([name]) => name === place);
      for (const [place, mesh] of lines) mesh.visible = paths.includes(place);
      let n = 0;
      for (const [place, need] of gaps) {
        const [x, z] = gapAt(place);
        for (const side of [-1, 1]) for (let k = 0; k < min(9, need); k++) {
          const off = side * (HOLE + 0.08);
          pose.position.set(place === 'gate' ? x + off : x, k * COURSE, place === 'gate' ? z : z + off);
          pose.rotation.set(0, (place === 'gate' ? 0 : PI / 2) + (hash(k, side + 5, need) - 0.5) * 0.12, 0);
          pose.scale.setScalar(1);
          pose.updateMatrix();
          piers.setMatrixAt(n++, pose.matrix);
        }
      }
      piers.count = n;
      piers.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------ the far land */

/** The city on its hill to the left, and to the right the place outside the wall, under a Passover moon. */
const horizon = () => drawing(2048, 1408, pen => {
  const roll = dice(47);
  const sky = pen.createLinearGradient(0, 250, 0, 800);
  for (const [stop, shade] of [[0, '#050a18'], [0.5, '#0f1f40'], [1, '#2a4872']]) sky.addColorStop(stop, shade);
  pen.fillStyle = sky; pen.fillRect(0, 0, 2048, 1408);
  for (let k = 0; k < 420; k++) { pen.fillStyle = `rgba(215,228,255,${roll(0.1, 0.8)})`; pen.beginPath(); pen.arc(roll(0, 2048), roll(120, 700), roll(0.7, 2.1), 0, TAU); pen.fill(); }
  // The moon is full: it always is, at Passover.
  const [mx, my, mr] = [1636, 356, 47];
  const halo = pen.createRadialGradient(mx, my, mr * 0.8, mx, my, 330);
  for (const [stop, shade] of [[0, 'rgba(190,212,255,.5)'], [0.25, 'rgba(140,175,235,.17)'], [1, 'rgba(120,150,220,0)']]) halo.addColorStop(stop, shade);
  pen.fillStyle = halo; pen.fillRect(mx - 340, my - 340, 680, 680);
  const disc_ = pen.createRadialGradient(mx - 12, my - 12, 6, mx, my, mr);
  disc_.addColorStop(0, '#fffdf2'); disc_.addColorStop(1, '#cfdcf5');
  pen.fillStyle = disc_; pen.beginPath(); pen.arc(mx, my, mr, 0, TAU); pen.fill();
  for (const [x, y, r] of [[-14, -10, 10], [10, 6, 13], [-4, 20, 8], [20, -16, 7], [-24, 12, 6]]) { pen.fillStyle = 'rgba(120,140,180,.28)'; pen.beginPath(); pen.arc(mx + x, my + y, r, 0, TAU); pen.fill(); }
  // Torn cloud drifts across it.
  for (let k = 0; k < 90; k++) { const [x, y] = [roll(900, 2048), 330 + roll(-60, 230)]; pen.fillStyle = `rgba(${k % 3 ? '20,32,60' : '120,145,195'},${roll(0.03, 0.11)})`; pen.beginPath(); pen.ellipse(x, y, roll(60, 230), roll(5, 17), roll(-0.05, 0.05), 0, TAU); pen.fill(); }
  const ridge = (level, waves, top, foot, edge) => {
    const line = x => level + waves.reduce((sum, [size, long, start]) => sum + sin(x / long + start) * size, 0);
    pen.beginPath(); pen.moveTo(-5, 1408); for (let x = -5; x <= 2060; x += 9) pen.lineTo(x, line(x)); pen.lineTo(2060, 1408);
    const fill = pen.createLinearGradient(0, level - 60, 0, level + 340); fill.addColorStop(0, top); fill.addColorStop(1, foot); pen.fillStyle = fill; pen.fill();
    pen.strokeStyle = edge; pen.lineWidth = 2.5; pen.beginPath(); for (let x = -5; x <= 2060; x += 9) pen.lineTo(x, line(x)); pen.stroke();
    return line;
  };
  const far = ridge(590, [[34, 260, 1], [11, 80, 0]], '#1d3254', '#0f1d36', 'rgba(150,175,220,.3)');
  // The city: a long wall with towers, roofs behind it, and very few lights.
  for (let k = 0; k < 90; k++) { const x = roll(120, 900); const [w, h] = [roll(16, 46), roll(16, 58)]; const y = far(x) - roll(20, 74); pen.fillStyle = ['#223a5e', '#1a2e4e', '#2a4468'][k % 3]; pen.fillRect(x, y - h, w, h + 90); pen.fillStyle = 'rgba(170,195,235,.32)'; pen.fillRect(x, y - h, w, 2.5); if (k % 9 === 0) { pen.fillStyle = '#ffb657'; pen.fillRect(x + w * 0.4, y - h * 0.5, 4, 6); } }
  // The temple stands over it all.
  pen.fillStyle = '#3a5680'; pen.fillRect(566, far(600) - 214, 92, 190); pen.fillRect(540, far(600) - 98, 146, 90);
  pen.fillStyle = '#5b7aa8'; pen.fillRect(566, far(600) - 214, 92, 5); pen.fillRect(566, far(600) - 214, 5, 120); pen.fillStyle = '#d2a45a'; pen.fillRect(571, far(600) - 208, 82, 3);
  for (let x = 90; x < 960; x += 14) { const y = far(x) - 16; pen.fillStyle = '#16294a'; pen.fillRect(x, y, 15, 70); if ((x / 14) % 2 < 1) pen.fillRect(x, y - 8, 9, 9); if (floor(x / 14) % 9 === 0) { pen.fillStyle = '#1c3156'; pen.fillRect(x - 6, y - 36, 30, 110); pen.fillStyle = 'rgba(170,195,235,.3)'; pen.fillRect(x - 6, y - 36, 30, 3); } }
  // The hill outside the wall. Three crosses, empty now.
  pen.fillStyle = '#0b1730'; pen.beginPath(); pen.moveTo(1180, 760); pen.bezierCurveTo(1270, 640, 1330, 545, 1420, 532); pen.bezierCurveTo(1510, 525, 1590, 640, 1760, 760); pen.fill();
  pen.strokeStyle = 'rgba(160,185,230,.4)'; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(1270, 660); pen.bezierCurveTo(1330, 560, 1360, 540, 1420, 532); pen.bezierCurveTo(1490, 528, 1540, 590, 1600, 660); pen.stroke();
  for (const [x, y, s] of [[1376, 550, 0.8], [1422, 536, 1], [1468, 548, 0.8]]) { pen.fillStyle = '#060c1b'; pen.fillRect(x - 3 * s, y - 74 * s, 6 * s, 80 * s); pen.fillRect(x - 21 * s, y - 57 * s, 42 * s, 6 * s); }
  const near = ridge(720, [[42, 310, 2.6], [13, 90, 1]], '#0f1c33', '#070d1b', 'rgba(110,135,180,.2)');
  for (let k = 0; k < 90; k++) { const x = roll(0, 2048); const [y, s] = [near(x) + roll(-3, 90), roll(0.7, 1.5)]; pen.fillStyle = k % 2 ? '#0a1528' : '#0c1a31'; pen.beginPath(); if (k % 4) pen.ellipse(x, y - 8 * s, 19 * s, 14 * s, 0, 0, TAU); else pen.ellipse(x, y - 28 * s, 7 * s, 38 * s, 0, 0, TAU); pen.fill(); }
  const dusk = pen.createLinearGradient(0, 760, 0, 960); dusk.addColorStop(0, 'rgba(4,7,14,0)'); dusk.addColorStop(1, '#04070e'); pen.fillStyle = dusk; pen.fillRect(0, 760, 2048, 648);
});
const sunrise = () => drawing(64, 512, pen => { const fade = pen.createLinearGradient(0, 60, 0, 330); for (const [stop, shade] of [[0, 'rgba(120,140,200,.0)'], [0.45, 'rgba(190,150,190,.35)'], [0.8, 'rgba(255,170,130,.75)'], [1, 'rgba(255,215,160,.0)']]) fade.addColorStop(stop, shade); pen.fillStyle = fade; pen.fillRect(0, 0, 64, 512); });

/** Everything behind the garden. It hangs square to the camera, and `towards` points at the viewer. */
export function createHorizon(towards) {
  const group = new THREE.Group();
  const night = new THREE.MeshBasicMaterial({ map: once('garden horizon', horizon), fog: false });
  const dawn = new THREE.MeshBasicMaterial({ map: once('garden dawn', sunrise), transparent: true, opacity: 0, depthWrite: false, fog: false });
  for (const [n, material] of [night, dawn].entries()) { const plane = new THREE.Mesh(new THREE.PlaneGeometry(48, 33), material); plane.position.z = n * 0.05; plane.renderOrder = -2 + n; group.add(plane); }
  group.position.set(...GARDEN.centre).addScaledVector(towards, -38);
  group.lookAt(group.position.clone().add(towards));
  return { group, paint(late) { night.color.setRGB(1 + late * 1.9, 1 + late * 1.35, 1 + late * 1.05); dawn.opacity = late ** 1.6 * 0.85; } };
}

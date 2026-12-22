/** The building itself: floors, walls, stairs, torches and the great door. */
import * as THREE from '../../vendor/three.module.min.js';
import { smooth } from './kit.mjs';
import { CAPTAIN_DOOR, DOOR, HALL_HEIGHT as TOP, STAIR, STUDY, STUDY_DOOR, STUDY_HEIGHT as LOFT } from './world.mjs';

// The camera only ever looks from +x, +y, +z, so faces that point away from it are left out.
const WALL = 3.3;
// Above `crown` the gatehouse would hide clerks in the study, so that part comes away.
const GATE = { x0: 15.95, x1: 21.05, crown: 3.26, top: 4, back: -0.8, out: 0.12 };
const DOOR_TOP = 2.8;
const MEDALLION = { x: 11.5, z: 4.75, r: 1.72 };
const INK = '#14151d';
const ASHLAR = '#a08a70';
const PALE = '#bba88c';
const HEWN = '#66708a';
const FOOTING = '#565566';
const GILT = '#b98a3c';
const BRONZE = '#8f6433';
const IRON = '#4d5462';
const OLD = '#737d94';
// Middle, width and where its view starts in the painted hills.
const WINDOWS = [[11.82, 1, 0.02], [21.8, 1, 0.68]];
// Openings: the way up to the study, and the two places where a clerk can look out of the storeroom.
const WAY_UP = { a: STUDY_DOOR.hall[0], r: 0.74, spring: 1.45 };
const GATE_VIEW = { a: 7.9, r: 0.82, spring: 0.74 };
const ROAD_VIEW = { a: 2.8, r: 0.68, foot: 0.3, spring: 1.06 };
// The red window in the study: middle, width and heights above its floor.
const OMEN = { a: 22.35, wide: 0.95, h0: 1.55, h1: 2.76 };
const BARS = [0.72, 1.36];
const PIERS = [16.28, 20.72];
const TAU = Math.PI * 2;

/** The same "random" numbers every time, so the TV and every phone show the same stones. */
function dice(seed) {
  let state = seed;
  return (low = 0, high = 1) => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return low + (high - low) * state / 4294967296;
  };
}

const paints = new Map();
/** A colour name or an already mixed [r, g, b]. */
function paint(tint) {
  if (typeof tint !== 'string') return tint;
  if (!paints.has(tint)) paints.set(tint, new THREE.Color(tint).toArray());
  return paints.get(tint);
}
const times = (tint, factor) => paint(tint).map(value => value * factor);
const mix = (from, to, amount) => paint(from).map((value, i) => value + (paint(to)[i] - value) * amount);
const step = (low, high, value) => { const t = Math.min(1, Math.max(0, (value - low) / (high - low))); return t * t * (3 - 2 * t); };

/** Soft contact shade, baked into the vertex colours where floors meet walls and the footings sink into the night. */
function shade(x, y, z, up, front) {
  if (y < -0.12) return 0.2 + 0.8 * step(-1.5, 0, y);
  if (up > 0.7) {
    if (Math.abs(y - TOP) < 0.03 && z < 8) return 0.66 + 0.34 * step(0, 1.3, Math.min(x, z));
    if (Math.abs(y) < 0.05 && z > 8) return 0.6 + 0.4 * step(0, 1.5, Math.min(x - 2, z - 8));
    return 1;
  }
  // The moon barely grazes anything that faces the viewer, so those faces are painted a little lighter.
  return 1 + 0.4 * Math.max(0, front);
}

const swung = ([x, y, z], turn, nod) => {
  const [up, out] = [y * Math.cos(nod) + z * Math.sin(nod), z * Math.cos(nod) - y * Math.sin(nod)];
  return [x * Math.cos(turn) + out * Math.sin(turn), up, out * Math.cos(turn) - x * Math.sin(turn)];
};

/**
 * Carve a head from a distance function: every point is found by feeling inwards towards the centre.
 * Hollows are darkened, as if centuries of dust sat in them. Answers a grid of [point, normal, dust].
 */
function feel(shape, across, up) {
  return Array.from({ length: (across + 1) * (up + 1) }, (_, k) => {
    const [i, j] = [k % (across + 1), Math.floor(k / (across + 1))];
    const [round, tilt] = [i / across * TAU, (1 - j / up) ** 0.85 * 1.95];
    const [rx, ry, rz] = [Math.sin(tilt) * Math.cos(round), Math.sin(tilt) * Math.sin(round), Math.cos(tilt)];
    let t = 1;
    for (let n = 0; n < 30 && t > 0.02; n++) { const gap = shape(rx * t, ry * t, rz * t); if (gap < 0.003) break; t -= gap * 0.75; }
    const [x, y, z] = [rx * t, ry * t, rz * t];
    const here = shape(x, y, z);
    const slope = [shape(x + 0.006, y, z) - here, shape(x, y + 0.006, z) - here, shape(x, y, z + 0.006) - here];
    const length = Math.hypot(...slope) || 1;
    const n = slope.map(value => value / length);
    const open = shape(x + n[0] * 0.07, y + n[1] * 0.07, z + n[2] * 0.07) / 0.07;
    return [[x, y, z], n, 0.3 + 0.7 * Math.min(1, Math.max(0, open))];
  });
}

/**
 * Cuts stone. Everything is drawn in a frame: `a` along a wall, `h` up it and `d` out of it.
 * The texture is laid by position so its grain never stretches. `detail` under 1 thins out the curves for phones.
 */
function mason(detail = 1) {
  // Eleven numbers a corner: place, normal, colour, texture. The store doubles whenever it fills.
  let store = new Float32Array(11 * 3 * 4096);
  let used = 0;
  // A frame only turns and shifts, so it is kept as an origin and three directions.
  let [origin, along, upward, outward] = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]];

  const normalOf = ([a, b, c]) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n) || 1;
    return n.map(value => value / length);
  };
  const placed = new Float64Array(9);
  /** Three corners, each [point, normal, colour]. The texture is laid square on to the triangle, whichever wall it faces. */
  function triangle(first, second, third, spots) {
    if (used + 33 > store.length) { const bigger = new Float32Array(store.length * 2); bigger.set(store); store = bigger; }
    const corners = [first, second, third];
    for (let k = 0; k < 3; k++) {
      const [a, h, d] = corners[k][0];
      for (let i = 0; i < 3; i++) placed[k * 3 + i] = origin[i] + along[i] * a + upward[i] * h + outward[i] * d;
    }
    const [ux, uy, uz, vx, vy, vz] = [placed[3] - placed[0], placed[4] - placed[1], placed[5] - placed[2], placed[6] - placed[0], placed[7] - placed[1], placed[8] - placed[2]];
    const [ax, ay, az] = [Math.abs(uy * vz - uz * vy), Math.abs(uz * vx - ux * vz), Math.abs(ux * vy - uy * vx)];
    const lying = ay >= ax && ay >= az;
    const [across, down] = [!lying && ax >= az ? 2 : 0, lying ? 2 : 1];
    for (let k = 0; k < 3; k++) {
      const [, n, tint] = corners[k];
      const at = used + k * 11;
      for (let i = 0; i < 3; i++) {
        store[at + i] = placed[k * 3 + i];
        store[at + 3 + i] = along[i] * n[0] + upward[i] * n[1] + outward[i] * n[2];
      }
      const light = shade(store[at], store[at + 1], store[at + 2], store[at + 4], store[at + 5]);
      store[at + 6] = tint[0] * light;
      store[at + 7] = tint[1] * light;
      store[at + 8] = tint[2] * light;
      store[at + 9] = spots ? spots[k][0] : placed[k * 3 + across] / 4;
      store[at + 10] = spots ? spots[k][1] : placed[k * 3 + down] / 4;
    }
    used += 33;
  }
  /** A flat convex shape, listed anticlockwise as you look at it. */
  function face(tint, ...points) {
    const n = normalOf(points);
    const mixed = paint(tint);
    for (let i = 2; i < points.length; i++) triangle([points[0], n, mixed], [points[i - 1], n, mixed], [points[i], n, mixed]);
  }
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  /** A block whose edges are shaded round. `whole` adds the back and the underside, for things that turn. */
  function block(tint, a0, h0, d0, a1, h1, d1, bevel = 0.02, whole = false) {
    const low = [a0, h0, d0];
    const high = [a1, h1, d1];
    const edge = Math.min(bevel, (a1 - a0) / 2.01, (h1 - h0) / 2.01, (d1 - d0) / 2.01);
    const middle = low.map((value, i) => (value + high[i]) / 2);
    const at = (signs, full) => signs.map((sign, i) => (sign > 0 ? high[i] : low[i]) - (i === full ? 0 : sign * edge));
    const mixed = paint(tint);
    // The narrow edge strips take their normals from the faces they join, so the edge reads as worn round.
    const out = (points, normals) => {
      const n = normalOf(points);
      const front = n.reduce((sum, value, i) => sum + value * (points[0][i] + points[2][i] - 2 * middle[i]), 0) > 0;
      const corners = points.map((point, i) => [point, normals[i], mixed]);
      for (let i = 2; i < points.length; i++) triangle(corners[0], corners[front ? i - 1 : i], corners[front ? i : i - 1]);
    };
    const sides = [[0, 1], [0, -1], [1, 1], [2, 1], ...(whole ? [[1, -1], [2, -1]] : [])];
    const facing = (axis, sign) => axes[axis].map(value => value * sign);
    for (const [axis, sign] of sides) {
      const [b, c] = [(axis + 1) % 3, (axis + 2) % 3];
      const n = facing(axis, sign);
      out([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sb, sc]) => { const s = []; s[axis] = sign; s[b] = sb; s[c] = sc; return at(s, axis); }), [n, n, n, n]);
    }
    if (edge < (detail < 1 ? 0.0125 : 0.004)) return;
    for (const [i, [axis, sign]] of sides.entries()) for (const [other, turn] of sides.slice(i + 1)) {
      if (other === axis) continue;
      const along = 3 - axis - other;
      const s = end => { const signs = []; signs[axis] = sign; signs[other] = turn; signs[along] = end; return signs; };
      const [n, o] = [facing(axis, sign), facing(other, turn)];
      out([at(s(-1), axis), at(s(1), axis), at(s(1), other), at(s(-1), other)], [n, n, o, o]);
      // Three edges meet in a small corner, drawn once, from its upright pair.
      if (axis === 0 && other === 1 && sides.some(([a, way]) => a === 2 && way === 1)) out([at(s(1), 0), at(s(1), 1), at(s(1), 2)], [n, o, axes[2]]);
    }
  }
  /** A smooth curved sheet from point(u, v). Its front is where u crossed with v points. `exact` never thins it. */
  const thin = count => (count > 9 ? Math.max(10, Math.round(count * detail)) : count);
  function sheet(tint, wide, tall, point, exact = false) {
    const [across, up] = exact ? [wide, tall] : [thin(wide), thin(tall)];
    const spots = Array.from({ length: (across + 1) * (up + 1) }, (_, k) => point((k % (across + 1)) / across, Math.floor(k / (across + 1)) / up));
    const p = (i, j) => spots[j * (across + 1) + i];
    const away = (to, from) => to.map((value, k) => value - from[k]);
    const normals = spots.map((_, k) => {
      const [i, j] = [k % (across + 1), Math.floor(k / (across + 1))];
      const v = away(p(i, Math.min(up, j + 1)), p(i, Math.max(0, j - 1)));
      let u = away(p(Math.min(across, i + 1), j), p(Math.max(0, i - 1), j));
      // Where a sheet closes to a point, the row beside it knows which way is across.
      if (Math.hypot(...u) < 1e-5) { const row = j ? j - 1 : 1; u = away(p(Math.min(across, i + 1), row), p(Math.max(0, i - 1), row)); }
      return normalOf([[0, 0, 0], u, v]);
    });
    const tintAt = typeof tint === 'function' ? tint : () => tint;
    const tints = spots.map((_, k) => paint(tintAt((k % (across + 1)) / across, Math.floor(k / (across + 1)) / up)));
    for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
      const k = j * (across + 1) + i;
      const ring = [k, k + 1, k + across + 2, k + across + 1].map(n => [spots[n], normals[n], tints[n]]);
      triangle(ring[0], ring[1], ring[2]);
      triangle(ring[0], ring[2], ring[3]);
    }
  }
  /**
   * Set a carved head on a wall. `turn` swings the head towards higher `a` and `nod` lifts its chin.
   * A `polished` head hardly shows the grain of the stone.
   */
  function carve(tint, shape, a, h, d, size, { wide = 44, tall = 34, turn = 0, nod = 0, polished = false } = {}) {
    const [across, up] = [thin(wide), thin(tall)];
    const local = once(`${shape.name} ${across} ${up}`, () => feel(shape, across, up));
    const plain = typeof tint === 'function' ? null : paint(tint);
    const spots = local.map(([p, n, dust]) => {
      const [x, y, z] = swung(p, turn, nod);
      const [r, g, b] = plain ?? tint(...p);
      return [[a + x * size, h + y * size, d + z * size], swung(n, turn, nod), [r * dust, g * dust, b * dust], polished && [0.4 + x * size * 0.02, 0.4 + y * size * 0.02]];
    });
    for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
      const k = j * (across + 1) + i;
      const [p, q, r, s] = [spots[k], spots[k + 1], spots[k + across + 2], spots[k + across + 1]];
      triangle(p, q, r, polished && [p[3], q[3], r[3]]);
      triangle(p, r, s, polished && [p[3], r[3], s[3]]);
    }
  }
  return {
    face, block, sheet, carve,
    /** A tapering rod from one point to another. */
    rod(tint, from, to, r0, r1 = r0, sides = 8) {
      const line = to.map((value, k) => value - from[k]);
      const upright = Math.abs(line[1]) > Math.abs(line[0]);
      const p = normalOf([[0, 0, 0], upright ? [1, 0, 0] : [0, 1, 0], line]);
      const q = normalOf([[0, 0, 0], line, p]);
      sheet(tint, sides, 1, (u, v) => from.map((value, k) => value + line[k] * v
        + (p[k] * Math.cos(u * TAU) + q[k] * Math.sin(u * TAU)) * (r0 + (r1 - r0) * v)));
    },
    /** Iron links between points, each a quarter turn from the last. */
    chain(tint, points, size = 0.075) {
      for (let k = 1; k < points.length; k++) {
        const [from, to] = [points[k - 1], points[k]];
        const line = to.map((value, i) => value - from[i]);
        const reach = Math.hypot(line[0], line[1]);
        const count = Math.max(1, Math.round(reach / (size * 1.45)));
        const ahead = [line[0] / reach, line[1] / reach, 0];
        const flat = [-ahead[1], ahead[0], 0];
        for (let n = 0; n < count; n++) {
          const middle = from.map((value, i) => value + line[i] * (n + 0.5) / count);
          const [side, up] = n % 2 ? [[0, 0, 1], flat.map(value => -value)] : [flat, [0, 0, 1]];
          sheet(tint, detail < 1 ? 8 : 12, detail < 1 ? 4 : 6, (u, v) => {
            const [c, z] = [Math.cos(u * TAU), Math.sin(u * TAU)];
            const [lift, out] = [Math.sin(v * TAU) * size * 0.2, Math.cos(v * TAU) * size * 0.2];
            return middle.map((value, i) => value + ahead[i] * c * (size + out) + side[i] * z * (size * 0.6 + out) + up[i] * lift);
          });
        }
      }
    },
    /** A stain or web from the sheet of marks. Corners run anticlockwise from bottom left. */
    mark(tint, cell, points) {
      const [u, v] = [(cell % 2) / 2, Math.floor(cell / 2) / 2];
      const spots = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([x, y]) => [u + 0.004 + x * 0.492, v + 0.004 + y * 0.492]);
      const n = normalOf(points);
      for (const at of [[0, 1, 2], [0, 2, 3]]) triangle(...at.map(k => [points[k], n, paint(tint)]), at.map(k => spots[k]));
    },
    /** Draw what follows in another frame. */
    within(frame) {
      origin = frame(0, 0, 0);
      [along, upward, outward] = [frame(1, 0, 0), frame(0, 1, 0), frame(0, 0, 1)].map(p => p.map((value, i) => value - origin[i]));
    },
    /** Turned work standing at (a, d). The profile is a list of [radius, height], bottom first. */
    lathe(tint, a, d, profile, sides = 14, from = 0, to = TAU) {
      for (let k = 1; k < profile.length; k++) {
        const [[r0, h0], [r1, h1]] = [profile[k - 1], profile[k]];
        sheet(tint, sides, 1, (u, v) => {
          const turn = from + (to - from) * u;
          const r = r0 + (r1 - r0) * v;
          return [a + Math.sin(turn) * r, h0 + (h1 - h0) * v, d + Math.cos(turn) * r];
        });
      }
    },
    /** A round boss facing out of the wall. The profile is a list of [radius, depth], rim first. */
    boss(tint, a, h, profile, sides = 12) {
      for (let k = 1; k < profile.length; k++) {
        const [[r0, d0], [r1, d1]] = [profile[k - 1], profile[k]];
        sheet(tint, sides, 1, (u, v) => {
          const r = r0 + (r1 - r0) * v;
          return [a + Math.cos(u * TAU) * r, h + Math.sin(u * TAU) * r, d0 + (d1 - d0) * v];
        });
      }
    },
    geometry() {
      const geometry = new THREE.BufferGeometry();
      const buffer = new THREE.InterleavedBuffer(store.slice(0, used), 11);
      for (const [name, size, offset] of [['position', 3, 0], ['normal', 3, 3], ['color', 3, 6], ['uv', 2, 9]]) {
        geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, offset));
      }
      return geometry;
    },
  };
}

// Frames. Each keeps right-handed: along the wall, up it, out of it.
const hallBack = (a, h, d) => [a, TOP + h, d];
const hallSide = (a, h, d) => [d, TOP + h, 8 - a];
const underHall = (a, h, d) => [a, h, 8 + d];
const storeSide = (a, h, d) => [2 + d, h, 16 - a];
const level = (y, lift = 0) => (a, h, d) => [a, y + lift + d, -h];

function drawing(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Smooth noise that wraps, so textures tile without a seam: several layers, each finer and fainter, summed to 0..1.
 * It works a row at a time because a texture has a quarter of a million pixels and the game is waiting.
 */
function noise(size, seed, layers) {
  const field = new Float32Array(size * size);
  const total = layers.reduce((sum, _, k) => sum + 1 / 1.7 ** k, 0);
  const [cell, part] = [new Int32Array(size), new Float32Array(size)];
  layers.forEach((cells, k) => {
    const roll = dice(seed + k);
    const table = Float32Array.from({ length: cells * cells }, () => roll());
    const row = new Float32Array(cells + 1);
    const weight = 1 / 1.7 ** k / total;
    for (let x = 0; x < size; x++) {
      const at = x / size * cells;
      cell[x] = Math.floor(at);
      const t = at - cell[x];
      part[x] = t * t * (3 - 2 * t);
    }
    for (let y = 0; y < size; y++) {
      const [upper, lower] = [cell[y] * cells, (cell[y] + 1) % cells * cells];
      for (let c = 0; c < cells; c++) row[c] = (table[upper + c] + (table[lower + c] - table[upper + c]) * part[y]) * weight;
      row[cells] = row[0];
      for (let x = 0, at = y * size; x < size; x++, at++) field[at] += row[cell[x]] + (row[cell[x] + 1] - row[cell[x]]) * part[x];
    }
  });
  return field;
}

/**
 * Colour, relief and roughness for one kind of surface, all grown from the same noise, cracks and pits so they agree.
 * `look` gets fine, broad, stain and scar from 0 to 1, then the place, and fills in [height, red, green, blue, roughness].
 */
function surface(size, seed, { cracks = 0, pits = 0, relief, repeat, look }) {
  const roll = dice(seed);
  const canvases = [0, 1, 2, 3].map(() => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; return canvas; });
  const [scars, ...outputs] = canvases;
  const pen = scars.getContext('2d', { willReadFrequently: true });
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, size, size);
  pen.lineCap = 'round';
  const unit = size / 1024;
  const wrapped = draw => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { pen.save(); pen.translate(dx, dy); draw(); pen.restore(); } };
  const crack = (x, y, turn, length, wide) => {
    const points = [[x, y]];
    for (let k = 0; k < length; k++) {
      turn += roll(-0.6, 0.6);
      x += Math.cos(turn) * 13 * unit;
      y += Math.sin(turn) * 13 * unit;
      points.push([x, y]);
      if (wide > 1 && roll() < 0.09) crack(x, y, turn + (roll() < 0.5 ? -1 : 1) * roll(0.6, 1.3), length * 0.4, wide * 0.55);
    }
    wrapped(() => points.slice(1).forEach(([px, py], k) => {
      pen.strokeStyle = '#fff';
      pen.lineWidth = Math.max(0.6, wide * unit * (1 - k / points.length * 0.8));
      pen.beginPath(); pen.moveTo(...points[k]); pen.lineTo(px, py); pen.stroke();
    }));
  };
  for (let k = 0; k < cracks; k++) crack(roll(0, size), roll(0, size), roll(0, TAU), roll(14, 40), roll(1.4, 3.4));
  for (let k = 0; k < pits; k++) {
    const [x, y, wide] = [roll(0, size), roll(0, size), roll(0.8, 1.5 + roll() ** 5 * 6) * unit];
    pen.fillStyle = `rgba(255,255,255,${roll(0.25, 0.9)})`;
    wrapped(() => { pen.beginPath(); pen.ellipse(x, y, wide, wide * roll(0.6, 1), 0, 0, TAU); pen.fill(); });
  }
  const scar = pen.getImageData(0, 0, size, size).data;
  const [fine, broad, stain] = [[16, 40, 96, 200], [3, 7, 18], [2, 5, 13, 40]].map((layers, k) => noise(size, seed + 1 + k * 10, layers));
  const heights = new Float32Array(size * size);
  const pens = outputs.map(canvas => canvas.getContext('2d'));
  const images = pens.map(context => context.createImageData(size, size));
  const [colours, normals, roughs] = images.map(image => image.data);
  const found = new Float32Array(5);
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
    look(found, fine[k], broad[k], stain[k], scar[k * 4] / 255, x / size, y / size);
    heights[k] = found[0];
    colours[k * 4] = found[1] * 255;
    colours[k * 4 + 1] = found[2] * 255;
    colours[k * 4 + 2] = found[3] * 255;
    roughs[k * 4 + 1] = found[4] * 255;
    colours[k * 4 + 3] = normals[k * 4 + 3] = roughs[k * 4 + 3] = 255;
  }
  const steep = relief / unit;
  for (let y = 0, k = 0; y < size; y++) {
    const [above, below] = [(y + size - 1) % size * size, (y + 1) % size * size];
    for (let x = 0; x < size; x++, k++) {
      const nx = (heights[y * size + (x + size - 1) % size] - heights[y * size + (x + 1) % size]) * steep;
      const ny = (heights[above + x] - heights[below + x]) * steep;
      const scale = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
      // Canvas rows run the way v does, because these textures are laid without flipping.
      normals[k * 4] = nx * scale + 127.5;
      normals[k * 4 + 1] = ny * scale + 127.5;
      normals[k * 4 + 2] = scale + 127.5;
    }
  }
  const [map, normalMap, roughnessMap] = outputs.map((canvas, k) => {
    pens[k].putImageData(images[k], 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    if (k === 0) texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.repeat.set(repeat, repeat);
    return texture;
  });
  return { map, normalMap, roughnessMap };
}

const lerp = (from, to, amount) => from + (to - from) * amount;

/** Pitted, cracked, water-marked stone. Standing water fills the grain, so damp stone is smoother as well as darker. */
function stoneLook(out, fine, broad, stain, scar) {
  const damp = step(0.6, 0.74, stain);
  const tone = 0.62 + broad * 0.38 + (fine - 0.5) * 0.45;
  out[0] = fine * (0.7 - damp * 0.45) + broad * 0.4 - scar * 0.35;
  out[1] = lerp(tone * (1 - damp * 0.24), 0.2, scar * 0.6);
  out[2] = lerp(tone * (0.985 - damp * 0.2), 0.17, scar * 0.6);
  out[3] = lerp(tone * (0.96 - damp * 0.2), 0.16, scar * 0.6);
  out[4] = 0.94 - damp * 0.26;
}
/** Oxblood paint on old plaster: crazed, flaking to the grey coat beneath, streaked by water. */
function plasterLook(out, fine, broad, stain, scar, u) {
  const flaked = step(0.6, 0.625, broad * 0.75 + fine * 0.25);
  const streak = step(0.5, 0.75, stain + Math.sin(u * TAU * 23 + broad * 9) * 0.06);
  const faded = fine * 0.8 + streak * 0.5;
  out[0] = fine * 0.3 - flaked * 0.55 - scar * 0.55;
  out[1] = lerp(lerp(lerp(0.3, 0.18, faded), lerp(0.36, 0.2, fine), flaked), 0.05, scar * 0.85);
  out[2] = lerp(lerp(lerp(0.085, 0.045, faded), lerp(0.31, 0.18, fine), flaked), 0.03, scar * 0.85);
  out[3] = lerp(lerp(lerp(0.08, 0.055, faded), lerp(0.27, 0.17, fine), flaked), 0.04, scar * 0.85);
  out[4] = 0.9 - streak * 0.2;
}
/** Bronze gone dark, green in the hollows and rubbed bright on its high places. */
function bronzeLook(out, fine, broad, stain, scar) {
  const green = step(0.5, 0.68, stain * 0.7 + fine * 0.3);
  const tone = 0.55 + broad * 0.35 + (fine - 0.5) * 0.5;
  out[0] = fine * 0.35 + green * 0.12 - scar * 0.25;
  out[1] = lerp(lerp(tone, 0.22, green * 0.62), 0.1, scar * 0.6);
  out[2] = lerp(lerp(tone * 0.95, 0.42, green * 0.62), 0.08, scar * 0.6);
  out[3] = lerp(lerp(tone * 0.88, 0.36, green * 0.62), 0.08, scar * 0.6);
  out[4] = 0.34 + green * 0.45 + (fine - 0.5) * 0.25;
}
/** Coarse wool: thread over thread. */
function clothLook(out, fine, broad, stain, scar, u, v) {
  const [warp, weft] = [Math.sin(u * TAU * 64), Math.sin(v * TAU * 64)];
  const thread = Math.abs(warp * weft > 0 ? warp : weft);
  out[0] = thread * 0.5 + fine * 0.3;
  out[1] = out[2] = out[3] = 0.5 + thread * 0.22 + fine * 0.3 - step(0.5, 0.75, stain) * 0.3;
  out[4] = 0.97;
}

/**
 * Every picture is made once and kept, because the lobby, the game and a rematch each build a stage.
 * Disposing one only frees its copy on the graphics card.
 */
const kept = new Map();
function once(name, make) {
  if (!kept.has(name)) kept.set(name, make());
  return kept.get(name);
}

/** The hills outside, with the king's hilltop fortress. Each window shows its own part. */
function nightHills() {
  const roll = dice(21);
  return drawing(1024, 1024, context => {
    const sky = context.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#0a1730');
    sky.addColorStop(0.75, '#38597f');
    context.fillStyle = sky;
    context.fillRect(0, 0, 1024, 512);
    context.fillStyle = '#dbe8ff';
    for (let i = 0; i < 60; i++) { context.beginPath(); context.arc(roll(0, 1024), roll(10, 270), roll(2, 5), 0, TAU); context.fill(); }
    context.beginPath(); context.arc(880, 130, 48, 0, TAU); context.fill();
    context.fillStyle = '#0e1e3a';
    context.beginPath(); context.arc(904, 116, 42, 0, TAU); context.fill();
    const hill = (colour, height, waves) => {
      context.fillStyle = colour;
      context.beginPath();
      context.moveTo(0, 512);
      for (let x = 0; x <= 1024; x += 16) context.lineTo(x, height + waves.reduce((sum, [size, length, start]) => sum + Math.sin(x / length + start) * size, 0));
      context.lineTo(1024, 512);
      context.fill();
    };
    hill('#1c3150', 330, [[26, 90, 1], [10, 31, 0]]);
    context.fillStyle = '#0c1730';
    context.beginPath(); context.moveTo(390, 400); context.lineTo(470, 262); context.lineTo(560, 262); context.lineTo(650, 400); context.fill();
    for (const [x, y, w] of [[468, 226, 22], [500, 206, 28], [540, 226, 22], [478, 244, 76]]) context.fillRect(x, y, w, 50);
    hill('#0a1428', 405, [[20, 120, 2.4], [7, 37, 1]]);
    context.fillStyle = '#040a16';
    for (const [x, y, s] of [[90, 330, 1], [128, 350, 0.8], [330, 340, 0.9], [700, 345, 0.9], [738, 330, 1.1], [960, 350, 0.9]]) {
      context.beginPath(); context.ellipse(x, y + 60 * s, 13 * s, 74 * s, 0, 0, TAU); context.fill();
    }
    lookouts(context);
  });
}

/** The lower half of the painting: the outer gate by torchlight, the moonlit road, and what glows behind Herod's window. */
function lookouts(context) {
  const patch = (x, y, wide, tall, stops) => {
    context.restore();
    context.save();
    context.beginPath(); context.rect(x, y, wide, tall); context.clip();
    context.translate(x, y);
    const wash = context.createLinearGradient(0, 0, 0, tall);
    stops.forEach((colour, n) => wash.addColorStop(n / (stops.length - 1), colour));
    context.fillStyle = wash;
    context.fillRect(0, 0, wide, tall);
  };
  const glow = (x, y, r, colour) => {
    const light = context.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, colour);
    light.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = light;
    context.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const roll = dice(9);
  // Short faint strokes, so the scene looks painted rather than cut from paper.
  const brush = (wide, tall) => {
    for (let k = 0; k < 900; k++) {
      context.fillStyle = k % 2 ? 'rgba(6,10,24,.09)' : 'rgba(190,205,235,.045)';
      context.fillRect(roll(-20, wide), roll(0, tall), roll(8, 46), roll(2, 9));
    }
  };
  const shape = (colour, ...points) => {
    context.fillStyle = colour;
    context.beginPath();
    points.forEach(([x, y]) => context.lineTo(x, y));
    context.fill();
  };
  context.save();
  // The gate: two towers, a dark arch between them and a torch on either side.
  patch(0, 512, 420, 420, ['#16284e', '#3d5f92', '#8a6a5c']);
  shape('#2a2f45', [0, 150], [60, 150], [60, 130], [120, 130], [120, 200], [300, 200], [300, 130], [420, 130], [420, 420], [0, 420]);
  for (const x of [20, 70, 310, 360]) shape('#2a2f45', [x, 105], [x + 30, 105], [x + 30, 135], [x, 135]);
  context.fillStyle = 'rgba(8,10,22,.5)';
  for (let row = 0; row < 11; row++) {
    context.fillRect(0, 150 + row * 19, 420, 2);
    for (let k = 0; k < 11; k++) context.fillRect(k * 40 + (row % 2) * 20, 150 + row * 19, 2, 19);
  }
  shape('#4a3a34', [0, 420], [0, 350], [420, 350], [420, 420]);
  shape('#8d6a48', [150, 420], [178, 345], [242, 345], [300, 420]);
  context.fillStyle = '#080b16';
  context.beginPath(); context.arc(210, 270, 44, Math.PI, TAU); context.lineTo(254, 348); context.lineTo(166, 348); context.fill();
  for (const x of [118, 300]) { glow(x, 250, 130, 'rgba(255,150,50,.85)'); glow(x, 246, 26, '#fff0c0'); glow(x, 370, 90, 'rgba(255,140,50,.4)'); }
  brush(420, 420);
  // The road: pale under the moon, winding down out of the hills.
  patch(440, 512, 360, 420, ['#1b3260', '#5d86bd', '#9dbbe0']);
  glow(150, 95, 150, 'rgba(200,225,255,.9)');
  context.fillStyle = '#f4f8ff';
  context.beginPath(); context.arc(150, 95, 30, 0, TAU); context.fill();
  shape('#31507f', [0, 230], [90, 180], [190, 225], [280, 170], [360, 215], [360, 420], [0, 420]);
  shape('#1a2f52', [0, 285], [120, 250], [250, 275], [360, 240], [360, 420], [0, 420]);
  shape('#9db6d8', [70, 420], [110, 345], [205, 312], [150, 285], [185, 262], [198, 264], [176, 285], [245, 314], [185, 350], [200, 420]);
  for (const [x, y, tall] of [[36, 330, 90], [262, 330, 80], [300, 350, 110]]) { context.fillStyle = '#0a1528'; context.beginPath(); context.ellipse(x, y, 13, tall * 0.6, 0, 0, TAU); context.fill(); }
  brush(360, 420);
  // Herod's window: a red sky and a dead tree.
  patch(820, 512, 200, 260, ['#5a0608', '#c3200f', '#ff6a2a']);
  context.strokeStyle = '#120205';
  for (const [wide, ...points] of [[13, [96, 260], [104, 170], [92, 110]], [7, [102, 180], [150, 120], [158, 60]], [6, [98, 140], [50, 90], [44, 30]], [5, [92, 112], [104, 60], [90, 14]], [3, [150, 120], [186, 96]], [3, [50, 90], [14, 78]]]) {
    context.lineWidth = wide;
    context.beginPath(); points.forEach(([x, y]) => context.lineTo(x, y)); context.stroke();
  }
  // Its glow on the stairs that lead up to him.
  patch(820, 790, 200, 220, ['#4a0c0c', '#8e1c10', '#1c0508']);
  context.restore();
}

// Carving. Each shape answers how far a point is from its skin; `melt` joins two forms softly and `cut` scoops one out.
const melt = (a, b, soft) => { const h = Math.max(soft - Math.abs(a - b), 0) / soft; return Math.min(a, b) - h * h * soft / 4; };
const cut = (a, b, soft) => -melt(-a, b, soft);
function egg(x, y, z, cx, cy, cz, rx, ry = rx, rz = rx) {
  const [px, py, pz] = [x - cx, y - cy, z - cz];
  const near = Math.hypot(px / rx, py / ry, pz / rz);
  return near * (near - 1) / (Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz)) || 1);
}
function limb(x, y, z, [ax, ay, az], [bx, by, bz], radius) {
  const [px, py, pz, dx, dy, dz] = [x - ax, y - ay, z - az, bx - ax, by - ay, bz - az];
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - radius;
}
/** The blank a king's face has been worn down to. */
const blankFace = (x, y, z) => melt(egg(x, y, z, 0, 0.08, 0.04, 0.33, 0.46, 0.4), egg(x, y, z, 0, -0.14, 0.1, 0.27, 0.36, 0.36), 0.15);
/** The same king with the hair and ringed beard that time spared. */
function kingHead(sx, y, z) {
  const x = Math.abs(sx);
  const beard = Math.max(egg(x, y, z, 0, -0.42, 0.1, 0.38, 0.5, 0.46) + Math.cos(x * 40) * 0.012 + Math.cos(y * 40) * 0.012, (y + 0.24 - x * x * 5) * 0.6);
  const hair = Math.max(egg(x, y, z, 0, 0.04, -0.12, 0.5, 0.56, 0.44) + Math.cos(y * 40) * 0.014, (z - 0.16 - Math.max(0, y - 0.3) * 1.2) * 0.8);
  return Math.min(blankFace(x, y, z), beard, hair);
}
/** A lion with its lips drawn back. */
function lionHead(sx, y, z) {
  const x = Math.abs(sx);
  const [round, far] = [Math.atan2(y, x), Math.hypot(x, y)];
  let skin = egg(x, y, z, 0, 0, -0.12, 0.64, 0.68, 0.32) + Math.sin(round * 13 + Math.sin(far * 11) * 1.1) * 0.032 * step(0.2, 0.45, far);
  skin = melt(skin, egg(x, y, z, 0.31, 0.36, 0.08, 0.11, 0.12, 0.09), 0.04);
  skin = melt(skin, egg(x, y, z, 0, 0.04, 0.1, 0.33, 0.35, 0.29), 0.05);
  skin = melt(skin, egg(x, y, z, 0.07, -0.13, 0.4, 0.14, 0.12, 0.17), 0.07);
  skin = melt(skin, egg(x, y, z, 0, -0.38, 0.27, 0.15, 0.09, 0.17), 0.05);
  skin = cut(skin, egg(x, y, z, 0, -0.27, 0.48, 0.17, 0.06, 0.26), 0.03);
  skin = melt(skin, limb(x, y, z, [0, 0.14, 0.36], [0, -0.02, 0.53], 0.06), 0.05);
  skin = melt(skin, limb(x, y, z, [0.05, 0.13, 0.39], [0.23, 0.25, 0.25], 0.055), 0.04);
  skin = cut(skin, egg(x, y, z, 0.15, 0.09, 0.45, 0.085, 0.06, 0.12), 0.025);
  return Math.min(skin, egg(x, y, z, 0.15, 0.085, 0.32, 0.065, 0.05, 0.06));
}
const eagleChest = (x, y, z) => egg(x, y, z, 0, 0, 0, 0.27, 0.5, 0.25) + Math.sin(x * 34 + Math.floor(y * 11) * 1.57) * Math.sin(y * 34.5) * 0.014;
/** Its head is turned to watch the hall. */
function eagleHead(x, y, z) {
  let skin = melt(egg(x, y, z, 0, 0.04, 0, 0.36, 0.34, 0.4), egg(x, y, z, 0, -0.5, -0.05, 0.38, 0.5, 0.36), 0.2);
  skin = melt(skin, limb(x, y, z, [-0.12, 0.05, 0.28], [-0.2, 0.01, 0.52], 0.13), 0.08);
  skin = melt(skin, limb(x, y, z, [-0.2, 0.01, 0.52], [-0.24, -0.2, 0.58], 0.05), 0.08);
  for (const side of [-1, 1]) {
    skin = melt(skin, limb(x, y, z, [side * 0.16 - 0.1, 0.17, 0.36], [side * 0.34, 0.2, 0.12], 0.06), 0.04);
    skin = cut(skin, egg(x, y, z, side * 0.22 - 0.06, 0.07, 0.36, 0.08), 0.03);
  }
  return skin;
}

/** A king's head, chin lifted to watch the room, and in gilded bronze the rayed crown that outlasted his face. */
function king(m, metal, tint, a, h, d, size, turn, nod = 0.35) {
  m.carve((x, y, z) => times(tint, 1.1 - 0.75 * step(0.005, 0.02, blankFace(x, y, z))), kingHead, a, h, d, size, { wide: 60, tall: 50, turn, nod, polished: true });
  const at = (round, radius, up) => {
    const [x, y, z] = swung([Math.sin(round) * radius, up, Math.cos(round) * radius * 0.86 - 0.02], turn, nod);
    return [a + x * size, h + y * size, d + z * size];
  };
  const band = [[0.44, 0.34], [0.475, 0.36], [0.455, 0.385], [0.45, 0.46], [0.47, 0.49], [0.43, 0.505]];
  for (let k = 1; k < band.length; k++) metal.sheet(GILT, 28, 1, (u, v) => at((u - 0.5) * TAU, ...band[k - 1].map((value, i) => value + (band[k][i] - value) * v)));
  for (let k = -3; k < 5; k++) metal.rod(GILT, at(k * TAU / 8, 0.45, 0.47), at(k * TAU / 8, 0.6, 0.86), 0.05 * size, 0.006 * size, 8);
}

/** Herod's golden eagle, wings spread over the way out. */
function eagle(m, a, h, d, size) {
  m.carve('#d9a548', eagleChest, a, h, d, size, { wide: 40, tall: 34 });
  m.carve('#d9a548', eagleHead, a, h + 0.6 * size, d + 0.08 * size, size * 0.42, { wide: 40, tall: 34 });
  for (const side of [-1, 1]) {
    for (const [layer, count, reach] of [[0, 15, 1], [1, 12, 0.52], [2, 9, 0.27]]) for (let k = 0; k < count; k++) {
      const t = k / (count - 1);
      const [rx, ry] = [0.16 + 0.98 * t, 0.2 + 0.4 * Math.sin(t * 1.9)];
      const aim = -1.75 + 2 * t ** 1.5;
      const long = (0.62 + 0.42 * t) * reach;
      const wide = 0.115 * (1 - layer * 0.12);
      m.sheet((u, v) => times('#d9a548', (0.62 + v * 0.3) * (1 - Math.abs(u - 0.5) * 0.5)), 4, 8, (u, v) => {
        const across = (side > 0 ? u - 0.5 : 0.5 - u) * wide * 2 * Math.min(1, 0.55 + v * 2) * Math.sqrt(1 - v ** 5);
        const [x, y] = [rx + Math.cos(aim) * v * long + Math.sin(aim) * across, ry + Math.sin(aim) * v * long - Math.cos(aim) * across];
        return [a + side * x * size, h + y * size, d + (0.02 + layer * 0.045 + t * 0.12 - Math.abs(u - 0.5) * 0.05 - (k % 2) * 0.012 - v * v * 0.05) * size];
      });
    }
    // The leading edge of the wing, and a gripping foot.
    for (let k = 0; k < 6; k++) {
      const at = t => [a + side * (0.12 + 1.03 * t) * size, h + (0.23 + 0.4 * Math.sin(t * 1.9)) * size, d + (0.12 + t * 0.1) * size];
      m.rod(GILT, at(k / 6), at((k + 1) / 6), (0.085 - k * 0.008) * size, (0.077 - k * 0.008) * size, 10);
    }
    m.rod(GILT, [a + side * 0.13 * size, h - 0.4 * size, d + 0.05], [a + side * 0.16 * size, h - 0.66 * size, d + 0.09], 0.07 * size, 0.045 * size);
    for (const toe of [-1, 0, 1]) m.rod(GILT, [a + side * 0.16 * size, h - 0.64 * size, d + 0.09], [a + (side * 0.16 + toe * 0.09) * size, h - 0.72 * size, d + 0.09 + 0.17 * size], 0.035 * size, 0.012 * size);
  }
}

/** Soot, cobweb and damp, in that order, for `mark`. */
function markSheet() {
  const roll = dice(99);
  const texture = drawing(512, 512, context => {
    const puff = (x, y, r, alpha) => {
      const glow = context.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(255,255,255,${alpha})`);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = glow;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const cell = (n, draw) => {
      const [x, y] = [(n % 2) * 256, n > 1 ? 256 : 0];
      context.save(); context.beginPath(); context.rect(x, y, 256, 256); context.clip(); context.translate(x, y); draw(); context.restore();
    };
    cell(0, () => { for (let k = 0; k < 90; k++) { const t = roll(); puff(128 + roll(-1, 1) * (14 + t * 52), 230 - t * 160, 16 + t * 34, 0.2 * (1 - t * 0.75)); } });
    cell(1, () => {
      context.strokeStyle = 'rgba(255,255,255,.62)';
      const at = (turn, far) => [Math.cos(turn) * far, Math.sin(turn) * far];
      const spokes = [0.02, 0.27, 0.55, 0.83, 1.1, 1.32, 1.55].map(turn => [turn, roll(190, 250)]);
      context.lineWidth = 2.2;
      for (const [turn, far] of spokes) { context.beginPath(); context.moveTo(0, 0); context.lineTo(...at(turn, far)); context.stroke(); }
      context.lineWidth = 1.5;
      for (let ring = 1; ring < 8; ring++) for (let k = 1; k < spokes.length; k++) {
        if (roll() < 0.12) continue;
        const [p, q] = [spokes[k - 1], spokes[k]].map(([turn, far]) => [turn, far * ring / 8.4]);
        context.beginPath(); context.moveTo(...at(...p)); context.quadraticCurveTo(...at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 * 0.86), ...at(...q)); context.stroke();
      }
      puff(0, 0, 90, 0.25);
    });
    cell(2, () => {
      for (let k = 0; k < 26; k++) {
        const [x, long, wide] = [roll(50, 206), roll(60, 230), roll(5, 20)];
        for (let y = 0; y < long; y += 5) puff(x + Math.sin(y * 0.05 + k) * 3, 8 + y, wide * (1 - y / long * 0.6), 0.11 * (1 - y / long));
      }
    });
  });
  texture.flipY = false;
  return texture;
}

/** Courses of dressed stone with the sunken margins Herod's masons were known for. `gaps` keep openings clear. */
function courses(m, roll, tint, a0, a1, h0, h1, { rows, length = 1.1, raise = 0.05, rough = 0, fine = 1, gaps = () => [], ground = INK, spread = 0.09 }) {
  const tall = (h1 - h0) / rows;
  for (let row = 0; row < rows; row++) {
    const low = h0 + row * tall;
    const open = [[a0, a0], ...gaps(low, low + tall).sort((p, q) => p[0] - q[0]), [a1, a1]];
    for (let k = 1; k < open.length; k++) {
      const [from, to] = [open[k - 1][1], open[k][0]];
      if (ground && to > from) m.face(ground, [from, low, 0], [to, low, 0], [to, low + tall, 0], [from, low + tall, 0]);
      if (to - from < 0.08) continue;
      const count = Math.max(1, Math.round((to - from) / length));
      const cuts = Array.from({ length: count + 1 }, (_, i) => (i === 0 ? from : i === count ? to
        : from + (to - from) * (i + (row % 2 ? 0.2 : -0.2) + roll(-0.1, 0.1)) / count));
      for (let i = 0; i < count; i++) {
        const colour = mix(times(tint, 1 + roll(-spread, spread)), PALE, roll(0, 0.1));
        const [l, r, b, t] = [cuts[i] + 0.012, cuts[i + 1] - 0.012, low + 0.012, low + tall - 0.012];
        if (rough) {
          // Hewn stone: a lumpy face that falls away to its joints.
          const [across, up] = [Math.max(4, Math.round((r - l) / 0.15 * fine)), Math.round(5 * fine)];
          const lumps = Array.from({ length: 12 }, () => roll(0.4, 1));
          const lump = (u, v) => {
            const [x, y] = [u * 2.99, v * 1.99];
            const [i0, j0] = [Math.floor(x), Math.floor(y)];
            const [fx, fy] = [step(0, 1, x - i0), step(0, 1, y - j0)];
            const at = (i, j) => lumps[j * 4 + i];
            return (at(i0, j0) * (1 - fx) + at(i0 + 1, j0) * fx) * (1 - fy) + (at(i0, j0 + 1) * (1 - fx) + at(i0 + 1, j0 + 1) * fx) * fy;
          };
          m.sheet((u, v) => times(colour, 0.45 + 0.55 * Math.min(1, 5 * Math.min(u * 2, 2 - u * 2, v, 1 - v))), across, up, (u, v) => {
            const round = Math.min(1, 1 - Math.max(Math.abs(u * 2 - 1) ** 9, Math.abs(v * 2 - 1) ** 5));
            return [l + (r - l) * u, b + (t - b) * v, -0.01 + (raise + rough * lump(u, v)) * round];
          });
        } else {
          m.block(times(colour, 0.93), l, b, -0.02, r, t, raise * 0.5, 0.012);
          const margin = Math.min(0.05, (r - l) / 5);
          m.block(colour, l + margin, b + margin, 0, r - margin, t - margin, raise, 0.02);
        }
      }
    }
  }
}

/** A round-headed opening: { a, r, foot, spring }. */
const halfWidth = ({ r, spring }, h) => (h <= spring ? r : Math.sqrt(Math.max(0, r * r - (h - spring) ** 2)));
const gapsFor = (arches, ring) => (low, high = low) => arches.flatMap(arch => {
  const w = halfWidth({ ...arch, r: arch.r + ring }, (low + high) / 2);
  return w > 0 ? [[arch.a - w, arch.a + w]] : [];
});

/** The plain wall behind the stones, cut away around its arches, with each recess drawn inside. */
function arcade(m, roll, tint, a0, a1, h1, arches, { depth, ring = 0.2, stones = 9, raise = 0.08, inside = HEWN, ground = INK }) {
  let from = a0;
  for (const { a, r } of [...arches, { a: a1, r: 0 }]) {
    m.face(ground, [from, 0, 0], [a - r, 0, 0], [a - r, h1, 0], [from, h1, 0]);
    from = a + r;
  }
  for (const { a, r, foot = 0, spring } of arches) {
    if (foot) m.face(ground, [a - r, 0, 0], [a + r, 0, 0], [a + r, foot, 0], [a - r, foot, 0]);
    const arc = u => [a - Math.cos(u * Math.PI) * r, spring + Math.sin(u * Math.PI) * r];
    m.sheet(ground, 14, 1, (u, v) => { const [x, y] = arc(u); return [x, y + (h1 - y) * v, 0]; });
    // Recess: darker the deeper it goes.
    const dark = v => mix(times(inside, 0.75), INK, 0.25 + v * 0.65);
    m.sheet((u, v) => dark(1 - v), 1, 3, (u, v) => [a - r, foot + (spring - foot) * u, -depth * (1 - v)]);
    m.sheet((u, v) => dark(v), 1, 3, (u, v) => [a - r + 2 * r * u, foot, -depth * v]);
    m.sheet((u, v) => dark(v), 12, 3, (u, v) => { const [x, y] = arc(1 - u); return [x, y, -depth * v]; });
    m.face(dark(0.85), [a - r, foot, -depth], [a + r, foot, -depth], [a + r, spring, -depth], [a - r, spring, -depth]);
    m.sheet(dark(0.95), 12, 1, (u, v) => { const [x, y] = arc(u); return [x, spring + (y - spring) * v, -depth]; });
    // The ring of wedge stones, with a proud keystone.
    for (let k = 0; k < stones; k++) {
      const key = k === (stones - 1) / 2;
      const wide = ring * (key ? 1.3 : roll(0.92, 1.06));
      const out = raise * (key ? 1.7 : roll(0.8, 1.15));
      const colour = mix(times(tint, 1 + roll(-0.1, 0.1)), PALE, key ? 0.25 : 0.05);
      const turn = u => Math.PI * (1 - (k + 0.03 + u * 0.94) / stones);
      const at = (u, radius, d) => [a + Math.cos(turn(u)) * radius, spring + Math.sin(turn(u)) * radius, d];
      const edge = 0.02;
      m.sheet((u, v) => times(colour, u % 1 && v % 1 ? 1 : 0.6), 5, 4, (u, v) => at(u, r + wide * v, u % 1 && v % 1 ? out : out - edge));
      m.sheet(times(colour, 0.7), 3, 1, (u, v) => at(u, r, -0.12 + (out - edge + 0.12) * v));
      m.sheet(times(colour, 0.9), 3, 1, (u, v) => at(u, r + wide, (out - edge) * (1 - v)));
      m.face(times(colour, 0.5), at(1, r + wide, 0), at(1, r + wide, out - edge), at(1, r, out - edge), at(1, r, 0));
      m.face(times(colour, 0.5), at(0, r, 0), at(0, r, out - edge), at(0, r + wide, out - edge), at(0, r + wide, 0));
    }
    // Its jambs.
    const tall = (spring - foot) / 3;
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
      const [l, rr] = [a + side * r, a + side * (r + ring * (k % 2 ? 0.8 : 1.15))];
      m.block(times(tint, 1 + roll(-0.1, 0.1)), Math.min(l, rr), foot + tall * k + 0.01, -0.12, Math.max(l, rr), foot + tall * (k + 1) - 0.01, raise, 0.025);
    }
  }
}

/** A fluted half column with a leafy capital, standing against a wall. */
function column(m, metal, a, height, r = 0.23) {
  const d = 0.05;
  const [from, to] = [-1.75, 1.75];
  m.block(PALE, a - r - 0.09, 0, 0, a + r + 0.09, 0.13, d + r + 0.08, 0.015);
  m.lathe(PALE, a, d, [[r + 0.07, 0.13], [r + 0.085, 0.17], [r + 0.07, 0.21], [r + 0.02, 0.235], [r + 0.05, 0.27], [r + 0.03, 0.3], [r, 0.32]], 16, from, to);
  const neck = height - 0.52;
  const flutes = 14;
  // Each flute is a hollow between two sharp edges. The hollows are painted darker so they read from the sofa.
  m.sheet(u => (Math.floor(u * flutes * 4) % 4 % 3 ? times(PALE, 0.74) : PALE), flutes * 4, 5, (u, v) => {
    const turn = from + (to - from) * u;
    const hollow = Math.abs(Math.sin(u * flutes * Math.PI)) * 0.028;
    const radius = (r - hollow) * (1 - 0.13 * v * v);
    return [a + Math.sin(turn) * radius, 0.32 + (neck - 0.32) * v, d + Math.cos(turn) * radius];
  }, true);
  metal.lathe(GILT, a, d, [[r * 0.9, neck - 0.02], [r + 0.02, neck + 0.01], [r * 0.9, neck + 0.05]], 14, from, to);
  m.lathe(times(PALE, 0.7), a, d, [[r * 0.86, neck], [r * 0.9, neck + 0.2], [r * 1.25, neck + 0.4]], 12, from, to);
  for (const [tier, count, tall, lean] of [[0, 7, 0.24, 0.1], [1, 6, 0.4, 0.13]]) for (let k = 0; k < count; k++) {
    const turn = from + (to - from) * (k + 0.5) / count;
    m.sheet((u, v) => times(PALE, 0.9 + v * 0.2), 2, 4, (u, v) => {
      const wide = 0.085 * Math.sin(Math.PI * (0.22 + v * 0.7)) * (u - 0.5) * 2;
      const radius = r * 0.93 + tier * 0.01 + lean * v * v * v - Math.abs(u - 0.5) * 0.03;
      const h = neck + 0.03 + tall * Math.sin(v * 1.9) / Math.sin(1.57);
      return [a + Math.sin(turn) * radius + Math.cos(turn) * wide, h, d + Math.cos(turn) * radius - Math.sin(turn) * wide];
    });
  }
  m.block(PALE, a - r - 0.1, height - 0.11, 0, a + r + 0.1, height, d + r + 0.1, 0.025);
}

/** Dado, dressed stone, painted frieze, dentils and cornice along one stretch of hall wall. */
function dressedWall({ stone: m, plaster, metal }, roll, a0, a1, gaps = () => []) {
  courses(m, roll, ASHLAR, a0, a1, 1.36, 2.44, { rows: 3, length: 0.95, raise: 0.05, gaps, spread: 0.07 });
  const runs = [];
  let from = a0;
  for (const [l, r] of [...gaps(0.5), [a1, a1]]) { if (l - from > 0.05) runs.push([from, l]); from = r; }
  for (const [l, r] of runs) {
    m.block(times(PALE, 0.72), l, 0, 0, r, 0.2, 0.08, 0.02);
    plaster.block('#ffffff', l, 0.2, 0, r, 1.28, 0.025, 0);
    const count = Math.max(1, Math.round((r - l) / 1.05));
    for (let k = 0; k < count; k++) {
      const [p, q] = [l + (r - l) * k / count + 0.09, l + (r - l) * (k + 1) / count - 0.09];
      if (q - p < 0.2) continue;
      // Panels are lines of tired ochre round a darker field.
      plaster.block('#c9a27c', p, 0.31, 0.01, q, 1.17, 0.036, 0.006);
      plaster.block('#8a7d86', p + 0.035, 0.345, 0.01, q - 0.035, 1.135, 0.045, 0.006);
    }
    m.block(PALE, l, 1.27, 0, r, 1.36, 0.1, 0.025);
  }
  // The frieze: lozenges on navy, small enough to stay a border.
  m.face('#232f47', [a0, 2.44, 0.03], [a1, 2.44, 0.03], [a1, 2.8, 0.03], [a0, 2.8, 0.03]);
  metal.block(GILT, a0, 2.42, 0, a1, 2.47, 0.07, 0.015);
  const count = Math.round((a1 - a0) / 0.42);
  for (let k = 0; k < count; k++) {
    const a = a0 + (a1 - a0) * (k + 0.5) / count;
    const gem = (tint, w, h, d) => m.face(tint, [a, 2.635 - h, d], [a + w, 2.635, d], [a, 2.635 + h, d], [a - w, 2.635, d]);
    gem(k % 2 ? '#5c2826' : '#74562f', 0.17, 0.125, 0.034);
    gem(PALE, 0.075, 0.055, 0.038);
  }
  m.block(PALE, a0, 2.79, 0, a1, 2.84, 0.09, 0.01);
  for (let a = a0 + 0.06; a < a1 - 0.08; a += 0.17) m.block(PALE, a, 2.84, 0, a + 0.09, 2.95, 0.13, 0.008);
  m.block(times(PALE, 0.6), a0, 2.84, 0, a1, 2.95, 0.05, 0);
  m.block(PALE, a0, 2.95, 0, a1, 3.05, 0.17, 0.03);
  m.block(times(PALE, 1.04), a0, 3.05, 0, a1, 3.16, 0.24, 0.04);
}

/** The wall seen from above: a rubble core between two rows of coping stones. */
function coping(m, roll, a0, a1, h, back, front, dim = 1) {
  m.block(times(ASHLAR, 0.5), a0, h - 0.16, back, a1, h - 0.03, front, 0);
  const count = Math.round((a1 - a0) / 0.85);
  for (let k = 0; k < count; k++) {
    const [l, r] = [a0 + (a1 - a0) * k / count + 0.008, a0 + (a1 - a0) * (k + 1) / count - 0.008];
    m.block(times(PALE, roll(0.86, 1) * dim), l, h - 0.15, back + (front - back) * 0.42, r, h, front, 0.03);
    m.block(times(ASHLAR, roll(0.7, 0.85) * dim), l + 0.1, h - 0.15, back, r, h - 0.02, back + (front - back) * 0.38, 0.03);
  }
}

/** A heavy hanging on an iron pole, moth-eaten and torn along the bottom. */
function hanging({ cloth, metal }, roll, a, wide, h0, h1, [ground, band, line]) {
  const seed = roll(0, 50);
  const torn = u => h0 + 0.09 * Math.abs(Math.sin(u * 11 + seed)) + 0.13 * Math.max(0, Math.sin(u * 23 + seed * 2)) ** 3 + 0.05 * Math.sin(u * 61 + seed);
  const tint = (u, v) => {
    const age = 0.45 + 0.55 * step(0, 0.4, v);
    const pick = () => {
      if (Math.abs(u - 0.5) > 0.42 || v > 0.94) return band;
      const row = Math.floor(v * 20);
      return [4, 8, 12, 16].includes(row) ? band : [3, 5, 11, 13].includes(row) ? line : ground;
    };
    return times(pick(), age * (0.8 + 0.3 * Math.cos(u * TAU * 3 + seed)));
  };
  cloth.sheet(tint, 44, 40, (u, v) => [a - wide / 2 + wide * u + Math.sin(v * 5 + seed) * 0.012, torn(u) + (h1 - torn(u)) * v,
    0.17 + Math.sin(u * TAU * 3 + seed) * 0.045 * (1.15 - v * 0.5) + Math.sin(u * TAU * 7 + v * 3) * 0.008]);
  metal.rod(IRON, [a - wide / 2 - 0.12, h1 + 0.01, 0.17], [a + wide / 2 + 0.12, h1 + 0.01, 0.17], 0.032, 0.032, 10);
  for (const side of [-1, 1]) metal.rod(IRON, [a + side * (wide / 2 + 0.11), h1 + 0.01, 0.17], [a + side * (wide / 2 + 0.24), h1 + 0.01, 0.17], 0.055, 0.005, 10);
}

/** The stone surround and iron bars of a window. */
function nightWindow(m, metal, a, wide, h0, h1) {
  for (const [l, r] of [[a - wide / 2 - 0.13, a - wide / 2], [a + wide / 2, a + wide / 2 + 0.13]]) m.block(PALE, l, h0, 0, r, h1, 0.17, 0.02);
  m.block(PALE, a - wide / 2 - 0.2, h1, 0, a + wide / 2 + 0.2, h1 + 0.14, 0.21, 0.03);
  m.block(PALE, a - wide / 2 - 0.22, h0 - 0.12, 0, a + wide / 2 + 0.22, h0, 0.26, 0.03);
  // Iron bars with a cross strap. Nobody climbs out this way.
  for (let k = 0; k < 5; k++) { const x = a + wide * ((k + 0.5) / 5 - 0.5); metal.rod(IRON, [x, h0, 0.12], [x, h1, 0.12], 0.024, 0.024, 8); }
  for (const t of [0.33, 0.68]) metal.block(IRON, a - wide / 2, h0 + (h1 - h0) * t - 0.025, 0.1, a + wide / 2, h0 + (h1 - h0) * t + 0.025, 0.155, 0.01);
}

/** Bracket and bowl. The flame is drawn separately because it moves. */
function sconce(metal, a, h, iron) {
  const tint = iron ? IRON : BRONZE;
  metal.boss(tint, a, h - 0.38, [[0.15, 0], [0.15, 0.06], [0.1, 0.09], [0.1, 0.12], [0, 0.13]], 12);
  metal.block(tint, a - 0.03, h - 0.42, 0.08, a + 0.03, h - 0.35, 0.4, 0.01, true);
  metal.lathe(iron ? '#667089' : GILT, a, 0.36, [[0.03, h - 0.46], [0.05, h - 0.33], [0.045, h - 0.26], [0.15, h - 0.17], [0.2, h - 0.06], [0.215, h - 0.03], [0.17, h - 0.03], [0.13, h - 0.12]], 28);
}

/** A six-petalled rosette, the favourite ornament of Judean stone carvers. */
function petals(m, tint, a, h, r, d, raise = 0.012) {
  for (let k = 0; k < 6; k++) {
    const turn = k * Math.PI / 3;
    m.sheet(tint, 2, 8, (u, v) => {
      const long = r * (0.05 + v * 0.95);
      const wide = (Math.sqrt(Math.max(0, r * r - (long - r / 2) ** 2)) - r * 0.866) * (u - 0.5) * 1.75;
      return [a + Math.sin(turn) * long + Math.cos(turn) * wide, h + Math.cos(turn) * long - Math.sin(turn) * wide, d + (u === 0.5 ? raise : 0)];
    });
  }
}

function hallFloor(m, roll) {
  const slab = (tint, x0, z0, x1, z1, lift = 0) => m.block(tint, x0 + 0.014, TOP - 0.16, z0 + 0.014, x1 - 0.014, TOP + lift, z1 - 0.014, 0.02);
  const [low, right, near] = [0.85, 23.15, 7.15];
  m.within((a, h, d) => [a, h, d]);
  m.face('#1c1917', [0, TOP - 0.05, 8], [24, TOP - 0.05, 8], [24, TOP - 0.05, 0], [0, TOP - 0.05, 0]);
  // The edge of the room is one row of darker slabs, then a thin inlaid line, then the calm middle.
  const rim = '#75675a';
  for (let k = 0; k < 20; k++) {
    slab(times(rim, roll(0.92, 1.05)), k * 1.2, 0, (k + 1) * 1.2, 0.6);
    slab(times(rim, roll(0.92, 1.05)), k * 1.2, 7.4, (k + 1) * 1.2, 8);
  }
  for (let k = 0; k < 6; k++) for (const x of [0, 23.4]) slab(times(rim, roll(0.92, 1.05)), x, 0.6 + k * 6.8 / 6, x + 0.6, 0.6 + (k + 1) * 6.8 / 6);
  const chain = (x, z, k) => m.block(k % 2 ? '#5f322d' : '#3d4657', x - 0.075, TOP - 0.1, z - 0.075, x + 0.075, TOP, z + 0.075, 0.008);
  m.block('#7b6c5a', 0.6, TOP - 0.1, 0.6, 23.4, TOP - 0.004, 7.4, 0);
  for (let k = 0; k < 92; k++) { const x = 0.85 + k * 22.3 / 91; chain(x, 0.725, k); chain(x, 7.275, k); }
  for (let k = 1; k < 26; k++) { const z = 0.725 + k * 6.55 / 26; chain(0.725, z, k); chain(23.275, z, k); }
  const [cols, rows] = [17, 5];
  const [w, t] = [(right - low) / cols, (near - low) / rows];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const [x, z] = [low + col * w, low + row * t];
    const tint = mix(times('#94856f', roll(0.94, 1.05)), '#7d6c68', roll(0, 0.4));
    if (roll() < 0.22) {
      const cut = z + t * roll(0.4, 0.6);
      slab(tint, x, z, x + w, cut);
      slab(times(tint, roll(0.93, 1.05)), x, cut, x + w, z + t, -0.006);
    } else slab(tint, x, z, x + w, z + t, roll(-0.008, 0));
  }
  // The medallion on the way from the stair to the lamp.
  const { x, z, r } = MEDALLION;
  const [cream, wine, slate, ochre] = ['#a08f74', '#64302c', '#363f50', '#85652f'];
  m.within((a, h, d) => [x + a, TOP + 0.006 + d, z - h]);
  const s = r + 0.22;
  m.face(wine, [-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0]);
  m.face(cream, [-s + 0.06, -s + 0.06, 0.002], [s - 0.06, -s + 0.06, 0.002], [s - 0.06, s - 0.06, 0.002], [-s + 0.06, s - 0.06, 0.002]);
  for (const [ca, ch] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const points = [[s - 0.13, s - 0.13], [s - 0.75, s - 0.13], [s - 0.13, s - 0.75]].map(([a, h]) => [a * ca, h * ch, 0.004]);
    m.face(slate, ...(ca * ch > 0 ? points : points.reverse()));
  }
  const ring = (radius, wide, count, tints, lift) => {
    for (let k = 0; k < count; k++) {
      const [from, to] = [(k + 0.05) / count * TAU, (k + 0.95) / count * TAU];
      const at = (turn, rr) => [Math.cos(turn) * rr, Math.sin(turn) * rr, lift];
      m.face(times(tints[k % tints.length], roll(0.9, 1.08)), at(from, radius - wide), at(from, radius), at(to, radius), at(to, radius - wide));
    }
  };
  const disc = (tint, radius, lift) => m.sheet(tint, 48, 1, (u, v) => [Math.cos(u * TAU) * radius * (1 - v), Math.sin(u * TAU) * radius * (1 - v), lift]);
  disc('#2c2623', r, 0.005);
  ring(r, 0.09, 96, [slate], 0.006);
  ring(r - 0.1, 0.09, 90, [cream, cream, ochre], 0.006);
  ring(r - 0.2, 0.22, 36, [wine, cream], 0.006);
  ring(r - 0.43, 0.09, 72, [cream, cream, ochre], 0.006);
  disc(slate, r - 0.53, 0.006);
  for (let k = 0; k < 6; k++) {
    const turn = k * Math.PI / 3;
    m.sheet(wine, 6, 1, (u, v) => { const q = turn + (u - 0.5) * 0.62; const rr = (r - 0.6) * (v ? 1 : 0.86 - Math.cos((u - 0.5) * 3) * 0.12); return [Math.sin(-q) * -rr, Math.cos(q) * rr, 0.008]; });
  }
  petals(m, cream, 0, 0, r - 0.58, 0.009, 0);
  m.within((a, h, d) => [a, h, d]);
}

function storeFloor(m, roll) {
  m.face('#0d1017', [2, -0.06, 16], [20, -0.06, 16], [20, -0.06, 8], [2, -0.06, 8]);
  const rows = [8, 9.1, 10.3, 11.3, 12.5, 13.6, 14.9, 16];
  for (let row = 1; row < rows.length; row++) {
    let x = 2;
    while (x < 20) {
      const wide = roll(1.1, 2.1);
      const end = 20 - x - wide < 0.8 ? 20 : x + wide;
      // Two thousand trips between the stair and the scales have worn a paler path.
      const worn = 1 - step(0.4, 2.6, Math.abs((rows[row] + rows[row - 1]) / 2 - 12.2));
      const tint = mix(mix(times('#59637a', roll(0.85, 1.12)), '#665f6c', roll(0, 0.35)), '#7d8696', worn * 0.4);
      m.block(tint, x + 0.02, -0.2, rows[row - 1] + 0.02, end - 0.02, roll(-0.02, 0), rows[row] - 0.02, 0.04);
      x = end;
    }
  }
}

/** Eight treads, dished in the middle by use, between two low sloping walls. */
function stair(m, roll) {
  m.within((a, h, d) => [a, h, d]);
  const count = 8;
  const [run, rise] = [(STAIR.z1 - STAIR.z0) / count, TOP / count];
  for (let k = 0; k < count; k++) {
    const y = TOP - rise * (k + 0.5);
    const [z0, z1] = [STAIR.z0 + run * k, STAIR.z0 + run * (k + 1) + 0.03];
    const tint = mix(times('#b8a489', roll(0.95, 1.05)), '#8b94aa', k / count * 0.75);
    const dish = u => 0.05 * Math.sin(u * Math.PI) ** 2;
    const wide = u => 10.08 + 2.84 * u;
    m.sheet(u => mix(tint, PALE, 0.28 * Math.sin(u * Math.PI) ** 2), 12, 1, (u, v) => [wide(u), y - dish(u), z1 - 0.04 - (z1 - z0) * v]);
    m.sheet(times(tint, 1.12), 12, 1, (u, v) => [wide(u), y - dish(u) - 0.045 * (1 - v), z1 - 0.04 * v]);
    m.sheet(times(tint, 0.62), 12, 1, (u, v) => [wide(u), y - rise - 0.06 + (rise + 0.015 - dish(u)) * v, z1 - 0.012]);
  }
  for (const x of [9.85, 12.9]) {
    const cap = (z, lift) => TOP * (STAIR.z1 - z) / 3 + lift;
    const [l, r] = [x, x + 0.25];
    // The outer cheek, coursed to match the wall it leans on.
    for (let row = 0; row < 5; row++) {
      const [low, high] = [row * 0.4, (row + 1) * 0.4];
      const reach = STAIR.z1 - low / TOP * 3;
      const top = STAIR.z1 - high / TOP * 3;
      const cut = 8 + (reach - 8) * (row % 2 ? 0.4 : 0.55);
      const colour = () => mix(times(HEWN, roll(0.92, 1.12)), '#a08c78', 0.35);
      if (top - cut > 0.1) {
        m.face(colour(), [r, low + 0.01, cut - 0.012], [r, low + 0.01, 8], [r, high - 0.01, 8], [r, high - 0.01, cut - 0.012]);
        m.face(colour(), [r, low + 0.01, reach], [r, low + 0.01, cut + 0.012], [r, high - 0.01, cut + 0.012], [r, high - 0.01, top]);
      } else m.face(colour(), [r, low + 0.01, reach], [r, low + 0.01, 8], [r, high - 0.01, 8], [r, high - 0.01, top]);
      m.face(INK, [r - 0.01, low, reach], [r - 0.01, low, 8], [r - 0.01, high, 8], [r - 0.01, high, top]);
    }
    for (let k = 0; k < 4; k++) {
      const [z0, z1] = [8.02 + k * 0.72, 8.01 + (k + 1) * 0.72 - 0.02];
      const tint = mix(times(PALE, roll(0.8, 0.9)), '#8b93a8', k * 0.15);
      const [p, q] = [l - 0.03, r + 0.03];
      m.face(tint, [p, cap(z1, 0.14), z1], [q, cap(z1, 0.14), z1], [q, cap(z0, 0.14), z0], [p, cap(z0, 0.14), z0]);
      m.face(times(tint, 0.85), [q, cap(z1, 0), z1], [q, cap(z0, 0), z0], [q, cap(z0, 0.14), z0], [q, cap(z1, 0.14), z1]);
      m.face(times(tint, 0.8), [p, cap(z1, 0), z1], [q, cap(z1, 0), z1], [q, cap(z1, 0.14), z1], [p, cap(z1, 0.14), z1]);
    }
    m.block('#7c7672', l - 0.04, 0, 10.84, r + 0.04, 0.34, 11.08, 0.03);
    m.block(PALE, l - 0.05, TOP, 7.84, r + 0.05, TOP + 0.36, 8.12, 0.03);
    m.block(PALE, l - 0.08, TOP + 0.36, 7.81, r + 0.08, TOP + 0.43, 8.15, 0.025);
  }
}

/** The great gate stands proud of the wall and taller than it, so it is the first thing anyone sees. */
function gate({ stone: m, metal, cloth }, roll) {
  const { x0, x1, crown, back, out } = GATE;
  const { x0: left, x1: right } = DOOR;
  m.within(hallBack);
  // Core, in three parts around the opening.
  m.block(times(PALE, 0.5), x0, 0, back, left, crown, out, 0);
  m.block(times(PALE, 0.5), right, 0, back, x1, crown, out, 0);
  m.block(times(PALE, 0.5), left, DOOR_TOP, back, right, crown, out, 0);
  m.within((a, h, d) => hallBack(a, h, d + out));
  const pale = '#b09a7c';
  for (const [l, r] of [[x0, left - 0.36], [right + 0.36, x1]]) {
    m.block(PALE, l - 0.05, 0, 0, r + 0.03, 0.26, 0.12, 0.03);
    courses(m, roll, pale, l, r, 0.26, 2.95, { rows: 6, length: 0.8, raise: 0.055, spread: 0.06, ground: null });
  }
  // Stepped jambs and lintel, then a carved band of rosettes.
  for (const [wide, deep, tint] of [[0.38, 0.09, PALE], [0.25, 0.14, times(PALE, 1.08)], [0.12, 0.19, PALE]]) {
    for (const [l, r] of [[left - wide, left], [right, right + wide]]) m.block(tint, l, 0, -0.4, r, DOOR_TOP + wide, deep, 0.02);
    m.block(tint, left - wide, DOOR_TOP, -0.4, right + wide, DOOR_TOP + wide, deep, 0.02);
  }
  metal.within((a, h, d) => hallBack(a, h, d + out));
  for (const [l, r] of [[left - 0.045, left - 0.005], [right + 0.005, right + 0.045]]) metal.block(GILT, l, 0, 0.1, r, DOOR_TOP + 0.04, 0.205, 0.008);
  metal.block(GILT, left - 0.045, DOOR_TOP + 0.005, 0.1, right + 0.045, DOOR_TOP + 0.045, 0.205, 0.008);
  m.block(PALE, x0 - 0.06, 3.17, 0, x1 + 0.06, 3.26, 0.24, 0.03);
  // Two old kings look down from the piers, lit from below.
  for (const a of PIERS) {
    king(m, metal, '#c9bba6', a, 2.76, 0.08, 0.56, 0.35, 0.18);
    m.block(PALE, a - 0.24, 2.28, 0, a + 0.24, 2.37, 0.3, 0.03);
  }
  m.within(hallBack);
  // The threshold and the runner that leads to it.
  m.block('#a39379', left, -0.1, back, right, 0.03, 0.34, 0.02);
  cloth.within((a, h, d) => [DOOR.x + a, TOP + 0.012 + d, 4 - h]);
  const [w, long] = [1.12, 3.55];
  const rug = (tint, a0, h0, a1, h1, lift) => cloth.face(tint, [a0, h0, lift], [a1, h0, lift], [a1, h1, lift], [a0, h1, lift]);
  const wine = '#5a171b';
  rug('#594224', -w, 0, w, long, 0);
  rug(wine, -w + 0.05, 0.05, w - 0.05, long - 0.05, 0.002);
  rug('#594224', -w + 0.17, 0.17, w - 0.17, long - 0.17, 0.004);
  rug('#171e2b', -w + 0.2, 0.2, w - 0.2, long - 0.2, 0.006);
  rug(wine, -w + 0.4, 0.4, w - 0.4, long - 0.4, 0.008);
  for (let k = 0; k < 14; k++) for (const a of [-w + 0.3, w - 0.3]) {
    const h = 0.32 + k * (long - 0.64) / 13;
    cloth.face(k % 2 ? '#8f7f62' : '#7a3a2c', [a, h - 0.08, 0.01], [a + 0.06, h, 0.01], [a, h + 0.08, 0.01], [a - 0.06, h, 0.01]);
  }
  for (let k = 0; k < 4; k++) {
    const h = 0.75 + k * (long - 1.5) / 3;
    for (const [size, tint] of [[0.4, '#594224'], [0.35, '#171e2b'], [0.2, '#8f7f62'], [0.1, wine]]) cloth.face(tint, [0, h - size, 0.01 + (0.4 - size) * 0.02], [size * 1.3, h, 0.01 + (0.4 - size) * 0.02], [0, h + size, 0.01 + (0.4 - size) * 0.02], [-size * 1.3, h, 0.01 + (0.4 - size) * 0.02]);
  }
  for (let k = 0; k < 24; k++) { const a = -w + 0.03 + k * (2 * w - 0.09) / 23; rug('#8f7f62', a, -0.14, a + 0.035, 0, 0); }
}

/** The frieze, battlements and eagle over the great door, kept apart so they can fold away when the study opens. */
function gateCrown({ stone: m, metal }) {
  const { x0, x1, crown, top, back, out } = GATE;
  const roll = dice(77);
  m.within(hallBack);
  m.block(times(PALE, 0.5), x0, crown, back, x1, top, out, 0);
  m.within((a, h, d) => [x1 + d, TOP + h, out - a]);
  courses(m, roll, '#b09a7c', 0, out - back, crown, top, { rows: 2, length: 0.5, raise: 0.03, ground: null });
  for (const mason of [m, metal]) mason.within((a, h, d) => hallBack(a, h, d + out));
  m.face('#2a2024', [x0, 3.26, 0.03], [x1, 3.26, 0.03], [x1, 3.74, 0.03], [x0, 3.74, 0.03]);
  for (let k = 0; k < 9; k++) {
    const a = x0 + (x1 - x0) * (k + 0.5) / 9;
    if (k % 2 === 0) metal.carve(BRONZE, lionHead, a, 3.5, 0.06, 0.34, { wide: 30, tall: 22 });
    else for (const off of [-0.13, 0, 0.13]) m.block(PALE, a + off - 0.045, 3.28, 0.02, a + off + 0.045, 3.72, 0.075, 0.02);
  }
  for (let a = x0 + 0.03; a < x1 - 0.1; a += 0.182) m.block(PALE, a, 3.74, 0, a + 0.1, 3.86, 0.15, 0.01);
  m.block(times(PALE, 0.6), x0, 3.74, 0, x1, 3.86, 0.06, 0);
  m.block(PALE, x0 - 0.08, 3.86, back - out, x1 + 0.12, 3.96, 0.22, 0.03);
  m.block(times(PALE, 1.05), x0 - 0.12, 3.96, back - out, x1 + 0.18, 4.07, 0.3, 0.04);
  // Crow-stepped battlements either side of the king's eagle.
  for (const a of [x0 + 0.4, x0 + 1.3, x1 - 1.3, x1 - 0.4]) {
    for (const [wide, h] of [[0.4, 0], [0.27, 0.15], [0.14, 0.3]]) m.block(times(PALE, 1 - h * 0.1), a - wide, 4.07 + h, -0.3, a + wide, 4.22 + h, 0.1, 0.03);
  }
  m.block(PALE, DOOR.x - 0.62, 4.07, -0.34, DOOR.x + 0.62, 4.2, 0.24, 0.04);
  m.block(times(PALE, 0.9), DOOR.x - 0.48, 4.2, -0.3, DOOR.x + 0.48, 4.3, 0.18, 0.04);
  eagle(metal, DOOR.x, 5.02, -0.08, 1.05);
}

function captainsDoorway({ stone: m, metal, cloth }, roll, arch) {
  const { a } = arch;
  arcade(m, roll, PALE, a - 1.15, a + 1.15, 2.44, [arch], { depth: 0.55, ring: 0.27, stones: 11, raise: 0.13, inside: '#4a3a3c', ground: times(ASHLAR, 0.5) });
  // A heavy curtain, caught back with a chain.
  cloth.sheet(u => times('#7a1d22', 0.6 + 0.4 * Math.cos(u * TAU * 5)), 40, 20, (u, v) => {
    const pinch = 0.34 + 0.66 * Math.abs(v - 0.42) ** 1.2 * 1.6;
    return [a + 0.8 - (1 - u) * 0.7 * pinch, 0.03 + v * 2.05, -0.14 + Math.sin(u * TAU * 5) * 0.05 * pinch];
  });
  metal.chain(GILT, [[a + 0.5, 0.86, -0.06], [a + 0.66, 0.82, -0.02], [a + 0.84, 0.95, 0.08]], 0.045);
}

function footings(m, roll) {
  const wall = (frame, a0, a1, high, low, rows, lip) => {
    m.within(frame);
    courses(m, roll, FOOTING, a0, a1, low, high - 0.22, { rows, length: 1.35, raise: 0.09, spread: 0.12 });
    // The bedrock the palace is cut into.
    m.sheet(() => times('#34343f', roll(0.8, 1.15)), Math.round((a1 - a0) * 2.2), 2, (u, v) => {
      const x = a0 + (a1 - a0) * u;
      return [x, low - 0.42 + v * 0.46 + (v ? 0 : Math.sin(x * 2.7) * 0.12 + Math.sin(x * 6.1) * 0.07), 0.1 + Math.sin(x * 5.3 + v * 2) * 0.05 * (1 - v * 0.5)];
    });
    const count = Math.round((a1 - a0) / 1.3);
    for (let k = 0; k < count; k++) m.block(times(lip, roll(0.9, 1.06)), a0 + (a1 - a0) * k / count + 0.01, high - 0.21, -0.1, a0 + (a1 - a0) * (k + 1) / count - 0.01, high, 0.1, 0.03);
  };
  wall((a, h, d) => [24 + d, h, 8 - a], 0, 8.4, TOP - 0.02, -0.9, 5, '#8f7f6a');
  wall(underHall, 20, 24.05, TOP - 0.02, -0.9, 5, '#8f7f6a');
  wall(underHall, -0.4, 1.6, TOP - 0.02, -0.9, 5, '#8f7f6a');
  wall((a, h, d) => [a, h, 16 + d], 1.6, 20.05, -0.02, -0.9, 2, '#535d72');
  wall((a, h, d) => [20 + d, h, 16 - a], 0, 8, -0.02, -0.9, 2, '#535d72');
}

/** A web is drawn from its top left corner, or turned to hang from a top right one. */
function cobweb(marks, a, h, d, size, right = false) {
  marks.mark('#8d95a6', 1, right
    ? [[a, h, d], [a, h - size, d], [a - size, h - size, d + 0.04], [a - size, h, d]].reverse()
    : [[a, h - size, d], [a + size, h - size, d + 0.04], [a + size, h, d], [a, h, d]]);
}

function buildPalace(crew, fine) {
  const { stone: m, metal, marks } = crew;
  const within = frame => Object.values(crew).forEach(mason => mason.within(frame));
  const roll = dice(1234);
  hallFloor(m, roll);
  storeFloor(m, roll);
  stair(m, roll);
  footings(m, roll);
  const smoke = (a, h, d, size = 1) => marks.mark('#060505', 0, [[a - 0.45 * size, h, d], [a + 0.45 * size, h, d], [a + 0.45 * size, h + 1.15 * size, d], [a - 0.45 * size, h + 1.15 * size, d]]);
  const web = (...place) => cobweb(marks, ...place);
  const damp = (a, h, d, wide, tall) => marks.mark('#0a1012', 2, [[a - wide / 2, h - tall, d], [a + wide / 2, h - tall, d], [a + wide / 2, h, d], [a - wide / 2, h, d]]);

  // Back wall of the hall.
  within(hallBack);
  dressedWall(crew, roll, 0, GATE.x0, gapsFor([WAY_UP], 0.2));
  arcade(m, roll, PALE, WAY_UP.a - 1.1, WAY_UP.a + 1.1, 2.44, [WAY_UP], { depth: 1.7, ring: 0.2, stones: 11, raise: 0.13, inside: '#4b3538', ground: times(ASHLAR, 0.5) });
  for (let k = 0; k < 5; k++) m.block(times('#7a5a54', 1 - k * 0.12), WAY_UP.a - WAY_UP.r, 0, -1.7, WAY_UP.a + WAY_UP.r, 0.24 * (k + 1), -0.4 - k * 0.28, 0.02);
  // Iron cups that hold the bar across the shut door.
  for (const side of [-1, 1]) for (const h of BARS) metal.block(IRON, WAY_UP.a + side * 0.86 - 0.07, h - 0.11, 0.1, WAY_UP.a + side * 0.86 + 0.07, h + 0.09, 0.24, 0.02);
  smoke(WAY_UP.a, 2.2, 0.16, 1.2);
  dressedWall(crew, roll, GATE.x1, 24);
  coping(m, roll, -0.4, GATE.x0, WALL, -0.4, 0.2);
  coping(m, roll, GATE.x1, 24.03, WALL, -0.4, 0.2);
  for (const a of [0.36, 2.2, 8.78, 10.62, 13.02, 22.86, 23.7]) column(m, metal, a, 2.44);
  hanging(crew, roll, 1.28, 0.95, 0.75, 2.32, ['#1f2a40', '#8c7a5c', '#6d2422']);
  for (const [a, wide] of WINDOWS) {
    nightWindow(m, metal, a, wide, 1.2, 2.26);
    web(a - wide / 2, 2.26, 0.15, 0.42);
    damp(a, 1.1, 0.075, wide * 0.8, 0.8);
  }
  sconce(metal, 9.7, 2);
  smoke(9.7, 2.1, 0.19);
  smoke(9.7, 2.35, 0.25, 0.75);
  gate(crew, roll);
  within(hallBack);
  for (const a of PIERS) { sconce(metal, a, 1.85); smoke(a, 1.95, 0.2, 0.8); }

  // Side wall, with the captain's doorway at the near end and a worn king's head in a niche.
  const door = { a: 8 - CAPTAIN_DOOR.z, r: 0.82, spring: 1.55 };
  const niche = { a: 4.95, r: 0.45, foot: 1.38, spring: 1.86 };
  within(hallSide);
  const openings = (low, high) => [...gapsFor([door], 0.2)(low, high), ...(low > 1.3 ? gapsFor([niche], 0.1)(low, high) : [])];
  dressedWall(crew, roll, 0, 8, openings);
  arcade(m, roll, PALE, niche.a - 0.6, niche.a + 0.6, 2.44, [niche], { depth: 0.36, ring: 0.14, stones: 9, raise: 0.1, inside: '#4b4048', ground: times(ASHLAR, 0.5) });
  king(m, metal, '#c2b7a8', niche.a, 1.79, 0, 0.52, -0.5);
  smoke(niche.a, 1.9, 0.12, 0.8);
  coping(m, roll, 0, 8, WALL, -0.4, 0.2);
  for (const a of [3.4, 6.5]) hanging(crew, roll, a, 1.35, 0.5, 2.3, ['#641b1f', '#94753f', '#1b2334']);
  web(7.95, 2.42, 0.1, 0.7, true);
  captainsDoorway(crew, roll, door);
  // The cut ends of the side wall and the back wall.
  m.within((a, h, d) => [a, TOP + h, 8 + d]);
  courses(m, roll, times(ASHLAR, 0.7), -0.4, 0, 0, WALL - 0.16, { rows: 7, length: 0.4, raise: 0.03 });
  m.within((a, h, d) => [24 + d, TOP + h, -a]);
  courses(m, roll, times(ASHLAR, 0.7), 0, 0.4, 0, WALL - 0.16, { rows: 7, length: 0.4, raise: 0.03 });

  // Under the hall: a row of old barred vaults, far older than the palace above. The kings nobody speaks of
  // any more were put away in them.
  within(underHall);
  for (const [a0, a1, centres] of [[2, 9.85, [3, 5.4, GATE_VIEW.a]], [13.15, 20, [14.45, 16.6, 18.75]]]) {
    const arches = centres.map(a => (a === GATE_VIEW.a ? GATE_VIEW : { a, r: 0.78, spring: 0.72 }));
    arcade(m, roll, OLD, a0, a1, 1.8, arches, { depth: 0.95, ring: 0.2, raise: 0.1 });
    courses(m, roll, HEWN, a0, a1, 0, 1.8, { rows: 5, length: 0.75, raise: 0.02, rough: 0.07, fine, ground: null, spread: 0.13, gaps: gapsFor(arches, 0.17) });
    for (const { a, r, spring } of arches) {
      for (let k = 0; k < 6; k++) {
        const x = ((k + 0.5) / 6 - 0.5) * 2 * r;
        metal.rod(IRON, [a + x, 0, -0.1], [a + x, spring + Math.sqrt(r * r - x * x), -0.1], 0.03, 0.03, 8);
      }
      for (const h of [0.42, 0.98]) metal.block(IRON, a - r, h - 0.03, -0.13, a + r, h + 0.03, -0.055, 0.012);
      damp(a + r + 0.25, 1.75, 0.13, 0.6, 1.2);
      web(a - r * 0.72, spring + r * 0.68, -0.05, 0.4);
    }
  }
  for (const [a, size] of [[5.5, 0.72], [14.6, 0.8], [18.85, 0.7]]) king(m, metal, '#8b93a6', a, 0.55, -0.5, size, 0.5);
  for (const a of [4.2, 6.62, 15.52, 17.68]) m.carve('#7b849a', lionHead, a, 1.52, 0.08, 0.3, { wide: 32, tall: 24 });
  for (const a of [4.2, 15.52]) metal.chain(IRON, [[a, 1.38, 0.2], [a + 0.02, 0.5, 0.17]], 0.06);
  // The kerb. It keeps the drop readable and is too low to hide anyone.
  for (const [a0, a1] of [[0, 9.8], [13.2, 24]]) {
    const count = Math.round((a1 - a0) / 1.2);
    for (let k = 0; k < count; k++) {
      const [l, r] = [a0 + (a1 - a0) * k / count + 0.008, a0 + (a1 - a0) * (k + 1) / count - 0.008];
      m.block(times(PALE, roll(0.88, 1.02)), l, TOP - 0.2, -0.13, r, TOP + 0.17, 0.12, 0.035);
    }
  }
  for (const [a0, a1] of [[2, 9.8], [13.2, 24]]) metal.block(BRONZE, a0, TOP - 0.08, 0.1, a1, TOP + 0.01, 0.15, 0.015);

  // The storeroom's side wall.
  within(storeSide);
  const mouth = { a: 5.75, r: 0.55, foot: 0.55, spring: 1.15 };
  const niches = [ROAD_VIEW, mouth];
  arcade(m, roll, OLD, 0, 8, 2.15, niches, { depth: 0.34, ring: 0.17, stones: 7, raise: 0.1 });
  courses(m, roll, HEWN, 0, 8, 0, 2.15, { rows: 5, length: 0.85, raise: 0.02, rough: 0.08, fine, ground: null, spread: 0.13,
    gaps: (low, high) => (low > 0.4 ? gapsFor(niches, 0.12)(low, high) : []) });
  for (let k = 0; k < 5; k++) {
    const x = ((k + 0.5) / 5 - 0.5) * 2 * ROAD_VIEW.r;
    metal.rod(IRON, [ROAD_VIEW.a + x, ROAD_VIEW.foot, -0.1], [ROAD_VIEW.a + x, ROAD_VIEW.spring + Math.sqrt(ROAD_VIEW.r ** 2 - x * x), -0.1], 0.028, 0.028, 8);
  }
  metal.block(IRON, ROAD_VIEW.a - ROAD_VIEW.r, 0.86, -0.13, ROAD_VIEW.a + ROAD_VIEW.r, 0.92, -0.055, 0.012);
  m.block(times(OLD, 1.15), ROAD_VIEW.a - 0.95, 0.2, 0, ROAD_VIEW.a + 0.95, ROAD_VIEW.foot, 0.2, 0.03);
  for (let k = 0; k < 8; k++) m.block(times('#788299', roll(0.88, 1.05)), k + 0.01, 2.13, -0.42, k + 0.99, 2.3 + roll(-0.02, 0.02), 0.1, 0.05);
  m.carve('#8b93a6', lionHead, mouth.a, 1.12, -0.12, 0.52, { wide: 48, tall: 36 });
  web(mouth.a - 0.5, 1.5, 0.05, 0.36);
  damp(mouth.a, 0.95, 0.12, 0.9, 0.9);
  for (const a of [1.25, 4.85, 7.2]) {
    metal.boss(IRON, a, 1.7, [[0.1, 0.05], [0.09, 0.13], [0, 0.15]], 12);
    metal.chain(IRON, [[a, 1.66, 0.18], [a + 0.03, 0.75, 0.16]], 0.065);
    metal.chain(IRON, [[a, 1.66, 0.18], [a - 0.16, 1.05, 0.16], [a - 0.32, 1.3, 0.13]], 0.065);
  }
  sconce(metal, 4.12, 1.6, true);
  smoke(4.12, 1.65, 0.14, 0.6);
  m.within((a, h, d) => [a, h, 16 + d]);
  courses(m, roll, '#59637a', 1.6, 2, 0, 2.13, { rows: 4, length: 0.4, raise: 0.05 });
  within(underHall);
  sconce(metal, 17.68, 1.05, true);
  smoke(17.68, 1.1, 0.24, 0.65);
}

/** Herod's study: a black and purple room with one red window, a throne in an alcove and nothing that casts a kind light. */
function buildStudy(crew) {
  const { stone: m, metal, cloth, marks } = crew;
  const within = frame => Object.values(crew).forEach(mason => mason.within(frame));
  const roll = dice(66);
  const [long, deep, tall] = [STUDY.x1 - STUDY.x0, STUDY.z1 - STUDY.z0, 3.3];
  const [soot, slate, blood] = ['#17131c', '#4a4152', '#3a0d14'];
  const drapes = ['#3f2160', '#1a1024', '#54173a'];

  // Black and porphyry flags, darkest along the walls.
  m.within(level(LOFT));
  m.face(soot, [STUDY.x0, 0, -0.01], [STUDY.x1, 0, -0.01], [STUDY.x1, deep, -0.01], [STUDY.x0, deep, -0.01]);
  for (let x = 0; x < long; x++) for (let z = 0; z < deep; z++) {
    const dim = (0.55 + 0.45 * step(0, 2.2, Math.min(x, deep - 1 - z) + 0.5)) * roll(0.85, 1.1);
    const [l, near] = [STUDY.x0 + x + 0.012, z + 0.012];
    m.face(times((x + z) % 2 ? '#3a3242' : '#56303f', dim), [l, near, 0], [l + 0.976, near, 0], [l + 0.976, near + 0.976, 0], [l, near + 0.976, 0]);
  }
  m.within((a, h, d) => [a, LOFT + h, d]);
  m.block('#6a5a5c', STUDY.x0, -0.14, -0.25, STUDY.x1, 0.02, 0.06, 0.02);
  metal.within((a, h, d) => [a, LOFT + h, d]);
  metal.block(BRONZE, STUDY.x0, -0.1, 0.05, STUDY.x1, -0.05, 0.085, 0.01);
  // The open side falls away into the night.
  m.within((a, h, d) => [STUDY.x1 + d, LOFT + h, -a]);
  m.block('#6a5a5c', 0, -0.14, -0.25, deep, 0.02, 0.06, 0.02);
  for (let k = 0; k < 6; k++) courses(m, roll, times(slate, 0.8 * 0.62 ** k), 0, deep, -0.14 - (k + 1) * 0.5, -0.14 - k * 0.5, { rows: 1, raise: 0.03, ground: times(INK, 0.6 * 0.62 ** k) });

  // Back wall, with the throne sunk into it.
  const alcove = { a: 17.6, r: 1, spring: 1.85 };
  within((a, h, d) => [a, LOFT + h, STUDY.z0 + d]);
  courses(m, roll, slate, STUDY.x0, STUDY.x1, 0, 3.02, { rows: 7, length: 1.05, raise: 0.045, ground: soot, spread: 0.14, gaps: gapsFor([alcove], 0.2) });
  arcade(m, roll, '#7d6c72', alcove.a - 1.3, alcove.a + 1.3, 3.02, [alcove], { depth: 0.6, ring: 0.2, stones: 13, raise: 0.09, inside: '#4d1822', ground: soot });
  throne(crew, alcove.a);
  hanging(crew, roll, 15.35, 1.5, 0.3, 2.72, drapes);
  hanging(crew, roll, 19.75, 1.3, 0.3, 2.72, drapes);
  nightWindow(m, metal, OMEN.a, OMEN.wide, OMEN.h0, OMEN.h1);
  cobweb(marks, 23.95, 2.95, 0.06, 1, true);
  marks.mark('#0a0508', 2, [[21.6, 0.2, 0.07], [23, 0.2, 0.07], [23, 1.6, 0.07], [21.6, 1.6, 0.07]]);

  // Side wall, with the mouth of the stair near the hall.
  const mouth = { a: -STUDY_DOOR.study[1], r: 0.56, spring: 1.3 };
  within((a, h, d) => [STUDY.x0 + d, LOFT + h, -a]);
  courses(m, roll, slate, 0, deep, 0, 3.02, { rows: 7, length: 1.05, raise: 0.045, ground: soot, spread: 0.14, gaps: gapsFor([mouth], 0.16) });
  arcade(m, roll, '#7d6c72', 0.2, 2, 2.3, [mouth], { depth: 0.8, ring: 0.17, raise: 0.09, inside: '#4d1822', ground: soot });
  hanging(crew, roll, 2.95, 1.4, 0.3, 2.72, drapes);
  hanging(crew, roll, 5.05, 1.4, 0.3, 2.72, drapes);
  king(m, metal, '#8d8290', 4, 2.05, 0.08, 0.5, -0.4, 0.3);
  cobweb(marks, 0.05, 2.95, 0.06, 0.9);

  // A cornice of gilt teeth, the coping, and the cut ends of the walls.
  for (const [frame, from, to] of [[(a, h, d) => [a, LOFT + h, STUDY.z0 + d], STUDY.x0, STUDY.x1], [(a, h, d) => [STUDY.x0 + d, LOFT + h, -a], 0, deep]]) {
    within(frame);
    m.block('#5b4c55', from, 3, 0, to, 3.1, 0.14, 0.02);
    for (let a = from + 0.1; a < to - 0.1; a += 0.3) metal.lathe(GILT, a, 0.12, [[0.005, 2.84], [0.05, 3]], 6);
    coping(m, roll, from - (from ? 0.4 : 0), to, tall, -0.4, 0.2, 0.55);
  }
  m.within((a, h, d) => [STUDY.x0 + a, LOFT + h, d]);
  courses(m, roll, times(slate, 0.9), -0.4, 0, 0, tall - 0.16, { rows: 7, length: 0.4, raise: 0.03 });
  m.within((a, h, d) => [STUDY.x1 + d, LOFT + h, STUDY.z0 - a]);
  courses(m, roll, times(slate, 0.9), 0, 0.4, 0, tall - 0.16, { rows: 7, length: 0.4, raise: 0.03 });

  // The rug: wine and black, worn thin where he paces.
  cloth.within((a, h, d) => [17.5 + a, LOFT + 0.008 + d, -2.75 - h]);
  const [w, half] = [2.5, 1.45];
  const worn = tint => (u, v) => times(tint, 1 - 0.35 * Math.exp(-(((v - 0.55) * 5) ** 2)) * (0.6 + 0.4 * Math.sin(u * 19)));
  [[0, '#6b5126'], [0.06, blood], [0.24, '#6b5126'], [0.28, '#160d1c'], [0.56, '#6b5126'], [0.6, '#4a1020']].forEach(([inset, tint], n) =>
    cloth.sheet(worn(tint), 16, 8, (u, v) => [(u * 2 - 1) * (w - inset), (v * 2 - 1) * (half - inset), n * 0.002]));
  const gem = (a, h, size, tint, lift) => cloth.face(tint, [a, h - size, lift], [a + size, h, lift], [a, h + size, lift], [a - size, h, lift]);
  for (const a of [-1.2, 0, 1.2]) [[0.66, '#6b5126'], [0.6, '#160d1c'], [0.36, '#6b5126'], [0.31, blood], [0.12, '#160d1c']].forEach(([size, tint], n) => gem(a, 0, size, tint, 0.013 + n * 0.002));
  for (let k = 0; k < 13; k++) for (const h of [-1, 1]) gem((k - 6) * 0.33, h * (half - 0.42), 0.09, k % 2 ? '#6b5126' : '#7a2430', 0.012);
}

/** An empty throne: lions under its arms, black rays behind it, and a crowned head with no face where his would be. */
function throne({ stone: m, metal, cloth }, a) {
  const [ebony, dark] = ['#4a3136', '#2a1b22'];
  m.block('#5b4c55', a - 0.98, 0, -0.6, a + 0.98, 0.12, 0.3, 0.03);
  // Rays spread from the back like a black sun.
  for (let k = 0; k < 9; k++) {
    const turn = (k / 8 - 0.5) * 2.5;
    metal.rod(k % 2 ? BRONZE : GILT, [a + Math.sin(turn) * 0.3, 1.72 + Math.cos(turn) * 0.3, -0.45], [a + Math.sin(turn) * 0.86, 1.72 + Math.cos(turn) * (k % 2 ? 0.8 : 0.95), -0.4], 0.055, 0.008, 8);
  }
  m.block(ebony, a - 0.52, 0.5, -0.55, a + 0.52, 1.78, -0.3, 0.04);
  m.block(dark, a - 0.4, 0.72, -0.4, a + 0.4, 1.6, -0.28, 0.02);
  cloth.sheet((u, v) => times('#4a1226', 0.6 + 0.5 * v), 10, 10, (u, v) => [a + (u - 0.5) * 0.72, 0.76 + v * 0.78, -0.27 + 0.07 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)]);
  king(m, metal, '#a89aa0', a, 1.9, -0.24, 0.36, 0.45, 0.25);
  m.block(ebony, a - 0.52, 0.12, -0.5, a + 0.52, 0.56, 0.14, 0.04);
  cloth.sheet((u, v) => times('#5a162c', 1.1 - 0.4 * v), 10, 10, (u, v) => [a + (u - 0.5) * 0.9, 0.57 + 0.09 * Math.sin(u * Math.PI) ** 0.5 * (1 - v ** 6), -0.3 + v * 0.48]);
  for (const side of [-1, 1]) {
    const x = a + side * 0.6;
    m.block(ebony, x - 0.1, 0.12, -0.5, x + 0.1, 0.92, 0.16, 0.035);
    m.block(ebony, x - 0.13, 0.9, -0.5, x + 0.13, 1.02, 0.2, 0.04);
    metal.carve(GILT, lionHead, x, 0.86, 0.13, 0.36, { wide: 32, tall: 24 });
    metal.lathe(GILT, a + side * 0.47, -0.42, [[0.07, 1.74], [0.085, 1.8], [0.05, 1.86], [0.07, 1.93], [0, 2.04]], 12);
  }
}

/** The study's door from the hall: black planks, iron straps and two bars across, measured from the hinge on its right. */
function studyLeaf(detail) {
  const m = mason(detail);
  const { r, spring } = WAY_UP;
  const top = a => spring + Math.sqrt(Math.max(0, r * r - (a + r) ** 2));
  for (let k = 0; k < 7; k++) {
    const at = u => -2 * r + 2 * r * (k + 0.04 + u * 0.92) / 7;
    const tint = times('#54382a', [1, 0.8, 1.1, 0.9, 1.05, 0.78, 0.95][k]);
    m.sheet((u, v) => times(tint, 0.65 + 0.35 * step(0, 0.3, v)), 4, 6, (u, v) => [at(u), 0.02 + (top(at(u)) - 0.02) * v, 0]);
  }
  m.sheet('#0c0a0d', 14, 1, (u, v) => { const a = -2 * r + 2 * r * u; return [a, top(a) * v, -0.012]; });
  for (const h of [0.3, 1.04, 1.7]) {
    m.block(IRON, -2 * r + 0.08, h - 0.05, 0, 0, h + 0.05, 0.035, 0.01);
    for (let k = 0; k < 6; k++) m.boss('#6b7487', -0.12 - k * 0.24, h, [[0.04, 0.03], [0.03, 0.06], [0, 0.075]], 10);
  }
  for (const h of BARS) m.block('#7a5535', -2 * r - 0.16, h - 0.075, 0.17, 0.16, h + 0.075, 0.3, 0.025, true);
  // One blank bronze face to answer whoever knocks.
  m.carve((x, y, z) => times(BRONZE, 1.3 - 0.8 * step(0.005, 0.02, blankFace(x, y, z))), kingHead, -r, 1.72, 0.03, 0.4, { wide: 40, tall: 34 });
  return m.geometry();
}

// The signs on the three locks: the gold bag, the scroll and the rack of tiles.
const SIGNS = [
  (m, tint) => {
    m.boss(tint, 0, -0.055, [[0.165, 0.05], [0.15, 0.1], [0.08, 0.125], [0, 0.13]], 16);
    m.block(tint, -0.055, 0.08, 0.04, 0.055, 0.14, 0.11, 0.015);
    m.face(tint, [-0.05, 0.13, 0.1], [0.05, 0.13, 0.1], [0.11, 0.22, 0.1], [-0.11, 0.22, 0.1]);
  },
  (m, tint) => {
    m.block(tint, -0.15, -0.13, 0.04, 0.15, 0.13, 0.085, 0.01);
    for (const h of [-0.16, 0.16]) m.block(tint, -0.22, h - 0.045, 0.04, 0.22, h + 0.045, 0.12, 0.03);
  },
  (m, tint) => {
    m.block(tint, -0.24, -0.15, 0.04, 0.24, -0.095, 0.12, 0.01);
    for (let k = 0; k < 4; k++) m.block(tint, -0.225 + k * 0.116, -0.07, 0.04, -0.125 + k * 0.116, 0.14, 0.1, 0.015);
  },
];

/** One lock, shut or open. Shut is black iron, bolted and chained. Open is bright gold with its bolts drawn and the chain gone. */
function lockPiece(n, open) {
  const m = mason();
  const [plate, rim, sign] = open ? ['#c06c0c', '#e0a03a', '#160702'] : ['#1a1d26', '#7d879b', '#c3cbd9'];
  if (open) for (const side of [-1, 1]) m.block(rim, -0.06, side * 0.5 - 0.1, -0.02, 0.06, side * 0.5 + 0.1, 0.05, 0.015);
  else {
    m.block('#6b7487', -0.475, -0.075, -0.02, 0.475, 0.075, 0.04, 0.02);
    const [x, h] = [[-0.5, 0.72], [0, 0.86], [0.5, 0.72]][n];
    m.chain('#5a6375', [[x * 0.6, 0.3, 0.05], [x, h, 0.04]], 0.075);
    m.chain('#5a6375', [[x * 0.6, -0.3, 0.05], [x, -h * 0.72, 0.05]], 0.075);
  }
  m.boss(rim, 0, 0, [[0.42, -0.02], [0.425, 0.04], [0.405, 0.07], [0.36, 0.075], [0.335, 0.04]], 48);
  m.boss(plate, 0, 0, [[0.337, 0.04], [0, 0.04]], 48);
  for (let k = 0; k < 8; k++) m.boss(open ? '#9c4d10' : '#464e5e', Math.cos((k + 0.5) * TAU / 8) * 0.383, Math.sin((k + 0.5) * TAU / 8) * 0.383, [[0.026, 0.06], [0.02, 0.085], [0, 0.095]], 10);
  SIGNS[n](m, sign);
  return m.geometry();
}

/** One leaf, measured from its hinge. `side` is 1 when it reaches right and -1 when it reaches left. */
function doorLeaf(side, detail) {
  const m = mason(detail);
  const wide = 1.49;
  const box = (tint, a0, h0, d0, a1, h1, d1, bevel) => m.block(tint, Math.min(a0 * side, a1 * side), h0, d0, Math.max(a0 * side, a1 * side), h1, d1, bevel, true);
  const [skin, dark] = ['#6e5236', '#33281f'];
  // Timber shows on the outside, bronze sheet on the hall side.
  for (let k = 0; k < 5; k++) box('#3f2a1e', 0.02 + k * 0.294, 0.03, -0.13, 0.31 + k * 0.294, DOOR_TOP - 0.03, 0, 0.02);
  for (const h of [0.35, 2.3]) box(IRON, 0.02, h, -0.16, wide - 0.03, h + 0.14, -0.12, 0.015);
  box(dark, 0.01, 0.03, -0.01, wide, DOOR_TOP - 0.02, 0.03, 0.01);
  for (const h of [0.03, 1.4, 2.32, DOOR_TOP - 0.16]) box(skin, 0.01, h, 0.01, wide, h + 0.14, 0.075, 0.025);
  for (const a of [0.01, wide - 0.13]) box(skin, a, 0.03, 0.01, a + 0.12, DOOR_TOP - 0.02, 0.07, 0.025);
  // A lion on each leaf holds a ring in its teeth.
  const middle = wide / 2 * side;
  m.boss(skin, middle, 0.79, [[0.53, 0.02], [0.53, 0.05], [0.49, 0.075], [0.45, 0.05], [0.44, 0.03]], 48);
  m.carve(BRONZE, lionHead, middle, 0.85, 0.08, 0.62, { wide: 64, tall: 48 });
  m.sheet(GILT, 32, 8, (u, v) => {
    const far = 0.2 + Math.cos(v * TAU) * 0.026;
    return [middle + Math.cos(u * TAU) * far, 0.52 + Math.sin(u * TAU) * far, 0.27 + Math.sin(v * TAU) * 0.026 - Math.sin(u * TAU) * 0.05];
  });
  for (const a of [0.32, 0.61, 0.9, 1.19]) m.boss(dark, a * side, 2.54, [[0.09, 0.03], [0.09, 0.06], [0, 0.06]], 20);
  // Rows of spikes rather than studs.
  for (const h of [0.1, 1.47, 2.39, 2.71]) for (let k = 0; k < 7; k++) m.boss(GILT, (0.09 + k * 0.218) * side, h, [[0.046, 0.06], [0.04, 0.09], [0.02, 0.13], [0, 0.17]], 12);
  return m.geometry();
}

/** What the clerks came for: worn steps going down into the first light. */
function outside() {
  const m = mason();
  const roll = dice(5);
  const light = h => mix(mix('#f2a457', '#c4652c', step(0.6, 2.2, h)), '#2b3c66', step(1.9, 3.5, h));
  m.within(level(TOP));
  for (let h = 0.7; h < 3.6; h += 0.42) for (let a = 13.4; a < 20.2;) {
    const next = a + roll(1, 1.9);
    // A bright tread, its rounded lip, then the shaded drop to the next step.
    m.sheet((u, v) => times(light(h + v * 0.42), v < 0.7 ? 1 : v < 0.85 ? 1.15 : 0.42), 2, 7, (u, v) => [a + 0.012 + (next - a - 0.024) * u, h + v * 0.42, -0.01]);
    a = next;
  }
  m.face('#5a3a2a', [13.4, 0.7, -0.03], [20.2, 0.7, -0.03], [20.2, 3.7, -0.03], [13.4, 3.7, -0.03]);
  return m.geometry();
}

/** One picture for the flame and the bloom of light round it, laid over each other on cards that face the camera. */
function flamePicture() {
  return drawing(256, 128, context => {
    const bloom = context.createRadialGradient(64, 64, 0, 64, 64, 63);
    for (const [at, colour] of [[0, 'rgba(255,170,80,.6)'], [0.25, 'rgba(255,130,45,.22)'], [0.6, 'rgba(255,100,30,.06)'], [1, 'rgba(255,90,20,0)']]) bloom.addColorStop(at, colour);
    context.fillStyle = bloom;
    context.fillRect(0, 0, 128, 128);
    context.translate(192, 0);
    // Soft edges come from stacked thin layers, because Safari has no canvas blur.
    const tongue = (full, tip, lean, colour, soft) => {
      context.fillStyle = colour;
      context.globalAlpha = 0.28;
      for (let k = 0; k < 7; k++) {
        const wide = full + (3 - k) * soft * 0.6;
        const top = tip + (k - 3) * soft * 0.9;
        context.beginPath();
        context.moveTo(lean, top);
        context.bezierCurveTo(lean + wide * 0.2, top + (118 - top) * 0.45, wide * 1.35, 82, wide * 0.75, 108);
        context.quadraticCurveTo(0, 126, -wide * 0.75, 108);
        context.bezierCurveTo(-wide * 1.25, 84, lean - wide * 0.75, top + (118 - top) * 0.5, lean, top);
        context.fill();
      }
    };
    tongue(24, 14, 7, '#d6420a', 4);
    tongue(20, 24, 4, '#ff8a1f', 3);
    tongue(13, 48, 1, '#ffc75a', 3);
    tongue(7, 72, 0, '#fff3d0', 2);
  });
}
/** Cards laid out as a geometry: each is [left, bottom, right, top, depth, the same corners in the picture, and a frame if it isn't flat to the back wall]. */
function cards(list) {
  const [spots, uvs] = [[], []];
  for (const [x0, y0, x1, y1, z, u0, v0, u1, v1, frame = (...spot) => spot] of list) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    spots.push(...frame(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z));
    uvs.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

export function createPalace({ close = false } = {}) {
  const scene = new THREE.Group();
  // One tile covers four units of stone, two of bronze and a little over one of cloth.
  const skin = (name, size, seed, recipe, options) => new THREE.MeshStandardMaterial({
    vertexColors: true, shadowSide: THREE.DoubleSide, ...once(name, () => surface(size, seed, recipe)), ...options });
  const materials = {
    stone: skin('stone', 512, 7, { cracks: 7, pits: 700, relief: 2.2, repeat: 1, look: stoneLook }),
    plaster: skin('plaster', 512, 31, { cracks: 26, pits: 200, relief: 2.6, repeat: 1, look: plasterLook }),
    metal: skin('metal', 256, 53, { cracks: 2, pits: 260, relief: 0.7, repeat: 2, look: bronzeLook }, { metalness: 0.45 }),
    cloth: skin('cloth', 256, 71, { relief: 1.2, repeat: 3, look: clothLook }, { side: THREE.DoubleSide }),
    marks: new THREE.MeshLambertMaterial({ vertexColors: true, map: once('marks', markSheet), transparent: true, depthWrite: false }),
  };
  const bright = new THREE.MeshBasicMaterial({ vertexColors: true });
  // The cut stone is kept too, one set for the TV and one for phones.
  const kind = close ? 'close' : 'far';
  const detail = close ? 0.45 : 1;
  const mesh = (geometry, material, casts = true) => Object.assign(new THREE.Mesh(geometry, material), { castShadow: casts, receiveShadow: true });
  const raise = (name, build) => {
    const group = new THREE.Group();
    for (const [skin, geometry] of once(`${name} ${kind}`, () => {
      const crew = Object.fromEntries(Object.keys(materials).map(skin => [skin, mason(detail)]));
      build(crew);
      return Object.entries(crew).map(([skin, m]) => [skin, m.geometry()]).filter(([, geometry]) => geometry.attributes.position.count);
    })) group.add(mesh(geometry, materials[skin], skin !== 'marks' && skin !== 'plaster'));
    scene.add(group);
    return group;
  };
  raise('walls', crew => buildPalace(crew, close ? 0.6 : 1));
  const crown = raise('crown', gateCrown);
  // Everything seen through an opening comes from one painting.
  const seen = (opening, depth, u0, v0, u1, v1, frame) => [opening.a - opening.r, opening.foot ?? 0, opening.a + opening.r, opening.spring + opening.r, depth, u0, v0, u1, v1, frame];
  scene.add(new THREE.Mesh(cards([
    ...WINDOWS.map(([a, wide, from]) => [a - wide / 2, TOP + 1.2, a + wide / 2, TOP + 2.26, 0.07, from, 0.55, from + wide * 0.31, 0.98]),
    seen(GATE_VIEW, -0.24, 0.002, 0.092, 0.408, 0.498, underHall),
    seen(ROAD_VIEW, -0.24, 0.432, 0.092, 0.779, 0.498, storeSide),
  ]), new THREE.MeshBasicMaterial({ map: once('hills', nightHills) })));
  // The red window, and its glow down the stair, burn brighter when Herod wakes.
  const omen = new THREE.MeshBasicMaterial({ map: once('hills', nightHills) });
  let study;
  const openStudy = () => {
    const room = raise('study', buildStudy);
    room.add(new THREE.Mesh(cards([
      [OMEN.a - OMEN.wide / 2, LOFT + OMEN.h0, OMEN.a + OMEN.wide / 2, LOFT + OMEN.h1, STUDY.z0 + 0.07, 0.803, 0.248, 0.994, 0.498],
      [0.15, 0, 1.68, WAY_UP.spring, 0.01, 0.803, 0.016, 0.994, 0.226, (a, h, d) => [WAY_UP.a - WAY_UP.r + d, TOP + h, -a]],
    ]), omen));
    return room;
  };
  const dread = new THREE.PointLight('#ff3a2a', 0, 11, 1.4);
  dread.position.set(20.6, LOFT + 2.5, -3.6);
  scene.add(dread);

  // Torches: where the flame burns, where its light hangs (clear of the wall, so it pools rather than scorches), and how strong.
  // The two at the door share a light and the small ones are candles. The storeroom's are lit when somebody first goes down.
  const torches = [
    { at: [9.7, TOP + 2, 0.38], light: [9.9, TOP + 2.3, 1.5], power: 26, hall: 1 },
    { at: [PIERS[0], TOP + 1.85, 0.5], light: [DOOR.x, TOP + 1.9, 2.1], power: 34, hall: 1 },
    { at: [PIERS[1], TOP + 1.85, 0.5], hall: 1 },
    { at: [0.16, TOP + 1.46, 3.36], light: [1.7, TOP + 1.7, 3.1], power: 20, hall: 1, scale: 0.42 },
    { at: [0.16, TOP + 1.44, 2.74], hall: 1, scale: 0.36 },
    { at: [17.68, 1.05, 8.38], light: [17, 1.7, 9.7], power: 20, hall: 0 },
    { at: [2.38, 1.6, 11.88], light: [3.5, 1.9, 12.2], power: 20, hall: 0 },
  ].map(({ at, light: hang, power, hall, scale = 0.85 }) => {
    const light = hang && new THREE.PointLight('#ff9d45', 0, 10, 1.5);
    if (light) { light.position.set(...hang); scene.add(light); }
    return { at: new THREE.Vector3(...at), light, power, hall, scale, glow: 0 };
  });
  const flames = new THREE.InstancedMesh(cards([[-1.25, -1, 1.25, 1.5, 0, 0, 0, 0.5, 1], [-0.34, -0.09, 0.34, 0.62, 0.3, 0.5, 0, 1, 1]]),
    new THREE.MeshBasicMaterial({ map: once('flame', flamePicture), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), torches.length);
  flames.frustumCulled = false;
  // Drawn after the soot behind them, and turned to whichever camera is looking.
  flames.renderOrder = 2;
  const facing = new THREE.Quaternion();
  flames.onBeforeRender = (renderer, stage, camera) => facing.copy(camera.quaternion);
  scene.add(flames);
  const pose = new THREE.Object3D();

  // The great door. Its locks ride on the leaves; the middle one belongs to the left leaf and laps over the join.
  const hinges = [1, -1].map(side => {
    const leaf = mesh(once(`leaf ${side} ${kind}`, () => doorLeaf(side, detail)), materials.metal);
    leaf.position.set(side > 0 ? DOOR.x0 : DOOR.x1, TOP, -0.02);
    scene.add(leaf);
    return leaf;
  });
  const glowing = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, emissive: '#ff8a1c', emissiveIntensity: 0.1 });
  const locks = [0, 1, 2].map(n => {
    const hinge = hinges[n === 2 ? 1 : 0];
    return [false, true].map(open => {
      const lock = mesh(once(`lock ${n} ${open}`, () => lockPiece(n, open)), open ? glowing : materials.metal, false);
      lock.position.set(DOOR.x + (n - 1) * 0.96 - hinge.position.x, 1.92, 0.09);
      hinge.add(lock);
      return lock;
    });
  });
  const studyDoor = mesh(once(`study leaf ${kind}`, () => studyLeaf(detail)), materials.metal);
  studyDoor.position.set(WAY_UP.a + WAY_UP.r, TOP, -0.1);
  scene.add(studyDoor);
  const beyond = mesh(once('outside', outside), bright, false);
  scene.add(beyond);

  let frames = 0;
  let opened = 0;
  let entered = 0;
  let woken = 0;
  return {
    group: scene,
    /** Called every frame with the shared view, seconds since the last frame, the clock and reduced motion. */
    update(view, seconds, clock, still) {
      torches.forEach((torch, n) => {
        const { at, light, power, hall, scale } = torch;
        const beat = still ? 0 : Math.sin(clock * 11 + n * 2.1) * 0.6 + Math.sin(clock * 17.3 + n) * 0.4;
        torch.glow += (Number(Boolean(hall || view.lit)) - torch.glow) * smooth(5, seconds);
        if (light) light.intensity = torch.glow * power * (1 + beat * 0.07);
        pose.position.copy(at);
        pose.quaternion.copy(facing);
        pose.scale.set(1 - beat * 0.05, 1 + beat * 0.1, 1).multiplyScalar(Math.max(0.001, torch.glow * scale));
        pose.rotateZ(still ? 0 : Math.sin(clock * 3.1 + n * 1.7) * 0.07);
        pose.updateMatrix();
        flames.setMatrixAt(n, pose.matrix);
      });
      flames.instanceMatrix.needsUpdate = true;
      locks.forEach(([shut, open], n) => { open.visible = Boolean(view.locks?.[n]); shut.visible = !open.visible; });
      opened += (Number(view.open) - opened) * (still ? 1 : smooth(2.5, seconds));
      hinges[0].rotation.y = opened * 1.62;
      hinges[1].rotation.y = -opened * 1.62;
      beyond.visible = opened > 0.01;
      entered += (Number(Boolean(view.study)) - entered) * (still ? 1 : smooth(3, seconds));
      woken += (Number(Boolean(view.study && view.wake)) - woken) * (still ? 1 : smooth(9, seconds));
      studyDoor.rotation.y = -entered * 1.5;
      // The study is cut once the first picture is up, so nobody waits for a room they can't see yet.
      if (!study && (view.study || ++frames > 1)) study = openStudy();
      if (study) study.visible = entered > 0.01;
      // The gatehouse folds down to the study's floor, so it never hides anyone in there.
      crown.visible = entered < 0.9;
      crown.scale.y = Math.max(0.01, 1 - entered);
      crown.position.y = (TOP + GATE.crown) * (1 - crown.scale.y);
      const pulse = still ? 1 : 1 + Math.sin(clock * 5) * 0.12 * woken;
      dread.intensity = (entered * 7 + woken * 60) * pulse;
      omen.color.setScalar((0.6 + woken * 0.9) * pulse);
    },
  };
}

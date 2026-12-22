/**
 * Everything that stands on the palace floors. Collision lives in world.mjs and must keep matching.
 *
 * Decoration is dark walnut, clay and dusty linen, half lost in the night. The places where clerks solve
 * something share a brighter language, so they read from across a room: gilding, a carved watcher, a moving
 * part and living flame.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { smooth } from './kit.mjs';
import { DESKS, DESK_SEATS, HALL_HEIGHT as TOP, STUDY_HEIGHT, deskSeat, heightAt } from './world.mjs';

const { PI } = Math;
/** Where the fixed camera and the moon are. Triangles that face neither can be left out. */
const VIEW = new THREE.Vector3(1, 0.86, 1).normalize();
const MOON = new THREE.Vector3(16, 17, 11).normalize();
const FACING = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(VIEW, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
const T = {
  walnut: '#7d5336', walnutDark: '#553726', cedar: '#a4683f', cedarLight: '#bd8652', olive: '#86684a',
  bronze: '#b98048', gold: '#f0b04a', brass: '#cc9348', bright: '#ffd98a', iron: '#6f7683', silver: '#d3d9e4',
  papyrus: '#efdfba', papyrusOld: '#cfb283', linen: '#c9bda6', shroud: '#a9acb4', ink: '#17131c', wax: '#eadbb4',
  blue: '#2f5288', navy: '#22314f', crimson: '#a81f29', teal: '#2d6f72', bone: '#e9e2cf', marble: '#cfcabf',
  clay: '#b3623c', clayPale: '#c98e62', clayDark: '#7c4029', rope: '#b1925f', grain: '#cda04a', night: '#151c2c',
};
/** Rows of the surface atlas. Metals, clay, stone and papyrus are known by their colour. */
const BANDS = { wood: 0, weave: 1, papyrus: 2, clay: 3, bronze: 4, gold: 5, stone: 6, plain: 7 };
const MADE_OF = Object.fromEntries(Object.entries({
  gold: 'gold bright silver', bronze: 'bronze brass iron', clay: 'clay clayPale clayDark', papyrus: 'papyrus papyrusOld', stone: 'marble', weave: 'shroud',
}).flatMap(([band, names]) => names.split(' ').map(name => [T[name], band])));

/**
 * Carving and painting take a moment, so both are kept for the next stage on this page. Disposing them only
 * frees the graphics card's copy, and three.js sends it again when they are next drawn.
 */
const kept = new Map();
function once(name, make) {
  if (!kept.has(name)) kept.set(name, make());
  return kept.get(name);
}

/** The same "random" numbers every time, so every screen shows the same palace. */
function dice(seed) {
  return (low = 0, high = 1) => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return low + ((t ^ t >>> 14) >>> 0) / 4294967296 * (high - low);
  };
}
const step = (low, high, value) => { const t = Math.min(1, Math.max(0, (value - low) / (high - low))); return t * t * (3 - 2 * t); };

const [WIDE, ROW] = [512, 128];
/** Soft noise that repeats every 512 across and 128 down. */
function cloud(cellX, cellY, seed) {
  const roll = dice(seed);
  const [columns, rows] = [WIDE / cellX, ROW / cellY];
  const lattice = Array.from({ length: columns * rows }, () => roll());
  const out = new Float32Array(WIDE * ROW);
  for (let y = 0; y < ROW; y++) for (let x = 0; x < WIDE; x++) {
    const [i, j] = [Math.floor(x / cellX), Math.floor(y / cellY)];
    const [u, v] = [step(0, 1, x / cellX - i), step(0, 1, y / cellY - j)];
    const at = (a, b) => lattice[(b % rows) * columns + a % columns];
    out[y * WIDE + x] = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  }
  return out;
}

/** One atlas of worn surfaces: colour (over the vertex tints), relief, and roughness with metalness. */
function surfaces() {
  const big = cloud(64, 32, 1);
  const mid = cloud(16, 16, 2);
  const small = cloud(4, 4, 3);
  const grain = cloud(128, 4, 4);
  const fibre = cloud(32, 2, 5);
  const blotch = i => big[i] * 0.55 + mid[i] * 0.3 + small[i] * 0.15;
  // Each returns height, red, green, blue, roughness and metalness for a pixel.
  const make = {
    wood(i) {
      const line = grain[i] * 0.6 + fibre[i] * 0.4;
      const crack = 1 - step(0.2, 0.32, grain[i]);
      const tone = (0.6 + line * 0.55) * (1 - crack * 0.45) * (0.72 + big[i] * 0.45);
      return [line * 0.7 - crack * 0.9, tone, tone * 0.96, tone * 0.9, 0.62 + line * 0.25, 0];
    },
    weave(i, x, y) {
      const over = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
      const thread = over ? Math.sin((x % 4 + 0.5) / 4 * PI) : Math.sin((y % 4 + 0.5) / 4 * PI);
      const tone = (0.76 + thread * 0.14) * (0.5 + blotch(i) * 0.95);
      return [thread * 0.32 + mid[i] * 0.5, tone, tone, tone, 0.95, 0];
    },
    papyrus(i, x, y) {
      const lines = fibre[i] * 0.5 + (y % 5 < 1 ? 0 : 0.3) + (x % 7 < 1 ? 0 : 0.2);
      const damp = blotch(i);
      const stain = step(0.55, 0.62, damp) * 0.32 + step(0.53, 0.56, damp) * (1 - step(0.56, 0.6, damp)) * 0.25;
      const tone = 0.74 + lines * 0.26;
      return [lines * 0.5, tone * (1 - stain * 0.75), tone * (1 - stain), tone * (1 - stain * 1.35), 0.9, 0];
    },
    clay(i, x, y) {
      const ridge = Math.sin(y * 0.9 + big[i] * 3) * 0.5 + 0.5;
      const pit = step(0.8, 0.95, small[i]);
      const soot = 1 - step(0.32, 0.5, blotch(i)) * 0.45;
      const tone = (0.78 + mid[i] * 0.3) * (0.62 + (1.45 - soot) * 0.5) * (1 - pit * 0.4);
      return [ridge * 0.3 - pit * 0.8, tone, tone, tone, 0.6 + mid[i] * 0.3, 0];
    },
    bronze(i) {
      const rot = step(0.47, 0.63, blotch(i));
      const tone = 0.55 + small[i] * 0.2 + mid[i] * 0.3;
      return [rot * 0.5 + small[i] * 0.35 * rot, tone * (1 - rot * 0.66), tone * (1 - rot * 0.2), tone * (1 + rot * 0.25), 0.34 + rot * 0.5, 0.9 - rot * 0.75];
    },
    gold(i) {
      const grime = 1 - step(0.34, 0.5, blotch(i));
      const tone = (0.86 + small[i] * 0.16) * (1 - grime * 0.6);
      return [mid[i] * 0.35 - grime * 0.25, tone, tone * (1 - grime * 0.06), tone * (1 - grime * 0.1), 0.28 + grime * 0.45 + small[i] * 0.1, 0.92 - grime * 0.4];
    },
    stone(i) {
      const vein = 1 - step(0, 0.035, Math.abs(big[i] * 0.7 + mid[i] * 0.3 - 0.5));
      const pit = step(0.78, 0.92, small[i]);
      const tone = (0.68 + blotch(i) * 0.5) * (1 - vein * 0.42) * (1 - pit * 0.25);
      return [mid[i] * 0.4 - pit * 0.6 - vein * 0.6, tone, tone, tone * 1.02, 0.78, 0];
    },
    plain(i) {
      const tone = 0.8 + blotch(i) * 0.3;
      return [mid[i] * 0.3, tone, tone, tone, 0.62, 0];
    },
  };
  const layers = Array.from({ length: 3 }, () => new ImageData(WIDE, ROW * 8));
  const [colours, relief, finish] = layers.map(layer => layer.data);
  const height = new Float32Array(WIDE * ROW);
  for (const [band, row] of Object.entries(BANDS)) {
    const start = row * ROW * WIDE * 4;
    for (let i = 0; i < height.length; i++) {
      const [h, r, g, b, rough, metal] = make[band](i, i % WIDE, Math.floor(i / WIDE));
      height[i] = h;
      const p = start + i * 4;
      colours[p] = r * 255;
      colours[p + 1] = g * 255;
      colours[p + 2] = b * 255;
      finish[p + 1] = rough * 255;
      finish[p + 2] = metal * 255;
      colours[p + 3] = relief[p + 3] = finish[p + 3] = 255;
    }
    for (let i = 0; i < height.length; i++) {
      const x = i % WIDE;
      const line = i - x;
      const dx = height[line + (x + 1) % WIDE] - height[line + (x + WIDE - 1) % WIDE];
      const dy = height[(i + WIDE) % height.length] - height[(i + height.length - WIDE) % height.length];
      const n = 1 / Math.sqrt(dx * dx + dy * dy + 0.49);
      const p = start + i * 4;
      relief[p] = (0.5 - dx * n * 0.5) * 255;
      relief[p + 1] = (0.5 + dy * n * 0.5) * 255;
      relief[p + 2] = (0.5 + 0.35 * n) * 255;
    }
  }
  return layers.map((pixels, n) => {
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = ROW * 8;
    canvas.getContext('2d').putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    if (!n) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
}

function painted(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
/** A soft round light, for the air around flames. */
const halo = () => painted(128, 128, pen => {
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, shade] of [[0, '#ffc878'], [0.16, '#9c5a1c'], [0.5, '#2b1405'], [1, '#000']]) fade.addColorStop(stop, shade);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
});
/** What polished metal sees: a black room, a cold window and a few flames. */
function reflections() {
  const map = painted(256, 128, pen => {
    const sky = pen.createLinearGradient(0, 0, 0, 128);
    for (const [stop, shade] of [[0, '#33456b'], [0.45, '#141c30'], [0.6, '#1d1512'], [1, '#0c0807']]) sky.addColorStop(stop, shade);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, 256, 128);
    for (const [x, y, w, h, shade] of [[20, 14, 34, 26, '#b9ccf5'], [96, 44, 16, 22, '#ffd08a'], [150, 48, 12, 18, '#ffb45c'], [214, 40, 18, 24, '#ffc070'], [60, 50, 8, 14, '#ff9c40']]) { pen.fillStyle = shade; pen.fillRect(x, y, w, h); }
  });
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}
/** A cobweb spun from the top left corner. */
const cobweb = () => painted(256, 256, pen => {
  const roll = dice(5);
  pen.strokeStyle = 'rgba(214,224,245,.8)';
  const spokes = Array.from({ length: 8 }, (_, n) => ({ a: n / 7 * PI / 2, r: roll(170, 250) }));
  pen.lineWidth = 1.6;
  for (const { a, r } of spokes) { pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(Math.cos(a) * r, Math.sin(a) * r); pen.stroke(); }
  pen.lineWidth = 1.1;
  for (let ring = 1; ring < 9; ring++) for (let n = 0; n < 7; n++) {
    if (roll() < 0.13) continue;
    const reach = ring / 9;
    const [p, q] = [spokes[n], spokes[n + 1]];
    const middle = (p.a + q.a) / 2;
    pen.beginPath();
    pen.moveTo(Math.cos(p.a) * p.r * reach, Math.sin(p.a) * p.r * reach);
    pen.quadraticCurveTo(Math.cos(middle) * (p.r + q.r) * 0.43 * reach, Math.sin(middle) * (p.r + q.r) * 0.43 * reach, Math.cos(q.a) * q.r * reach, Math.sin(q.a) * q.r * reach);
    pen.stroke();
  }
});

/** A block with worn, rounded edges. The corners keep the face normals, so light rolls over them. */
function bevelled(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2];
  const soft = Math.min(r, ...half.map(v => v * 0.8));
  const position = [];
  const normal = [];
  const index = [];
  const at = (sx, sy, sz, axis) => ((sx > 0) * 4 + (sy > 0) * 2 + (sz > 0)) * 3 + axis;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let axis = 0; axis < 3; axis++) {
    [sx, sy, sz].forEach((sign, i) => { position.push(sign * (half[i] - (i === axis ? 0 : soft))); normal.push(i === axis ? sign : 0); });
  }
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const face = (...corners) => {
    for (let i = 2; i < corners.length; i++) {
      const [p, q, s] = [corners[0], corners[i - 1], corners[i]];
      a.fromArray(position, p * 3);
      b.fromArray(position, q * 3).sub(a);
      c.fromArray(position, s * 3).sub(a);
      index.push(...(b.cross(c).dot(a) > 0 ? [p, q, s] : [p, s, q]));
    }
  };
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const corner = (s, su, sv, which) => { const sign = []; sign[axis] = s; sign[u] = su; sign[v] = sv; return at(...sign, which); };
    for (const s of [-1, 1]) {
      face(corner(s, -1, -1, axis), corner(s, 1, -1, axis), corner(s, 1, 1, axis), corner(s, -1, 1, axis));
      for (const t of [-1, 1]) face(corner(-1, s, t, u), corner(1, s, t, u), corner(1, s, t, v), corner(-1, s, t, v));
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) face(at(sx, sy, sz, 0), at(sx, sy, sz, 1), at(sx, sy, sz, 2));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Move a geometry's points, then give it normals that are smooth across its seams too. */
function sculpt(geometry, move) {
  const { position } = geometry.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    move(v.fromBufferAttribute(position, i));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  const { normal } = geometry.attributes;
  const shared = new Map();
  const keys = [];
  for (let i = 0; i < position.count; i++) {
    const key = Math.round(position.getX(i) * 1e4) + Math.round(position.getY(i) * 1e4) * 131071 + Math.round(position.getZ(i) * 1e4) * 131071 * 65521;
    keys.push(key);
    if (!shared.has(key)) shared.set(key, new THREE.Vector3());
    shared.get(key).add(v.fromBufferAttribute(normal, i));
  }
  for (const sum of shared.values()) sum.normalize();
  keys.forEach((key, i) => { const n = shared.get(key); normal.setXYZ(i, n.x, n.y, n.z); });
  return geometry;
}
/** Note that a geometry already has its own way round, so the surface follows its curves. */
const wrapped = (geometry, around, tall, swap = false) => { geometry.userData = { around, tall, swap }; return geometry; };

/** Turned on a lathe. The profile is a list of radius and height, foot first, rounded into a curve unless `crisp`. */
function lathe(profile, sides = 18, crisp = false) {
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const smoothed = crisp ? points : new THREE.SplineCurve(points).getPoints((points.length - 1) * 2).map(p => p.setX(Math.max(0, p.x)));
  return wrapped(new THREE.LatheGeometry(smoothed, sides), PI * 2 * Math.max(...profile.map(([r]) => r)), profile.at(-1)[1] - profile[0][1]);
}

const UP = new THREE.Vector3(0, 1, 0);

/** Like the kit's builder, but with smooth normals, atlas surfaces, dust, a movable origin and light baked in from the flames. */
function carver({ cull = false, raw = false, detail = 0.8, room = 4096 } = {}) {
  /** Enough sides that a curve of this radius never shows a corner at the size it is seen. */
  const sided = radius => Math.max(detail < 0.5 ? 5 : 6, Math.min(40, Math.round(5.5 + (20 + 45 * detail) * radius * base.getMaxScaleOnAxis())));
  // Plain typed arrays that double when full: pushing hundreds of thousands of numbers is what takes time.
  let count = 0;
  let position = new Float32Array(room * 3);
  let normal = new Float32Array(room * 3);
  let colour = new Float32Array(room * 3);
  let uv = new Float32Array(room * 2);
  const grow = from => { const more = new Float32Array(from.length * 2); more.set(from); return more; };
  let index = new Uint32Array(room * 3);
  let corners = 0;
  const base = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const turning = new THREE.Matrix3();
  const paint = new THREE.Color();
  const dust = new THREE.Color('#77736e');
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const u = new THREE.Vector3();
  const roll = dice(41);
  /** A stretched ball needs sides for its middling width, not its longest. */
  const ballSides = (radius, scale = [1, 1, 1]) => sided(radius * [...scale].sort((a, b) => a - b)[1]);
  function put(geometry, tint, matrix, given = 'plain', foot = 0.68) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const size = max.clone().sub(min).toArray();
    const grain = size.indexOf(Math.max(...size));
    const band = MADE_OF[tint] ?? given;
    const row = BANDS[band];
    const dusty = raw || band === 'gold' || band === 'bronze' ? 0.05 : 0.22;
    const [du, dv] = [roll(), roll()];
    local.multiplyMatrices(base, matrix);
    turning.getNormalMatrix(local);
    paint.set(tint);
    const first = count;
    count += geometry.attributes.position.count;
    while (count > room) { room *= 2; [position, normal, colour, uv] = [position, normal, colour, uv].map(grow); }
    const { position: p, normal: n, uv: own } = geometry.attributes;
    const { swap } = geometry.userData;
    const scale = local.getMaxScaleOnAxis();
    const length = geometry.userData.tall * scale;
    // A stool's top or a mirror is a flat piece, so its surface runs straight across.
    const around = length < 0.15 && (band === 'wood' || geometry.userData.around > 2.5) ? 0 : geometry.userData.around * scale;
    let low = Infinity;
    let high = -Infinity;
    const e = local.elements;
    for (let i = 0; i < p.count; i++) {
      const y = e[1] * p.getX(i) + e[5] * p.getY(i) + e[9] * p.getZ(i) + e[13];
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    const tall = Math.max(0.001, high - low);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      w.fromBufferAttribute(n, i);
      let along;
      let across;
      if (around) {
        // Mirrored halfway round, so there is never a seam.
        const fold = 1 - Math.abs((swap ? own.getY(i) : own.getX(i)) * 2 - 1);
        const rise = swap ? own.getX(i) : own.getY(i);
        const lengthways = swap || band === 'wood';
        const share = Math.min(1, lengthways ? around : length * 2);
        along = lengthways ? rise * length * 0.5 : fold * around * 0.25;
        across = lengthways ? fold : rise;
        across = across * share + dv * (1 - share);
      } else {
        const ax = Math.abs(w.x);
        const ay = Math.abs(w.y);
        const az = Math.abs(w.z);
        const flat = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
        // The grain runs along the longest side, or along whichever is left on the end faces.
        const line = flat === grain ? (flat + 1) % 3 : grain;
        const side = 3 - flat - line;
        const wide = Math.max(size[side], 0.5);
        along = v.getComponent(line) * 0.5;
        across = (v.getComponent(side) - min.getComponent(side)) / wide + dv * (1 - size[side] / wide);
      }
      const to = first + i;
      uv[to * 2] = raw ? own.getX(i) : along + du;
      uv[to * 2 + 1] = raw ? own.getY(i) : 1 - (row + 0.05 + Math.min(1, Math.max(0, across)) * 0.9) / 8;
      v.applyMatrix4(local);
      v.toArray(position, to * 3);
      w.applyMatrix3(turning).normalize();
      w.toArray(normal, to * 3);
      const shade = foot + (1 - foot) * (tall < 0.03 ? 1 : (v.y - low) / tall);
      const settled = foot === 1 ? 0 : dusty * step(0.55, 1, w.y);
      colour[to * 3] = (paint.r + (dust.r - paint.r) * settled) * shade;
      colour[to * 3 + 1] = (paint.g + (dust.g - paint.g) * settled) * shade;
      colour[to * 3 + 2] = (paint.b + (dust.b - paint.b) * settled) * shade;
    }
    const order = geometry.index?.array ?? Array.from({ length: p.count }, (_, i) => i);
    if (corners + order.length > index.length) { const more = new Uint32Array((corners + order.length) * 2); more.set(index); index = more; }
    for (let i = 0; i < order.length; i += 3) {
      const a = first + order[i];
      const b = first + order[i + 1];
      const c = first + order[i + 2];
      if (cull) {
        v.fromArray(position, a * 3);
        w.fromArray(position, b * 3).sub(v);
        u.fromArray(position, c * 3).sub(v);
        if (w.cross(u).dot(VIEW) <= 0 && (cull === 'shown' || w.dot(MOON) <= 0)) continue;
      }
      index[corners++] = a;
      index[corners++] = b;
      index[corners++] = c;
    }
    geometry.dispose();
  }
  const place = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pose = ([x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], scale = [1, 1, 1]) => place.compose(new THREE.Vector3(x, y, z), spin.setFromEuler(euler.set(rx, ry, rz)), new THREE.Vector3(...scale));
  const add = (geometry, tint, at, turn, band, scale, foot) => put(geometry, tint, pose(at, turn, scale), band, foot);
  return {
    add,
    detail,
    /** Move the origin, for example to a desk, so its parts can be placed around zero. */
    frame: (x = 0, y = 0, z = 0, turn = 0) => base.makeRotationY(turn).setPosition(x, y, z),
    /** Draw something smaller, turned or both within the present frame. */
    nest(at, turn, scale, draw) {
      const before = base.clone();
      base.multiply(pose(at, turn, [scale, scale, scale]));
      draw();
      base.copy(before);
    },
    point: (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(base),
    slab: (tint, x0, y0, z0, x1, y1, z1, band = 'wood', soft = 0.025) => add(bevelled(x1 - x0, y1 - y0, z1 - z0, soft), tint, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], undefined, band),
    /** A slab around a centre, turned. */
    block: (tint, w_, h, d, at, turn, band = 'wood', soft = 0.02) => add(bevelled(w_, h, d, soft), tint, at, turn, band),
    tube: (tint, top, bottom, height, at, turn, band = 'plain') => add(wrapped(new THREE.CylinderGeometry(top, bottom, height, sided(bottom)), PI * 2 * bottom, height), tint, at, turn, band),
    turned: (tint, profile, at, { band = 'plain', turn, scale, foot, crisp } = {}) => {
      const widest = Math.max(...profile.map(([r]) => r));
      add(lathe(profile, sided(widest), crisp || widest * base.getMaxScaleOnAxis() < 0.075), tint, at, turn, band, scale, foot);
    },
    ball: (tint, radius, at, scale, band = 'plain', turn) => add(wrapped(new THREE.SphereGeometry(radius, ballSides(radius, scale), Math.ceil(ballSides(radius, scale) * 0.55)), PI * 2 * radius, PI * radius), tint, at, turn, band, scale),
    ring: (tint, radius, thick, at, turn, arc = PI * 2) => add(wrapped(new THREE.TorusGeometry(radius, thick, detail < 0.5 ? 4 : 5, Math.ceil(sided(radius) * 1.3 * arc / PI / 2), arc), PI * 2 * thick, arc * radius, true), tint, at, turn),
    rod(tint, from, to, radius) {
      const a = new THREE.Vector3(...from);
      const along = new THREE.Vector3(...to).sub(a);
      put(wrapped(new THREE.CylinderGeometry(radius, radius, along.length(), sided(radius)), PI * 2 * radius, along.length()), tint,
        place.compose(a.addScaledVector(along, 0.5), spin.setFromUnitVectors(UP, along.clone().normalize()), new THREE.Vector3(1, 1, 1)));
    },
    /** Something that grows along a curve: a serpent, a claw, a tail. `radius(t)` thickens it and `wide(t)` flattens it along x. */
    limb(tint, points, radius, { rings = points.length * 4, wide, band } = {}) {
      const sides = sided(Math.max(radius(0.2), radius(0.5), radius(0.8)));
      rings = Math.round(rings * (0.4 + detail * 0.75));
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
      const geometry = new THREE.TubeGeometry(curve, rings, 1, sides);
      const middles = Array.from({ length: rings + 1 }, (_, i) => curve.getPointAt(i / rings));
      let n = 0;
      sculpt(geometry, point => {
        const ring = Math.floor(n++ / (sides + 1));
        const middle = middles[ring];
        point.sub(middle).multiplyScalar(radius(ring / rings));
        if (wide) point.x *= wide(ring / rings);
        point.add(middle);
      });
      add(wrapped(geometry, 1, curve.getLength(), true), tint, undefined, undefined, band);
    },
    /** A hanging cloth from its top middle, in folds, with a ragged hem. */
    cloth(tint, wide, long, at, turn, { folds = 4, seed = 1, deep = 0.03, ragged = 0.12 } = {}) {
      const tear = dice(seed);
      const across = detail < 0.5 ? 24 : 40;
      const hem = Array.from({ length: across + 1 }, () => tear(0, ragged));
      const geometry = sculpt(new THREE.PlaneGeometry(wide, long, across, long > 0.1 ? 5 : 1), point => {
        const [s, t] = [point.x / wide + 0.5, 0.5 - point.y / long];
        point.y = -t * long * (1 - hem[Math.round(s * across)] * t * t);
        point.z = Math.sin(s * folds * PI * 2 + Math.sin(s * 9 + seed)) * deep * (0.25 + t) + t * deep;
      });
      add(geometry, tint, at, turn, 'weave');
    },
    /** A flat picture, facing +z before it is turned. */
    flat: (tint, outline_, at, turn, scale) => add(new THREE.ShapeGeometry(outline_, 6), tint, at, turn, 'plain', scale, 1),
    /** `flames` light what is near them. Their light is baked into the `ember` attribute: hall, then storeroom. Moving parts carry a steady `warmth`. */
    geometry(flames = [], warmth = 0) {
      // Points that only hidden triangles used are left behind.
      const renamed = new Int32Array(count).fill(-1);
      const kept = new Uint32Array(count);
      let used = 0;
      const order = new Uint32Array(corners);
      for (let i = 0; i < corners; i++) {
        const old = index[i];
        if (renamed[old] < 0) { renamed[old] = used; kept[used++] = old; }
        order[i] = renamed[old];
      }
      const pick = (from, width) => {
        const out = new Float32Array(used * width);
        for (let i = 0; i < used; i++) for (let k = 0; k < width; k++) out[i * width + k] = from[kept[i] * width + k];
        return out;
      };
      const [points, normals] = [pick(position, 3), pick(normal, 3)];
      const geometry = new THREE.BufferGeometry();
      for (const [name, values, width] of [['position', points, 3], ['normal', normals, 3], ['color', pick(colour, 3), 3], ['uv', pick(uv, 2), 2]]) geometry.setAttribute(name, new THREE.BufferAttribute(values, width));
      geometry.setIndex(new THREE.BufferAttribute(order, 1));
      if (!flames.length && !warmth) return geometry;
      const ember = new Float32Array(used * 2).fill(warmth);
      for (const { at, reach, power, store } of flames) for (let i = 0; i < used; i++) {
        const p = i * 3;
        const x = at.x - points[p];
        const y = at.y - points[p + 1];
        const z = at.z - points[p + 2];
        const square = x * x + y * y + z * z;
        if (square > reach * reach) continue;
        const far = Math.sqrt(square) + 0.001;
        const facing = (x * normals[p] + y * normals[p + 1] + z * normals[p + 2]) / far;
        ember[i * 2 + (store ? 1 : 0)] += Math.max(0, facing * 0.8 + 0.2) * power * (1 - Math.min(1, far / reach)) ** 2 / (0.35 + far);
      }
      geometry.setAttribute('ember', new THREE.BufferAttribute(ember, 2));
      return geometry;
    },
  };
}

const outline = points => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const round = (n, radius, from = 0, sweep = PI * 2) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(from + sweep * i / n) * radius, Math.sin(from + sweep * i / n) * radius]);

/** A carved head looking along +z, about one unit from the middle to the crown. Each mark is x, y, width, height and depth. */
const FEATURES = {
  // Centuries of hands have rubbed the king smooth. Only the swell of a brow, a nose and a chin is left.
  king: [[0, 0.24, 0.5, 0.16, 0.05], [0, -0.08, 0.13, 0.26, 0.09], [0, -0.75, 0.26, 0.18, 0.08]],
  lion: [[0.36, 0.36, 0.22, 0.11, 0.2], [0.33, 0.13, 0.15, 0.11, -0.24], [0, -0.02, 0.14, 0.3, 0.2], [0, -0.3, 0.34, 0.2, 0.32], [0, -0.17, 0.16, 0.06, 0.13], [0.2, -0.38, 0.14, 0.1, 0.1],
    [0, -0.58, 0.32, 0.07, -0.25], [0, -0.78, 0.22, 0.1, 0.2]],
};
/** Many pieces share one of these, so each is carved once. */
const visage = (kind, fine, detail) => once(`${kind} ${fine} ${detail}`, () => {
  const sides = Math.round(fine * (0.4 + detail * 0.75));
  const marks = FEATURES[kind].flatMap(mark => mark[0] ? [mark, [-mark[0], ...mark.slice(1)]] : [mark]);
  return wrapped(sculpt(new THREE.SphereGeometry(1, sides, Math.round(sides * 0.9)), p => {
    const front = step(0.05, 0.5, p.z);
    let out = 1;
    for (const [x, y, w, h, deep] of marks) out += Math.exp(-(((p.x - x) / w) ** 2) - ((p.y - y) / h) ** 2) * deep * front;
    p.multiplyScalar(out);
    p.x *= 0.78;
    p.z *= 0.86;
  }), 5, 2);
});
/** A faceless bust: shoulders, a cap of curls, and nothing where the eyes should be. Its head is lifted towards whoever is watching. */
function bust(part, tint, at, turn, scale) {
  part.nest(at, [0, turn, 0], scale, () => {
    part.turned(tint, [[0.3, -2.3], [0.42, -2.2], [1.05, -1.75], [1.12, -1.45], [0.75, -1.12], [0.36, -0.95], [0.34, -0.6]], [0, 0, -0.05], { scale: [1.15, 1, 0.72] });
    part.nest([0, 0, 0], [-0.25, 0, 0], 1, () => {
      part.add(visage('king', 26, part.detail), tint);
      if (part.detail > 0.5) for (let row = 0; row < 4; row++) for (let n = 0; n < 11 - row * 2; n++) {
        const a = (n + 0.5) / (11 - row * 2) * PI * 1.5 - PI * 0.25;
        const lift = 0.36 + row * 0.2;
        const r = Math.sqrt(Math.max(0.05, 1 - lift * lift)) * 0.84;
        part.ball(tint, 0.2, [Math.cos(a) * r * 0.95, lift, Math.sin(a) * r - row * 0.03]);
      }
      part.ball(tint, 0.86, [0, 0.1, -0.16], [0.95, 1.05, 0.9]);
    });
  });
}
function lion(part, tint, at, [tilt, facing], scale, detail = 22) {
  part.nest(at, [0, facing, 0], scale, () => part.nest([0, 0, 0], [tilt, 0, 0], 1, () => {
    part.add(visage('lion', detail, part.detail), tint);
    if (detail > 18) {
      // A heavy muzzle, a broad nose and round ears, so it could only be a beast.
      for (const side of [-1, 1]) {
        part.ball(tint, 0.34, [side * 0.2, -0.34, 0.92], [0.95, 0.85, 1]);
        part.ball(tint, 0.26, [side * 0.6, 0.72, 0.3], [1, 1, 0.6]);
        part.limb(tint, [[side * 0.1, 0.3, 0.86], [side * 0.3, 0.42, 0.78], [side * 0.5, 0.36, 0.56]], () => 0.085, { rings: 6 });
      }
      part.limb(tint, [[0, 0.3, 0.84], [0, 0.05, 1], [0, -0.12, 1.26]], t => 0.13 + t * 0.07, { rings: 6 });
      part.ball(T.ink, 0.17, [0, -0.12, 1.34], [1.3, 0.75, 0.7]);
      part.ball(tint, 0.2, [0, -0.66, 0.74], [1.1, 0.7, 0.9]);
    }
    const tufts = detail > 18 && part.detail > 0.5 ? 12 : 8;
    if (tufts < 12) part.ball(tint, 1.12, [0, 0, -0.15], [1, 1, 0.45]);
    for (let ring = 0; ring < 2; ring++) for (let n = 0; n < tufts; n++) {
      const a = (n + ring / 2) / tufts * PI * 2;
      const r = 0.86 + ring * 0.2;
      part.ball(tint, 2.6 / tufts, [Math.cos(a) * r, Math.sin(a) * r, 0.18 - ring * 0.26], [0.8, 1.5, 0.8], undefined, [0, 0, a - PI / 2 + 0.25]);
    }
  }));
}

/** Herod's eagle, wings spread, leaning out over whoever stands beneath it. */
function eagle(part, tint, at, turn, scale) {
  part.nest(at, turn, scale, () => {
    part.limb(tint, [[0, -0.32, -0.18], [0, -0.05, -0.06], [0, 0.26, 0.03], [0, 0.52, 0.06], [0, 0.68, 0.13], [0, 0.74, 0.22]], t => 0.05 + Math.sin(Math.min(1, t * 1.12) * PI) ** 0.8 * 0.16 * (1 - t * 0.35) + (t > 0.75 ? 0.055 : 0), { rings: 26 });
    part.limb(tint, [[0, 0.76, 0.24], [0, 0.77, 0.34], [0, 0.71, 0.41], [0, 0.63, 0.4]], t => 0.062 * (1 - t) ** 0.7 + 0.004, { rings: 12 });
    for (const s of [-1, 1]) {
      part.ball(tint, 0.035, [s * 0.075, 0.79, 0.25]);
      part.limb(tint, [[s * 0.1, 0.5, 0.02], [s * 0.36, 0.72, -0.04], [s * 0.66, 0.92, -0.06], [s * 0.86, 0.86, -0.04]], t => 0.085 * (1 - t * 0.7), { rings: 14 });
      for (let n = 0; n < 10; n++) {
        const t = n / 9;
        const lean = s * (0.12 + t * 1.05);
        const long = 0.3 + t * 0.2;
        const [x, y] = [s * (0.16 + t * 0.68), 0.52 + Math.sin(t * 2.1) * 0.36];
        part.ball(tint, 1, [x + Math.sin(lean) * long * 0.8, y - Math.cos(lean) * long * 0.8, -0.07 - (n % 2) * 0.02], [0.062, long, 0.022], undefined, [0, 0, lean]);
        if (n < 9) part.ball(tint, 1, [x + Math.sin(lean) * 0.12, y - Math.cos(lean) * 0.12, -0.02], [0.058, 0.2, 0.026], undefined, [0, 0, lean]);
      }
      part.limb(tint, [[s * 0.09, 0, 0.04], [s * 0.11, -0.16, 0.08], [s * 0.11, -0.3, 0.07]], t => 0.065 * (1 - t * 0.45), { rings: 8 });
      for (const lean of [-0.5, 0, 0.5]) part.limb(tint, [[s * 0.11, -0.3, 0.07], [s * 0.11 + lean * 0.12, -0.29, 0.17], [s * 0.11 + lean * 0.17, -0.38, 0.23]], t => 0.03 * (1 - t) + 0.004, { rings: 7 });
    }
    for (let n = -2; n <= 2; n++) part.ball(tint, 1, [n * 0.075, -0.4, -0.2], [0.05, 0.22, 0.02], undefined, [0, 0, n * 0.2]);
  });
}

/**
 * The workshop. `big` holds what throws a shadow, `fine` small parts, `signs` the painted emblems and
 * watching eyes, `webs` the cobwebs, and `flames` and `glows` lists of places to animate.
 */
function workshop(close) {
  const detail = close ? 0.3 : 0.76;
  const shop = { detail, big: carver({ cull: close && 'moonlit', detail, room: close ? 65536 : 196608 }), fine: carver({ cull: 'shown', detail, room: close ? 65536 : 131072 }), signs: carver({ cull: 'shown', raw: true }), webs: carver({ raw: true }), flames: [], glows: [] };
  shop.frame = (...where) => { for (const part of [shop.big, shop.fine, shop.signs, shop.webs]) part.frame(...where); };
  /** `store` flames wait until somebody has lit the storeroom, and `study` ones until somebody creeps in. */
  shop.flame = (x, y, z, size, { store = false, study = false, kiln = false, glow = size * 7, station = -1, reach = 1.5, power = 0.7 } = {}) => {
    const at = (study ? new THREE.Vector3(x, y, z).add(COUCH) : shop.big.point(x, y, z));
    shop.flames.push({ at, size, store, study, kiln, station, reach, power });
    shop.glows.push({ at: at.clone().addScaledVector(VIEW, 0.12).add(new THREE.Vector3(0, size, 0)), size: glow, store, study, kiln, station });
  };
  return shop;
}
const web = (shop, size, at, turn) => shop.webs.add(new THREE.PlaneGeometry(size, size).translate(size / 2, -size / 2, 0), '#fff', at, turn);

/** A candle that has been burning far too long. */
function candle(shop, [x, y, z], r, h, { lit = true, seed = 1, ...options } = {}) {
  const { fine } = shop;
  const roll = dice(seed * 31);
  const melted = fine.detail > 0.5 ? [[0, 0], [r * 2, 0], [r * 1.7, r * 0.3], [r * 1.05, r * 0.6], [r, h * 0.6], [r * 1.08, h], [r * 0.8, h * 1.02], [0, h - r * 0.4]] : [[r * 2, 0], [r * 1.05, r * 0.6], [r * 1.05, h], [0, h - r * 0.4]];
  fine.turned(T.wax, melted, [x, y, z], { foot: 0.75, crisp: true });
  for (let n = 0; n < 5; n++) {
    const a = n * 1.26 + roll(0, 0.5);
    const long = h * roll(0.25, 0.8);
    if (fine.detail < 0.5 && n > 1) break;
    fine.ball(T.wax, 1, [x + Math.cos(a) * r, y + h - long / 2, z + Math.sin(a) * r], [r * 0.25, long / 2, r * 0.25]);
  }
  if (lit) shop.flame(x, y + h * 0.98, z, r * 1.7, options);
  else fine.tube(T.ink, 0.006, 0.006, 0.05, [x, y + h, z]);
}
/** Links hung between two points, sagging a little. */
function chain(part, tint, from, to, size = 0.04, sag = 0) {
  const [a, b] = [from, to].map(p => new THREE.Vector3(...p));
  const count = Math.max(2, Math.round((a.distanceTo(b) + sag) / (size * 1.5)));
  const at = t => a.clone().lerp(b, t).add(new THREE.Vector3(0, -Math.sin(t * PI) * sag, 0));
  for (let n = 0; n <= count; n++) {
    const along = at((n + 0.5) / count).sub(at((n - 0.5) / count));
    const lean = Math.atan2(along.x, -along.y);
    part.add(wrapped(new THREE.TorusGeometry(size * 0.62, size * 0.2, part.detail < 0.5 ? 3 : 4, part.detail < 0.5 ? 6 : 8), 0.3, 0.3, true), tint, at(n / count).toArray(), n % 2 ? [0, 0, lean] : [0, PI / 2, lean], undefined, [1, 1.45, 1]);
  }
}

/** A rolled scroll lying along y until turned: papyrus, dark rolled ends, a rod and perhaps a ribbon and seal. */
function scroll(part, at, turn, { r = 0.09, length = 0.7, tint = T.papyrus, ribbon, rod = T.walnut, seal, ends = [-1, 1] } = {}) {
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn));
  const shift = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(matrix).add(new THREE.Vector3(...at)).toArray();
  // In a niche nobody sees the far end.
  const near = part.detail < 0.5 ? [[r, length / 2], [r * 0.5, length / 2 - 0.02], [0, length / 2 - 0.02]] : [[r, length / 2 - 0.02], [r * 0.95, length / 2], [r * 0.62, length / 2], [r * 0.5, length / 2 - 0.03]];
  const far = ends.length > 1 ? [[r * 0.5, 0.03 - length / 2], [r * 0.62, -length / 2], [r * 0.95, -length / 2], [r, 0.02 - length / 2]] : [[r, -length / 2]];
  part.turned(tint, [...far, ...near], at, { turn, foot: 0.8, crisp: true });
  for (const end of ends) {
    if (part.detail < 0.5) { part.tube(rod, r * 0.34, r * 0.34, 0.12, shift(0, end * (length / 2 + 0.03), 0), turn); continue; }
    part.tube(T.papyrusOld, r * 0.52, r * 0.52, 0.01, shift(0, end * (length / 2 - 0.015), 0), turn);
    part.tube(rod, r * 0.22, r * 0.22, 0.09, shift(0, end * (length / 2 + 0.03), 0), turn);
    part.ball(rod, r * 0.36, shift(0, end * (length / 2 + 0.075), 0));
  }
  if (ribbon) part.turned(ribbon, [[r, -0.04], [r * 1.07, -0.02], [r * 1.07, 0.02], [r, 0.04]], shift(0, length * 0.22, 0), { turn, band: 'weave' });
  if (seal) part.turned(T.crimson, [[0, -0.01], [0.045, 0], [0.04, 0.02], [0, 0.015]], shift(0, length * 0.22, r * 1.05), { turn: [turn[0] + PI / 2, turn[1], turn[2]] });
}

const JAR = [[0.0, 0], [0.4, 0], [0.62, 0.12], [1, 0.75], [1, 1.25], [0.78, 1.6], [0.5, 1.76], [0.48, 1.86], [0.62, 1.95], [0.58, 2], [0.4, 2], [0.38, 1.8]];
const AMPHORA = [[0, 0], [0.16, 0.05], [0.3, 0.35], [0.8, 1.25], [1, 2.1], [0.94, 2.7], [0.5, 3.15], [0.32, 3.4], [0.32, 3.95], [0.46, 4.05], [0.44, 4.2], [0.26, 4.2], [0.24, 4]];
/** Phones make do with every other point of a pot. */
const thrown = (part, profile) => part.detail < 0.5 ? profile.filter((_, i) => i % 2 === 0) : profile;
const sized = (profile, r, h = r) => profile.map(([a, b]) => [a * r, b * h]);

function jar(part, tint, r, at, { lid, band } = {}) {
  part.turned(tint, sized(thrown(part, JAR), r), at, { crisp: true });
  if (band) part.turned(band, [[r * 1.015, r * 0.8], [r * 1.03, r], [r * 1.015, r * 1.2]], at, { band: 'clay', crisp: true });
  if (lid) part.turned(lid, [[r * 0.68, r * 1.98], [r * 0.66, r * 2.1], [r * 0.2, r * 2.2], [r * 0.2, r * 2.36], [0, r * 2.42]], at);
}

function amphora(part, tint, r, at, turn = [0, 0, 0], band) {
  part.turned(tint, sized(thrown(part, AMPHORA), r), at, { turn, crisp: true });
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn));
  const shift = (x, y) => new THREE.Vector3(x, y, 0).applyMatrix4(matrix).add(new THREE.Vector3(...at)).toArray();
  for (const s of [-1, 1]) part.ring(tint, r * 0.42, r * 0.09, shift(s * r * 0.4, r * 3.3), turn, PI * 2);
  if (band) part.turned(band, [[r * 1.01, r * 2], [r * 1.03, r * 2.2], [r * 1.0, r * 2.45]], at, { turn, band: 'clay', crisp: true });
}

/** Cloth that sags over what is inside it. */
function slump(part, profile, seed, amount = 0.05) {
  const geometry = lathe(profile, part.detail < 0.5 ? 11 : 17, part.detail < 0.5);
  const { around, tall } = geometry.userData;
  return wrapped(sculpt(geometry, p => {
    const a = Math.atan2(p.z, p.x);
    const bulge = 1 + amount * (Math.sin(a * 3 + seed + p.y * 9) + 0.6 * Math.sin(a * 7 - seed * 2 + p.y * 17));
    p.x *= bulge;
    p.z *= bulge;
  }), around, tall);
}
function sack(part, tint, r, at, { open, flat = 0.62, tie = T.rope } = {}) {
  const scale = [1, 1, flat];
  const seed = at[0] * 7 + at[1];
  if (open) {
    part.add(slump(part, sized([[0, 0], [0.8, 0], [1, 0.3], [0.95, 0.95], [0.8, 1.35], [0.95, 1.5], [0.9, 1.6], [0.74, 1.45]], r), seed), tint, at, undefined, 'weave', scale);
    part.turned(open, sized([[0.78, 1.38], [0.5, 1.6], [0, 1.72]], r), at, { scale, foot: 0.9 });
    return;
  }
  part.add(slump(part, sized([[0, 0], [0.8, 0], [1, 0.3], [0.96, 0.95], [0.6, 1.45], [0.24, 1.62], [0.24, 1.7], [0.46, 1.95], [0, 1.85]], r), seed), tint, at, undefined, 'weave', scale);
  part.turned(tie, sized([[0.27, 1.58], [0.34, 1.66], [0.27, 1.74]], r), at, { scale });
}

function basket(part, tint, r, h, at, scale) {
  part.turned(tint, [[0, 0], [r * 0.8, 0], [r, h * 0.9], [r * 1.08, h * 0.93], [r * 1.08, h], [r * 0.9, h], [r * 0.82, h * 0.7]], at, { band: 'weave', scale });
}

/** A chest with iron straps. With its lid up it shows the king's taxes. */
function chest(shop, [x, y, z], w, h, d, open) {
  const { big, fine } = shop;
  big.slab(T.walnut, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
  for (const s of [-0.32, 0.32]) {
    fine.slab(T.iron, x + s * w - 0.03, y, z - d / 2 - 0.012, x + s * w + 0.03, y + h, z + d / 2 + 0.012, 'plain', 0.006);
    for (const t of [0.2, 0.8]) fine.ball(T.brass, 0.018, [x + s * w, y + h * t, z + d / 2 + 0.014]);
  }
  lion(fine, T.brass, [x, y + h * 0.62, z + d / 2 + 0.01], [0, 0], h * 0.17, 14);
  if (!open) { big.add(wrapped(new THREE.CylinderGeometry(d / 2, d / 2, w, 18, 1, false, 0, PI), d * 3, w), T.walnut, [x, y + h, z], [0, 0, PI / 2], 'wood', [0.6, 1, 1]); return; }
  big.block(T.walnut, w, 0.05, d, [x, y + h + d * 0.38, z - d * 0.42], [-1.25, 0, 0]);
  fine.ball(T.gold, 0.5, [x, y + h - 0.02, z], [w * 0.88, 0.26, d * 0.82]);
  const roll = dice(Math.round(x * 100));
  for (let i = 0; i < 18; i++) fine.tube(i % 5 ? T.bright : T.silver, 0.035, 0.035, 0.014, [x + roll(-0.36, 0.36) * w, y + h + 0.05 + roll(0, 0.05), z + roll(-0.28, 0.3) * d], [roll(-0.5, 0.5), 0, roll(-0.5, 0.5)]);
}

/** A black palace cat. It has seen everything, and only its eyes show. */
function cat(shop, at, turn) {
  const { big, signs } = shop;
  const coat = '#2a2530';
  big.nest(at, [0, turn, 0], 1, () => {
    big.limb(coat, [[0, 0.02, -0.05], [0, 0.12, -0.03], [0, 0.24, 0.02], [0, 0.35, 0.04]], t => 0.15 - t * 0.09, { rings: 14 });
    big.ball(coat, 0.09, [0, 0.42, 0.06], [1, 0.9, 1]);
    big.ball(coat, 0.045, [0, 0.4, 0.14]);
    for (const s of [-1, 1]) {
      big.limb(coat, [[s * 0.05, 0.47, 0.05], [s * 0.062, 0.52, 0.05], [s * 0.07, 0.57, 0.045]], t => 0.034 * (1 - t) + 0.002, { rings: 6 });
      big.limb(coat, [[s * 0.055, 0.24, 0.09], [s * 0.055, 0.1, 0.13], [s * 0.055, 0.02, 0.17]], () => 0.027, { rings: 8 });
    }
    big.limb(coat, [[0.05, 0.03, -0.14], [0.2, 0.02, -0.1], [0.27, -0.04, 0.1], [0.26, -0.22, 0.17], [0.3, -0.4, 0.15], [0.36, -0.44, 0.17]], t => 0.03 - t * 0.012, { rings: 24 });
  });
  signs.nest(at, [0, turn, 0], 1, () => { for (const s of [-1, 1]) signs.ball('#ffd23c', 0.021, [s * 0.036, 0.435, 0.137], [1.1, 0.8, 0.5]); });
}

/** The archive: a carved wall of dark niches, five bays wide, dark on top and lit from its own front. */
function archive(shop) {
  const { big, fine, signs } = shop;
  const roll = dice(12);
  shop.frame(2.6, TOP, 0);
  const wide = 5.8;
  const front = 0.76;
  const bay = (wide - 0.16) / 5;
  const floors = [0.26, 0.99, 1.72];
  const crown = 2.86;
  big.slab(T.night, 0.04, 0, 0.02, wide - 0.04, 2.6, 0.1, 'plain');
  big.slab(T.walnut, 0, 0, 0.02, wide, 0.26, front + 0.12);
  fine.slab(T.gold, 0.02, 0.185, front + 0.1, wide - 0.02, 0.225, front + 0.135, 'plain', 0.012);
  for (const y of floors.slice(1)) big.slab(T.cedar, 0.06, y - 0.07, 0.04, wide - 0.06, y, front);
  // The cornice steps out over the reader, with teeth beneath a gilded lip.
  big.slab(T.walnut, 0, 2.42, 0.02, wide, 2.6, front + 0.04);
  for (let i = 0; i < 29; i++) fine.block(T.cedarLight, 0.1, 0.11, 0.08, [0.15 + i * 0.196, 2.545, front + 0.06], undefined, 'wood', 0.025);
  big.slab(T.walnut, -0.07, 2.6, 0.02, wide + 0.07, 2.74, front + 0.13, 'wood', 0.05);
  big.slab(T.cedar, -0.1, 2.74, 0.02, wide + 0.1, crown, front + 0.17, 'wood', 0.04);
  fine.slab(T.gold, -0.11, 2.765, 0.02, wide + 0.11, 2.81, front + 0.18, 'plain', 0.015);
  // A low carved crest, dark as the shelf, and two old kings whose faces have been rubbed away.
  for (const side of [-1, 1]) big.limb(T.walnut, [[wide / 2 + side * 0.98, crown + 0.02, 0.5], [wide / 2 + side * 0.66, crown + 0.07, 0.5], [wide / 2 + side * 0.4, crown + 0.2, 0.5], [wide / 2 + side * 0.22, crown + 0.13, 0.5]], t => 0.035 + t * 0.045, { band: 'wood' });
  lion(big, T.walnut, [wide / 2, crown + 0.17, 0.5], [-0.2, PI / 8], 0.15);
  for (const x of [0.42, wide - 0.42]) bust(big, T.marble, [x, crown + 0.38, 0.48], PI / 4, 0.165);
  // Turned columns, each held by a small lion's head.
  for (let i = 0; i <= 5; i++) {
    const x = 0.08 + i * bay;
    big.slab(T.walnut, x - 0.075, 0.26, 0.04, x + 0.075, 2.42, front - 0.02);
    big.turned(T.cedar, [[0.085, 0], [0.085, 0.06], [0.05, 0.12], [0.075, 0.22], [0.058, 0.5], [0.05, 0.98], [0.06, 1.06], [0.05, 1.14], [0.052, 1.5], [0.045, 1.8], [0.08, 1.9], [0.085, 1.97]], [x, 0.26, front + 0.02], { band: 'wood' });
    fine.ring(T.gold, 0.062, 0.02, [x, 1.32, front + 0.02], [PI / 2, 0, 0], PI * 2);
    lion(fine, T.gold, [x, 2.31, front + 0.07], [0.1, 0], 0.088, 14);
  }
  // Every top niche is an arch.
  for (let i = 0; i < 5; i++) {
    const middle = 0.08 + (i + 0.5) * bay;
    const half = bay / 2 - 0.08;
    big.add(new THREE.ExtrudeGeometry(outline([[-half, 0], [-half, 0.36], [half, 0.36], [half, 0], ...round(20, half - 0.01, 0, PI).map(([x, y]) => [x, y * 0.56])]), { depth: 0.07, bevelEnabled: false }), T.cedar, [middle, 2.07, front - 0.08], undefined, 'wood');
    fine.add(wrapped(new THREE.TorusGeometry(half - 0.02, 0.022, 5, fine.detail < 0.5 ? 12 : 20, PI), 0.15, 1.5, true), T.gold, [middle, 2.07, front], undefined, 'plain', [1, 0.56, 1]);
  }
  const RIBBON = [T.crimson, T.blue, T.crimson, null, null, null, T.grain];
  const RODS = [T.cedar, T.silver, T.cedarLight, T.gold];
  const lying = (x, y, r, options = {}) => {
    const length = roll(0.5, 0.62);
    scroll(fine, [x, y + r, front - 0.03 - length / 2 - roll(0, 0.12)], [PI / 2, 0, roll(-0.05, 0.05)], { r, length, ends: [1], tint: roll() < 0.4 ? T.papyrusOld : T.papyrus, ribbon: RIBBON[Math.floor(roll(0, 7))], rod: RODS[Math.floor(roll(0, 4))], ...options });
  };
  const fill = {
    // Phones get fewer, fatter scrolls.
    heap(x, y, r = 0.118, base = 4, rows = 3) {
      if (shop.detail < 0.5) [r, base, rows] = [r * 1.33, 3, 2];
      for (let row = 0; row < rows; row++) for (let n = 0; n < base - row; n++) lying(x + (n - (base - row - 1) / 2) * r * 2.04, y + row * r * 1.76, r * roll(0.93, 1));
    },
    mixed(x, y) {
      lying(x - 0.31, y, 0.14, { ribbon: T.crimson, rod: T.gold, seal: true });
      lying(x - 0.03, y, 0.115, { rod: T.silver });
      lying(x + 0.21, y, 0.1);
      lying(x + 0.1, y + 0.19, 0.1);
    },
    jars(x, y) {
      jar(fine, T.clayPale, 0.155, [x - 0.3, y, 0.55], { lid: T.clay, band: T.crimson });
      jar(fine, T.clay, 0.185, [x + 0.04, y, 0.5], { lid: T.clayDark });
      jar(fine, T.clayPale, 0.135, [x + 0.35, y, 0.58], { lid: T.clay, band: T.navy });
    },
    tablets(x, y) {
      for (let n = 0; n < 6; n++) fine.block(n % 2 ? T.olive : T.cedarLight, 0.42, 0.06, 0.34, [x - 0.22, y + 0.032 + n * 0.066, 0.54], [0, roll(-0.16, 0.16), 0]);
      for (let n = 0; n < 4; n++) fine.block([T.crimson, T.cedarLight, T.navy, T.olive][n], 0.06, 0.42 - n * 0.02, 0.32, [x + 0.12 + n * 0.095, y + 0.21, 0.54], [0, 0, n === 3 ? 0.16 : 0.02]);
      candle(shop, [x - 0.24, y + 0.4, 0.58], 0.035, 0.12, { station: 1, glow: 0.6, power: 0.35, seed: 4 });
    },
    basket(x, y) {
      basket(fine, T.rope, 0.25, 0.3, [x - 0.16, y, 0.48]);
      for (let n = 0; n < 6; n++) scroll(fine, [x - 0.16 + Math.cos(n) * 0.12, y + 0.29, 0.48 + Math.sin(n) * 0.11], [roll(-0.16, 0.2), 0, roll(-0.2, 0.2)], { r: 0.055, ends: [1], length: 0.44, rod: RODS[n % 4], ribbon: RIBBON[n] });
      lying(x + 0.27, y, 0.12, { seal: true, ribbon: T.crimson });
    },
    // Two pinpricks look back out of an almost empty niche.
    hollow(x, y) {
      lying(x + 0.28, y, 0.12);
      for (const s of [-1, 1]) signs.ball('#ff9a2e', 0.017, [x - 0.14 + s * 0.045, y + 0.17, 0.4], [1.2, 0.8, 0.6]);
      web(shop, 0.6, [x - bay / 2 + 0.08, y + 0.64, front - 0.03], [0, 0, 0]);
    },
  };
  const plan = [
    ['jars', 'heap', 'basket', 'tablets', 'mixed'],
    ['heap', 'tablets', 'mixed', 'heap', 'hollow'],
    ['mixed', 'heap', 'heap', 'jars', 'heap'],
  ];
  plan.forEach((row, level) => row.forEach((kind, i) => fill[kind](0.08 + (i + 0.5) * bay, floors[level], ...(kind === 'heap' && level === 2 ? [0.12, 3, 3] : []))));
  // Forgotten on the roof: rolled maps, candles burning down over the edge, and the cat.
  scroll(fine, [1.45, crown + 0.1, 0.5], [0, 0.12, PI / 2], { r: 0.1, length: 1, ribbon: T.navy, rod: T.gold });
  scroll(fine, [1.5, crown + 0.09, 0.28], [0, -0.05, PI / 2], { r: 0.09, length: 1.1, tint: T.papyrusOld, ribbon: T.crimson });
  scroll(fine, [1.42, crown + 0.26, 0.39], [0, 0.03, PI / 2], { r: 0.085, length: 0.85, tint: T.papyrusOld });
  cat(shop, [4.42, crown, 0.6], 0.7);
  [[0.86, 0.7, 0.045, 0.2], [0.98, 0.8, 0.035, 0.12], [3.55, 0.78, 0.05, 0.16], [4.92, 0.76, 0.045, 0.24], [4.82, 0.82, 0.035, 0.1]].forEach(([x, z, r, h], n) => {
    candle(shop, [x, crown, z], r, h, { station: 1, seed: n + 6, glow: 0.9 });
    for (let k = 0; k < 3; k++) fine.ball(T.wax, 1, [x - 0.05 + k * 0.05, crown - 0.03 - k % 2 * 0.05, front + 0.185], [0.017, 0.09 + k % 2 * 0.06, 0.014]);
  });
  for (const [x, y, size, turn] of [[-0.02, 2.42, 0.55, [0, 0, 0]], [3.47, 2.42, 0.45, [0, 0, 0]], [wide + 0.02, 2.6, 0.7, [0, PI / 2, 0]]]) web(shop, size, [x, y, front + 0.1], turn);
  // The ladder hangs from a rail and stands within the shelf's footprint.
  fine.tube(T.brass, 0.022, 0.022, wide - 0.3, [wide / 2, 2.39, front + 0.13], [0, 0, PI / 2]);
  const ladder = 0.08 + bay * 3;
  for (const s of [-0.2, 0.2]) {
    big.block(T.cedarLight, 0.055, 2.5, 0.06, [ladder + s, 1.25, front + 0.165], [-0.012, 0, 0]);
    fine.ring(T.brass, 0.045, 0.016, [ladder + s, 2.41, front + 0.14], [0, PI / 2, 0]);
  }
  for (let n = 0; n < 7; n++) big.tube(T.cedarLight, 0.024, 0.024, 0.4, [ladder, 0.26 + n * 0.33, front + 0.17], [0, 0, PI / 2], 'wood');
  // Lamps in iron claws light the shelf from its own front.
  for (const x of [0.08 + bay, 0.08 + bay * 4]) {
    fine.limb(T.brass, [[x, 1.62, front + 0.06], [x, 1.56, front + 0.13], [x, 1.62, front + 0.18], [x, 1.7, front + 0.17]], t => 0.02 + t * 0.006, { rings: 12 });
    fine.turned(T.gold, [[0, 0], [0.05, 0], [0.1, 0.05], [0.075, 0.095], [0, 0.08]], [x, 1.7, front + 0.17]);
    shop.flame(x, 1.79, front + 0.17, 0.12, { station: 1, glow: 1.2, reach: 2.6, power: 1.5 });
  }
}

/** The great lamp: a bronze serpent rears over the flame, before a dark mirror. Clerks hold pages here to find hidden ink. */
function greatLamp(shop) {
  const { big, fine, signs } = shop;
  shop.frame(11.8, TOP, 0.62);
  // The table stands on lions' feet under a ragged midnight cloth.
  for (const x of [-0.66, 0.66]) for (const z of [-0.42, 0.42]) {
    big.limb(T.walnut, [[x, 0.62, z], [x * 1.05, 0.46, z + 0.03], [x * 0.98, 0.24, z - 0.03], [x, 0.07, z + 0.02]], t => 0.095 - Math.sin(t * PI) * 0.035, { rings: 14, band: 'wood' });
    for (const toe of [-0.045, 0, 0.045]) fine.ball(T.brass, 0.042, [x + toe, 0.035, z + 0.075], [0.8, 0.85, 1.5]);
  }
  big.slab(T.walnut, -0.78, 0.58, -0.55, 0.78, 0.7, 0.55, 'wood', 0.04);
  big.slab(T.cedar, -0.8, 0.7, -0.6, 0.8, 0.79, 0.57, 'wood', 0.035);
  fine.slab(T.navy, -0.52, 0.785, -0.58, 0.52, 0.803, 0.585, 'weave', 0.01);
  fine.cloth(T.navy, 1.04, 0.5, [0, 0.8, 0.585], undefined, { folds: 5, seed: 3 });
  fine.cloth(T.gold, 1.05, 0.045, [0, 0.8, 0.597], undefined, { folds: 5, seed: 3, ragged: 0, deep: 0.006 });
  // The dark mirror, ringed like a great unblinking eye.
  const middle = 1.82;
  big.turned(T.bronze, [[0.68, 0], [0.7, 0.04], [0.66, 0.07], [0.6, 0.05], [0.42, 0.045], [0.4, 0.065], [0.36, 0.045], [0.2, 0.04], [0, 0.04]], [0, middle, -0.46], { turn: [PI / 2, 0, 0], foot: 0.9 });
  big.ring(T.gold, 0.69, 0.042, [0, middle, -0.41], undefined, PI * 2);
  for (let n = 0; n < 20; n++) fine.ball(T.bright, 0.028, [Math.cos(n * PI / 10) * 0.52, middle + Math.sin(n * PI / 10) * 0.52, -0.4]);
  for (const s of [-1, 1]) big.limb(T.brass, [[s * 0.42, 0.79, -0.42], [s * 0.3, 0.92, -0.43], [s * 0.4, 1.08, -0.43], [s * 0.34, 1.22, -0.43]], t => 0.045 - t * 0.012);
  // The bowl of oil on its stem.
  big.turned(T.gold, [[0, 0], [0.24, 0], [0.24, 0.04], [0.1, 0.09], [0.06, 0.2], [0.09, 0.26], [0.06, 0.32], [0.14, 0.38], [0.29, 0.46], [0.33, 0.56], [0.3, 0.6], [0.25, 0.56], [0, 0.53]], [0, 0.79, 0.12]);
  fine.ring(T.bright, 0.315, 0.02, [0, 1.38, 0.12], [PI / 2, 0, 0], PI * 2);
  shop.flame(0, 1.32, 0.14, 0.3, { glow: 1.4, reach: 2.8, power: 0.85 });
  for (const a of [0.5, 2.7]) shop.flame(Math.cos(a) * 0.23, 1.35, 0.12 + Math.sin(a) * 0.2, 0.12, { glow: 0.4, power: 0.1 });
  // The serpent: coiled round the stem, up behind the flame, and out over it.
  const body = [[0.72, 0.84, 0.36], [0.5, 0.85, 0.44], [0.2, 0.86, 0.46]];
  for (let n = 0; n <= 14; n++) {
    const a = 1.4 + n * 0.72;
    const r = 0.37 - n * 0.008;
    body.push([Math.cos(a) * r, 0.88 + n * 0.022, 0.1 + Math.sin(a) * r * 0.85]);
  }
  body.push([0.02, 1.36, -0.27], [-0.05, 1.6, -0.3], [0.03, 1.86, -0.25], [0, 2.08, -0.13], [0, 2.17, 0.04], [0, 2.14, 0.16]);
  const hood = t => Math.exp(-(((t - 0.915) / 0.045) ** 2));
  big.limb(T.bronze, body, t => (0.012 + Math.min(1, t * 5) * 0.066) * (1 - hood(t) * 0.25), { rings: 150, wide: t => 1 + hood(t) * 3 });
  // Belly plates down the hood.
  for (let n = 0; n < 7; n++) fine.ball(T.bright, 1, [0.01 - Math.sin(n) * 0.012, 1.66 + n * 0.062, -0.2 + n * n * 0.0042], [0.085 + Math.sin(n / 6 * PI) * 0.05, 0.02, 0.03], 'plain', [0.3, 0, 0]);
  big.nest([0, 2.16, 0.2], [0.32, 0.25, 0], 1, () => {
    big.ball(T.bronze, 0.12, [0, 0.03, 0.03], [0.95, 0.55, 1.45]);
    big.ball(T.bronze, 0.1, [0, -0.055, 0.04], [0.8, 0.26, 1.35], undefined, [0.42, 0, 0]);
    for (const s of [-1, 1]) {
      big.limb(T.gold, [[s * 0.05, 0.075, 0.04], [s * 0.085, 0.13, 0], [s * 0.1, 0.17, -0.08]], t => 0.026 * (1 - t) + 0.003, { rings: 8 });
      big.ball(T.gold, 0.034, [s * 0.062, 0.075, 0.09], [1, 0.7, 1.4]);
      big.limb(T.bone, [[s * 0.045, 0, 0.16], [s * 0.045, -0.05, 0.17], [s * 0.043, -0.085, 0.155]], t => 0.012 * (1 - t) + 0.001, { rings: 6 });
    }
    big.limb(T.crimson, [[0, -0.03, 0.12], [0, -0.03, 0.24], [0.03, -0.07, 0.31]], t => 0.011 * (1 - t) + 0.003, { rings: 8 });
  });
  signs.nest([0, 2.16, 0.2], [0.32, 0.25, 0], 1, () => { for (const s of [-1, 1]) signs.ball('#ff5a24', 0.024, [s * 0.082, 0.052, 0.108], [0.7, 0.8, 1.2]); });
  // A page on the reading stand. Something is appearing on it.
  big.block(T.cedarLight, 0.42, 0.03, 0.36, [0.55, 0.9, 0.34], [0.5, 0, 0]);
  fine.block(T.papyrus, 0.36, 0.012, 0.32, [0.55, 0.925, 0.345], [0.5, 0, 0], 'papyrus', 0.004);
  for (let n = 0; n < 3; n++) signs.add(new THREE.PlaneGeometry(0.26 - n * 0.05, 0.026), '#ff7a2a', [0.55, 0.972 - n * 0.045, 0.283 + n * 0.08], [0.5 - PI / 2, 0, 0]);
  candle(shop, [-0.62, 0.79, 0.34], 0.05, 0.3, { seed: 21, glow: 0.8 });
  candle(shop, [-0.7, 0.79, 0.2], 0.04, 0.17, { seed: 22, glow: 0.6 });
  candle(shop, [-0.52, 0.79, 0.45], 0.035, 0.1, { seed: 23, lit: false });
  amphora(big, T.clayPale, 0.13, [0.36, 0, -0.1], [0, 0, 0], T.crimson);
  amphora(big, T.clay, 0.13, [-0.3, 0, -0.05]);
  web(shop, 0.5, [-0.6, 0.6, 0.5], [0, 0, 0]);
}

/** A gilded boss with a hollow ring round its middle, which still reads when it is too small for a face. `turn` points it away from +y. */
const boss = (part, at, turn, r) => part.turned(T.gold, sized([[1, 0], [1, 0.2], [0.76, 0.3], [0.68, 0.12], [0.36, 0.14], [0.32, 0.42], [0, 0.55]], r), at, { turn, crisp: true });

/** The star dial stands on ibex horns against the side wall, its face towards the room. Tilt and middle are shared with the ring that turns on it. */
const DIAL = { at: [0.55, TOP, 2.9], turn: PI / 2, middle: [0, 1.52, 0.12], tilt: -0.24, marks: 12 };
function starDial(shop) {
  const { big, fine } = shop;
  shop.frame(...DIAL.at, DIAL.turn);
  big.slab(T.walnutDark, -0.68, 0, -0.42, 0.68, 0.13, 0.6, 'wood', 0.04);
  big.slab(T.walnut, -0.58, 0.13, -0.36, 0.58, 0.26, 0.5, 'wood', 0.04);
  fine.slab(T.gold, -0.6, 0.18, -0.37, 0.6, 0.21, 0.515, 'plain', 0.01);
  big.turned(T.bronze, [[0.34, 0], [0.34, 0.05], [0.2, 0.1], [0.12, 0.22], [0.17, 0.3], [0.12, 0.38], [0.14, 0.46], [0.09, 0.52]], [0, 0.26, 0.05]);
  lion(big, T.gold, [0, 0.55, 0.24], [-0.15, 0], 0.14);
  // The horns of some great beast carry the disc.
  for (const s of [-1, 1]) {
    const horn = [[s * 0.05, 0.66, 0.02], [s * 0.42, 0.72, 0], [s * 0.76, 1.02, -0.02], [s * 0.89, 1.45, -0.06], [s * 0.84, 1.86, -0.14], [s * 0.93, 2.16, -0.24]];
    big.limb(T.bronze, horn, t => 0.092 * (1 - t) ** 0.7 + 0.006, { rings: 40 });
    const curve = new THREE.CatmullRomCurve3(horn.map(p => new THREE.Vector3(...p)));
    for (let n = 0; n < 9; n++) {
      const t = 0.14 + n * 0.07;
      const along = curve.getTangentAt(t);
      fine.ring(T.brass, 0.095 * (1 - t) ** 0.7 + 0.008, 0.013, curve.getPointAt(t).toArray(), [PI / 2, Math.atan2(along.x, along.y), 0]);
    }
  }
  big.nest(DIAL.middle, [DIAL.tilt, 0, 0], 1, () => {
    big.turned(T.bronze, [[0.7, -0.07], [0.77, -0.05], [0.77, 0.05], [0.73, 0.065], [0.6, 0.055], [0.59, 0]], [0, 0, 0], { turn: [PI / 2, 0, 0], foot: 0.85, crisp: true });
    // A plate of night blue, so the gold ring stands out as it turns.
    big.turned('#1b3a94', [[0.6, 0.02], [0, 0.021]], [0, 0, 0], { turn: [PI / 2, 0, 0], foot: 1, crisp: true });
    big.ring(T.gold, 0.755, 0.034, [0, 0, 0.05]);
    big.ring(T.gold, 0.6, 0.014, [0, 0, 0.062]);
    // The kursi, the little throne every astrolabe hangs from.
    big.turned(T.gold, [[0.2, 0], [0.17, 0.05], [0.07, 0.1], [0.09, 0.14], [0.03, 0.18]], [0, 0.76, 0], { scale: [1, 1, 0.45] });
    big.ring(T.brass, 0.085, 0.02, [0, 1.0, 0]);
  });
  fine.nest(DIAL.middle, [DIAL.tilt, 0, 0], 1, () => {
    // Twelve landmarks round the rim, with smaller studs for the hours between them.
    for (let n = 0; n < DIAL.marks * 3; n += fine.detail < 0.5 ? 3 : 1) {
      const a = n * PI * 2 / DIAL.marks / 3;
      const [x, y] = [Math.sin(a) * 0.675, Math.cos(a) * 0.675];
      if (n % 3) fine.ball(T.gold, 0.013, [x, y, 0.062]);
      else fine.block(T.silver, 0.1, 0.085, 0.03, [x, y, 0.066], [0, 0, -a], 'plain', 0.018);
    }
    // Lines of the heavens on the plate behind the ring.
    for (const [y, r] of [[0, 0.2], [0, 0.36], [-0.16, 0.36], [-0.3, 0.24]]) fine.ring(T.brass, r, 0.007, [0, y, 0.026]);
  });
  candle(shop, [-0.5, 0.26, 0.36], 0.05, 0.24, { seed: 31, glow: 1.1, reach: 2.4, power: 1.2 });
  candle(shop, [-0.4, 0.26, 0.44], 0.038, 0.12, { seed: 32, glow: 0.6, power: 0.4 });
  candle(shop, [0.5, 0.26, 0.38], 0.05, 0.17, { seed: 33, glow: 1.1, reach: 2.4, power: 1.2 });
}
/** The pierced ring of stars. One large sun on it shows how far it has turned. */
function starRing(part) {
  const band = outline(round(48, 0.575));
  band.holes.push(new THREE.Path(round(48, 0.475).map(([x, y]) => new THREE.Vector2(x, y))));
  part.add(new THREE.ExtrudeGeometry(band, { depth: 0.03, bevelEnabled: false }), T.gold);
  part.ring(T.bright, 0.575, 0.012, [0, 0, 0.03]);
  part.ring(T.bright, 0.475, 0.01, [0, 0, 0.03]);
  part.ring(T.gold, 0.225, 0.02, [0, 0.25, 0.02]);
  part.slab(T.gold, -0.48, -0.022, 0, 0.48, 0.022, 0.034, 'plain', 0.01);
  part.slab(T.gold, -0.02, -0.48, 0, 0.02, 0.48, 0.034, 'plain', 0.01);
  for (let n = 1; n < DIAL.marks; n++) {
    const a = n * PI * 2 / DIAL.marks;
    part.turned(T.crimson, [[0.036, 0], [0.034, 0.02], [0, 0.034]], [Math.sin(a) * 0.525, Math.cos(a) * 0.525, 0.028], { turn: [PI / 2, 0, 0] });
  }
  // Star pointers curl off the band like flames.
  for (const a of [1.05, 1.9, 2.6, 3.65, 4.35, 5.2]) {
    const at = (r, turn) => [Math.sin(a + turn) * r, Math.cos(a + turn) * r, 0.022];
    part.limb(T.bright, [at(0.48, 0), at(0.4, 0.05), at(0.34, 0.24), at(0.25, 0.2)], t => 0.022 * (1 - t) + 0.003, { rings: 10 });
  }
  part.turned(T.bright, [[0.075, 0], [0.07, 0.035], [0.03, 0.055], [0, 0.058]], [0, 0.525, 0.025], { turn: [PI / 2, 0, 0] });
  for (let n = 0; n < 10; n++) part.limb(T.bright, [[Math.sin(n * PI / 5) * 0.06, 0.525 + Math.cos(n * PI / 5) * 0.06, 0.04], [Math.sin(n * PI / 5) * 0.125, 0.525 + Math.cos(n * PI / 5) * 0.125, 0.04]], t => 0.017 * (1 - t) + 0.002, { rings: 3 });
  part.turned(T.bright, [[0.075, 0], [0.08, 0.03], [0.05, 0.06], [0.055, 0.08], [0, 0.1]], [0, 0, 0.02], { turn: [PI / 2, 0, 0] });
}

/** The abacus. Clerks stand on its far side, so it is open and its beads read from both. Rods hold nine beads, under a spear, a torch and a horse. */
const ABACUS = { at: [23.35, TOP, 4.4], turn: -PI / 2, gap: 0.56, foot: 0.5, head: 1.8, beads: 9, tall: 0.098 };
function abacus(shop) {
  const { big, fine } = shop;
  shop.frame(...ABACUS.at, ABACUS.turn);
  big.slab(T.walnutDark, -1, 0, -0.42, 1, 0.12, 0.42, 'wood', 0.04);
  big.slab(T.walnut, -0.93, 0.12, -0.33, 0.93, 0.4, 0.33);
  big.slab(T.cedar, -0.98, 0.4, -0.38, 0.98, 0.5, 0.38, 'wood', 0.035);
  fine.slab(T.gold, -0.99, 0.43, -0.39, 0.99, 0.46, 0.39, 'plain', 0.012);
  for (const side of [-1, 1]) for (let n = -1; n < 2; n++) {
    boss(fine, [n * ABACUS.gap, 0.27, side * 0.33], [side * PI / 2, 0, 0], 0.11);
    for (const s of [-0.19, 0.19]) fine.ball(T.brass, 0.024, [n * ABACUS.gap + s, 0.27, side * 0.335]);
  }
  lion(big, T.gold, [0.94, 0.27, 0], [0, PI / 2], 0.12);
  for (const s of [-1, 1]) {
    big.turned(T.cedar, [[0.085, 0], [0.1, 0.05], [0.055, 0.13], [0.07, 0.4], [0.075, 0.65], [0.07, 0.9], [0.055, 1.17], [0.1, 1.25], [0.085, 1.3]], [s * 0.88, 0.5, 0], { band: 'wood' });
    for (const y of [0.66, 1.66]) fine.ring(T.gold, 0.068, 0.018, [s * 0.88, y, 0], [PI / 2, 0, 0]);
    // A serpent climbs each post to see the sums.
    const coil = Array.from({ length: 17 }, (_, n) => [s * 0.88 + Math.cos(n * 0.9) * 0.095, 0.56 + n * 0.066, Math.sin(n * 0.9) * 0.095]);
    big.limb(T.bronze, [...coil, [s * 0.84, 1.68, 0.16], [s * 0.76, 1.66, 0.2]], t => 0.012 + Math.sin(Math.min(1, t * 1.1) * PI) ** 0.5 * 0.022, { rings: 52 });
    big.limb(T.gold, [[s * 0.9, 1.9, 0], [s * 1.0, 1.98, 0], [s * 1.0, 2.12, 0], [s * 0.9, 2.2, 0]], t => 0.055 * (1 - t) + 0.004, { rings: 14 });
  }
  big.slab(T.cedar, -1, 1.8, -0.13, 1, 1.92, 0.13, 'wood', 0.035);
  fine.slab(T.gold, -1.01, 1.845, -0.14, 1.01, 1.875, 0.14, 'plain', 0.012);
  for (let n = -1; n < 2; n++) {
    big.tube(T.iron, 0.028, 0.028, 1.3, [n * ABACUS.gap, 1.15, 0]);
    for (const y of [0.5, 1.77]) fine.turned(T.gold, [[0.07, 0], [0.07, 0.015], [0.04, 0.03]], [n * ABACUS.gap, y, 0]);
    big.turned(T.gold, [[0.11, 0], [0.11, 0.03], [0.05, 0.06], [0.05, 0.09]], [n * ABACUS.gap, 1.92, 0]);
  }
  big.turned(T.silver, [[0.03, 0], [0.028, 0.05], [0.105, 0.13], [0.075, 0.25], [0, 0.4]], [-ABACUS.gap, 1.99, 0], { scale: [1, 1, 0.35], crisp: true });
  big.turned(T.walnut, [[0.035, 0], [0.05, 0.12], [0.08, 0.17], [0.08, 0.2], [0, 0.19]], [0, 1.98, 0], { band: 'wood' });
  shop.flame(0, 2.15, 0, 0.13, { glow: 1.3, reach: 2.4, power: 1.2 });
  big.nest([ABACUS.gap, 1.98, 0], [0, 0, 0], 1, () => {
    big.limb(T.brass, [[0.07, 0, 0], [0.05, 0.12, 0], [0, 0.24, 0], [-0.08, 0.28, 0], [-0.17, 0.2, 0], [-0.2, 0.15, 0]], t => 0.075 - t * 0.035 + Math.exp(-(((t - 0.62) / 0.13) ** 2)) * 0.02, { rings: 24 });
    for (const s of [-1, 1]) big.limb(T.brass, [[-0.02, 0.29, s * 0.03], [0, 0.36, s * 0.04]], t => 0.022 * (1 - t) + 0.002, { rings: 4 });
    for (let n = 0; n < 5; n++) big.ball(T.gold, 0.04, [0.12 - n * 0.022, 0.05 + n * 0.055, 0], [1, 1.1, 0.5]);
  });
  candle(shop, [-0.84, 0.5, -0.26], 0.045, 0.2, { seed: 34, glow: 0.9, reach: 2, power: 0.8 });
  candle(shop, [0.8, 0.5, -0.28], 0.045, 0.13, { seed: 35, glow: 0.9, reach: 2, power: 0.8 });
  candle(shop, [0.84, 0.5, 0.26], 0.045, 0.17, { seed: 36, glow: 0.9, reach: 2, power: 0.8 });
  web(shop, 0.3, [0.8, 1.8, -0.12], [0, PI, 0]);
}

/** Herod's cipher press: serpents on iron columns, a screw to crush the page, and four rings on one axle. */
const PRESS = { at: [14.9, 0, 8.5], axle: [0, 1.02, 0.06], gap: 0.305, marks: 10, facing: 0.6 };
function press(shop) {
  const { big, fine } = shop;
  shop.frame(...PRESS.at);
  big.slab(T.walnutDark, -1, 0, -0.48, 1, 0.16, 0.5, 'wood', 0.045);
  big.slab(T.walnut, -0.94, 0.16, -0.44, 0.94, 0.4, 0.44, 'wood', 0.03);
  big.slab(T.iron, -0.98, 0.4, -0.47, 0.98, 0.48, 0.48, 'plain', 0.03);
  for (const x of [-0.9, -0.46, 0.46, 0.9]) {
    fine.slab(T.iron, x - 0.05, 0.16, 0.42, x + 0.05, 0.42, 0.46, 'plain', 0.012);
    for (const y of [0.22, 0.34]) fine.ball(T.brass, 0.026, [x, y, 0.465]);
  }
  for (const z of [-0.22, 0.22]) boss(fine, [0.94, 0.28, z], [0, 0, -PI / 2], 0.11);
  for (const s of [-1, 1]) {
    big.turned(T.iron, [[0.16, 0], [0.17, 0.06], [0.1, 0.13], [0.085, 0.3], [0.095, 0.8], [0.085, 1.25], [0.1, 1.42], [0.16, 1.5], [0.15, 1.58]], [s * 0.82, 0.48, 0]);
    for (const y of [0.68, 1.72, 1.86]) fine.ring(T.gold, 0.1, 0.022, [s * 0.82, y, 0], [PI / 2, 0, 0]);
    big.turned(T.brass, [[0.15, -0.1], [0.17, -0.06], [0.17, 0.06], [0.15, 0.1]], [s * 0.82, PRESS.axle[1], PRESS.axle[2]], { turn: [0, 0, PI / 2] });
    const coil = Array.from({ length: 15 }, (_, n) => [s * (0.82 + Math.cos(n * 0.95) * 0.15), 0.56 + n * 0.09, Math.sin(n * 0.95) * 0.15]);
    big.limb(T.bronze, [...coil, [s * 0.78, 1.93, 0.24], [s * 0.7, 1.97, 0.36], [s * 0.66, 1.92, 0.44]], t => 0.014 + Math.min(1, t * 4) * 0.032 + Math.exp(-(((t - 0.96) / 0.035) ** 2)) * 0.02 - step(0.97, 1, t) * 0.03, { rings: 62 });
    // The beam ends in horns, like an altar's.
    big.limb(T.iron, [[s * 0.92, 2.2, 0], [s * 1.06, 2.26, 0], [s * 1.08, 2.42, 0], [s * 0.98, 2.54, 0]], t => 0.085 * (1 - t) + 0.005, { rings: 16 });
  }
  big.slab(T.iron, -0.98, 2.06, -0.2, 0.98, 2.3, 0.2, 'plain', 0.045);
  fine.slab(T.gold, -0.99, 2.08, -0.21, 0.99, 2.11, 0.21, 'plain', 0.012);
  fine.slab(T.gold, -0.99, 2.25, -0.21, 0.99, 2.28, 0.21, 'plain', 0.012);
  for (let n = 0; n < 6; n++) if (n !== 2 && n !== 3) fine.ball(T.brass, 0.032, [-0.8 + n * 0.32, 2.18, 0.2]);
  lion(big, T.gold, [0, 2.17, 0.24], [-0.15, 0.5], 0.17, 30);
  // The screw, its capstan, and the plate it drives.
  big.tube(T.iron, 0.075, 0.075, 1.1, [0, 2.1, 0]);
  for (const [from, turns] of [[1.68, 6], [2.36, 5]]) big.limb(T.silver, Array.from({ length: turns * 6 + 1 }, (_, n) => [Math.cos(n * PI / 3) * 0.08, from + n * 0.0095, Math.sin(n * PI / 3) * 0.08]), () => 0.017, { rings: turns * 14 });
  big.turned(T.brass, [[0.09, 0], [0.14, 0.03], [0.14, 0.11], [0.09, 0.15], [0.05, 0.2], [0.06, 0.24], [0, 0.29]], [0, 2.62, 0]);
  for (let n = 0; n < 2; n++) {
    const [x, z] = [Math.cos(0.35 + n * PI / 2) * 0.46, Math.sin(0.35 + n * PI / 2) * 0.46];
    big.rod(T.iron, [-x, 2.69, -z], [x, 2.69, z], 0.03);
    for (const s of [-1, 1]) big.ball(T.gold, 0.06, [s * x, 2.69, s * z]);
  }
  big.slab(T.iron, -0.64, 1.53, -0.3, 0.64, 1.66, 0.34, 'plain', 0.035);
  fine.slab(T.gold, -0.65, 1.56, -0.31, 0.65, 1.59, 0.35, 'plain', 0.012);
  big.tube(T.ink, 0.16, 0.16, 1.4, PRESS.axle, [0, 0, PI / 2]);
  // A ruby tooth over each ring marks where it is read.
  for (let n = 0; n < 4; n++) fine.turned(T.crimson, [[0, 0], [0.045, 0.07], [0.035, 0.1]], [(n - 1.5) * PRESS.gap, 1.44, 0.36], { crisp: true });
  // The page waits beneath, one end already through.
  fine.slab(T.papyrus, -0.44, 0.48, -0.1, 0.44, 0.495, 0.5, 'papyrus', 0.004);
  fine.cloth(T.papyrus, 0.88, 0.24, [0, 0.494, 0.5], undefined, { folds: 0.6, seed: 8, deep: 0.015, ragged: 0.2 });
  candle(shop, [-0.74, 0.48, 0.36], 0.05, 0.2, { store: true, seed: 37, glow: 1.2, reach: 2.6, power: 1.5 });
  candle(shop, [-0.6, 0.48, 0.4], 0.035, 0.1, { store: true, seed: 38, glow: 0.5, power: 0.4 });
  candle(shop, [0.74, 0.48, 0.36], 0.05, 0.14, { store: true, seed: 39, glow: 1.2, reach: 2.6, power: 1.5 });
  candle(shop, [0.62, 2.3, 0.06], 0.045, 0.16, { store: true, seed: 40, glow: 0.9, reach: 2, power: 0.9 });
  web(shop, 0.4, [-0.72, 2.06, 0.12], [0, 0, 0]);
}
/** One heavy ring on the x axis, ten plates round it. The red one is its first, at the reading mark when the ring stands at zero. */
function cipherRing(part) {
  part.turned(T.brass, [[0.1, -0.1], [0.375, -0.1], [0.4, -0.085], [0.4, 0.085], [0.375, 0.1], [0.1, 0.1]], [0, 0, 0], { turn: [0, 0, -PI / 2], foot: 1, crisp: true });
  for (let n = 0; n < PRESS.marks; n++) {
    const a = PRESS.facing + n * PI * 2 / PRESS.marks;
    const out = r => [Math.sin(a) * r, Math.cos(a) * r];
    part.block(n ? T.gold : T.crimson, 0.15, 0.18, 0.06, [0, ...out(0.412)], [-a, 0, 0], 'plain', 0.02);
    if (!n || part.detail > 0.5) part.tube(n ? T.ink : T.bright, 0.035, 0.05, 0.03, [0, ...out(0.44)], [PI / 2 - a, 0, 0]);
  }
}
/** What keeps the press shut until the clerks have found its keys. */
function shackles(part) {
  part.frame(...PRESS.at);
  for (const s of [-1, 1]) {
    chain(part, T.iron, [s * 0.86, 1.8, 0.2], [s * -0.86, 0.56, 0.52], 0.085, 0.04);
    part.ring(T.iron, 0.09, 0.028, [s * 0.86, 1.82, 0.16], [0, 0.4, 0]);
  }
  part.nest([0, 1.08, 0.6], [-0.12, 0, 0], 1, () => {
    part.limb(T.silver, [[-0.13, 0.12, 0], [-0.13, 0.28, 0], [0, 0.4, 0], [0.13, 0.28, 0], [0.13, 0.12, 0]], () => 0.036, { rings: 18 });
    part.block(T.iron, 0.44, 0.42, 0.14, [0, -0.04, 0], undefined, 'bronze', 0.05);
    part.block(T.gold, 0.32, 0.3, 0.03, [0, -0.04, 0.075], undefined, 'plain', 0.03);
    part.ball(T.ink, 0.05, [0, 0, 0.088], [1, 1, 0.3]);
    part.block(T.ink, 0.045, 0.14, 0.02, [0, -0.08, 0.088]);
    for (const x of [-0.17, 0.17]) for (const y of [-0.2, 0.12]) part.ball(T.brass, 0.026, [x, y, 0.07]);
  });
}

const COUCH = new THREE.Vector3(22.3, STUDY_HEIGHT, -5);
/** Herod's couch, seen only by those who creep into the study. Its mattress is left bare, because he brings himself. */
function couch(shop) {
  const { big: part } = shop;
  part.frame(...COUCH);
  const bed = 0.75;
  for (const x of [-1.12, 1.12]) for (const z of [-0.62, 0.64]) {
    part.limb(T.gold, [[x, 0.42, z], [x * 1.04, 0.3, z + 0.05], [x * 0.98, 0.16, z - 0.02], [x, 0.06, z + 0.03]], t => 0.115 - Math.sin(t * PI) * 0.045, { rings: 14 });
    for (const toe of [-0.055, 0, 0.055]) part.ball(T.brass, 0.05, [x + toe, 0.045, z + 0.09], [0.8, 0.9, 1.5]);
  }
  part.slab(T.walnutDark, -1.28, 0.34, -0.78, 1.28, 0.54, 0.76, 'wood', 0.045);
  part.slab(T.gold, -1.29, 0.48, -0.79, 1.29, 0.515, 0.775, 'plain', 0.012);
  part.slab('#4f0f1a', -1.16, 0.52, -0.62, 1.16, bed, 0.74, 'weave', 0.09);
  part.cloth('#6e1420', 2.2, 0.36, [0, 0.56, 0.76], undefined, { folds: 9, seed: 12, ragged: 0.45, deep: 0.025 });
  part.cloth(T.gold, 2.21, 0.045, [0, 0.565, 0.775], undefined, { folds: 9, seed: 12, ragged: 0, deep: 0.006 });
  // Its near end is carved with ribs and a guarding lion.
  for (let n = 0; n < 7; n++) part.tube(T.cedar, 0.03, 0.03, 0.2, [1.28, 0.65, -0.6 + n * 0.19], undefined, 'wood');
    for (const x of [-0.75, 0, 0.75]) boss(part, [x, 0.42, 0.76], [PI / 2, 0, 0], 0.07);
  // Both ends roll outwards. The one beneath his head is low, so his crown lies over it.
  for (const [s, high] of [[-1, 0.98], [1, 0.76]]) {
    part.slab(T.walnutDark, s > 0 ? 1.16 : -1.28, 0.5, -0.76, s > 0 ? 1.28 : -1.16, high, 0.72, 'wood', 0.04);
    part.tube(T.walnutDark, 0.11, 0.11, 1.48, [s * 1.25, high, -0.02], [PI / 2, 0, 0], 'wood');
    for (const [r, z] of [[0.115, 0.73], [0.07, 0.745]]) part.ring(T.gold, r, 0.018, [s * 1.25, high, z]);
    part.ball(T.bright, 0.04, [s * 1.25, high, 0.74]);
  }
  // The back rises like a tomb front, and his eagle spreads its wings over the sleeper.
  const edge = [[-1.2, 0.5], [1.2, 0.5], [1.2, 1.35], ...round(20, 1.0, 0.2, PI - 0.4).map(([x, y]) => [x * 1.05, 1.2 + y * 0.72]), [-1.2, 1.35]];
  part.add(new THREE.ExtrudeGeometry(outline(edge), { depth: 0.09, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 6 }), T.walnutDark, [0, 0, -0.76], undefined, 'wood');
  part.limb(T.gold, round(16, 1.0, 0.2, PI - 0.4).map(([x, y]) => [x * 1.05, 1.21 + y * 0.72, -0.62]), () => 0.03, { rings: 40 });
  eagle(part, T.bronze, [0, 1.42, -0.52], [0.1, 0, 0], 0.8);
  for (const s of [-1, 1]) {
    part.turned(T.bronze, [[0.08, 0], [0.1, 0.06], [0.05, 0.14], [0.055, 0.7], [0.1, 0.78], [0.11, 0.84], [0, 0.82]], [s * 1.2, 0.9, -0.68]);
    part.cloth('#3f0d18', 0.42, 1.12, [s * 1.0, 1.72, -0.56], undefined, { folds: 2.5, seed: 14 + s, ragged: 0.2, deep: 0.03 });
    part.ball(T.gold, 0.055, [s * 1.0, 1.73, -0.56]);
    candle(shop, [s * 1.2, 1.72, -0.68], 0.05, s > 0 ? 0.16 : 0.24, { study: true, seed: 44 + s, glow: 1.3, reach: 3.2, power: 1 });
  }
}

/** The scales: Herod's eagle watches everything weighed. Nine gold bags in two rows, and the taxes underneath. */
function scales(shop) {
  const { big, fine } = shop;
  shop.frame(5, 0, 10.5);
  for (const x of [-0.86, 0.86]) for (const z of [-0.36, 0.36]) {
    big.turned(T.walnut, [[0.08, 0], [0.11, 0.06], [0.06, 0.13], [0.11, 0.3], [0.11, 0.4], [0.06, 0.55], [0.1, 0.62]], [x, 0, z], { band: 'wood' });
    fine.ring(T.gold, 0.11, 0.018, [x, 0.35, z], [PI / 2, 0, 0]);
  }
  big.slab(T.walnut, -0.92, 0.1, -0.42, 0.92, 0.15, 0.42);
  big.slab(T.walnut, -0.97, 0.6, -0.47, 0.97, 0.7, 0.47, 'wood', 0.035);
  big.slab(T.cedar, -1, 0.7, -0.5, 1, 0.79, 0.5, 'wood', 0.035);
  fine.slab(T.crimson, -0.86, 0.785, -0.5, 0.86, 0.803, 0.505, 'weave', 0.01);
  fine.cloth(T.crimson, 1.72, 0.38, [0, 0.8, 0.505], undefined, { folds: 7, seed: 5, ragged: 0.35 });
  fine.cloth(T.gold, 1.73, 0.04, [0, 0.8, 0.518], undefined, { folds: 7, seed: 5, ragged: 0, deep: 0.006 });
  big.turned(T.gold, [[0, 0], [0.27, 0], [0.27, 0.05], [0.19, 0.08], [0.16, 0.13], [0.06, 0.22], [0.05, 0.38], [0.09, 0.44], [0.055, 0.5], [0.05, 1.0], [0.09, 1.1], [0.06, 1.16], [0, 1.18]], [0, 0.8, -0.16]);
  // The eagle of the treasury perches on the beam and watches the bags.
  eagle(big, T.gold, [0, 2.26, -0.16], [0, PI / 4, 0], 0.62);
  // Nine bags: five before, four behind.
  const ties = [T.crimson, T.navy, T.bone];
  for (let n = 0; n < 9; n++) {
    const row = n < 5 ? 0 : 1;
    const [x, z] = [row ? (n - 6.5) * 0.37 : (n - 2) * 0.37, row ? 0.13 : 0.35];
    big.add(slump(big, sized([[0, 0], [0.75, 0], [1, 0.35], [0.92, 0.85], [0.5, 1.25], [0.28, 1.36], [0.28, 1.42], [0.6, 1.72], [0, 1.6]], 0.145), n * 3, 0.045), '#f0a01e', [x, 0.8, z], [0, n, 0], 'plain');
    fine.turned(ties[n % 3], sized([[0.3, 1.3], [0.42, 1.39], [0.3, 1.48]], 0.145), [x, 0.8, z]);
    fine.turned(T.bright, [[0, -0.01], [0.045, -0.01], [0.05, 0], [0.045, 0.01], [0, 0.008]], [x + 0.05, 0.875, z + 0.135], { turn: [PI / 2 - 0.2, 0, -0.2] });
  }
  chest(shop, [-0.35, 0.15, 0.08], 0.8, 0.26, 0.5, true);
  sack(big, T.linen, 0.2, [0.42, 0.15, 0.05], { flat: 0.9, tie: T.crimson });
  candle(shop, [-0.88, 0.79, -0.36], 0.05, 0.26, { store: true, station: 0, seed: 41, glow: 1.1, reach: 2.2, power: 1.1 });
  candle(shop, [0.9, 0.79, -0.3], 0.05, 0.18, { store: true, station: 0, seed: 42, glow: 1.1, reach: 2.2, power: 1.1 });
}

/** Legs, wood, stools and a clerk's habits, desk by desk. */
const CLERKS = [
  { wood: T.walnut, legs: 'turned', stool: 'round', habit: 'tidy' },
  { wood: T.cedar, legs: 'cross', stool: 'cushion', habit: 'messy' },
  { wood: T.walnutDark, legs: 'panel', stool: 'cross', habit: 'seals' },
  { wood: T.olive, legs: 'turned', stool: 'cushion', habit: 'supper' },
  { wood: T.olive, legs: 'panel', stool: 'round', habit: 'counting' },
  { wood: T.walnut, legs: 'cross', stool: 'cross', habit: 'maps' },
  { wood: T.cedar, legs: 'turned', stool: 'round', habit: 'doves' },
  { wood: T.walnut, legs: 'panel', stool: 'cushion', habit: 'messy' },
];

/** A sheet that was not good enough. */
const crumple = seed => sculpt(new THREE.IcosahedronGeometry(0.06, 3), p => p.multiplyScalar(0.8 + Math.sin(p.x * 70 + seed) * 0.13 + Math.sin(p.y * 90 + p.z * 60) * 0.13));

function desk(shop, { x, z }, index) {
  const { big, fine } = shop;
  const { wood, legs, stool, habit } = CLERKS[index];
  const roll = dice(90 + index);
  const store = z > 8;
  shop.frame(x, heightAt(x, z), z);
  big.slab(wood, -0.95, 0.67, -0.4, 0.95, 0.75, 0.3, 'wood', 0.03);
  big.slab(T.walnutDark, -0.86, 0.56, -0.33, 0.86, 0.67, 0.23);
  fine.slab(T.brass, -0.955, 0.695, -0.405, 0.955, 0.712, 0.305, 'plain', 0.004);
  for (const s of [-1, 1]) {
    if (legs === 'turned') for (const d of [-0.3, 0.2]) big.turned(wood, [[0.05, 0], [0.07, 0.04], [0.04, 0.1], [0.075, 0.26], [0.045, 0.42], [0.07, 0.5], [0.06, 0.57]], [s * 0.82, 0, d], { band: 'wood' });
    if (legs === 'cross') {
      for (const lean of [-0.62, 0.62]) big.block(wood, 0.075, 0.74, 0.07, [s * 0.78, 0.29, -0.05], [lean, 0, 0]);
      fine.tube(T.brass, 0.05, 0.05, 0.11, [s * 0.78, 0.29, -0.05], [0, 0, PI / 2]);
    }
    if (legs === 'panel') {
      big.slab(wood, s * 0.8 - 0.05, 0.05, -0.3, s * 0.8 + 0.05, 0.57, 0.2);
      big.slab(T.walnutDark, s * 0.8 - 0.07, 0, -0.36, s * 0.8 + 0.07, 0.07, 0.26);
      if (s > 0) fine.block(T.brass, 0.02, 0.17, 0.17, [0.855, 0.31, -0.05], [PI / 4, 0, 0], 'plain', 0.01);
    }
  }
  if (legs !== 'panel') big.tube(wood, 0.028, 0.028, 1.6, [0, 0.29, -0.05], [0, 0, PI / 2], 'wood');
  // Stools, exactly where the rules sit the clerks down.
  for (let side = 0; side < DESK_SEATS; side++) {
    const seat = deskSeat({ x, z }, side);
    const [sx, sz] = [seat.x - x, seat.z - z];
    const angle = roll(0, 1.5);
    if (stool === 'cross') {
      for (const d of [-0.13, 0.13]) for (const lean of [-0.85, 0.85]) big.block(wood, 0.045, 0.4, 0.045, [sx, 0.145, sz + d], [0, 0, lean]);
      big.block(T.crimson, 0.4, 0.045, 0.36, [sx, 0.297, sz], undefined, 'weave');
      continue;
    }
    for (let n = 0; n < 3; n++) {
      const a = angle + n * PI * 2 / 3;
      big.rod(wood, [sx + Math.cos(a) * 0.2, 0, sz + Math.sin(a) * 0.2], [sx + Math.cos(a) * 0.12, 0.25, sz + Math.sin(a) * 0.12], 0.034);
    }
    if (stool === 'round') big.turned(wood, [[0, 0.22], [0.2, 0.22], [0.235, 0.25], [0.235, 0.295], [0.21, 0.32], [0, 0.32]], [sx, 0, sz], { band: 'wood' });
    else {
      big.tube(wood, 0.21, 0.19, 0.05, [sx, 0.225, sz], undefined, 'wood');
      big.turned([T.blue, T.crimson][index % 2], [[0, 0.24], [0.19, 0.24], [0.225, 0.28], [0.19, 0.315], [0, 0.32]], [sx, 0, sz], { band: 'weave' });
    }
  }
  const sheet = (sx, sz, turn, { w = 0.34, d = 0.38, lines = 5, tint = T.papyrus, lift = 0 } = {}) => {
    const y = 0.756 + lift;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    fine.block(tint, w, 0.012, d, [sx, y, sz], [0, turn, 0], 'papyrus', 0.003);
    // Rows of ink dashes suggest a hand without spelling anything.
    for (let n = 0; n < lines; n++) {
      const [length, back] = [w * roll(0.45, 0.78), d * (0.33 - n * 0.15)];
      const shift = (w * 0.78 - length) / 2;
      fine.add(new THREE.PlaneGeometry(length, 0.018), n || lines < 4 ? '#6b5140' : T.crimson, [sx - shift * c - back * s, y + 0.009, sz + shift * s - back * c], [-PI / 2, 0, turn]);
    }
  };
  const ink = (sx, sz, tint = T.ink) => {
    fine.turned(tint === T.ink ? T.clayDark : tint, [[0, 0], [0.055, 0], [0.065, 0.04], [0.04, 0.085], [0.05, 0.1], [0.03, 0.1]], [sx, 0.75, sz]);
    fine.tube(T.ink, 0.034, 0.034, 0.006, [sx, 0.848, sz]);
    fine.rod(T.rope, [sx, 0.8, sz], [sx + 0.09, 1.04, sz - 0.06], 0.011);
    fine.rod(T.crimson, [sx + 0.07, 0.99, sz - 0.047], [sx + 0.09, 1.04, sz - 0.06], 0.014);
  };
  const light = (sx, sz, tint = T.brass) => {
    fine.turned(tint, [[0, 0], [0.06, 0], [0.05, 0.03], [0.1, 0.07], [0.105, 0.1], [0.06, 0.13], [0, 0.125]], [sx, 0.75, sz]);
    fine.rod(tint, [sx + 0.05, 0.835, sz + 0.03], [sx + 0.13, 0.86, sz + 0.07], 0.03);
    fine.ring(tint, 0.045, 0.013, [sx - 0.12, 0.86, sz - 0.03], [0, 0.4, 0], PI * 2);
    shop.flame(sx + 0.14, 0.87, sz + 0.075, 0.085, { store, glow: 0.95 });
  };
  const roll_ = (sx, sz, turn, options) => { const r = options?.r ?? 0.05; scroll(fine, [sx, 0.75 + r, sz], [0, turn, PI / 2], { r, length: 0.36, ...options }); };
  if (habit === 'tidy') {
    for (const s of [-0.45, 0.45]) sheet(s, 0.06, 0);
    ink(-0.08, -0.12);
    ink(0.08, -0.12, T.crimson);
    light(0.75, -0.2);
    for (let n = 0; n < 3; n++) roll_(-0.45, -0.21 - n * 0.075, 0, { r: 0.04, ribbon: T.blue, length: 0.4 });
    basket(big, T.rope, 0.17, 0.32, [0, 0, -0.08]);
    for (let n = 0; n < 4; n++) scroll(fine, [Math.cos(n * 1.6) * 0.07, 0.34, -0.08 + Math.sin(n * 1.6) * 0.07], [0.1, 0, 0.1 - n * 0.07], { r: 0.04, length: 0.35 });
  }
  if (habit === 'messy') {
    for (const [sx, sz, turn] of [[-0.5, 0.05, 0.3], [-0.32, -0.08, -0.35], [0.4, 0.06, -0.2], [0.55, -0.1, 0.5], [0.05, 0.02, 0.9]]) sheet(sx, sz, turn, { lift: roll(0, 0.02), tint: roll() < 0.4 ? T.papyrusOld : T.papyrus });
    // An ink pot has gone over, and nobody has owned up.
    fine.turned(T.clayDark, [[0, 0], [0.055, 0], [0.065, 0.04], [0.04, 0.085], [0.05, 0.1]], [0.12, 0.81, -0.22], { turn: [0, 0.4, -PI / 2] });
    fine.tube(T.ink, 0.1, 0.1, 0.004, [0.27, 0.785, -0.2]);
    fine.tube(T.ink, 0.045, 0.045, 0.004, [0.38, 0.785, -0.13]);
    for (const [sx, sz] of [[-0.12, -0.28], [0.75, 0.15], [-0.8, 0.18]]) fine.add(crumple(sx), T.papyrus, [sx, 0.8, sz], [sx, sz, 1], 'papyrus');
    roll_(-0.7, -0.26, 0.4, { ribbon: T.crimson });
    light(0.76, -0.22, T.clay);
    ink(-0.05, -0.14);
  }
  if (habit === 'seals') {
    for (let pile = 0; pile < 3; pile++) for (let n = 0; n < 4 - pile; n++) {
      fine.block(n % 2 ? T.papyrusOld : T.papyrus, 0.27, 0.034, 0.19, [-0.68 + pile * 0.33, 0.768 + n * 0.036, -0.2], [0, roll(-0.12, 0.12), 0], 'papyrus', 0.008);
      if (n === 3 - pile) fine.tube(T.crimson, 0.045, 0.05, 0.02, [-0.68 + pile * 0.33, 0.797 + n * 0.036, -0.2]);
    }
    sheet(-0.45, 0.1, 0, { d: 0.28, lines: 3 });
    sheet(0.4, 0.06, 0.06);
    fine.turned(T.gold, [[0.05, 0], [0.05, 0.03], [0.02, 0.05], [0.035, 0.12], [0, 0.16]], [0.12, 0.75, 0.08]);
    fine.rod(T.crimson, [0.05, 0.765, -0.03], [0.22, 0.765, -0.09], 0.018);
    light(0.74, -0.2);
    ink(0.42, -0.24);
  }
  if (habit === 'supper') {
    sheet(-0.5, 0.06, 0.08);
    fine.turned(T.silver, [[0, 0], [0.1, 0], [0.19, 0.035], [0.18, 0.04], [0, 0.02]], [0.42, 0.75, 0.02]);
    fine.ball('#c98a45', 0.12, [0.38, 0.8, 0], [1, 0.5, 0.85]);
    for (const [sx, sz] of [[0.52, 0.04], [0.49, 0.1], [0.55, -0.02]]) fine.ball('#5b2f4a', 0.034, [sx, 0.81, sz]);
    fine.turned(T.clay, sized(JAR, 0.09), [0.08, 0.75, -0.2]);
    fine.turned(T.clayPale, [[0, 0], [0.04, 0], [0.06, 0.1], [0.05, 0.1], [0.04, 0.03]], [0.18, 0.75, 0.12]);
    roll_(-0.5, -0.24, 0.05, { ribbon: T.crimson, rod: T.silver });
    light(0.74, -0.24, T.clay);
    ink(-0.2, -0.16);
  }
  if (habit === 'counting') {
    // A counting board with pebbles in grooves, and towers of coins.
    fine.slab(T.cedarLight, -0.68, 0.75, -0.16, -0.22, 0.785, 0.2);
    for (let n = 0; n < 5; n++) {
      const sx = -0.61 + n * 0.08;
      fine.slab(T.walnutDark, sx - 0.015, 0.78, -0.12, sx + 0.015, 0.788, 0.16, 'plain', 0.002);
      for (let k = 0; k < 3; k++) fine.ball(k ? T.linen : T.crimson, 0.024, [sx, 0.795, 0.13 - k * 0.055 - (n * 7 % 3) * 0.035]);
    }
    for (const [sx, sz, h] of [[0.1, -0.2, 0.2], [0.21, -0.24, 0.13], [0.2, -0.12, 0.08], [-0.02, -0.26, 0.1], [0.32, -0.19, 0.17]]) for (let n = 0; n < h / 0.022; n++) {
      fine.tube(n % 2 ? T.gold : T.bright, 0.047, 0.047, 0.02, [sx + roll(-0.006, 0.006), 0.76 + n * 0.022, sz]);
    }
    sheet(0.45, 0.07, -0.05, { lines: 6 });
    light(-0.78, -0.24);
    ink(0.72, -0.2);
    chest(shop, [0.1, 0, -0.06], 0.5, 0.24, 0.34, false);
  }
  if (habit === 'maps') {
    fine.block(T.papyrusOld, 1.1, 0.012, 0.52, [0, 0.757, 0], [0, 0.04, 0], 'papyrus', 0.003);
    // The coast, the inland sea and a road, seen from the clerk's side.
    fine.flat('#4d86ad', outline([[-0.52, -0.22], [-0.24, -0.22], [-0.3, -0.05], [-0.2, 0.08], [-0.26, 0.22], [-0.5, 0.22]]), [0, 0.7655, 0], [-PI / 2, 0, 0.04]);
    fine.flat('#4d86ad', outline(round(10, 0.055)), [0.2, 0.7655, 0.08], [-PI / 2, 0, 0], [0.8, 1.7, 1]);
    for (let n = 0; n < 6; n++) fine.add(new THREE.PlaneGeometry(0.05, 0.016), T.crimson, [-0.08 + n * 0.075, 0.766, -0.1 + Math.sin(n) * 0.04], [-PI / 2, 0, Math.cos(n) * -0.5]);
    for (const s of [-0.55, 0.55]) scroll(fine, [s, 0.79, 0], [PI / 2, 0.04, 0], { r: 0.045, length: 0.54, tint: T.papyrusOld, rod: T.gold });
    fine.rod(T.brass, [0.3, 0.77, 0.02], [0.35, 1, -0.05], 0.012);
    fine.rod(T.brass, [0.42, 0.77, -0.08], [0.35, 1, -0.05], 0.012);
    fine.ball(T.gold, 0.025, [0.35, 1.01, -0.05]);
    light(-0.76, -0.2);
    ink(0.78, -0.14, T.blue);
    basket(big, T.rope, 0.16, 0.3, [0.25, 0, -0.06]);
    for (let n = 0; n < 3; n++) scroll(fine, [0.25 + n * 0.07 - 0.07, 0.36, -0.06], [0, 0, 0.2 - n * 0.2], { r: 0.045, length: 0.42, ribbon: [T.crimson, null, T.blue][n] });
  }
  if (habit === 'doves') {
    // Messages leave this desk by air.
    const bird = (sx, y, sz, turn) => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      fine.ball('#f4f0ea', 0.075, [sx, y + 0.09, sz], [1.35, 0.9, 0.85]);
      fine.ball('#f4f0ea', 0.045, [sx + c * 0.09, y + 0.165, sz - s * 0.09]);
      fine.add(new THREE.ConeGeometry(0.014, 0.05, 5), T.gold, [sx + c * 0.145, y + 0.16, sz - s * 0.145], [0, turn, -PI / 2]);
      fine.block('#cfd3dc', 0.16, 0.018, 0.07, [sx - c * 0.12, y + 0.1, sz + s * 0.12], [0, turn, -0.25], 'plain', 0.006);
    };
    fine.slab(T.rope, 0.22, 0.75, -0.34, 0.6, 0.78, -0.02, 'weave');
    for (let n = 0; n < 12; n++) fine.rod(T.iron, [0.41 + Math.cos(n * PI / 6) * 0.16, 0.77, -0.18 + Math.sin(n * PI / 6) * 0.14], [0.41 + Math.cos(n * PI / 6) * 0.07, 1.1, -0.18 + Math.sin(n * PI / 6) * 0.06], 0.009);
    fine.ring(T.rope, 0.16, 0.012, [0.41, 0.9, -0.18], [PI / 2, 0, 0]);
    fine.ring(T.gold, 0.035, 0.01, [0.41, 1.13, -0.18]);
    bird(0.41, 0.77, -0.18, 2.6);
    bird(-0.08, 0.75, -0.16, -0.7);
    sheet(-0.45, 0.06, 0.05);
    sheet(0.42, 0.14, 0, { w: 0.3, d: 0.2, lines: 2 });
    for (let n = 0; n < 4; n++) roll_(-0.42 + n * 0.03, -0.2 - (n % 3) * 0.055, 0.1, { r: 0.025, length: 0.16, ribbon: T.crimson });
    ink(0.12, 0.08);
    light(-0.76, -0.2);
    sack(big, T.linen, 0.17, [-0.25, 0, -0.06], { open: T.grain, flat: 1 });
  }
}

/** Stores against the wall between the floors, no deeper than a clerk can come near it. */
function stores(shop) {
  const { big, fine } = shop;
  const roll = dice(33);
  shop.frame(0, 0, 8.18);
  const shelf = (x0, x1, heights) => {
    for (const x of [x0, x1]) big.slab(T.walnut, x - 0.04, 0, -0.14, x + 0.04, heights.at(-1) + 0.12, 0.14);
    for (const y of heights) big.slab(T.olive, x0, y - 0.05, -0.14, x1, y, 0.14);
  };
  // Wine and oil: two rows of amphorae held by rails.
  for (const y of [0.04, 0.86]) {
    for (let n = 0; n < 6; n++) amphora(big, [T.clay, T.clayPale, T.clay, T.clayDark, T.clayPale, T.clay][(n + (y > 0.5) * 2) % 6], 0.155, [2.46 + n * 0.34, y, 0], [0.04, 0, roll(-0.04, 0.04)], n % 3 === 1 ? T.crimson : n % 3 === 2 ? T.papyrus : undefined);
    big.slab(T.olive, 2.2, y + 0.3, 0.12, 4.36, y + 0.38, 0.17);
  }
  shelf(2.24, 4.34, [0.06, 0.86]);
  // Grain, one sack open.
  sack(big, T.linen, 0.27, [4.86, 0, 0], { flat: 0.6 });
  sack(big, T.papyrusOld, 0.27, [5.4, 0, 0.01], { open: T.grain, flat: 0.6 });
  sack(big, T.linen, 0.26, [5.92, 0, 0], { flat: 0.6, tie: T.crimson });
  sack(big, T.papyrusOld, 0.23, [5.12, 0.47, -0.02], { flat: 0.6, tie: T.blue });
  // Folded cloth, baskets and oil jars on open shelves, beyond the press.
  const jars = 10.05;
  shelf(jars + 6.45, jars + 8.45, [0.08, 0.68, 1.24]);
  [T.crimson, T.blue, T.grain, T.linen, T.teal, T.crimson].forEach((tint, n) => big.block(tint, 0.44, 0.075, 0.25, [jars + 6.8 + Math.floor(n / 3) * 0.5, 0.72 + (n % 3) * 0.078, 0], undefined, 'weave', 0.03));
  jar(big, T.teal, 0.12, [jars + 7.75, 0.68, 0], { lid: T.clay });
  jar(big, T.clay, 0.13, [jars + 8.1, 0.68, 0], { band: T.papyrus });
  basket(big, T.rope, 0.24, 0.32, [jars + 6.85, 0.08, 0], [1, 1, 0.55]);
  basket(big, T.grain, 0.24, 0.34, [jars + 7.45, 0.08, 0], [1, 1, 0.55]);
  for (let n = 0; n < 5; n++) fine.ball(['#a33a2a', '#7d8f3a'][n % 2], 0.06, [jars + 7.31 + n * 0.07, 0.42, 0.02 + (n % 2) * 0.03]);
  sack(big, T.linen, 0.19, [jars + 8.05, 0.08, 0], { flat: 0.7 });
  for (let n = 0; n < 3; n++) jar(big, [T.clay, T.clayPale, T.clayDark][n], 0.125, [jars + 6.75 + n * 0.32, 1.24, 0], { lid: n % 2 ? T.clayDark : undefined, band: n ? undefined : T.crimson });
  scroll(fine, [jars + 8.0, 1.31, 0], [0, 0, PI / 2], { r: 0.07, length: 0.6, ribbon: T.crimson });
  // Something the height of a man stands under a sheet. Nobody has asked.
  const sheet = lathe([[0.3, 0], [0.27, 0.35], [0.24, 0.8], [0.25, 1.08], [0.2, 1.24], [0.1, 1.33], [0.115, 1.45], [0.1, 1.58], [0, 1.64]], 48);
  big.add(wrapped(sculpt(sheet, p => {
    const a = Math.atan2(p.z, p.x);
    const fold = 1 + (Math.sin(a * 9 + p.y * 1.5) * 0.09 + Math.sin(a * 4 + 1) * 0.06) * (1 - step(0.2, 1.4, p.y));
    p.x *= fold;
    p.z *= fold * 0.6;
  }), 1.8, 1.6), T.shroud, [9.2, 0, 0.02], [0.03, 0, 0.03], 'weave');
  chain(fine, T.iron, [9.0, 1.05, 0.17], [9.42, 0.98, 0.17], 0.045, 0.1);
  for (const [x, y, s] of [[2.2, 1.7, 0.6], [16.5, 1.75, 0.5]]) web(shop, s, [x, y, 0.16], [0, 0, 0]);
  // Crates, a coil of rope on its peg and a coffer. The wall between here and the shrouded figure is kept clear for the gate.
  const crate = (x, y, w, h, tint) => {
    big.slab(tint, x - w / 2 + 0.02, y, -0.14, x + w / 2 - 0.02, y + h, 0.13);
    for (const h_ of [0.04, h - 0.1]) fine.slab(T.cedarLight, x - w / 2, y + h_, -0.15, x + w / 2, y + h_ + 0.07, 0.155, 'wood', 0.01);
    fine.block(T.cedarLight, Math.hypot(w, h) * 0.8, 0.055, 0.03, [x, y + h / 2, 0.135], [0, 0, Math.atan2(h, w) * 0.8]);
  };
  crate(6.6, 0, 0.7, 0.5, T.walnut);
  crate(6.52, 0.5, 0.52, 0.4, T.olive);
  for (let n = 0; n < 4; n++) fine.ring(n % 2 ? T.rope : T.olive, 0.21 - n * 0.012, 0.03, [6.5, 1.35 - n * 0.012, -0.08 + n * 0.045], undefined, PI * 2);
  fine.rod(T.brass, [6.5, 1.54, -0.18], [6.5, 1.57, 0.12], 0.025);
  amphora(big, T.clayPale, 0.15, [13.42, 0.02, 0], [0, 0, 0.07], T.crimson);
  amphora(big, T.clay, 0.15, [16.18, 0.02, 0], [0, 0, 0.05]);
  sack(big, T.linen, 0.2, [18.86, 0, 0], { flat: 0.6 });
  basket(big, T.rope, 0.23, 0.42, [19.45, 0, 0], [1, 1, 0.6]);
  for (let n = 0; n < 3; n++) fine.ring(T.rope, 0.14, 0.03, [19.45, 0.43 + n * 0.03, 0], [PI / 2, 0, 0], PI * 2);
}

/** Where the well's rope hangs from, for the palace's moving parts. */
const WELL = { at: [11.4, 0, 15], rx: 0.74, rz: 0.54, axle: 1.32 };
/**
 * A well: two courses of field stones round a dark shaft, and a timber frame over it. `bucket` hangs one there for good.
 * The palace leaves it out, because its own rope moves.
 */
function wellHead(part, { x, z, rx, rz, bucket = false }) {
  const roll = dice(Math.round(x * 31 + z * 7));
  const count = Math.round((rx + rz) * 11);
  const around = (n, out = 0) => { const a = n / count * PI * 2; return [x + Math.cos(a) * (rx + out), z + Math.sin(a) * (rz + out), Math.atan2(-Math.sin(a) * (rx + out), Math.cos(a) * (rz + out))]; };
  const wide = PI * (rx + rz) / count;
  part.add(new THREE.CylinderGeometry(1, 1, 0.64, 26, 3, true).scale(-1, 1, 1), '#5a6780', [x, 0.32, z], undefined, 'stone', [rx - 0.06, 1, rz - 0.06], 0.02);
  part.add(new THREE.CircleGeometry(1, 24), '#030507', [x, 0.03, z], [-PI / 2, 0, 0], 'plain', [rx, rz, 1], 1);
  for (let row = 0; row < 3; row++) for (let n = 0; n < count; n++) {
    const [px, pz, turn] = around(n + (row % 2) / 2 + roll(-0.05, 0.05));
    const top = row === 2;
    const tint = ['#8e97ac', '#7b849b', '#a2aabd', '#868d9f'][Math.floor(roll(0, 4))];
    part.block(tint, top ? 0.25 : 0.2, top ? 0.1 : 0.27, wide * roll(0.9, 0.98), [px, top ? 0.59 : 0.135 + row * 0.27, pz], [roll(-0.03, 0.03), turn, 0], 'stone', 0.035);
  }
  for (const s of [-1, 1]) {
    part.slab(T.walnut, x + s * (rx + 0.03) - 0.05, 0, z - 0.06, x + s * (rx + 0.03) + 0.05, WELL.axle + 0.16, z + 0.06);
    part.rod(T.walnutDark, [x + s * (rx + 0.03), WELL.axle + 0.1, z], [x + s * (rx - 0.2), WELL.axle + 0.3, z], 0.03);
    part.ball(T.iron, 0.045, [x + s * (rx + 0.03), WELL.axle, z + 0.065], [1, 1, 0.4]);
  }
  part.slab(T.walnut, x - rx - 0.16, WELL.axle + 0.16, z - 0.07, x + rx + 0.16, WELL.axle + 0.25, z + 0.07);
  if (!bucket) return;
  part.tube(T.cedar, 0.07, 0.07, rx * 2, [x, WELL.axle, z], [0, 0, PI / 2], 'wood');
  for (let n = 0; n < 5; n++) part.ring(T.rope, 0.078, 0.017, [x - 0.07 + n * 0.034, WELL.axle, z], [0, PI / 2, 0]);
  part.rod(T.rope, [x + 0.02, WELL.axle, z + 0.07], [x + 0.02, 0.98, z + 0.07], 0.014);
  part.turned(T.cedar, [[0, 0.68], [0.11, 0.68], [0.14, 0.9], [0.12, 0.9], [0.1, 0.72]], [x + 0.02, 0, z + 0.07], { band: 'wood', crisp: true });
  for (const y of [0.73, 0.86]) part.ring(T.iron, 0.118 + (y - 0.73) * 0.13, 0.009, [x + 0.02, y, z + 0.07], [PI / 2, 0, 0]);
  part.ring(T.iron, 0.12, 0.01, [x + 0.02, 0.89, z + 0.07], undefined, PI);
}
/** A crank and its half of the axle, turning about x. The other half is this one turned round. */
function crank(part) {
  part.tube(T.cedar, 0.075, 0.075, WELL.rx, [WELL.rx / 2, 0, 0], [0, 0, PI / 2], 'wood');
  for (let n = 0; n < 6; n++) part.ring(T.rope, 0.086, 0.018, [0.02 + n * 0.036, 0, 0], [0, PI / 2, 0]);
  part.tube(T.iron, 0.03, 0.03, 0.2, [WELL.rx + 0.1, 0, 0], [0, 0, PI / 2]);
  part.slab(T.iron, WELL.rx + 0.15, -0.035, -0.035, WELL.rx + 0.2, 0.32, 0.035, 'plain', 0.012);
  part.tube(T.cedarLight, 0.034, 0.034, 0.24, [WELL.rx + 0.3, 0.3, 0], [0, 0, PI / 2], 'wood');
  part.ball(T.brass, 0.045, [WELL.rx + 0.17, 0, 0]);
}
/** An iron hook with three claws, and enough rope above it to hide its knot. */
function grapple(part) {
  part.ring(T.iron, 0.045, 0.013, [0, -0.03, 0]);
  part.ball(T.iron, 0.05, [0, -0.1, 0], [1, 1.3, 1]);
  for (let n = 0; n < 3; n++) {
    const [c, s] = [Math.cos(n * 2.1 + 0.5), Math.sin(n * 2.1 + 0.5)];
    part.limb('#a9b2c4', [[0, -0.12, 0], [c * 0.04, -0.25, s * 0.04], [c * 0.13, -0.31, s * 0.13], [c * 0.2, -0.22, s * 0.2]], t => 0.024 * (1 - t * 0.75), { rings: 9 });
  }
}

/** The kiln: a clay beehive on a brick hearth, its fire mouth towards the viewer and a tray of shards on the side where a clerk stands. */
const KILN = [19.35, 0, 10.7];
function kiln(shop) {
  const { big, fine } = shop;
  const roll = dice(23);
  shop.frame(...KILN);
  for (let n = 0; n < 5; n++) for (const [side, long, at] of [[0, 1.3, 0.68], [1, 1.36, 0.63]]) {
    const wide = long / 5;
    const middle = -long / 2 + wide * (n + 0.5);
    const tint = ['#7d4630', '#93543a', '#6d3d2b'][Math.floor(roll(0, 3))];
    big.block(tint, side ? 0.12 : wide - 0.015, 0.26, side ? wide - 0.015 : 0.12, side ? [at - 0.04, 0.13, middle] : [middle, 0.13, at - 0.04], undefined, 'clay', 0.025);
  }
  big.slab('#5d3a2c', -0.64, 0, -0.68, 0.58, 0.25, 0.6, 'clay', 0.02);
  big.slab('#8a5a42', -0.66, 0.25, -0.69, 0.66, 0.32, 0.69, 'clay', 0.025);
  // The dome, patted smooth by hand, and rings of brick showing where the clay has fallen.
  const dome = lathe([[0.6, 0.32], [0.62, 0.45], [0.61, 0.66], [0.54, 0.9], [0.4, 1.1], [0.24, 1.22], [0.17, 1.27], [0.16, 1.42], [0.2, 1.47], [0.13, 1.47], [0.11, 1.3]], big.detail < 0.5 ? 18 : 34);
  const { around, tall } = dome.userData;
  big.add(wrapped(sculpt(dome, p => { const a = Math.atan2(p.z, p.x); const lump = 1 + 0.025 * Math.sin(a * 4 + p.y * 7) + 0.015 * Math.sin(a * 9 - p.y * 13); p.x *= lump; p.z *= lump * 1.02; }), around, tall), '#a5694b', [0, 0, 0], undefined, 'clay');
  for (const [y, r, n0, n1] of [[0.52, 0.625, 1, 4], [0.66, 0.612, 2, 6], [0.8, 0.575, 0, 3], [0.95, 0.505, 4, 6]]) for (let n = n0; n < n1; n++) {
    const a = -0.35 + n * 0.29;
    if (Math.abs(a - PI / 2) < 0.62 && y < 0.95) continue;
    big.block('#8c4c34', 0.06, 0.11, 0.15, [Math.cos(a) * r, y, Math.sin(a) * r], [0, -a, 0.25 * (y - 0.4)], 'clay', 0.02);
  }
  // The fire mouth: an arch of bricks, a black throat and an iron grate.
  for (let n = 0; n < 9; n++) {
    const a = PI * n / 8;
    big.block(n === 4 ? '#b0704c' : '#7d4630', 0.11, 0.1, 0.16, [Math.cos(a) * 0.27, 0.52 + Math.sin(a) * 0.27, 0.62], [0, 0, a], 'clay', 0.02);
  }
  for (const s of [-1, 1]) big.slab('#8c4c34', s * 0.27 - 0.055, 0.32, 0.54, s * 0.27 + 0.055, 0.52, 0.7, 'clay', 0.02);
  for (let n = 0; n < 4; n++) fine.rod(T.iron, [-0.15 + n * 0.1, 0.32, 0.66], [-0.15 + n * 0.1, 0.52 + Math.sqrt(0.05 - (n * 0.1 - 0.15) ** 2), 0.66], 0.014);
  // Split wood, tongs, and a rack of failed pots nobody has cleared away.
  for (let n = 0; n < 5; n++) fine.tube(n % 2 ? T.walnut : T.olive, 0.045, 0.05, 0.42, [0.44 + (n % 2) * 0.03, 0.38 + Math.floor(n / 2) * 0.085, 0.5 - (n % 3) * 0.09 - 0.05], [PI / 2, 0, 0.15 * n], 'wood');
  fine.rod(T.iron, [-0.5, 0.33, 0.62], [-0.36, 1.02, 0.55], 0.014);
  fine.rod(T.iron, [-0.44, 0.33, 0.66], [-0.4, 1.02, 0.56], 0.014);
  // The mould's tray, on a shelf at the working side.
  big.slab(T.walnut, -0.88, 0.62, -0.36, -0.5, 0.67, 0.36);
  for (const z of [-0.3, 0.3]) fine.rod(T.walnutDark, [-0.84, 0.62, z], [-0.58, 0.36, z], 0.022);
  for (let n = 0; n < 6; n++) fine.block(['#c98e62', '#b3623c', '#d9a77c'][n % 3], 0.13, 0.035, 0.17, [-0.77 + (n % 2) * 0.15, 0.69, -0.2 + Math.floor(n / 2) * 0.2], [0, roll(-0.12, 0.12), 0], 'clay', 0.012);
  shop.flame(-0.02, 0.36, 0.5, 0.17, { store: true, kiln: true, glow: 1.5, reach: 1.7, power: 0.5 });
  shop.flame(0.12, 0.36, 0.52, 0.1, { store: true, kiln: true, glow: 0.01, reach: 0.01, power: 0 });
}
/** Coals and the red throat behind them. Their brightness follows the fire. */
function embers(part) {
  part.add(new THREE.CircleGeometry(0.215, 18, 0, PI), '#8a1f06', [0, 0.52, 0.615]);
  part.add(new THREE.PlaneGeometry(0.43, 0.2), '#d2480f', [0, 0.42, 0.615]);
  for (let n = 0; n < 9; n++) part.ball(n % 3 ? '#ff7a1c' : '#ffc46a', 0.05, [-0.17 + (n % 5) * 0.085, 0.36 + (n % 2) * 0.03, 0.63 + (n % 3) * 0.012]);
}

/** A flame, wide end down, pale at the wick and deep orange at the tip. */
function flameGeometry(sides) {
  const geometry = lathe([[0, 0], [0.16, 0.04], [0.27, 0.16], [0.33, 0.36], [0.31, 0.6], [0.23, 0.9], [0.12, 1.2], [0.05, 1.5], [0, 1.8]], sides, true);
  const { position } = geometry.attributes;
  const [pale, deep, shade] = ['#fff3c4', '#ff7a14', '#fff'].map(tint => new THREE.Color(tint));
  const colours = [];
  for (let i = 0; i < position.count; i++) colours.push(...shade.copy(pale).lerp(deep, Math.min(1, (position.getY(i) / 1.75) ** 1.3)).toArray());
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}

function carve(close) {
  const shop = workshop(close);
  const { detail, flames, glows } = shop;
  archive(shop);
  greatLamp(shop);
  starDial(shop);
  abacus(shop);
  press(shop);
  scales(shop);
  DESKS.forEach((place, index) => desk(shop, place, index));
  stores(shop);
  shop.frame();
  wellHead(shop.big, { ...WELL, x: WELL.at[0], z: WELL.at[2] });
  kiln(shop);
  // Two pieces come and go, so they are not joined to the rest.
  const kingly = carver({ cull: close && 'moonlit', detail, room: 32768 });
  const locks = carver({ cull: 'shown', detail });
  couch({ ...shop, big: kingly, fine: kingly });
  shackles(locks);
  return { detail, flames, glows, couch: kingly.geometry(flames), locks: locks.geometry(flames), big: shop.big.geometry(flames), fine: shop.fine.geometry(flames), signs: shop.signs.geometry(), webs: shop.webs.geometry() };
}

/**
 * The one material for everything carved here. Small flames would each need a real light. Theirs is baked per vertex
 * instead, and only its strength changes: `ember` is how brightly the hall's flames burn, then the storeroom's.
 */
function wornMaterial() {
  const [map, normalMap, roughnessMap] = once('surfaces', surfaces);
  // Roughness and metalness share one picture, in different channels.
  const worn = new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap, roughnessMap, metalnessMap: roughnessMap, roughness: 1, metalness: 1, envMap: once('reflections', reflections), envMapIntensity: 1.5 });
  const ember = { value: new THREE.Vector2(1, 0) };
  worn.onBeforeCompile = shader => {
    shader.uniforms.emberStrength = ember;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ember;\nuniform vec2 emberStrength;\nvarying float vEmber;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmber = dot(ember, emberStrength);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEmber;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.56, 0.22) * vEmber;');
  };
  return { worn, ember };
}

export function createFurniture({ close = false } = {}) {
  const group = new THREE.Group();
  const shop = once(close ? 'phone' : 'tv', () => carve(close));
  const { worn, ember } = wornMaterial();
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true });
  const show = (mesh, shadow) => { mesh.castShadow = mesh.receiveShadow = shadow; group.add(mesh); return mesh; };
  show(new THREE.Mesh(shop.big, worn), true);
  show(new THREE.Mesh(shop.fine, worn), true).castShadow = false;
  show(new THREE.Mesh(shop.signs, paint), false);
  show(new THREE.Mesh(shop.webs, new THREE.MeshBasicMaterial({ map: once('cobweb', cobweb), color: '#8fa0c4', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })), false);

  // Moving parts. Each kind is one instanced mesh.
  const many = (geometry, material, count, shadow = false) => {
    const mesh = show(new THREE.InstancedMesh(geometry, material, count), shadow);
    if (close) mesh.castShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    return mesh;
  };
  const moving = { detail: shop.detail };
  const heavens = carver(moving);
  starRing(heavens);
  const ring = show(new THREE.Mesh(heavens.geometry([], 0.4), worn), !close);
  const bead = carver(moving);
  const [half, wide] = [ABACUS.tall / 2, 0.2];
  bead.add(lathe([[0.03, -half], ...round(close ? 3 : 4, half, -PI / 2, PI).map(([x, y]) => [wide - half + x, y]), [0.03, half]], close ? 14 : 22, true), '#a3202a', undefined, undefined, 'plain', undefined, 0.8);
  const beads = many(bead.geometry([], 0.16), worn, ABACUS.beads * 3, true);
  const drum = carver(moving);
  cipherRing(drum);
  const drums = many(drum.geometry([], 0.3), worn, 4, true);
  // Every other ring is darker, so four can be told apart from across the room.
  for (let n = 0; n < 4; n++) drums.setColorAt(n, new THREE.Color().setScalar(n % 2 ? 0.45 : 1));
  const locks = show(new THREE.Mesh(shop.locks, worn), !close);
  const kingly = show(new THREE.Mesh(shop.couch, worn), true);
  const beam = carver(moving);
  beam.turned(T.gold, [[0.02, -0.84], [0.045, -0.7], [0.03, -0.35], [0.065, 0], [0.03, 0.35], [0.045, 0.7], [0.02, 0.84]], [0, 0, 0], { turn: [0, 0, PI / 2] });
  for (const s of [-1, 1]) {
    beam.ring(T.bright, 0.05, 0.018, [s * 0.82, 0, 0], [0, PI / 2, 0]);
    beam.limb(T.gold, [[s * 0.8, 0, 0], [s * 0.93, 0.04, 0], [s * 0.95, 0.15, 0], [s * 0.86, 0.19, 0], [s * 0.83, 0.12, 0]], t => 0.035 * (1 - t * 0.7), { rings: 18 });
  }
  const arm = show(new THREE.Mesh(beam.geometry([], 0.25), worn), true);
  arm.position.set(5, 1.98, 10.34);
  const pan = carver(moving);
  pan.turned(T.gold, [[0, -0.66], [0.16, -0.65], [0.29, -0.6], [0.34, -0.53], [0.31, -0.53], [0.26, -0.58], [0, -0.62]], [0, 0, 0]);
  for (let n = 0; n < 3; n++) chain(pan, T.brass, [0, 0, 0], [Math.cos(n * 2.1 + 0.5) * 0.31, -0.55, Math.sin(n * 2.1 + 0.5) * 0.31], close ? 0.06 : 0.042);
  for (let n = 0; n < 7; n++) pan.tube(n % 2 ? T.bright : T.gold, 0.065, 0.065, 0.025, [Math.cos(n * 2.4) * 0.1, -0.6 + n * 0.012, Math.sin(n * 2.4) * 0.1], [0.1, 0, n % 3 * 0.1]);
  const pans = many(pan.geometry([], 0.25), worn, 2, true);
  // Three scrolls slide out of their niches in turn, as if something behind were pushing them.
  const loose = carver(moving);
  scroll(loose, [0, 0, 0], [PI / 2, 0, 0], { r: 0.11, length: 0.56, ribbon: T.crimson, rod: T.bright, seal: true });
  const SLIDING = [[4.37, TOP + 1.3, 0.42], [6.12, TOP + 0.78, 0.42], [7.42, TOP + 1.45, 0.42]];
  const sliding = many(loose.geometry(), worn, SLIDING.length);

  const flames = many(flameGeometry(close ? 7 : 12), new THREE.MeshBasicMaterial({ vertexColors: true }), shop.flames.length);
  const glows = many(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: once('halo', halo), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), shop.glows.length);

  // The well's two cranks turn with its rope, which carries a hook. In part one it has a lid on.
  const handle = carver(moving);
  crank(handle);
  const cranks = many(handle.geometry([], 0.12), worn, 2, true);
  const [wellX, , wellZ] = WELL.at;
  const cord = carver(moving);
  cord.rod(T.rope, [0, -1, 0], [0, 0, 0], 0.017);
  const rope = show(new THREE.Mesh(cord.geometry([], 0.16), worn), false);
  const claw = carver(moving);
  grapple(claw);
  const hook = show(new THREE.Mesh(claw.geometry([], 0.3), worn), false);
  const cover = carver(moving);
  for (let n = 0; n < 6; n++) cover.slab(n % 2 ? T.walnut : T.olive, -0.84 + n * 0.28, 0.64, -0.6, -0.57 + n * 0.28, 0.69, 0.6);
  for (const z of [-0.36, 0.36]) cover.slab(T.walnutDark, -0.8, 0.69, z - 0.05, 0.8, 0.73, z + 0.05);
  const lid = show(new THREE.Mesh(cover.geometry([], 0.06), worn), !close);
  lid.position.set(wellX, 0, wellZ);
  const coals = carver(moving);
  embers(coals);
  const fire = show(new THREE.Mesh(coals.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })), false);
  fire.position.set(...KILN);

  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const size = new THREE.Vector3();
  const tone = new THREE.Color();
  const lay = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => matrix.compose(spot.set(x, y, z), spin.setFromEuler(euler.set(rx, ry, rz)), size.set(sx, sy, sz));
  /** Where each instrument stands, for the parts that move on it. */
  const [dialPlace, abacusPlace, pressPlace] = [DIAL, ABACUS, PRESS].map(({ at, turn = 0 }) => new THREE.Matrix4().makeRotationY(turn).setPosition(...at));
  dialPlace.multiply(lay(...DIAL.middle, DIAL.tilt, 0, 0, 1));
  ring.matrixAutoUpdate = false;
  /** How far the scales and the archive have calmed down since their locks opened, and how lit the storeroom is. */
  const calm = [0, 0];
  let lit = 0;
  /** What is drawn now. Each value eases towards the view's. */
  let notch = 0;
  let freed = 0;
  const counted = Array.from({ length: ABACUS.beads * 3 }, () => 0);
  const dialled = [0, 0, 0, 0];
  let lowered = 0;
  let heat = 0;
  /** Go from one place on a wheel to another by the shorter way round. */
  const roll = (from, to, marks, ease) => from + (((to - from) % marks + marks * 1.5) % marks - marks / 2) * ease;
  return {
    group,
    /** Called every frame with the shared view, seconds since the last frame, the clock and reduced motion. */
    update(view, seconds, clock, still) {
      const ease = still ? 1 : smooth(3, seconds);
      for (let n = 0; n < calm.length; n++) calm[n] += (Number(Boolean(view.locks?.[n])) - calm[n]) * ease;
      lit += (Number(Boolean(view.lit)) - lit) * ease;
      const time = still ? 0 : clock;
      const waver = still ? 1 : 1 + Math.sin(clock * 9) * 0.05 + Math.sin(clock * 23) * 0.03;
      ember.value.set(waver, lit * waver);

      // The scales never quite settle until the real gold has been found.
      const tilt = Math.sin(time * 0.9) * 0.1 * (1 - calm[0]);
      arm.rotation.z = tilt;
      for (const s of [-1, 1]) {
        lay(5 + Math.cos(tilt) * 0.82 * s, 1.95 + Math.sin(tilt) * 0.82 * s, 10.34, 0, 0, Math.sin(time * 1.3 + s) * 0.05 * (1 - calm[0]), 1);
        pans.setMatrixAt(s > 0 ? 1 : 0, matrix);
      }
      pans.instanceMatrix.needsUpdate = true;

      const quick = still ? 1 : smooth(9, seconds);
      notch = roll(notch, view.dial ?? 0, DIAL.marks, quick);
      ring.matrix.copy(lay(0, 0, 0.045, 0, 0, -notch * PI * 2 / DIAL.marks, 1)).premultiply(dialPlace);
      ring.matrixWorldNeedsUpdate = true;

      // Counted beads are held up at the top of their rod, and the rest lie dull at its foot.
      for (let n = 0; n < counted.length; n++) {
        const [rod, bead_] = [Math.floor(n / ABACUS.beads), n % ABACUS.beads];
        counted[n] += (Number(bead_ < (view.rods?.[rod] ?? 0)) - counted[n]) * quick;
        const [low, high] = [ABACUS.foot + 0.02 + (ABACUS.beads - bead_ - 0.5) * ABACUS.tall, ABACUS.head - 0.02 - (bead_ + 0.5) * ABACUS.tall];
        beads.setMatrixAt(n, lay((rod - 1) * ABACUS.gap, low + (high - low) * counted[n], 0, 0, n * 2.4, 0, 1).premultiply(abacusPlace));
        beads.setColorAt(n, tone.setScalar(0.4 + counted[n] * 0.6));
      }
      beads.instanceMatrix.needsUpdate = beads.instanceColor.needsUpdate = true;

      for (let n = 0; n < 4; n++) {
        dialled[n] = roll(dialled[n], view.rings?.[n] ?? 0, PRESS.marks, quick);
        const [x, y, z] = PRESS.axle;
        drums.setMatrixAt(n, lay(x + (n - 1.5) * PRESS.gap, y, z, dialled[n] * PI * 2 / PRESS.marks, 0, 0, 1).premultiply(pressPlace));
      }
      drums.instanceMatrix.needsUpdate = true;
      // The chains slither off once the last key has turned.
      freed += (Number(Boolean(view.press)) - freed) * ease;
      locks.position.y = -freed * 1.5;
      locks.visible = freed < 0.95;
      kingly.visible = Boolean(view.study);

      SLIDING.forEach(([x, y, z], n) => {
        const out = Math.max(0, Math.sin(time * 0.7 - n * 2.1)) ** 2 * (1 - calm[1]);
        sliding.setMatrixAt(n, lay(x, y, z + out * 0.26, 0, 0, 0, 1));
      });
      sliding.instanceMatrix.needsUpdate = true;

      // The hook goes out of sight as soon as it is past the rim. A turn of the crank is one step of the shaft.
      lowered += ((view.well?.depth ?? 0) - lowered) * (still ? 1 : smooth(5, seconds));
      for (const n of [0, 1]) cranks.setMatrixAt(n, lay(wellX, WELL.axle, wellZ, lowered * PI * 2 / 3 * (n ? 1 : -1), n ? 0 : PI, 0, 1));
      cranks.instanceMatrix.needsUpdate = true;
      const drop = 0.34 + lowered * 0.42;
      const sway = Math.sin(time * 1.7) * 0.02;
      rope.position.set(wellX, WELL.axle, wellZ + 0.085);
      rope.scale.y = Math.min(drop, 1.27);
      rope.rotation.z = sway;
      hook.position.set(wellX + sway * drop, WELL.axle - drop, wellZ + 0.085);
      hook.visible = drop < 1.05;
      lid.visible = view.part === 1;
      rope.visible = !lid.visible;
      hook.visible &&= rope.visible;

      // The kiln is cold in part one. Every shard brought to it feeds the fire.
      heat += ((view.kiln == null ? 0 : 0.35 + view.kiln * 0.08) - heat) * (still ? 1 : smooth(2, seconds));
      fire.material.color.setScalar(0.05 + heat * waver * 1.1);

      const burning = ({ store, study, station, kiln: baked }) => (baked ? heat : store ? lit : study ? Number(kingly.visible) : 1) * (station < 0 ? 1 : 1 - calm[station] * 0.4);
      shop.flames.forEach((flame, n) => {
        const flicker = still ? 1 : 1 + Math.sin(clock * 9 + n * 1.7) * 0.1 + Math.sin(clock * 23 + n) * 0.05;
        const wide = Math.max(0.001, flame.size * burning(flame));
        flames.setMatrixAt(n, lay(flame.at.x, flame.at.y, flame.at.z, 0, 0, still ? 0 : Math.sin(clock * 5 + n * 2) * 0.1, wide, wide * flicker));
      });
      shop.glows.forEach((glow, n) => {
        const breath = still ? 1 : 1 + Math.sin(clock * 7 + n * 1.7) * 0.05;
        glows.setMatrixAt(n, matrix.compose(glow.at, FACING, size.setScalar(Math.max(0.001, glow.size * burning(glow) * breath))));
      });
      flames.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
    },
  };
}

// Bethlehem's well, jars and baskets come out of the same workshop.
export { T, amphora, basket, carver, jar, sack, wellHead, wornMaterial };

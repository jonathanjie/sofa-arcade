/**
 * Clerks, the captain, King Herod, the people of Bethlehem, and the things they carry.
 *
 * Nobody has a face: clerks are told apart by silhouette, clothes, hair and colour, and they act with their whole body.
 * Each person is one skinned mesh on a small rig with one shared material, so sixteen clerks cost sixteen draw calls and
 * the cloth bends with the limbs. Everything is sculpted in the rest pose: feet at 0, facing +z, arms hanging, crown
 * near 1.4. Poses are plain numbers that ease towards their targets, and the arms reach for hand positions.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { C, THREADS, smooth } from './kit.mjs';
import { WARDROBE, readStyle } from './wardrobe.mjs';

const { PI, sin, cos, abs, min, max, hypot, floor, round, acos, asin } = Math;
const TAU = PI * 2;
const clamp = (value, low = 0, high = 1) => min(high, max(low, value));
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (from, to, value) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
const bump = (value, width) => Math.exp(-((value / width) ** 2));
const dyes = new Map();
/** Colours by name are read once and kept, since reading them is slow. There are only as many as this file writes down. */
function dye(tint) {
  if (typeof tint !== 'string') return tint;
  if (!dyes.has(tint)) dyes.set(tint, new THREE.Color(tint));
  return dyes.get(tint);
}
const shade = (tint, amount) => dye(tint).clone().multiplyScalar(amount);
const blend = (a, b, amount) => dye(a).clone().lerp(dye(b), amount);

/* ----------------------------------------------------------------- material */

const GRAIN = 256;
/** Repeating noise from 0 to 1, the same on every device. */
function noise(x, y, across, down, seed) {
  const hash = (i, j) => {
    const n = sin((((i % across) + across) % across) * 127.1 + (((j % down) + down) % down) * 311.7 + seed * 74.7) * 43758.5453;
    return n - floor(n);
  };
  const [u, v] = [x * across, y * down];
  const [i, j] = [floor(u), floor(v)];
  const [s, t] = [ramp(0, 1, u - i), ramp(0, 1, v - j)];
  return mix(mix(hash(i, j), hash(i + 1, j), s), mix(hash(i, j + 1), hash(i + 1, j + 1), s), t);
}
/** Each surface gives [height, lightness, roughness] at a point. Its place in the list is its layer in the texture. */
const SURFACES = [
  // Coarse handwoven cloth, with some thicker threads.
  (x, y) => {
    const [u, v] = [x * 40, y * 40];
    const over = (floor(u) + floor(v)) % 2 === 0;
    const thread = over ? noise(x, y, 40, 5, 1) : noise(x, y, 5, 40, 2);
    const h = over ? sin((u % 1) * PI) * (0.6 + 0.4 * sin((v % 1) * PI)) : sin((v % 1) * PI) * (0.6 + 0.4 * sin((u % 1) * PI));
    return [h * (0.6 + 0.6 * thread), 0.58 + 0.16 * h + 0.2 * thread + 0.2 * (noise(x, y, 6, 6, 3) - 0.5), 0.5];
  },
  // Skin.
  (x, y) => { const h = noise(x, y, 24, 24, 5); return [h * 0.3, 0.74 + 0.08 * noise(x, y, 9, 9, 6), 0.4 + 0.2 * h]; },
  // Hair, combed along v.
  (x, y) => { const h = noise(x + 0.02 * sin(y * TAU), y, 44, 3, 7) * 0.6 + noise(x, y, 110, 4, 8) * 0.4; return [h * 1.6, 0.45 + 0.65 * h, 0.5 - 0.3 * h]; },
  // Beaten metal, pitted and gone dull in patches.
  (x, y) => {
    const patch = ramp(0.35, 0.7, noise(x, y, 5, 5, 9) * 0.6 + noise(x, y, 14, 14, 10) * 0.4);
    const pit = ramp(0.8, 0.97, noise(x, y, 48, 48, 11));
    return [noise(x, y, 11, 11, 12) * 1.6 - pit * 0.9, 0.95 - 0.42 * patch - 0.25 * pit, 0.3 + 0.5 * patch];
  },
  // Leather, wood and parchment.
  (x, y) => { const h = noise(x, y, 26, 26, 13) * 0.55 + noise(x, y, 60, 9, 14) * 0.45; return [h, 0.6 + 0.35 * noise(x, y, 7, 7, 15) + 0.1 * h, 0.5]; },
];
let grain;
/** All surfaces in one array texture: the normal in red and green, then lightness and roughness. */
function grainTexture() {
  if (grain) return grain;
  const data = new Uint8Array(GRAIN * GRAIN * 4 * SURFACES.length);
  SURFACES.forEach((surface, layer) => {
    const heights = new Float32Array(GRAIN * GRAIN);
    const start = layer * GRAIN * GRAIN * 4;
    for (let n = 0; n < heights.length; n++) {
      const [height, light, rough] = surface((n % GRAIN) / GRAIN, floor(n / GRAIN) / GRAIN);
      heights[n] = height;
      data[start + n * 4 + 2] = clamp(light) * 255;
      data[start + n * 4 + 3] = clamp(rough) * 255;
    }
    const at = (x, y) => heights[((y + GRAIN) % GRAIN) * GRAIN + (x + GRAIN) % GRAIN];
    for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) {
      const n = start + (y * GRAIN + x) * 4;
      data[n] = clamp(0.5 + (at(x - 1, y) - at(x + 1, y)) * 0.6) * 255;
      data[n + 1] = clamp(0.5 + (at(x, y - 1) - at(x, y + 1)) * 0.6) * 255;
    }
  });
  grain = new THREE.DataArrayTexture(data, GRAIN, GRAIN, SURFACES.length);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.anisotropy = 4;
  grain.needsUpdate = true;
  return grain;
}

/**
 * One physically based material for cloth, skin, hair and metal. Roughness, metalness and the choice of surface come
 * from a `finish` attribute, so a whole person stays one draw call. `lift` keeps clerks readable in the dark,
 * and `ceiling` stops a very near light from bleaching the colour out of a surface.
 */
function createMaterial(lift, rim, ceiling) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { grain: { value: grainTexture() }, lift: { value: lift }, rim: { value: new THREE.Color(rim) }, ceiling: { value: ceiling } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 finish;\nvarying vec4 vFinish;\nvarying vec2 vGrain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;\nvGrain = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform mediump sampler2DArray grain;
        uniform float lift;
        uniform float ceiling;
        uniform vec3 rim;
        varying vec4 vFinish;
        varying vec2 vGrain;`)
      .replace('#include <map_fragment>', `vec4 texel = texture(grain, vec3(vGrain, floor(vFinish.z + 0.5)));
        diffuseColor.rgb *= mix(1.0, texel.b * 1.3, min(1.0, vFinish.w));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vFinish.x + (texel.a - 0.5) * 0.7 * vFinish.w, 0.08, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        // The far side of an edge can show through as a dark speck, so only turn the normal round on a clear view of the inside.
        normal = normalize(vNormal);
        if (dot(normal, normalize(vViewPosition)) < -0.25) normal = -normal;`)
      .replace('#include <normal_fragment_maps>', `
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
        vec2 ux = dFdx(vGrain), uy = dFdy(vGrain);
        vec3 ay = cross(py, normal), ax = cross(normal, px);
        vec3 along = ay * ux.x + ax * uy.x, across = ay * ux.y + ax * uy.y;
        float size = max(dot(along, along), dot(across, across));
        vec2 slope = (texel.rg * 2.0 - 1.0) * vFinish.w;
        if (size > 0.0) normal = normalize(normal + (along * slope.x + across * slope.y) * inversesqrt(size));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 eye = normalize(vViewPosition);
        float edge = pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 3.0);
        // Nothing here mirrors a room, so metal gets a plain sky and floor to reflect.
        float sky = smoothstep(-0.1, 0.9, reflect(-eye, normal).y);
        totalEmissiveRadiance += diffuseColor.rgb * (lift + vFinish.y * mix(vec3(0.03, 0.02, 0.02), vec3(0.3, 0.36, 0.5), sky)) + rim * edge * (0.35 + diffuseColor.rgb) * (1.0 - vFinish.y);`)
      .replace('#include <opaque_fragment>', `
        float glare = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) / ceiling;
        outgoingLight /= sqrt(1.0 + glare * glare);
        #include <opaque_fragment>`);
  };
  return material;
}
// Shared by everyone. stage.dispose() may free the GPU side, and three.js makes it again when needed.
const living = createMaterial(0.1, '#26324c', 8);
const looming = createMaterial(0.07, '#46527c', 0.7);
const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });

/* ---------------------------------------------------------------- sculpting */

// Roughness, metalness, surface layer and how strongly its grain shows.
const CLOTH = [0.88, 0, 0, 0.55];
const SKIN = [0.62, 0, 1, 0.3];
const STRANDS = [0.62, 0, 2, 0.85];
const METAL = [0.44, 0.6, 3, 0.55];
const LEATHER = [0.7, 0, 4, 0.7];
const POLISH = [0.12, 0, 1, 0];
const WAX = [0.32, 0, 4, 0.25];
const VOID = [1, 1, 1, 0];
const GILT = [0.24, 0.6, 3, 0.3];

/** A box whose edges and corners are bevelled, and shaded as if they were round. */
function softBox() {
  const [at, facing, faces] = [[], [], []];
  // Each corner has one point on each of the three sides it touches.
  const id = (x, y, z, axis) => ((x > 0) * 4 + (y > 0) * 2 + (z > 0)) * 3 + axis;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let axis = 0; axis < 3; axis++) {
    at.push(...[x, y, z].map((sign, k) => sign * (k === axis ? 0.5 : 0.43)));
    facing.push(...[x, y, z].map((sign, k) => sign * (k === axis ? 0.94 : 0.24)));
  }
  const point = n => new THREE.Vector3().fromArray(at, n * 3);
  const face = (...corners) => {
    for (let n = 2; n < corners.length; n++) {
      const [a, b, c] = [corners[0], corners[n - 1], corners[n]];
      const outwards = point(b).sub(point(a)).cross(point(c).sub(point(a))).dot(point(a).add(point(b)).add(point(c))) > 0;
      faces.push(...(outwards ? [a, b, c] : [a, c, b]));
    }
  };
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const [next, last] = [(axis + 1) % 3, (axis + 2) % 3];
    const corner = (a, b, own) => { const signs = []; signs[axis] = side; signs[next] = a; signs[last] = b; return id(...signs, own); };
    face(corner(-1, -1, axis), corner(1, -1, axis), corner(1, 1, axis), corner(-1, 1, axis));
    // The bevel this side shares with the next one round.
    for (const way of [-1, 1]) face(corner(way, -1, axis), corner(way, 1, axis), corner(way, 1, next), corner(way, -1, next));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face(id(x, y, z, 0), id(x, y, z, 1), id(x, y, z, 2));
  const box = new THREE.BufferGeometry();
  box.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  box.setAttribute('normal', new THREE.Float32BufferAttribute(facing, 3));
  box.setIndex(faces);
  return box;
}

/** Ready-made solids: round ones, and rounded boxes, rods and rings. Phones use fewer segments. */
function solids(close) {
  const profile = [[0, -0.5], [0.86, -0.5], [1, -0.42], [1, 0.42], [0.86, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
  const sides = close ? 8 : 11;
  const rod = new THREE.LatheGeometry(profile, sides);
  // Leave out the triangles that close to nothing at the two centres.
  const corners = rod.index.array;
  rod.setIndex(Array.from({ length: corners.length / 3 }, (_, n) => [...corners.slice(n * 3, n * 3 + 3)]).filter(([a, b, c]) => {
    const middle = [a, b, c].filter(n => n % 6 === 0 || n % 6 === 5);
    return middle.length < 2;
  }).flat());
  return {
    ball: close ? new THREE.SphereGeometry(1, 9, 6) : new THREE.SphereGeometry(1, 10, 7),
    pea: close ? new THREE.SphereGeometry(1, 6, 4) : new THREE.SphereGeometry(1, 7, 5),
    bead: new THREE.SphereGeometry(1, 6, close ? 3 : 4),
    box: softBox(),
    rod,
    hoop: new THREE.TorusGeometry(1, 0.2, 4, close ? 9 : 12),
    strap: new THREE.TorusGeometry(1, 0.2, 3, close ? 6 : 8),
  };
}
const solidSets = new Map();

/** Smooth interpolation through rows of numbers at a fractional index. */
function through(stops, at) {
  const n = min(stops.length - 2, floor(at));
  const t = at - n;
  const [a, b, c, d] = [stops[max(0, n - 1)], stops[n], stops[n + 1], stops[min(stops.length - 1, n + 2)]];
  return b.map((value, k) => value + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * value + 4 * c[k] - d[k] + t * (3 * (value - c[k]) + d[k] - a[k]))));
}

/** Collects smooth, coloured, weighted surfaces into one geometry. */
function sculpt(close) {
  if (!solidSets.has(close)) solidSets.set(close, solids(close));
  const shapes = solidSets.get(close);
  const position = [];
  const normal = [];
  const colour = [];
  const uv = [];
  const finish = [];
  const skinIndex = [];
  const skinWeight = [];
  const index = [];
  const matrix = new THREE.Matrix4();
  const normals = new THREE.Matrix3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  let surface = CLOTH;

  function vertex(p, n, tint, bone, u, v) {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    const paint = dye(tint);
    colour.push(paint.r, paint.g, paint.b);
    uv.push(u, v);
    finish.push(...surface);
    const pairs = typeof bone === 'function' ? bone(p.x, p.y, p.z) : [bone, 1];
    for (let i = 0; i < 4; i++) {
      skinIndex.push(pairs[i * 2] ?? 0);
      skinWeight.push(pairs[i * 2 + 1] ?? 0);
    }
    return position.length / 3 - 1;
  }

  /** A ready-made solid, stretched, turned (y, then x, then z) and moved into place. `tint` may be a function of the final point. */
  function add(shape, tint, at, size = 1, bone = 0, turn = [0, 0, 0]) {
    const geometry = shapes[shape];
    const [sx, sy, sz] = typeof size === 'number' ? [size, size, size] : size;
    matrix.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(euler.set(...turn)), new THREE.Vector3(sx, sy, sz));
    normals.getNormalMatrix(matrix);
    const { position: from, normal: facing } = geometry.attributes;
    const start = position.length / 3;
    for (let i = 0; i < from.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(from, i);
      const [u, v] = [(p.x * sx + p.z * sz) * 4.4, p.y * sy * 4.4];
      p.applyMatrix4(matrix);
      vertex(p, new THREE.Vector3().fromBufferAttribute(facing, i).applyMatrix3(normals).normalize(), typeof tint === 'function' ? tint(p) : tint, bone, u, v);
    }
    for (const corner of geometry.index.array) index.push(start + corner);
  }

  /**
   * A smooth grid. `at(i, j)` gives each point, with i running round to the wearer's left and j running down.
   * `tint(i, j, vi, vj)` gets the cell, for crisp hems and stripes, and the corner, for soft shading.
   * `keep(i, j)` can leave cells out.
   */
  function sheet(columns, rows, at, tint, bone, keep) {
    const points = [];
    const sums = new Map();
    const names = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const p = new THREE.Vector3(...at(i, j));
      points.push(p);
      // Corners that touch share a normal, which hides seams.
      const name = (round(p.x * 4000) * 65536 + round(p.y * 4000)) * 65536 + round(p.z * 4000);
      names.push(name);
      if (!sums.has(name)) sums.set(name, new THREE.Vector3());
    }
    const cells = [];
    const edge = new THREE.Vector3();
    const face = new THREE.Vector3();
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      if (keep && !keep(i, j)) continue;
      const a = j * (columns + 1) + i;
      for (const triangle of [[a, a + columns + 1, a + 1], [a + 1, a + columns + 1, a + columns + 2]]) {
        const [p, q, r] = triangle.map(corner => points[corner]);
        face.subVectors(q, p).cross(edge.subVectors(r, p));
        if (face.lengthSq() < 1e-16) continue;
        cells.push([triangle, i, j]);
        for (const corner of triangle) sums.get(names[corner]).add(face);
      }
    }
    for (const sum of sums.values()) sum.normalize();
    // The grain follows the true size of the cloth, measured along its middle.
    const middle = floor(rows / 2) * (columns + 1);
    const across = [0];
    for (let i = 1; i <= columns; i++) across.push(across[i - 1] + points[middle + i].distanceTo(points[middle + i - 1]) * 4.4);
    const down = [0];
    for (let j = 1; j <= rows; j++) down.push(down[j - 1] + points[j * (columns + 1)].distanceTo(points[(j - 1) * (columns + 1)]) * 4.4);
    const made = new Map();
    for (const [triangle, i, j] of cells) for (const corner of triangle) {
      const [vi, vj] = [corner % (columns + 1), floor(corner / (columns + 1))];
      const cell = dye(typeof tint === 'function' ? tint(i, j, vi, vj) : tint);
      const key = ((corner * 1024 + round(min(1, cell.r) * 1023)) * 1024 + round(min(1, cell.g) * 1023)) * 1024 + round(min(1, cell.b) * 1023);
      if (!made.has(key)) made.set(key, vertex(points[corner], sums.get(names[corner]), cell, bone, across[vi], down[vj]));
      index.push(made.get(key));
    }
  }

  /** A round limb, cord or roll through `stops` of [x, y, z, radius]. `tint(turn, stop, cell)` gets how far round and along a corner is, and the cell's own stop for crisp bands. */
  function tube(stops, tint, bone, { sides = close ? 7 : 8, steps = close ? 1 : 2, flat = 1, crumple = 0 } = {}) {
    const rows = (stops.length - 1) * steps;
    const list = Array.from({ length: rows + 1 }, (_, j) => through(stops, j / steps));
    const side = new THREE.Vector3();
    const up = new THREE.Vector3();
    const along = new THREE.Vector3();
    const frames = list.map((stop, j) => {
      const before = list[max(0, j - 1)];
      const after = list[min(rows, j + 1)];
      along.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
      side.set(abs(along.x) > 0.9 ? 0 : 1, 0, abs(along.x) > 0.9 ? 1 : 0).addScaledVector(along, -along.dot(side)).normalize();
      return [side.clone(), up.crossVectors(along, side).normalize().clone()];
    });
    sheet(sides, rows, (i, j) => {
      const [x, y, z, size] = list[j];
      const [a, b] = frames[j];
      const turn = -(i % sides) / sides * TAU;
      const r = max(0.0005, size) * (1 + crumple * sin(turn * 3 + j * 1.3 / steps) * sin(turn * 2 - j * 0.7 / steps));
      const s = sin(turn) * r;
      const c = cos(turn) * r * flat;
      return [x + a.x * s + b.x * c, y + a.y * s + b.y * c, z + a.z * s + b.z * c];
    }, typeof tint === 'function' ? (i, j, vi, vj) => tint(vi / sides, vj / steps, (j + 0.5) / steps, (i + 0.5) / sides) : tint, bone);
  }

  function geometry() {
    const made = new THREE.BufferGeometry();
    made.setIndex(index);
    for (const [name, values, size] of [['position', position, 3], ['normal', normal, 3], ['color', colour, 3], ['uv', uv, 2], ['finish', finish, 4], ['skinWeight', skinWeight, 4]]) {
      made.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    }
    made.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(skinIndex, 4));
    return made;
  }
  return {
    close, add, sheet, tube, geometry,
    use(next) { surface = next; },
    count: () => position.length / 3,
    /** Resize and move everything sculpted since `from`. */
    shift(from, size, at) { for (let n = from * 3; n < position.length; n++) position[n] = position[n] * size + at[n % 3]; },
  };
}

/* ---------------------------------------------------------------------- rig */

const HEAD = [0, 1.175, 0.01];
const [WIDE, TALL, DEEP] = [0.192, 0.202, 0.19];
const BONES = [
  ['hips', null, 0, 0.5, 0], ['chest', 'hips', 0, 0.56, 0], ['head', 'chest', 0, 0.99, 0],
  ['armL', 'chest', 0.18, 0.88, 0], ['foreL', 'armL', 0.18, 0.66, 0], ['armR', 'chest', -0.18, 0.88, 0], ['foreR', 'armR', -0.18, 0.66, 0],
  ['legL', 'hips', 0.1, 0.48, 0], ['shinL', 'legL', 0.1, 0.27, 0], ['legR', 'hips', -0.1, 0.48, 0], ['shinR', 'legR', -0.1, 0.27, 0],
  ['cloak', 'chest', 0, 0.92, -0.1], ['tail', 'cloak', 0, 0.58, -0.2], ['locks', 'head', 0, 1.08, -0.12],
];
const numbered = list => Object.fromEntries(list.map(([name], index) => [name, index]));
const placesOf = list => Object.fromEntries(list.map(([name, , ...at]) => [name, at]));
const B = numbered(BONES);
const REST = placesOf(BONES);
const ARM = REST.armL[0];
const UPPER = 0.22;
const FORE = 0.235;

/** A skeleton from a list of [name, parent, x, y, z]. The first bone is the root. */
function createRig(list = BONES) {
  const bones = {};
  const rest = placesOf(list);
  for (const [name, parent, x, y, z] of list) {
    const bone = new THREE.Bone();
    const from = parent ? rest[parent] : [0, 0, 0];
    bone.position.set(x - from[0], y - from[1], z - from[2]);
    if (parent) bones[parent].add(bone);
    bones[name] = bone;
  }
  bones[list[0][0]].updateMatrixWorld(true);
  return { bones, skeleton: new THREE.Skeleton(list.map(([name]) => bones[name])) };
}

function skin(geometry, material, skeleton) {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skeleton, new THREE.Matrix4());
  mesh.castShadow = mesh.receiveShadow = true;
  // A fixed sphere that covers every pose is cheaper than measuring the skin.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.3);
  return mesh;
}

/* Weights. Skirts follow both legs, and cloaks trail from the shoulders on two joints. */
const torso = (x, y) => { const t = ramp(0.48, 0.64, y); return [B.hips, 1 - t, B.chest, t]; };
function skirt(x, y) {
  if (y > 0.5) return torso(x, y);
  const leg = ramp(0.5, 0.3, y) * 0.85;
  const left = ramp(-0.17, 0.17, x);
  const shin = ramp(0.34, 0.16, y) * 0.8;
  const [side, share] = left > 0.5 ? ['L', left] : ['R', 1 - left];
  const other = side === 'L' ? 'R' : 'L';
  const [hips, , , chest] = [torso(x, y)[1], 0, 0, torso(x, y)[3]];
  if (chest) return [B.hips, hips * (1 - leg), B.chest, chest * (1 - leg), B[`leg${side}`], leg * share, B[`leg${other}`], leg * (1 - share)];
  return [B.hips, 1 - leg, B[`leg${side}`], leg * share * (1 - shin), B[`shin${side}`], leg * share * shin, B[`leg${other}`], leg * (1 - share)];
}
const trailing = (x, y) => {
  const a = ramp(0.94, 0.78, y);
  const b = ramp(0.68, 0.42, y);
  return [B.chest, 1 - a, B.cloak, a * (1 - b), B.tail, a * b];
};
const sleeved = side => (x, y) => { const t = ramp(0.74, 0.58, y); return [B[`arm${side}`], 1 - t, B[`fore${side}`], t]; };
const hanging = (x, y) => { const t = ramp(1.12, 0.95, y); return [B.head, 1 - t, B.locks, t]; };
/** Beards and front braids stay on the chest when the head turns. */
const resting = (x, y) => { const t = ramp(1.02, 0.84, y) * 0.8; return [B.head, 1 - t, B.chest, t]; };

/* --------------------------------------------------------------------- body */

// Height, half width, half depth of a rounded bell. Everything worn is this shape pushed outwards.
const FORM = [[1.02, 0.03, 0.03], [1.0, 0.075, 0.07], [0.965, 0.13, 0.11], [0.91, 0.182, 0.145], [0.83, 0.204, 0.165], [0.7, 0.2, 0.172], [0.58, 0.2, 0.18],
  [0.42, 0.24, 0.222], [0.22, 0.29, 0.275], [0.04, 0.322, 0.308]];

/** The point on the body at an angle (0 in front, positive to the wearer's left), a height and a distance outwards. */
const bodyOf = ({ girth = 1, shoulders = 1, belly = 0, waist = 1, bust = 0, hump = 0 }) => (angle, y, off = 0) => {
  let n = 0;
  while (n < FORM.length - 2 && y < FORM[n + 1][0]) n++;
  const [, wide, deep] = through(FORM, n + clamp((FORM[n][0] - y) / (FORM[n][0] - FORM[n + 1][0]), 0, 0.999));
  const full = (1 + (girth - 1) * ramp(1, 0.85, y)) * (1 + (waist - 1) * bump(y - 0.62, 0.13));
  const broad = 1 + (shoulders - 1) * ramp(0.6, 0.86, y);
  const front = max(0, cos(angle) + 0.2);
  const round_ = belly * bump(y - 0.58, 0.17) * front + bust * bump(y - 0.8, 0.09) * front - hump * bump(y - 0.88, 0.12) * max(0, -cos(angle));
  return [sin(angle) * (wide * full * broad + off), y, cos(angle) * (deep * full + off) + round_];
};

/**
 * Draped cloth: rounded folds with sharp, dark valleys that open towards the hem, and a turned-in edge.
 * `surface(angle, y, off)` is what it hangs on, and `top` and `hem` are heights. `pattern(fold, part, v)` can recolour a cell.
 * `hidden(angle, y)` leaves out what other clothes always cover. That is cheaper, and nothing underneath can flicker through.
 */
function drape(s, surface, { from = -PI, to = PI, folds = 11, rows = 14, top, hem, off = 0, flare = 0, depth = 0.03, tint, trim, trimAt = 0.93, bone, seed = 0, tatter = 0, pattern, grime = 0.35, hidden }) {
  const per = s.close ? 4 : 5;
  const lines = max(3, Math.ceil(rows * (s.close ? 0.6 : 0.8)));
  const pitch = (to - from) / folds;
  const closed = to - from > 6.2;
  const [high, low] = [top, hem].map(value => (typeof value === 'function' ? value : () => value));
  const edge = trim && new THREE.Color(trim);
  // The row before the last is the hem itself, and the last turns under it.
  const drop = j => (j >= lines - 1 ? 1 : trim ? (j === lines - 2 ? trimAt : j / (lines - 2) * trimAt) : j / (lines - 1));
  const own = k => (closed ? k % folds : k);
  const valley = (k, v) => own(k) * 2.4 + v * 4 + seed * 1.7;
  const ridge = (i, v) => {
    const k = own(floor(i / per));
    return [sin((i % per) / per * PI) ** 0.8, 0.5 + 0.5 * abs(sin(k * 2.4 + seed)), ramp(0.02 + 0.3 * abs(sin(k * 3.7 + seed * 1.3)), 0.95, v)];
  };
  const steps = folds * per;
  s.sheet(steps, lines, (i, j) => {
    const v = drop(j);
    const k = floor(i / per);
    const wander = mix(sin(valley(k, v)), sin(valley(k + 1, v)), (i % per) / per) * 0.2 * pitch * v * (closed || (i && i < steps) ? 1 : 0);
    const angle = from + i / per * pitch + wander;
    const [arch, size, open] = ridge(i, v);
    const torn = tatter * v ** 6 * (0.5 * abs(sin(i * 1.9 + seed)) + 0.9 * max(0, sin(i * 0.61 + seed * 3)) ** 3 + 0.35 * abs(sin(i * 4.3)));
    const y = mix(high(angle), low(angle), v) + torn;
    const tuck = j === lines ? 0.022 : 0;
    const [x, , z] = surface(angle, y, off + flare * v + depth * size * (open * 1.15 + 0.07) * (arch - 0.45) - tuck);
    return [x, y + tuck * 0.4, z];
  }, (i, j, vi, vj) => {
    const v = drop(vj);
    const [arch, size, open] = ridge(vi, v);
    const base = trim && j >= lines - 2 ? edge : pattern?.(floor(i / per), (i % per) / per, drop(j)) ?? tint;
    const worn = 1 - grime * ramp(0.62, 1, v) * (0.6 + 0.4 * sin((closed ? vi % steps : vi) * 1.7 + seed));
    return shade(base, (1 - 0.62 * open * size * (1 - arch) ** 1.4) * worn * (vj === lines ? 0.3 : 1));
  }, bone, hidden && ((i, j) => { const angle = from + (i + 0.5) / per * pitch; return !hidden(angle, mix(high(angle), low(angle), drop(j)), mix(high(angle), low(angle), drop(j + 1))); }));
}

/** A band of cloth round the body between two heights, rolled at both edges. */
const wrapBand = (s, body, tint, high, low, off, bone = torso, columns = s.close ? 15 : 22) => s.sheet(columns, 4, (i, j) => {
  const angle = -PI + i / columns * TAU;
  return body(angle, mix(high, low, j / 4) + 0.004 * sin(angle * 3 + j), off * [0.2, 1, 0.75, 1.05, 0.2][j]);
}, (i, j, vi, vj) => shade(tint, vj % 4 ? (vj === 2 ? 0.62 : 0.95) : 0.45), bone);

/** A ribbon that slants round the body from one shoulder to the other hip. `side` is 1 for the right shoulder. */
const slant = (s, body, tint, { width = 0.04, off = 0.05, side = 1, middle = 0.74, tip = 0.22, trim } = {}) => {
  const columns = s.close ? 16 : 24;
  s.sheet(columns, 4, (i, j) => {
    const angle = i / columns * TAU;
    return body(angle, middle - side * tip * sin(angle) + (0.5 - j / 4) * width, off * [0.6, 1, 1.05, 1, 0.6][j]);
  }, (i, j, vi, vj) => shade(trim && (j === 0 || j === 3) ? trim : tint, vj % 4 ? 1 : 0.6), torso);
};

/* --------------------------------------------------------------------- head */

/** The head as a surface: an angle round it, an angle down from the crown and a distance outwards. */
function skull(angle, down, off = 0) {
  const y = cos(down);
  const width = 1 - 0.1 * max(0, -y) ** 1.6;
  return [HEAD[0] + sin(down) * sin(angle) * (WIDE * width + off), HEAD[1] + y * (TALL + off), HEAD[2] + sin(down) * cos(angle) * (DEEP * width + off)];
}
/** The point on the blank face `x` from its middle at a height from 1 (crown) to -1 (chin). */
const onFace = (x, y, off = 0) => { const down = acos(y); return skull(asin(clamp(x / (WIDE * sin(down)), -1, 1)), down, off); };
const place = (s, shape, tint, angle, down, off, size, roll = 0, bone = B.head) => s.add(shape, tint, skull(angle, down, off), size, bone, [down - PI / 2, angle, roll]);

const round360 = angle => abs(Math.atan2(sin(angle), cos(angle)));
const hairline = (front, side, back) => angle => { const a = round360(angle) / PI; return a < 0.5 ? mix(front, side, ramp(0.14, 0.48, a)) : mix(side, back, ramp(0.5, 0.85, a)); };
const HAIRLINE = hairline(0.88, 1.5, 2.2);

/**
 * Hair over the crown down to `edge(angle)`. `rise(angle, down, v)` adds thickness, and also shades the hollows.
 * Under a hat (`tight`) it starts below the crown, and under a veil (`covered`) it leaves out the back.
 */
function cap(s, tint, edge, off, { columns = 40, rows = 16, rise = () => 0, contrast = 14, lip = 0.004, tight, covered } = {}) {
  const size = s.close ? 0.54 : 0.8;
  const from = tight ? 0.55 : 0.001;
  const [across, lines] = [round(columns * size), round(rows * size * (tight ? 0.65 : 1))];
  const spot = (i, j) => { const angle = -PI + (i % across) / across * TAU; const down = mix(from, edge(angle), j / lines); return [angle, down, down / edge(angle)]; };
  s.sheet(across, lines, (i, j) => {
    const [angle, down, v] = spot(i, j);
    return skull(angle, down, j === lines ? lip : off + rise(angle, down, v) * ramp(1, 0.86, v));
  }, (i, j, vi, vj) => {
    const [angle, down, v] = spot(vi, vj);
    return shade(tint, clamp(0.85 + rise(angle, down, v) * contrast, 0.4, 1.35) * (vj === lines ? 0.6 : 1));
  }, B.head, covered && (i => abs(-PI + (i + 0.5) / across * TAU) < 1.9));
}
/** A band round the head, lower at the back by `lean`. */
function band(s, tint, down, width, off, lean = 0.25) {
  const columns = s.close ? 18 : 24;
  s.sheet(columns, 4, (i, j) => {
    const angle = -PI + i / columns * TAU;
    return skull(angle, down + lean * (1 - cos(angle)) / 2 + (j / 4 - 0.5) * width, off * [0.4, 0.92, 1, 0.92, 0.4][j]);
  }, (i, j, vi, vj) => shade(tint, vj % 4 ? 1 : 0.55), B.head);
}

/** A blank, rounded head. Stubble and a shaved scalp are only colour on it. Skin well inside thick hair is left out. */
function blankHead(s, { tone, hairTone, stubble = 0, shaved = 0, thick }) {
  const [columns, rows] = s.close ? [20, 11] : [28, 16];
  s.use(SKIN);
  s.sheet(columns, rows, (i, j) => skull(-PI + (i % columns) / columns * TAU, 0.001 + j / rows * (PI - 0.002)), (i, j, vi, vj) => {
    const angle = -PI + vi / columns * TAU;
    const down = vj / rows * PI;
    const y = cos(down);
    const paint = new THREE.Color(tone);
    if (stubble) paint.lerp(new THREE.Color(hairTone), stubble * ramp(-0.05, -0.35, y - 0.42 * ramp(0.5, 1.3, round360(angle))) * ramp(-0.35, 0.2, cos(angle)));
    if (shaved) paint.lerp(new THREE.Color(hairTone), shaved * ramp(0.05, -0.12, down - HAIRLINE(angle)));
    return paint.multiplyScalar(1 - 0.5 * ramp(-0.72, -1, y));
  }, B.head, thick && ((i, j) => (j + 1) / rows * PI > HAIRLINE(-PI + (i + 0.5) / columns * TAU) - 0.35));
}

/* -------------------------------------------------------------------- beard */

const lumps = (angle, down) => Math.sqrt(abs(sin(angle * 4.5 + 1.1 * sin(down * 5)) * sin(down * 7 + 1.2 * sin(angle * 3))));
/** A beard wraps the lower face like a bib. `thick` stands it off the skin and `length` pulls its point down. */
function beard(s, tint, thick, length, high = -0.2) {
  const [columns, rows] = s.close ? [14, 6] : [18, 8];
  const spot = (i, j) => {
    const angle = mix(-1.75, 1.75, i / columns);
    // The top edge dips under where a mouth would be and climbs to the temples.
    const top = acos(mix(high, 0.22, ramp(0.35, 1.7, abs(angle))) + 0.06 * bump(abs(angle) - 0.2, 0.16) - 0.05 * bump(angle, 0.09));
    return [angle, j / rows, mix(top, 2.95, j / rows)];
  };
  s.use(STRANDS);
  s.sheet(columns, rows, (i, j) => {
    const [angle, v, down] = spot(i, j);
    const swell = min(1, v * 7) ** 0.6 * (1 - 0.35 * v) * ramp(1.78, 1.3, abs(angle)) ** 0.6;
    const [x, y, z] = skull(angle, down, 0.002 + thick * swell * (0.8 + 0.4 * lumps(angle * 1.2, down)));
    const drop = length * v ** 1.5 * max(0, cos(angle * 0.85)) ** 0.8 * (1 + 0.05 * sin(i * 2.3));
    return [x * (1 - 0.3 * v * min(1, length * 5)), y - drop, z + min(0.075, drop * 0.45) * (1 - v * 0.3)];
  }, (i, j, vi, vj) => { const [angle, v, down] = spot(vi, vj); return shade(tint, 0.62 + 0.62 * lumps(angle * 1.2, down) - 0.2 * v * abs(sin(vi * 1.7))); }, resting);
}
function moustache(s, tint) {
  s.use(STRANDS);
  for (const side of [-1, 1]) s.tube([[0.002, -0.24, 0.012, 0.008], [0.03, -0.25, 0.026, 0.012], [0.072, -0.35, 0.024, 0.01], [0.105, -0.42, 0.013, 0.01], [0.128, -0.38, 0.003, 0.012]]
    .map(([x, y, thick, off]) => [...onFace(side * x, y, off), thick]), turn => shade(tint, 0.75 + 0.5 * abs(sin(turn * 9))), B.head, { sides: 6, flat: 0.8 });
}

/* --------------------------------------------------------------------- hair */

const combed = amount => (angle, down) => amount * (0.5 + 0.5 * sin(angle * 9 + 2.2 * sin(down * 2.4))) + amount * 0.6 * sin(angle * 17 + down * 3);
/** Thick hair is squeezed in where a band goes round it. */
const pinched = (rise, banded) => (banded ? (angle, down, v) => rise(angle, down, v) * (1 - 0.8 * bump(down - 0.93 - 0.22 * (1 - cos(angle)), 0.2)) : rise);
/** Under headwear `tight` flattens the top, and `covered` leaves only what shows round the face. */
const HAIR = {
  Short(s, tint, { tight, covered }) { cap(s, tint, angle => HAIRLINE(angle) + 0.09 * sin(angle * 1.5 + 0.6) * max(0, cos(angle)) + 0.035 * sin(angle * 13), tight ? 0.012 : 0.024, { columns: 48, rise: combed(tight ? 0.003 : 0.011), contrast: 20, lip: 0.012, tight, covered }); },
  Curly(s, tint, { tight, covered, banded }) {
    const rise = (angle, down) => 0.062 * lumps(angle, down) * (tight ? ramp(1.05, 1.55, down) * 0.75 : 1);
    cap(s, tint, hairline(0.84, 1.55, 2.25), tight ? 0.012 : banded ? 0.03 : 0.042, { columns: 56, rows: 22, rise: pinched(rise, banded), contrast: 11, tight, covered });
  },
  Long(s, tint, { tight, covered }) {
    cap(s, tint, hairline(0.88, 1.5, 1.95), tight ? 0.012 : 0.03, { rise: combed(tight ? 0.004 : 0.01), contrast: 20, tight, covered });
    if (!covered) {
      const [columns, rows] = s.close ? [15, 5] : [18, 7];
      s.sheet(columns, rows, (i, j) => {
        const angle = mix(1.2, TAU - 1.2, i / columns);
        const v = j / rows;
        const [x, , z] = skull(angle, 1.45, 0.028 + 0.06 * sin(v * 2.6) + 0.012 * sin(i * 1.4 + v * 4) * v);
        return [x * (1 + 0.06 * v), 1.24 - v * (0.52 + 0.05 * sin(i * 2.1)), z - 0.05 * v + 0.012 * sin(v * 7)];
      }, (i, j, vi, vj) => shade(tint, 0.85 + 0.4 * sin(vi * 1.4 + vj / rows * 4)), hanging);
    }
    // A lock falls in front of each shoulder.
    const [x, z] = covered ? [-0.065, 0.045] : [0, 0];
    for (const side of [-1, 1]) s.tube([[0.18, 1.24, 0.05, 0.02], [0.2, 1.11, 0.075, 0.042], [0.19, 0.97, 0.13, 0.048], [0.165, 0.84, 0.19, 0.034], [0.15, 0.74, 0.205, 0.004]].map(([a, y, b, size]) => [side * (a + x), y, b + z, size * (covered ? 0.8 : 1)]),
      turn => shade(tint, 0.75 + 0.5 * abs(sin(turn * 9))), covered ? hanging : resting, { sides: 7, crumple: 0.12 });
  },
  Bun(s, tint, { tight, covered }) {
    cap(s, tint, HAIRLINE, tight ? 0.012 : 0.022, { rise: (angle, down) => 0.005 * sin(angle * 14) * ramp(0.2, 1, down), contrast: 34, tight, covered });
    if (covered) return;
    const [down, off, size] = tight ? [1.75, 0.06, 0.08] : [0.42, 0.075, 0.1];
    const [x, y, z] = skull(PI, down, off);
    // The coil of the bun is a rope wound into a knot.
    s.add('ball', shade(tint, 0.8), [x, y, z], [size, size * 0.86, size], B.head);
    s.tube(Array.from({ length: 11 }, (_, n) => { const a = n * 0.85; const r = size * (1 - n * 0.07); return [x + sin(a) * r, y - size * 0.35 + n * size * 0.12, z + cos(a) * r, size * 0.32]; }), turn => shade(tint, 0.75 + 0.6 * abs(sin(turn * 7))), B.head, { sides: s.close ? 5 : 6, steps: 1 });
  },
  Braids(s, tint, { tight, covered }) {
    // Under a veil the braids come forward, inside its edge, and move with it.
    const [wide, front, bone] = covered ? [0.11, 0.09, hanging] : [0.185, 0.05, resting];
    cap(s, tint, HAIRLINE, tight ? 0.012 : 0.024, { rise: (angle, down) => 0.006 * cos(angle * 12) * ramp(0.1, 0.9, down) - 0.014 * bump(angle, 0.09) * (tight ? 0 : 1), contrast: 32, tight, covered });
    for (const side of [-1, 1]) {
      const count = s.close ? 7 : 11;
      for (const phase of [0, TAU / 3, TAU * 2 / 3]) s.tube(Array.from({ length: count }, (_, n) => {
        const v = n / (count - 1);
        const twist = v * 15 + phase;
        return [side * (wide + 0.03 * sin(v * 2.6)) + 0.018 * sin(twist), 1.17 - v * 0.46, front + 0.15 * v ** 0.7 + 0.016 * cos(twist), 0.033 * (1 - 0.3 * v)];
      }), turn => shade(tint, 0.7 + 0.6 * abs(sin(turn * 6))), bone, { sides: s.close ? 4 : 5, steps: 1 });
      s.use(METAL);
      s.add('rod', C.trim, [side * (wide + 0.008), 0.7, front + 0.15], [0.035, 0.035, 0.035], bone);
      s.use(STRANDS);
      s.tube([[0.69, 0.15, 0.022], [0.645, 0.154, 0.032], [0.59, 0.156, 0.002]].map(([y, z, size]) => [side * (wide + 0.008), y, front + z, size]), tint, bone, { sides: 6, steps: 1 });
    }
  },
  Shaggy(s, tint, { tight, covered, banded }) {
    const ragged = angle => hairline(1.06, covered ? 1.5 : 2.05, 2.4)(angle) + 0.13 * sin(angle * 11) + 0.08 * sin(angle * 19 + 1);
    const rise = (angle, down, v) => (0.034 * abs(sin(angle * 6 + 2 * sin(down * 3))) + 0.024 * abs(sin(angle * 11 - down * 2.5))) * (tight ? ramp(1.05, 1.6, down) : 0.55 + 0.6 * v);
    cap(s, tint, ragged, tight ? 0.012 : 0.028, { columns: 60, rows: 18, rise: pinched(rise, banded), contrast: 12, lip: 0.02, tight, covered });
  },
  Balding(s, tint, { tight, covered }) {
    if (covered) return;
    // A fringe of hair from ear to ear, round the back.
    const [columns, rows] = s.close ? [22, 5] : [26, 6];
    const spot = (i, j) => { const angle = mix(0.95, TAU - 0.95, i / columns); const v = j / rows; return [angle, mix(mix(1.38, 0.92, sin(i / columns * PI) ** 0.6), hairline(1, 1.75, 2.2)(angle), v), v]; };
    s.sheet(columns, rows, (i, j) => { const [angle, down, v] = spot(i, j); return skull(angle, down, 0.003 + (0.022 + 0.032 * lumps(angle * 1.2, down)) * max(0, sin(v * PI)) ** 0.6 * sin(i / columns * PI) ** 0.3); },
      (i, j, vi, vj) => { const [angle, down] = spot(vi, vj); return shade(tint, 0.7 + 0.5 * lumps(angle * 1.2, down)); }, B.head);
    // A few hopeful strands over the top.
    if (!tight) for (const shift of [-0.05, 0.005, 0.06]) s.tube([-1.15, -0.6, 0, 0.6, 1.1].map((at, n) => [...skull(PI / 2, at + 0.001, 0.004), [0.004, 0.011, 0.012, 0.009, 0.002][n]]).map(([x, y, z, size]) => [x, y - shift * shift * 2, z + shift * 1.4 + 0.02 * sin(x * 12), size]), tint, B.head, { sides: 4, steps: 1, flat: 0.6 });
  },
  Shaved() {},
};

/* ----------------------------------------------------------------- headwear */

/** Cloth that frames the face and falls to the shoulders or below, in one piece from crown to hem. */
function hang(s, { tint, trim, hem, folds, off = 0.036, peak = 0, open = 0.95, brow = 0.8 }) {
  const [front, back, top, fall] = s.close ? [8, round(folds * 2.5), 4, 5] : [12, folds * 3, 6, 8];
  const [columns, rows] = [front + back, top + fall];
  const turn = i => (i <= front ? mix(-open, open, i / front) : mix(open, TAU - open, (i - front) / back));
  const edge = angle => mix(brow, 1.5, ramp(0.15, 1.35, round360(angle)));
  const crown = (angle, down) => {
    const [x, y, z] = skull(angle, down, off);
    return [x, y + peak * 0.5 * bump(down, 0.7), z - peak * bump(down - 0.5, 0.7) * max(0, 0.35 - cos(angle))];
  };
  const drop = j => (trim && j === rows - 1 ? 0.95 : min(1, (j - top) / (fall - (trim ? 0.4 : 0))));
  const fold = (i, v) => abs(sin((i - front) / back * folds * PI + 0.35 * sin(v * 3 + i * 0.3) * v)) ** 0.8;
  s.sheet(columns, rows, (i, j) => {
    const angle = turn(i);
    if (j <= top) return crown(angle, max(0.001, edge(angle) * j / top));
    const v = drop(j);
    const [cx, cy, cz] = crown(angle, edge(angle));
    const y = mix(cy, hem(angle), v);
    const t = ramp(0.02, 0.62, v);
    const [, , low] = skull(angle, 1.7, off);
    const away = 0.035 * v + 0.034 * ramp(0, 0.7, v) * (fold(i, v) - 0.45);
    return [mix(cx, sin(angle) * (0.255 + away), t), y, mix(mix(cz, low, min(1, v * 3)), cos(angle) * ((cos(angle) > 0 ? 0.2 : 0.225) + away), t)];
  }, (i, j, vi, vj) => {
    if (trim && j === rows - 1) return trim;
    return vj <= top ? tint : shade(tint, 1 - 0.55 * ramp(0, 0.6, drop(vj)) * (1 - fold(vi, drop(vj))) ** 1.4);
  }, hanging, (i, j) => j < top || i >= front);
  // A rolled edge round the face and down both sides.
  const rim = Array.from({ length: 9 }, (_, n) => { const angle = mix(-open, open, n / 8); return [...crown(angle, edge(angle)), 0.012]; });
  s.tube(rim, trim ?? shade(tint, 0.8), B.head, { sides: 5, steps: 1 });
}

/** How far a band must stand off the head to go round each kind of hair. */
const HAIR_DEPTH = { Curly: 0.056, Shaggy: 0.052, Balding: 0.016, Shaved: 0.014 };
const WEAR = {
  Headband(s, { cream, second }, hair) {
    const off = HAIR_DEPTH[hair] ?? 0.046;
    band(s, cream, 0.93, 0.27, off, 0.45);
    band(s, second, 0.93, 0.07, off + 0.004, 0.45);
    const [, y, z] = skull(PI, 1.4, off);
    s.add('pea', cream, [0, y, z], [0.04, 0.03, 0.03], B.head);
    for (const side of [-1, 1]) s.tube([[side * 0.01, y, z, 0.014], [side * 0.055, y - 0.08, z - 0.04, 0.036], [side * 0.095, y - 0.2, z - 0.045, 0.042], [side * 0.115, y - 0.28, z - 0.035, 0.034]], cream, hanging, { sides: 6, steps: 1, flat: 0.22 });
  },
  Turban(s, { cream, second }) {
    // One full bulb. Its rows follow the winding, which climbs to a point over the brow, so each turn keeps a clean edge.
    const turns = 5;
    const fine = s.close ? 2 : 3;
    const [columns, rows] = [s.close ? 22 : 32, turns * fine];
    const low = angle => mix(0.86, 1.46, ramp(0, 2.4, round360(angle)));
    s.sheet(columns, rows, (i, j) => {
      const angle = -PI + (i % columns) / columns * TAU;
      const v = j / rows;
      const puff = mix(0.115, 0.03, v ** 1.8) + 0.035 * sin(PI * v ** 1.4) + 0.024 * abs(sin(v * turns * PI)) ** 0.7;
      return skull(angle, max(0.001, low(angle) * v), j === rows ? 0.014 : puff);
    }, (i, j, vi, vj) => shade(floor(j / fine) === 3 ? second : cream, 0.45 + 0.55 * abs(sin(vj / rows * turns * PI)) ** 0.5), B.head);
    s.use(METAL);
    s.add('pea', C.trim, skull(0, 0.62, 0.13), [0.032, 0.038, 0.02], B.head, [-0.9, 0, 0]);
  },
  Veil(s, { robe, cream }) { hang(s, { tint: blend(robe, cream, 0.55), trim: C.trim, hem: angle => 0.52 + 0.28 * max(0, cos(angle) + 0.35), folds: 9 }); },
  Hood(s, { robe }) { hang(s, { tint: shade(robe, 0.4), hem: angle => 0.76 + 0.07 * cos(angle), folds: 7, off: 0.056, peak: 0.13, open: 0.62, brow: 0.98 }); },
  Cap(s, { second }) {
    // Felt, blocked into a soft cone.
    const [columns, rows] = s.close ? [18, 7] : [22, 8];
    s.sheet(columns, rows, (i, j) => {
      const angle = -PI + (i % columns) / columns * TAU;
      const v = j / rows;
      const [x, y, z] = skull(angle, 0.98 + 0.3 * (1 - cos(angle)) / 2, 0.036);
      const r = sin(v ** 0.85 * PI / 2);
      return [x * r, mix(1.525, y, 1 - cos(v ** 0.92 * PI / 2)) + 0.006 * sin(angle * 3 + v * 5) * v, z * r - (1 - v) ** 1.5 * 0.13];
    }, (i, j, vi, vj) => shade(second, 0.75 + 0.35 * (vj / rows)), B.head);
    band(s, shade(second, 0.7), 0.98, 0.17, 0.05, 0.3);
  },
  'Gold circlet'(s, colours, hair) {
    const off = HAIR_DEPTH[hair] ?? 0.042;
    s.use(METAL);
    band(s, '#f2b13a', 0.92, 0.1, off, 0.45);
    for (let n = -4; n <= 4; n++) place(s, 'bead', '#f2b13a', n * 0.19, 0.86 - 0.03 * (4 - abs(n)), off + 0.004, [0.017, 0.026 + 0.009 * (4 - abs(n)), 0.012]);
    s.use(POLISH);
    place(s, 'pea', '#a3141f', 0, 0.84, off + 0.014, [0.021, 0.028, 0.013]);
  },
};

/* ------------------------------------------------------------------ clothes */

/** Arms, hands and sandalled feet. */
function limbs(s, { tone, sleeve, cuff, short, thick = 1, ink, shoe = '#4c2b1b', stripes }) {
  for (const [side, out] of [['L', 1], ['R', -1]]) {
    const bone = sleeved(side);
    const x = out * ARM;
    const fore = B[`fore${side}`];
    s.use(SKIN);
    // Inside a long sleeve only the wrist can show.
    s.tube(short ? [[x, 0.74, 0, 0.046 * thick], [x, 0.66, 0, 0.0445 * thick], [x, 0.58, 0, 0.042 * thick], [x, 0.48, 0, 0.035 * thick]] : [[x, 0.56, 0, 0.04 * thick], [x, 0.48, 0, 0.035 * thick]], tone, bone, { sides: 8, steps: 1 });
    // Rounded mittens of hands with a thumb, and the writing hand is stained with ink.
    s.add('ball', p => (ink ? blend(tone, '#1b2547', 0.85 * ramp(0.42, 0.375, p.y) * (side === 'R' ? 1 : 0)) : tone), [x, 0.42, 0.006], [0.04, 0.062, 0.05], fore);
    s.add('pea', tone, [x - out * 0.018, 0.44, 0.05], [0.019, 0.038, 0.02], fore, [-0.55, 0, 0]);
    s.use(CLOTH);
    const root = [[x - out * 0.075, 0.955, 0, 0.02], [x - out * 0.03, 0.925, 0, 0.067 * thick], [x, 0.87, 0, 0.086 * thick]];
    const stops = short
      ? [...root, [x + out * 0.005, 0.77, 0, 0.09 * thick], [x + out * 0.008, 0.71, 0, 0.094 * thick], [x + out * 0.008, 0.695, 0, 0.09 * thick], [x, 0.71, 0, 0.05 * thick]]
      : [...root, [x, 0.76, 0, 0.082 * thick], [x, 0.7, -0.002, 0.083 * thick], [x, 0.65, -0.006, 0.087], [x, 0.59, -0.013, 0.096], [x, 0.53, -0.022, 0.112], [x, 0.505, -0.026, 0.116], [x, 0.495, -0.026, 0.108], [x, 0.54, -0.015, 0.05]];
    const last = stops.length - 1;
    s.tube(stops, (turn, stop, cell, across) => (cell > last - 1 ? shade(sleeve, 0.2) : cell > last - 3 ? cuff : shade(stripes && floor(across * 8) % 2 ? stripes : sleeve, 0.88 + 0.12 * sin(turn * TAU * 3 + stop * 1.6))), bone, { sides: s.close ? 8 : 12, steps: 1, crumple: 0.05 });
  }

  for (const [side, out] of [['L', 1], ['R', -1]]) {
    const x = out * REST.legL[0];
    const shin = B[`shin${side}`];
    s.use(SKIN);
    s.tube([[x, 0.36, 0, 0.06], [x, 0.24, -0.002, 0.055], [x, 0.05, -0.005, 0.038]], tone, (px, y) => { const t = ramp(0.34, 0.2, y); return [B[`leg${side}`], 1 - t, shin, t]; }, { sides: 7, steps: 1 });
    s.add('pea', tone, [x, 0.042, 0.055], [0.056, 0.038, 0.105], shin);
    s.use(LEATHER);
    s.add('box', shoe, [x, 0.012, 0.052], [0.118, 0.026, 0.23], shin);
    s.add('strap', shoe, [x, 0.045, 0.085], [0.054, 0.036, 0.09], shin, [0.2, 0, 0]);
    if (!s.close) s.add('strap', shoe, [x, 0.095, -0.004], [0.043, 0.043, 0.09], shin, [PI / 2, 0, 0]);
  }
}

/** A sash, with a knot and two hanging ends unless `ends` is 0. */
function sash(s, body, tint, { y = 0.6, wide = 0.07, off = 0.03, ends = 0.22 } = {}) {
  s.use(CLOTH);
  wrapBand(s, body, tint, y + wide / 2, y - wide / 2, off);
  if (!ends) return;
  const [kx, ky, kz] = body(0.4, y - 0.005, off + 0.012);
  s.add('pea', shade(tint, 0.9), [kx, ky, kz], [0.044, 0.036, 0.028], torso, [0, 0.4, 0]);
  for (const [lean, length] of [[-0.012, 1], [0.05, 0.8]]) {
    const at = (drop, size) => { const [x, py, z] = body(0.4 + lean * drop * 4, y - ends * length * drop, off + 0.022 + 0.012 * drop); return [x, py, z, size]; };
    s.tube([at(0, 0.014), at(0.3, 0.028), at(0.7, 0.036), at(1, 0.042)], shade(tint, 0.85), skirt, { flat: 0.28, sides: 7, steps: 1 });
  }
}
const gown = (s, body, options) => { s.use(CLOTH); drape(s, body, { top: 1.0, flare: 0.012, folds: 11, rows: 13, bone: skirt, ...options }); };
/** The pale undertunic that shows below a hem. */
const under = (s, body, hem, cream) => gown(s, body, { top: hem + 0.06, hem: hem - 0.05, off: -0.012, folds: 6, rows: 5, depth: 0.02, tint: cream, grime: 0.6 });

/** Each outfit dresses the body and returns how its sleeves look. The robe colour always covers most of it. */
const CLOTHES = {
  Tunic(s, body, { robe, second, cream, seed }) {
    gown(s, body, { hem: 0.12, tint: robe, trim: second, trimAt: 0.92, seed });
    under(s, body, 0.12, cream);
    s.use(CLOTH);
    // A neck slit with a contrasting facing.
    wrapBand(s, body, second, 1.0, 0.955, 0.018, B.chest, 14);
    s.tube([[0, 0.96, 0.135, 0.02], [0, 0.89, 0.178, 0.022], [0, 0.81, 0.19, 0.012]].map(([x, y, , r]) => [x, y, body(0, y, 0.004)[2], r]), second, B.chest, { sides: 6, flat: 0.3 });
    sash(s, body, second);
    return { sleeve: robe, cuff: second };
  },
  'Draped cloak'(s, body, { robe, second, cream, seed }) {
    const top = angle => 0.745 + 0.265 * sin(angle);
    const hem = angle => 0.27 - 0.07 * sin(angle) + 0.07 * cos(angle);
    gown(s, body, { hem: 0.1, tint: cream, trim: second, trimAt: 0.94, seed, hidden: (angle, high, low) => high < top(angle) - 0.06 && low > hem(angle) + 0.06 });
    sash(s, body, second, { ends: 0 });
    s.use(CLOTH);
    // Over the left shoulder, under the right arm and down to the knee, as in the comics.
    drape(s, body, { folds: 10, rows: 12, top, hem, off: 0.036, flare: 0.022, depth: 0.036, tint: robe, trim: C.trim, trimAt: 0.965, bone: skirt, seed: seed + 3 });
    slant(s, body, shade(robe, 0.9), { width: 0.1, off: 0.062, side: -1, middle: 0.75, tip: 0.25 });
    const x = ARM;
    s.tube([[x - 0.09, 0.985, -0.01, 0.02], [x - 0.02, 0.955, 0, 0.106], [x + 0.005, 0.87, 0, 0.127], [x + 0.012, 0.74, -0.01, 0.137], [x + 0.015, 0.64, -0.03, 0.145], [x + 0.015, 0.625, -0.03, 0.138], [x, 0.68, 0, 0.08]],
      (turn, stop, cell) => shade(robe, cell > 5 ? 0.25 : 0.86 + 0.14 * sin(turn * TAU * 4 + stop)), sleeved('L'), { sides: s.close ? 9 : 11, steps: 1, crumple: 0.05 });
    return { sleeve: cream, cuff: second };
  },
  'Striped robe'(s, body, { robe, second, cream, seed }) {
    const pale = blend(robe, cream, 0.75);
    gown(s, body, { hem: 0.09, folds: 12, tint: robe, trim: second, trimAt: 0.95, seed, pattern: (fold, part) => (fold % 2 ? (part < 0.2 || part > 0.7 ? second : pale) : robe) });
    under(s, body, 0.09, cream);
    s.use(CLOTH);
    wrapBand(s, body, second, 1.0, 0.95, 0.02, B.chest, 14);
    sash(s, body, second, { wide: 0.1 });
    return { sleeve: robe, cuff: second, stripes: pale };
  },
  'Patterned robe'(s, body, { robe, second, cream, seed }) {
    gown(s, body, { hem: 0.1, tint: robe, trim: second, trimAt: 0.95, seed, hidden: (angle, high, low) => (high < 0.37 && low > 0.19) || (high < 0.87 && low > 0.74) });
    under(s, body, 0.1, cream);
    s.use(CLOTH);
    // Woven borders of diamonds, at the hem, the breast and the waist.
    const border = (high, low, off, bone, ground, mark, fine) => {
      const [columns, rows] = [fine * 12, fine];
      s.sheet(columns, rows, (i, j) => { const angle = -PI + (i % columns) / columns * TAU; return body(angle, mix(high, low, j / rows), off + 0.006 * sin(j / rows * PI)); }, (i, j) => {
        const across = abs((i + 0.5) % fine - fine / 2) / (fine / 2);
        const down = abs(j + 0.5 - rows / 2) / (rows / 2);
        if (j === 0 || j === rows - 1) return C.trim;
        return across + down < 0.42 ? C.trim : across + down < 0.95 ? mark : ground;
      }, bone);
    };
    border(0.36, 0.2, 0.034, skirt, cream, second, s.close ? 4 : 6);
    border(0.86, 0.75, 0.016, B.chest, second, cream, 4);
    wrapBand(s, body, C.trim, 1.0, 0.955, 0.018, B.chest, 14);
    sash(s, body, second);
    return { sleeve: robe, cuff: C.trim };
  },
  'Work apron'(s, body, { robe, cream, seed }) {
    gown(s, body, { hem: 0.17, tint: robe, trim: shade(robe, 0.55), trimAt: 0.95, seed });
    under(s, body, 0.17, cream);
    s.use(LEATHER);
    const hide = '#7a4425';
    // A leather bib and skirt, stained and stitched, with a pocket of tools.
    const [columns, rows] = s.close ? [10, 7] : [12, 9];
    s.sheet(columns, rows, (i, j) => {
      const v = j / rows;
      const y = mix(0.88, 0.2, v);
      const half = mix(0.62, 1.12, ramp(0.3, 0.46, v));
      const angle = mix(-half, half, i / columns);
      return body(angle, y + 0.02 * (1 - (i / columns * 2 - 1) ** 2) * (v > 0.9 ? -1 : 0), 0.036 + 0.02 * ramp(0.3, 0.7, v) + 0.012 * sin(angle * 7 + v * 3) * v);
    }, (i, j) => (i === 0 || i === columns - 1 || j === 0 || j === rows - 1 ? '#c28a55' : shade(hide, 0.8 + 0.25 * abs(sin(i * 0.9 + j * 0.5)))), skirt);
    for (const side of [-1, 1]) s.tube([0.86, 0.94, 0.985, 1.0].map((y, n) => [...body(side * [0.55, 0.75, 1.3, 2.4][n], y, 0.03), 0.017]), '#5a3019', B.chest, { flat: 0.5, sides: 6, steps: 1 });
    wrapBand(s, body, '#5a3019', 0.605, 0.565, 0.05);
    s.add('box', '#8e5330', body(-0.45, 0.44, 0.06), [0.14, 0.12, 0.03], skirt, [0, -0.45, 0]);
    for (const [angle, tint] of [[-0.6, C.cream], [-0.47, '#3a2a20'], [-0.34, C.trim]]) s.add('rod', tint, body(angle, 0.52, 0.062), [0.011, 0.12, 0.011], skirt, [0, 0, angle * 0.3]);
    return { sleeve: robe, cuff: shade(robe, 0.55), short: true };
  },
  'Fine court robe'(s, body, { robe, second, seed }) {
    gown(s, body, { hem: 0.07, tint: shade(second, 0.8), trim: C.trim, trimAt: 0.93, seed, hidden: (angle, high, low) => cos(angle) < 0.5 && high < 0.94 && low > 0.16 });
    // An open coat edged with gold over a dark gown, and a broad collar.
    drape(s, body, { from: 0.72, to: TAU - 0.72, folds: 10, rows: 13, top: 0.985, hem: 0.1, off: 0.032, flare: 0.03, depth: 0.034, tint: robe, trim: C.trim, trimAt: 0.955, bone: skirt, seed: seed + 2 });
    s.use(METAL);
    for (const side of [-1, 1]) s.tube([0.95, 0.85, 0.7, 0.55, 0.4, 0.25, 0.115].map((y, n) => [...body(side * 0.72, y, 0.034 + 0.03 * n / 6), 0.02]), C.trim, skirt, { sides: 6, steps: 1, flat: 0.7 });
    const [columns, rows] = s.close ? [20, 3] : [24, 4];
    s.sheet(columns, rows, (i, j) => body(-PI + (i % columns) / columns * TAU, 1.0 - 0.14 * j / rows, 0.03 + 0.022 * sin(j / rows * PI)), (i, j) => (j === 0 || j === rows - 1 ? C.trim : i % (s.close ? 2 : 3) ? '#c88a24' : '#7a1a26'), B.chest);
    sash(s, body, C.trim, { wide: 0.09 });
    return { sleeve: robe, cuff: C.trim };
  },
};

/** Something worn or carried for its own sake. Bags and scrolls hang where they show from the front. */
const EXTRAS = {
  Satchel(s, body) {
    s.use(LEATHER);
    slant(s, body, '#57301b', { off: 0.066, middle: 0.75, tip: 0.25 });
    const [x, y, z] = body(1.35, 0.5, 0.075);
    s.add('box', '#7d4325', [x, y, z], [0.1, 0.22, 0.27], B.hips, [0, -0.2, 0]);
    s.add('box', '#9c5a30', [x + 0.025, y + 0.045, z], [0.075, 0.155, 0.285], B.hips, [0, -0.2, 0.05]);
    s.use(METAL);
    s.add('box', C.trim, [x + 0.066, y - 0.03, z], [0.016, 0.045, 0.05], B.hips, [0, -0.2, 0]);
    s.add('rod', C.trim, body(-0.55, 0.86, 0.078), [0.032, 0.016, 0.032], B.chest, [PI / 2 - 0.2, -0.55, 0]);
    s.use(LEATHER);
    for (const dz of [-0.07, 0.035]) s.add('rod', '#cdb98f', [x - 0.02, y + 0.13, z + dz], [0.034, 0.17, 0.034], B.hips, [0.15, 0, 0]);
  },
  'Scroll case'(s, body) {
    s.use(LEATHER);
    slant(s, body, '#57301b', { off: 0.066, middle: 0.75, tip: 0.25 });
    // Slung across the back, with scroll ends standing up behind the shoulder.
    s.tube([[0.16, 0.5, -0.31, 0.04], [0.155, 0.51, -0.31, 0.086], [0, 0.76, -0.32, 0.098], [-0.17, 1.04, -0.31, 0.106], [-0.178, 1.05, -0.31, 0.1], [-0.16, 1.02, -0.31, 0.05]], (turn, stop, cell) => (cell < 1.2 || (cell > 2.7 && cell < 4) ? '#4a2817' : cell > 4 ? '#1a0f0a' : '#7d4325'), B.chest);
    for (const [x, z, long] of [[-0.2, -0.26, 0.2], [-0.16, -0.36, 0.15], [-0.245, -0.33, 0.12]]) {
      s.add('rod', '#cdb98f', [x - long * 0.3, 1.0 + long * 0.55, z], [0.042, long * 1.7, 0.042], B.chest, [0, 0, 0.55]);
      s.add('pea', C.trim, [x - long * 0.78, 1.0 + long * 1.33, z], 0.032, B.chest);
    }
  },
  'Reed pen'(s) {
    // Tucked over the ear, and long enough to see.
    s.use(LEATHER);
    s.tube([[-0.19, 1.165, 0.27, 0.004], [-0.205, 1.18, 0.22, 0.016], [-0.24, 1.23, 0.06, 0.02], [-0.255, 1.29, -0.12, 0.021], [-0.25, 1.34, -0.25, 0.02], [-0.25, 1.342, -0.255, 0.003]], (turn, stop, cell) => (cell < 1 ? '#1b2547' : cell > 2 && cell < 2.5 ? '#8a2a20' : '#e6b968'), B.head, { sides: 6 });
  },
  Shawl(s, body, { cream, second }) {
    s.use(CLOTH);
    const wool = blend(cream, '#a89478', 0.35);
    drape(s, body, { folds: 9, rows: 9, top: 1.015, hem: angle => 0.75 - 0.05 * max(0, cos(angle)) ** 3 - 0.14 * max(0, -cos(angle)) ** 2, off: 0.06, flare: 0.062, depth: 0.034, tint: wool, trim: second, trimAt: 0.86, bone: (x, y) => { const t = ramp(0.95, 0.72, y) * 0.55; return [B.chest, 1 - t, x > 0 ? B.armL : B.armR, t]; }, seed: 4, grime: 0.1 });
    s.use(METAL);
    s.add('rod', C.trim, body(0.12, 0.9, 0.1), [0.034, 0.02, 0.034], B.chest, [PI / 2 - 0.3, 0.12, 0]);
  },
  Keys(s, body) {
    // A gaoler's ring on a cord round the neck.
    s.use(LEATHER);
    for (const side of [-1, 1]) s.tube([0.99, 0.94, 0.85, 0.77].map((y, n) => [...body(side * [1.6, 0.75, 0.32, 0.05][n], y + 0.03 * (n > 1), 0.05 + n * 0.006), 0.012]), '#2e1c13', B.chest, { sides: 5, steps: 1 });
    s.use(METAL);
    const [x, y, z] = body(0, 0.75, 0.07);
    s.add('hoop', '#8d8f96', [x, y, z], [0.066, 0.066, 0.07], B.chest);
    for (const [turn, tint] of [[-0.55, '#c08a3a'], [0, '#a7abb5'], [0.55, '#8d8f96']]) {
      const at = (drop, dx = 0) => [x + sin(turn) * (0.06 + drop) + cos(turn) * dx, y - cos(turn) * (0.06 + drop) + sin(turn) * dx, z + 0.018 + abs(turn) * 0.008];
      s.add('strap', tint, at(0.022), [0.025, 0.025, 0.05], B.chest);
      s.add('box', tint, at(0.095), [0.019, 0.12, 0.019], B.chest, [0, 0, turn]);
      s.add('box', tint, at(0.132, 0.026), [0.046, 0.034, 0.014], B.chest, [0, 0, turn]);
    }
  },
  Necklace(s, body) {
    const beads = s.close ? 16 : 20;
    for (let n = 0; n < beads; n++) {
      const t = n / (beads - 1) * 2 - 1;
      s.use(n % 3 ? METAL : POLISH);
      s.add('bead', n % 3 ? '#f0ac34' : '#1f7f86', body(t * 1.5, 0.985 - 0.17 * (1 - abs(t) ** 2.2), 0.066), n % 3 ? 0.021 : 0.026, B.chest);
    }
    s.use(METAL);
    s.add('rod', '#f0ac34', body(0, 0.775, 0.072), [0.05, 0.02, 0.05], B.chest, [PI / 2, 0, 0]);
    s.use(POLISH);
    s.add('pea', '#a3141f', body(0, 0.775, 0.084), [0.026, 0.026, 0.014], B.chest);
  },
};

/* ------------------------------------------------------------------- people */

// Age and sex show in the outline: height, shoulders, waist and stoop.
const FIGURES = [
  { height: 0.98, girth: 0.93, shoulders: 0.84, waist: 0.74, bust: 0.034 },
  { height: 1.05, girth: 1.03, shoulders: 1.17 },
  { height: 0.87, girth: 1.12, shoulders: 0.8, bust: 0.02, belly: 0.035, hump: 0.08, stoop: 0.24 },
  { height: 0.95, girth: 1.06, shoulders: 0.9, belly: 0.075, hump: 0.075, stoop: 0.27 },
];
// Sashes, trims and caps for each robe colour, dark enough to stand against it.
const SECONDS = ['#8c2430', '#6b1d3a', '#1d5157', '#2b4f86', '#5b2c74', '#4d5a24', '#7a2c1a', '#8a2560', '#1f4f73', '#6e3a24', '#5c1c26', '#1f5b43', '#9b5a1c', '#39426b', '#4b3a8c', '#7a3326'];
const choice = (id, value, list = 'options') => WARDROBE.find(part => part.id === id)[list][value];

function buildClerk(look, wardrobe, close) {
  const s = sculpt(close);
  const [hair, beardKind, head, clothes, extra] = ['hair', 'beard', 'head', 'clothes', 'extra'].map(id => choice(id, wardrobe[id]));
  const tone = choice('skin', wardrobe.skin, 'swatches');
  // Pure black hair would lose its shape in the dark.
  const hairTone = blend(choice('hairColour', wardrobe.hairColour, 'swatches'), '#5a4a48', 0.12);
  const colours = { robe: shade(LOOKS[look].colour, 0.86), second: SECONDS[look], cream: '#eadcc0', seed: look };
  const body = bodyOf(FIGURES[wardrobe.figure]);

  const arms = CLOTHES[clothes](s, body, colours);
  limbs(s, { tone, ink: 1, thick: [0.88, 1.12, 0.94, 0.98][wardrobe.figure], ...arms });
  s.use(CLOTH);
  EXTRAS[extra]?.(s, body, colours);

  blankHead(s, { tone, hairTone, thick: !['Balding', 'Shaved'].includes(hair), stubble: beardKind === 'Stubble' ? 0.6 : 0, shaved: hair === 'Shaved' ? 0.45 : hair === 'Balding' ? 0.12 : 0 });
  s.use(STRANDS);
  HAIR[hair](s, hairTone, { tight: !['None', 'Headband', 'Gold circlet'].includes(head), covered: head === 'Veil' || head === 'Hood', banded: head === 'Headband' || head === 'Gold circlet' });
  if (beardKind === 'Short') beard(s, hairTone, 0.018, 0.005);
  if (beardKind === 'Full') beard(s, hairTone, 0.046, 0.075);
  if (beardKind === 'Long') beard(s, hairTone, 0.044, 0.3);
  if (['Full', 'Long', 'Moustache'].includes(beardKind)) moustache(s, hairTone);
  s.use(CLOTH);
  WEAR[head]?.(s, colours, hair);
  return s.geometry();
}

/* -------------------------------------------------------------------- poses */

const pole = new THREE.Vector3();
const reach = new THREE.Vector3();
const elbow = new THREE.Vector3();
const hinge = new THREE.Vector3();
const axisY = new THREE.Vector3();
const axisZ = new THREE.Vector3();
const basis = new THREE.Matrix4();
const upperTurn = new THREE.Quaternion();
const facing = direction => basis.makeBasis(hinge, axisY.copy(direction).negate(), axisZ.crossVectors(hinge, axisY));

/** Bend one arm so that its hand gets to (x, y, z), measured where the chest would be at rest. */
function reachFor(bones, side, x, y, z) {
  const out = side === 'L' ? 1 : -1;
  const [sx, sy, sz] = REST[`arm${side}`];
  const lift = clamp((y - 0.95) * 0.2, 0, 0.07);
  const upper = bones[`arm${side}`];
  upper.position.y = sy - REST.chest[1] + lift;
  reach.set(x - sx, y - sy - lift, z - sz);
  const distance = clamp(reach.length(), 0.12, UPPER + FORE - 0.002);
  reach.normalize();
  pole.set(out * 0.6, -0.45, -0.6);
  pole.addScaledVector(reach, -reach.dot(pole)).normalize();
  hinge.crossVectors(reach, pole).normalize();
  const bend = acos(clamp((UPPER * UPPER + distance * distance - FORE * FORE) / (2 * UPPER * distance), -1, 1));
  elbow.copy(reach).multiplyScalar(cos(bend)).addScaledVector(pole, sin(bend));
  upperTurn.setFromRotationMatrix(facing(elbow));
  upper.quaternion.copy(upperTurn);
  reach.multiplyScalar(distance).addScaledVector(elbow, -UPPER).normalize();
  bones[`fore${side}`].quaternion.setFromRotationMatrix(facing(reach)).premultiply(upperTurn.invert());
}

const NEUTRAL = {
  y: 0, z: 0, lean: 0.07, roll: 0, twist: 0, nod: 0.02, look: 0, tilt: 0, rx: -0.29, ry: 0.5, rz: 0.1, lx: 0.29, ly: 0.5, lz: 0.1,
  legL: 0, shinL: 0, legR: 0, shinR: 0, cloak: 0.03,
};
const KEYS = Object.keys(NEUTRAL);

function applyPose(bones, p) {
  bones.hips.position.set(0, REST.hips[1] + p.y, p.z);
  bones.hips.rotation.set(p.lean * 0.25, p.twist * -0.35, 0);
  bones.chest.rotation.set(p.lean, p.twist, p.roll);
  bones.head.rotation.set(p.nod, p.look, p.tilt, 'YXZ');
  reachFor(bones, 'R', p.rx, p.ry, p.rz);
  reachFor(bones, 'L', p.lx, p.ly, p.lz);
  for (const side of ['L', 'R']) {
    bones[`leg${side}`].rotation.x = p[`leg${side}`] - p.lean * 0.25;
    bones[`shin${side}`].rotation.x = p[`shin${side}`];
  }
  // Cloth hangs down whatever the back does, and swings out behind when moving.
  bones.cloak.rotation.set(p.cloak - p.lean * 0.8, 0, -p.roll);
  bones.tail.rotation.set(p.cloak * 0.6, 0, 0);
  bones.locks.rotation.set(p.cloak * 0.8 - p.nod * 0.7, 0, -p.tilt);
}

/** Ways of standing about when you'd rather not be noticed. */
const IDLE = [
  { rx: -0.045, ry: 0.6, rz: 0.3, lx: 0.045, ly: 0.62, lz: 0.29 },
  { rx: -0.07, ry: 0.66, rz: 0.31, lx: 0.03, ly: 0.59, lz: 0.31 },
  { rx: -0.29, ry: 0.5, rz: 0.12, lx: 0.02, ly: 0.62, lz: 0.3 },
];
const BOTH = (rx, ry, rz) => ({ rx, ry, rz });
/** The left arm carries, so the right hand stays free to write, reach and wave. */
const CARRY = {
  letter: { lx: 0.34, ly: 0.86, lz: 0.29 },
  bag: { lx: 0.42, ly: 0.98, lz: 0.16, roll: -0.09, tilt: -0.14 },
  scroll: { lx: 0.35, ly: 0.58, lz: 0.18 },
  key: { lx: 0.27, ly: 0.8, lz: 0.33 },
  study: { lx: 0.27, ly: 0.8, lz: 0.33 },
  great: { lx: 0.19, ly: 0.8, lz: 0.32 },
  box: { lx: 0.27, ly: 0.56, lz: 0.4 },
  shard: { lx: 0.2, ly: 0.74, lz: 0.33 },
  stone: { lx: 0.2, ly: 0.6, lz: 0.36, roll: -0.04 },
  lamb: { lx: 0.2, ly: 0.72, lz: 0.33 },
  lantern: { lx: 0.3, ly: 0.98, lz: 0.32 },
  thread: { lx: 0.24, ly: 0.7, lz: 0.34 },
};
/** These take both arms, unless the other one is busy. */
const HUGGED = { great: BOTH(-0.2, 0.68, 0.32), box: BOTH(-0.27, 0.56, 0.4), stone: BOTH(-0.2, 0.6, 0.36), lamb: BOTH(-0.22, 0.7, 0.34), shard: BOTH(-0.16, 0.7, 0.34) };

/** Where a hand must be, in chest space, to end up at a height and distance in front once the back has leaned. */
function level(height, ahead, { lean, y = 0, z = 0 }) {
  const turn = lean * 1.25;
  const up = height - REST.chest[1] - y;
  const out = ahead - z;
  return [REST.chest[1] + up * cos(turn) + out * sin(turn), out * cos(turn) - up * sin(turn)];
}

/** What each job looks like. `t` is the clock (held for reduced motion), `size` the clerk's scale and `since` how long this has lasted. */
const JOBS = {
  desk(t, size) {
    // The desk is a fixed height, whatever size the clerk is. Now and then they check over a shoulder.
    const sit = { lean: 0.22, y: 0.4 / size - REST.legL[1], z: 0 };
    const top = 0.81 / size;
    const thigh = -acos(clamp((0.4 / size - 0.27) / 0.21, 0.1, 0.95));
    const wary = ramp(0.93, 0.97, sin(t * 0.7));
    const [ry, rz] = level(top + 0.012 * sin(t * 13), 0.5 / size + 0.02 * sin(t * 1.3), sit);
    const [ly, lz] = level(top, 0.47 / size, sit);
    return { ...sit, nod: 0.16 - 0.2 * wary, look: -0.08 + 0.1 * sin(t * 0.9) + 0.9 * wary, rx: -0.13 + 0.07 * sin(t * 1.9), ry, rz, lx: 0.17, ly, lz, legL: thigh, shinL: -thigh, legR: thigh * 0.94, shinR: -thigh * 0.8 };
  },
  scales(t) {
    const swing = 0.08 * sin(t * 2.2);
    return { lean: 0.15, nod: 0.1, look: 0.22 * sin(t * 1.1), roll: swing * 0.6, rx: -0.21, ry: 0.86 + swing, rz: 0.37, lx: 0.21, ly: 0.86 - swing, lz: 0.37 };
  },
  rack(t) {
    const pull = sin(t * 2.4);
    return { lean: 0.1, nod: -0.1, twist: 0.16 * pull, look: -0.1 * pull, rx: -0.15, ry: 1.08 + 0.09 * pull, rz: 0.35 + 0.06 * pull, lx: 0.19, ly: 0.86 - 0.09 * pull, lz: 0.36 - 0.06 * pull };
  },
  archive(t) {
    const pull = sin(t * 1.7);
    return { y: 0.025, lean: 0.02, nod: -0.3, twist: 0.1 * pull, look: 0.24 * sin(t * 0.8), rx: -0.22 + 0.09 * pull, ry: 1.26, rz: 0.29, lx: 0.17, ly: 0.92 + 0.06 * pull, lz: 0.34 };
  },
  lamp(t) {
    return { lean: -0.03, nod: -0.28, look: 0.06 * sin(t), rx: -0.15, ry: 1.02 + 0.02 * sin(t * 1.6), rz: 0.36, lx: 0.15, ly: 1.02 + 0.02 * sin(t * 1.6), lz: 0.36 };
  },
  door(t) {
    return { lean: 0.12, nod: -0.08, look: -0.12 + 0.16 * sin(t * 0.9), rx: -0.14 + 0.07 * sin(t * 1.5), ry: 0.98 + 0.05 * cos(t * 1.5), rz: 0.39, lx: 0.05, ly: 0.9, lz: 0.29 };
  },
  shaft(t) {
    return { lean: 0.5, z: -0.06, nod: 0.12, look: 0.25 * sin(t * 0.8), rx: -0.24, ry: 0.66, rz: 0.36, lx: 0.24, ly: 0.66, lz: 0.36 };
  },
  crank(t) {
    const [up, out] = [0.11 * sin(t * 2.6), 0.11 * cos(t * 2.6)];
    return { lean: 0.16 + out * 0.5, y: up * 0.2, nod: 0.06, look: 0.5 * sin(t * 0.7), rx: -0.08, ry: 0.84 + up, rz: 0.33 + out, lx: 0.1, ly: 0.84 + up, lz: 0.33 + out };
  },
  mould(t) {
    const pass = sin(t * 1.6);
    return { lean: 0.2, nod: 0.18, look: 0.12 * pass, rx: -0.15 + 0.08 * pass, ry: 0.72 + 0.03 * abs(cos(t * 1.6)), rz: 0.38, lx: 0.16, ly: 0.72, lz: 0.36 };
  },
  pull(t) {
    const heave = ramp(-0.6, 0.8, sin(t * 2.4));
    return { y: -0.05 * heave, lean: 0.1 + 0.22 * heave, nod: 0.05, rx: -0.13, ry: 1.02 - 0.24 * heave, rz: 0.38, lx: 0.13, ly: 1.02 - 0.24 * heave, lz: 0.38, legL: -0.2, legR: 0.18 };
  },
  knock(t) {
    // Three soft raps, then a listen.
    const rap = max(0, sin(t * 9)) * ramp(-0.1, 0.1, sin(t * 1.3));
    return { lean: 0.13, nod: 0, look: 0.45, tilt: 0.12, rx: -0.12, ry: 1.02, rz: 0.36 + 0.05 * rap, lx: 0.24, ly: 0.7, lz: 0.26 };
  },
  hills(t) {
    return { y: 0.02, lean: -0.05, nod: -0.32, look: -0.3 + 0.22 * sin(t * 0.6), rx: -0.1, ry: 1.2, rz: 0.25, lx: 0.22, ly: 0.95, lz: 0.32 };
  },
  bell(t) {
    const pull = ramp(-0.5, 0.7, sin(t * 3));
    return { y: -0.04 * pull, lean: 0.02 + 0.16 * pull, nod: -0.16, rx: -0.03, ry: 1.3 - 0.42 * pull, rz: 0.27, lx: 0.05, ly: 1.16 - 0.42 * pull, lz: 0.29 };
  },
  torch(t) {
    const dab = 0.04 * sin(t * 6);
    return { y: 0.03, lean: 0.12, nod: -0.22, look: 0.1 * sin(t), rx: -0.12, ry: 1.22 + dab, rz: 0.36, lx: 0.2, ly: 0.86, lz: 0.3 };
  },
  /** Down in the straw with only a pair of worried brows showing. */
  hay(t) {
    const peep = ramp(0.3, 0.8, sin(t * 0.8));
    return { y: -0.34 + 0.05 * peep, lean: 0.2, nod: -0.2, look: 0.5 * sin(t * 0.5), rx: -0.2, ry: 0.6, rz: 0.26, lx: 0.2, ly: 0.6, lz: 0.26, legL: -1.5, shinL: 1.9, legR: -1.4, shinR: 1.9 };
  },
  help(t) {
    return { y: 0.03 * abs(sin(t * 6)), lean: -0.05, roll: 0.07, nod: -0.16, look: 0.15 * sin(t * 1.4), tilt: 0.08, rx: -0.5 + 0.12 * sin(t * 9), ry: 1.36, rz: 0.06, lx: 0.3, ly: 0.62, lz: 0.14, legL: -0.08, legR: 0.08 };
  },
  caught(t, size, since) {
    // A jolt with both hands up, then the shoulders drop.
    const drop = ramp(0.35, 0.9, since);
    const shake = 0.012 * sin(t * 26) * (1 - drop * 0.6);
    return {
      y: mix(0.03, -0.075, drop), lean: mix(-0.16, 0.2, drop), nod: mix(-0.3, 0.26, drop), look: shake * 3, tilt: 0.12 * drop,
      rx: -0.37 + shake, ry: mix(1.28, 1.12, drop), rz: mix(0.08, 0.16, drop), lx: 0.37 + shake, ly: mix(1.28, 1.12, drop), lz: mix(0.08, 0.16, drop),
      legL: -0.42 * drop - 0.05, shinL: 0.8 * drop, legR: -0.42 * drop + 0.05, shinR: 0.8 * drop,
    };
  },
};

/** Everything moves inside `group`. The stage places and turns the group itself. `style` is what the player chose to wear. */
/** One hairstyle, outfit or accessory by itself, with nobody in it, for the little pictures on the buttons. */
export function sculptItem(part, look, style) {
  const wardrobe = readStyle(look, style);
  const s = sculpt(false);
  const kind = choice(part, wardrobe[part]);
  if (part === 'hair') {
    const tone = blend(choice('hairColour', wardrobe.hairColour, 'swatches'), '#7a625c', 0.3);
    s.use(STRANDS);
    if (kind !== 'Shaved') HAIR[kind](s, tone, {});
    else for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) place(s, 'pea', tone, mix(-1.4, 1.5, (i + (j % 2) / 2) / 6), mix(0.35, 0.95, j / 2), 0, 0.011);
    return s.geometry();
  }
  const colours = { robe: shade(LOOKS[look].colour, 0.86), second: SECONDS[look], cream: '#eadcc0', seed: look };
  const body = bodyOf(FIGURES[wardrobe.figure]);
  s.use(CLOTH);
  if (part !== 'clothes') {
    if (part === 'head') WEAR[kind](s, colours, 'Short'); else EXTRAS[kind](s, body, colours);
    return s.geometry();
  }
  const arms = CLOTHES[kind](s, body, colours);
  // The sleeves without the hands, legs and sandals.
  let hidden = false;
  const cloth = { ...s, use(next) { hidden = next === SKIN || next === LEATHER; s.use(next); } };
  for (const method of ['add', 'sheet', 'tube']) cloth[method] = (...details) => { if (!hidden) s[method](...details); };
  limbs(cloth, { tone: '#000000', ...arms });
  return s.geometry();
}

export function createClerk(look, { close = false, style } = {}) {
  const wardrobe = readStyle(look, style);
  const { height, stoop = 0 } = FIGURES[wardrobe.figure];
  const group = new THREE.Group();
  const person = new THREE.Group();
  person.scale.setScalar(height);
  const { bones, skeleton } = createRig();
  const body = skin(buildClerk(look, wardrobe, close), living, skeleton);
  person.add(bones.hips, body);
  group.add(person);

  const pose = { ...NEUTRAL };
  const shown = { ...NEUTRAL };
  let held = null;
  let kind = null;
  let job = null;
  let since = 0;
  let stride = 0;
  let gait = 0;
  let begun = false;
  return {
    group,
    /** `badge` is what the clerk is doing: a station kind, 'help', 'caught' or null. `item` is 'letter', 'bag', 'scroll' or null. */
    update({ walking, badge, item }, seconds, clock, still) {
      if (badge !== job) { job = badge; since = 0; }
      since += seconds;
      if (kind !== item) {
        kind = item;
        if (held) bones.chest.remove(held);
        held = kind ? itemMesh(kind, false, close) : null;
        if (held) bones.chest.add(held);
      }
      const t = still ? 1.1 + look : clock + look * 1.7;
      const action = walking ? null : JOBS[badge];
      Object.assign(pose, NEUTRAL, IDLE[look % IDLE.length]);
      if (action) Object.assign(pose, action(t, group.scale.x * height, still ? 9 : since));
      else if (!walking && !still) {
        // Breathing, wringing hands, and a wary look about every couple of seconds, sometimes right over a shoulder.
        const beat = floor(t * 0.55);
        const glance = sin(beat * 12.9 + look * 4.1);
        const breath = sin(t * 2.3);
        pose.look = abs(glance) > 0.3 ? glance * (abs(glance) > 0.85 ? 1.05 : 0.6) : 0;
        pose.twist = pose.look * 0.18;
        pose.nod -= 0.07 * sin(beat * 7.3);
        pose.rx += 0.012 * sin(t * 3.1);
        pose.ry += 0.01 * breath + 0.012 * cos(t * 3.1);
        pose.lx += 0.012 * sin(t * 3.1);
        pose.ly += 0.01 * breath;
        pose.lean += 0.012 * breath;
        pose.roll = 0.018 * sin(t * 0.8);
      }
      if (walking) Object.assign(pose, { rx: -0.3, ry: 0.56, rz: 0.12, lx: 0.3, ly: 0.56, lz: 0.12, lean: 0.2, cloak: 0.34, nod: -0.04 });
      pose.lean += stoop * (action ? 0.4 : 1);
      pose.nod -= stoop * 0.7;
      if (kind && !(kind === 'letter' && badge === 'lamp' && action) && !(badge === 'caught' && action)) {
        const { roll = 0, ...rest } = CARRY[sortOf(kind)];
        Object.assign(pose, rest);
        pose.roll += roll;
        if (kind === 'bag') pose.lean -= 0.06;
        if (HUGGED[kind] && !action) Object.assign(pose, HUGGED[kind]);
        else if (!action && !walking) Object.assign(pose, { rx: -0.29, ry: 0.5, rz: 0.12 });
      }

      const ease = still || !begun ? 1 : smooth(13, seconds);
      begun = true;
      for (const key of KEYS) shown[key] += (pose[key] - shown[key]) * ease;

      // The stride rides on top of the pose, so stopping settles instead of snapping.
      gait = still ? Number(Boolean(walking)) : gait + (Number(Boolean(walking)) - gait) * smooth(16, seconds);
      stride = still ? 0.95 : gait > 0.02 ? stride + seconds * (kind === 'bag' ? 13.5 : 15) : 0;
      const step = { ...shown };
      if (gait > 0.02) {
        const swing = sin(stride);
        const free = kind ? 0 : 1;
        step.y += gait * (0.05 * abs(cos(stride)) - 0.015);
        step.roll += gait * 0.06 * swing;
        step.twist += gait * 0.16 * swing;
        step.look -= gait * 0.12 * swing;
        const loose = HUGGED[kind] ? 0 : 1;
        step.rz += gait * 0.23 * swing * loose;
        step.ry += gait * 0.07 * abs(swing) * loose;
        step.lz -= gait * 0.23 * swing * free;
        step.ly += gait * 0.07 * abs(swing) * free;
        step.legL -= gait * 0.8 * swing;
        step.legR += gait * 0.8 * swing;
        // Knees fold as each leg comes through.
        step.shinL += gait * max(0, -cos(stride + 0.5));
        step.shinR += gait * max(0, cos(stride + 0.5));
        step.cloak += gait * 0.09 * sin(stride * 2);
      }
      applyPose(bones, step);
      bones.tail.rotation.z = still ? 0 : gait * 0.12 * sin(stride - 0.8) + 0.015 * sin(t * 1.3);
      if (held) carry(held, kind, step, kind === 'letter' && badge === 'lamp' && action);
    },
    /** Each clerk owns a geometry and a skeleton. The material, grain and items are shared. */
    dispose() { body.geometry.dispose(); skeleton.dispose(); },
  };
}

/** Threads come in three colours, thread0 to thread2, and are carried alike. */
const sortOf = kind => kind.replace(/\d$/, '');

/** Lay the carried thing where the arm expects it. Positions are in chest space. */
function carry(held, kind, pose, raised) {
  const chest = REST.chest[1];
  if (kind === 'letter') {
    held.scale.setScalar(0.86);
    if (raised) held.position.set(0, pose.ly - chest + 0.02, pose.lz + 0.05);
    else held.position.set(pose.lx + 0.02, pose.ly - chest + 0.04, pose.lz + 0.035);
    held.rotation.set(raised ? -0.25 : -0.35, raised ? 0 : 0.25, raised ? 0 : -0.12);
  } else if (kind === 'bag') {
    held.scale.setScalar(0.95);
    held.position.set(0.37, 0.92 - chest, -0.05);
    held.rotation.set(-0.1, 0.5, -0.35);
  } else if (kind === 'box') {
    held.position.set(0, 0.42 - chest, 0.4);
    held.rotation.set(0, 0, 0);
  } else if (kind === 'great') {
    // Hugged slantwise across the chest, with its ring by the left shoulder.
    held.position.set(-0.24, 0.6 - chest, 0.36);
    held.rotation.set(0, 0, -0.98);
  } else if (kind === 'key' || kind === 'study') {
    held.scale.setScalar(kind === 'key' ? 1.05 : 0.95);
    held.position.set(pose.lx, pose.ly - chest - 0.05, pose.lz + 0.03);
    held.rotation.set(0.1, 0.3, -0.12);
  } else if (kind === 'lantern') {
    held.position.set(pose.lx + 0.01, pose.ly - chest - 0.44, pose.lz + 0.04);
    held.rotation.set(0, 0.4, 0);
  } else if (kind === 'lamb') {
    // Across the chest, looking out over the left arm.
    held.position.set(-0.05, 0.5 - chest, 0.33);
    held.rotation.set(0.1, 1.35, 0.08);
  } else if (kind === 'stone' || kind === 'shard') {
    held.scale.setScalar(0.85);
    held.position.set(0, pose.ly - chest - 0.1, pose.lz + 0.05);
    held.rotation.set(kind === 'shard' ? -0.3 : 0, 0, 0);
  } else if (sortOf(kind) === 'thread') {
    held.position.set(pose.lx, pose.ly - chest - 0.04, pose.lz + 0.06);
    held.rotation.set(0.3, 0.2, 0.5);
  } else {
    held.scale.setScalar(1.08);
    held.position.set(0.37, 0.7 - chest, 0.08);
    held.rotation.set(0, -PI / 2, 0.2, 'YXZ');
  }
}

/* -------------------------------------------------------------------- items */

const ITEMS = {
  /** Folded parchment, ribbon both ways and a wax seal on both faces. It stands on its lower edge. */
  letter(s) {
    const [w, h, d] = [0.27, 0.185, 0.032];
    s.use(LEATHER);
    s.add('box', '#eadbb8', [0, h, 0], [w * 2, h * 2, d * 2]);
    for (const face of [-1, 1]) {
      const z = face * (d + 0.002);
      // The flaps of the packet meet under the seal, and bow a little.
      for (const [edge, tint] of [[1, '#dcc695'], [-1, '#cdb27e']]) {
        s.use(LEATHER);
        s.sheet(10, 6, (i, j) => { const v = j / 6; return [(i / 5 - 1) * (w - 0.012) * v, h + edge * (h - 0.012) * v, z * (1.16 + 0.1 * sin(v * PI))]; }, (i, j) => shade(tint, 0.86 + 0.03 * j), 0);
      }
      s.use(CLOTH);
      s.add('box', C.red, [0, h, z * 1.22], [0.058, h * 2.03, 0.014]);
      s.add('box', C.red, [0, h, z * 1.22], [w * 2.02, 0.058, 0.014]);
      // Wax, squeezed out unevenly round the stamp.
      s.use(WAX);
      s.sheet(28, 6, (i, j) => {
        const turn = i / 28 * TAU;
        const v = j / 6;
        const r = (0.09 + 0.008 * sin(turn * 3 + 1) + 0.006 * sin(turn * 5)) * v;
        return [cos(turn) * r, h + sin(turn) * r, z * 1.2 + face * [0.02, 0.02, 0.022, 0.032, 0.034, 0.024, 0][j]];
      }, (i, j) => (j < 3 ? '#7d1019' : '#b0222b'), 0);
      s.add('pea', '#c9343c', [0, h, z * 1.2 + face * 0.022], [0.032, 0.032, 0.012]);
    }
  },
  /** A fat sack of cloth of gold, tied with cord, with coins in its mouth. */
  bag(s, floorPiece) {
    const outline = [[0.0, 0.02], [0.004, 0.14], [0.05, 0.225], [0.13, 0.258], [0.22, 0.238], [0.31, 0.165], [0.37, 0.088], [0.4, 0.074], [0.45, 0.125], [0.5, 0.165]];
    const gold = '#d99524';
    const [columns, rows] = s.close ? [36, 14] : [48, 20];
    const pleat = i => abs(sin(i / columns * PI * 12));
    s.use(CLOTH);
    s.sheet(columns, rows, (i, j) => {
      const [y, r] = through(outline, (rows - j) / rows * (outline.length - 1));
      const angle = -PI + (i % columns) / columns * TAU;
      const lump = 1 + 0.06 * sin(angle * 3 + y * 14) * ramp(0.36, 0.16, y) - 0.2 * (1 - pleat(i)) * ramp(0.12, 0.33, y);
      return [sin(angle) * r * lump, y + 0.022 * (pleat(i) - 0.5) * ramp(0.44, 0.5, y), cos(angle) * r * lump];
    }, (i, j, vi, vj) => { const [y] = through(outline, (rows - vj) / rows * (outline.length - 1)); return shade(gold, (1 - 0.65 * (1 - pleat(vi)) * ramp(0.1, 0.32, y)) * (0.75 + 0.25 * ramp(0, 0.14, y))); }, 0);
    for (const y of [0.37, 0.397]) s.add('hoop', C.red, [0, y, 0], [0.094, 0.094, 0.09], 0, [PI / 2, 0, 0]);
    s.tube([[0.03, 0.385, 0.09, 0.016], [0.07, 0.3, 0.215, 0.015], [0.09, 0.2, 0.268, 0.022], [0.092, 0.19, 0.27, 0.004]], C.red, 0);
    s.tube([[-0.01, 0.385, 0.09, 0.016], [-0.03, 0.31, 0.205, 0.015], [-0.035, 0.235, 0.262, 0.022], [-0.036, 0.225, 0.264, 0.004]], C.red, 0);
    const coin = ([x, y, z, a, b]) => {
      s.add('rod', '#f7bf3f', [x, y, z], [0.078, 0.02, 0.078], 0, [a, 0, b]);
      s.add('hoop', '#ffd76a', [x, y, z], [0.06, 0.06, 0.13], 0, [a + PI / 2, 0, 0]);
    };
    s.use(METAL);
    [[0.05, 0.475, 0.03, 0.9, 0.4], [-0.06, 0.485, 0.02, 1.1, -0.5], [0, 0.5, -0.06, 0.5, 0.1], [0.01, 0.46, 0.07, 1.3, 0]].forEach(coin);
    if (floorPiece) [[0.27, 0.012, 0.16, 0, 0], [0.31, 0.035, 0.12, 0.2, 0.25], [-0.25, 0.012, 0.2, 0, 0], [0.12, 0.075, 0.285, 1.2, 0.2], [-0.3, 0.012, -0.1, 0, 0]].forEach(coin);
  },
  /** Two rolls on wooden rods, bound with a crimson ribbon. */
  scroll(s) {
    const r = 0.088;
    for (const [z, y] of [[-0.078, 0.1], [0.082, 0.1]]) {
      s.use(LEATHER);
      s.add('rod', '#eadbb8', [0, y, z], [r, 0.5, r], 0, [0, 0, PI / 2]);
      for (const side of [-1, 1]) {
        // The end shows the turns of the roll.
        for (const [size, tint] of [[0.82, '#a8864f'], [0.62, '#eadbb8'], [0.44, '#a8864f']]) s.add('rod', tint, [side * (0.252 + (0.82 - size) * 0.008), y, z], [r * size, 0.01, r * size], 0, [0, 0, PI / 2]);
        s.add('rod', C.wood, [side * 0.29, y, z], [0.03, 0.12, 0.03], 0, [0, 0, PI / 2]);
        s.add('rod', C.woodDark, [side * 0.315, y, z], [0.055, 0.03, 0.055], 0, [0, 0, PI / 2]);
        s.use(METAL);
        s.add('ball', C.gold, [side * 0.365, y, z], 0.04);
        s.use(LEATHER);
      }
    }
    // Ribbon round both rolls, with a bow.
    s.use(CLOTH);
    const loop = (turn, wide) => { const a = turn * TAU; const [sx, sy] = [sin(a), cos(a)]; return [0.1 + Math.sign(sy) * abs(sy) ** 0.6 * wide, 0.002 + Math.sign(sx) * abs(sx) ** 0.8 * (0.083 + wide)]; };
    s.sheet(4, 32, (i, j) => { const [y, z] = loop(j / 32, 0.1); return [(i / 4 - 0.5) * 0.12, y + (i % 4 ? 0.003 : -0.003), z]; }, C.red, 0);
    for (const side of [-1, 1]) {
      s.add('hoop', '#c9343c', [side * 0.055, 0.225, 0.02], [0.052, 0.034, 0.1], 0, [0.2, 0.3 * side, side * 0.35]);
      s.tube([[side * 0.01, 0.215, 0.03, 0.012], [side * 0.05, 0.2, 0.1, 0.022], [side * 0.075, 0.15, 0.17, 0.026], [side * 0.08, 0.1, 0.182, 0.022]], '#c9343c', 0, { flat: 0.25 });
    }
    s.add('ball', '#96161f', [0, 0.215, 0.02], [0.027, 0.025, 0.03]);
  },
};

/** An upright ring of metal, round in section. */
const loop = (s, tint, [x, y, z], radius, thick, bone = 0) => {
  const [columns, sides] = s.close ? [16, 6] : [20, 6];
  s.sheet(columns, sides, (i, j) => {
    const [a, b] = [(i % columns) / columns * TAU, (j % sides) / sides * TAU];
    const r = radius + cos(b) * thick;
    return [x + sin(a) * r, y + cos(a) * r, z - sin(b) * thick];
  }, tint, bone);
};
/** Keys stand on their teeth, with the ring at the top. */
Object.assign(ITEMS, {
  /** Black iron, rubbed down to a warm glint wherever fingers have been. */
  key(s) {
    const [iron, worn] = ['#4a3f3a', '#ffa347'];
    s.use(METAL);
    // The flats of the ring are the worn part, so it shows as a bright hoop with dark edges.
    loop(s, (i, j) => (j % 3 === 1 ? worn : iron), [0, 0.4, 0], 0.112, 0.042);
    s.add('ball', worn, [0, 0.256, 0], [0.062, 0.03, 0.058]);
    s.add('rod', iron, [0, 0.14, 0], [0.038, 0.24, 0.038]);
    for (const y of [0.018, 0.19]) s.add('rod', worn, [0, y, 0], [0.047, 0.03, 0.047]);
    for (const [y, long] of [[0.045, 0.14], [0.125, 0.105]]) {
      s.add('box', iron, [long / 2 + 0.015, y, 0], [long, 0.046, 0.046]);
      s.add('box', worn, [long + 0.015, y + 0.012, 0], [0.046, 0.072, 0.05]);
    }
  },
  /** Bronze, with a trefoil of rings and a red cord to hang it by. */
  study(s) {
    const [bronze, bright] = ['#b06a2c', '#f0b45a'];
    s.use(METAL);
    for (const [x, y] of [[0, 0.55], [-0.082, 0.43], [0.082, 0.43]]) loop(s, (i, j) => (j === 0 || j === 5 ? bright : bronze), [x, y, 0], 0.062, 0.022);
    s.add('ball', bright, [0, 0.468, 0], [0.036, 0.036, 0.034]);
    for (const [y, wide] of [[0.355, 0.058], [0.325, 0.042], [0.19, 0.038]]) s.add('rod', bright, [0, y, 0], [wide, 0.024, wide]);
    s.add('rod', bronze, [0, 0.19, 0], [0.028, 0.34, 0.028]);
    s.add('ball', bright, [0, 0.012, 0], [0.034, 0.028, 0.034]);
    s.add('box', bronze, [0.075, 0.075, 0], [0.11, 0.1, 0.03]);
    for (const y of [0.032, 0.075, 0.118]) s.add('box', bright, [0.142, y, 0], [0.05, 0.026, 0.036]);
    s.use(CLOTH);
    s.tube([[0.02, 0.6, 0.015, 0.014], [-0.03, 0.59, 0.05, 0.015], [-0.1, 0.5, 0.07, 0.015], [-0.135, 0.36, 0.06, 0.015], [-0.13, 0.25, 0.05, 0.015]], C.red, 0);
    s.tube([[0.02, 0.6, -0.015, 0.014], [-0.04, 0.6, -0.05, 0.015], [-0.13, 0.5, -0.02, 0.015], [-0.15, 0.36, 0.03, 0.015], [-0.13, 0.25, 0.05, 0.015]], C.red, 0);
    s.add('ball', '#96161f', [-0.13, 0.24, 0.05], [0.03, 0.028, 0.03]);
    s.tube([[-0.13, 0.23, 0.05, 0.02], [-0.132, 0.17, 0.05, 0.034], [-0.133, 0.1, 0.05, 0.04]], turn => shade('#c9343c', 0.65 + 0.4 * abs(sin(turn * 14))), 0);
  },
  /** Gold, as long as an arm. A six-pointed wheel fills its ring. */
  /** Black cedar bound in bronze, sealed in red. No lock and no hinge. */
  box(s) {
    s.use(LEATHER);
    s.add('box', '#3a2118', [0, 0.17, 0], [0.52, 0.32, 0.34]);
    s.add('box', '#4e2e1c', [0, 0.34, 0], [0.56, 0.09, 0.38]);
    s.use(GILT);
    for (const x of [-0.18, 0.18]) s.add('box', '#eea62c', [x, 0.195, 0], [0.05, 0.4, 0.4]);
    for (const y of [0.02, 0.29]) s.add('box', '#b87416', [0, y, 0], [0.55, 0.03, 0.37]);
    s.use(WAX);
    for (const face of [-1, 1]) s.add('rod', '#c01324', [0, 0.25, face * 0.195], [0.075, 0.03, 0.075], 0, [PI / 2, 0, 0]);
  },
  great(s) {
    const [gold, bright, deep] = ['#eea62c', '#ffdb70', '#b87416'];
    s.use(GILT);
    loop(s, (i, j) => (j === 0 || j === 5 ? bright : gold), [0, 0.66, 0], 0.118, 0.028);
    for (let n = 0; n < 6; n++) {
      const a = n / 6 * TAU;
      if (n < 3) s.add('rod', gold, [0, 0.66, 0], [0.012, 0.22, 0.012], 0, [0, 0, a]);
      s.add('ball', bright, [sin(a) * 0.15, 0.66 + cos(a) * 0.15, 0], 0.026);
    }
    s.add('rod', bright, [0, 0.66, 0], [0.046, 0.05, 0.046], 0, [PI / 2, 0, 0]);
    for (const [y, wide, tall] of [[0.5, 0.062, 0.03], [0.47, 0.046, 0.026], [0.27, 0.046, 0.034], [0.03, 0.044, 0.03]]) s.add('rod', bright, [0, y, 0], [wide, tall, wide]);
    s.tube([[0, 0.0, 0, 0.004], [0, 0.004, 0, 0.03], [0, 0.25, 0, 0.032], [0, 0.48, 0, 0.034]], (turn, stop) => ((stop * 4 + turn) % 1 < 0.5 ? gold : deep), 0, { sides: 8, steps: 3 });
    s.add('box', gold, [0.1, 0.13, 0], [0.15, 0.17, 0.036]);
    for (const [y, long] of [[0.055, 0.075], [0.11, 0.045], [0.155, 0.045], [0.205, 0.075]]) s.add('box', bright, [0.16 + long / 2, y, 0], [long + 0.02, 0.034, 0.042]);
    s.use(POLISH);
    for (const face of [-1, 1]) s.add('ball', '#c01324', [0, 0.66, face * 0.026], [0.034, 0.034, 0.02]);
  },
});

/** What the later parts add: things to weigh, mend, carry home and follow. */
Object.assign(ITEMS, {
  /** A curved piece of a clay mould. One face is glazed with soot, and its edges are freshly broken. */
  shard(s) {
    s.use(LEATHER);
    const edge = [[-0.2, 0.03], [-0.05, 0.0], [0.04, 0.05], [0.19, 0.02], [0.23, 0.16], [0.17, 0.24], [0.2, 0.37], [0.06, 0.41], [-0.03, 0.34], [-0.16, 0.38], [-0.22, 0.22], [-0.17, 0.14]];
    const [mx, my] = [0, 0.2];
    const curve = (x, y, d) => [x, y, 0.07 - x * x * 1.5 - (y - my) ** 2 * 0.6 + d];
    const across = edge.length;
    // Out from the middle of the front, over the broken rim, and back to the middle behind.
    const rings = [[0, 0.03], [0.5, 0.03], [0.93, 0.028], [1, 0.012], [1, -0.02], [0.9, -0.03], [0.5, -0.03], [0, -0.03]];
    s.sheet(across, rings.length - 1, (i, j) => { const [x, y] = edge[i % across]; const [r, d] = rings[j]; return curve(mx + (x - mx) * r, my + (y - my) * r, d); },
      (i, j) => (j < 2 ? (i % 6 < 3 ? '#c9764a' : '#bd6a40') : j < 5 ? '#f0b384' : '#7c4029'), 0);
    for (const y of [0.13, 0.27]) s.tube([-0.16, -0.05, 0.06, 0.16].map(x => [...curve(x, y, 0.032), 0.013]), '#5e2f20', 0, { sides: 5, flat: 0.5 });
  },
  /** A market weight: a squat dome of limestone with a bronze ring let into it. */
  stone(s) {
    s.use(LEATHER);
    const profile = [[0.0, 0.001], [0.0, 0.17], [0.05, 0.215], [0.14, 0.22], [0.22, 0.19], [0.28, 0.11], [0.3, 0.001]];
    const [columns, rows] = s.close ? [14, 10] : [22, 14];
    s.sheet(columns, rows, (i, j) => {
      const [y, r] = through(profile, (rows - j) / rows * (profile.length - 1));
      const angle = -PI + (i % columns) / columns * TAU;
      const chip = 1 - 0.05 * max(0, sin(angle * 3 + y * 17)) ** 3;
      return [sin(angle) * r * chip, y, cos(angle) * r * chip];
    }, (i, j, vi, vj) => shade('#cfd2dc', 0.7 + 0.3 * (1 - vj / rows) + 0.06 * sin(vi * 2.1 + vj)), 0);
    s.use(CLOTH);
    s.add('hoop', C.red, [0, 0.1, 0], [0.188, 0.188, 0.12], 0, [PI / 2, 0, 0]);
    s.use(GILT);
    s.add('rod', '#b87416', [0, 0.3, 0], [0.05, 0.03, 0.05]);
    loop(s, (i, j) => (j === 0 || j === 5 ? '#ffdb70' : '#d9952b'), [0, 0.37, 0], 0.07, 0.018);
  },
  /** On the ground it stands. In somebody's arms its legs are tucked up. */
  lamb(s, standing) {
    const [wool, skin_] = ['#f2ead9', '#5d4a40'];
    const lift = standing ? 0.17 : 0.03;
    const [columns, rows] = s.close ? [14, 9] : [24, 15];
    s.use(STRANDS);
    const fleece = (cx, cy, cz, rx, ry, rz, seed) => s.sheet(columns, rows, (i, j) => {
      const [a, d] = [-PI + (i % columns) / columns * TAU, 0.001 + j / rows * (PI - 0.002)];
      const curl = 1 + 0.085 * sin(a * 6 + seed + d * 3) * sin(d * 9 + seed) * sin(d);
      return [cx + sin(d) * sin(a) * rx * curl, cy + cos(d) * ry * curl, cz + sin(d) * cos(a) * rz * curl];
    }, (i, j, vi, vj) => shade(wool, 0.72 + 0.3 * cos(vj / rows * 2.2) + 0.12 * sin(vi * 2.6 + vj * 2.9)), 0);
    fleece(0, lift + 0.17, 0, 0.135, 0.13, 0.215, 1);
    fleece(0, lift + 0.3, 0.225, 0.07, 0.065, 0.065, 4);
    s.use(SKIN);
    s.tube([[0, lift + 0.29, 0.22, 0.03], [0, lift + 0.285, 0.26, 0.06], [0, lift + 0.255, 0.33, 0.043], [0, lift + 0.235, 0.365, 0.026], [0, lift + 0.23, 0.37, 0.003]], skin_, 0, { sides: 8 });
    for (const side of [-1, 1]) {
      s.add('ball', skin_, [side * 0.085, lift + 0.305, 0.22], [0.06, 0.02, 0.03], 0, [0, 0, side * -0.45]);
      s.add('bead', '#0f0c10', [side * 0.045, lift + 0.295, 0.3], 0.012);
      for (const z of [-0.13, 0.12]) s.tube(standing ? [[side * 0.065, lift + 0.09, z, 0.034], [side * 0.067, 0.09, z, 0.021], [side * 0.067, 0.02, z + 0.004, 0.024], [side * 0.067, 0, z + 0.006, 0.02]]
        : [[side * 0.07, lift + 0.08, z, 0.034], [side * 0.1, lift + 0.02, z + 0.03, 0.022], [side * 0.09, lift, z + 0.1, 0.02]], (turn, stop, cell) => (cell > 1.9 ? '#231a18' : skin_), 0, { sides: 6, steps: 1 });
    }
    s.use(STRANDS);
    s.add('pea', wool, [0, lift + 0.17, -0.225], [0.035, 0.055, 0.035]);
  },
  /** Bronze and horn panes. The flame inside is far brighter than anything round it. */
  lantern(s) {
    const [bronze, bright] = ['#8a5a26', '#d9952b'];
    const hot = [['#ff9a2e', 3.2], ['#ffd27a', 6]].map(([tint, power]) => new THREE.Color(tint).multiplyScalar(power));
    s.use(WAX);
    s.tube([[0, 0.065, 0, 0.095], [0, 0.16, 0, 0.112], [0, 0.26, 0, 0.095]], hot[0], 0, { sides: 12, steps: 1 });
    s.use(GILT);
    for (const [y, r, h] of [[0.02, 0.125, 0.04], [0.055, 0.135, 0.022], [0.265, 0.12, 0.024]]) s.add('rod', y > 0.05 && y < 0.06 ? bright : bronze, [0, y, 0], [r, h, r]);
    for (let n = 0; n < 6; n++) { const a = n / 6 * TAU; s.tube([[sin(a) * 0.115, 0.05, cos(a) * 0.115, 0.012], [sin(a) * 0.13, 0.16, cos(a) * 0.13, 0.012], [sin(a) * 0.112, 0.265, cos(a) * 0.112, 0.012]], bronze, 0, { sides: 5 }); }
    s.tube([[0, 0.27, 0, 0.125], [0, 0.31, 0, 0.09], [0, 0.35, 0, 0.045], [0, 0.37, 0, 0.05], [0, 0.385, 0, 0.004]], (turn, stop) => (stop > 2 ? bright : bronze), 0, { sides: 12 });
    s.use(WAX);
    for (let n = 0; n < 6; n++) { const a = (n + 0.5) / 6 * TAU; s.add('bead', hot[1], [sin(a) * 0.1, 0.31, cos(a) * 0.1], 0.013); }
    s.use(METAL);
    loop(s, bright, [0, 0.445, 0], 0.062, 0.011);
  },
});
/** Each thread is wound in its own pattern as well as its own colour: bars, waves or diamonds. */
THREADS.forEach((colour, n) => {
  ITEMS[`thread${n}`] = s => {
    s.use(LEATHER);
    for (const y of [0.015, 0.225]) s.add('rod', C.wood, [0, y, 0], [0.085, 0.03, 0.085]);
    s.add('rod', C.woodDark, [0, 0.25, 0], [0.03, 0.04, 0.03]);
    s.use(CLOTH);
    const [columns, rows] = [24, 12];
    const pale = blend(colour, '#fff6e0', 0.6);
    s.sheet(columns, rows, (i, j) => { const a = -PI + (i % columns) / columns * TAU; const r = 0.05 + 0.028 * sin(j / rows * PI) ** 0.5; return [sin(a) * r, 0.215 - 0.19 * j / rows, cos(a) * r]; },
      (i, j) => ([j % 4 < 2, (j + (abs(i % 8 - 4) > 1 ? 1 : 0) + (i % 8 > 4 ? 1 : 0)) % 4 < 2, abs(i % 6 - 2.5) + abs(j % 6 - 2.5) < 2.6][n] ? pale : colour), 0);
  };
});
ITEMS.thread = ITEMS.thread0;

const itemShapes = new Map();
/** Items share one geometry per kind for as long as the page is open. */
function itemMesh(kind, floorPiece = false, close = false) {
  const name = `${kind}-${floorPiece}-${close}`;
  if (!itemShapes.has(name)) {
    const s = sculpt(close);
    ITEMS[kind]?.(s, floorPiece);
    itemShapes.set(name, s.geometry());
  }
  const mesh = new THREE.Mesh(itemShapes.get(name), living);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Something lying on the floor, waiting to be picked up. */
export function createItem(kind, { close = false } = {}) {
  const group = new THREE.Group();
  const body = itemMesh(kind, true, close);
  // Tip the flat things up so that the camera sees their best side.
  if (kind === 'letter') body.rotation.x = -0.42;
  if (kind === 'scroll') body.rotation.set(0.25, 0, 0.3);
  if (kind === 'key' || kind === 'study' || kind === 'great') body.rotation.set(-0.2, 0, -0.45);
  group.add(body);
  // A lamb stands where it is. Everything else hangs in the air and turns, to catch the eye.
  return { group, stands: kind === 'lamb', dispose() { group.remove(body); } };
}

/* ------------------------------------------------------------------ captain */

const BRONZE = '#5c4326';
const IRON = '#33363f';
const EDGE = '#8d6630';
const BLOOD = '#560b16';

// The stage looks from equal parts x and z. This is how far along each the captain's light stands from him.
const CAMERA_SIDE = 1.6;

/** What each soldier wears. Patrols are told apart by colour and by what they carry, and their banners match. */
const UNIFORMS = {
  captain: { cloak: BLOOD, tunic: '#5a0f18', crest: '#8f1522' },
  spear: { cloak: '#8f1420', tunic: '#6d1019', crest: '#c22a30' },
  torch: { cloak: '#1d1b26', tunic: '#2b2833', crest: '#d9742a' },
  horse: { cloak: '#1f52a0', tunic: '#173a70', crest: '#dbe4f6' },
};
function buildSoldier(kind, close) {
  const { cloak, tunic, crest } = UNIFORMS[kind];
  const s = sculpt(close);
  const leather = '#2a1712';
  const body = bodyOf({ girth: 0.98, shoulders: 1.32, waist: 0.92 });

  // Tunic, then two rows of leather strips tipped with metal.
  drape(s, body, { folds: 9, rows: 5, top: 0.54, hem: 0.27, tint: tunic, bone: skirt, tatter: 0.05 });
  for (const [count, high, low, off, tint] of [[18, 0.56, 0.32, 0.04, leather], [18, 0.57, 0.43, 0.056, '#321a11']]) {
    for (let n = 0; n < count; n++) {
      const middle = (n + (low > 0.4 ? 0.5 : 0)) / count * TAU;
      const at = (i, j) => body(middle + (i / 2 - 0.5) * 0.31, [high, mix(high, low, 0.45), mix(high, low, 0.88), low - (i === 1 ? 0.012 : 0)][j], off + j * 0.008 + (i === 1 ? 0.008 : 0));
      s.use(LEATHER);
      s.sheet(2, 3, at, (i, j, vi, vj) => (j === 2 ? EDGE : shade(tint, 0.6 + 0.2 * vj)), skirt);
    }
  }
  limbs(s, { tone: '#1d110d', sleeve: tunic, cuff: leather, short: true, thick: 1.25, shoe: leather });

  // A muscled cuirass, dented and dull.
  s.use(METAL);
  const [columns, rows] = close ? [20, 10] : [32, 15];
  s.sheet(columns, rows, (i, j) => {
    const angle = -PI + (i % columns) / columns * TAU;
    const y = mix(1.0, 0.52, j / rows);
    const front = ramp(0.1, 0.8, cos(angle));
    const x = abs(sin(angle));
    const muscle = 0.026 * bump(y - 0.84, 0.06) * bump(x - 0.4, 0.26) - 0.016 * bump(x, 0.07) * ramp(0.9, 0.84, y) + 0.011 * bump(x - 0.2, 0.13) * (sin((y - 0.55) * 62) * 0.5 + 0.5) * ramp(0.78, 0.72, y);
    return body(angle, y, 0.032 + muscle * front + (j === rows ? 0.02 : 0));
  }, (i, j) => (j < 1 || j > rows - 3 ? EDGE : BRONZE), torso);
  s.add('rod', EDGE, body(0, 0.86, 0.045), [0.052, 0.024, 0.052], B.chest, [PI / 2 - 0.12, 0, 0]);
  sash(s, body, cloak, { y: 0.61, wide: 0.06, off: 0.06, ends: 0.26 });

  for (const [side, out] of [['L', 1], ['R', -1]]) {
    // Layered shoulder plates, bracers and greaves.
    s.use(METAL);
    const across = close ? 10 : 20;
    for (const [rise, size, inner] of [[0, 1.2, 0.8], [0.022, 1.06, 0.7], [0.044, 0.9, 0.05]]) s.sheet(across, 3, (i, j) => {
      const angle = (i % across) / across * TAU;
      // The lower plates start under the one above.
      const down = mix(inner, 1.55, [0, 0.45, 0.82, 1][j]);
      return [out * (ARM + 0.012) + sin(angle) * sin(down) * 0.128 * size, 0.835 + rise + cos(down) * 0.12 * size, cos(angle) * sin(down) * 0.135 * size];
    }, (i, j) => (j === 2 ? EDGE : IRON), B[`arm${side}`]);
    const x = out * ARM;
    s.tube([[x, 0.63, 0, 0.056], [x, 0.62, 0, 0.066], [x, 0.56, 0, 0.06], [x, 0.49, 0, 0.052], [x, 0.48, 0, 0.044]], (turn, stop, cell) => (cell < 1 || cell > 3 ? EDGE : IRON), B[`fore${side}`]);
    const leg = out * REST.legL[0];
    s.tube([[leg, 0.33, 0.016, 0.05], [leg, 0.31, 0.02, 0.082], [leg, 0.22, 0.004, 0.076], [leg, 0.1, 0.004, 0.062], [leg, 0.085, 0.004, 0.05]], (turn, stop, cell) => (cell < 1.2 || cell > 3 ? EDGE : IRON), B[`shin${side}`]);
  }

  // Sword at the left hip, on a belt over the shoulder.
  s.use(LEATHER);
  slant(s, body, leather, { width: 0.05, off: 0.066 });
  const tilt = [0.5, 0, 0.12];
  const along = drop => [0.31 + drop * 0.12, 0.56 - drop * 0.87, 0.06 - drop * 0.47];
  s.add('box', leather, along(0.26), [0.045, 0.44, 0.09], B.hips, tilt);
  s.add('rod', '#8d7b60', along(-0.08), [0.022, 0.12, 0.026], B.hips, tilt);
  s.use(METAL);
  for (const drop of [0.05, 0.27, 0.48]) s.add('box', EDGE, along(drop), [0.056, 0.035, 0.1], B.hips, tilt);
  s.add('box', EDGE, along(-0.005), [0.05, 0.04, 0.15], B.hips, tilt);
  s.add('ball', EDGE, along(-0.16), 0.038, B.hips, tilt);

  // A heavy cloak, torn along the bottom.
  s.use(CLOTH);
  drape(s, body, { from: 0.98, to: TAU - 0.98, folds: 11, rows: 16, top: 0.985, hem: 0.03, off: 0.085, flare: 0.17, depth: 0.05, tint: cloak, bone: trailing, seed: 2, tatter: 0.2, grime: 0.75 });
  const round_ = close ? 20 : 28;
  s.sheet(round_, 5, (i, row) => {
    const j = row * 1.6;
    const angle = -PI + (i % round_) / round_ * TAU;
    return body(angle, 1.02 - j * 0.013 - 0.05 * max(0, cos(angle)) * j / 8, 0.035 + 0.045 * sin(j / 8 * PI * 0.85) + 0.008 * sin(j * 2.2 + angle * 2));
  }, (i, j, vi, vj) => shade(cloak, 0.55 + 0.45 * abs(sin(vj * 1.76 + 0.4))), B.chest);
  s.use(METAL);
  s.add('rod', EDGE, body(-0.8, 0.93, 0.1), [0.044, 0.024, 0.044], B.chest, [PI / 2, -0.8, 0]);

  // Under the helmet there is nothing but darkness.
  s.use(VOID);
  s.sheet(12, 7, (i, j) => skull(-PI + (i % 12) / 12 * TAU, 0.001 + j / 7 * (PI - 0.002), -0.008), '#000000', B.head);
  s.tube([[0, 1.08, 0, 0.1], [0, 1.0, 0, 0.1], [0, 0.94, 0, 0.12]], '#020101', B.chest);

  // The helmet closes round that dark: two cheek plates with a slot between them, under a heavy brow.
  s.use(METAL);
  const shell = (angle, down) => {
    const [x, y, z] = skull(angle, down, 0.034);
    const low = max(0, -cos(down));
    return [x * (1 - 0.1 * low), y - low * 0.05, z + low * 0.05 * max(0, cos(angle))];
  };
  const bowl = angle => mix(1.04, 2.25, ramp(0.62, 0.74, round360(angle))) + 0.12 * ramp(2, 2.8, round360(angle));
  const [turns, drops] = close ? [32, 9] : [40, 12];
  s.sheet(turns, drops, (i, j) => { const angle = -PI + (i % turns) / turns * TAU; return shell(angle, max(0.001, bowl(angle) * j / drops)); }, (i, j, vi, vj) => shade(vj >= drops - 1 ? EDGE : BRONZE, 1 - 0.3 * ramp(1.2, 2.2, bowl(-PI + vi / turns * TAU) * vj / drops)), B.head);
  for (const side of [-1, 1]) {
    // Cheek plates curve in towards the slot.
    const [a, b] = close ? [6, 8] : [8, 11];
    s.sheet(a, b, (i, j) => { const v = j / b; const inner = mix(0.72, 0.24, ramp(0.36, 0.56, v)) + 0.12 * ramp(0.8, 1, v); const [x, y, z] = shell(side * mix(0.76, inner, i / a), mix(1.02, 2.42, v)); return [x, y, z + 0.02 * (i / a) ** 2]; }, (i, j) => (i === a - 1 || j === b - 1 ? EDGE : shade(BRONZE, 0.82)), B.head);
  }
  const ridge = close ? 16 : 24;
  s.sheet(ridge, 6, (i, j) => {
    const angle = mix(-1.5, 1.5, i / ridge);
    const [x, y, z] = shell(angle, 0.86 + 0.14 * abs(angle) + j / 6 * 0.24);
    const out = 0.034 * sin(j / 6 * PI) * (0.5 + 0.5 * cos(angle));
    return [x * (1 + out * 2), y - 0.014 * bump(angle, 0.3) * j, z + out];
  }, (i, j) => (j === 2 || j === 3 ? EDGE : shade(BRONZE, 0.9)), B.head);
  s.sheet(ridge, 4, (i, j) => { const angle = mix(1.5, TAU - 1.5, i / ridge); const [x, y, z] = shell(angle, 2.18); const v = j / 4; return [x * (1 + v * 0.35), y - v * 0.06, z * (1 + v * 0.42)]; }, (i, j) => (j === 3 ? EDGE : BRONZE), B.head);

  // A tall crest from brow to nape, ragged horsehair on a metal keel.
  const arc = (t, r) => [HEAD[1] + sin(t) * r, HEAD[2] - 0.01 + cos(t) * r];
  s.use(METAL);
  s.sheet(14, 2, (i, j) => { const [y, z] = arc(mix(0.72, 3.4, i / 14), 0.262 - 0.03 * abs(j - 1)); return [(j - 1) * 0.034, y, z]; }, EDGE, B.head);
  s.use(STRANDS);
  const hairs = close ? 26 : 44;
  for (const side of [-1, 1]) s.sheet(hairs, 4, (i, j) => {
    const t = mix(0.66, 3.6, i / hairs);
    const v = j / 4;
    const long = (0.16 + 0.05 * sin(clamp((t - 0.66) / 2.94) * PI)) * (1 - 0.16 * abs(sin(i * 1.9)) * v - 0.12 * max(0, sin(i * 0.7)) * v);
    const [y, z] = arc(t, 0.25 + v * long);
    return [side * 0.036 * sin(PI * (0.25 + 0.75 * v)) * (1 + 0.25 * sin(i * 1.5)), y, z - 0.02 * v];
  }, (i, j, vi, vj) => shade(crest, (0.5 + 0.6 * abs(sin(vi * 0.75))) * (0.45 + 0.18 * vj)), B.head);
  if (kind === 'spear') {
    // A spear half as tall again as he is. It stands on the ground, so it doesn't move with his hand.
    s.use(LEATHER);
    s.tube([[-0.42, 0, 0.24, 0.02], [-0.42, 1, 0.24, 0.022], [-0.42, 1.86, 0.24, 0.018]], '#b98a55', B.hips, { sides: 6, steps: 1 });
    s.use(METAL);
    s.tube([[-0.42, 1.84, 0.24, 0.026], [-0.42, 1.93, 0.24, 0.028], [-0.42, 1.98, 0.24, 0.062], [-0.42, 2.22, 0.24, 0.002]], '#cfd8ea', B.hips, { sides: 6, steps: 1, flat: 0.6 });
  }
  return s.geometry();
}

/** An iron-bound torch. It has its own mesh so that it can stay upright in his fist. */
function buildTorch(close) {
  const s = sculpt(close);
  s.use(LEATHER);
  s.tube([[0, -0.26, 0, 0.004], [0, -0.25, 0, 0.022], [0, 0.05, 0, 0.026], [0, 0.32, 0, 0.034]], '#3c2417', 0);
  for (let n = 0; n < 5; n++) s.add('strap', '#5b4a38', [0, 0.27 + n * 0.028, 0], [0.05 + n * 0.005, 0.05 + n * 0.005, 0.1], 0, [PI / 2 + 0.15, 0, 0]);
  s.use(METAL);
  s.tube([[0, 0.3, 0, 0.036], [0, 0.34, 0, 0.066], [0, 0.42, 0, 0.09], [0, 0.44, 0, 0.094], [0, 0.44, 0, 0.07], [0, 0.4, 0, 0.004]], (turn, stop, cell, across) => (cell > 3.4 ? '#120b08' : floor(across * 8) % 2 ? IRON : '#2b2a2d'), 0, { sides: close ? 8 : 16, steps: 1 });
  return s.geometry();
}

/** Three nested tongues of fire. The outer two are turned inside out, so each shows only as a rim round the next. */
function buildFlame(close) {
  const s = sculpt(close);
  const [columns, rows] = close ? [9, 8] : [12, 10];
  for (const [tint, wide, tall, inward] of [[new THREE.Color('#ff4408').multiplyScalar(1.7), 0.125, 0.46, 1], [new THREE.Color('#ff9a1c').multiplyScalar(2.6), 0.092, 0.35, 1], [new THREE.Color('#ffe08a').multiplyScalar(5), 0.058, 0.23, 0]]) {
    s.sheet(columns, rows, (i, j) => {
      const angle = (inward ? -1 : 1) * (i % columns) / columns * TAU;
      const v = 1 - j / rows;
      const r = wide * max(0, sin((v * 0.84 + 0.16) ** 0.62 * PI)) ** 0.9 * (1 + 0.14 * sin(angle * 3 + v * 5));
      return [sin(angle) * r + 0.035 * sin(v * 4.5) * v, v * tall, cos(angle) * r + 0.02 * sin(v * 6) * v];
    }, tint, 0);
  }
  return s.geometry();
}

const officers = new Map();
/** Sculpted once and kept. */
function officer(name, build) {
  if (!officers.has(name)) officers.set(name, build());
  return officers.get(name);
}

/** `kind` is captain, spear, torch or horse. `lit` is off for patrols, who would be too many real lights. The town gives them pools of light instead. */
export function createCaptain({ close = false, kind = 'captain', lit = true, material = looming } = {}) {
  // Only the captain and the torch patrol carry fire.
  const burns = kind === 'captain' || kind === 'torch';
  const group = new THREE.Group();
  const person = new THREE.Group();
  // Longer and leaner than the clerks, with a small helmet on wide shoulders.
  person.scale.set(1.24, 1.48, 1.24);
  const { bones, skeleton } = createRig();
  bones.head.scale.setScalar(0.8);
  person.add(bones.hips, skin(officer(`${kind} ${close}`, () => buildSoldier(kind, close)), material, skeleton));
  const torch = new THREE.Mesh(officer(`torch pole ${close}`, () => buildTorch(close)), material);
  torch.castShadow = true;
  const flame = new THREE.Mesh(officer(`flame ${close}`, () => buildFlame(close)), glowing);
  const light = new THREE.PointLight('#ff8038', 18, 8, 1.4);
  torch.scale.setScalar(1.3);
  group.add(person);
  if (burns) group.add(torch, flame);
  if (lit) group.add(light);

  const pose = { ...NEUTRAL };
  const last = new THREE.Vector3();
  const hand = new THREE.Vector3();
  let gait = 0;
  let stride = 0;
  return {
    group,
    /** The man himself, apart from what he carries or rides. */
    person,
    /** How far through his stride he is, and how briskly he walks from 0 to 1. */
    step: () => [stride, gait],
    update(seconds, clock, still) {
      // His pace comes from the ground he covers, so his boots land where they should.
      const moved = min(0.3, hypot(group.position.x - last.x, group.position.z - last.z));
      last.copy(group.position);
      const pace = seconds > 0 ? moved / seconds : 0;
      gait += (clamp(pace / 1.2) - gait) * (still ? 1 : smooth(8, seconds));
      stride += moved * 2.7;
      const swing = sin(stride);
      const breath = still ? 0 : sin(clock * 1.1);
      // He drops onto each step and holds there, and his head turns slowly on its own.
      const fall = abs(cos(stride)) ** 1.6;
      Object.assign(pose, NEUTRAL, {
        y: gait * (0.04 * fall - 0.035), lean: 0.03 + gait * 0.06 + 0.008 * breath, roll: gait * 0.055 * swing, twist: gait * 0.1 * swing,
        nod: -0.02, look: still ? 0 : (1 - gait * 0.5) * 0.45 * sin(clock * 0.55) - gait * 0.1 * swing,
        rx: -0.42, ry: 0.86 + 0.012 * breath, rz: 0.24 + gait * 0.02 * swing,
        lx: 0.33, ly: 0.66, lz: 0.16 - gait * 0.04 * swing,
        legL: -gait * 0.6 * swing - 0.05, legR: gait * 0.6 * swing + 0.05,
        shinL: gait * 0.7 * max(0, -cos(stride + 0.5)), shinR: gait * 0.7 * max(0, cos(stride + 0.5)),
        cloak: 0.03 + gait * 0.2 + (still ? 0 : 0.025 * sin(clock * 1.3) + gait * 0.05 * sin(stride * 2)),
      });
      // The torch patrol hold theirs low and wide, so the flame never hides a face.
      if (kind === 'torch') Object.assign(pose, { rx: -0.52, ry: 0.68, rz: 0.12 });
      // A rider sits with his knees out and the reins in one hand.
      if (kind === 'horse') Object.assign(pose, { y: 0, lean: 0.04 + gait * 0.05, roll: 0, twist: 0, rx: -0.1, ry: 0.66, rz: 0.36, legL: -0.95, legR: -0.95, shinL: 0.95, shinR: 0.95 });
      applyPose(bones, pose);
      for (const [leg, out] of [['legL', 1], ['legR', -1]]) bones[leg].rotation.z = kind === 'horse' ? out * 0.5 : 0;
      bones.tail.rotation.z = still ? 0 : 0.05 * sin(clock * 1.1) + gait * 0.1 * sin(stride - 0.7);
      if (!burns) return;
      person.updateMatrixWorld(true);
      bones.foreR.localToWorld(hand.set(0, 0.42 - REST.foreR[1], 0.01));
      group.worldToLocal(hand);
      torch.position.copy(hand);
      const tip = kind === 'torch' ? 0.55 : 0.12;
      torch.rotation.set(0.16, 0, tip);
      flame.position.set(hand.x - 0.54 * sin(tip), hand.y + 0.54 * cos(tip), hand.z + 0.09);
      // The light leans from the flame to the side the camera sees, so that he is lit whichever way he faces.
      const [towards, away] = [cos(group.rotation.y), sin(group.rotation.y)];
      light.position.set(mix(CAMERA_SIDE * (towards - away), flame.position.x, 0.35), flame.position.y + 0.5, mix(CAMERA_SIDE * (towards + away), flame.position.z, 0.35));
      const lick = still ? 0 : 0.09 * sin(clock * 17) + 0.06 * sin(clock * 29 + 1);
      flame.scale.set(1.25 - lick * 0.5, 1.2 + lick, 1.25 - lick * 0.5);
      flame.rotation.set(still ? 0 : -gait * 0.25 + 0.07 * sin(clock * 11), still ? 0 : clock * 3, still ? 0 : 0.09 * sin(clock * 13));
      light.intensity = 18 * (1 + lick * 0.8);
    },
  };
}

/* -------------------------------------------------------------------- Herod */

const PURPLE = '#4d1a72';
const NIGHT = '#2c0f46';
const PELT = '#4b4548';
const PALLOR = '#8f8478';

/** Rough fur: deep folds with a ragged edge, light and dark by the tuft. */
const fur = (s, surface, options) => {
  s.use(STRANDS);
  drape(s, surface, { depth: 0.05, flare: 0.05, tint: PELT, tatter: 0.3, grime: 0.55, pattern: (fold, part, v) => shade(PELT, 0.7 + 0.5 * abs(sin(fold * 5.1 + part * 6 + v * 9))), ...options });
};

function buildHerod(close) {
  const s = sculpt(close);
  const body = bodyOf({ girth: 1.12, shoulders: 1.36, belly: 0.05 });
  const inFront = angle => cos(angle) > 0.62;
  gown(s, body, { hem: angle => 0.05 - 0.2 * max(0, cos(angle)) ** 8, tint: PURPLE, trim: C.trim, trimAt: 0.9, seed: 2, hidden: (angle, high, low) => !inFront(angle) && high < 0.9 && low > 0.16 });
  drape(s, body, { from: 0.62, to: TAU - 0.62, folds: 11, rows: 13, top: 0.98, hem: 0.06, off: 0.04, flare: 0.05, depth: 0.042, tint: NIGHT, trim: C.trim, trimAt: 0.93, bone: skirt, seed: 5 });
  s.use(GILT);
  for (const side of [-1, 1]) s.tube([0.95, 0.8, 0.62, 0.45, 0.28, 0.08].map((y, n) => [...body(side * 0.62, y, 0.07 + 0.012 * n), 0.026]), C.trim, skirt, { sides: 6, steps: 1, flat: 0.7 });
  // Gold plaques down the front, each with a stone.
  for (const [y, size] of [[0.66, 0.05], [0.42, 0.046], [0.27, 0.05]]) {
    s.use(GILT);
    s.add('rod', '#ffce5c', body(0, y, 0.022), [size, 0.02, size], skirt, [PI / 2, 0, 0]);
    s.use(POLISH);
    s.add('pea', '#b30f22', body(0, y, 0.036), [size * 0.5, size * 0.5, 0.014], skirt);
  }
  sash(s, body, C.trim, { y: 0.55, wide: 0.1, off: 0.05, ends: 0.3 });
  limbs(s, { tone: PALLOR, sleeve: PURPLE, cuff: C.trim, thick: 1.35, shoe: '#2a1420' });
  // Long bony fingers, curled as if round something, and heavy rings.
  for (const [side, out] of [['L', 1], ['R', -1]]) {
    const [x, fore] = [out * ARM, B[`fore${side}`]];
    s.use(SKIN);
    s.add('ball', PALLOR, [x, 0.425, 0.005], [0.05, 0.06, 0.056], fore);
    for (let n = 0; n < 4; n++) {
      const at = x + (n - 1.5) * 0.027;
      s.tube([[at, 0.4, 0.02, 0.014], [at, 0.355, 0.032, 0.015], [at, 0.325, 0.062, 0.012], [at, 0.325, 0.092, 0.003]], (turn, stop) => (stop > 2.4 ? '#2a1c1a' : PALLOR), fore, { sides: 5, steps: 1 });
    }
    s.use(GILT);
    for (const n of [0, 2]) s.add('strap', '#ffce5c', [x + (n - 1.5) * 0.027, 0.372, 0.028], [0.019, 0.019, 0.06], fore, [PI / 2, 0, 0]);
  }

  // A bearskin across his shoulders, two layers deep.
  const shoulders = (x, y) => { const t = ramp(0.95, 0.72, y) * 0.5; return [B.chest, 1 - t, x > 0 ? B.armL : B.armR, t]; };
  fur(s, body, { from: 0.42, to: TAU - 0.42, folds: 12, rows: 9, top: 0.98, hem: 0.66, off: 0.09, flare: 0.09, tatter: 0.18, bone: shoulders, seed: 1 });
  fur(s, body, { from: 0.5, to: TAU - 0.5, folds: 11, rows: 6, top: 1.0, hem: 0.84, off: 0.15, flare: 0.08, tatter: 0.09, bone: shoulders, seed: 6 });
  s.use(GILT);
  for (const side of [-1, 1]) s.add('rod', '#ffce5c', body(side * 0.62, 0.84, 0.2), [0.05, 0.026, 0.05], B.chest, [PI / 2 - 0.2, side * 0.62, 0]);
  s.tube([-0.62, -0.31, 0, 0.31, 0.62].map((angle, n) => [...body(angle, [0.84, 0.77, 0.74, 0.77, 0.84][n], [0.2, 0.11, 0.07, 0.11, 0.2][n]), 0.016]), '#ffce5c', B.chest, { sides: 6 });

  blankHead(s, { tone: PALLOR, hairTone: '#15100f', thick: true });
  s.use(STRANDS);
  HAIR.Long(s, '#151011', {});
  beard(s, '#151011', 0.05, 0.34);
  moustache(s, '#151011');

  // The crown: a purple cap inside a tall wall of blades.
  s.use(CLOTH);
  cap(s, PURPLE, () => 0.8, 0.066, { columns: 28, rows: 8 });
  s.use(GILT);
  const points = 11;
  const columns = points * (close ? 2 : 4);
  const spike = column => { const i = column % columns; const part = (i / columns * points) % 1; return (1 - 2 * abs(part - 0.5)) ** 1.25 * (0.8 + 0.2 * sin(floor(i / columns * points) * 2.4 + 1)); };
  s.sheet(columns, 5, (i, j) => {
    const angle = -PI + (i % columns) / columns * TAU;
    const [x, y, z] = skull(angle, 0.8 + 0.2 * (1 - cos(angle)) / 2, 0.066);
    const up = [0, 0.045, 0.06, 0.1, 0.1 + 0.12 * spike(i), 0.1 + 0.27 * spike(i)][j];
    const out = [1, 1.05, 1, 1.01, 1.04, 1.08][j];
    return [x * out, y + up, (z - HEAD[2]) * out + HEAD[2]];
  }, (i, j) => (j === 0 ? '#ffe08a' : j === 1 ? '#b8781c' : '#ffc648'), B.head);
  for (let n = 0; n < points; n++) {
    const angle = -PI + (n + 0.5) / points * TAU;
    const [x, y, z] = skull(angle, 0.8 + 0.2 * (1 - cos(angle)) / 2, 0.066);
    s.use(POLISH);
    s.add('pea', n % 2 ? '#1f7f86' : '#c01024', [x * 1.05, y + 0.08, (z - HEAD[2]) * 1.05 + HEAD[2]], [0.024, 0.03, 0.024], B.head);
  }
  return s.geometry();
}

/** The bearskin over his legs. It is modelled where it lies, foot of the couch at x = 0, and hangs over the front edge. */
function buildBedding(close) {
  const s = sculpt(close);
  const [columns, rows] = close ? [22, 12] : [34, 18];
  s.use(STRANDS);
  s.sheet(columns, rows, (i, j) => {
    const [u, v] = [i / columns, j / rows];
    const across = mix(-0.95, 1.25, u);
    const over = max(0, across - 0.82);
    const x = 1.26 * v + (j === rows ? 0.05 * sin(i * 2.3) : 0) - 0.04;
    const legs = 0.92 * bump(across + 0.02, 0.8) * ramp(-0.25, 0.25, v) * (1 - 0.25 * bump(v - 0.45, 0.2));
    const ruck = 0.025 * sin(across * 9 + v * 5) + 0.02 * sin(v * 17 + across * 4);
    const ragged = i === columns ? 0.05 * abs(sin(j * 2.7)) : 0;
    return [x, 0.78 + (legs + ruck) * ramp(0.97, 0.76, abs(across)) - over * 1.05 + ragged, min(across, 0.82) + 0.09 * sin(min(1, over * 5) * PI / 2)];
  }, (i, j, vi, vj) => shade(j >= rows - 2 ? '#7d7478' : PELT, 0.6 + 0.55 * abs(sin(vi * 1.9 + vj * 0.8) * sin(vj * 1.3 + vi * 0.4))), 0);
  return s.geometry();
}
function buildPillow(close) {
  const s = sculpt(close);
  s.use(CLOTH);
  const [columns, rows] = close ? [16, 10] : [22, 14];
  // A long bolster across the head of the couch, tied at both ends.
  s.sheet(columns, rows, (i, j) => {
    const [a, v] = [(i % columns) / columns * TAU, j / rows * 2 - 1];
    const r = max(0.001, 0.17 * (1 - abs(v) ** 6) ** 0.5 * (1 + 0.04 * sin(a * 5)));
    return [1.02 + sin(a) * r * 1.2, 0.88 + cos(a) * r * 0.85, -v * 0.62];
  }, (i, j) => (j < 2 || j > rows - 3 ? C.trim : '#7a1f3a'), 0);
  return s.geometry();
}

/**
 * Herod on his couch. The group's origin is the middle of the couch on the floor, with the mattress at 0.75 and his head
 * towards +x. He either lies, or sits on the front edge facing the camera, and is on the way between the two for an instant.
 */
export function createHerod({ close = false } = {}) {
  const size = 1.62;
  const tall = 1.86;
  const group = new THREE.Group();
  const person = new THREE.Group();
  // Long in the back and small in the head, which makes a giant of him.
  person.scale.set(size, tall, size);
  const { bones, skeleton } = createRig();
  const body = skin(buildHerod(close), living, skeleton);
  body.boundingSphere.radius = 1.7;
  person.add(bones.hips, body);
  const covers = new THREE.Mesh(buildBedding(close), living);
  const pillow = new THREE.Mesh(buildPillow(close), living);
  for (const mesh of [covers, pillow]) mesh.castShadow = mesh.receiveShadow = true;
  covers.position.x = -1.3;
  group.add(person, covers, pillow);

  // Lying, his back is on the couch and his left side is towards the camera.
  const lying = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
  const sitting = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), PI / 4);
  const hipsLying = new THREE.Vector3(-0.52, 0.98, 0.02);
  const hipsSitting = new THREE.Vector3(-0.12, 0.92, 0.5);
  const offset = new THREE.Vector3();
  const pose = { ...NEUTRAL };
  let up = 0;
  let roused = 0;
  return {
    group,
    /** `mood` is 'asleep', 'stir' or 'awake'. */
    update({ mood }, seconds, clock, still) {
      const [wantUp, wantRoused] = [Number(mood === 'awake'), Number(mood !== 'asleep')];
      // Up in a fifth of a second, and down again slowly.
      const towards = (from, to, rise, fall) => (still ? to : from < to ? min(to, from + seconds / rise) : max(to, from - seconds / fall));
      up = towards(up, wantUp, 0.2, 1);
      roused = towards(roused, wantRoused, 0.16, 0.7);
      const t = still ? 0 : clock;
      const rise = 1 - (1 - up) ** 2;
      const stir = ramp(0, 1, roused);
      const breath = still ? 0 : sin(t * 1.25);
      // Asleep, his hanging hand jerks now and then.
      const twitch = still ? 0 : ramp(0.965, 1, sin(t * 0.83)) * sin(t * 31) * (1 - stir);
      const shake = still ? 0 : sin(t * 37) * stir * (1 - rise);
      const bed = {
        ...NEUTRAL, lean: mix(0.03, 0.66, stir), nod: mix(0.12, 0.2, stir) + 0.03 * shake, look: mix(0.3, 0.9, stir), tilt: mix(0.1, 0, stir),
        rx: -0.02, ry: 0.68, rz: 0.27 + 0.015 * breath,
        lx: mix(0.55, 0.46, stir), ly: mix(0.76, 1.12, stir) + 0.03 * twitch, lz: mix(-0.12, 0.3, stir) + 0.05 * twitch + 0.012 * shake,
        legL: 0, legR: 0, shinL: 0, shinR: 0,
      };
      const heave = still ? 0 : sin(t * 4.2);
      const seat = {
        ...NEUTRAL, lean: 0.12 + 0.015 * heave, nod: -0.02, look: 0, rx: -0.47, ry: 0.5, rz: 0.14, lx: 0.47, ly: 0.5, lz: 0.14,
        legL: -PI / 2 + 0.05, legR: -PI / 2 + 0.05, shinL: PI / 2 - 0.05, shinR: PI / 2 - 0.05,
      };
      for (const key of KEYS) pose[key] = mix(bed[key], seat[key], rise);
      applyPose(bones, pose);
      // He sinks into the mattress.
      const flat = mix(0.76, 1, rise);
      bones.hips.scale.set(1, 1, flat);
      bones.head.scale.set(0.86, 0.8, 0.86 / flat);
      const swell = 1 + mix(0.05 * breath, 0.02 * heave, rise);
      bones.chest.scale.set(1, 1, swell);
      // In bed his robe lies flat along his legs. Sitting, it has to reach the floor from a high couch.
      const slim = mix(0.5, 1, rise);
      for (const side of ['L', 'R']) {
        bones[`leg${side}`].scale.set(slim, mix(0.74, 1.25, rise), slim);
        bones[`shin${side}`].scale.set(1, mix(0.7, 1.5, rise), 1);
      }
      person.quaternion.slerpQuaternions(lying, sitting, rise);
      person.position.lerpVectors(hipsLying, hipsSitting, rise).sub(offset.set(0, REST.hips[1] * tall, 0).applyQuaternion(person.quaternion));
      // The covers are flung to the foot of the couch as he rises.
      covers.scale.set(mix(1, 0.42, rise), 1 + 0.015 * breath * (1 - rise), 1);
    },
    /** The material and grain are shared. */
    dispose() { for (const mesh of [body, covers, pillow]) mesh.geometry.dispose(); skeleton.dispose(); },
  };
}

/* --------------------------------------------------------------- Bethlehem */

const marching = createMaterial(0.3, '#5a6fa6', 1.1);
/** A flat emblem for each patrol, built from pieces so its outline reads from across a room. */
const EMBLEMS = {
  /** Two long shafts crossed, with small sharp points. */
  spear(s, gold) {
    for (const side of [-1, 1]) {
      const [c, n] = [cos(0.62), side * sin(0.62)];
      const at = (x, y) => [x * c + y * n, y * c - x * n, side * 0.004];
      s.sheet(1, 1, (i, j) => at((i - 0.5) * 0.034, mix(0.15, -0.29, j)), gold, 0);
      s.sheet(2, 2, (i, j) => at((i - 1) * [0.001, 0.056, 0.001][j], [0.3, 0.17, 0.12][j]), '#f4f6ff', 0);
    }
  },
  /** A short thick handle under a big red flame. */
  torch(s, gold) {
    s.sheet(1, 1, (i, j) => [(i - 0.5) * mix(0.075, 0.05, j), mix(-0.06, -0.28, j), 0.005], gold, 0);
    s.add('box', gold, [0, -0.055, 0], [0.19, 0.045, 0.02]);
    const flame = (size, tint, lift) => s.sheet(2, 6, (i, j) => { const v = 1 - j / 6; return [(i - 1) * size * 0.135 * max(0.004, sin((v * 0.8 + 0.2) ** 0.7 * PI)) + 0.03 * size * sin(v * 5), v * 0.33 * size - 0.03, lift]; }, tint, 0);
    flame(1, new THREE.Color('#ff5a1c').multiplyScalar(2), 0.006);
    flame(0.58, new THREE.Color('#ffd257').multiplyScalar(2), 0.012);
  },
  horse(s, gold) {
    s.add('ball', gold, [-0.01, -0.02, 0], [0.15, 0.075, 0.013]);
    s.tube([[0.09, -0.01, 0, 0.055], [0.15, 0.08, 0, 0.044], [0.18, 0.15, 0, 0.036], [0.235, 0.12, 0, 0.026], [0.26, 0.09, 0, 0.02]], gold, 0, { flat: 0.2 });
    s.add('box', gold, [0.165, 0.195, 0], [0.02, 0.05, 0.012]);
    s.tube([[-0.14, 0.01, 0, 0.026], [-0.21, 0.03, 0, 0.03], [-0.25, -0.05, 0, 0.022], [-0.25, -0.11, 0, 0.004]], gold, 0, { flat: 0.2 });
    for (const [x, knee, foot] of [[-0.11, -0.13, -0.18], [-0.07, -0.05, -0.1], [0.08, 0.07, 0.03], [0.11, 0.2, 0.17]]) s.tube([[x, -0.06, 0, 0.03], [knee, -0.13, 0, 0.018], [foot, -0.23, 0, 0.018]], gold, 0, { flat: 0.4, steps: 1 });
  },
};
const banners = new Map();
/** A square flag hung from a crossbar, as the legions carried them, with a gilded eagle's claw for a tip. */
function banner(kind, close) {
  const name = `${kind}-${close}`;
  if (!banners.has(name)) {
    const s = sculpt(close);
    // Bigger on the TV, and the cloth starts as high above his crest.
    const size = close ? 1.1 : 1.45;
    const top = 2.15 + 0.68 * size;
    s.use(LEATHER);
    s.tube([[0, 0, 0, 0.022], [0, 1.2, 0, 0.024], [0, top + 0.12, 0, 0.02]], '#4a3020', 0, { steps: 1 });
    s.add('rod', '#6d4a2c', [0, top, 0.035], [0.022, 0.86 * size, 0.022], 0, [0, 0, PI / 2]);
    s.use(CLOTH);
    const [columns, rows] = close ? [12, 7] : [18, 10];
    s.sheet(columns, rows, (i, j) => { const [u, v] = [i / columns, j / rows]; return [(u - 0.5) * 0.76 * size, top - 0.01 - v * 0.68 * size, 0.06 + 0.018 * sin(u * 14) * (0.3 + v)]; },
      (i, j) => (i === 0 || i === columns - 1 || j === rows - 1 || j === 0 ? '#d9952b' : UNIFORMS[kind].cloak), 0);
    for (let n = 0; n < 9; n++) s.tube([[(n - 4) * 0.09 * size, 2.15, 0.06, 0.02], [(n - 4) * 0.09 * size, 2.06, 0.065, 0.024]], '#d9952b', 0, { sides: 5, steps: 1, flat: 0.4 });
    s.use(GILT);
    for (const side of [-1, 1]) s.add('ball', '#ffc648', [side * 0.45 * size, top, 0.035], 0.036);
    s.add('ball', '#ffc648', [0, top + 0.16, 0], [0.05, 0.05, 0.05]);
    s.tube([[0, top + 0.18, 0, 0.034], [0, top + 0.3, 0, 0.055], [0, top + 0.42, 0, 0.004]], '#ffdb70', 0, { flat: 0.4 });
    // The emblem is drawn round its own middle and moved onto the cloth afterwards.
    const from = s.count();
    s.use(WAX);
    EMBLEMS[kind](s, new THREE.Color('#ffd257').multiplyScalar(1.5));
    s.shift(from, 1.2 * size, [0, top - 0.34 * size, 0.105]);
    banners.set(name, s.geometry());
  }
  return banners.get(name);
}

/** One of the three patrols: `kind` is spear, torch or horse. Its banner always faces the viewer. The town draws what it can see. */
export function createPatrol(kind, { close = false } = {}) {
  const soldier = createCaptain({ close, kind, lit: false, material: marching });
  const { group, person } = soldier;
  const flag = new THREE.Mesh(banner(kind, close), marching);
  flag.castShadow = !close;
  group.add(flag);
  let horse = null;
  if (kind === 'horse') {
    horse = createRig(DONKEY);
    const mesh = skin(once(`horse ${close}`, () => buildDonkey(close, HORSE)), marching, horse.skeleton);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.3);
    const mount = new THREE.Group();
    mount.scale.setScalar(1.5);
    mount.add(horse.bones.spine, mesh);
    group.add(mount);
  }
  const lift = horse ? 0.62 : 0;
  return {
    group,
    update(seconds, clock, still) {
      soldier.update(seconds, clock, still);
      const turn = PI / 4 - group.rotation.y;
      if (horse) {
        const [stride, gait] = soldier.step();
        person.position.y = lift + amble(horse.bones, stride * 0.8, gait, still ? 0 : clock) * 1.5;
      }
      // In his left hand, whichever way he goes.
      flag.position.set(0.42, lift, 0.26);
      flag.rotation.set(0, turn, still ? 0 : 0.02 * sin(clock * 2.3 + kind.length));
    },
  };
}

/**
 * The flat shape of someone or something, drawn only where a house stands in the way. Returns what to show and hide.
 * It is striped by where it falls on the screen, so its own parts never show and it reads on dark roofs and pale ones.
 */
export function createShape(group, colour) {
  const material = new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= mod(floor((gl_FragCoord.x + gl_FragCoord.y) * 0.25), 2.0) < 1.0 ? 1.0 : 0.3;\n#include <opaque_fragment>');
  };
  const shapes = [];
  group.traverse(node => { if (node.isMesh) shapes.push(node); });
  for (const [n, node] of shapes.entries()) {
    const shape = node.isSkinnedMesh ? new THREE.SkinnedMesh(node.geometry, material) : new THREE.Mesh(node.geometry, material);
    if (node.isSkinnedMesh) { shape.bind(node.skeleton, node.bindMatrix); shape.boundingSphere = node.boundingSphere; }
    // After the houses and before everybody, so nobody is covered by their own shape.
    shape.renderOrder = 1;
    node.renderOrder = 2;
    node.add(shape);
    shapes[n] = shape;
  }
  return { show(on) { for (const shape of shapes) shape.visible = on; }, dispose() { material.dispose(); } };
}

const LINEN = '#cfc3aa';
const folk = new Map();
const once = (name, make) => { if (!folk.has(name)) folk.set(name, make()); return folk.get(name); };

function buildShepherd(n, close) {
  const s = sculpt(close);
  const [wool, coat] = [['#6d5a48', '#a08a68'], ['#4e5b6b', '#8d7556']][n];
  const body = bodyOf(FIGURES[n ? 1 : 3]);
  gown(s, body, { hem: 0.15, tint: coat, trim: shade(coat, 0.55), trimAt: 0.95, seed: n + 2 });
  limbs(s, { tone: ['#7d5238', '#9c6b48'][n], sleeve: coat, cuff: shade(coat, 0.6) });
  sash(s, body, '#6b3a24', { wide: 0.05 });
  // A sheepskin over the shoulders, wool side out.
  fur(s, body, { from: 0.35, to: TAU - 0.35, folds: 12, rows: 9, top: 0.985, hem: 0.5, off: 0.05, flare: 0.07, tatter: 0.12, bone: trailing, seed: n, tint: wool, pattern: (fold, part, v) => shade(wool, 0.75 + 0.45 * abs(sin(fold * 5.1 + part * 6 + v * 9))) });
  blankHead(s, { tone: ['#7d5238', '#9c6b48'][n], hairTone: '#3a2a20', thick: true });
  beard(s, ['#9b958c', '#2c201a'][n], 0.044, n ? 0.06 : 0.16);
  s.use(CLOTH);
  hang(s, { tint: shade(wool, 0.9), hem: angle => 0.78 + 0.06 * cos(angle), folds: 7, off: 0.05, peak: 0.1, open: 0.66, brow: 0.95 });
  // His crook stands on the ground, so it doesn't move with the hand that holds it.
  s.use(LEATHER);
  s.tube([[-0.36, 0.0, 0.2, 0.02], [-0.36, 0.7, 0.2, 0.021], [-0.355, 1.45, 0.2, 0.02], [-0.33, 1.62, 0.2, 0.019], [-0.25, 1.69, 0.2, 0.018], [-0.18, 1.62, 0.2, 0.017], [-0.185, 1.53, 0.2, 0.015], [-0.215, 1.5, 0.2, 0.004]], '#9a6c42', B.hips, { sides: 7 });
  return s.geometry();
}
/** A shepherd by his fire. `n` picks the older or the younger man. */
export function createShepherd(n, { close = false } = {}) {
  const group = new THREE.Group();
  group.scale.setScalar(close ? 1.02 : 1.16);
  const { bones, skeleton } = createRig();
  group.add(bones.hips, skin(once(`shepherd ${n} ${close}`, () => buildShepherd(n, close)), living, skeleton));
  const pose = { ...NEUTRAL };
  let flock;
  let greeting = 0;
  return {
    group,
    update(seconds, clock, still, returned = 0) {
      // A restored view already has its flock. Greet only a new arrival, once.
      if (flock !== undefined && returned > flock) greeting = 1;
      flock = returned;
      greeting = still || !returned ? 0 : max(0, greeting - seconds / 1.4);
      const t = still ? 0 : clock + n * 2.4;
      Object.assign(pose, NEUTRAL, { lean: n ? 0.05 : 0.14, nod: 0.02 + 0.03 * sin(t * 1.3), look: 0.4 * sin(t * 0.4), roll: 0.012 * sin(t * 0.9), rx: -0.33, ry: 0.86, rz: 0.17, lx: 0.24, ly: 0.62 + 0.01 * sin(t * 1.6), lz: 0.24 });
      if (greeting) {
        const elapsed = 1 - greeting;
        const lift = ramp(0, 0.28, elapsed) * (1 - ramp(0.66, 1, elapsed));
        // Keep the crook planted. Uri waves with his free hand. Amos looks
        // down and counts the new arrival with a measured nod.
        if (n) {
          pose.lx += lift * (0.22 + 0.08 * sin(2 * TAU * elapsed));
          pose.ly += lift * 0.53;
          pose.lz -= lift * 0.09;
        } else {
          pose.nod += lift * 0.44;
          pose.look -= lift * 0.3;
          pose.lz += lift * 0.13;
        }
      }
      applyPose(bones, pose);
    },
  };
}

/** The lambs that have been brought home, all in one draw call. `spots` is a list of [x, z, turn]. */
export function createFlock(most, { close = false } = {}) {
  itemMesh('lamb', true, close);
  const mesh = new THREE.InstancedMesh(itemShapes.get(`lamb-true-${close}`), living, most);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const pose = new THREE.Object3D();
  return {
    mesh,
    place(spots, clock, still) {
      mesh.count = spots.length;
      spots.forEach(([x, z, turn], n) => {
        pose.position.set(x, still ? 0 : 0.02 * max(0, sin(clock * 5 + n * 2)) * max(0, sin(clock * 0.6 + n)), z);
        pose.rotation.set(0, turn + (still ? 0 : 0.12 * sin(clock * 0.7 + n)), 0);
        pose.scale.setScalar(close ? 1.05 : 1.25);
        pose.updateMatrix();
        mesh.setMatrixAt(n, pose.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* The donkey: four legs of two joints each, a neck and a tail. It faces +z and its back is level with a clerk's chest. */
const DONKEY = [['spine', null, 0, 0.66, 0], ['neck', 'spine', 0, 0.76, 0.3], ['tail', 'spine', 0, 0.76, -0.5],
  ...[['FL', 1, 0.26], ['FR', -1, 0.26], ['BL', 1, -0.36], ['BR', -1, -0.36]].flatMap(([name, side, z]) => [[`top${name}`, 'spine', side * 0.105, 0.58, z], [`low${name}`, `top${name}`, side * 0.105, 0.32, z]])];
const D = numbered(DONKEY);

/** The patrol's horse has the same bones, with a bigger mane and tail, small ears and a soldier's blanket. */
const HORSE = { coat: '#8a4a26', pale: '#7a3f20', dark: '#1d1518', cloth: '#1f52a0', ears: 0.45, mane: 1.7 };
function buildDonkey(close, { coat = '#7f7880', pale = '#cfc4b6', dark = '#38333d', cloth = '#23406e', ears = 1, mane: thick = 1 } = {}) {
  const s = sculpt(close);
  const ear = y => 1.13 + (y - 1.13) * ears;
  s.use(STRANDS);
  const trunk = [[0, 0.7, -0.555, 0.004], [0, 0.71, -0.54, 0.09], [0, 0.705, -0.47, 0.165], [0, 0.69, -0.34, 0.2], [0, 0.665, -0.1, 0.208], [0, 0.665, 0.12, 0.2], [0, 0.69, 0.27, 0.178], [0, 0.71, 0.36, 0.13], [0, 0.71, 0.4, 0.004]];
  // A pale belly, and a dark stripe along the back.
  s.tube(trunk, turn => { const up = cos(turn * TAU); return abs(up) > 0.93 && up < 0 ? dark : up > 0.45 ? pale : coat; }, D.spine, { sides: close ? 10 : 16, flat: 0.98 });
  const neck = (x, y, z) => { const t = ramp(0.2, 0.38, z) * ramp(0.68, 0.8, y); return [D.spine, 1 - t, D.neck, t]; };
  s.tube([[0, 0.7, 0.24, 0.13], [0, 0.8, 0.36, 0.125], [0, 0.95, 0.46, 0.1], [0, 1.06, 0.53, 0.088]], coat, neck, { sides: close ? 9 : 12 });
  s.tube([[0, 1.13, 0.46, 0.02], [0, 1.12, 0.49, 0.082], [0, 1.09, 0.56, 0.094], [0, 1.01, 0.66, 0.078], [0, 0.92, 0.76, 0.056], [0, 0.87, 0.815, 0.056], [0, 0.85, 0.845, 0.04], [0, 0.845, 0.85, 0.003]], (turn, stop, cell) => (cell > 3.9 ? pale : cell > 6 ? '#8b8288' : coat), D.neck, { sides: close ? 9 : 12 });
  for (const side of [-1, 1]) {
    s.add('bead', '#0f0c10', [side * 0.078, 1.05, 0.62], [0.012, 0.017, 0.017], D.neck);
    s.add('bead', dark, [side * 0.026, 0.862, 0.843], 0.011, D.neck);
    s.tube([[side * 0.05, ear(1.15), 0.49, 0.024], [side * 0.075, ear(1.24), 0.47, 0.043], [side * 0.09, ear(1.34), 0.45, 0.034], [side * 0.092, ear(1.42), 0.45, 0.003]], (turn, stop) => (stop > 2.4 ? dark : cos(turn * TAU) > 0.4 ? pale : coat), D.neck, { sides: 7, flat: 0.45 });
  }
  const mane = close ? 7 : 12;
  for (let n = 0; n < mane; n++) { const t = n / (mane - 1); s.add('box', dark, [0, mix(0.9, 1.19, t), mix(0.25, 0.47, t)], [0.03 * thick, 0.09 * thick, 0.055 * thick], D.neck, [-0.95, 0, 0]); }
  for (const name of ['FL', 'FR', 'BL', 'BR']) {
    const [x, z, back] = [name[1] === 'L' ? 0.105 : -0.105, name[0] === 'F' ? 0.26 : -0.36, name[0] === 'B'];
    const bone = (px, y) => { const t = ramp(0.38, 0.27, y); const up = ramp(0.7, 0.56, y); return [D.spine, 1 - up, D[`top${name}`], up * (1 - t), D[`low${name}`], up * t]; };
    s.tube(back ? [[x * 0.8, 0.72, z, 0.13], [x, 0.58, z + 0.02, 0.11], [x, 0.44, z - 0.01, 0.062], [x, 0.33, z - 0.05, 0.042], [x, 0.2, z - 0.035, 0.031], [x, 0.08, z - 0.02, 0.034], [x, 0.055, z - 0.012, 0.034]]
      : [[x * 0.8, 0.7, z, 0.1], [x, 0.56, z, 0.082], [x, 0.42, z, 0.052], [x, 0.32, z + 0.006, 0.044], [x, 0.2, z, 0.03], [x, 0.08, z, 0.033], [x, 0.055, z + 0.008, 0.034]], (turn, stop) => (stop > 3.2 ? pale : coat), bone, { sides: close ? 7 : 9 });
    s.add('rod', '#2a2430', [x, 0.03, z + (back ? -0.008 : 0.012)], [0.043, 0.06, 0.05], D[`low${name}`]);
  }
  s.tube([[0, 0.77, -0.52, 0.026], [0, 0.72, -0.59, 0.022], [0, 0.56, -0.62, 0.018 * thick ** 2], [0, 0.45, -0.61, 0.042 * thick], [0, 0.32, -0.6, 0.03 * thick], [0, 0.29, -0.6, 0.003]], (turn, stop, cell) => (cell > 2.4 || thick > 1 ? dark : coat), D.tail, { sides: 6 });
  // A woven blanket with an ochre border and a fringe, and a girth under it.
  s.use(CLOTH);
  const [columns, rows] = close ? [14, 8] : [22, 12];
  const over = (u, off) => { const a = mix(-2.05, 2.05, u); const long = max(0, abs(a) - 1.35); return [sin(min(1.35, abs(a))) * Math.sign(a) * (0.215 + off), 0.665 + cos(min(1.35, abs(a))) * (0.21 + off) - long * 0.34]; };
  s.sheet(columns, rows, (i, j) => { const [x, y] = over(i / columns, 0.018 + 0.008 * sin(j * 1.9)); return [-x, y, mix(-0.36, 0.17, j / rows)]; },
    (i, j) => { const [a, b] = [min(i, columns - 1 - i), min(j, rows - 1 - j)]; return a === 0 || b === 0 ? '#c98a2c' : a === 2 ? '#e7d2a4' : (a + b) % 5 === 4 && thick === 1 ? '#8a5a26' : cloth; }, D.spine);
  for (const u of [0, 1]) for (let n = 0; n < 9; n++) { const [x, y] = over(u, 0.02); s.tube([[x, y + 0.01, -0.33 + n * 0.059, 0.012], [x, y - 0.075, -0.33 + n * 0.059, 0.016]], '#d9a03c', D.spine, { sides: 5, steps: 1 }); }
  // A halter, and the rope that Joseph leads by.
  s.use(LEATHER);
  for (const [y, z, r, tilt] of [[0.94, 0.735, 0.066, -0.85], [1.085, 0.565, 0.1, 0.15]]) s.add('strap', '#7a2a1c', [0, y, z], [r, r, 0.13], D.neck, [tilt, 0, 0]);
  if (thick === 1) s.tube([[0.06, 0.9, 0.75, 0.011], [0.1, 0.72, 0.86, 0.011], [0.18, 0.62, 0.98, 0.011], [0.27, 0.68, 1.1, 0.011]], '#c9a870', D.spine, { sides: 5 });
  return s.geometry();
}

/** Walk a donkey or a horse. Returns how far its back has risen. */
function amble({ spine, neck, tail, ...legs }, stride, gait, t) {
  const bob = 0.014 * gait * sin(stride * 2);
  spine.position.y = 0.66 + bob;
  spine.rotation.z = 0.02 * sin(stride) * gait;
  neck.rotation.x = 0.06 * gait * sin(stride * 2 + 0.7) + (1 - gait) * (0.1 + 0.05 * sin(t * 0.7));
  tail.rotation.z = 0.12 * sin(t * 1.9);
  // A walk of four even beats: hind, fore, then the other side.
  for (const [name, beat] of [['BL', 0], ['FL', 0.25], ['BR', 0.5], ['FR', 0.75]]) {
    const phase = stride + beat * TAU;
    legs[`top${name}`].rotation.x = -0.36 * gait * sin(phase);
    legs[`low${name}`].rotation.x = 0.62 * gait * max(0, cos(phase + 0.35)) * (name[0] === 'F' ? 1 : 0.8);
  }
  return bob;
}

function buildJoseph(close) {
  const s = sculpt(close);
  const [tone, hair] = ['#8a5c40', '#2b1d17'];
  const body = bodyOf(FIGURES[1]);
  limbs(s, { tone, thick: 1.1, ...CLOTHES['Draped cloak'](s, body, { robe: '#8a5426', second: '#5a2f1c', cream: LINEN, seed: 3 }) });
  blankHead(s, { tone, hairTone: hair, thick: true });
  s.use(STRANDS);
  HAIR.Short(s, hair, { tight: true, covered: true });
  beard(s, hair, 0.04, 0.05);
  moustache(s, hair);
  s.use(CLOTH);
  hang(s, { tint: '#c4b492', trim: '#8a5426', hem: angle => 0.84 + 0.05 * cos(angle), folds: 7, off: 0.045, open: 0.8, brow: 0.84 });
  band(s, '#5a2f1c', 0.86, 0.09, 0.054, 0.4);
  s.use(LEATHER);
  s.tube([[-0.37, 0.0, 0.32, 0.018], [-0.365, 0.75, 0.32, 0.021], [-0.36, 1.5, 0.32, 0.024], [-0.355, 1.58, 0.32, 0.034], [-0.355, 1.62, 0.32, 0.004]], '#a5774a', B.hips, { sides: 7 });
  return s.geometry();
}

function buildMary(close) {
  const s = sculpt(close);
  const tone = '#a87552';
  const body = bodyOf(FIGURES[0]);
  gown(s, body, { hem: 0.02, tint: '#9c2028', trim: '#d9a03c', trimAt: 0.95, seed: 1 });
  sash(s, body, '#e7d2a4', { wide: 0.05, ends: 0 });
  limbs(s, { tone, thick: 0.88, sleeve: '#9c2028', cuff: '#d9a03c' });
  blankHead(s, { tone, hairTone: '#33211a', thick: true });
  s.use(STRANDS);
  HAIR.Long(s, '#33211a', { tight: true, covered: true });
  s.use(CLOTH);
  hang(s, { tint: LINEN, trim: '#e2d5b8', hem: angle => 0.46 + 0.3 * max(0, cos(angle) + 0.3), folds: 9, off: 0.04, open: 0.82, brow: 0.8 });
  // The child, wrapped close and asleep in the crook of her arm.
  s.tube([[-0.17, 0.72, 0.27, 0.02], [-0.14, 0.725, 0.275, 0.056], [-0.04, 0.75, 0.285, 0.08], [0.07, 0.79, 0.28, 0.084], [0.14, 0.825, 0.265, 0.066], [0.165, 0.84, 0.258, 0.03]], (turn, stop) => shade('#efe7d6', 0.7 + 0.28 * abs(sin(stop * 4.4 + turn * TAU))), B.chest, { sides: close ? 9 : 12 });
  s.add('ball', '#fbf6ea', [0.185, 0.872, 0.25], [0.064, 0.062, 0.062], B.chest);
  s.use(SKIN);
  s.add('ball', '#b98560', [0.183, 0.876, 0.272], [0.045, 0.048, 0.05], B.chest);
  return s.geometry();
}

/**
 * The family, as one group facing +z: Joseph ahead with his staff, and Mary on the donkey with the child in her arms.
 * They walk or they wait. Nothing else happens to them.
 */
export function createFamily({ close = false } = {}) {
  const group = new THREE.Group();
  group.scale.setScalar(close ? 1 : 1.16);
  const figure = (name, build, list) => {
    const rig = createRig(list);
    const holder = new THREE.Group();
    const mesh = skin(once(`${name} ${close}`, () => build(close)), living, rig.skeleton);
    holder.add(rig.bones[(list ?? BONES)[0][0]], mesh);
    group.add(holder);
    return { ...rig, holder, mesh };
  };
  const joseph = figure('joseph', buildJoseph);
  const mary = figure('mary', buildMary);
  const donkey = figure('donkey', buildDonkey, DONKEY);
  donkey.holder.position.z = -0.42;
  donkey.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.3);
  joseph.holder.position.set(0.02, 0, 0.78);
  joseph.holder.scale.setScalar(1.05);
  // She sits sideways, turned towards the way they are going.
  mary.holder.rotation.y = 1.02;
  mary.holder.scale.setScalar(0.94);

  const step = { ...NEUTRAL };
  const seat = { ...NEUTRAL };
  let gait = 0;
  let stride = 0;
  return {
    group,
    update({ walking }, seconds, clock, still) {
      gait = still ? Number(walking) : gait + (Number(walking) - gait) * smooth(7, seconds);
      stride = still ? 0.8 : gait > 0.02 ? stride + seconds * 7.4 : 0;
      const t = still ? 0 : clock;
      const breath = sin(t * 1.5);
      const swing = sin(stride) * gait;
      Object.assign(step, NEUTRAL, {
        y: gait * (0.03 * abs(cos(stride)) - 0.012), lean: 0.05 + 0.07 * gait, twist: 0.08 * swing, roll: 0.03 * swing, look: (1 - gait) * 0.35 * sin(t * 0.5), nod: 0.02,
        rx: -0.33, ry: 0.84 + 0.01 * breath, rz: 0.3, lx: 0.31, ly: 0.56, lz: 0.02,
        legL: -0.5 * swing, legR: 0.5 * swing, shinL: 0.7 * gait * max(0, -cos(stride + 0.5)), shinR: 0.7 * gait * max(0, cos(stride + 0.5)), cloak: 0.04 + 0.16 * gait,
      });
      applyPose(joseph.bones, step);

      const bob = amble(donkey.bones, stride, gait, t);

      // Her head is bent to the child. The blanket takes her weight, so her hips stay with the donkey's back.
      Object.assign(seat, NEUTRAL, {
        lean: 0.04 + 0.015 * swing, roll: 0.02 * swing, nod: 0.24 + 0.015 * breath, look: 0.2, tilt: 0.1, rx: -0.09, ry: 0.68, rz: 0.33, lx: 0.2, ly: 0.75, lz: 0.29,
        legL: -1.12, shinL: 1.0, legR: -1.2, shinR: 1.06, cloak: 0.02,
      });
      applyPose(mary.bones, seat);
      mary.holder.position.set(-0.03, 0.425 + bob, -0.5);
    },
  };
}

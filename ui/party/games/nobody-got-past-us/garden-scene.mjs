/**
 * The garden in three dimensions, for both screens: the crew, the night, its fires and its trouble, and then the quake.
 * The scenery is in garden-world.mjs. This file moves whatever moves. Nobody is ever shown rolling the stone, and nobody stands in the tomb.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { smooth } from '../bethlehem-dossier/kit.mjs';
import { cards, dice, flamePicture, once } from '../bethlehem-dossier/palace.mjs';
import { T, carver } from '../bethlehem-dossier/furniture.mjs';
import { createClerk, createShape } from '../bethlehem-dossier/people.mjs';
import { VIEW, phoneTall } from '../bethlehem-dossier/view.mjs';
import { createBeast } from './garden-beasts.mjs';
import { bellTag, createStamp, ringTag } from './garden-signs.mjs';
import { BELL_AT, BELL_HIGH, BRAZIER, COURSE, DISC, LAMPS, createGardenWorld, createHorizon, gapAt, rockShape } from './garden-world.mjs';
import { FIRES, GARDEN, GUARDS, HUT, LOCKS, PLACES, TIRZAH, alongPath } from './maps.mjs';
import { firstLight, QUAKE_AT } from './timeline.mjs';

const { PI, sin, cos, max, min, abs, hypot } = Math;
const TAU = PI * 2;
const TOWARDS_CAMERA = new THREE.Vector3(...VIEW);
const step = (low, high, value) => { const t = min(1, max(0, (value - low) / (high - low))); return t * t * (3 - 2 * t); };
const turnTowards = (from, to, amount) => from + Math.atan2(sin(to - from), cos(to - from)) * amount;
const NIGHT = { air: '#04070e', sky: '#7f9cd6', ground: '#171a24', moon: '#a9c2f8' };
const DAWN = { air: '#4b5273', sky: '#c6c3e6', ground: '#6a5450', moon: '#ffd9b8' };
const GOLD = '#f0b03c';
/** The way the wind goes: along the wall, from the right of the picture to the left. */
const WIND = [-0.75, 0.5];

/** Where each lock's stamp comes down, as x, height and z. */
export const STAMPS = { ropes: [12.3, 3.1, 0.4], seal: [16.4, 3.1, 0.4], bells: [5, 2.5, 12.2], fires: [20.6, 2.5, 15.2], gaps: [0.2, 2.35, 4.9] };
/** The iron rings stand round the stone like the hours on a dial, the first at the top. */
const ringAt = (n, rings) => { const a = n / rings * TAU; return [DISC.x + sin(a) * 1.42, 1.13 + cos(a) * 0.97]; };

const glowPicture = () => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128; const pen = canvas.getContext('2d'); const fade = pen.createRadialGradient(64, 64, 2, 64, 64, 64); for (const [stop, shade] of [[0, '#fff'], [0.3, '#8a8a8a'], [0.65, '#262626'], [1, '#000']]) fade.addColorStop(stop, shade); pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(canvas); };
const mistPicture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const pen = canvas.getContext('2d');
  const roll = dice(77);
  for (let k = 0; k < 90; k++) { const [x, y, r] = [roll(90, 422), roll(70, 186), roll(26, 84)]; const puff = pen.createRadialGradient(x, y, 0, x, y, r); puff.addColorStop(0, 'rgba(205,222,255,.11)'); puff.addColorStop(1, 'rgba(205,222,255,0)'); pen.fillStyle = puff; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  return new THREE.CanvasTexture(canvas);
};
const ropePicture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#c3a26a'; pen.fillRect(0, 0, 64, 64);
  for (let k = -4; k < 9; k++) { pen.strokeStyle = k % 2 ? '#7d6034' : '#e8cf9a'; pen.lineWidth = k % 2 ? 5 : 3; pen.beginPath(); pen.moveTo(k * 16, 0); pen.lineTo(k * 16 + 32, 64); pen.stroke(); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** What a hand can hold here. The Dossier's own way of carrying something alike says where the arm goes. */
const HOLD = { torch: 'key', bell: 'lantern', stamp: 'key', rock: 'stone' };
function held(name, close) {
  return once(`garden held ${name} ${close}`, () => {
    const part = carver({ detail: close ? 0.5 : 0.8 });
    if (name === 'torch') {
      part.limb('#7a5a3c', [[0, -0.2, 0], [0.005, 0.1, 0], [0, 0.4, 0]], t => 0.02 + t * 0.012, { rings: 7, band: 'wood' });
      for (let k = 0; k < 5; k++) part.ring('#4a3426', 0.042, 0.018, [0, 0.34 + k * 0.034, 0], [PI / 2 + 0.16, 0, 0]);
      part.ball('#2a1714', 0.05, [0, 0.5, 0]);
    } else if (name === 'stamp') {
      part.turned('#d5c4a0', [[0, -0.12], [0.1, -0.12], [0.1, -0.05], [0.05, -0.02], [0.04, 0.09], [0.06, 0.13], [0.03, 0.17], [0, 0.17]], [0, 0, 0], { crisp: true, band: 'stone' });
      part.turned('#8f1d22', [[0, -0.128], [0.088, -0.128], [0.088, -0.118]], [0, 0, 0], { crisp: true });
    } else {
      const top = name === 'bell' ? 0.42 : 0;
      part.turned('#cf9440', [[0.085, -0.2], [0.128, -0.305], [0.148, -0.3], [0.13, -0.28], [0.095, -0.2], [0.08, -0.1], [0.055, -0.045], [0.02, -0.03]], [0, top, 0], { crisp: true });
      part.turned(T.brass, [[0.101, -0.23], [0.112, -0.22], [0.108, -0.2], [0.095, -0.19]], [0, top, 0], { crisp: true });
      part.ring(T.iron, 0.034, 0.01, [0, top, 0]);
      part.ball(T.iron, 0.034, [0, top - 0.315, 0]);
      part.rod(T.rope, [0, top - 0.33, 0], [0.01, top - 0.47, 0.01], 0.009);
    }
    return part.geometry([], 0.16);
  });
}

/** Dye whatever on this person has their seat's colour, so that nobody mistakes them for a player. */
export function dye(group, look, tint, dull = 1) {
  const [robe, wanted] = [new THREE.Color(LOOKS[look].colour), new THREE.Color(tint)];
  const tone = c => { const mean = (c[0] + c[1] + c[2]) / 3; return [c.map(value => value - mean), mean]; };
  const [hue, level] = tone(robe.toArray());
  group.traverse(node => {
    const colour = node.isSkinnedMesh && node.geometry.attributes.color;
    if (!colour) return;
    for (let i = 0; i < colour.count; i++) {
      const [own, mean] = tone([colour.getX(i), colour.getY(i), colour.getZ(i)]);
      const alike = own.reduce((sum, value, k) => sum + value * hue[k], 0) / ((hypot(...own) * hypot(...hue)) || 1);
      const light = mean / level;
      if (alike > 0.93 && hypot(...own) > 0.012) colour.setXYZ(i, wanted.r * light, wanted.g * light, wanted.b * light); else colour.setXYZ(i, ...own.map(value => mean * dull + value * 0.55));
    }
    colour.needsUpdate = true;
  });
}

/** Whether the guards' hut stands between the camera and somebody here. */
const behindHut = (x, z) => { const enters = max(HUT[0] - x, HUT[1] - z, 0); return enters > 0 && enters * VIEW[1] / VIEW[0] < 1.3 && enters < min(HUT[2] - x, HUT[3] - z); };
/** Where a person stands to deal with trouble, by the id that the host gives the place. */
export function roleSpot(id, trouble) {
  const [, role, own] = /^(block|lamp|open|feed|shield)-(.+)$/.exec(id) ?? [];
  const found = role && trouble.find(item => item.id === own);
  if (!found) return null;
  if (role === 'feed' || role === 'shield') return { x: found.x + (role === 'feed' ? -0.75 : 0.75), z: found.z + 0.95 };
  return alongPath(found.place, { block: 0, lamp: 0.3, open: 0.88 }[role]);
}

/** How far the TV's picture moves right, as a part of its width, to make room for the list of locks. */
export const BOARD = 0.085;

/** `follow` tracks one person for a phone. Without it the picture holds the whole garden. */
export function createGardenScene(canvas, { follow = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = follow ? 1.25 : 1.4;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT.air);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
  const deep = new THREE.PerspectiveCamera(24, 1, 0.15, 160);
  let camera = flat;
  const world = createGardenWorld({ close: follow });
  const horizon = createHorizon(TOWARDS_CAMERA);
  scene.add(world.group, horizon.group);

  // A full moon, low enough to rake across the rock and lay every shadow long. Small fierce fires do the rest.
  const sky = new THREE.HemisphereLight(NIGHT.sky, NIGHT.ground, 1);
  const moon = new THREE.DirectionalLight(NIGHT.moon, 1);
  moon.position.set(36, 21, 27);
  moon.target.position.set(13, 0, 8);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(follow ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 15, bottom: -15, near: 1, far: 75 });
  moon.shadow.bias = -0.0015;
  moon.shadow.normalBias = 0.035;
  scene.add(sky, moon, moon.target);
  const lamp = (colour, reach, at) => { const light = new THREE.PointLight(colour, 0, reach, 1.5); light.position.set(...at); scene.add(light); return light; };
  const fires = FIRES.map(({ x, z }) => ({ x, z, lit: 0, glow: 0 }));
  // A phone sees only a few fires at a time, so it has fewer lights and moves them to the nearest.
  const fireLights = fires.slice(0, follow ? 3 : 6).map(({ x, z }) => lamp('#ff9438', 7.5, [x, 1.15, z]));
  const vigil = lamp('#ffb263', 5.5, [13.2, 1.9, 2.3]);
  const brazier = lamp('#ff8c33', 5, [BRAZIER[0], 1.4, BRAZIER[2] + 0.45]);
  // One more light: a phone's own lamp, or what fills the tomb once it is open.
  const lantern = follow ? lamp('#ffbd70', 8, [0, 2, 0]) : lamp('#ffd9a0', 7, [DISC.x - 0.7, 1.4, -1.9]);

  /* Rings on the ground. */
  const ringGeometry = new THREE.RingGeometry(0.5, 0.63, 32).rotateX(-PI / 2);
  const placeGeometry = new THREE.RingGeometry(0.84, 1.02, 44).rotateX(-PI / 2);
  const paint = (colour, opacity) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false });
  const flatRing = (geometry, colour, opacity) => { const ring = new THREE.Mesh(geometry, paint(colour, opacity)); ring.visible = false; ring.renderOrder = 1; scene.add(ring); return ring; };
  const target = flatRing(ringGeometry, '#ffffff', 0.95);
  const placeRings = [];

  /* Fire, light on the ground, smoke, dust and mist: soft cards that add up. */
  const flameMap = once('garden flame', flamePicture);
  const glowMap = once('garden glow', glowPicture);
  const instanced = (geometry, map, count, order, more) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...more }), count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color('#fff'));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const flames = instanced(cards([[-1.1, -0.9, 1.1, 1.4, 0, 0, 0, 0.5, 1], [-0.34, -0.09, 0.34, 0.62, 0.3, 0.5, 0, 1, 1]]), flameMap, 32, 3);
  const soft = instanced(new THREE.PlaneGeometry(2, 2), glowMap, 150, 2);
  const mistMaterial = new THREE.MeshBasicMaterial({ map: once('garden mist', mistPicture), transparent: true, opacity: 0.5, depthWrite: false });
  const mists = [[2.5, 0.42, 9, 11, 6], [22, 0.5, 4.6, 12, 6], [25, 0.4, 13, 10, 7], [9, 0.35, 16.6, 13, 6], [-3.4, 1.1, 8, 9, 12], [15, 0.3, 4.2, 12, 5],].map(([x, y, z, wide, long]) => {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-PI / 2), mistMaterial);
    card.position.set(x, y, z);
    card.renderOrder = 2;
    scene.add(card);
    return { card, x, z };
  });
  // Something is watching from beyond the wall. It never comes in.
  const EYES = [[-1.4, 0.75, 7.4], [-2.6, 1.0, 1.9], [-3.1, 0.9, 12.9], [-1.5, 0.6, 16], [6.4, 4.9, -1.2], [23.9, 4.3, -0.9], [-4.6, 1.8, 9.6]];
  const eyes = instanced(new THREE.CircleGeometry(0.04, 10), null, EYES.length * 2, 1, { blending: THREE.NormalBlending, color: '#ffca57' });
  const litter = instanced(new THREE.PlaneGeometry(follow ? 0.1 : 0.17, follow ? 0.035 : 0.06), null, follow ? 60 : 130, 2, { blending: THREE.NormalBlending, side: THREE.DoubleSide, color: '#c3cfb4' });
  // White fills the picture for a moment, and hides how the stone moved.
  const white = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { amount: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float amount; void main() { gl_FragColor = vec4(1.0, 0.99, 0.965, amount); }' }));
  Object.assign(white, { frustumCulled: false, renderOrder: 99, visible: false });
  scene.add(white);

  /* The stone's own furniture: rings, ropes and seals. */
  const tack = new THREE.Group();
  scene.add(tack);
  const ropeMaterial = new THREE.MeshStandardMaterial({ map: once('garden rope', ropePicture), roughness: 0.95 });
  const iron = new THREE.MeshStandardMaterial({ color: '#9aa4b5', roughness: 0.42, metalness: 0.55 });
  const rust = new THREE.MeshStandardMaterial({ color: '#8d4a2b', roughness: 0.95 });
  const [hoop, broken, eyeBolt, knot] = [new THREE.TorusGeometry(0.095, 0.024, 8, 22), new THREE.TorusGeometry(0.095, 0.022, 7, 14, PI * 1.1), new THREE.CylinderGeometry(0.05, 0.07, 0.14, 9).rotateX(PI / 2), new THREE.SphereGeometry(0.062, 10, 8)];
  let tied = null;
  let tackKey = '';
  function rope(points, thick = 0.032) {
    const curve = new THREE.CatmullRomCurve3(points.map(at => new THREE.Vector3(...at)));
    const long = curve.getLength();
    const geometry = new THREE.TubeGeometry(curve, Math.ceil(long * 14) + 4, thick, 7);
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * long * 7);
    const mesh = new THREE.Mesh(geometry, ropeMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.own = true;
    tack.add(mesh);
    return curve;
  }
  const lump = (geometry, material, [x, y, z], scale = 1) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.scale.setScalar(scale); mesh.castShadow = true; tack.add(mesh); return mesh; };
  /** Ropes as they are tied now, slack until they are hauled tight, or hanging in two halves after the quake. */
  function dressStone({ rings, rusted, knots, ends }, tight, snapped, numbered) {
    for (const mesh of [...tack.children]) { if (mesh.userData.own) mesh.geometry.dispose(); tack.remove(mesh); }
    for (let n = 0; n < rings; n++) {
      const [x, y] = ringAt(n, rings);
      const old = rusted.includes(n);
      lump(eyeBolt, old ? rust : iron, [x, y + 0.06, -0.04]);
      const ring = lump(old ? broken : hoop, old ? rust : iron, [x, y - 0.03, 0.06]);
      ring.rotation.set(0.24, 0, old ? 0.8 + n : 0);
      const tag = ringTag(n + 1, old, follow ? 0.26 : 0.4);
      const [dx, dy] = [x - DISC.x, y - 1.13];
      const far = hypot(dx, dy);
      tag.position.set(x + dx / far * 0.33, y + dy / far * 0.31 + 0.02, 0.2);
      if (!numbered) tag.visible = false;
      tack.add(tag);
    }
    let loose = 0;
    knots.forEach((count, n) => {
      const [from, to] = ends[n] ?? [null, null];
      if (from === null || to === null) {
        // Not tied yet: a coil on the ground, or one end on its ring and the rest trailing.
        const x = 11.55 + loose * 0.34;
        const z = 1.65 + (loose++ % 2) * 0.3;
        const held_ = from ?? to;
        const coil = Array.from({ length: 22 }, (_, k) => [x + cos(k * 0.72) * (0.2 - k * 0.003), 0.04 + k * 0.006, z + sin(k * 0.72) * (0.2 - k * 0.003)]);
        if (held_ !== null) { const [rx, ry] = ringAt(held_, rings); coil.push([(x + rx) / 2, 0.3, 1.2], [rx, ry * 0.6, 0.5], [rx, ry - 0.1, 0.12]); }
        rope(coil);
        for (let k = 0; k < count; k++) lump(knot, ropeMaterial, coil[2 + k * 3], 0.95);
        return;
      }
      const [[ax, ay], [bx, by]] = [ringAt(from, rings), ringAt(to, rings)];
      const front = DISC.z + DISC.thick / 2 + 0.055 + n * 0.012;
      const at = t => {
        const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t - (1 - tight) * 0.16 * sin(t * PI)];
        // Over the face of the stone, and flat to the rock beyond its rim.
        const over = step(DISC.r + 0.45, DISC.r + 0.03, hypot(x - DISC.x, y - DISC.y));
        return [x, y - 0.08, 0.18 + (front - 0.18) * over];
      };
      if (snapped) {
        for (const [ring, share] of [[from, 0.62], [to, 0.44]]) { const [x, y] = ringAt(ring, rings); const long = min(y - 0.12, 0.35 + share * 0.6); const curve = rope([[x, y - 0.1, 0.12], [x + 0.03, y - 0.1 - long * 0.5, 0.17], [x - 0.03, y - 0.1 - long, 0.15], [x - 0.02, y - 0.16 - long, 0.2]]); for (let k = 0; k < Math.ceil(count * share); k++) lump(knot, ropeMaterial, curve.getPointAt(min(0.95, 0.16 + k * 0.17)).toArray(), 1); }
        return;
      }
      const curve = rope(Array.from({ length: 13 }, (_, k) => at(k / 12)), 0.036);
      for (let k = 0; k < count; k++) lump(knot, ropeMaterial, curve.getPointAt((k + 1) / (count + 1)).toArray(), 1.15);
      for (const ring of [from, to]) { const [x, y] = ringAt(ring, rings); lump(knot, ropeMaterial, [x, y - 0.08, 0.1], 1.25); }
    });
  }
  // The leaders' seal is here before anybody. Yours goes beside it. A cord runs under both, from the rock to the stone.
  const wax = carver({ detail: follow ? 0.5 : 0.9 });
  const seal = (x, tint, mark) => { wax.turned(tint, [[0.12, -0.01], [0.155, 0], [0.14, 0.03], [0.115, 0.045], [0.09, 0.05], [0, 0.05]], [x, 0, 0], { turn: [PI / 2, 0, 0], crisp: true }); wax.ring(tint, 0.085, 0.012, [x, 0, 0.052]); mark(x); };
  seal(-0.2, '#8f2128', x => { for (const [a, b] of [[-0.04, 0], [0, 0.03], [0.04, 0]]) wax.rod('#6b1219', [x + a, -0.045, 0.054], [x + a, b, 0.054], 0.008); });
  const theirs = new THREE.Mesh(wax.geometry([], 0.12), world.worn);
  const mineCarver = carver({ detail: follow ? 0.5 : 0.9 });
  mineCarver.turned('#d9a23f', [[0.13, -0.01], [0.165, 0], [0.15, 0.03], [0.125, 0.045], [0.1, 0.05], [0, 0.05]], [0.2, 0, 0], { turn: [PI / 2, 0, 0], crisp: true, foot: 1 });
  for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) mineCarver.rod('#8a5b1b', [0.2, 0, 0.055], [0.2 + a * 0.1, b * 0.1, 0.055], 0.007);
  for (const a of [-1, 1]) for (const b of [-1, 1]) mineCarver.ring('#8a5b1b', 0.024, 0.006, [0.2 + a * 0.05, b * 0.05, 0.055], undefined, PI * 1.3);
  const ours = new THREE.Mesh(mineCarver.geometry([], 0.2), world.worn);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.018), new THREE.MeshStandardMaterial({ color: '#a98a5c', roughness: 0.95 }));
  const seals = new THREE.Group();
  seals.add(strap, theirs, ours);
  seals.position.set(DISC.x + 0.32, 1.16, DISC.z + DISC.thick / 2 + 0.02);
  seals.rotation.z = -0.12;
  scene.add(seals);
  const bits = new THREE.Group();
  for (const [n, tint] of [['a', '#8f2128'], ['b', '#d9a23f'], ['c', '#d9a23f'], ['d', '#8f2128']].entries()) { const bit = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14, 1, false, n * 1.7, PI * 0.9), new THREE.MeshStandardMaterial({ color: tint[1], roughness: 0.5, side: THREE.DoubleSide })); bit.position.set(DISC.x - 0.7 + n * 0.29, 0.05, 1.55 + (n % 2) * 0.22); bit.rotation.set(0.2 * n, n * 1.3, 0.12); bit.castShadow = true; bits.add(bit); }
  scene.add(bits);

  /* Bells and stamps. */
  const bells = new Map();
  const bellShape = held('hanging', follow);
  const stamps = new Map(LOCKS[1].map(lock => { const stamp = createStamp(follow ? 0.72 : 1.12); stamp.group.position.set(...STAMPS[lock]); scene.add(stamp.group); return [lock, stamp]; }));
  const filled = new Map();

  /* People and beasts. */
  const poolGeometry = new THREE.PlaneGeometry(4.4, 4.4).rotateX(-PI / 2);
  const poolMaterial = new THREE.MeshBasicMaterial({ map: glowMap, color: '#c9722a', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
  const clerks = new Map();
  const items = new Map();
  const beasts = new Map();
  const size = follow ? 1 : 1.18;
  const extra = (look, style, tint, dull) => { const person = createClerk(look, { close: follow, style }); dye(person.group, look, tint, dull); person.group.scale.setScalar(size); person.group.rotation.order = 'YXZ'; scene.add(person.group); return person; };
  const boss = { person: extra(4, '22340315', '#d8ccb2', 0.9), x: TIRZAH[1].x, z: TIRZAH[1].z, d: 0, wait: 0 };
  // Two hired guards in plain cloaks. They never move and never help.
  const guards = GUARDS.map(({ x, z, dir }, n) => {
    const person = extra(4, n ? '13000511' : '13010410', n ? '#4a4038' : '#3f4650', 0.75);
    person.group.position.set(x, 0, z);
    person.group.rotation.y = dir;
    const pole = carver({ detail: 0.5 });
    pole.rod('#94744c', [0, 0, 0], [0, 2.02, 0], 0.02);
    pole.add(new THREE.ConeGeometry(0.05, 0.28, 6).scale(1, 1, 0.45), T.iron, [0, 2.15, 0], undefined, 'bronze');
    pole.ring('#5b2a22', 0.03, 0.014, [0, 1.98, 0], [PI / 2, 0, 0]);
    const spear = new THREE.Mesh(pole.geometry([], 0.05), world.worn);
    spear.castShadow = true;
    scene.add(spear);
    return { person, spear, x, z, dir };
  });

  let width = 1;
  let height = 1;
  let still = false;
  let clock = 0;
  let sharpness = 1;
  let slow = 0;
  let steps = 0;
  let zoomed = 1;
  let late = 0;
  let gust = 0;
  let lean = 0;
  let quakeT = 0;
  let locksSeen = null;
  let bang = 0;
  const centre = new THREE.Vector3(...GARDEN.centre);
  const point = new THREE.Vector3();
  const pose = new THREE.Object3D();
  const tone = new THREE.Color();
  const paler = new THREE.Color();
  const facing = new THREE.Quaternion();
  const beat = (n, fast = 1) => (still ? 0 : sin(clock * 11 * fast + n * 2.1) * 0.6 + sin(clock * 17.3 * fast + n) * 0.4);

  /** Older phones and TVs trade sharpness, then shadows, for smooth walking. */
  function keepUp(seconds) {
    slow = max(0, slow + (seconds >= 0.09 ? 4 : seconds > 0.03 ? 1 : -1));
    if (slow < 45 || steps >= 3) return;
    slow = 0;
    steps++;
    if (steps === 2) { renderer.shadowMap.enabled = moon.castShadow = false; return; }
    renderer.setPixelRatio(max(0.6, sharpness * (steps === 1 ? 0.7 : 0.5)));
    renderer.setSize(width, height, false);
  }

  let softAt = 0;
  /** A soft patch of light: flat on the ground, or standing to face the viewer at a height. */
  function glow(x, z, wide, red, green, blue, y = null) {
    if (softAt >= soft.instanceMatrix.count) return;
    pose.position.set(x, y ?? 0.03 + softAt * 0.0007, z);
    if (y === null) pose.rotation.set(-PI / 2, 0, 0); else pose.quaternion.copy(facing);
    pose.scale.setScalar(max(0.001, wide));
    pose.updateMatrix();
    soft.setMatrixAt(softAt, pose.matrix);
    soft.setColorAt(softAt++, tone.setRGB(red, green, blue));
  }
  // The shaft comes through the entrance. Reuse the fire cards so the rock cuts off the light.
  function tombLight(t, open) {
    const pass = firstLight(t, still);
    lantern.position.x = DISC.x - 0.7 + 1.24 * pass;
    lantern.intensity = open * (7 - 1.8 * pass);
    const strength = still ? 1 : step(QUAKE_AT.look + 1_500, QUAKE_AT.look + 3_000, t);
    if (!strength) return;
    const foot = DISC.x - 0.32 + 0.94 * pass;
    for (let i = 0; i < 28; i++) {
      const h = i / 28;
      const power = strength * (1 - 0.55 * h) * 0.006;
      glow(foot - 1.25 * h, -2.38 + 2.15 * h, 0.49 - 0.3 * h, power, power * 0.52, power * 0.14, 0.7 + h);
    }
    if (still) return;
    for (let i = 0; i < 24; i++) {
      const age = (t / 5_000 + i * 0.618) % 1;
      const h = (i % 6 + age) / 8;
      const power = strength * sin(age * PI) * 0.17;
      glow(foot - 1.25 * h + 0.23 * sin(i * 17 + age * 2), -2.38 + 2.15 * h, 0.008 + 0.004 * (i % 3), power, power * 0.65, power * 0.22, 0.7 + h);
    }
  }
  let flameAt = 0;
  function flame(x, y, z, wide, n, windy = 0) {
    if (flameAt >= flames.instanceMatrix.count) return;
    const sway = beat(n);
    pose.position.set(x, y, z);
    pose.quaternion.copy(facing);
    pose.scale.set(wide * (1 - sway * 0.05), wide * (1 + sway * 0.1 - windy * 0.25), wide);
    pose.rotateZ((still ? 0 : sin(clock * 3.1 + n * 1.7) * 0.07) + windy * 0.85);
    pose.updateMatrix();
    flames.setMatrixAt(flameAt, pose.matrix);
    flames.setColorAt(flameAt++, tone.set('#fff'));
  }

  /** Put this game's own things into a hand that the Dossier has already bent. */
  function fillHand(clerk, item) {
    const chest = clerk.group.children[0].children[0].children[0];
    const thing = chest.children.find(child => child.isMesh);
    if (!thing || !item) return null;
    const rock = item.startsWith('rock');
    thing.geometry = rock ? rockShape(Number(item.at(-1)) || 1, follow) : held(item.replace(/\d+$/, ''), follow);
    thing.material = rock ? world.stone : world.worn;
    if (rock) { thing.scale.setScalar(0.62); thing.position.y -= 0.02; }
    if (item === 'torch') { thing.scale.setScalar(1.15); thing.rotation.set(0.24, 0, 0); }
    return thing;
  }
  function removeClerk(look, clerk) { scene.remove(clerk.group); clerk.person.dispose(); clerk.ring.material.dispose(); clerk.shape.dispose(); clerks.delete(look); }
  /** Lie where the shock left them, each thrown their own way. */
  function lay(group, n) { group.rotation.x = -PI / 2; group.rotation.y = n * 2.4 + 0.6; group.position.y = 0.17; }

  function placeClerks({ people = [] }, seconds, self, fallen) {
    const present = new Set();
    let torch = null;
    for (const [n, data] of people.entries()) {
      present.add(data.look);
      let clerk = clerks.get(data.look);
      if (clerk && clerk.style !== data.style) { removeClerk(data.look, clerk); clerk = null; }
      if (!clerk) {
        const person = createClerk(data.look, { close: follow, style: data.style });
        const { group } = person;
        group.rotation.order = 'YXZ';
        const shape = createShape(group, LOOKS[data.look].colour);
        const ring = new THREE.Mesh(ringGeometry, paint(LOOKS[data.look].colour, 0.85));
        ring.position.y = 0.045;
        group.add(ring);
        const pool = follow ? null : new THREE.Mesh(poolGeometry, poolMaterial);
        if (pool) { pool.position.y = 0.04; pool.renderOrder = 1; group.add(pool); }
        group.scale.setScalar(size);
        scene.add(group);
        clerk = { group, person, ring, pool, shape, style: data.style, x: data.x, z: data.z, d: data.d };
        clerks.set(data.look, clerk);
      }
      const jump = hypot(data.x - clerk.x, data.z - clerk.z) > 1.7;
      const ease = jump || data === self ? 1 : smooth(16, seconds);
      clerk.x += (data.x - clerk.x) * ease;
      clerk.z += (data.z - clerk.z) * ease;
      clerk.d = turnTowards(clerk.d, data.d, smooth(14, seconds));
      clerk.group.position.set(clerk.x, 0, clerk.z);
      clerk.group.rotation.set(0, clerk.d, 0);
      const covered = behindHut(clerk.x, clerk.z);
      clerk.shape.show(covered);
      clerk.ring.material.depthTest = !covered;
      clerk.ring.visible = !fallen;
      if (clerk.pool) clerk.pool.visible = !fallen;
      const item = fallen ? null : data.i;
      const kind = item?.match(/^[a-z]+/)[0];
      clerk.person.update({ walking: Boolean(data.w) && !fallen, badge: fallen ? null : BADGES[data.b] ?? null, item: HOLD[kind] ?? null }, seconds, clock, still || fallen);
      const thing = fillHand(clerk, item);
      if (kind === 'torch' && thing) {
        thing.updateWorldMatrix(true, false);
        point.set(0, 0.5, 0).applyMatrix4(thing.matrixWorld);
        flame(point.x, point.y, point.z, 0.46, data.look + 20, gust * 0.8);
        glow(clerk.x, clerk.z, 2.1, 0.62, 0.36, 0.14);
        if (data === self) torch = point.clone();
      }
      if (fallen) lay(clerk.group, n + data.look);
    }
    for (const [look, clerk] of clerks) if (!present.has(look)) removeClerk(look, clerk);
    return torch;
  }

  function placeItems(list = []) {
    for (const [id, item] of items) if (!list.some(entry => entry.id === id)) { scene.remove(item.group); item.ring.material.dispose(); items.delete(id); }
    for (const [n, { id, x, z }] of list.entries()) {
      let item = items.get(id);
      const kind = id.match(/^[a-z]+/)[0];
      const stands = kind === 'rock';
      if (!item) {
        const group = new THREE.Group();
        const thing = new THREE.Mesh(stands ? rockShape(Number(id.at(-1)) || 1, follow) : held(kind === 'bell' ? 'hanging' : kind, follow), stands ? world.stone : world.worn);
        thing.castShadow = thing.receiveShadow = true;
        thing.scale.setScalar(stands ? 0.82 : follow ? 1.35 : 1.7);
        const ring = new THREE.Mesh(ringGeometry, paint(GOLD, stands ? 0.45 : 0.85));
        ring.position.y = 0.045;
        ring.scale.setScalar(stands ? 1 : 0.72);
        group.add(thing, ring);
        if (kind === 'bell') { const tag = bellTag('ABCDE'[Number(id.slice(4))] ?? '?', follow ? 0.24 : 0.36); tag.position.set(0, follow ? 0.95 : 1.15, 0); group.add(tag); }
        scene.add(group);
        item = { group, thing, ring };
        items.set(id, item);
      }
      item.group.position.set(x, 0, z);
      if (stands) { item.thing.rotation.y = 0.75 + (n % 3 - 1) * 0.35; continue; }
      item.thing.position.y = (still ? 0.62 : 0.65 + sin(clock * 2.6 + n) * 0.05) * (follow ? 1 : 1.2);
      item.thing.rotation.y = still ? 0.6 : clock * 0.9 + n;
    }
  }

  function placePlaces({ places = [], trouble = [] }) {
    const spots = places.map(id => ({ id, at: roleSpot(id, trouble) ?? GARDEN.stations.find(station => station.id === id) })).filter(({ at }) => at);
    // Trouble itself has a red ring, filled round in gold as it is dealt with.
    while (placeRings.length < spots.length) placeRings.push(flatRing(placeGeometry, GOLD, 0.8));
    placeRings.forEach((ring, n) => {
      const spot = spots[n];
      ring.visible = Boolean(spot);
      if (!spot) return;
      ring.position.set(spot.at.x, 0.055, spot.at.z);
      ring.material.depthTest = !behindHut(spot.at.x, spot.at.z);
      ring.material.opacity = still ? 0.8 : 0.68 + sin(clock * 2.5 + n * 0.4) * 0.2;
      ring.scale.setScalar(spot.id.includes('-t') ? 0.8 : 1);
    });
  }

  function placeTrouble(list = [], seconds) {
    for (const [id, beast] of beasts) if (!list.some(entry => entry.id === id)) { scene.remove(beast.group); beast.ring.geometry.dispose(); beast.ring.material.dispose(); beasts.delete(id); }
    for (const { id, k, coat, place, x, z, done, fox = 0, lamp = 0, lit } of list) {
      let beast = beasts.get(id);
      if (!beast) {
        const animal = k === 'goat' || k === 'fox';
        const made = animal ? createBeast(k, coat, world.worn, { close: follow }) : { group: new THREE.Group(), update() {} };
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.86, 40), paint('#ff5a44', 0.9));
        const share = new THREE.Mesh(new THREE.BufferGeometry(), paint('#ffd977', 0.98));
        for (const [mesh, y] of [[ring, 0.05], [share, 0.06]]) { mesh.rotation.x = -PI / 2; mesh.position.y = y; mesh.renderOrder = 1; }
        const holder = new THREE.Group();
        holder.add(ring, share, made.group);
        scene.add(holder);
        holder.position.set(x, 0, z);
        const [gx, gz] = PLACES[place].gap;
        beast = { group: holder, made, ring, share, shown: -1, turn: k === 'fox' ? Math.atan2(PLACES[place].inner[0] - gx, PLACES[place].inner[1] - gz) : Math.atan2(gx - x, gz - z) + 1.9 };
        made.group.rotation.y = beast.home = beast.turn;
        beasts.set(id, beast);
      }
      const { position } = beast.group;
      const [fromX, fromZ] = [position.x, position.z];
      const ease = still ? 1 : smooth(10, seconds);
      // A fox darts across the path, from one side to the other.
      const side = k === 'fox' ? [cos(beast.home) * 1.1, -sin(beast.home) * 1.1] : [0, 0];
      position.x += (x + side[0] * fox - fromX) * ease;
      position.z += (z + side[1] * fox - fromZ) * ease;
      const speed = seconds > 0 ? hypot(position.x - fromX, position.z - fromZ) / seconds : 0;
      if (speed > 0.25) beast.turn = Math.atan2(position.x - fromX, position.z - fromZ);
      beast.made.group.rotation.y = turnTowards(beast.made.group.rotation.y, beast.turn, still ? 1 : smooth(7, seconds));
      beast.made.update(speed, seconds, clock, still);
      const pulse = still ? 0 : sin(clock * 5);
      beast.ring.material.opacity = 0.84 + pulse * 0.16;
      beast.ring.scale.setScalar((k === 'rope' ? 1.6 : k === 'fire' ? 1.1 : 1) * (follow ? 1 : 1.25 + pulse * 0.1));
      // Red light on the ground, so the whole room finds it.
      glow(position.x, position.z, (k === 'rope' ? 3.4 : 2.7) + pulse * 0.2, 0.62, 0.09, 0.05);
      if (k === 'fox' && !follow) glow(position.x + (lamp - fox) * side[0], position.z + (lamp - fox) * side[1], 1.5, lit ? 1.4 : 0.6, lit ? 0.95 : 0.36, lit ? 0.35 : 0.12);
      beast.share.scale.copy(beast.ring.scale);
      if (k === 'goat' || done === beast.shown) continue;
      beast.shown = done;
      beast.share.geometry.dispose();
      beast.share.geometry = new THREE.RingGeometry(0.88, 1.08, max(3, Math.round(44 * done)), 1, PI / 4 - done * TAU, max(0.001, done * TAU));
    }
  }

  function placeBells(hung = [], t, seconds, rung) {
    for (const [place, bell, tested] of hung) {
      let shown = bells.get(place);
      if (!shown) {
        const [x, z] = BELL_AT[place];
        const mesh = new THREE.Mesh(bellShape, world.worn);
        mesh.castShadow = true;
        mesh.scale.setScalar(follow ? 1.25 : 1.6);
        mesh.position.set(x, BELL_HIGH, z);
        scene.add(mesh);
        shown = { mesh, tag: null, bell: null, tested: null, swing: 0 };
        bells.set(place, shown);
      }
      if (shown.bell !== bell) {
        if (shown.tag) scene.remove(shown.tag);
        shown.tag = null;
        if (bell !== null) { shown.tag = bellTag('ABCDE'[bell], follow ? 0.24 : 0.4); shown.tag.position.copy(shown.mesh.position).add(point.set(0.3, 0.42, 0.3)); scene.add(shown.tag); shown.swing = 0.7; }
        shown.bell = bell;
      }
      if (shown.tested !== tested) { shown.tested = tested; if (tested !== null) shown.swing = 1; }
      shown.mesh.visible = bell !== null;
      if (shown.tag) { shown.tag.visible = !rung; shown.tag.material.color.set(tested === 1 ? '#b9ffb0' : tested === 0 ? '#ff9b86' : '#ffffff'); }
      if (t >= QUAKE_AT.bells && t < QUAKE_AT.still) shown.swing = 1.2;
      shown.swing *= still ? 0 : Math.exp(-seconds * 1.3);
      shown.mesh.rotation.set(sin(clock * 8.4) * shown.swing * 0.5, 0.78, sin(clock * 9) * shown.swing * 0.75 + (still ? 0 : lean * 0.3 + sin(clock * 0.9 + shown.mesh.position.x) * 0.025));
    }
  }

  function placeGaps(gaps = []) {
    for (const [place, , sizes] of gaps) {
      const key = sizes.join();
      const own = filled.get(place);
      if (!own || own.key !== key) {
        if (own) scene.remove(own.group);
        const group = new THREE.Group();
        let up = 0;
        sizes.forEach((rock, n) => {
          const mesh = new THREE.Mesh(rockShape(rock, follow), world.stone);
          mesh.position.y = up * COURSE;
          mesh.scale.set(1.88, 1, 1 - n * 0.03);
          mesh.rotation.y = (n % 2 ? 1 : -1) * 0.03;
          mesh.castShadow = mesh.receiveShadow = true;
          group.add(mesh);
          up += rock;
        });
        const [x, z] = gapAt(place);
        group.position.set(x, 0, z);
        group.rotation.y = place === 'gate' ? 0 : PI / 2;
        scene.add(group);
        filled.set(place, { group, key });
      }
    }
  }

  /** Fires, lamps, sparks and smoke, and the light each throws on the ground. */
  function burn(view, seconds, after) {
    const { fires: lit = '', trouble = [] } = view;
    fires.forEach((fire, n) => {
      const here = lit[n] === '1' && !after;
      const low = trouble.find(item => item.k === 'fire' && hypot(item.x - fire.x, item.z - fire.z) < 0.4);
      const wanted = !here ? 0 : low ? 0.26 + low.done * 0.6 : 1;
      fire.lit = after || still ? wanted : fire.lit + (wanted - fire.lit) * smooth(wanted > fire.lit ? 3 : 5, seconds);
      const dread = view.stage === 'quake' && quakeT > QUAKE_AT.bells ? 0.55 + 0.45 * sin(clock * 31 + n * 3) : 1;
      const strong = fire.lit * dread;
      fire.glow = strong * 16 * (1 + beat(n) * 0.07);
      if (strong > 0.02) {
        flame(fire.x, 0.12, fire.z, 0.3 + strong * 0.88, n, gust * 0.75);
        flame(fire.x + 0.14, 0.08, fire.z - 0.1, 0.2 + strong * 0.5, n + 5, gust * 0.8);
        glow(fire.x, fire.z, 3.7 * (0.5 + strong * 0.5), strong * (0.44 + beat(n) * 0.03), strong * 0.23, strong * 0.08);
        for (let k = 0; k < 4 && !still; k++) { const age = (clock * 0.55 + k * 0.27 + n * 0.13) % 1; glow(fire.x + sin(age * 9 + k * 2 + n) * 0.22 + WIND[0] * gust * age, fire.z + cos(age * 7 + k) * 0.18 + WIND[1] * gust * age, 0.045 * (1 - age), 5, 1.9, 0.4, 0.4 + age * 1.9); }
      }
      // A dead fire goes on smoking.
      const smoke = here ? 0.1 : after ? 1 : 0;
      for (let k = 0; k < 3 && smoke; k++) { const age = ((still ? 0.4 : clock * 0.17) + k / 3 + n * 0.21) % 1; const thick = smoke * sin(min(1, age * 3) * PI / 2) * (1 - age) * 0.075; glow(fire.x + sin(age * 5 + n) * 0.2 * age - gust * age, fire.z + gust * 0.6 * age, 0.25 + age * 0.75, thick, thick * 1.08, thick * 1.35, 0.4 + age * 1.9); }
    });
    const near = follow ? fires.toSorted((a, b) => (hypot(a.x - centre.x, a.z - centre.z) - (a.glow ? 40 : 0)) - (hypot(b.x - centre.x, b.z - centre.z) - (b.glow ? 40 : 0))) : fires;
    fireLights.forEach((light, n) => { light.position.set(near[n].x + 0.15, 1.15, near[n].z + 0.15); light.intensity = near[n].glow; });
    const flicker = after ? 0 : 1 + beat(9) * 0.06;
    brazier.intensity = 11 * flicker;
    vigil.intensity = after ? 0 : 9 * (1 + beat(14) * 0.05);
    if (!after) {
      flame(BRAZIER[0], BRAZIER[1] - 0.04, BRAZIER[2], 0.62, 9, gust * 0.6);
      glow(BRAZIER[0], BRAZIER[2] + 0.6, 2.4, 0.5, 0.27, 0.1);
      LAMPS.forEach(([x, y, z], n) => flame(x, y, z + 0.05, 0.24, n + 11));
      glow(LAMPS[1][0] - 0.4, LAMPS[1][2] + 1, 1.7, 0.3, 0.17, 0.07);
      for (const [x, , z] of LAMPS.slice(2)) glow(x, z + 0.5, 1.3, 0.28, 0.16, 0.07);
    }
  }

  /** The stone, its ropes and seals, before and after. */
  function dress(view, after) {
    const { ropes, act, locks = '' } = view;
    const seen = ropes ?? (act?.knots && act.ends ? act : null);
    if (seen) tied = { rings: seen.rings, rusted: seen.rusted ?? tied?.rusted ?? [], knots: seen.knots, ends: seen.ends, pull: seen.pull ?? tied?.pull ?? 0 };
    // A phone that never saw the ropes draws some that are tied, once they are.
    const shut = locks[0] === '1';
    const plain = { rings: 8, rusted: [2, 6], knots: [4, 1, 1], ends: shut ? [[1, 5], [0, 7], [3, 4]] : [[null, null], [null, null], [null, null]], pull: 0 };
    const now = tied ?? plain;
    const tight = shut ? 1 : Math.round((now.pull ?? 0) * 5) / 5;
    const key = JSON.stringify([now.rings, now.rusted, now.knots, now.ends, tight, after, shut]);
    if (key !== tackKey) { tackKey = key; dressStone(now, tight, after, !shut); }
    seals.visible = !after;
    ours.visible = Boolean(view.sealed ?? locks[1] === '1');
    bits.visible = after;
    world.wheel.position.x = DISC.x + (after ? DISC.rolled : 0);
    // It turned as it went.
    world.wheel.rotation.z = after ? -DISC.rolled / DISC.r : 0;
  }

  /** Air and light: from deep night, paler with each lock and watch, to the grey before sunrise. */
  function weather(view, seconds, after) {
    const { stage, phase, locks = '', wind = 0, hush } = view;
    const goal = after ? 1 : stage === 'quake' ? 0.5 : { watch1: 0.16, watch2: 0.26, last: 0.36 + 0.12 * min(1, (hush ?? 0) / 6000) }[phase] ?? 0.02 * [...locks].filter(lock => lock === '1').length;
    late = after || still ? goal : late + (goal - late) * smooth(0.5, seconds);
    for (const [colour, name] of [[scene.background, 'air'], [sky.color, 'sky'], [sky.groundColor, 'ground'], [moon.color, 'moon']]) colour.set(NIGHT[name]).lerp(paler.set(DAWN[name]), late);
    sky.intensity = (follow ? 0.92 : 1.12) * (1 + late * 0.75);
    moon.intensity = (follow ? 1.7 : 2.05) * (1 + late * 0.25);
    horizon.paint(late);
    const howl = stage === 'quake' && quakeT > QUAKE_AT.shake && !after ? 1.6 : wind > 1 ? 1 : 0;
    // The leaves come first, so there is time to stop.
    const breeze = howl || (wind ? 0.4 : 0);
    const bend = howl * 1.35 || (wind ? 1 : phase === 'watch2' ? 0.22 : 0.03);
    gust = still ? breeze : gust + (breeze - gust) * smooth(breeze ? 5 : 2, seconds);
    lean = still ? bend : lean + (bend - lean) * smooth(bend > lean ? 3.4 : 1.8, seconds);
    world.wind.windTime.value = still ? 0 : clock;
    world.wind.windGust.value = gust;
    world.wind.windLean.value.set(WIND[0] * lean, WIND[1] * lean).multiplyScalar(1 + (still ? 0 : 0.12 * sin(clock * 4.2) * gust));
    mistMaterial.opacity = follow ? 0.34 : 0.55 - gust * 0.2;
    mists.forEach(({ card, x, z }, n) => { const drift = still ? 0 : clock * (0.05 + gust * 0.2); card.position.x = x + sin(drift + n * 1.9) * 2.2; card.position.z = z + cos(drift * 0.8 + n) * 0.8; });
    let n = 0;
    EYES.forEach(([x, y, z], k) => {
      const life = still ? 0.3 : (clock * 0.07 + k * 0.37) % 1;
      const open = after || stage === 'quake' || life > 0.62 || abs(sin(clock * 0.9 + k * 2.2)) < 0.07 ? 0 : 1;
      for (const side of [-1, 1]) { pose.position.set(x + side * 0.055 * 0.7, y, z - side * 0.055 * 0.7); pose.quaternion.copy(facing); pose.scale.set(open, open * 0.8, 1); pose.updateMatrix(); eyes.setMatrixAt(n++, pose.matrix); }
    });
    eyes.instanceMatrix.needsUpdate = true;
    litter.visible = gust > 0.05 && !after;
    if (litter.visible) {
      for (let k = 0; k < litter.count; k++) { const run = (clock * 0.42 + k * 0.137) % 1; pose.position.set(31 - run * 36 + sin(k * 7) * 3, 0.35 + (k % 7) * 0.33 + sin(run * 20 + k) * 0.22, (k * 5.3) % 17 + run * 5); pose.rotation.set(clock * 5 + k, k, clock * 7 + k); pose.scale.setScalar(min(1, gust * 1.4)); pose.updateMatrix(); litter.setMatrixAt(k, pose.matrix); }
      litter.instanceMatrix.needsUpdate = true;
    }
  }

  /** Leaves thin out where somebody is behind them, so nobody is lost under a tree. */
  function partLeaves(list, seconds) {
    for (const { x, z, size: grown, thin } of world.crowns) {
      const [across, up] = [(x - z) * Math.SQRT1_2, 2.35 * grown * 0.857 - 0.3677 * (x + z)];
      const covers = list.some(person => person.x + person.z < x + z + 0.5 && abs((person.x - person.z) * Math.SQRT1_2 - across) < 1.45 * grown && abs(0.75 * 0.857 - 0.3677 * (person.x + person.z) - up) < 1.35 * grown);
      thin.value += ((covers ? 0.97 : 0) - thin.value) * (still ? 1 : smooth(6, seconds));
    }
  }

  function stampLocks(view, seconds, t) {
    const { locks = '', stage } = view;
    LOCKS[1].forEach((lock, n) => {
      const stamp = stamps.get(lock);
      const shut = locks[n] === '1';
      if (shut && locksSeen && locksSeen[n] !== '1') stamp.slam();
      // Four of them crack. The wall is whole, and nobody came through it.
      const crack = stage === 'quake' && lock !== 'gaps' ? step(QUAKE_AT.shake + n * 260, QUAKE_AT.shake + 900 + n * 260, t) : 0;
      // During the watches they are only a reminder, and must not hide anybody.
      const large = stage === 'play' && view.phase !== 'locks' ? 0.42 : 1;
      stamp.group.scale.setScalar(still ? large : stamp.group.scale.x + (large - stamp.group.scale.x) * smooth(3, seconds));
      if (stamp.update(shut && t < QUAKE_AT.still, crack, seconds, still)) bang = 1;
    });
    locksSeen = locks;
    bang *= Math.exp(-seconds * 9);
  }

  const RIGHT = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
  const [eye, look] = [new THREE.Vector3(), new THREE.Vector3()];
  let aside = 0;
  function frameCamera(zoom, after, t) {
    const aspect = width / height;
    const tall = follow ? phoneTall(aspect) : max(20.6, 35 / aspect);
    const rattle = still ? 0 : bang * 0.09 + (t > QUAKE_AT.bells && t < QUAKE_AT.still ? (t < QUAKE_AT.shake ? 0.03 : 0.2) : 0);
    const [jx, jy] = [sin(clock * 71) * rattle, sin(clock * 93 + 1) * rattle];
    if (after) {
      // It starts where the flat picture stood, then stoops to the door and looks in.
      camera = deep;
      const go = still ? 1 : step(QUAKE_AT.still + 700, QUAKE_AT.look + 2_700, t);
      // Swing round to face the door late, past the tree and over the hut, and keep closing in at an even rate.
      look.set(...GARDEN.centre).lerp(point.set(DISC.x, 0.66, -2.2), 1 - (1 - go) ** 1.8);
      eye.copy(TOWARDS_CAMERA).lerp(point.set(0.018, 0.084, 0.996), step(0.3, 1, go)).normalize().multiplyScalar(60 * (3.34 / 60) ** go).add(look);
      deep.fov = 19.6 + 20 * step(0.45, 1, go);
      deep.aspect = aspect;
      deep.position.copy(eye);
      deep.lookAt(look);
    } else {
      camera = flat;
      flat.top = tall / 2;
      flat.bottom = -flat.top;
      const wide = tall * aspect;
      // On the TV the garden stands clear of the list on the left.
      flat.right = wide * (0.5 - aside);
      flat.left = flat.right - wide;
      flat.zoom = zoom;
      flat.position.copy(centre).addScaledVector(TOWARDS_CAMERA, 60).addScaledVector(RIGHT, jx);
      flat.position.y += jy;
      flat.lookAt(point.copy(centre).addScaledVector(RIGHT, jx).setY(centre.y + jy));
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    facing.copy(camera.quaternion);
  }

  return {
    setStill(value) { still = value; },
    resize(nextWidth, nextHeight, ratio = 1) {
      width = max(1, nextWidth);
      height = max(1, nextHeight);
      sharpness = ratio;
      renderer.setPixelRatio(steps ? max(0.6, ratio * (steps < 3 ? 0.7 : 0.5)) : ratio);
      renderer.setSize(width, height, false);
    },
    /** `view` is the packet with `people` added. A phone looks at `self`, and `prompt` is what its button would use. */
    draw(view, elapsed, { self, prompt, zoom = 1 } = {}) {
      const seconds = max(0, elapsed);
      clock += seconds;
      keepUp(seconds);
      const shaking = view.stage === 'quake';
      quakeT = shaking ? (abs(quakeT + seconds * 1000 - view.t) > 220 ? view.t : quakeT + seconds * 1000) : 0;
      const t = quakeT;
      const after = shaking && t >= QUAKE_AT.still;
      const people = view.people ?? [];
      if (follow && self) {
        const [x, z] = GARDEN.lookAt(self.x, self.z);
        point.set(x, 0.7, z);
        centre.lerp(point, centre.distanceTo(point) > 6 ? 1 : smooth(9, seconds));
      }
      zoomed += (zoom - zoomed) * (still ? 1 : smooth(5, seconds));
      const list = !follow && view.stage === 'play' ? BOARD : 0;
      aside += (list - aside) * (still || clock < 1 ? 1 : smooth(3, seconds));
      frameCamera(zoomed, after, t);
      softAt = flameAt = 0;
      weather(view, seconds, after);
      world.open(view.gaps ?? [], (view.hung ?? []).map(([place]) => place));
      burn(view, seconds, after);
      const torch = placeClerks(view, seconds, self, after);
      placeItems(after ? [] : view.items);
      placePlaces(shaking ? {} : view);
      placeTrouble(shaking ? [] : view.trouble, seconds);
      placeBells(view.hung, t, seconds, view.locks?.[2] === '1');
      placeGaps(view.gaps);
      dress(view, after);
      stampLocks(view, seconds, t);
      partLeaves([...people, ...(self ? [self] : []), ...(view.items ?? []), ...(view.trouble ?? [])], seconds);

      const [tx, tz, td] = view.tirzah ?? [TIRZAH[1].x, TIRZAH[1].z, 0.4];
      const gap = hypot(tx - boss.x, tz - boss.z);
      const ease = gap > 3 || still ? 1 : smooth(12, seconds);
      boss.wait = gap > 0.03 ? 0.18 : max(0, boss.wait - seconds);
      boss.x += (tx - boss.x) * ease;
      boss.z += (tz - boss.z) * ease;
      boss.d = turnTowards(boss.d, td, still ? 1 : smooth(10, seconds));
      boss.person.group.position.set(boss.x, 0, boss.z);
      boss.person.group.rotation.set(0, boss.d, 0);
      boss.person.update({ walking: boss.wait > 0 && !after, badge: null, item: null }, seconds, clock, still || after);
      if (after) lay(boss.person.group, 3);
      guards.forEach(({ person, spear, x, z, dir }, n) => {
        person.update({ walking: false, badge: null, item: null }, seconds, 0, true);
        person.group.position.set(x, 0, z);
        person.group.rotation.set(0, dir, 0);
        const side = n ? 0.36 : -0.36;
        spear.position.set(x + cos(dir) * side * size, 0, z + 0.2 - sin(dir) * side);
        spear.rotation.set(0, dir, after ? PI / 2 - 0.02 : 0);
        if (after) { lay(person.group, n * 1.4 + 0.3); spear.position.y = 0.06; }
      });

      const spot = !shaking && prompt && (items.get(prompt)?.group.position ?? roleSpot(prompt, view.trouble ?? []) ?? GARDEN.stations.find(({ id }) => id === prompt));
      target.visible = Boolean(spot);
      if (spot) {
        target.position.set(spot.x, 0.075, spot.z);
        target.scale.setScalar(still ? 1.2 : 1.2 + sin(clock * 5) * 0.12);
      }
      if (follow && self) {
        if (torch) lantern.position.set(torch.x + 0.2, torch.y + 0.35, torch.z + 0.2); else lantern.position.set(self.x + 0.5, 1.9, self.z + 0.5);
        lantern.intensity += ((behindHut(self.x, self.z) ? 5 : torch ? 21 + beat(3) * 1.5 : 12) - lantern.intensity) * (still ? 1 : smooth(8, seconds));
      } else if (!follow) {
        // Morning finds its way in, and there is nobody there.
        const open = after ? step(QUAKE_AT.still, QUAKE_AT.look, t) : 0;
        if (open) tombLight(t, open); else lantern.intensity = 0;
        sky.intensity *= 1 - 0.5 * step(QUAKE_AT.look, QUAKE_AT.look + 2_000, t) * open;
        world.linen.emissiveIntensity = open * 0.05;
        if (open) { glow(DISC.x, 1.6, 1.7 * open, 0.2, 0.17, 0.12); }
      }
      if (shaking && t > QUAKE_AT.bells && !still) for (let k = 0; k < 26; k++) {
        // Dust runs down the rock and lifts off the ground.
        const age = (clock * (after ? 0.12 : 0.8) + k * 0.381) % 1;
        const thick = (after ? 0.018 : 0.07 * step(QUAKE_AT.bells, QUAKE_AT.shake + 400, t)) * sin(age * PI);
        glow(7 + (k * 3.7) % 15, 0.6 + (k % 4) * 0.35, 0.4 + age * 0.9, thick * 1.1, thick, thick * 0.9, k % 3 ? 3.4 - age * 3 : 0.2 + age * 0.7);
      }
      const flash = shaking ? (after ? 1 - step(QUAKE_AT.still + 150, QUAKE_AT.look - 100, t) : step(QUAKE_AT.shake + 500, QUAKE_AT.still - 250, t)) : 0;
      white.visible = flash > 0;
      white.material.uniforms.amount.value = flash;
      for (const [mesh, count] of [[flames, flameAt], [soft, softAt]]) { mesh.count = count; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; }
      try { renderer.render(scene, camera); } catch (error) {
        // It may have stopped half way through the shadows, and would paint every later picture there too.
        renderer.setRenderTarget(null);
        renderer.resetState();
        throw error;
      }
    },
    /** Send the garden to the graphics card while a page covers the picture. */
    prepare() { frameCamera(1, false, 0); weather({}, 0, false); renderer.render(scene, camera); },
    /** Canvas position in CSS pixels for a point above the ground. */
    project(x, z, lift = 0) { point.set(x, lift, z).project(camera); return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height }; },
    clerkAt: name => clerks.get(name),
    isLost: () => renderer.getContext().isContextLost(),
    cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      scene.traverse(node => {
        node.geometry?.dispose();
        for (const material of [node.material ?? []].flat()) { for (const name of ['map', 'normalMap', 'roughnessMap']) material[name]?.dispose(); material.dispose(); }
        node.customDepthMaterial?.dispose();
        if (node.isLight) node.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

/** How somebody stands at each kind of place, in the Dossier's own poses. */
const BADGES = {
  ropes: 'pull', haul: 'pull', creak: 'knock', seal: 'mould', post: 'door', watch: 'door', stone: 'door', hand: 'door', hut: 'torch', fire: 'torch', feed: 'mould', shield: 'lamp', block: 'help', lamp: 'lamp', open: 'pull', gap: 'mould',
};

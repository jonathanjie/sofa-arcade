/** The friends' house in three dimensions, on both screens: one lamp upstairs, one down, and the night at every opening. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { C, smooth } from '../bethlehem-dossier/kit.mjs';
import { cards, drawing, flamePicture, once } from '../bethlehem-dossier/palace.mjs';
import { createClerk, createShape } from '../bethlehem-dossier/people.mjs';
import { VIEW, phoneTall } from '../bethlehem-dossier/view.mjs';
import { LOCKS, STAIR, UPSTAIRS as UP, mapOf } from './maps.mjs';
import { BACK, CHALK, HATCH, LAMPS, LANE, STREET, WINDOWS, buildHouse, buildLane, buildRoom, createChalk, createNight, createSkins } from './house-build.mjs';
import { drawSign } from './house-art.mjs';
import { createStamp } from './garden-signs.mjs';
import { createFriends } from './house-people.mjs';
import { ENDING_AT } from './timeline.mjs';

const { PI, sin, cos, min, max, hypot, abs } = Math;
const TOWARDS_CAMERA = new THREE.Vector3(...VIEW);
const turnTowards = (from, to, amount) => from + Math.atan2(sin(to - from), cos(to - from)) * amount;
/** What somebody's body does at each kind of place, from the poses the Dossier's clerks know. */
const POSES = { beam: 'shaft', door: 'door', wall: 'hills', lookout: 'hills', tally: 'door', ready: 'pull', shut: 'pull', table: 'desk' };
/** Where each lock's SHUT stamp and chalk tick stand, in the order of the five. */
export const SIGNS = [[0.42, 1.5, 12.5], [BACK.x, 1.2, 8.1], [6.5, UP + 1.42, 0.25], [(HATCH.x0 + HATCH.x1) / 2, HATCH.y + 0.35, 2], [11, UP + 1.18, STAIR.z0 + 0.35]];
/** Where the light comes from when it comes. It is always outside the picture. */
const PEACE_FROM = [15.6, UP + 1.9, 5.4];

/** The looks at each lock while phones are dark: `[x, y, z, how much of the house fits in the picture]`. */
export const SHOTS = {
  bolt: [11.05, UP + 0.8, 7, 5], beam: [0.5, 1.35, 12.6, 7.6], back: [8.3, 0.95, 7.9, 5.4], shutters: [6.5, UP + 1.25, 0.3, 11.4], hatch: [12.4, UP + 2.3, 1.9, 5.4],
  people: [6.8, UP + 0.55, 4.3, 9.6], chalk: [0.2, (CHALK.low + CHALK.high) / 2, (CHALK.z0 + CHALK.z1) / 2, 4.3], peace: [7, UP + 0.5, 4.2, 8.2], past: [LANE.x + 0.6, 1.15, LANE.z, 7.4],
};
export function shotAt({ stage, t, poll }) {
  // The chalk people are counted in close-up.
  if (stage === 'play') return poll && poll.shown !== null ? 'chalk' : null;
  if (stage === 'past') return 'past';
  if (stage !== 'ending') return null;
  if (t < ENDING_AT.people) return 'bolt';
  if (t < ENDING_AT.screen) return 'people';
  if (t < ENDING_AT.locks[0]) return null;
  if (t < ENDING_AT.count) return LOCKS[3][ENDING_AT.locks.findLastIndex(at => t >= at)];
  return t < ENDING_AT.here ? 'chalk' : t < ENDING_AT.light ? 'people' : 'peace';
}

/** Cut back to the table, follow the first faces as they turn, then
 * draw back to include everyone. The two renderers use the same blocking. */
export function houseShot(name, view, still) {
  if (still || view.stage !== 'ending' || view.t < ENDING_AT.here) return SHOTS[name];
  const glide = (start, end) => {
    const k = max(0, min(1, (view.t - start) / (end - start)));
    return k * k * (3 - 2 * k);
  };
  const turn = glide(ENDING_AT.here + 350, ENDING_AT.peace + 100);
  const settle = glide(ENDING_AT.peace, ENDING_AT.end - 900);
  return [5.5 + 2.15 * turn - 0.65 * settle, UP + 0.78 - settle * 0.38,
    3.6 + 0.65 * settle, 6.4 - turn * 0.56 + settle * 2.86];
}

/** A tick in chalk: ready, and not shut yet. */
const tick = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const pen = canvas.getContext('2d');
  Object.assign(pen, { lineCap: 'round', lineJoin: 'round' });
  for (const [colour, wide] of [['rgba(20,12,8,.7)', 26], ['#fff8ea', 13]]) { pen.strokeStyle = colour; pen.lineWidth = wide; pen.beginPath(); pen.moveTo(18, 52); pen.lineTo(40, 74); pen.lineTo(80, 20); pen.stroke(); }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
};

/** Brass medallions on the lintels match the signs seen from the roof. */
function medallion(n) {
  return drawing(128, 128, ctx => {
    ctx.fillStyle = '#281308'; ctx.strokeStyle = '#c19158'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(64, 63, 57, 0, PI * 2); ctx.fill(); ctx.stroke();
    drawSign(ctx, n, 64, 63, 43);
  });
}

export function createHouseScene(canvas, { follow = false } = {}) {
  const document = canvas.ownerDocument;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = follow ? 1.3 : 1.25;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#06070c');
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);

  const skins = createSkins();
  const parts = buildHouse(follow);
  const show = (geometry, material, casts = true) => { const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = casts; mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  show(parts.lime, skins.lime, false);
  show(parts.stone, skins.stone);
  show(parts.wood, skins.wood);
  scene.add(createNight());
  const chalk = createChalk(document);
  scene.add(chalk.mesh);

  // The street door swings out into the lane, so it never sweeps anybody aside.
  const hung = (geometry, x, y, z, turn = 0) => { const mesh = show(geometry, skins.wood); mesh.position.set(x, y, z); mesh.rotation.y = turn; return mesh; };
  const street = hung(parts.street, 0.02, 0.02, STREET.z1 - 0.02, PI / 2);
  hung(parts.back, BACK.x - BACK.half + 0.015, 0.02, 7.72);
  const leaves = [hung(parts.stairLeaf, STAIR.x0 + 0.01, UP, STAIR.z0 + 0.12), hung(parts.stairLeaf, STAIR.x1 - 0.01, UP, STAIR.z0 + 0.12)];
  leaves[1].scale.x = -1;
  const mirrored = skins.wood.clone();
  mirrored.onBeforeCompile = skins.wood.onBeforeCompile;
  mirrored.side = THREE.BackSide;
  const shutters = WINDOWS.map(x => [-1, 1].map(s => { const mesh = hung(parts.shutter, x + s * 0.5, UP + 0.83, 0.05); mesh.scale.x = -s; if (s > 0) mesh.material = mirrored; return mesh; }));
  leaves[1].material = mirrored;
  const hatch = hung(parts.hatch, HATCH.x0, HATCH.y + 0.12, HATCH.z0);
  const ladder = hung(parts.ladder, 12.62, UP, 2.95);
  ladder.rotation.set(-0.24, 0, 0);
  const beam = hung(parts.beam, 5, 0.2, 12);
  const backBar = hung(parts.backBar, BACK.x, 0.94, 7.93);
  const bolt = hung(parts.bolt, 11, UP + 0.86, STAIR.z0 + 0.2);
  const windowBars = WINDOWS.map(x => hung(parts.windowBar, x, UP + 1.3, 0.13));
  const pins = WINDOWS.map(x => hung(parts.pin, x, UP + 1.2, 0.132));
  const signs = WINDOWS.map((x, n) => {
    const map = once(`gp-window-${n}`, () => medallion(n));
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false }));
    badge.position.set(x + 0.1, UP + 2.12, 0.1);
    badge.renderOrder = 3;
    scene.add(badge);
    return badge;
  });
  let room = [];
  let roomKey;

  // Light: a breath of cold from the open side, a lamp upstairs, a lamp down here, and two small ones that only reach their own corner.
  const sky = new THREE.HemisphereLight('#8796c4', '#40281a', follow ? 0.75 : 0.92);
  const moon = new THREE.DirectionalLight('#8ea6dc', follow ? 0.35 : 0.5);
  moon.position.set(26, 20, 24);
  scene.add(sky, moon);
  const lampAt = ([x, y, z], power, reach) => {
    const light = new THREE.PointLight('#ffa552', power, reach, 1.5);
    light.position.set(x + 0.12, y + (reach > 6 ? 0.34 : 0.16), z + 0.12);
    scene.add(light);
    return { light, power };
  };
  const lamps = [lampAt(LAMPS.up, 10, 10), lampAt(LAMPS.down, follow ? 15 : 17, 11), lampAt([0.7, 1.9, 9.8], 9, 5)];
  // The pillar turns its back to the lamp. A little light on that side shows its stones.
  const pillarLight = new THREE.PointLight('#c79a78', 5, 4.2, 1.6);
  scene.add(pillarLight);
  // The hanging lamps throw everyone's shadow outwards along the floor.
  const thrown = ([x, y, z], floor, power) => {
    const lift = floor ? 0.36 : 1.3;
    const light = new THREE.SpotLight('#ffab5e', power, 18, 1.3, 0.5, floor ? 1.05 : 0.8);
    light.position.set(x, y + lift, z);
    light.target.position.set(x, floor, z + 0.01);
    light.castShadow = true;
    light.shadow.mapSize.setScalar(follow ? 1024 : 2048);
    light.shadow.camera.near = 0.55;
    light.shadow.bias = -0.0025;
    light.shadow.normalBias = 0.03;
    light.shadow.radius = 5;
    scene.add(light, light.target);
    return { light, power };
  };
  // A phone sees one floor at a time, so its one shadow lamp goes along.
  const spots = follow ? [thrown(LAMPS.down, 0, 62)] : [thrown(LAMPS.up, UP, 60), thrown(LAMPS.down, 0, 74)];
  // The light at the end. It is there from the start with no strength, so that nothing has to be prepared when it comes.
  let peace = null;
  if (!follow) {
    peace = new THREE.SpotLight('#ffbf68', 0, 30, 0.95, 0.9, 0.7);
    peace.position.set(...PEACE_FROM);
    peace.target.position.set(4.5, UP + 0.6, 2.8);
    peace.castShadow = true;
    peace.shadow.mapSize.setScalar(2048);
    peace.shadow.bias = -0.002;
    peace.shadow.normalBias = 0.03;
    peace.shadow.radius = 6;
    peace.shadow.autoUpdate = false;
    scene.add(peace, peace.target);
  }
  const flames = new THREE.InstancedMesh(cards([[-1.25, -1, 1.25, 1.5, 0, 0, 0, 0.5, 1], [-0.34, -0.09, 0.34, 0.62, 0.3, 0.5, 0, 1, 1]]),
    new THREE.MeshBasicMaterial({ map: once('flame', flamePicture), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 3);
  flames.frustumCulled = false;
  flames.renderOrder = 2;
  scene.add(flames);
  const wicks = [[LAMPS.up[0] + 0.12, LAMPS.up[1], LAMPS.up[2] + 0.22, 0.42], [LAMPS.down[0] + 0.12, LAMPS.down[1], LAMPS.down[2] + 0.22, 0.42], [LAMPS.niche[0] + 0.18, LAMPS.niche[1] + 0.08, LAMPS.niche[2], 0.26]];
  const pose3 = new THREE.Object3D();

  // Moonlight under the street door, and whoever is standing in it.
  const slitShape = new THREE.PlaneGeometry(1.7, 0.42, 6, 1).rotateX(-PI / 2).rotateY(PI / 2).translate(0.3, 0.045, 12.5);
  slitShape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 14 }, (_, k) => { const x = slitShape.attributes.position.getX(k); const edge = k % 7 === 0 || k % 7 === 6 ? 0.2 : 1; return x < 0.3 ? [0.25 * edge, 0.42 * edge, 0.85 * edge] : [0, 0, 0]; }).flat(), 3));
  const slit = new THREE.Mesh(slitShape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(slit);
  const boots = [-0.24, 0.16].map(z => { const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16).scale(1.9, 0.75, 1).rotateX(-PI / 2).translate(0.3, 0.05, 12.5 + z), new THREE.MeshBasicMaterial({ color: '#0a0604', transparent: true, opacity: 0, depthWrite: false })); mesh.renderOrder = 1; scene.add(mesh); return mesh; });

  const stamps = SIGNS.map(at => { const stamp = createStamp(follow ? 0.5 : 0.66); stamp.group.position.set(...at); scene.add(stamp.group); return stamp; });
  const chalkTick = once('gp-tick', tick);
  const ticks = SIGNS.map(([x, y, z]) => { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: chalkTick, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); sprite.position.set(x, y, z); sprite.renderOrder = 5; sprite.visible = false; scene.add(sprite); return sprite; });
  let stamped;
  let lane = null;

  const ringGeometry = new THREE.RingGeometry(0.52, 0.66, 28).rotateX(-PI / 2);
  const placeGeometry = new THREE.RingGeometry(0.72, 0.88, 40).rotateX(-PI / 2);
  const ringMaterial = (colour, opacity) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false });
  const target = new THREE.Mesh(ringGeometry, ringMaterial('#ffffff', 0.9));
  target.visible = false;
  scene.add(target);
  const placeRings = [];

  const scale = follow ? 1 : 1.16;
  const friends = createFriends(scene, { close: follow, scale, light: [PEACE_FROM[0], PEACE_FROM[2]] });
  const crew = new Map();
  let map = mapOf(3);
  let [width, height, sharpness] = [1, 1, 1];
  let still = false;
  let clock = 0;
  let slow = 0;
  let steps = 0;
  let zoomed = 1;
  let zoomedIn = false;
  let shot;
  let first = true;
  const centre = new THREE.Vector3(7, 1, 9);
  const point = new THREE.Vector3();
  /** Everything that slides, swings or drops, by name, easing to where the host says it is. */
  const eased = {};
  const ease = (name, to, rate, seconds) => { eased[name] = first || still || eased[name] === undefined ? to : eased[name] + (to - eased[name]) * smooth(rate, seconds); return eased[name]; };
  /** A heavy thing drops faster and faster, then stops dead. */
  const drop = { y: 0, speed: 0 };

  function keepUp(seconds) {
    slow = max(0, slow + (seconds >= 0.09 ? 4 : seconds > 0.03 ? 1 : -1));
    if (slow < 45 || steps >= 3) return;
    slow = 0;
    steps++;
    if (steps === 2) for (const { light } of spots) light.castShadow = false;
    else { renderer.setPixelRatio(max(0.6, sharpness * (steps === 1 ? 0.7 : 0.5))); renderer.setSize(width, height, false); }
  }

  function removePerson(look, clerk) {
    scene.remove(clerk.group);
    clerk.person.dispose();
    clerk.ring.material.dispose();
    clerk.shape.dispose();
    crew.delete(look);
  }
  function placeCrew(view, seconds) {
    const present = new Set();
    const lit = view.stage === 'ending' && view.t > ENDING_AT.light + 300;
    for (const data of view.people) {
      present.add(data.look);
      let clerk = crew.get(data.look);
      if (clerk && clerk.style !== data.style) { removePerson(data.look, clerk); clerk = null; }
      if (!clerk) {
        const person = createClerk(data.look, { close: follow, style: data.style });
        const shape = createShape(person.group, LOOKS[data.look].colour);
        const ring = new THREE.Mesh(ringGeometry, ringMaterial(LOOKS[data.look].colour, 0.85));
        ring.position.y = 0.04;
        person.group.add(ring);
        person.group.scale.setScalar(scale);
        scene.add(person.group);
        clerk = { group: person.group, person, shape, ring, style: data.style, x: data.x, z: data.z, d: data.d };
        crew.set(data.look, clerk);
      }
      const jump = hypot(data.x - clerk.x, data.z - clerk.z) > 1.7;
      const amount = jump || data === view.self ? 1 : smooth(16, seconds);
      clerk.x += (data.x - clerk.x) * amount;
      clerk.z += (data.z - clerk.z) * amount;
      const facing = lit ? Math.atan2(PEACE_FROM[0] - clerk.x, PEACE_FROM[2] - clerk.z) : view.stage === 'ending' ? Math.atan2(6.7 - clerk.x, 3.7 - clerk.z) : data.d;
      clerk.d = jump || still ? facing : turnTowards(clerk.d, facing, smooth(lit ? 4 : 14, seconds));
      clerk.group.position.set(clerk.x, map.heightAt(clerk.x, clerk.z), clerk.z);
      clerk.group.rotation.y = clerk.d;
      clerk.ring.visible = view.stage === 'play';
      clerk.shape.show(view.stage === 'play' && ((clerk.z < 7.2 && clerk.z > 5 && clerk.x > 8.6) || (view.room ?? []).some(([x, z]) => clerk.x < x + 0.3 && clerk.x > x - 1.7 && clerk.z < z + 0.3 && clerk.z > z - 1.7)));
      clerk.person.update({ walking: Boolean(data.w), badge: POSES[data.b] ?? null, item: null }, seconds, clock, still);
    }
    for (const [look, clerk] of crew) if (!present.has(look)) removePerson(look, clerk);
  }

  function placeRingsAt(places) {
    while (placeRings.length < places.length) { const ring = new THREE.Mesh(placeGeometry, ringMaterial(C.gold, 0.8)); placeRings.push(ring); scene.add(ring); }
    placeRings.forEach((ring, n) => {
      const spot = places[n];
      ring.visible = Boolean(spot);
      if (!spot) return;
      ring.position.set(spot.x, map.heightAt(spot.x, spot.z) + 0.05, spot.z);
      ring.material.opacity = still ? 0.8 : 0.66 + sin(clock * 2.5) * 0.2;
    });
  }
  /** The host names the beam's handles, which move, so the two ends are ringed instead. */
  const spotOf = (id, { beam: [x, z, a] = [0, 0, 0] }) => {
    if (id.startsWith('beam')) { const s = id === 'beam0' ? -1 : 1; return { x: x + s * sin(a) * 2.3, z: z + s * cos(a) * 2.3 }; }
    return map.stations.find(station => station.id === id);
  };

  /** When the last tap fell, in seconds, so the door shakes with each. */
  function shaken({ knock, stage }) {
    if (!knock || stage !== 'play') return 0;
    const t = knock.t + (clock - knockAt) * 1000;
    const last = knock.taps.flat().findLast(at => at <= t);
    return last === undefined || t - last > 260 ? 0 : (1 - (t - last) / 260) * sin((t - last) * 0.09);
  }
  let knockAt = 0;
  let knockKey;

  function moveThings(view, seconds) {
    const { locks = '00000', ready = '00000', shades = '0000', beam: spot = [5, 12, 0, 0], stage, people, phase } = view;
    const isShut = n => locks[n] === '1' || stage === 'ending' || stage === 'past';
    const home = stage === 'play' && phase === 'home';
    const near = (x, z, far) => people.some(person => hypot(person.x - x, person.z - z) < far) || (view.friends ?? []).some(([px, pz]) => hypot(px - x, pz - z) < far);
    if (view.knock && `${view.knock.round} ${Math.floor(view.knock.t / 50)}` !== knockKey) { knockKey = `${view.knock.round} ${Math.floor(view.knock.t / 50)}`; knockAt = clock; }

    // The street door.
    const coming = stage === 'play' && (home ? people.some(person => person.x < 2.6 && abs(person.z - 12.5) < 1.7) : (view.friends ?? []).some(([x, z]) => x < 2.4 && abs(z - 12.5) < 1.8));
    street.rotation.y = PI / 2 + ease('street', coming ? 1.35 : 0, coming ? 9 : 5, seconds) + shaken(view) * 0.022;
    street.position.x = 0.02 + shaken(view) * 0.02;
    const [x, z, a, up] = spot;
    const away = home && (coming || eased.street > 0.05);
    const held = !up && people.some(({ b }) => b === 'beam');
    const wanted = up ? (isShut(0) && !away ? 1.02 : phase === 'count' ? 3.15 : 2.36) : held ? 0.86 : 0.2;
    if (first || still) Object.assign(drop, { y: wanted, speed: 0 });
    else if (up && wanted < drop.y) { drop.speed += 13 * seconds; drop.y -= drop.speed * seconds; if (drop.y <= wanted) Object.assign(drop, { y: wanted, speed: 0 }); }
    else { drop.speed = 0; drop.y += (wanted - drop.y) * smooth(7, seconds); }
    beam.position.set(up ? ease('beamx', 0.27, 9, seconds) : (eased.beamx = undefined, ease('bx', x, 14, seconds)), drop.y, ease('bz', z, 14, seconds));
    if (up) eased.bx = x;
    beam.rotation.y = up ? 0 : (eased.ba = eased.ba === undefined || still ? a : turnTowards(eased.ba, a, smooth(14, seconds)));

    // The back door's bar waits on one bracket until it is wanted.
    const barred = isShut(1) && !(home && near(8.4, 8.9, 0.9));
    const loose = view.jolt === 'back' ? 0.14 * sin(clock * 9) : 0;
    const waits = ease('back', barred ? 0 : ready[1] === '1' && view.jolt !== 'back' ? 0.42 : 1, 10, seconds);
    backBar.position.set(BACK.x + waits * 0.22, 0.94 + waits * 0.24 - max(0, waits - 0.42) * 0.55, 7.93 + max(0, waits - 0.42) * 0.12);
    backBar.rotation.z = waits > 0.7 ? 1.22 * (waits - 0.42) / 0.58 + loose : -waits * 0.62 + loose;

    shutters.forEach(([left, right], n) => {
      const open = ease(`win${n}`, shades[n] === '1' || isShut(2) ? (view.jolt === 'shutters' && n === 1 ? 0.35 + 0.12 * sin(clock * 6) : 0) : 1, 8, seconds) * 2.75;
      // One half can be shut while the other still stands open.
      left.rotation.y = -(shades[n] === '2' ? ease(`half${n}`, 0, 8, seconds) * 2.75 : (eased[`half${n}`] = open / 2.75) * 2.75);
      right.rotation.y = open;
      const latched = (isShut(2) || view.pins?.[n] === '1') && !(view.jolt === 'shutters' && n === 1);
      const slide = ease(`pin${n}`, latched ? 1 : 0, 12, seconds);
      pins[n].visible = open < 0.15;
      pins[n].position.x = WINDOWS[n] + (slide - 1) * 0.32;
      signs[n].visible = stage === 'play' && phase === 'work';
      signs[n].scale.setScalar((follow ? 0.66 : 0.82) - 0.16 * slide);
      signs[n].material.opacity = 1 - 0.32 * slide;
      const across = ease(`bar${n}`, isShut(2) ? 0 : 1, 12, seconds);
      windowBars[n].position.x = WINDOWS[n] + across * 0.9;
      windowBars[n].position.y = UP + 1.3 - across * 0.75;
      windowBars[n].rotation.z = across * 1.4;
    });
    ladder.position.y = UP + ease('ladder', ready[3] === '1' || isShut(3) ? (view.jolt === 'hatch' ? 0.5 + 0.1 * sin(clock * 7) : 1.75) : (view.rungs ?? 0) * 1.6, 7, seconds);
    ladder.position.z = 2.95 - eased.ladder * 0.36;
    ladder.visible = !(isShut(3) && eased.ladder > 1.6);
    hatch.rotation.x = -ease('hatch', isShut(3) && ladder.visible === false ? 0 : 1.7, 9, seconds);

    // The door at the top of the stair stands open until the last bolt.
    const shutUp = isShut(4) && !(home && near(11, 7, 1.5));
    const swing = ease('leaves', shutUp ? 0 : 1, shutUp ? 12 : 5, seconds) * 1.9;
    leaves[0].rotation.y = swing;
    leaves[1].rotation.y = -swing;
    bolt.position.x = 11 + ease('bolt', shutUp ? 0 : 1, 14, seconds) * 0.62;
    bolt.visible = swing < 0.5;

    const someone = stage === 'play' && view.knocking && !coming;
    boots.forEach((mesh, n) => { mesh.material.opacity = ease(`boot${n}`, someone ? 0.92 : 0, 6, seconds); mesh.position.z = still ? 0 : sin(clock * 1.3 + n * 2) * 0.025; });
    slit.material.opacity = coming ? 1 : 0.6;
    chalk.show(view.tally ?? 0);

    if (stamped !== undefined) [...locks].forEach((lock, n) => { if (lock === '1' && stamped[n] !== '1') stamps[n].slam(); });
    stamped = locks;
    // In the ending the TV's own large stamp takes over.
    const showStamps = stage === 'play' && !home;
    stamps.forEach((stamp, n) => stamp.update(showStamps && locks[n] === '1', 0, seconds, still));
    ticks.forEach((sprite, n) => { sprite.visible = stage === 'play' && !home && view.phase !== 'count' && ready[n] === '1' && locks[n] !== '1'; sprite.scale.setScalar((follow ? 0.42 : 0.6) * ease(`tick${n}`, sprite.visible ? 1 : 0.2, 9, seconds)); });
    if (stage === 'past' && !lane) lane = buildLane().map((geometry, n) => show(geometry, [skins.lime, skins.stone, skins.wood][n]));
    for (const mesh of lane ?? []) mesh.visible = stage === 'past';
  }

  function light(view, seconds) {
    const flicker = n => (still ? 0 : sin(clock * 10.3 + n * 2.1) * 0.6 + sin(clock * 16.7 + n) * 0.4);
    // When the last bolt falls only the lamp upstairs is left. Nothing about that is sudden.
    const ending = view.stage === 'ending';
    const here = ending ? max(0, min(1, (view.t - ENDING_AT.light) / 2_200)) : 0;
    const glow = here * here * (3 - 2 * here);
    const down = ease('down', ending && (view.t < ENDING_AT.screen || view.t >= ENDING_AT.here) ? 0.25 : 1, 3, seconds);
    const later = view.stage === 'play' && view.phase === 'home' ? 1.2 : 1;
    lamps.forEach(({ light: lamp, power }, n) => { lamp.intensity = power * (n ? down : later) * (1 + flicker(n) * 0.06); });
    if (follow) {
      const above = view.self && map.heightAt(view.self.x, view.self.z) > UP * 0.6;
      const [x, y, z] = above ? LAMPS.up : LAMPS.down;
      spots[0].light.position.set(x, y + (above ? 0.36 : 1.3), z);
      spots[0].light.decay = above ? 1.05 : 0.8;
      spots[0].light.target.position.set(x, above ? UP : 0, z + 0.01);
      spots[0].light.intensity = spots[0].power * (1 + flicker(1) * 0.05);
    } else spots.forEach(({ light: lamp, power }, n) => { lamp.intensity = power * (n ? down : later) * (1 + flicker(n) * 0.05) * (1 - glow * (n ? 0 : 0.35)); });
    if (peace) { peace.intensity = 105 * glow; peace.shadow.needsUpdate = glow > 0; peace.position.z = PEACE_FROM[2] - (1 - glow) * 1.6; }
    // Out in the lane there is only the moon.
    const outside = view.stage === 'past';
    moon.intensity = outside ? 2.6 : follow ? 0.35 : 0.5;
    moon.color.set(outside ? '#b4c8f4' : '#8ea6dc');
    sky.color.set('#8796c4').lerp(new THREE.Color('#ffd9a0'), glow * 0.8);
    sky.intensity = (follow ? 0.75 : 0.92) * (1 + glow * 0.9);
    wicks.forEach(([x, y, z, size], n) => {
      const beat = flicker(n);
      pose3.position.set(x, y, z);
      pose3.quaternion.copy(camera.quaternion);
      pose3.scale.set(1 - beat * 0.05, 1 + beat * 0.1, 1).multiplyScalar(size);
      pose3.updateMatrix();
      flames.setMatrixAt(n, pose3.matrix);
    });
    flames.instanceMatrix.needsUpdate = true;
  }

  function frame(tall, zoom) {
    const aspect = width / height;
    camera.top = tall / 2;
    camera.bottom = -tall / 2;
    camera.right = tall * aspect / 2;
    camera.left = -camera.right;
    camera.position.copy(centre).addScaledVector(TOWARDS_CAMERA, 60);
    camera.lookAt(centre);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  let tallNow = 18;

  return {
    draw(view, elapsed, { self, prompt, zoom = 1 } = {}) {
      const seconds = max(0, elapsed);
      clock += seconds;
      keepUp(seconds);
      map = mapOf(3, view.room);
      if (String(view.room) !== roomKey) {
        roomKey = String(view.room);
        for (const mesh of room) { scene.remove(mesh); mesh.geometry.dispose(); }
        const [pillar] = view.room ?? [];
        if (pillar) pillarLight.position.set(pillar[0] + 1.5, 1.5, pillar[1] + 1.7);
        room = view.room?.length ? buildRoom(follow ? 0.32 : 0.72, view.room).map((geometry, n) => show(geometry, n ? skins.wood : skins.stone)) : [];
      }
      placeCrew({ ...view, self }, seconds);
      friends.update(view, map.heightAt, seconds, clock, still);
      moveThings(view, seconds);
      const places = view.stage === 'play' ? [...new Set((view.places ?? []).map(id => (id.startsWith('beam') ? (id === 'beam0' ? id : 'beam1') : id)))].map(id => spotOf(id, view)).filter(Boolean) : [];
      placeRingsAt(places);
      const spot = prompt && spotOf(prompt, view);
      target.visible = Boolean(spot);
      if (spot) { target.position.set(spot.x, map.heightAt(spot.x, spot.z) + 0.07, spot.z); target.scale.setScalar(still ? 1.2 : 1.2 + sin(clock * 5) * 0.12); }
      const aspect = width / height;
      if (follow && self) {
        const y = map.heightAt(self.x, self.z);
        const [x, z] = map.lookAt(self.x, self.z);
        point.set(x, y + 0.6, z);
        centre.lerp(point, first || centre.distanceTo(point) > 6 ? 1 : smooth(9, seconds));
        zoomed += (zoom - zoomed) * (still || first ? 1 : smooth(5, seconds));
        light({ ...view, self }, seconds);
        frame(phoneTall(aspect), zoomed);
      } else {
        const name = shotAt(view);
        const stageZoom = view.stage === 'play' && (name === 'chalk') !== zoomedIn;
        zoomedIn = view.stage === 'play' && name === 'chalk';
        const [x, y, z, fits] = houseShot(name, view, still) ?? (view.stage === 'play' ? [4.3, 2, 10.6, max(17.4, 30.6 / aspect)] : [6.9, 1.85, 8.1, max(17.2, 24 / aspect)]);
        // The red stamp and its names fill the lower half, so the lock itself stands above them.
        point.set(x, y - (LOCKS[3].includes(name) ? fits * 0.17 : 0), z);
        // The first picture of the ending is a cut. After that the camera glides from lock to lock.
        const reaction = view.stage === 'ending' && view.t >= ENDING_AT.here;
        const pace = stageZoom || reaction ? 1 : first || still || (name === 'past') !== (shot === 'past') || (view.stage === 'ending') !== (shot !== undefined && shot !== 'past') ? 1 : smooth(name && shot ? 9 : 5, seconds);
        shot = view.stage === 'ending' || name === 'past' ? name : undefined;
        const tall = fits * (SHOTS[name] ? max(1, 1.6 / aspect) : 1);
        centre.lerp(point, pace);
        tallNow += (tall - tallNow) * pace;
        light(view, seconds);
        frame(tallNow, 1);
      }
      first = false;
      try { renderer.render(scene, camera); } catch (error) {
        renderer.setRenderTarget(null);
        renderer.resetState();
        throw error;
      }
    },
    /** Canvas position in CSS pixels for a point above the floor. */
    project(x, z, lift) {
      point.set(x, map.heightAt(x, z) + lift, z).project(camera);
      return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height };
    },
    clerkAt: look => crew.get(look),
    resize(nextWidth, nextHeight, ratio = 1) {
      [width, height, sharpness] = [max(1, nextWidth), max(1, nextHeight), ratio];
      renderer.setPixelRatio(steps ? max(0.6, ratio * (steps < 3 ? 0.7 : 0.5)) : ratio);
      renderer.setSize(width, height, false);
    },
    setStill(value) { still = value; },
    /** Send the house to the graphics card while a page covers the picture. */
    prepare() { frame(18, 1); renderer.render(scene, camera); },
    isLost: () => renderer.getContext().isContextLost(),
    cost: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      friends.dispose();
      for (const [look, clerk] of crew) removePerson(look, clerk);
      scene.traverse(node => {
        node.geometry?.dispose();
        for (const material of [node.material ?? []].flat()) { material.map?.dispose(); material.normalMap?.dispose(); material.roughnessMap?.dispose(); material.dispose(); }
        if (node.isLight) node.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

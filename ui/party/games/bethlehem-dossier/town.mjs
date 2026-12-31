/**
 * Bethlehem by night: limewashed houses round three streets, cut and carved with the palace's own tools.
 *
 * The town itself never changes, so it is a handful of merged meshes. What each house wears (its sign, roof and yard)
 * is dealt again every round and joined into one more. Collision lives in town-map.mjs and must keep matching.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { smooth } from './kit.mjs';
import { INK, cards, courses, dice, drawing, flamePicture, markSheet, mason, mix, once, skin, step, stoneSkin, times } from './palace.mjs';
import { T, amphora, basket, carver, jar, sack, wellHead, wornMaterial } from './furniture.mjs';
import { createFamily, createFlock, createPatrol, createShape, createShepherd } from './people.mjs';
import { VIEW } from './view.mjs';
import { HOUSES, PALM, PLINTHS, TOWER, TOWN, WELL } from './town-map.mjs';

const { PI, sin, cos, max, min, abs, hypot } = Math;
const TAU = PI * 2;
const TOWARDS_CAMERA = new THREE.Vector3(...VIEW);
const [WIDE, DEEP] = [26, 16];
const [LIME, STONE] = ['#dbe1ef', '#8d95aa'];
/** The order in which the host's digits name each house's sign, roof and yard. */
export const SIGNS = Object.freeze(['fish', 'jar', 'sun']);
export const ROOFS = Object.freeze(['washing', 'palm', 'dome']);
export const YARDS = Object.freeze(['jars', 'cart', 'goat']);

/** Whether a house or the tower stands between the camera and a ring round this place on the ground. */
export const behindHouse = (x, z) => [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].some(([dx, dz]) => TOWN.blockers.some(box => {
  const [x0, z0, x1, z1] = box;
  // The line of sight climbs 0.86 for each step along both x and z, and leaves the box by its nearer far side.
  const enters = max(x0 - x - dx, z0 - z - dz, 0);
  return enters > 0 && enters * VIEW[1] / VIEW[0] < (box === TOWER ? 3.1 : 1.5) && enters < min(x1 - x - dx, z1 - z - dz);
}));

const [SIGHT, SPREAD] = [5, 40 / 180 * PI];
const EDGES = [0, 0, WIDE, DEEP];
const cornersOf = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1]];
/** What a patrol sees from here, as [angle, distance] from left to right. Houses and the tower stop it, just as they do in the rules. */
export function sightFrom(x, z, turn) {
  const near = TOWN.blockers.filter(([x0, z0, x1, z1]) => hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1)) < SIGHT);
  const angles = Array.from({ length: 17 }, (_, k) => SPREAD * (k / 8 - 1));
  // Rays to either side of every corner keep the edges of the shadows still while he walks.
  for (const [cx, cz] of [...near, EDGES].flatMap(cornersOf)) {
    const off = Math.atan2(sin(Math.atan2(cx - x, cz - z) - turn), cos(Math.atan2(cx - x, cz - z) - turn));
    if (abs(off) < SPREAD - 0.002 && hypot(cx - x, cz - z) < SIGHT) angles.push(off - 0.001, off + 0.001);
  }
  return angles.sort((a, b) => a - b).map(angle => {
    const [dx, dz] = [sin(turn + angle), cos(turn + angle)];
    const across = ([x0, z0, x1, z1]) => {
      const [a, b, c, d] = [(x0 - x) / dx, (x1 - x) / dx, (z0 - z) / dz, (z1 - z) / dz];
      return [max(min(a, b), min(c, d)), min(max(a, b), max(c, d))];
    };
    return [angle, near.reduce((far, box) => { const [enters, leaves] = across(box); return enters < leaves && leaves > 0 ? min(far, max(0, enters)) : far; }, min(SIGHT, across(EDGES)[1]))];
  });
}

/** Each house is a tall room and a lower one: which side the low one is on (1 is right), its width and both heights. */
const SHAPES = [[1, 1.15, 1.5, 1.12], [-1, 1.05, 1.56, 1.16], [1, 0, 1.5, 0], [1, 1.2, 1.46, 1.1], [1, 1.3, 1.52, 1.14], [-1, 1.1, 1.48, 1.08], [1, 1, 1.55, 1.16], [-1, 1.15, 1.5, 1.1],
  [1, 1.35, 1.5, 1.12], [-1, 1.3, 1.52, 1.1], [1, 0.95, 1.46, 1.08], [1, 1.2, 1.5, 1.14]];
/** Where there is room beside each door for a yard, clear of hay and bells. Nothing may stand between one and the camera. */
export const YARD_SPOTS = [2.85, 8.75, 15.3, 20.8, 1.95, 8.85, 14.75, 21.15, 1.95, 11.8, 15.72, 20.8].map((x, i) => [x, HOUSES[i].box[3] + (i === 4 ? 0.2 : 0.03)]);
const LEAVES = ['#3f6a78', '#6b4630', '#50694f', '#6d3a32'];

/** Shepherd, fire and where delivered lambs stand, at each fold. */
const FOLDS = [
  { man: [0.62, 0.5, 0.75], fire: [1.5, 0.42], lambs: [[-0.35, 0.75, 1.2], [-0.95, 0.2, 0.5], [-0.3, -0.35, 2.2], [0.35, -0.6, 0.1]] },
  { man: [18.42, 11.66, 0.9], fire: [18.42, 12.5], lambs: [[18.95, 12.95, 2.4], [18.4, 13.15, 0.6], [19.5, 13.12, 3.6], [18.75, 13.6, 1.4]] },
];
/**
 * How high each flame stands, then the place its light hangs from, clear of the wall.
 * Three torches are behind a house from here, so they stand on poles that lift them over its roof.
 */
const TORCHES = PLINTHS.map(([x0, , x1, z1]) => {
  const [x, z] = [(x0 + x1) / 2, z1 - 0.27];
  const pole = behindHouse(x, z) ? 1 : 0;
  return { x, z, pole, top: 0.86 + pole, light: [x + 0.3, 2.1 + pole * 0.4, z + 0.55] };
});
const BELLS = [[14.6, 2.52, 2.2], [20.3, 8.12, 7.8]];

/* ----------------------------------------------------------------- surfaces */

/** Broken paving: how far a point is from the edge of its stone, and which stone that is. Repeats once per tile. */
function paving(cells, seed) {
  const roll = dice(seed);
  const spots = Array.from({ length: cells * cells }, () => [roll(0.12, 0.88), roll(0.12, 0.88), roll()]);
  return (u, v) => {
    const [x, y] = [u * cells, v * cells];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [near, next, tone] = [9, 9, 0];
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
      const spot = spots[((j + b + cells) % cells) * cells + (i + a + cells) % cells];
      const [dx, dy] = [i + a + spot[0] - x, j + b + spot[1] - y];
      const far = dx * dx + dy * dy;
      if (far < near) { next = near; near = far; tone = spot[2]; } else if (far < next) next = far;
    }
    return [Math.sqrt(next) - Math.sqrt(near), tone];
  };
}
/** Trodden earth over old paving. Feet have polished the stones, so they catch the moon. */
function laneLook() {
  const stones = paving(10, 3);
  return (out, fine, broad, stain, scar, u, v) => {
    const [edge, tone] = stones(u, v);
    const bare = step(0.05, 0.2, edge + (fine - 0.5) * 0.12) * (1 - step(0.5, 0.62, broad * 0.7 + stain * 0.3));
    const earth = 0.34 + broad * 0.18 + (fine - 0.5) * 0.4;
    const slab = 0.54 + tone * 0.26 + (fine - 0.5) * 0.24;
    const value = earth + (slab - earth) * bare;
    out[0] = fine * 0.35 + bare * (0.5 + tone * 0.2) - scar * 0.3;
    out[1] = value * (1.02 - bare * 0.04) - scar * 0.12;
    out[2] = value * 0.97 - scar * 0.12;
    out[3] = value * (0.88 + bare * 0.12) - scar * 0.12;
    out[4] = 0.97 - bare * (0.3 + tone * 0.15);
  };
}
/** Limewash over rubble: brushed on by hand, fallen away in places, streaked by winter rain. */
function limeLook() {
  const rubble = paving(13, 8);
  return (out, fine, broad, stain, scar, u, v) => {
    const fallen = step(0.66, 0.7, broad * 0.72 + fine * 0.28);
    const [edge, tone] = rubble(u, v);
    const stone = step(0.04, 0.2, edge);
    const streak = step(0.5, 0.8, stain);
    const wash = 0.8 + (fine - 0.5) * 0.3 + (broad - 0.5) * 0.24 - streak * 0.16;
    const under = 0.26 + stone * (0.24 + tone * 0.2) + (fine - 0.5) * 0.2;
    const value = (wash + (under - wash) * fallen) * (1 - scar * 0.5);
    out[0] = fine * 0.3 + (1 - fallen) * 0.7 + fallen * stone * 0.4 - scar * 0.5;
    out[1] = value * (1 - fallen * 0.02);
    out[2] = value * (0.99 - streak * 0.02 - fallen * 0.05);
    out[3] = value * (0.97 - streak * 0.05 - fallen * 0.12);
    out[4] = 0.93;
  };
}

/** The land around, painted. It hangs square to the camera behind everything, and nothing on it can be read as a fire. */
const hills = () => drawing(1536, 1152, pen => {
  const roll = dice(31);
  const sky = pen.createLinearGradient(0, 250, 0, 640);
  for (const [stop, shade] of [[0, '#070d1f'], [0.55, '#12244a'], [1, '#2b4c7c']]) sky.addColorStop(stop, shade);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 1536, 1152);
  for (let k = 0; k < 260; k++) {
    pen.fillStyle = `rgba(215,228,255,${roll(0.15, 0.85)})`;
    pen.beginPath(); pen.arc(roll(0, 1536), roll(200, 560), roll(0.8, 2.2), 0, TAU); pen.fill();
  }
  // A cold wash of moonlight on the far ridge. Keep the warm colours for actual lamps.
  const moon = pen.createRadialGradient(980, 370, 16, 980, 370, 145);
  moon.addColorStop(0, 'rgba(172,201,255,.35)');
  moon.addColorStop(1, 'rgba(122,156,223,0)');
  pen.fillStyle = moon;
  pen.fillRect(830, 220, 300, 300);
  pen.fillStyle = '#c4d6ed';
  pen.beginPath(); pen.arc(980, 370, 16, 0, TAU); pen.fill();
  // Ridges, each nearer and darker than the last, with the moon along its brow and old terraces down its side.
  const ridge = (level, waves, brow, body, foot, rows) => {
    const top = x => level + waves.reduce((sum, [size, length, start]) => sum + sin(x / length + start) * size, 0);
    const line = drop => { pen.beginPath(); for (let x = -8; x <= 1544; x += 8) pen.lineTo(x, top(x) + drop(x)); };
    const fill = pen.createLinearGradient(0, level - 60, 0, level + 330);
    fill.addColorStop(0, body); fill.addColorStop(1, foot);
    line(() => 0); pen.lineTo(1544, 1152); pen.lineTo(-8, 1152);
    pen.fillStyle = fill; pen.fill();
    line(() => 1); pen.strokeStyle = brow; pen.lineWidth = 3; pen.stroke();
    for (let k = 1; k <= rows; k++) {
      line(x => k * (15 + k * 2.4) + sin(x / 90 + k * 1.7) * 7);
      pen.strokeStyle = `rgba(150,180,225,${0.07 - k * 0.012})`; pen.lineWidth = 1.6; pen.stroke();
    }
    return top;
  };
  const far = ridge(452, [[34, 210, 0.4], [12, 71, 2]], 'rgba(140,165,210,.32)', '#1b2f50', '#101f3a', 0);
  // A shepherd and his flock crossing the skyline, well beyond the playable streets.
  pen.fillStyle = pen.strokeStyle = '#192d4e';
  pen.lineWidth = 2;
  const horizon = far(1010);
  pen.beginPath();
  pen.moveTo(1003, horizon + 3); pen.lineTo(1007, horizon - 20);
  pen.lineTo(1013, horizon - 20); pen.lineTo(1017, horizon + 3); pen.fill();
  pen.beginPath(); pen.arc(1010, horizon - 21, 4, 0, TAU); pen.fill();
  pen.beginPath(); pen.moveTo(1019, horizon + 3); pen.lineTo(1021, horizon - 24);
  pen.arc(1024, horizon - 24, 3, PI, TAU); pen.stroke();
  for (const x of [1034, 1051, 1071, 1085, 1101]) {
    const y = far(x);
    pen.beginPath(); pen.ellipse(x, y - 5, 6, 4, 0, 0, TAU); pen.fill();
    pen.beginPath(); pen.arc(x + 6, y - 6, 2.5, 0, TAU); pen.fill();
    for (const leg of [-3, 3]) pen.fillRect(x + leg, y - 5, 2, 8);
  }
  const near = ridge(545, [[44, 260, 3.4], [14, 90, 1]], 'rgba(110,135,180,.25)', '#121f38', '#080f1e', 4);
  const last = ridge(660, [[40, 330, 1.6], [12, 60, 0]], 'rgba(80,105,150,.18)', '#0a1427', '#05080f', 4);
  for (const [top, count, size, shade] of [[near, 34, 0.7, '#0b172c'], [last, 40, 1, '#070e1d']]) for (let k = 0; k < count; k++) {
    const x = roll(0, 1536);
    const [y, s] = [top(x) + roll(-2, 60), size * roll(0.7, 1.3)];
    pen.fillStyle = shade;
    pen.beginPath();
    // Cypresses among the olives.
    if (k % 4) pen.ellipse(x, y - 7 * s, 15 * s, 11 * s, 0, 0, TAU); else pen.ellipse(x, y - 24 * s, 5.5 * s, 32 * s, 0, 0, TAU);
    pen.fill();
  }
  for (let k = 0; k < 1500; k++) {
    pen.fillStyle = k % 2 ? 'rgba(3,6,16,.1)' : 'rgba(150,175,220,.03)';
    pen.fillRect(roll(-20, 1536), roll(480, 1152), roll(12, 70), roll(2, 7));
  }
  const dusk = pen.createLinearGradient(0, 600, 0, 780);
  dusk.addColorStop(0, 'rgba(5,8,15,0)'); dusk.addColorStop(1, '#05080f');
  pen.fillStyle = dusk;
  pen.fillRect(0, 600, 1536, 552);
});

/* ------------------------------------------------------------------- ground */

/** How open the ground is: 0 against a wall and 1 out in the street. */
const openness = (x, z) => TOWN.solids.reduce((least, [x0, z0, x1, z1]) => min(least, hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1))), 1.1) / 1.1;
const wave = (x, z) => sin(x * 0.9 + sin(z * 0.7) * 1.3) * 0.5 + sin(z * 1.3 + x * 0.4) * 0.3 + sin(x * 2.7 - z * 1.9) * 0.2;
/** The Egypt road winds away from the arch. */
const roadAt = x => 14.65 + sin(x * 0.55) * 0.7 * min(1, -x / 2);
/** The land beyond the back and left edges falls away, then climbs in terraces. */
function land(x, z) {
  const out = max(-x, -z, 0);
  const road = x < 0 ? step(2.4, 0.9, abs(z - roadAt(x))) : 0;
  const climb = step(1.2, 7, out) * (1.5 + wave(x * 0.6, z * 0.6) * 0.9);
  const stepped = (Math.floor(climb / 0.42) + step(0.55, 1, climb / 0.42 % 1)) * 0.42;
  return -0.04 - 0.3 * step(0, 1.2, out) * (1 - road) + stepped * (1 - road) + wave(x * 2, z * 2) * 0.05 * min(1, out);
}

/** Contact shade for everything a mason cuts here: walls darken towards the ground, and the footings sink into the night. */
function shade(x, y, z, up, front) {
  if (y < -0.12 && x >= 0 && z >= 0) return 0.16 + 0.84 * step(-1.4, 0, y);
  if (up > 0.7) return 1;
  return (0.62 + 0.38 * step(0, 0.55, y)) * (1 + 0.18 * max(0, front));
}

function ground({ lane, stone, close }, roll) {
  const flat = (x0, z0, x1, z1, height, tint, size, earth = lane) => earth.sheet((u, v) => tint(x0 + (x1 - x0) * u, z1 + (z0 - z1) * v),
    Math.round((x1 - x0) / size), Math.round((z1 - z0) / size), (u, v) => { const [x, z] = [x0 + (x1 - x0) * u, z1 + (z0 - z1) * v]; return [x, height(x, z), z]; });
  lane.within((a, h, d) => [a, h, d]);
  // Lanes are darker than the three streets, so the streets read as the way through.
  flat(0, 0, WIDE, DEEP, () => 0, (x, z) => {
    const street = max(...[3.9, 9.6, 14.9].map(middle => step(1.5, 0.3, abs(z - middle))));
    const edge = step(0, 0.7, min(x, z, WIDE - x, DEEP - z) + 0.35);
    return times(mix('#5f6880', '#9aa0b3', street * 0.8), (0.34 + 0.66 * step(0, 0.75, openness(x, z))) * (0.55 + 0.45 * edge) * (0.94 + wave(x, z) * 0.1));
  }, close ? 0.5 : 0.36);
  const far = (x, z) => {
    const out = max(-x, -z, 0);
    const road = x < 0.2 ? step(1.25, 0.7, abs(z - roadAt(x))) : 0;
    const riser = 1 - 0.35 * step(0.1, 0.34, land(x + 0.3, z + 0.3) - land(x, z) < -0.12 ? 1 : 0);
    return mix(times(mix('#59657c', '#46566a', 0.5 + wave(x, z) * 0.5), (1 - step(3.2, 7.4, out) * 0.86) * riser), '#b9c5de', road * (1 - step(4, 7.5, out)));
  };
  const coarse = close ? 0.62 : 0.42;
  stone.within((a, h, d) => [a, h, d]);
  flat(-7.6, -7.6, WIDE + 4, 0, land, far, coarse, stone);
  flat(-7.6, 0, 0, DEEP + 4, land, far, coarse, stone);
  // Dry stone walls hold up the terraces behind the town, broken where goats have been over them.
  for (const [out, count] of [[1.75, close ? 34 : 58], [3.7, close ? 38 : 66]]) for (let k = 0; k < count; k++) {
    const along = -out + (WIDE + DEEP + out * 2) * k / count;
    const back = along > DEEP;
    const [x, z] = back ? [along - DEEP - out * 0.5, -out + wave(along, 2) * 0.35] : [-out + wave(along, 5) * 0.35, DEEP - along - out * 0.5];
    if (roll() < 0.12 || x > WIDE + 1 || (!back && abs(z - roadAt(x)) < 1.7)) continue;
    const [y, long] = [land(x, z) - 0.15, (WIDE + DEEP + out * 2) / count / 2];
    const [w, d] = back ? [long, 0.14] : [0.14, long];
    stone.block(times('#6f7c96', roll(0.6, 0.95) * (1.1 - out * 0.12)), x - w, y, z - d, x + w - 0.02, y + roll(0.42, 0.62), z + d - 0.02, 0.05);
  }
  // The terrace the town stands on, seen from the front.
  for (const [frame, length] of [[(a, h, d) => [a, h, DEEP + d], WIDE], [(a, h, d) => [WIDE + d, h, DEEP - a], DEEP]]) {
    stone.within(frame);
    courses(stone, roll, '#5b657c', 0, length, -1.05, -0.2, { rows: 3, length: 0.75, raise: 0.06, rough: 0.06, fine: 0.7, spread: 0.16, ground: INK });
    const count = Math.round(length / 0.85);
    for (let k = 0; k < count; k++) stone.block(times('#8c94a8', roll(0.8, 1.05)), length * k / count + 0.012, -0.2, -0.24, length * (k + 1) / count - 0.012, roll(0, 0.03), 0.09, 0.035);
    stone.sheet(() => times('#2b3345', roll(0.8, 1.15)), Math.round(length * 1.6), 2, (u, v) => {
      const a = length * u;
      return [a, -1.5 + v * 0.48 + (v ? 0 : sin(a * 2.7) * 0.14 + sin(a * 6.1) * 0.08), 0.1 + sin(a * 5.3 + v * 2) * 0.05];
    });
  }
}

/* ------------------------------------------------------------------- houses */

/** A wall raised by hand: it leans in a little, bulges, and turns the corner softly at both ends. */
function wall(m, seed, tint, a0, a1, h1) {
  const wide = a1 - a0;
  const bulge = (a, h) => (sin(a * 2.1 + seed) * 0.6 + sin(h * 4.3 + a * 1.1 + seed * 2) * 0.4) * 0.022;
  const stops = Math.max(4, Math.round(wide / 0.34));
  const at = i => (i === 0 ? 0.03 : i === 1 ? 0.1 : i === stops + 2 ? wide - 0.03 : i === stops + 1 ? wide - 0.1 : 0.1 + (wide - 0.2) * (i - 1) / stops);
  m.sheet((u, v) => times(tint, 1 + (sin(u * 9 + seed) + sin(v * 7 + u * 4)) * 0.035), stops + 2, 5, (u, v) => {
    const i = Math.round(u * (stops + 2));
    const end = i === 0 || i === stops + 2;
    const h = h1 * v;
    return [a0 + at(i), h, end ? -0.03 : bulge(a0 + at(i), h) - 0.02 * v];
  }, true);
}
/** The rounded, uneven rim of a roof, from one corner to another. */
function rim(m, tint, [xa, za], [xb, zb], h, floor, wide = 0.17) {
  const long = hypot(xb - xa, zb - za);
  const [ax, az] = [(xb - xa) / long, (zb - za) / long];
  m.sheet((u, v) => times(tint, 0.94 + 0.1 * sin(u * long * 3 + xa) + (v > 0.2 && v < 0.8 ? 0.08 : -0.12)), Math.max(3, Math.round(long / 0.3)), 6, (u, v) => {
    // From the roof inside, over the top, down to the wall outside.
    const turn = (1 - v) * PI;
    const lump = 1 + 0.12 * sin(u * long * 4.1 + za * 3) + 0.06 * sin(u * long * 9);
    const across = cos(turn) * wide / 2;
    const y = v === 0 ? floor : h - 0.07 + sin(turn) * 0.075 * lump;
    return [xa + ax * long * u + az * across, y, za + az * long * u - ax * across];
  });
}

/** A narrow arched window. The stone, grille and pane all share the same wall frame. */
function slit({ stone }, props, glow, frame, a, h, lit) {
  const [w, tall] = [0.125, 0.28];
  stone.within(frame);
  glow.within(frame);
  stone.block('#7d869c', a - w - 0.09, h - 0.075, -0.02, a + w + 0.09, h, 0.12, 0.02);
  const count = 7;
  for (let k = 0; k < count; k++) {
    const [p, q] = [PI * (1 - (k + 0.04) / count), PI * (1 - (k + 0.96) / count)];
    const at = (turn, r, d) => [a + cos(turn) * r, h + tall + sin(turn) * r, d];
    stone.face(times('#aab2c6', 0.86 + (k % 3) * 0.1), at(p, w, 0.07), at(q, w, 0.07), at(q, w + 0.085, 0.07), at(p, w + 0.085, 0.07));
  }
  for (const side of [-1, 1]) stone.block('#a2aabf', min(a + side * w, a + side * (w + 0.085)), h, -0.02, max(a + side * w, a + side * (w + 0.085)), h + tall, 0.07, 0.015);
  const pane = (low, high) => glow.sheet(v => mix(low, high, v), 6, 1, (u, v) => [a - w + w * 2 * u, v ? h + tall + sin(u * PI) * w : h, 0.022]);
  if (!lit) { pane('#0a0e1a', '#0a0e1a'); return; }
  pane([2.4, 1.05, 0.26], [3.4, 1.9, 0.6]);
  const bar = (from, to) => props.rod(T.walnutDark, frame(...from), frame(...to), 0.012);
  bar([a, h, 0.05], [a, h + tall + w, 0.05]);
  bar([a - w, h + tall * 0.55, 0.05], [a + w, h + tall * 0.55, 0.05]);
}

function house(crew, i) {
  const { lime, stone, glow, marks, props, halos } = crew;
  const { box: [x0, z0, x1, z1], x: door, street } = HOUSES[i];
  const [side, low, tall, short] = SHAPES[i];
  const roll = dice(200 + i * 17);
  const tint = times(mix(LIME, '#b9c4dc', roll()), roll(0.93, 1.04));
  const split = side > 0 ? x1 - low : x0 + low;
  const rooms = low ? [side > 0 ? [x0, split, tall] : [split, x1, tall], side > 0 ? [split, x1, short] : [x0, split, short]] : [[x0, x1, tall]];
  const front = (a, h, d) => [a, h, z1 + d];
  const frontAt = [x0 + 0.62, x1 - 0.62].filter(a => abs(a - door) > 0.85);
  for (const [l, r, h] of rooms) {
    const right = (a, y, d) => [r + d, y, z1 - a];
    lime.within(front); wall(lime, i + l, tint, l, r, h - 0.05);
    lime.within(right); wall(lime, i * 2 + r, tint, 0, z1 - z0, h - 0.05);
    lime.within((a, y, d) => [a, y, d]);
    const floor = h - 0.15;
    const pale = mix(tint, '#dfe6f4', 0.4);
    // The roof is rolled clay, swept towards the middle by many feet.
    lime.sheet((u, v) => times(mix(tint, '#8f98ad', 0.55), 0.6 + 0.4 * step(0, 0.22, min(u, 1 - u, v, 1 - v))), 6, 4, (u, v) => [l + 0.08 + (r - l - 0.16) * u, floor - 0.02 * sin(u * PI) * sin(v * PI), z1 - 0.08 - (z1 - z0 - 0.16) * v]);
    const [a, b] = [0.085, 0.085];
    rim(lime, pale, [l + a, z0 + b], [r - a, z0 + b], h, floor);
    rim(lime, pale, [l + a, z1 - b], [l + a, z0 + b], h, floor);
    rim(lime, pale, [r - a, z0 + b], [r - a, z1 - b], h, floor);
    rim(lime, pale, [r - a, z1 - b], [l + a, z1 - b], h, floor);
    // Beam ends, a footing of field stones, and the corner stones the limewash no longer covers.
    const beams = Math.round((r - l) / 0.5);
    for (let k = 0; k < beams; k++) {
      const x = l + (r - l) * (k + 0.5) / beams + roll(-0.05, 0.05);
      // A low room has its window where the beams would come through.
      if (h > 1.3 || frontAt.every(a => abs(a - x) > 0.3)) props.tube(k % 3 ? T.walnut : T.olive, 0.042, 0.046, 0.2, [x, h - 0.27, z1 + 0.06], [PI / 2, 0, 0], 'wood');
    }
    for (const [frame, from, to] of [[front, l, r], [right, 0, z1 - z0]]) {
      stone.within(frame);
      const count = Math.round((to - from) / 0.42);
      for (let k = 0; k < count; k++) {
        const [p, q] = [from + (to - from) * k / count, from + (to - from) * (k + 1) / count];
        if (frame === front && q > door - 0.42 && p < door + 0.42) continue;
        stone.block(times(STONE, roll(0.7, 1)), p + 0.01, 0, -0.05, q - 0.01, roll(0.12, 0.2), roll(0.05, 0.08), 0.035);
      }
    }
    for (let y = 0.24; y < h - 0.35; y += 0.2) {
      if (roll() < 0.3) continue;
      const long = roll(0.14, 0.3);
      const colour = times(STONE, roll(0.95, 1.2));
      stone.within(front); stone.block(colour, r - long, y, -0.05, r + 0.012, y + roll(0.14, 0.18), 0.022, 0.03);
      stone.within(right); stone.block(colour, -0.012, y, -0.05, 0.36 - long, y + 0.16, 0.022, 0.03);
    }
  }
  // The door: worn planks between stone jambs, a deep sill and a small lamp that somebody has left burning.
  const leaf = LEAVES[(i * 7 + street) % LEAVES.length];
  const [half, high] = [0.29, 0.98];
  stone.within(front);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) stone.block(times('#a9b1c5', roll(0.85, 1.05)), min(door + s * half, door + s * (half + (k % 2 ? 0.1 : 0.15))), high * k / 4 + 0.006, -0.02, max(door + s * half, door + s * (half + (k % 2 ? 0.1 : 0.15))), high * (k + 1) / 4 - 0.006, 0.12, 0.02);
  stone.block('#b7bfd2', door - half - 0.19, high, -0.02, door + half + 0.19, high + 0.13, 0.15, 0.03);
  stone.block('#7a8398', door - half - 0.12, 0, 0, door + half + 0.12, 0.07, 0.3, 0.03);
  stone.face(INK, [door - half, 0.07, 0.012], [door + half, 0.07, 0.012], [door + half, high, 0.012], [door - half, high, 0.012]);
  for (let k = 0; k < 4; k++) props.slab(leaf, door - half + 0.015 + k * 0.143, 0.08, z1 + 0.015, door - half + 0.146 + k * 0.143, high - 0.015 - (k === 2 ? 0.02 : 0), z1 + 0.055, 'wood', 0.012);
  for (const y of [0.26, 0.78]) {
    props.slab(T.iron, door - half + 0.02, y - 0.025, z1 + 0.05, door + half - 0.06, y + 0.025, z1 + 0.07, 'plain', 0.008);
    for (let k = 0; k < 3; k++) props.ball(T.brass, 0.018, [door - half + 0.09 + k * 0.17, y, z1 + 0.072]);
  }
  props.ring(T.brass, 0.045, 0.011, [door + half - 0.12, 0.5, z1 + 0.075]);
  // Only a few households keep a vigil. Which ones is independent of the case.
  const right = (a, h, d) => [x1 + d, h, z1 - a];
  const rightTop = rooms.find(([, r]) => r === x1)[2];
  const light = (frame, a, h, lit) => {
    slit(crew, props, glow, frame, a, h, lit);
    if (lit) halos.push([a - 0.85, h - 0.65, a + 0.85, h + 1.05, 0.09, 0, 0, 0.5, 1, frame, 0.65]);
  };
  // Save one dark window per house for a neighbour woken by a knock.
  crew.windows.push(front(frontAt[0], 0.82, 0.095));
  frontAt.forEach((a, n) => light(front, a, 0.62, n > 0 && i % 3 === 1));
  light(right, 0.62, rightTop > 1.3 ? 0.68 : 0.52, i % 5 === 2);
  if (rightTop > 1.3) light(right, 1.52, 0.68, i % 4 === 1);
  // Rain has run down from the waterspouts.
  marks.within(front);
  for (const a of [x0 + 0.3, x1 - 0.35]) marks.mark('#10151f', 2, [[a - 0.24, 0.3, 0.045], [a + 0.24, 0.3, 0.045], [a + 0.24, tall - 0.4, 0.045], [a - 0.24, tall - 0.4, 0.045]]);
  marks.within(right);
  marks.mark('#10151f', 2, [[1.75, 0.1, 0.045], [2.1, 0.1, 0.045], [2.1, 0.95, 0.045], [1.75, 0.95, 0.045]]);
  clutter(props, roll, rooms, i, z0, z1);
}

/** Roof life that no clue mentions: mats, drying fruit, a hatch and its ladder. It stays low and off the feature's half. */
function clutter(props, roll, rooms, i, z0, z1) {
  const [l, r, h] = rooms[1] ?? [rooms[0][1] - 1.1, rooms[0][1], rooms[0][2]];
  const [x, z, y] = [(l + r) / 2, (z0 + z1) / 2, h - 0.16];
  if (i % 3 === 0) {
    props.block(['#8c3a34', '#38577a', '#8a7440'][i % 3], 0.62, 0.03, 1.2, [x, y + 0.015, z], [0, roll(-0.2, 0.2), 0], 'weave', 0.012);
    for (const s of [-0.4, 0.4]) props.block('#d8cdb4', 0.6, 0.034, 0.07, [x + s * 0.05, y + 0.017, z + s], [0, roll(-0.1, 0.1), 0], 'weave', 0.012);
    props.ball(T.linen, 0.14, [x, y + 0.08, z - 0.45], [1.6, 0.5, 0.8], 'weave');
  } else if (i % 3 === 1) {
    basket(props, T.rope, 0.27, 0.12, [x + 0.05, y, z + 0.3]);
    for (let k = 0; k < 9; k++) props.ball(k % 3 ? '#6b3a20' : '#9a5a2a', 0.05, [x + 0.05 + cos(k * 2.4) * 0.05 * (k % 5), y + 0.12, z + 0.3 + sin(k * 2.4) * 0.05 * (k % 5)]);
    jar(props, T.clayPale, 0.11, [x - 0.12, y, z - 0.45], { lid: T.clayDark });
  } else {
    // A hatch left open, with the top of a ladder in it.
    props.slab(T.walnutDark, x - 0.3, y, z - 0.35, x + 0.3, y + 0.07, z + 0.35);
    props.slab(T.night, x - 0.23, y + 0.03, z - 0.28, x + 0.23, y + 0.075, z + 0.28, 'plain', 0.005);
    for (const s of [-0.13, 0.13]) props.rod(T.cedarLight, [x + s, y, z + 0.12], [x + s, y + 0.42, z - 0.1], 0.02);
    for (const t of [0.35, 0.75]) props.rod(T.cedarLight, [x - 0.13, y + 0.42 * t, z + 0.12 - 0.22 * t], [x + 0.13, y + 0.42 * t, z + 0.12 - 0.22 * t], 0.016);
  }
}

/* ---------------------------------------------------------------- landmarks */

/** One palm leaf along +z: a drooping spine with a comb of blades down each side. Both faces are drawn. */
function frond(long, droop, blades) {
  const position = [];
  const spine = t => [0, sin(t * PI * 0.55) * long * 0.2 - droop * t * t, t * long];
  const quad = (a, b, c) => position.push(...a, ...b, ...c, ...a, ...c, ...b);
  for (let k = 0; k < blades; k++) {
    const [t, n] = [k / blades, (k + 1) / blades];
    const [p, q] = [spine(t), spine(n)];
    quad([p[0] - 0.018, p[1], p[2]], [p[0] + 0.018, p[1], p[2]], [q[0], q[1], q[2]]);
    const reach = long * 0.32 * sin(min(1, t * 1.1 + 0.18) * PI) ** 0.7 + 0.03;
    for (const s of [-1, 1]) quad(p, [q[0], q[1] - 0.005, q[2]], [s * reach, q[1] - reach * 0.45, q[2] + reach * 0.75]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(position.length / 3 * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}
const GREENS = ['#5f7f52', '#4c6c4c', '#74905a', '#566f45'];

function palm(props) {
  const [x, z] = [(PALM[0] + PALM[2]) / 2, (PALM[1] + PALM[3]) / 2];
  // It leans along the street, so its crown hangs beside the house and hides neither the sign nor the roof.
  const trunk = t => [x + 1.45 * t ** 1.6, 2.6 * t, z + 0.3 * t * t];
  props.limb('#6f5a47', [0, 0.3, 0.6, 1].map(trunk), t => 0.15 - t * 0.05 + (t < 0.08 ? 0.05 : 0), { rings: 26, band: 'wood' });
  for (let k = 1; k < 15; k++) props.ring('#54422f', 0.148 - k / 15 * 0.045, 0.014, trunk(k / 15), [PI / 2, 0.55 * (k / 15) ** 0.6, 0]);
  const [cx, cy, cz] = trunk(1);
  const count = props.detail < 0.5 ? 11 : 15;
  for (let k = 0; k < count; k++) {
    const layer = k % 3;
    props.add(frond(1.15 - layer * 0.12, [0.95, 0.55, 0.12][layer], props.detail < 0.5 ? 8 : 13), GREENS[k % 4], [cx, cy, cz], [[0.1, -0.25, -0.75][layer], k * 2.4, 0], 'plain', undefined, 0.72);
  }
  for (let k = 0; k < 6; k++) props.ball('#8c4a22', 0.075, [cx + cos(k * 1.1) * 0.13, cy - 0.14 - (k % 2) * 0.07, cz + sin(k * 1.1) * 0.13]);
}

function tower({ stone, glow, props, halos }) {
  const [x0, z0, x1, z1] = TOWER;
  const roll = dice(61);
  const [high, wide, deep] = [2.72, x1 - x0, z1 - z0];
  const slot = [{ a: 0.55, w: 0.09 }];
  const gaps = (low, top) => (top > 1.75 && low < 2.3 ? slot.map(({ a, w }) => [a - w, a + w]) : []);
  for (const [frame, long] of [[(a, h, d) => [x0 + a, h, z1 + d], wide], [(a, h, d) => [x1 + d, h, z1 - a], deep]]) {
    stone.within(frame);
    courses(stone, roll, '#969eb4', 0, long, 0, high, { rows: 10, length: 0.42, raise: 0.04, rough: 0.035, fine: 0.7, gaps, spread: 0.13, ground: '#3d4761' });
    glow.within(frame);
    glow.sheet(v => mix([1.7, 0.85, 0.25], [2.4, 1.5, 0.6], v), 1, 1, (u, v) => [0.46 + 0.18 * u, 1.9 + 0.38 * v, 0.012]);
    halos.push([-0.35, 1.2, 1.45, 3, 0.1, 0, 0, 0.5, 1, frame, 0.8]);
  }
  stone.within((a, h, d) => [a, h, d]);
  // A jutting parapet, broken into teeth.
  stone.block('#737c93', x0 - 0.07, high, z0 - 0.07, x1 + 0.07, high + 0.12, z1 + 0.07, 0.03);
  stone.block('#4c556b', x0 + 0.1, high + 0.1, z0 + 0.1, x1 - 0.1, high + 0.14, z1 - 0.1, 0.01);
  for (const [x, z] of [[0, 0], [0.42, 0], [0.84, 0], [0, 0.37], [0, 0.74], [0.84, 0.37], [0.84, 0.74], [0.42, 0.74]]) stone.block(times('#a4acc1', roll(0.85, 1.08)), x0 + x, high + 0.1, z0 + z, x0 + x + 0.26, high + roll(0.3, 0.36), z0 + z + 0.26, 0.035);
  props.rod(T.walnut, [x0 + 0.55, high, z0 + 0.5], [x0 + 0.55, high + 0.5, z0 + 0.5], 0.02);
}

/** The way out: one arch of an old wall, and moonlight on the road beyond it. */
function egyptArch({ stone, marks, props }) {
  const roll = dice(77);
  const [near, far, spring, thick] = [15.6, 13.6, 1.12, 0.5];
  const middle = (near + far) / 2;
  const r = (near - far) / 2;
  const face = (a, h, d) => [d, h, DEEP - a];
  const tint = '#b4bdd2';
  for (const [z, top] of [[near, spring + 0.62], [far - 0.46, spring + 0.98]]) for (let k = 0; k * 0.29 < top; k++) {
    const [h0, h1] = [k * 0.29, k * 0.29 + 0.28];
    stone.within((a, h, d) => [a, h, d]);
    stone.block(times(tint, roll(0.78, 1.02)), -thick + roll(0, 0.05), h0, z + roll(0, 0.02), roll(-0.03, 0.03), h1, z + 0.46 - roll(0, 0.03), 0.04);
  }
  const stones = 11;
  for (let k = 0; k < stones; k++) {
    const turn = PI * (1 - (k + 0.5) / stones);
    const [c, s] = [cos(turn), sin(turn)];
    // A frame that leans round the curve, so each wedge is cut square to it.
    stone.within((a, h, d) => { const out = r + h; return face(DEEP - middle + c * out + s * a, spring + s * out - c * a, d); });
    const half = PI * (r + 0.17) / stones / 2 - 0.012;
    const key = k === (stones - 1) / 2;
    stone.block(times(tint, key ? 1.12 : roll(0.84, 1.04)), -half, 0.01, -thick, half, key ? 0.5 : roll(0.34, 0.4), key ? 0.09 : roll(0.01, 0.04), 0.03, true);
  }
  // A star scratched on the keystone, worn faint.
  stone.within((a, h, d) => face(DEEP - middle + a, spring + r + 0.26 + h, 0.095 + d));
  for (let k = 0; k < 3; k++) { const [c, s] = [cos(k * PI / 3) * 0.1, sin(k * PI / 3) * 0.1]; stone.face('#e9efff', [-c - s * 0.12, -s + c * 0.12, 0.002 * k], [-c + s * 0.12, -s - c * 0.12, 0.002 * k], [c, s, 0.002 * k]); }
  marks.within(face);
  marks.mark('#10151f', 2, [[0.02, 0.1, 0.04], [0.42, 0.1, 0.04], [0.42, 1.5, 0.04], [0.02, 1.5, 0.04]]);
  for (let k = 0; k < 6; k++) props.ball(['#5f7f52', '#4c6c4c'][k % 2], 0.13 - k * 0.008, [-0.12 + (k % 2) * 0.09, spring + 1.1 - k * 0.17, far - 0.36 + (k % 3) * 0.07], [1, 0.8, 1.2]);
}

/** Straw piled against a wall, deep enough for three. */
function hay(props, { x, z }, n) {
  const roll = dice(90 + n);
  const rough = (a, y) => 1 + 0.07 * sin(a * 5 + n) + 0.06 * sin(a * 11 + y * 9);
  const heap = new THREE.SphereGeometry(1, props.detail < 0.5 ? 20 : 26, props.detail < 0.5 ? 9 : 11, 0, TAU, 0, PI / 2);
  const { position } = heap.attributes;
  for (let i = 0; i < position.count; i++) {
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    const swell = rough(Math.atan2(pz, px), py);
    position.setXYZ(i, px * 0.88 * swell, py ** 0.8 * 0.66 * swell, pz * 0.47 * swell);
  }
  heap.computeVertexNormals();
  props.add(heap, '#94702f', [x, -0.01, z - 0.06], undefined, 'plain', undefined, 0.5);
  // Most straws lie along the slope, some stick out, and more have slipped to the ground.
  for (const [tint, count] of [['#efcf82', 200], ['#c99c45', 170], ['#a87c33', 90]]) {
    const straws = [];
    for (let k = 0; k < count; k++) {
      const [a, low] = [roll(0, TAU), k % 4 === 0];
      const up = low ? roll(0, 0.12) : roll(0.05, 1) ** 1.2 * PI / 2;
      const [rx, ry, rz] = [cos(a) * cos(up), sin(up), sin(a) * cos(up)];
      const out = rough(a, ry) * (low ? roll(0.98, 1.12) : 1.06);
      const [px, py, pz] = [rx * 0.88 * out, max(0.02, ry ** 0.8 * 0.66 * out), rz * 0.47 * out];
      const [lean, long, stray] = [roll(-1.5, 1.5), roll(0.18, 0.4), k % 8 === 0 ? 0.45 : 0.06];
      const [dx, dy, dz] = [-sin(a) * sin(lean) * long + cos(a) * stray * long, (low ? 0.05 : -cos(up) * cos(lean) + stray) * long, cos(a) * sin(lean) * long + sin(a) * stray * long];
      const wide = roll(0.012, 0.022);
      const [from, side, tip] = [[px - wide, py, pz + wide], [px + wide, py + 0.015, pz - wide], [px + dx, max(0.012, py + dy), pz + dz]];
      straws.push(...from, ...side, ...tip, ...from, ...tip, ...side);
    }
    const loose = new THREE.BufferGeometry();
    loose.setAttribute('position', new THREE.Float32BufferAttribute(straws, 3));
    loose.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(straws.length / 3 * 2), 2));
    loose.computeVertexNormals();
    props.add(loose, tint, [x, 0, z - 0.06], undefined, 'plain', undefined, 0.65);
  }
}

function ladder(props, { x, z }) {
  // It leans on the house to its left, whose side is lit.
  const [foot, head] = [[x - 0.42, 0, z + 0.05], [x - 0.98, 2.15, z - 0.12]];
  const at = (t, s) => [foot[0] + (head[0] - foot[0]) * t, 2.15 * t, foot[2] + (head[2] - foot[2]) * t + s * (0.24 - t * 0.04)];
  for (const s of [-1, 1]) props.rod(T.cedarLight, at(0, s), at(1, s), 0.032);
  for (let k = 1; k < 9; k++) props.rod(k % 3 ? T.cedar : T.cedarLight, at(k / 9, -1.12), at(k / 9, 1.12), 0.024);
  for (const k of [2, 7]) for (const s of [-1, 1]) props.ball(T.rope, 0.045, at(k / 9, s));
}

/** A lamp plinth and its iron basket. The flame is drawn apart, because it can be put out. */
function plinth({ stone, props }, [x0, z0, x1, z1], n) {
  const { x, z, pole, top } = TORCHES[n];
  const roll = dice(140 + n);
  stone.within((a, h, d) => [a, h, d]);
  stone.block('#6c758c', x0, 0, z0, x1, 0.16, z1, 0.03);
  if (z1 - z0 > 0.6) stone.block(times('#838ca2', roll(0.9, 1.05)), x0 + 0.04, 0.15, z0, x1 - 0.04, 0.5, z1 - 0.5, 0.04);
  for (let k = 0; k < 2; k++) stone.block(times('#9aa3b8', roll(0.85, 1.05)), x - 0.2, 0.16 + k * 0.25, z - 0.2, x + 0.2, 0.4 + k * 0.25, z + 0.2, 0.035);
  stone.block('#aab2c6', x - 0.25, 0.65, z - 0.25, x + 0.25, 0.74, z + 0.25, 0.03);
  if (pole) {
    props.rod(T.walnut, [x, 0.7, z], [x, 0.78 + pole, z], 0.045);
    for (const y of [0.86, 1.3, 1.7]) props.ring(T.iron, 0.05, 0.014, [x, y, z], [PI / 2, 0, 0]);
  }
  props.turned(T.iron, [[0.1, 0.74], [0.05, 0.79], [0.08, 0.83], [0.19, 0.9], [0.23, 1.02], [0.2, 1.02], [0.16, 0.93]], [x, pole, z], { crisp: true });
  for (let k = 0; k < 7; k++) props.rod(T.iron, [x + cos(k * 0.9) * 0.2, pole + 0.92, z + sin(k * 0.9) * 0.2], [x + cos(k * 0.9) * 0.25, pole + 1.13, z + sin(k * 0.9) * 0.25], 0.013);
  props.ring(T.iron, 0.24, 0.014, [x, pole + 1.08, z], [PI / 2, 0, 0]);
  for (let k = 0; k < 5; k++) props.tube(T.walnutDark, 0.03, 0.035, 0.28, [x + cos(k * 1.3) * 0.07, top + 0.12, z + sin(k * 1.3) * 0.07], [cos(k) * 0.5, 0, sin(k) * 0.5], 'wood');
}

/** Hurdles of woven sticks, a ring of stones for the fire, and a bedroll. */
function fold({ props, stone }, { fire: [fx, fz] }, n) {
  stone.within((a, h, d) => [a, h, d]);
  for (let k = 0; k < 8; k++) props.ball('#77809a', 0.075, [fx + cos(k * PI / 4) * 0.22, 0.03, fz + sin(k * PI / 4) * 0.22], [1.1, 0.75, 1], 'stone');
  for (let k = 0; k < 4; k++) props.tube(T.walnutDark, 0.028, 0.034, 0.34, [fx + cos(k * 1.6) * 0.05, 0.1, fz + sin(k * 1.6) * 0.05], [cos(k * 1.6) * 0.9, 0, sin(k * 1.6) * 0.9], 'wood');
  const hurdle = (from, to) => {
    const posts = Math.max(3, Math.round(hypot(to[0] - from[0], to[1] - from[1]) / 0.3));
    const at = (t, y, out = 0) => [from[0] + (to[0] - from[0]) * t + out, land(from[0], from[1]) * 0.6 + y, from[1] + (to[1] - from[1]) * t + out];
    for (let k = 0; k <= posts; k++) props.rod(T.olive, at(k / posts, 0), at(k / posts, 0.52 + (k % 2) * 0.05), 0.022);
    for (let row = 0; row < 5; row++) props.limb(row % 2 ? '#8a6f4c' : '#74593c', Array.from({ length: posts + 1 }, (_, k) => at(k / posts, 0.09 + row * 0.09, ((k + row) % 2 ? 1 : -1) * 0.022)), () => 0.02, { rings: posts * 3 });
  };
  if (n === 0) { hurdle([-1.55, 1.35], [-1.55, -1.25]); hurdle([-1.55, -1.25], [0.95, -1.25]); }
  const [bx, bz, turn] = n ? [18.3, 12.05, 0] : [0.2, 1.7, 0.4];
  props.tube('#7a4a34', 0.09, 0.09, 0.46, [bx, 0.09, bz], [0, turn, PI / 2], 'weave');
  for (const s of [-0.12, 0.12]) props.ring(T.rope, 0.093, 0.012, [bx + s * cos(turn), 0.09, bz - s * sin(turn)], [0, PI / 2 + turn, 0]);
}

/** Olives with twisted trunks, and cypresses like dark candles, on the slopes behind. */
function trees(props) {
  const roll = dice(52);
  for (const [x, z, kind] of [[3.4, -1.5, 0], [8.9, -2.6, 1], [9.7, -2.2, 1], [13.8, -1.4, 0], [18.4, -2.2, 0], [22.6, -1.5, 1], [23.4, -2.3, 1], [-2.4, 4.4, 0], [-1.6, 8.6, 1], [-2.5, 9.4, 1], [-2.7, 11.9, 0], [-1.5, 17.4, 0]]) {
    const y = land(x, z);
    if (kind) { props.limb('#2d4238', [[x, y, z], [x, y + 0.9, z], [x, y + 2.1, z]], t => 0.27 * sin(min(1, t * 0.86 + 0.14) * PI) ** 0.75 + 0.015, { rings: 14 }); continue; }
    props.limb('#5d5348', [[x, y, z], [x + 0.1, y + 0.4, z - 0.05], [x - 0.06, y + 0.8, z + 0.05]], t => 0.13 - t * 0.05, { rings: 9, band: 'wood' });
    for (let k = 0; k < (props.detail < 0.5 ? 7 : 12); k++) {
      const [a, out] = [k * 2.4, 0.16 + (k % 4) * 0.13];
      props.ball(['#4d6355', '#5d7462', '#3e5349'][k % 3], roll(0.22, 0.33), [x + cos(a) * out, y + 0.95 + roll(0, 0.42) - out * 0.3, z + sin(a) * out], [1.1, 0.75, 1.1]);
    }
  }
}

/** Two bells on timber arms. `bells` move, and their arms don't. */
function bellArm(props, [x, z, face]) {
  props.slab(T.walnut, x - 0.06, 1.3, face - 0.1, x + 0.06, 1.42, face + 0.04);
  props.rod(T.walnut, [x, 1.3, face - 0.02], [x, 2.02, face - 0.02], 0.05);
  props.slab(T.walnut, x - 0.05, 1.96, face - 0.12, x + 0.05, 2.06, z + 0.16);
  props.rod(T.walnutDark, [x, 1.55, face], [x, 1.97, z - 0.02], 0.032);
  for (const s of [-0.1, 0.1]) props.slab(T.iron, x - 0.058, 1.95, z + s - 0.018, x + 0.058, 2.07, z + s + 0.018, 'plain', 0.006);
}
function bellGeometry(moving) {
  const part = carver(moving);
  part.turned('#d29a4a', [[0.045, -0.06], [0.1, -0.09], [0.13, -0.18], [0.15, -0.3], [0.2, -0.4], [0.225, -0.42], [0.2, -0.43], [0.13, -0.3]], [0, 0, 0], { crisp: true });
  part.turned(T.brass, [[0.148, -0.29], [0.156, -0.3], [0.158, -0.32], [0.152, -0.33]], [0, 0, 0], { crisp: true });
  part.ring(T.iron, 0.04, 0.013, [0, -0.03, 0]);
  part.rod(T.iron, [0, -0.2, 0], [0, -0.44, 0], 0.012);
  part.ball(T.iron, 0.045, [0, -0.46, 0]);
  part.rod(T.rope, [0, -0.46, 0], [0.02, -1.12, 0.03], 0.014);
  part.ball(T.rope, 0.032, [0.02, -1.13, 0.03]);
  return part.geometry([], 0.3);
}

/* ----------------------------------------------------------------- features */

const shape = points => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const arcs = (n, rx, ry = rx, from = 0, sweep = TAU, [cx, cy] = [0, 0]) => Array.from({ length: n }, (_, i) => [cx + cos(from + sweep * i / (n - (sweep < TAU ? 1 : 0))) * rx, cy + sin(from + sweep * i / (n - (sweep < TAU ? 1 : 0))) * ry]);
const slabOf = (points, depth, soft = 0.02) => new THREE.ExtrudeGeometry(shape(points), { depth, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: 1, curveSegments: 6 });

/**
 * What a house wears. Each is told by its outline first and its colour second.
 * A sign hangs from its middle, a roof piece stands on the middle of a roof and a yard piece stands against a wall.
 */
const FEATURES = {
  fish(p) {
    p.add(slabOf([[-0.42, -0.2], [0.42, -0.2], [0.42, 0.2], [-0.42, 0.2]], 0.04), '#1f4c78', [0, 0, 0], undefined, 'wood', undefined, 0.9);
    const body = [[-0.2, 0], [-0.1, 0.085], [0.06, 0.125], [0.2, 0.095], [0.31, 0.01], [0.31, -0.01], [0.2, -0.095], [0.06, -0.125], [-0.1, -0.085]];
    p.add(slabOf(body, 0.02, 0.012), '#fff3d6', [0, 0, 0.06], undefined, 'plain', undefined, 1);
    p.add(slabOf([[-0.17, 0], [-0.34, 0.13], [-0.29, 0], [-0.34, -0.13]], 0.02, 0.012), '#fff3d6', [0, 0, 0.06], undefined, 'plain', undefined, 1);
    p.ball('#12263f', 0.024, [0.19, 0.03, 0.1]);
    p.ring('#c9b88f', 0.09, 0.009, [0.17, 0, 0.095], [0, 0, 2], 2.2);
  },
  jar(p) {
    p.add(slabOf([[-0.3, -0.34], [0.3, -0.34], ...arcs(9, 0.3, 0.32, 0, PI, [0, 0.06])], 0.04), '#efe3c4', [0, 0, 0], undefined, 'wood', undefined, 0.9);
    const half = [[0.07, -0.29], [0.11, -0.24], [0.19, -0.08], [0.2, 0.03], [0.14, 0.13], [0.075, 0.17], [0.07, 0.22], [0.115, 0.27]];
    p.add(slabOf([...half, ...half.map(([x, y]) => [-x, y]).reverse()], 0.02, 0.012), '#b4452a', [0, 0, 0.06], undefined, 'plain', undefined, 1);
    for (const s of [-1, 1]) p.ring('#b4452a', 0.075, 0.018, [s * 0.14, 0.17, 0.085]);
    p.block('#f7d98f', 0.35, 0.05, 0.012, [0, -0.01, 0.095], undefined, 'plain', 0.004);
  },
  sun(p) {
    p.add(slabOf(arcs(20, 0.36), 0.04), '#7a1a22', [0, 0, 0], undefined, 'wood', undefined, 0.9);
    p.add(slabOf(Array.from({ length: 24 }, (_, i) => [cos(i / 24 * TAU) * (i % 2 ? 0.19 : 0.325), sin(i / 24 * TAU) * (i % 2 ? 0.19 : 0.325)]), 0.016, 0.008), '#ffc23a', [0, 0, 0.055], undefined, 'plain', undefined, 1);
    p.add(slabOf(arcs(16, 0.15), 0.03, 0.012), '#ffe59a', [0, 0, 0.065], undefined, 'plain', undefined, 1);
  },
  /** The line runs square to the camera, so every cloth shows its whole face. */
  washing(p) {
    p.nest([0, 0, 0], [0, PI / 4, 0], 1, () => {
      for (const x of [-1.02, 1.02]) { p.rod(T.cedarLight, [x, 0, 0], [x * 1.03, 0.94, 0], 0.028); p.ball(T.rope, 0.04, [x * 1.03, 0.9, 0]); }
      p.limb(T.rope, [[-1.05, 0.9, 0], [-0.5, 0.83, 0], [0, 0.81, 0], [0.5, 0.83, 0], [1.05, 0.9, 0]], () => 0.011, { rings: 10 });
      [['#f2ecdd', 0.42, 0.6, -0.72], ['#b8323a', 0.34, 0.5, -0.29], ['#f2ecdd', 0.3, 0.42, 0.07], ['#3c69a6', 0.36, 0.62, 0.43], ['#e0a83c', 0.24, 0.4, 0.78]].forEach(([tint, w, h, x], n) => {
        p.cloth(tint, w, h, [x, 0.845 + abs(x) * 0.04, 0.012], undefined, { folds: 2, seed: n + 2, deep: 0.022, ragged: 0.05 });
        for (const s of [-0.4, 0.4]) p.block(T.walnut, 0.02, 0.06, 0.035, [x + s * w, 0.85 + abs(x) * 0.04, 0.012], undefined, 'wood', 0.004);
      });
    });
  },
  palm(p) {
    p.nest([0, 0, 0], [0, 0.35, 0], 1, () => {
      for (const [x, z, h] of [[-0.82, 0.5, 0.56], [0.82, 0.5, 0.56], [-0.82, -0.5, 0.86], [0.82, -0.5, 0.86]]) p.limb(T.cedar, [[x, 0, z], [x * 0.98, h / 2, z * 1.02], [x, h + 0.04, z]], () => 0.034, { rings: 5, band: 'wood' });
      for (const [z, h] of [[0.5, 0.56], [-0.5, 0.86]]) p.rod(T.cedar, [-0.95, h, z], [0.95, h, z], 0.028);
      const count = p.detail < 0.5 ? 9 : 12;
      for (let row = 0; row < 2; row++) for (let k = 0; k < count; k++) {
        const x = -0.98 + 1.96 * (k + row * 0.5) / (count - 0.5);
        p.add(frond(1.42, 0.5, p.detail < 0.5 ? 6 : 9), ['#7fa05c', '#9db165', '#5f8550', '#b3a961'][(k * 3 + row) % 4], [x, 0.93 + row * 0.035, -0.62], [0.17, (k % 3 - 1) * 0.12, 0], 'plain', [1, 1, 1], 0.7);
      }
    });
    p.block('#a8483c', 0.6, 0.05, 0.9, [0.1, 0.03, 0.1], [0, 0.35, 0], 'weave', 0.02);
  },
  dome(p) {
    const r = 0.74;
    p.turned('#c3ccdf', [[r + 0.09, 0], [r + 0.09, 0.1], [r + 0.02, 0.14], [r, 0.2], [r * 0.985, 0.34], [r * 0.9, 0.5], [r * 0.72, 0.65], [r * 0.42, 0.775], [0.1, 0.83], [0, 0.835]], [0, 0, 0], { band: 'plain', crisp: true, foot: 0.72 });
    p.turned('#dfe6f4', [[0.1, 0.8], [0.12, 0.86], [0.05, 0.9], [0.075, 0.95], [0, 1.02]], [0, 0, 0], { band: 'stone', crisp: true });
    for (let k = 0; k < 8; k++) p.limb('#dde4f2', Array.from({ length: 5 }, (_, n) => { const t = n / 4 * 1.42; return [cos(k * PI / 4) * cos(t) * r * 1.005, 0.2 + sin(t) * 0.635, sin(k * PI / 4) * cos(t) * r * 1.005]; }), () => 0.022, { rings: 8 });
  },
  jars(p) {
    jar(p, T.clay, 0.19, [-0.25, 0, 0.2], { band: T.papyrus });
    amphora(p, T.clayPale, 0.17, [0.13, 0.01, 0.17], [-0.08, 0, -0.05], T.crimson);
    jar(p, '#8a5a3c', 0.13, [0.36, 0, 0.3], { lid: T.clayDark });
    p.turned(T.clayDark, [[0, 0.02], [0.1, 0], [0.15, 0.06], [0.13, 0.06], [0, 0.03]], [0.02, 0, 0.47], { crisp: true });
  },
  /** Two spoked wheels, a bed of planks and shafts tipped at the sky. */
  cart(p) {
    p.nest([0, 0, 0.27], [0, 0, 0.1], 1, () => {
      for (const z of [-0.19, 0.21]) {
        p.ring('#a4683f', 0.27, 0.036, [0, 0.31, z]);
        p.ring(T.iron, 0.3, 0.012, [0, 0.31, z]);
        for (let k = 0; k < 4; k++) p.rod('#bd8652', [cos(k * PI / 4) * 0.26, 0.31 + sin(k * PI / 4) * 0.26, z], [-cos(k * PI / 4) * 0.26, 0.31 - sin(k * PI / 4) * 0.26, z], 0.018);
        p.tube(T.walnutDark, 0.055, 0.055, 0.09, [0, 0.31, z], [PI / 2, 0, 0], 'wood');
      }
      p.slab(T.cedar, -0.42, 0.38, -0.15, 0.4, 0.43, 0.16);
      for (const z of [-0.15, 0.15]) { p.slab(T.cedarLight, -0.42, 0.43, z - 0.02, 0.4, 0.6, z + 0.02); p.rod(T.cedarLight, [-0.38, 0.42, z], [-0.86, 0.66, z], 0.024); }
      p.slab(T.cedar, 0.37, 0.43, -0.15, 0.41, 0.62, 0.16);
      p.ball('#cda450', 0.2, [0.02, 0.56, 0], [1.75, 0.62, 0.72], 'weave');
      sack(p, T.linen, 0.12, [0.22, 0.56, 0], { flat: 0.9 });
    });
  },
  goat(p) {
    // Dark, so that lambs are the only white animals in town.
    p.nest([-0.02, 0, 0.3], [0, 0, 0], 1.38, () => {
      const [coat, dark] = ['#5b3522', '#2a1b18'];
      p.limb(coat, [[-0.27, 0.36, 0], [-0.12, 0.39, 0], [0.08, 0.37, 0], [0.22, 0.4, 0]], t => 0.115 + 0.03 * sin(t * PI), { rings: 12, band: 'weave' });
      p.ball(dark, 0.125, [-0.2, 0.39, 0.01], [1.1, 0.95, 1], 'weave');
      p.limb(coat, [[0.2, 0.42, 0], [0.29, 0.54, 0.02], [0.33, 0.64, 0.05]], t => 0.085 - t * 0.025, { rings: 8, band: 'weave' });
      p.limb(coat, [[0.31, 0.69, 0.03], [0.37, 0.65, 0.1], [0.4, 0.59, 0.17]], t => 0.07 - t * 0.03, { rings: 8 });
      p.limb(dark, [[0.38, 0.57, 0.14], [0.385, 0.5, 0.14], [0.375, 0.43, 0.13]], t => 0.03 * (1 - t) + 0.005, { rings: 5 });
      for (const s of [-1, 1]) {
        p.limb('#f0e2c0', [[0.3 + s * 0.03, 0.72, 0.02 - s * 0.03], [0.25 + s * 0.08, 0.87, -0.02 - s * 0.07], [0.12 + s * 0.12, 0.94, -0.06 - s * 0.09], [0.01 + s * 0.14, 0.87, -0.07 - s * 0.09]], t => 0.036 * (1 - t) + 0.008, { rings: 9 });
        p.ball(dark, 0.05, [0.3 + s * 0.075, 0.67, 0.02 - s * 0.075], [1.3, 0.45, 0.6], undefined, [0, 0.8, s * 0.4]);
        p.ball(T.ink, 0.011, [0.385 + s * 0.032, 0.665, 0.105 - s * 0.03]);
        for (const x of [-0.24, 0.17]) { p.rod(x < 0 ? dark : coat, [x, 0.32, s * 0.065], [x + 0.01, 0.05, s * 0.07], 0.027); p.tube(T.ink, 0.026, 0.032, 0.05, [x + 0.01, 0.025, s * 0.07]); }
      }
      p.limb(dark, [[-0.35, 0.42, 0], [-0.4, 0.49, 0], [-0.38, 0.54, 0]], t => 0.03 - t * 0.02, { rings: 4 });
      p.ring('#a8323a', 0.075, 0.016, [0.255, 0.49, 0.01], [PI / 2, -0.75, 0]);
    });
  },
};

/** Copy ready-made pieces into place as one mesh. */
function join(pieces) {
  const total = pieces.reduce((sum, [{ attributes }]) => sum + attributes.position.count, 0);
  const whole = new THREE.BufferGeometry();
  const order = [];
  const names = Object.entries(pieces[0][0].attributes).map(([name, { itemSize }]) => [name, itemSize, new Float32Array(total * itemSize)]);
  let from = 0;
  const v = new THREE.Vector3();
  const facing = new THREE.Matrix3();
  for (const [geometry, matrix] of pieces) {
    facing.getNormalMatrix(matrix);
    for (const [name, size, values] of names) {
      const { array } = geometry.attributes[name];
      values.set(array, from * size);
      if (name !== 'position' && name !== 'normal') continue;
      for (let i = from; i < from + array.length / 3; i++) {
        v.fromArray(values, i * 3);
        if (name === 'position') v.applyMatrix4(matrix); else v.applyMatrix3(facing).normalize();
        v.toArray(values, i * 3);
      }
    }
    for (const corner of geometry.index.array) order.push(from + corner);
    from += geometry.attributes.position.count;
  }
  for (const [name, size, values] of names) whole.setAttribute(name, new THREE.BufferAttribute(values, size));
  whole.setIndex(order);
  return whole;
}

/** `homes` is 36 digits, a sign, a roof and a yard for each house in turn. The digits are places in SIGNS, ROOFS and YARDS. */
function dress(homes, kind, detail) {
  const piece = name => once(`feature ${name} ${kind}`, () => {
    const part = carver({ detail });
    FEATURES[name](part);
    // Signs have a lamp each. Roofs and yards only catch what spills over.
    return part.geometry([], SIGNS.includes(name) ? 0.62 : 0.1);
  });
  const pieces = [];
  HOUSES.forEach(({ x, box: [x0, z0, x1, z1] }, i) => {
    const [side, low, tall] = SHAPES[i];
    const [sign, roof, yard] = [0, 1, 2].map(n => Number(homes[i * 3 + n]));
    const place = (name, at, turn = 0) => pieces.push([piece(name), new THREE.Matrix4().makeRotationY(turn).setPosition(...at)]);
    // Turned a little towards the viewer, like any good shop sign.
    place(SIGNS[sign], [x, tall + 0.02, z1 + 0.16], 0.42);
    const [l, r] = low ? (side > 0 ? [x0, x1 - low] : [x0 + low, x1]) : [x0, x1 - 1.1];
    place(ROOFS[roof], [(l + r) / 2, tall - 0.15, (z0 + z1) / 2 - 0.05]);
    place(YARDS[yard], [YARD_SPOTS[i][0], 0, YARD_SPOTS[i][1]]);
  });
  return join(pieces);
}

/* --------------------------------------------------------------------- town */

function build(close) {
  const detail = close ? 0.45 : 1;
  const crew = Object.fromEntries(['lime', 'lane', 'stone', 'glow', 'marks'].map(name => [name, mason(detail, name === 'lane' || name === 'glow' ? () => 1 : shade)]));
  crew.close = close;
  crew.props = carver({ cull: close ? 'moonlit' : false, detail: close ? 0.3 : 0.7, room: close ? 65536 : 131072 });
  crew.halos = [];
  crew.windows = [];
  ground(crew, dice(17));
  HOUSES.forEach((_, i) => house(crew, i));
  palm(crew.props);
  tower(crew);
  egyptArch(crew);
  PLINTHS.forEach((box, n) => plinth(crew, box, n));
  FOLDS.forEach((place, n) => fold(crew, place, n));
  trees(crew.props);
  for (const station of TOWN.stations) { if (station.kind === 'hay') hay(crew.props, station, Number(station.id.slice(3))); if (station.kind === 'hills') ladder(crew.props, station); }
  BELLS.forEach(place => bellArm(crew.props, place));
  wellHead(crew.props, { x: (WELL[0] + WELL[2]) / 2, z: (WELL[1] + WELL[3]) / 2, rx: 0.5, rz: 0.5, bucket: true });
  // Each door has a lamp on a bracket beside its sign.
  const lamps = HOUSES.map(({ x, box }, i) => {
    const [side, , tall] = SHAPES[i];
    const at = [x - side * 0.42, min(1.24, tall - 0.24), box[3] + 0.2];
    crew.props.rod(T.iron, [at[0], at[1] - 0.05, box[3]], [at[0], at[1] - 0.05, at[2]], 0.014);
    crew.props.turned(T.bronze, [[0.02, -0.07], [0.055, -0.05], [0.065, -0.01], [0.04, 0]], at, { crisp: true });
    return at;
  });
  const flames = [...lamps.map(at => ({ at: new THREE.Vector3(...at), reach: 1.7, power: 0.9 })), ...FOLDS.map(({ fire: [x, z] }) => ({ at: new THREE.Vector3(x, 0.45, z), reach: 2.4, power: 1.4 }))];
  const props = crew.props.geometry(flames);
  const cut = Object.fromEntries(['lime', 'lane', 'stone', 'glow', 'marks'].map(name => [name, crew[name].geometry()]));
  return { ...cut, props, halos: crew.halos, windows: crew.windows, lamps };
}

/**
 * What the patrols can see, drawn flat on the ground: a deep red wash inside a pale line with a dark one round it, so it
 * reads by torchlight and in the dark. Where a house hides that ground from the camera, only the line shows, and faintly.
 */
function createSight() {
  const group = new THREE.Group();
  const layer = (room, options) => {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'color']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(room * 9), 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, ...options });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const wash = layer(400, { opacity: 0.5 });
  const line = layer(2000, { opacity: 0.95 });
  line.renderOrder = 1;
  // Blended by hand, so it is drawn among the solid things: after the houses and before the people.
  const through = new THREE.Mesh(line.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, opacity: 0.4, blending: THREE.CustomBlending, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false }));
  through.frustumCulled = false;
  through.renderOrder = 1;
  group.add(through);
  const [red, pale, dark] = ['#a80f2c', '#fff0ea', '#1c0006'].map(tint => new THREE.Color(tint).toArray());
  const [EDGE, WIDTH] = [0.06, 0.12];
  return {
    group,
    draw(patrols) {
      let count = 0;
      let mesh = wash;
      const put = (tint, ...corners) => {
        const { position, color } = mesh.geometry.attributes;
        if (count + corners.length > position.count) return;
        for (const [x, z] of corners) { position.setXYZ(count, x, 0.06, z); color.setXYZ(count++, ...tint); }
      };
      const done = () => { mesh.geometry.setDrawRange(0, count); for (const name of ['position', 'color']) mesh.geometry.attributes[name].needsUpdate = true; count = 0; };
      const views = patrols.map(({ position: { x, z }, rotation: { y: turn } }) => ({ x, z, rays: sightFrom(x, z, turn).map(([angle, far]) => ({ far, dx: sin(turn + angle), dz: cos(turn + angle) })) }));
      for (const { x, z, rays } of views) for (let n = 1; n < rays.length; n++) put(red, [x, z], ...[rays[n - 1], rays[n]].map(({ far, dx, dz }) => [x + dx * far, z + dz * far]));
      done();
      mesh = line;
      for (const { x, z, rays } of views) {
        // A spot `far` along a ray and `across` from it, towards the right-hand end of the fan.
        const at = ({ dx, dz }, far, across = 0) => [x + dx * far + dz * across, z + dz * far - dx * across];
        const quad = (tint, a, b, c, d) => put(tint, a, b, c, b, d, c);
        const side = (ray, from, to, way) => { if (to > from) for (const [tint, p, q] of [[dark, 0, EDGE], [pale, EDGE, EDGE + WIDTH]]) quad(tint, at(ray, from, way * p), at(ray, to, way * p), at(ray, from, way * q), at(ray, to, way * q)); };
        side(rays[0], 0.5, rays[0].far, 1);
        side(rays.at(-1), 0.5, rays.at(-1).far, -1);
        for (let n = 1; n < rays.length; n++) {
          const [a, b] = [rays[n - 1], rays[n]];
          // Where a corner cuts his view short, the line runs back along it.
          if (abs(a.far - b.far) > 0.25 && a.dx * b.dx + a.dz * b.dz > 0.99999) side(a.far > b.far ? a : b, min(a.far, b.far), max(a.far, b.far), a.far > b.far ? -1 : 1);
          else for (const [tint, p, q] of [[dark, 0, EDGE], [pale, EDGE, EDGE + WIDTH]]) quad(tint, at(a, max(0, a.far - p)), at(b, max(0, b.far - p)), at(a, max(0, a.far - q)), at(b, max(0, b.far - q)));
        }
      }
      done();
    },
  };
}

/**
 * The town for a stage. It is built once per page and kept, so later stages only make new meshes.
 * `update` reads the shared view: `homes`, `torches` (six digits, 1 while one burns), `bells` (rings so far at each),
 * `patrols` [[kind, x, z, turn]], `family` [x, z, turn, walking], `lambs` [got, need, got, need], `woken` (a house whose
 * window has just lit) and where the `lantern` is. Anything missing is simply not drawn.
 */
export function createTown({ close = false } = {}) {
  const group = new THREE.Group();
  const kind = close ? 'close' : 'far';
  const made = once(`town ${kind}`, () => build(close));
  const { worn } = wornMaterial();
  const stone = stoneSkin();
  const flameMap = once('flame', flamePicture);
  const materials = {
    stone, props: worn,
    lime: skin('lime', 512, 19, { cracks: 4, pits: 120, relief: 1.5, repeat: 1, look: limeLook() }),
    lane: skin('lane', 512, 43, { cracks: 3, pits: 300, relief: 2.4, repeat: 1, look: laneLook() }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    marks: new THREE.MeshLambertMaterial({ vertexColors: true, map: once('marks', markSheet), transparent: true, depthWrite: false }),
  };
  for (const [name, material] of Object.entries(materials)) {
    const mesh = new THREE.Mesh(made[name], material);
    mesh.castShadow = ['stone', 'props', 'lime'].includes(name);
    mesh.receiveShadow = name !== 'glow';
    group.add(mesh);
  }
  // Window light on the walls round them. The last number of each is its strength.
  const airGeometry = cards(made.halos);
  const strengths = made.halos.flatMap(halo => Array.from({ length: 6 }, () => [halo[10], halo[10] * 0.8, halo[10] * 0.55]).flat());
  airGeometry.setAttribute('color', new THREE.Float32BufferAttribute(strengths, 3));
  group.add(new THREE.Mesh(airGeometry, new THREE.MeshBasicMaterial({ map: flameMap, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));

  // A lamp flickers behind the shutter when a knock wakes a neighbour.
  const awake = new THREE.Mesh(cards([[-1.25, -1.25, 1.25, 1.25, 0, 0, 0, 0.5, 1], [-0.21, -0.36, 0.21, 0.36, 0, 0, 0, 0.5, 1]]),
    new THREE.MeshBasicMaterial({ map: flameMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(awake);
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(64, 48), new THREE.MeshBasicMaterial({ map: once('land', hills), fog: false }));
  backdrop.position.set(...TOWN.centre).addScaledVector(TOWARDS_CAMERA, -38);
  backdrop.lookAt(backdrop.position.clone().add(TOWARDS_CAMERA));
  group.add(backdrop);

  let homes = '';
  const worth = new THREE.Mesh(new THREE.BufferGeometry(), worn);
  worth.castShadow = worth.receiveShadow = true;
  worth.visible = false;
  group.add(worth);

  const bells = new THREE.InstancedMesh(once(`bell ${kind}`, () => bellGeometry({ detail: close ? 0.3 : 0.7 })), worn, BELLS.length);
  bells.castShadow = !close;
  bells.frustumCulled = false;
  group.add(bells);
  const rung = BELLS.map(() => ({ count: 0, swing: 0 }));

  // As many lights as the palace has, so crossing over never makes the graphics card rebuild its materials.
  const torches = TORCHES.map(({ x, z, top, light: hang }) => {
    const light = new THREE.PointLight('#ff9438', 0, 6.5, 1.35);
    light.position.set(...hang);
    group.add(light);
    return { at: [x, top + 0.14, z], light, lit: 1 };
  });
  const FIRES = [...torches.map(({ at }) => ({ at, size: 1.05 })), ...made.lamps.map(at => ({ at, size: 0.3 })), ...FOLDS.map(({ fire: [x, z] }) => ({ at: [x, 0.12, z], size: 0.72 }))];
  const instanced = (geometry, count, order) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map: flameMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  const flames = instanced(cards([[-1.1, -0.9, 1.1, 1.4, 0, 0, 0, 0.5, 1], [-0.34, -0.09, 0.34, 0.62, 0.3, 0.5, 0, 1, 1]]), FIRES.length, 2);
  // Pools of firelight on the ground: the torches', which the family won't cross, the patrols', the shepherds' and the lantern's.
  // Smoke over a dead torch is the same soft card, stood up to face the camera.
  const PUFFS = 4;
  const POOLS = torches.length * (1 + PUFFS) + FOLDS.length + 3 + 2;
  const pools = instanced(cards([[-1, -1, 1, 1, 0, 0, 0, 0.5, 1, (a, h, d) => [a, d, -h]]]), POOLS, 1);
  const lamplight = new THREE.PointLight('#ffc074', 0, 7, 1.4);
  group.add(lamplight);

  const shepherds = FOLDS.map(({ man: [x, z, turn] }, n) => {
    const shepherd = createShepherd(n, { close });
    shepherd.group.position.set(x, 0, z);
    shepherd.group.rotation.y = turn;
    group.add(shepherd.group);
    return shepherd;
  });
  const flock = createFlock(FOLDS.length * 4, { close });
  group.add(flock.mesh);
  const family = createFamily({ close });
  family.group.visible = false;
  group.add(family.group);
  const familyShape = createShape(family.group, '#ffd98a');
  // Everybody is drawn after the houses, and after anything that shows through a house.
  for (const { group: people } of shepherds) people.traverse(node => { node.renderOrder = 2; });
  flock.mesh.renderOrder = 2;
  const patrols = new Map();
  const sight = createSight();
  group.add(sight.group);

  const pose = new THREE.Object3D();
  const tone = new THREE.Color();
  const facing = new THREE.Quaternion();
  const upright = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0));
  flames.onBeforeRender = (renderer, stage, camera) => facing.copy(camera.quaternion);
  const turnTowards = (from, to, amount) => from + Math.atan2(sin(to - from), cos(to - from)) * amount;
  /** Ease something towards where the host says it is, or put it there if it is far off or was hidden. */
  const follow = (thing, x, z, turn, ease) => {
    const jump = !thing.visible || hypot(thing.position.x - x, thing.position.z - z) > 3;
    thing.position.x += (x - thing.position.x) * (jump ? 1 : ease);
    thing.position.z += (z - thing.position.z) * (jump ? 1 : ease);
    thing.rotation.y = jump ? turn : turnTowards(thing.rotation.y, turn, ease);
    thing.visible = true;
  };
  return {
    group,
    /** The sky behind the hills pales with the night, from 0 to 1. */
    paint(late) { backdrop.material.color.setRGB(1 + late * 2.2, 1 + late * 1.6, 1 + late * 1.2); },
    /** Called every frame while the town is showing. `self` is the clerk a phone follows. */
    update(view, seconds, clock, still, self) {
      if (view.homes && view.homes !== homes) {
        homes = view.homes;
        worth.geometry.dispose();
        worth.geometry = dress(homes, kind, close ? 0.32 : 0.7);
        worth.visible = true;
      }
      const ease = still ? 1 : smooth(16, seconds);
      const beat = (n, slow = 1) => (still ? 0 : sin(clock * 11 * slow + n * 2.1) * 0.6 + sin(clock * 17.3 * slow + n) * 0.4);

      let pool = 0;
      const lay = (x, z, wide, red, green, blue, y) => {
        pose.position.set(x, 0.025 + pool * 0.001, z);
        pose.quaternion.identity();
        if (y) { pose.position.y = y; pose.quaternion.copy(facing).multiply(upright); }
        pose.scale.setScalar(max(0.001, wide));
        pose.updateMatrix();
        pools.setMatrixAt(pool, pose.matrix);
        pools.setColorAt(pool++, tone.setRGB(red, green, blue));
      };
      torches.forEach((torch, n) => {
        const wanted = Number((view.torches?.[n] ?? 1) > 0);
        torch.lit += (wanted - torch.lit) * (still ? 1 : smooth(wanted ? 6 : 9, seconds));
        torch.light.intensity = torch.lit * 17 * (1 + beat(n) * 0.06);
        const strong = torch.lit * (0.42 + beat(n) * 0.03);
        lay(torch.at[0], torch.at[2], 3.4, strong, strong * 0.72, strong * 0.4);
        for (let k = 0; k < PUFFS; k++) {
          const age = ((still ? 0.4 : clock * 0.22 + n * 0.37) + k / PUFFS) % 1;
          const thick = (1 - torch.lit) * sin(min(1, age * 3 + 0.25) * PI / 2) * (1 - age);
          lay(torch.at[0] + sin(age * 5 + n) * 0.12 * age, torch.at[2], thick > 0.01 ? 0.3 + age * 0.55 : 0, thick * 0.2, thick * 1.1, thick * 7, torch.at[1] + 0.05 + age * 1.1);
        }
      });
      FOLDS.forEach(({ fire: [x, z] }, n) => { const strong = 0.6 + beat(n + 7, 0.6) * 0.06; lay(x, z, 1.9, strong, strong * 0.7, strong * 0.4); });
      FIRES.forEach(({ at: [x, y, z], size }, n) => {
        const sway = beat(n + 3, n < torches.length ? 1 : 0.7);
        // A torch that has been put out still shows its coals.
        const wide = size * (n < torches.length ? 0.16 + 0.84 * torches[n].lit : 1);
        pose.position.set(x, y, z);
        pose.quaternion.copy(facing);
        pose.scale.set(wide * (1 - sway * 0.05), wide * (1 + sway * 0.1), wide);
        pose.rotateZ(still ? 0 : sin(clock * 3.1 + n * 1.7) * 0.07);
        pose.updateMatrix();
        flames.setMatrixAt(n, pose.matrix);
      });
      flames.instanceMatrix.needsUpdate = true;

      BELLS.forEach(([x, z], n) => {
        const bell = rung[n];
        const count = view.bells?.[n] ?? 0;
        if (count > bell.count) bell.swing = 1;
        bell.count = count;
        bell.swing *= still ? 0 : Math.exp(-seconds * 1.5);
        pose.position.set(x, 1.96, z);
        pose.quaternion.identity();
        pose.rotation.set(0, 0, sin(clock * 9) * bell.swing * 0.7 + (still ? 0 : sin(clock * 0.9 + n) * 0.02));
        pose.scale.setScalar(1);
        pose.updateMatrix();
        bells.setMatrixAt(n, pose.matrix);
      });
      bells.instanceMatrix.needsUpdate = true;

      shepherds.forEach((shepherd, n) => shepherd.update(seconds, clock, still, view.lambs?.[n * 2]));
      flock.place(FOLDS.flatMap(({ lambs }, n) => lambs.slice(0, view.lambs?.[n * 2] ?? 0)), clock, still);

      const seen = new Set();
      const list = view.patrols ?? [];
      // Phones light only the nearest patrol, and the television lights them all with pools.
      const near = self ? list.reduce((best, patrol) => (!best || hypot(patrol[1] - self.x, patrol[2] - self.z) < hypot(best[1] - self.x, best[2] - self.z) ? patrol : best), null) : null;
      for (const patrol of list) {
        const [name, x, z, turn] = patrol;
        seen.add(name);
        let shown = patrols.get(name);
        if (!shown) {
          shown = createPatrol(name, { close });
          shown.shape = createShape(shown.group, '#ff7a66');
          shown.group.visible = false;
          patrols.set(name, shown);
          group.add(shown.group);
        }
        follow(shown.group, x, z, turn, ease);
        shown.update(seconds, clock, still);
        shown.shape.show(behindHouse(shown.group.position.x, shown.group.position.z));
        const strong = !self || patrol === near ? 0.8 + beat(pool) * 0.05 : 0.3;
        lay(shown.group.position.x, shown.group.position.z, 2.5, strong, strong * 0.62, strong * 0.34);
      }
      for (const [name, shown] of patrols) if (!seen.has(name)) shown.group.visible = false;
      sight.draw([...patrols.values()].map(({ group: patrol }) => patrol).filter(({ visible }) => visible));

      if (view.family) { follow(family.group, view.family[0], view.family[1], view.family[2], ease); family.update({ walking: Boolean(view.family[3]) }, seconds, clock, still); familyShape.show(behindHouse(family.group.position.x, family.group.position.z)); } else family.group.visible = false;

      const carried = view.clerks?.find(({ i }) => i === 'lantern') ?? view.items?.find(({ id }) => id === 'lantern' || id === 'lantern0');
      lamplight.intensity = carried ? 12 * (1 + beat(1, 0.7) * 0.04) : 0;
      if (carried) {
        lamplight.position.set(carried.x + 0.5, 1.7, carried.z + 0.5);
        lay(carried.x, carried.z, 2.7, 0.7, 0.54, 0.3);
      }
      const window = made.windows[view.woken];
      awake.visible = Boolean(window);
      if (window) {
        awake.position.set(...window);
        awake.material.opacity = 0.85 + beat(8, 0.15) * 0.14;
        lay(window[0], window[2] + 0.55, 1.6, 1, 0.8, 0.5);
      }
      while (pool < POOLS) lay(0, 0, 0, 0, 0, 0);
      pools.instanceMatrix.needsUpdate = pools.instanceColor.needsUpdate = true;
    },
  };
}

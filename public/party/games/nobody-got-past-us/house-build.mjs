/**
 * The friends' house, cut open like a model: an upper room with one lamp, and a store below it with the street door.
 * It is carved with the Dossier's own tools. Where people can walk is in maps.mjs, and this must keep matching it.
 */
import * as THREE from '../../vendor/three.module.min.js';
import { cards, courses, dice, drawing, mason, mix, once, skin, step, stoneSkin, times } from '../bethlehem-dossier/palace.mjs';
import { T, amphora, basket, carver, jar, sack, wornMaterial } from '../bethlehem-dossier/furniture.mjs';
import { BEAM, FRIEND_SPOTS, STAIR, UPSTAIRS as UP } from './maps.mjs';

const { PI, sin, cos, max, min, abs, hypot } = Math;
const TAU = PI * 2;
export const [WIDE, DEEP] = [14, 17];
/** Where the wall under the upper room stands, and how high the two rooms' walls are. */
const UNDER = 7.75;
const EDGE = 7.15;
const [TALL, LOW] = [2.35, 2.95];
export const WINDOWS = [2, 5, 8, 11];
const WINDOW = { half: 0.5, foot: 0.82, top: 1.82 };
export const STREET = { z0: 11.6, z1: 13.4, high: 2.12 };
export const BACK = { x: 8.4, half: 0.52, high: 1.78 };
/** The chalk is on boards beside the street door, above the beam. */
export const CHALK = { z0: 13.72, z1: 16.72, low: 1.32, high: 2.5 };
/** The roof hatch, over the ladder. */
export const HATCH = { x0: 12.2, x1: 13.5, z0: 1.4, z1: 2.6, y: UP + 2.5 };
export const LAMPS = { up: [6.7, UP + 1.92, 3.75], down: [6.4, 2.72, 12.9], niche: [0.2, 1.62, 9.6] };
export const TABLE = { x0: 5, z0: 3.1, x1: 8.4, z1: 4.3, high: 0.68 };
/** These friends sit. Everyone else stands or leans. */
export const SITTING = Object.freeze([0, 1, 2, 3, 4, 5, 6]);

/* ----------------------------------------------------------------- surfaces */

/** Limewash over mud and straw: brushed on by hand, yellowed by lamp smoke and worn through in places. */
function limeLook(out, fine, broad, stain, scar, u, v) {
  const bare = step(0.63, 0.69, broad * 0.7 + fine * 0.3);
  const brushed = sin((v + sin(u * TAU * 2) * 0.02) * TAU * 38 + broad * 7) * 0.5 + 0.5;
  const smoke = step(0.48, 0.8, stain);
  const wash = 0.8 + (fine - 0.5) * 0.26 + (broad - 0.5) * 0.24 + brushed * 0.03;
  const mud = 0.6 + (fine - 0.5) * 0.55;
  const value = (wash + (mud - wash) * bare) * (1 - scar * 0.55);
  out[0] = fine * 0.32 + brushed * 0.03 + (1 - bare) * 0.6 - scar * 0.5;
  out[1] = value * (1 - smoke * 0.1);
  out[2] = value * (0.96 - smoke * 0.08 - bare * 0.07);
  out[3] = value * (0.88 - smoke * 0.14 - bare * 0.15);
  out[4] = 0.95;
}

/** Walls darken where they meet a floor or each other, and the footings sink into the night. */
function shade(x, y, z, up, front) {
  if (y < -0.05) return 0.16 + 0.84 * step(-1.3, 0, y);
  const upstairs = y > UP - 0.02;
  const floor = upstairs ? UP : 0;
  if (up > 0.7 && y < floor + 0.12) {
    const wall = min(x, upstairs ? z : z - UNDER);
    return 0.45 + 0.55 * step(-0.05, 1.3, wall);
  }
  const foot = 0.5 + 0.5 * step(0, 0.7, y - floor);
  const corner = 0.66 + 0.34 * step(0, 1, max(x, upstairs ? z : z - UNDER));
  return foot * corner * (1 + 0.12 * max(0, front));
}

/* -------------------------------------------------------------------- frames */

const upperBack = (a, h, d) => [a, UP + h, d];
const upperSide = (a, h, d) => [d, UP + h, EDGE - a];
const lowerBack = (a, h, d) => [a, h, UNDER + d];
const lowerSide = (a, h, d) => [d, h, DEEP - a];
const plain = (a, h, d) => [a, h, d];

/** A wall raised by hand, bulging a little, around its openings: [from, to, foot, top]. */
function wall(m, seed, tint, long, high, openings = []) {
  const bulge = (a, h) => (sin(a * 1.7 + seed) * 0.55 + sin(h * 3.6 + a * 1.1 + seed * 2) * 0.45) * 0.03;
  const patch = (a0, a1, h0, h1) => {
    if (a1 - a0 < 0.02 || h1 - h0 < 0.02) return;
    m.sheet((u, v) => { const [a, h] = [a0 + (a1 - a0) * u, h0 + (h1 - h0) * v]; return times(tint, 1 + (sin(a * 2.3 + seed) + sin(h * 3 + a)) * 0.045); },
      max(2, Math.round((a1 - a0) / 0.4)), max(2, Math.round((h1 - h0) / 0.4)), (u, v) => { const [a, h] = [a0 + (a1 - a0) * u, h0 + (h1 - h0) * v]; return [a, h, bulge(a, h)]; }, true);
  };
  let from = 0;
  for (const [a0, a1, foot, top] of [...openings, [long, long, 0, 0]]) {
    patch(from, a0, 0, high);
    if (a1 > a0) { patch(a0, a1, 0, foot); patch(a0, a1, top, high); }
    from = a1;
  }
}
/** The cut top of a wall: rubble between two skins of plaster. */
function cutTop(m, roll, long, high, thick = 0.42) {
  m.sheet(() => times('#75624c', roll(0.8, 1.05)), Math.round(long / 0.3), 3, (u, v) => [long * u, high + (v > 0.1 && v < 0.9 ? roll(-0.01, 0.045) : -0.01), 0.03 - v * thick]);
  for (let a = 0.1; a < long - 0.2;) {
    const wide = roll(0.16, 0.4);
    m.block(times('#8d785d', roll(0.7, 1.05)), a, high - 0.1, -thick + 0.09, a + wide, high + roll(0.03, 0.07), -0.08, 0.04);
    a += wide + roll(0.02, 0.08);
  }
}
/** The four sides of an opening through a wall, and its sill. */
function reveal(m, tint, a0, a1, foot, top, deep = 0.4) {
  m.face(times(tint, 0.62), [a0, foot, -deep], [a0, foot, 0.01], [a0, top, 0.01], [a0, top, -deep]);
  m.face(times(tint, 0.62), [a1, foot, 0.01], [a1, foot, -deep], [a1, top, -deep], [a1, top, 0.01]);
  m.face(times(tint, 0.95), [a0, foot, 0.01], [a1, foot, 0.01], [a1, foot, -deep], [a0, foot, -deep]);
  m.face(times(tint, 0.4), [a0, top, -deep], [a1, top, -deep], [a1, top, 0.01], [a0, top, 0.01]);
}

/* --------------------------------------------------------------------- rooms */

const LIME = '#d6bf9b';
const FOOTING = '#7b6a58';

function shell({ lime, stone }, roll) {
  const street = [DEEP - STREET.z1, DEEP - STREET.z0, 0, STREET.high];
  lime.within(upperBack);
  wall(lime, 1, LIME, WIDE, TALL, WINDOWS.map(x => [x - WINDOW.half, x + WINDOW.half, WINDOW.foot, WINDOW.top]));
  for (const x of WINDOWS) reveal(lime, LIME, x - WINDOW.half, x + WINDOW.half, WINDOW.foot, WINDOW.top);
  lime.within(upperSide); wall(lime, 4, times(LIME, 0.94), EDGE, TALL);
  lime.within(lowerBack); wall(lime, 7, times(LIME, 0.82), WIDE, UP - 0.12, [[BACK.x - BACK.half, BACK.x + BACK.half, 0, BACK.high]]);
  reveal(lime, LIME, BACK.x - BACK.half, BACK.x + BACK.half, 0, BACK.high, 0.2);
  lime.within(lowerSide); wall(lime, 9, times(LIME, 0.86), DEEP - UNDER, LOW, [street]);
  reveal(lime, LIME, ...street);
  stone.within(upperBack); cutTop(stone, roll, WIDE, TALL);
  stone.within(upperSide); cutTop(stone, roll, EDGE, TALL);
  stone.within(lowerSide); cutTop(stone, roll, DEEP - UNDER, LOW);
  // Field stones along the foot of the lower walls, where the plaster has gone.
  for (const [frame, long, gaps] of [[lowerBack, WIDE, [[BACK.x - 0.62, BACK.x + 0.62], [9.8, 12.2]]], [lowerSide, DEEP - UNDER, [[street[0] - 0.12, street[1] + 0.12]]]]) {
    stone.within(frame);
    for (const [row, tall] of [[0, 0.24], [0.22, 0.19]]) for (let a = roll(0, 0.1); a < long - 0.2;) {
      const wide = roll(0.24, 0.55);
      const far = min(long, a + wide);
      if (!gaps.some(([l, r]) => far > l && a < r) && (row === 0 || roll() > 0.35)) stone.block(times(FOOTING, roll(0.75, 1.15)), a + 0.012, row, -0.06, far - 0.012, row + tall * roll(0.85, 1.05), roll(0.05, 0.1), 0.04);
      a += wide;
    }
  }
  // Door jambs and lintels of dressed stone.
  const frameOf = (a0, a1, high, deep) => {
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
      const a = s < 0 ? a0 : a1;
      const wide = k % 2 ? 0.17 : 0.24;
      stone.block(times('#a18a6c', roll(0.85, 1.1)), s < 0 ? a - wide : a, high * k / 6 + 0.006, -0.05, s < 0 ? a : a + wide, high * (k + 1) / 6 - 0.006, deep, 0.025);
    }
    stone.block('#ab9474', a0 - 0.32, high, -0.05, a1 + 0.32, high + 0.26, deep + 0.03, 0.035);
  };
  stone.within(lowerSide); frameOf(street[0], street[1], STREET.high, 0.09);
  stone.block('#857259', street[0] - 0.05, 0, -0.42, street[1] + 0.05, 0.035, 0.2, 0.02);
  stone.within(lowerBack); frameOf(BACK.x - BACK.half, BACK.x + BACK.half, BACK.high, 0.07);
}

/** Beaten earth and old flagstones below. The way from the street to the stair is worn pale. */
function lowerFloor({ stone, lime }, roll) {
  lime.within(plain);
  lime.sheet((u, v) => times(mix('#6d5640', '#8a7052', 0.5 + 0.5 * sin(u * 9 + sin(v * 7) * 2)), 0.7), 34, 24, (u, v) => { const [x, z] = [WIDE * u, DEEP + (UNDER - DEEP) * v]; return [x, -0.03 + sin(x * 2.1) * sin(z * 1.7) * 0.012, z]; });
  stone.within(plain);
  const rows = [UNDER, 8.6, 9.5, 10.6, 11.5, 12.7, 13.6, 14.8, 15.8, DEEP];
  for (let row = 1; row < rows.length; row++) for (let x = 0; x < WIDE;) {
    const wide = roll(0.7, 1.7);
    const end = WIDE - x - wide < 0.6 ? WIDE : x + wide;
    const [cx, cz] = [(x + end) / 2, (rows[row - 1] + rows[row]) / 2];
    const worn = 1 - step(0.3, 2, hypot(max(0, cx - 11), abs(cz - (12.5 - max(0, cx - 7) * 0.4))));
    if (roll() > 0.13) stone.block(mix(times('#7d6a55', roll(0.72, 1.05)), '#a38d6e', worn * 0.55), x + roll(0.015, 0.05), -0.16, rows[row - 1] + roll(0.015, 0.05), end - roll(0.015, 0.05), roll(-0.012, 0.008), rows[row] - roll(0.015, 0.05), 0.035);
    x = end;
  }
}

/** The outside of the cut: footings of the house, seen from the front, falling away into the dark. */
function terrace({ stone }, roll) {
  for (const [frame, long] of [[(a, h, d) => [a, h, DEEP + d], WIDE], [(a, h, d) => [WIDE + d, h, DEEP - a], DEEP]]) {
    stone.within(frame);
    courses(stone, roll, '#6b5b4b', 0, long, -1, -0.16, { rows: 3, length: 0.7, raise: 0.05, rough: 0.07, fine: 0.7, spread: 0.16, ground: '#0d0b0c' });
    const count = Math.round(long / 0.7);
    for (let k = 0; k < count; k++) stone.block(times('#8d7a62', roll(0.75, 1.05)), long * k / count + 0.012, -0.16, -0.22, long * (k + 1) / count - 0.012, roll(0.02, 0.07), 0.07, 0.035);
  }
  // The end of the upper floor: a rubble wall, cut clean, with the store dark behind it.
  stone.within((a, h, d) => [WIDE + d, h, UNDER - a]);
  courses(stone, roll, '#7c6a56', 0, UNDER, 0, UP - 0.22, { rows: 6, length: 0.62, raise: 0.05, rough: 0.05, fine: 0.7, spread: 0.15, ground: '#1a1412' });
}

const BOARDS = ['#7d5a3c', '#8b6645', '#72513a', '#94704c'];
/** The upper floor is boards on round beams, laid by somebody who had to use every length he had. */
function upperFloor(wood, roll) {
  for (let z = 0; z < EDGE - 0.02;) {
    const deep = roll(0.24, 0.36);
    const end = EDGE - z - deep < 0.16 ? EDGE : z + deep;
    for (let x = 0; x < WIDE;) {
      const long = roll(2.2, 5);
      const stop = WIDE - x - long < 1.2 ? WIDE : x + long;
      const wallShade = 0.62 + 0.38 * step(0, 1.2, min(z + 0.1, (x + stop) / 2));
      wood.slab(new THREE.Color(BOARDS[Math.floor(roll(0, 4))]).multiplyScalar(wallShade * roll(0.88, 1.08)).getStyle(), x + 0.008, UP - 0.07, z + 0.008, stop - 0.008, UP + roll(-0.006, 0.006), end - 0.008, 'wood', 0.012);
      if (wood.detail > 0.5) for (const nail of [x + 0.09, stop - 0.09]) wood.ball(T.iron, 0.016, [nail, UP + 0.004, (z + end) / 2], [1, 0.4, 1]);
      x = stop;
    }
    z = end;
  }
  // Beams run out under the edge, on a plate that sits on the wall below.
  wood.slab(T.walnutDark, 0, UP - 0.38, UNDER - 0.42, WIDE, UP - 0.2, UNDER + 0.1, 'wood', 0.03);
  for (let x = 0.4; x < WIDE; x += 0.92) if (x < STAIR.x0 - 0.2 || x > STAIR.x1 + 0.2) wood.tube(T.olive, 0.085, 0.095, 1.2, [x, UP - 0.15, EDGE - 0.1], [PI / 2, 0, 0], 'wood');
  for (const [x0, x1] of [[0, STAIR.x0 - 0.2], [STAIR.x1 + 0.2, WIDE]]) wood.slab('#6d5540', x0, UP - 0.34, EDGE, x1, UP - 0.17, UNDER + 0.02, 'plain', 0.02);
  for (const [x0, x1] of [[0, STAIR.x0 - 0.05], [STAIR.x1 + 0.05, WIDE]]) {
    wood.slab(T.cedar, x0, UP - 0.09, EDGE - 0.03, x1, UP + 0.05, EDGE + 0.13, 'wood', 0.03);
    // A rail, low enough to see over.
    const count = Math.round((x1 - x0) / 1.25);
    for (let k = 0; k <= count; k++) wood.tube(T.walnut, 0.032, 0.04, 0.5, [x0 + 0.08 + (x1 - x0 - 0.16) * k / count, UP + 0.28, EDGE + 0.05], undefined, 'wood');
    wood.rod(T.walnut, [x0 + 0.04, UP + 0.53, EDGE + 0.05], [x1 - 0.04, UP + 0.51, EDGE + 0.05], 0.04);
  }
}

/** Nine steps, dished by use, between two low cheeks. */
function stair({ stone }, roll) {
  stone.within(plain);
  const count = 9;
  const [run, rise] = [(STAIR.z1 - EDGE) / count, UP / count];
  const [x0, x1] = [STAIR.x0 + 0.02, STAIR.x1 - 0.02];
  for (let k = 0; k < count; k++) {
    const y = UP - rise * k - 0.02;
    const [z0, z1] = [EDGE + run * k, EDGE + run * (k + 1) + 0.03];
    const tint = times('#99836a', roll(0.88, 1.06));
    const dish = u => 0.045 * sin(u * PI) ** 2;
    stone.sheet(u => mix(tint, '#c2aa86', 0.4 * sin(u * PI) ** 2), 10, 1, (u, v) => [x0 + (x1 - x0) * u, y - dish(u), z1 - (z1 - z0) * v]);
    stone.sheet((u, v) => times(tint, 0.45 + v * 0.3), 10, 1, (u, v) => [x0 + (x1 - x0) * u, y - rise - 0.05 + (rise + 0.05 - dish(u)) * v, z1]);
  }
  for (const x of [STAIR.x0 - 0.2, STAIR.x1]) {
    const top = z => UP * (STAIR.z1 - z) / (STAIR.z1 - EDGE);
    for (let row = 0; row < 5; row++) {
      const [low, high] = [row * UP / 5, (row + 1) * UP / 5];
      const reach = h => STAIR.z1 - h / UP * (STAIR.z1 - EDGE);
      stone.face(times('#8b765f', roll(0.8, 1.1)), [x + 0.2, low + 0.012, reach(low)], [x + 0.2, low + 0.012, EDGE], [x + 0.2, high - 0.012, EDGE], [x + 0.2, high - 0.012, reach(high)]);
    }
    for (let k = 0; k < 5; k++) {
      const [z0, z1] = [EDGE + k * 0.57, EDGE + (k + 1) * 0.57 - 0.02];
      stone.face(times('#a99272', roll(0.85, 1.05)), [x - 0.02, top(z1) + 0.13, z1], [x + 0.22, top(z1) + 0.13, z1], [x + 0.22, top(z0) + 0.13, z0], [x - 0.02, top(z0) + 0.13, z0]);
      stone.face(times('#8b765f', roll(0.8, 0.95)), [x + 0.22, top(z1) - 0.05, z1], [x + 0.22, top(z0) - 0.05, z0], [x + 0.22, top(z0) + 0.13, z0], [x + 0.22, top(z1) + 0.13, z1]);
      stone.face(times('#8b765f', 0.8), [x - 0.02, top(z1) - 0.05, z1], [x + 0.22, top(z1) - 0.05, z1], [x + 0.22, top(z1) + 0.13, z1], [x - 0.02, top(z1) + 0.13, z1]);
    }
    stone.block('#a48c6c', x - 0.04, 0, STAIR.z1 - 0.12, x + 0.24, 0.32, STAIR.z1 + 0.12, 0.03);
  }
}

/* ----------------------------------------------------------------- furniture */

/** Twigs or poles tied into a ladder, standing at its foot. */
function ladder(wood, long) {
  for (const s of [-0.24, 0.24]) wood.rod(T.cedarLight, [s, 0, 0], [s * 0.86, long, 0], 0.036);
  for (let y = 0.28; y < long - 0.1; y += 0.3) { wood.rod(T.cedar, [-0.25, y, 0.02], [0.25, y, 0.02], 0.022); for (const s of [-0.23, 0.23]) wood.ring(T.rope, 0.045, 0.012, [s, y, 0], [PI / 2, 0, 0]); }
}

function stool(wood, x, z, tint) {
  wood.turned(tint, [[0, 0.33], [0.19, 0.33], [0.21, 0.35], [0.2, 0.4], [0, 0.4]], [x, UP, z], { band: 'wood', crisp: true });
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + x; wood.rod(T.walnutDark, [x + cos(a) * 0.12, UP + 0.34, z + sin(a) * 0.12], [x + cos(a) * 0.2, UP, z + sin(a) * 0.2], 0.022); }
}
const bowl = (part, tint, r, at) => part.turned(tint, [[0, 0], [r * 0.5, 0], [r, r * 0.5], [r * 1.06, r * 0.56], [r * 0.9, r * 0.5], [0, r * 0.12]], at, { crisp: true });
const loaf = (part, at, r = 0.12) => part.ball('#b07a3e', r, at, [1, 0.42, 1], 'clay');

/** A small clay lamp with a spout. Its flame is drawn apart, because it moves. */
function clayLamp(part, [x, y, z], turn = 0, r = 0.11) {
  part.nest([x, y, z], [0, turn, 0], 1, () => {
    part.turned(T.clayPale, [[0, 0], [r * 0.6, 0], [r, r * 0.42], [r * 0.82, r * 0.74], [r * 0.3, r * 0.66], [0, r * 0.6]], [0, 0, 0], { crisp: true });
    part.limb(T.clayPale, [[0, r * 0.4, r * 0.6], [0, r * 0.5, r * 1.2], [0, r * 0.66, r * 1.6]], t => r * (0.42 - t * 0.16), { rings: 5 });
  });
}

function upperRoom(wood, roll) {
  // The table where they have eaten together, and hardly touched anything tonight.
  const { x0, z0, x1, z1, high } = TABLE;
  const y = UP + high;
  for (let k = 0; k < 4; k++) wood.slab(BOARDS[k], x0, y - 0.08, z0 + 0.3 * k + 0.006, x1, y - roll(0, 0.008), z0 + 0.3 * (k + 1) - 0.006, 'wood', 0.018);
  for (const x of [x0 + 0.35, x1 - 0.35]) { for (const z of [z0 + 0.18, z1 - 0.18]) wood.tube(T.walnutDark, 0.05, 0.065, high - 0.08, [x, UP + (high - 0.08) / 2, z], undefined, 'wood'); wood.slab(T.walnutDark, x - 0.04, UP + 0.14, z0 + 0.2, x + 0.04, UP + 0.22, z1 - 0.2); }
  wood.cloth('#8a5a3a', 1.05, 1.24, [6.7, y + 0.012, z0 - 0.02], [-PI / 2, 0, PI], { folds: 1, deep: 0.004, ragged: 0.02, seed: 3 });
  for (const [x, z, r] of [[5.4, 3.4, 0.13], [6.1, 3.95, 0.12], [7.3, 3.36, 0.12], [8.05, 3.9, 0.13], [5.7, 4.1, 0.1]]) bowl(wood, roll() < 0.5 ? T.clay : T.clayPale, r, [x, y, z]);
  for (const at of [[6.55, y + 0.05, 3.5], [6.78, y + 0.05, 3.62], [6.62, y + 0.13, 3.58]]) loaf(wood, at);
  for (const [x, z] of [[5.25, 3.8], [6.3, 3.35], [7.62, 3.98], [7.85, 3.4]]) wood.turned(T.clayDark, [[0, 0], [0.045, 0], [0.055, 0.1], [0.045, 0.1], [0.035, 0.02]], [x, y, z], { crisp: true });
  jar(wood, T.clay, 0.12, [7.05, y, 4.02], { band: T.clayDark });
  for (const n of SITTING) { const [x, z] = FRIEND_SPOTS[n]; stool(wood, x, z, BOARDS[n % 4]); }
  // Mats under the table and by the walls, and beds rolled up for the day.
  const mat = (tint, line, x, z, wide, deep, turn = 0) => {
    wood.block(tint, wide, 0.018, deep, [x, UP + 0.012, z], [0, turn, 0], 'weave', 0.006);
    for (const s of [-1, 1]) for (const k of [0.36, 0.43]) wood.block(line, 0.05, 0.02, deep * 0.99, [x + cos(turn) * s * wide * k, UP + 0.014, z - sin(turn) * s * wide * k], [0, turn, 0], 'weave', 0.004);
  };
  mat('#7a3b2c', '#c99a55', 6.7, 3.7, 5.2, 2.9, 0.02);
  mat('#4a5a63', '#a89468', 1.9, 5.7, 1.7, 1, 0.12);
  mat('#8a7044', '#5a3a24', 12.4, 5.1, 1.5, 0.95, -0.1);
  for (const [x, z, tint] of [[3.45, 0.32, '#8d7d64'], [3.95, 0.3, '#6b4a3a'], [3.7, 0.3, '#7d8276']]) wood.tube(tint, 0.13, 0.13, 0.62, [x, UP + (x === 3.7 ? 0.36 : 0.13), z], [PI / 2, 0, 0], 'weave');
  // Water jars, a basket of figs, a chest of cloaks.
  amphora(wood, T.clay, 0.2, [6.35, UP, 0.34], [0, 0.4, 0], T.clayPale);
  amphora(wood, T.clayPale, 0.17, [6.78, UP, 0.3], [0, 1.2, 0.05]);
  jar(wood, T.clayDark, 0.2, [9.35, UP, 0.32], { lid: T.walnut });
  basket(wood, T.rope, 0.24, 0.26, [9.9, UP, 0.34]);
  for (let k = 0; k < 9; k++) wood.ball(k % 3 ? '#6a4030' : '#8a5a3a', 0.055, [9.9 + cos(k * 2.4) * 0.045 * (k % 4), UP + 0.25, 0.34 + sin(k * 2.4) * 0.045 * (k % 4)]);
  wood.slab(T.walnutDark, 0.1, UP, 5.9, 0.62, UP + 0.42, 6.85); wood.slab(T.walnut, 0.07, UP + 0.42, 5.86, 0.66, UP + 0.5, 6.89);
  for (const z of [6.1, 6.65]) wood.slab(T.iron, 0.06, UP + 0.02, z - 0.03, 0.67, UP + 0.51, z + 0.03, 'plain', 0.008);
  wood.block('#6d5a48', 0.42, 0.09, 0.5, [0.36, UP + 0.54, 6.3], [0, 0.1, 0], 'weave', 0.03); wood.block('#7c3f34', 0.38, 0.07, 0.44, [0.37, UP + 0.61, 6.32], [0, -0.12, 0], 'weave', 0.03);
  // Cloaks on pegs, one for each of the friends who will not go out tonight.
  wood.slab(T.walnut, 12.2 - 0.32, UP + 1.52, 0.03, 13.75, UP + 1.6, 0.1);
  [['#6a4c39', 12.15], ['#54606a', 12.62], ['#7f6a4a', 13.1], ['#5d3a34', 13.55]].forEach(([tint, x], n) => { wood.tube(T.walnutDark, 0.018, 0.022, 0.14, [x, UP + 1.53, 0.14], [PI / 2, 0, 0], 'wood'); wood.cloth(tint, 0.44, 0.92 + (n % 2) * 0.14, [x, UP + 1.54, 0.12], undefined, { folds: 3, seed: n + 3, deep: 0.05, ragged: 0.06 }); });
  // The wall that knows the knocks has a cloth over it. Only somebody standing there can lift it.
  wood.rod(T.walnut, [0.13, UP + 1.98, 4.72], [0.13, UP + 1.98, 2.48], 0.026);
  wood.cloth('#77472f', 1.5, 1.3, [0.12, UP + 1.98, 3.86], [0, PI / 2, 0], { folds: 6, seed: 9, deep: 0.045, ragged: 0.05 });
  for (const z of [2.62, 2.78, 2.95]) wood.rod('#efe3c8', [0.055, UP + 1.45, z], [0.055, UP + 1.6, z + 0.03], 0.009);
  wood.rod('#efe3c8', [0.055, UP + 1.2, 2.55], [0.055, UP + 1.22, 3.05], 0.008);
  // A shelf over the bed rolls.
  wood.slab(T.walnut, 3.05, UP + 1.3, 0.02, 3.98, UP + 1.36, 0.28);
  for (const x of [3.15, 3.88]) wood.rod(T.walnutDark, [x, UP + 1.06, 0.05], [x, UP + 1.3, 0.24], 0.018);
  jar(wood, T.clayPale, 0.09, [3.25, UP + 1.36, 0.15]); jar(wood, T.clay, 0.11, [3.52, UP + 1.36, 0.15], { lid: T.clayDark }); bowl(wood, T.clayDark, 0.1, [3.8, UP + 1.36, 0.15]);
}

/** The frame of the roof over the ladder, which is all of the roof that is left in the picture. */
function roof(wood) {
  const { x0, x1, z0, z1, y } = HATCH;
  for (const x of [x0 - 0.12, x1 + 0.12]) wood.rod(T.olive, [x, y, -0.3], [x, y, z1 + 0.42], 0.085);
  for (const z of [z0 - 0.09, z1 + 0.09]) wood.slab(T.walnut, x0 - 0.12, y + 0.02, z - 0.07, x1 + 0.12, y + 0.14, z + 0.07);
  for (let k = 0; k < 5; k++) wood.slab(k % 2 ? T.olive : T.walnutDark, x0 - 0.02, y + 0.04, 0.02 + k * 0.255, x1 + 0.02, y + 0.1, 0.25 + k * 0.255);
  for (const [x, z] of [[x0 - 0.12, z1 + 0.3], [x1 + 0.12, z1 + 0.3]]) wood.tube(T.walnut, 0.05, 0.065, y - UP, [x, (y + UP) / 2, z], undefined, 'wood');
  // The beam that the lamp hangs from.
  wood.rod(T.olive, [LAMPS.up[0], UP + TALL + 0.02, -0.3], [LAMPS.up[0], UP + TALL + 0.02, 4.1], 0.08);
}

function lowerRoom(wood, roll) {
  // Along the back wall: shelves, tools on pegs, sacks of grain and the week's oil.
  const z = UNDER;
  for (const [y, x0, x1] of [[1.22, 0.7, 3.5], [0.72, 0.9, 3.2]]) { wood.slab(T.walnut, x0, y, z + 0.02, x1, y + 0.05, z + 0.24); for (const x of [x0 + 0.2, x1 - 0.2]) wood.rod(T.walnutDark, [x, y - 0.2, z + 0.04], [x, y, z + 0.2], 0.018); }
  for (let k = 0; k < 7; k++) (k % 3 ? jar : bowl)(wood, [T.clay, T.clayPale, T.clayDark][k % 3], roll(0.085, 0.12), [0.95 + k * 0.38, 1.27, z + 0.13], ...(k % 3 ? [{ lid: k % 2 ? T.walnut : undefined }] : []));
  for (let k = 0; k < 5; k++) jar(wood, [T.clayPale, T.clay][k % 2], roll(0.09, 0.12), [1.15 + k * 0.46, 0.77, z + 0.13], { band: k % 2 ? T.clayDark : undefined });
  wood.slab(T.walnut, 4.1, 1.52, z + 0.02, 7.4, 1.6, z + 0.09);
  // Rope coils, a saw, a mallet and a sickle.
  for (const [x, r] of [[4.4, 0.16], [4.85, 0.13]]) for (let k = 0; k < 4; k++) wood.ring(T.rope, r - k * 0.012, 0.022, [x, 1.36 - k * 0.012, z + 0.09 + k * 0.022], [0.1, 0, k]);
  wood.rod(T.cedarLight, [5.35, 1.5, z + 0.1], [5.4, 0.86, z + 0.12], 0.024); wood.block(T.walnut, 0.3, 0.15, 0.15, [5.41, 0.88, z + 0.13], [0, 0, 0.05]);
  wood.block(T.iron, 0.09, 0.62, 0.012, [5.85, 1.12, z + 0.08], [0, 0, 0.08], 'plain'); wood.block(T.cedar, 0.13, 0.16, 0.05, [5.88, 1.45, z + 0.09], [0, 0, 0.08]);
  wood.limb(T.iron, [[6.25, 1.5, z + 0.09], [6.27, 1.2, z + 0.09], [6.42, 0.98, z + 0.09], [6.62, 1.05, z + 0.09]], t => 0.022 * (1 - t * 0.7), { rings: 12 });
  // Strings of garlic and onions.
  for (const [x, tint] of [[6.9, '#e0d3b6'], [7.12, '#a8623a']]) for (let k = 0; k < 7; k++) wood.ball(tint, 0.052, [x + (k % 2 ? 0.04 : -0.04), 1.46 - k * 0.085, z + 0.1]);
  // Beside the street door: the lamp's niche shelf, brooms, and a manger with straw.
  wood.slab(T.walnut, 0.02, LAMPS.niche[1] - 0.06, LAMPS.niche[2] - 0.22, 0.3, LAMPS.niche[1] - 0.01, LAMPS.niche[2] + 0.22);
  wood.rod(T.cedarLight, [0.08, 1.35, 10.72], [0.26, 0.25, 10.8], 0.018); for (let k = 0; k < 7; k++) wood.rod(T.grain, [0.24 + k * 0.004, 0.36, 10.76 + k * 0.012], [0.24 + (k % 3) * 0.05, 0.02, 10.66 + k * 0.045], 0.011);
  // The jars that wait by the back door.
  for (const [x, zz, r, tint] of [[9.46, 8.25, 0.24, T.clay], [9.52, 8.75, 0.21, T.clayPale], [9.44, 9.16, 0.19, T.clayDark]]) amphora(wood, tint, r * 0.82, [x, 0, zz], [0, x * 3, 0], roll() < 0.6 ? T.clayPale : undefined);
  // Sacks and baskets in the corner that nobody walks through, beyond the stair.
  sack(wood, T.linen, 0.24, [13.55, 0, 8.25]); sack(wood, '#a8906c', 0.22, [13.05, 0, 8.18], { open: T.grain }); basket(wood, T.rope, 0.22, 0.24, [12.55, 0, 8.16]);
  for (let k = 0; k < 6; k++) wood.ball('#8a5a34', 0.06, [12.55 + cos(k * 2) * 0.09, 0.24, 8.16 + sin(k * 2) * 0.09]);
}

/** Straw, dust and chips where people have been working. */
function litter(wood, roll) {
  const count = wood.detail < 0.5 ? 40 : 130;
  for (let k = 0; k < count; k++) { const [x, z, a] = [roll(0.3, 13.7), roll(8.3, 16.8), roll(0, TAU)]; wood.rod(k % 3 ? '#a98a4c' : '#7a5f38', [x, 0.012, z], [x + cos(a) * roll(0.06, 0.2), 0.016, z + sin(a) * roll(0.06, 0.2)], 0.006); }
}

/** Where the lane outside stands: far off to one side, so that neither ever shows behind the other. */
export const LANE = { x: -60, z: 8 };
/** The same house from the lane, for the last words of the night. Its door is shut and nobody is there. */
export function buildLane() {
  return once('gp-lane', () => {
    const [lime, stone] = [mason(1, (x, y) => 0.5 + 0.5 * step(-0.05, 0.9, y)), mason(1, () => 1)];
    const wood = carver({ detail: 0.72 });
    const roll = dice(33);
    const long = 20;
    const side = (a, h, d) => [LANE.x + d, h, LANE.z + long / 2 - a];
    const door = [long / 2 - 0.9, long / 2 + 0.9];
    const holes = [[2.2, 3, 2.3, 3.2], [6, 6.8, 2.3, 3.2], [13.4, 14.2, 2.3, 3.2], [17, 17.8, 2.3, 3.2]];
    lime.within(side);
    wall(lime, 3, '#a9b4cc', long, 4.4, [holes[0], holes[1], [...door, 0, STREET.high], holes[2], holes[3]]);
    reveal(lime, '#8f9ab4', ...door, 0, STREET.high, 0.3);
    stone.within(side);
    cutTop(stone, roll, long, 4.4);
    for (const [a, turn] of [[door[0], -1], [door[1], 1]]) for (let k = 0; k < 6; k++) { const wide = k % 2 ? 0.2 : 0.3; stone.block(times('#7d879f', roll(0.8, 1.1)), min(a, a + turn * wide), STREET.high * k / 6 + 0.006, -0.05, max(a, a + turn * wide), STREET.high * (k + 1) / 6 - 0.006, 0.1, 0.025); }
    stone.block('#8a94ac', door[0] - 0.4, STREET.high, -0.05, door[1] + 0.4, STREET.high + 0.28, 0.13, 0.035);
    stone.block('#6d768c', door[0] - 0.2, 0, 0, door[1] + 0.2, 0.09, 0.42, 0.03);
    for (let a = 0; a < long;) { const wide = roll(0.3, 0.7); if (a + wide < door[0] - 0.05 || a > door[1] + 0.05) stone.block(times('#59627a', roll(0.75, 1.15)), a + 0.012, 0, -0.06, a + wide - 0.012, roll(0.2, 0.34), roll(0.06, 0.12), 0.04); a += wide; }
    stone.within((a, h, d) => [LANE.x + a, h, LANE.z + d]);
    stone.face('#10131c', [0, -0.05, 10], [9, -0.05, 10], [9, -0.05, -10], [0, -0.05, -10]);
    for (let z = -10; z < 10; z += 0.72) for (let x = 0; x < 9;) { const wide = roll(0.45, 1.1); stone.block(times('#57617a', roll(0.7, 1.15) * (1 - step(3.4, 7.5, x) * 0.86)), x + 0.02, -0.16, z + 0.02, x + wide - 0.02, roll(-0.03, 0.02), z + 0.7, 0.045); x += wide; }
    wood.frame(LANE.x - 0.12, 0.09, LANE.z + 0.9, PI / 2);
    plankDoor(wood, 1.8, STREET.high - 0.1, { boards: 6, tint: '#6d5a4c' });
    wood.ring(T.iron, 0.09, 0.02, [1.5, 1.02, 0.09]);
    for (const [a0, a1, foot, top] of holes) { wood.frame(LANE.x - 0.04, foot, LANE.z + long / 2 - a0, PI / 2); plankDoor(wood, a1 - a0, top - foot, { boards: 4, tint: '#5f5048', straps: [0.22, 0.78] }); }
    wood.frame();
    amphora(wood, '#7d6a5c', 0.24, [LANE.x + 0.45, 0, LANE.z + 2.1], [0, 1, 0]); jar(wood, '#6d5c52', 0.24, [LANE.x + 0.5, 0, LANE.z + 2.75]); basket(wood, '#7d7364', 0.26, 0.24, [LANE.x + 0.45, 0, LANE.z - 1.9]);
    return [lime.geometry(), stone.geometry(), wood.geometry()];
  });
}

/** What stands on this game's own table and pillar downstairs, built for the places the host gives. */
export function buildRoom(detail, [pillar, table]) {
  const stone = mason(detail < 0.5 ? 0.45 : 1, () => 1);
  const wood = carver({ detail });
  const roll = dice(Math.round(pillar[0] * 100 + table[1] * 10));
  if (pillar) {
    const [x, z, wide] = pillar;
    const half = wide / 2;
    stone.within((a, h, d) => [x + a, h, z + d]);
    stone.block('#7a6853', -half, 0, -half, half, 0.24, half, 0.04);
    for (let k = 0; k < 5; k++) { const w = half - 0.07 + roll(-0.015, 0.015); stone.block(times('#a08a6d', roll(0.82, 1.1)), -w, 0.25 + k * 0.36, -w, w, 0.25 + (k + 1) * 0.36 - 0.014, w, 0.045); }
    stone.block(times('#8d785d', 0.9), -half + 0.02, 2.05, -half + 0.02, half - 0.02, 2.19, half - 0.02, 0.04);
    // Where it is cut there is rubble inside it.
    for (let k = 0; k < 7; k++) { const [a, d] = [roll(-0.25, 0.15), roll(-0.25, 0.15)]; stone.block(times('#6d5b48', roll(0.7, 1.1)), a, 2.15, d, a + 0.16, 2.21 + roll(0, 0.05), d + 0.16, 0.04); }
    wood.ring(T.iron, 0.07, 0.016, [x + half - 0.03, 1.3, z], [0, PI / 2, 0]);
    for (let k = 0; k < 3; k++) wood.ring(T.rope, 0.15 - k * 0.012, 0.02, [x + half - 0.02 + k * 0.02, 1.13, z + 0.02], [0, PI / 2, 0]);
  }
  if (table) {
    const [x, z, wide, deep] = table;
    const [w, d] = [wide / 2, deep / 2];
    const across = wide > deep;
    for (let k = 0; k < 3; k++) { const [a, b] = [-1 + k * 2 / 3, -1 + (k + 1) * 2 / 3]; wood.slab(BOARDS[k], x + (across ? -w : a * w) + 0.005, 0.62, z + (across ? a * d : -d) + 0.005, x + (across ? w : b * w) - 0.005, 0.7, z + (across ? b * d : d) - 0.005, 'wood', 0.018); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) wood.tube(T.walnutDark, 0.05, 0.06, 0.62, [x + sx * (w - 0.12), 0.31, z + sz * (d - 0.12)], undefined, 'wood');
    const on = (a, b) => (across ? [x + a, 0.7, z + b] : [x + b, 0.7, z + a]);
    basket(wood, T.rope, 0.2, 0.16, on(-0.55, 0));
    for (let k = 0; k < 7; k++) { const [px, , pz] = on(-0.55, 0); wood.ball(k % 2 ? '#7c8a4a' : '#5b6a3a', 0.045, [px + cos(k * 2.4) * 0.09, 0.86, pz + sin(k * 2.4) * 0.09]); }
    jar(wood, T.clay, 0.13, on(0.05, -0.12), { band: T.clayPale }); bowl(wood, T.clayPale, 0.14, on(0.45, 0.14)); wood.block(T.walnut, 0.34, 0.05, 0.2, on(0.62, -0.2).with(1, 0.725), [0, 0.3, 0]);
  }
  return [stone.geometry(), wood.geometry([], 0.02)];
}

/* -------------------------------------------------------------- moving pieces */

/** Planks on two ledges with iron nails, hung on its left edge and facing +z. */
function plankDoor(wood, wide, high, { boards = 5, tint = T.walnut, straps = [0.2, 0.52, 0.84], roll = dice(5) } = {}) {
  for (let k = 0; k < boards; k++) wood.slab(new THREE.Color(tint).multiplyScalar(roll(0.8, 1.15)).getStyle(), wide * k / boards + 0.006, 0.02, -0.05, wide * (k + 1) / boards - 0.006, high - roll(0, 0.025), 0.03, 'wood', 0.014);
  for (const part of straps) {
    wood.slab(T.iron, 0.02, high * part - 0.045, 0.02, wide - 0.05, high * part + 0.045, 0.055, 'plain', 0.012);
    for (let k = 0; k < boards; k++) wood.ball(T.brass, 0.026, [wide * (k + 0.5) / boards, high * part, 0.058], [1, 1, 0.6]);
  }
}
/** The beam, lying along z about its own middle. Rope loops show where hands go. */
function beamPiece(wood) {
  const [long, half] = [BEAM.length / 2, BEAM.thick / 2 - 0.01];
  wood.add(new THREE.BoxGeometry(half * 2, half * 2, long * 2, 2, 2, 24), '#dcae76', undefined, undefined, 'wood');
  wood.slab('#f3d6a6', -half - 0.006, -half - 0.006, -long - 0.01, half + 0.006, half + 0.006, -long + 0.03, 'wood', 0.02);
  wood.slab('#f3d6a6', -half - 0.006, -half - 0.006, long - 0.03, half + 0.006, half + 0.006, long + 0.01, 'wood', 0.02);
  for (const z of [-2.55, 2.55, -1.3, 1.3]) { wood.slab(T.iron, -half - 0.018, -half - 0.018, z - 0.05, half + 0.018, half + 0.018, z + 0.05, 'plain', 0.014); for (const x of [-0.08, 0.08]) wood.ball(T.brass, 0.022, [x, half + 0.02, z], [1, 0.6, 1]); }
  for (const z of [-2.3, -0.77, 0, 0.77, 2.3]) for (const k of [-0.035, 0, 0.035]) wood.ring(T.rope, half * 1.3, 0.021, [0, 0, z + k], undefined);
  // Knots and adze marks.
  const roll = dice(12);
  for (let k = 0; k < 14; k++) wood.ball('#6b4428', roll(0.02, 0.045), [half * roll(-0.7, 0.7), half + 0.001, roll(-long + 0.3, long - 0.3)], [1, 0.12, 1.7]);
}

/** Everything that is the same in every game. `close` thins it out for phones. */
export function buildHouse(close) {
  return once(`gp-house ${close}`, () => {
    const detail = close ? 0.45 : 1;
    const crew = { lime: mason(detail, shade), stone: mason(detail, shade) };
    const wood = carver({ detail: close ? 0.32 : 0.72, room: 65536 });
    const roll = dice(71);
    shell(crew, roll);
    lowerFloor(crew, roll);
    terrace(crew, roll);
    stair(crew, roll);
    upperFloor(wood, roll);
    upperRoom(wood, roll);
    roof(wood);
    lowerRoom(wood, roll);
    litter(wood, roll);
    clayLamp(wood, LAMPS.niche.with(1, LAMPS.niche[1] - 0.01), PI / 2);
    for (const [x, y, z] of [LAMPS.up, LAMPS.down]) {
      // A hanging lamp: a clay bowl in three cords.
      clayLamp(wood, [x, y - 0.12, z], 0.5, 0.16);
      for (let k = 0; k < 3; k++) wood.rod(T.rope, [x + cos(k * 2.1) * 0.14, y - 0.04, z + sin(k * 2.1) * 0.14], [x, y + 0.36, z], 0.009);
      wood.rod(T.rope, [x, y + 0.36, z], [x, y === LAMPS.up[1] ? UP + TALL - 0.04 : y + 0.95, z], 0.011);
    }
    // Hooks for the beam, over the door and across it.
    for (const z of [10.85, 14.15]) for (const [y, out] of [[1.02, 0.42], [2.36, 0.4]]) { wood.slab(T.iron, 0.02, y - 0.24, z - 0.05, out, y - 0.18, z + 0.05, 'plain', 0.014); wood.slab(T.iron, out - 0.045, y - 0.24, z - 0.05, out + 0.01, y + 0.02, z + 0.05, 'plain', 0.014); wood.slab(T.iron, 0.02, y - 0.34, z - 0.06, 0.06, y + 0.12, z + 0.06, 'plain', 0.012); }
    // Boards for the chalk.
    const { z0, z1, low, high } = CHALK;
    for (let k = 0; k < 4; k++) wood.slab(['#3d2a1e', '#443024', '#38261b', '#412d20'][k], 0.02, low + (high - low) * k / 4 + 0.004, z0, 0.085, low + (high - low) * (k + 1) / 4 - 0.004, z1, 'wood', 0.01);
    // Brackets of the back door, and window frames.
    for (const s of [-1, 1]) wood.slab(T.iron, BACK.x + s * 0.68 - 0.04, 0.82, UNDER + 0.06, BACK.x + s * 0.68 + 0.04, 1.02, UNDER + 0.2, 'plain', 0.012);
    for (const x of WINDOWS) {
      for (const s of [-1, 1]) wood.slab(T.walnutDark, x + s * WINDOW.half - 0.05, UP + WINDOW.foot - 0.03, -0.05, x + s * WINDOW.half + 0.05, UP + WINDOW.top + 0.03, 0.05);
      wood.slab(T.walnutDark, x - WINDOW.half - 0.12, UP + WINDOW.foot - 0.09, -0.08, x + WINDOW.half + 0.12, UP + WINDOW.foot, 0.1); wood.slab(T.walnutDark, x - WINDOW.half - 0.1, UP + WINDOW.top, -0.05, x + WINDOW.half + 0.1, UP + WINDOW.top + 0.1, 0.08);
    }
    // The frame of the upstairs door.
    for (const x of [STAIR.x0 - 0.08, STAIR.x1 + 0.08]) wood.slab(T.walnut, x - 0.08, UP - 0.05, EDGE - 0.12, x + 0.08, UP + 1.78, EDGE + 0.06);
    wood.slab(T.walnut, STAIR.x0 - 0.24, UP + 1.72, EDGE - 0.14, STAIR.x1 + 0.24, UP + 1.88, EDGE + 0.08);
    const piece = draw => { const part = carver({ detail: close ? 0.32 : 0.72 }); draw(part); return part.geometry([], 0.015); };
    const bar = (long, thick) => piece(part => { part.slab(T.cedarLight, -long / 2, -thick, -thick * 0.7, long / 2, thick, thick * 0.7); for (const s of [-1, 1]) part.slab(T.iron, s * long * 0.42 - 0.03, -thick - 0.01, -thick * 0.7 - 0.01, s * long * 0.42 + 0.03, thick + 0.01, thick * 0.7 + 0.01, 'plain', 0.008); });
    return {
      lime: crew.lime.geometry(), stone: crew.stone.geometry(), wood: wood.geometry([], 0.015),
      street: piece(part => plankDoor(part, STREET.z1 - STREET.z0 - 0.04, STREET.high - 0.05, { boards: 6, tint: '#76502f' })),
      back: piece(part => plankDoor(part, BACK.half * 2 - 0.03, BACK.high - 0.03, { boards: 4, tint: '#6b5238', straps: [0.25, 0.75] })),
      stairLeaf: piece(part => plankDoor(part, 0.98, 1.68, { boards: 3, tint: '#84603c', straps: [0.2, 0.8] })),
      shutter: piece(part => plankDoor(part, WINDOW.half, WINDOW.top - WINDOW.foot - 0.02, { boards: 2, tint: '#7d5a3a', straps: [0.22, 0.78] })),
      hatch: piece(part => { const wide = HATCH.x1 - HATCH.x0; for (let k = 0; k < 4; k++) part.slab(BOARDS[k], wide * k / 4 + 0.006, 0, 0, wide * (k + 1) / 4 - 0.006, 0.07, HATCH.z1 - HATCH.z0); for (const z of [0.25, 0.95]) part.slab(T.iron, 0.03, 0.06, z - 0.04, wide - 0.03, 0.085, z + 0.04, 'plain', 0.01); part.ring(T.iron, 0.08, 0.016, [wide / 2, 0.09, 1.08], [PI / 2, 0, 0]); }),
      pin: piece(part => {
        part.slab(T.brass, -0.26, -0.035, -0.03, 0.26, 0.035, 0.036, 'plain', 0.008);
        part.ball(T.brass, 0.074, [-0.18, 0, 0.055], [1, 1, 0.78]);
      }),
      ladder: piece(part => ladder(part, 3.2)),
      beam: piece(beamPiece),
      backBar: bar(1.62, 0.075), windowBar: bar(1.22, 0.045), bolt: bar(1.5, 0.07),
    };
  });
}

/** The night outside, painted: sky for the windows on top, and the lane beyond the street door underneath. */
const night = () => drawing(512, 512, pen => {
  const roll = dice(8);
  const sky = pen.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#0f1d3d'); sky.addColorStop(1, '#3d5f92');
  pen.fillStyle = sky; pen.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 90; k++) { pen.fillStyle = `rgba(222,232,255,${roll(0.3, 1)})`; pen.beginPath(); pen.arc(roll(0, 512), roll(0, 190), roll(0.7, 2), 0, TAU); pen.fill(); }
  // Flat roofs across the lane, all dark. Nobody there is awake, or nobody wants to be seen.
  for (let x = -20; x < 512;) { const [wide, top] = [roll(50, 110), roll(165, 215)]; pen.fillStyle = `rgb(${[9, 14, 28].map(v => v * roll(0.8, 1.3))})`; pen.fillRect(x, top, wide, 100); x += wide - 4; }
  const lane = pen.createLinearGradient(0, 256, 0, 512);
  lane.addColorStop(0, '#0c1730'); lane.addColorStop(0.6, '#1c3157'); lane.addColorStop(1, '#4b6a9c');
  pen.fillStyle = lane; pen.fillRect(0, 256, 512, 256);
  for (let k = 0; k < 60; k++) { pen.strokeStyle = `rgba(8,14,30,${roll(0.2, 0.5)})`; pen.lineWidth = roll(1, 3); const y = 420 + roll(0, 92); pen.beginPath(); pen.moveTo(roll(0, 500), y); pen.lineTo(roll(0, 512), y + roll(-4, 4)); pen.stroke(); }
});
export function createNight() {
  const geometry = cards([
    ...WINDOWS.map((x, n) => [x - WINDOW.half, UP + WINDOW.foot, x + WINDOW.half, UP + WINDOW.top, -0.38, n * 0.22 + 0.02, 0.55, n * 0.22 + 0.24, 0.92]),
    [0, 0, STREET.z1 - STREET.z0, STREET.high, 0, 0.1, 0.02, 0.6, 0.48, (a, h) => [-0.4, h, STREET.z1 - a]],
  ]);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: once('gp-night', night) }));
}

/** A picture drawn by hand, for the chalk. `draw(pen, width, height)` runs again whenever the count changes. */
export function createChalk(document) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 400];
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const { z0, z1, low, high } = CHALK;
  const mesh = new THREE.Mesh(cards([[0, low, z1 - z0, high, 0, 0, 0, 1, 1, (a, h) => [0.095, h, z1 - a]]]), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, color: '#d9c9ae' }));
  let shown;
  // Handwriting that arrives late is written again.
  document.fonts?.load('600 40px "NC Hand"').then(() => { shown = undefined; }, () => {});
  return {
    mesh,
    show(tally) {
      if (shown === tally) return;
      shown = tally;
      chalkPeople(canvas.getContext('2d'), canvas.width, canvas.height, tally);
      texture.needsUpdate = true;
    },
  };
}
/** The doorpost: the five who were here first stand above a line, and under it one small chalk person for each friend let in. */
export function chalkPeople(pen, width, height, tally, before = 5) {
  const roll = dice(17);
  pen.clearRect(0, 0, width, height);
  Object.assign(pen, { strokeStyle: '#f6efe0', fillStyle: '#f6efe0', lineCap: 'round', lineJoin: 'round', textBaseline: 'alphabetic' });
  const unit = height / 400;
  // Chalk skips over the grain, so every stroke is drawn a few times, each a little off.
  const stroke = (points, wide) => {
    for (let pass = 0; pass < 3; pass++) {
      Object.assign(pen, { lineWidth: wide * unit * (1 - pass * 0.22), globalAlpha: 0.62 });
      pen.beginPath();
      points.forEach(([x, y], n) => pen[n ? 'lineTo' : 'moveTo']((x + roll(-2, 2)) * unit, (y + roll(-2, 2)) * unit));
      pen.stroke();
    }
    pen.globalAlpha = 1;
  };
  /** One person, `s` times the full height of about 200. */
  const person = (x, y, s, tall, wide) => {
    stroke(Array.from({ length: 13 }, (_, k) => [x + cos(k / 12 * TAU) * 19 * s, y + sin(k / 12 * TAU) * 20 * s]), wide);
    stroke([[x, y + 21 * s], [x + 1, y + 105 * tall * s]], wide);
    stroke([[x - 31 * s, y + 78 * s], [x, y + 46 * s], [x + 31 * s, y + 76 * s]], wide);
    stroke([[x - 25 * s, y + 176 * tall * s], [x + 1, y + 105 * tall * s], [x + 26 * s, y + 175 * tall * s]], wide);
  };
  const across = width / unit;
  const narrow = across < 760;
  const words = (text, x, y, size, align) => { Object.assign(pen, { font: `600 ${size * unit}px "NC Hand", Georgia, serif`, textAlign: align }); pen.fillText(text, x * unit, y * unit); };
  words('Here before you', across * 0.06, 76, narrow ? 44 : 54, 'left');
  for (let n = 0; n < before; n++) person(across * (narrow ? 0.62 : 0.58) + n * (narrow ? 42 : 58), 22, 0.46, 1, 5);
  stroke([[across * 0.05, 124], [across * 0.34, 118], [across * 0.7, 126], [across * 0.95, 120]], 9);
  words('Came in through this door', across / 2, 176, narrow ? 44 : 50, 'center');
  const gap = min(104, (across - 90) / max(1, tally));
  for (let n = 0; n < tally; n++) person(across / 2 + (n - (tally - 1) / 2) * gap + roll(-3, 3), 218 + roll(-3, 3), min(0.92, gap / 62), roll(0.95, 1.02), 8);
}

/** The materials that wear the house. The caller disposes them with the scene. */
export const createSkins = () => ({
  lime: skin('gp-lime', 512, 43, { cracks: 22, pits: 380, relief: 2, repeat: 1, look: limeLook }), stone: stoneSkin(), wood: wornMaterial().worn,
});

/** What comes over the wall at night: goats in three coats, and a fox. Each is a body, a neck and four legs. */
import * as THREE from '../../vendor/three.module.min.js';
import { once } from '../bethlehem-dossier/palace.mjs';
import { T, carver } from '../bethlehem-dossier/furniture.mjs';

const { PI, sin, cos, max, min, hypot } = Math;
const COATS = {
  grey: { coat: '#8a8f9b', dark: '#4a4d58', pale: '#b9bdc8' }, white: { coat: '#e9e5da', dark: '#b9b0a2', pale: '#fbf8f0' }, black: { coat: '#34343d', dark: '#17171c', pale: '#565763' },
  fox: { coat: '#c4632a', dark: '#2b1d1c', pale: '#f0e2cf' },
};
const PIVOTS = { goat: { neck: [0, 0.5, 0.2], legs: [[0.075, 0.36, 0.19], [-0.075, 0.36, 0.19], [0.075, 0.36, -0.2], [-0.075, 0.36, -0.2]] }, fox: { neck: [0, 0.33, 0.2], legs: [[0.05, 0.24, 0.17], [-0.05, 0.24, 0.17], [0.05, 0.24, -0.17], [-0.05, 0.24, -0.17]] } };

/** Hair that hangs in locks along a line, each a thin tapering tuft. */
function locks(p, tint, count, at, long, thick = 0.016) {
  for (let k = 0; k < count; k++) { const [[x, y, z], [dx, dy, dz]] = at(k / (count - 1), k); p.limb(tint, [[x, y, z], [x + dx * long * 0.5, y + dy * long * 0.5, z + dz * long * 0.5], [x + dx * long * 0.8, y + dy * long, z + dz * long]], t => thick * (1 - t * 0.85) + 0.002, { rings: 4, band: 'weave' }); }
}
const GOAT = {
  body(p, { coat, dark, pale }) {
    p.limb(coat, [[0, 0.46, -0.32], [0, 0.49, -0.22], [0, 0.47, 0], [0, 0.49, 0.18], [0, 0.52, 0.28]], t => 0.04 + 0.115 * sin(min(1, max(0.02, t * 1.02)) * PI) ** 0.45, { rings: 18, band: 'weave' });
    p.ball(pale, 0.12, [0, 0.4, -0.02], [0.86, 0.72, 1.6], 'weave');
    // A shaggy skirt along each flank and a dark ridge down the back.
    for (const s of [-1, 1]) locks(p, coat, 13, t => [[s * 0.115, 0.44, -0.27 + t * 0.52], [s * 0.18, -1, 0.05]], 0.17, 0.026);
    locks(p, dark, 14, t => [[0, 0.605 - 0.03 * sin(t * PI), -0.28 + t * 0.52], [0.25 * sin(t * 40), 0.3, -0.9]], 0.09, 0.02);
    p.limb(dark, [[0, 0.52, -0.33], [0, 0.6, -0.39], [0, 0.64, -0.36]], t => 0.034 * (1 - t) + 0.008, { rings: 5, band: 'weave' });
    p.ball(pale, 0.05, [0, 0.33, -0.2], [1, 0.9, 1]);
  },
  neck(p, { coat, dark, pale }) {
    p.limb(coat, [[0, -0.03, -0.04], [0, 0.1, 0.07], [0, 0.24, 0.13]], t => 0.1 - t * 0.04, { rings: 9, band: 'weave' });
    p.limb(coat, [[0, 0.3, 0.09], [0, 0.29, 0.18], [0, 0.22, 0.27], [0, 0.19, 0.31]], t => 0.068 * (1 - 0.45 * t) * (t > 0.95 ? 0.75 : 1), { rings: 11, band: 'weave' });
    p.ball(dark, 0.034, [0, 0.196, 0.31], [1, 0.7, 0.8]);
    p.limb(pale, [[0, 0.29, 0.155], [0, 0.265, 0.24], [0, 0.228, 0.3]], t => 0.03 - t * 0.008, { rings: 5, band: 'weave' });
    locks(p, dark, 6, t => [[-0.025 + t * 0.05, 0.17, 0.255], [0, -1, 0.12]], 0.15, 0.013);
    locks(p, coat, 7, t => [[-0.06 + t * 0.12, 0.04, 0.1], [0, -1, 0.1]], 0.14, 0.02);
    for (const s of [-1, 1]) {
      p.limb('#cdbf9f', [[s * 0.03, 0.345, 0.1], [s * 0.06, 0.47, 0.05], [s * 0.1, 0.54, -0.07], [s * 0.15, 0.5, -0.18]], t => 0.03 * (1 - t) + 0.005, { rings: 11 });
      for (let k = 1; k < 5; k++) p.ring('#8d7f64', 0.029 - k * 0.003, 0.005, [s * (0.03 + k * 0.012), 0.345 + k * 0.042, 0.1 - k * 0.014], [PI / 2 - 0.3, 0, 0]);
      p.ball(dark, 0.05, [s * 0.095, 0.27, 0.09], [1.35, 0.42, 0.62], 'weave', [0, 0, s * -0.55]);
      p.ball('#e8b944', 0.015, [s * 0.05, 0.285, 0.175]);
      p.block('#08080a', 0.006, 0.006, 0.02, [s * 0.063, 0.286, 0.178], undefined, 'plain', 0.001);
    }
    p.ring('#8a3a30', 0.082, 0.012, [0, 0.09, 0.06], [PI / 2 - 0.6, 0, 0]);
    p.turned(T.brass, [[0.03, -0.055], [0.034, -0.055], [0.02, -0.02], [0.012, 0]], [0, 0.03, 0.15], { crisp: true });
  },
  leg(p, { coat, dark }) {
    p.limb(coat, [[0, 0.03, 0], [0, -0.09, 0.008], [0, -0.19, -0.004], [0, -0.3, 0]], t => 0.052 * (1 - t * 0.62) + 0.006, { rings: 8, band: 'weave' });
    p.ball(dark, 0.024, [0, -0.18, 0.004]);
    p.tube('#121115', 0.021, 0.029, 0.055, [0, -0.332, 0.004]);
  },
};
const FOX = {
  body(p, { coat, pale }) {
    p.limb(coat, [[0, 0.31, -0.24], [0, 0.33, -0.14], [0, 0.31, 0.04], [0, 0.33, 0.2]], t => 0.03 + 0.066 * sin(min(1, max(0.03, t)) * PI) ** 0.4, { rings: 15, band: 'weave' });
    p.ball(pale, 0.062, [0, 0.275, 0.1], [0.85, 0.8, 1.7], 'weave');
    // The brush, carried low, with a white tip.
    p.limb(coat, [[0, 0.33, -0.23], [0, 0.31, -0.36], [0, 0.235, -0.48], [0, 0.22, -0.57]], t => 0.025 + 0.058 * sin(t * PI * 0.82) ** 1.2, { rings: 13, band: 'weave' });
    p.limb(pale, [[0, 0.222, -0.555], [0, 0.222, -0.6], [0, 0.24, -0.66]], t => 0.056 * (1 - t) + 0.003, { rings: 6, band: 'weave' });
  },
  neck(p, { coat, dark, pale }) {
    p.limb(coat, [[0, -0.02, -0.04], [0, 0.06, 0.05], [0, 0.13, 0.09]], t => 0.068 - t * 0.014, { rings: 7, band: 'weave' });
    p.limb(coat, [[0, 0.16, 0.05], [0, 0.155, 0.12], [0, 0.125, 0.2], [0, 0.112, 0.26]], t => 0.062 * (1 - t * 0.74), { rings: 10, band: 'weave' });
    p.ball('#0b090a', 0.014, [0, 0.12, 0.268]);
    for (const s of [-1, 1]) {
      p.ball(pale, 0.034, [s * 0.026, 0.108, 0.14], [0.8, 0.75, 1.4], 'weave');
      p.add(new THREE.ConeGeometry(0.036, 0.105, 7).scale(1, 1, 0.5), coat, [s * 0.044, 0.25, 0.055], [-0.1, 0, s * -0.16], 'weave');
      p.add(new THREE.ConeGeometry(0.022, 0.07, 6).scale(1, 1, 0.4), dark, [s * 0.043, 0.243, 0.069], [-0.1, 0, s * -0.16]);
      p.ball('#ffd75e', 0.011, [s * 0.034, 0.168, 0.128]);
    }
  },
  leg(p, { coat, dark }) {
    p.limb(coat, [[0, 0.02, 0], [0, -0.06, 0.006], [0, -0.12, -0.002]], t => 0.036 - t * 0.016, { rings: 6, band: 'weave' });
    p.limb(dark, [[0, -0.105, -0.002], [0, -0.17, 0], [0, -0.225, 0.004]], t => 0.021 - t * 0.005, { rings: 5, band: 'weave' });
    p.ball(dark, 0.02, [0, -0.225, 0.014], [0.9, 0.6, 1.4]);
  },
};

/** `kind` is goat or fox. `material` is the carved one every prop shares. The group faces +z. */
export function createBeast(kind, coat, material, { close = false } = {}) {
  const name = kind === 'fox' ? 'fox' : coat ?? 'grey';
  const parts = once(`beast ${kind} ${name} ${close}`, () => Object.fromEntries(['body', 'neck', 'leg'].map(part => {
    const p = carver({ detail: close ? 0.35 : 0.8 });
    (kind === 'fox' ? FOX : GOAT)[part](p, COATS[name]);
    return [part, p.geometry([], 0.09)];
  })));
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar((kind === 'fox' ? 1.55 : 1.5) * (close ? 1 : 1.12));
  group.add(inner);
  const mesh = (geometry, at) => { const made = new THREE.Mesh(geometry, material); made.castShadow = made.receiveShadow = true; made.position.set(...at); inner.add(made); return made; };
  const { neck: neckAt, legs: legsAt } = PIVOTS[kind];
  const body = mesh(parts.body, [0, 0, 0]);
  const neck = mesh(parts.neck, neckAt);
  const legs = legsAt.map(at => mesh(parts.leg, at));
  let stride = 0;
  let gait = 0;
  return {
    group,
    /** `speed` is how fast it moves over the ground. Standing goats crop the grass, and foxes watch. */
    update(speed, seconds, clock, still) {
      gait += (min(1, speed * 1.2) - gait) * (still ? 1 : 1 - Math.exp(-8 * seconds));
      stride = still ? 0.8 : stride + seconds * (6 + speed * 5);
      legs.forEach((leg, n) => { leg.rotation.x = 0.62 * gait * sin(stride + [0, PI, PI, 0][n]); });
      body.position.y = 0.02 * gait * Math.abs(cos(stride));
      const graze = kind === 'fox' ? 0.12 + 0.1 * sin(clock * 0.9) : 1.05 + 0.1 * sin(clock * 5) * max(0, sin(clock * 0.8)) - 0.7 * max(0, sin(clock * 0.45)) ** 6;
      neck.rotation.x = still ? 0.3 : graze * (1 - gait) + 0.06 * sin(stride * 2) * gait;
      neck.rotation.y = still ? 0 : (1 - gait) * (kind === 'fox' ? 0.6 * sin(clock * 0.6) : 0.1 * sin(clock * 1.1));
    },
  };
}
/** Where something is heading, eased, from where it was. */
export const speedOf = (from, x, z, seconds) => (seconds > 0 ? min(3, hypot(x - from.x, z - from.z) / seconds) : 0);

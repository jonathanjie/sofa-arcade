/** Clerks, the captain, and the things they carry. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { C, builder } from './kit.mjs';

const SKIN = ['#8a5a3c', '#b27b52', '#6d452f', '#c4906a'];
const solid = () => new THREE.MeshLambertMaterial({ vertexColors: true });

function buildClerk(look, material) {
  const b = builder();
  const robe = LOOKS[look].colour;
  b.tube(robe, 0.2, 0.4, 0.95, [0, 0.52, 0], undefined, 9);
  b.tube(C.cream, 0.29, 0.31, 0.1, [0, 0.58, 0], undefined, 9);
  b.tube(robe, 0.07, 0.1, 0.5, [-0.28, 0.76, 0.1], [-0.6, 0, -0.35]);
  b.tube(robe, 0.07, 0.1, 0.5, [0.28, 0.76, 0.1], [-0.6, 0, 0.35]);
  b.ball(SKIN[look % 4], 0.21, [0, 1.16, 0.02]);
  b.add(new THREE.SphereGeometry(0.245, 9, 5, 0, Math.PI * 2, 0, 1.45), C.cream, [0, 1.19, -0.03], [-0.25, 0, 0]);
  b.tube(robe, 0.245, 0.245, 0.07, [0, 1.24, -0.01], [-0.2, 0, 0], 10);
  return b.mesh(material);
}

function buildCaptain(material) {
  const b = builder();
  b.tube(C.red, 0.3, 0.62, 1.35, [0, 0.75, -0.08], undefined, 9);
  b.tube(C.ink, 0.27, 0.34, 0.7, [0, 1.05, 0.1], undefined, 9);
  b.tube(C.trim, 0.33, 0.33, 0.1, [0, 0.8, 0.08], undefined, 9);
  b.ball(SKIN[1], 0.24, [0, 1.6, 0.05]);
  b.add(new THREE.SphereGeometry(0.29, 10, 6, 0, Math.PI * 2, 0, 1.6), C.trim, [0, 1.63, 0]);
  b.box(C.red, -0.06, 1.75, -0.42, 0.06, 2.12, 0.28);
  b.tube(C.woodDark, 0.05, 0.05, 1.3, [0.42, 1.25, 0.25]);
  b.ball(C.gold, 0.17, [0.42, 2, 0.25]);
  return b.mesh(material);
}

function buildItem(kind, material) {
  const b = builder();
  if (kind === 'letter') {
    b.box(C.cream, -0.28, 0, -0.2, 0.28, 0.07, 0.2);
    b.tube(C.red, 0.09, 0.09, 0.05, [0, 0.09, 0]);
  } else if (kind === 'bag') {
    b.ball(C.trim, 0.24, [0, 0.22, 0]);
    b.tube(C.woodDark, 0.14, 0.07, 0.14, [0, 0.46, 0]);
  } else {
    b.tube(C.cream, 0.11, 0.11, 0.6, [0, 0.14, 0], [0, 0, Math.PI / 2]);
    b.tube(C.red, 0.125, 0.125, 0.12, [0, 0.14, 0], [0, 0, Math.PI / 2]);
  }
  return b.mesh(material);
}

/** Everything moves inside `group`. The stage places and turns the group itself. */
export function createClerk(look) {
  const group = new THREE.Group();
  const material = solid();
  const body = buildClerk(look, material);
  group.add(body);
  let held = null;
  let kind = null;
  let stride = 0;
  return {
    group,
    /** `badge` is what the clerk is doing: a station kind, 'help', 'caught' or null. `item` is 'letter', 'bag', 'scroll' or null. */
    update({ walking, badge, item }, seconds, clock, still) {
      stride = walking ? stride + seconds * 13 : 0;
      const sitting = badge === 'desk';
      body.position.y = sitting ? -0.18 : still ? 0 : Math.abs(Math.sin(stride)) * 0.11;
      body.rotation.z = still ? 0 : Math.sin(stride) * 0.07;
      body.rotation.x = badge === 'caught' ? 0.5 : sitting && !still ? 0.12 + Math.sin(clock * 9 + look) * 0.03 : 0;
      if (kind === item) return;
      kind = item;
      if (held) { group.remove(held); held.geometry.dispose(); }
      held = kind ? buildItem(kind, material) : null;
      if (held) { held.position.set(0, 0.68, 0.45); group.add(held); }
    },
    dispose() { body.geometry.dispose(); held?.geometry.dispose(); material.dispose(); },
  };
}

export function createCaptain() {
  const group = new THREE.Group();
  const body = buildCaptain(solid());
  const light = new THREE.PointLight('#ff7a3c', 14, 7, 1.4);
  light.position.set(0.4, 2.2, 0.3);
  group.add(body, light);
  return {
    group,
    update(seconds, clock, still) { body.position.y = still ? 0 : Math.abs(Math.sin(clock * 7)) * 0.08; },
  };
}

/** Something lying on the floor, waiting to be picked up. */
export function createItem(kind) {
  const material = solid();
  const group = new THREE.Group();
  const body = buildItem(kind, material);
  group.add(body);
  return { group, dispose() { body.geometry.dispose(); material.dispose(); } };
}

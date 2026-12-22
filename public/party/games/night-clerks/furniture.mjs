/** Everything that stands on the palace floors. Collision lives in world.mjs and must keep matching. */
import * as THREE from '../../vendor/three.module.min.js';
import { C, builder } from './kit.mjs';
import { DESKS, HALL_HEIGHT as TOP, heightAt } from './world.mjs';

export function createFurniture() {
  const group = new THREE.Group();
  const b = builder();
  // The scrolls: shelves against the wall.
  b.box(C.woodDark, 2.6, TOP, 0.05, 8.4, TOP + 2.5, 0.3);
  for (let row = 0; row < 4; row++) b.box(C.wood, 2.6, TOP + row * 0.8, 0.05, 8.4, TOP + 0.1 + row * 0.8, 0.95);
  for (const x of [2.6, 5.42, 8.24]) b.box(C.wood, x, TOP, 0.05, x + 0.16, TOP + 2.5, 0.95);
  for (let row = 0; row < 3; row++) for (let n = 0; n < 11; n++) {
    const x = 2.98 + n * 0.48;
    if (n % 4 === 3) continue;
    b.tube(C.cream, 0.15, 0.15, 0.75, [x, TOP + 0.26 + row * 0.8, 0.55], [Math.PI / 2, 0, 0]);
    b.tube([C.red, '#3f6fa8', C.gold][(n + row) % 3], 0.165, 0.165, 0.12, [x, TOP + 0.26 + row * 0.8, 0.7], [Math.PI / 2, 0, 0]);
  }
  // The great lamp.
  b.box(C.wood, 11, TOP + 0.72, 0.2, 12.6, TOP + 0.86, 1.2);
  for (const x of [11.1, 12.35]) b.box(C.woodDark, x, TOP, 0.3, x + 0.15, TOP + 0.72, 1.1);
  b.tube(C.trim, 0.42, 0.2, 0.26, [11.8, TOP + 1, 0.7], undefined, 12);
  b.tube(C.trim, 0.09, 0.12, 0.5, [12.2, TOP + 1.05, 0.7], [0, 0, -1]);
  // Racks: four tiles in a frame, with a pull handle.
  const rack = (x, y, z, turned) => {
    const at = (a, h, d) => (turned ? [x + d, y + h, z + a] : [x + a, y + h, z + d]);
    const block = (tint, a0, h0, d0, a1, h1, d1) => { const p = at(a0, h0, d0); const q = at(a1, h1, d1); b.box(tint, Math.min(p[0], q[0]), p[1], Math.min(p[2], q[2]), Math.max(p[0], q[0]), q[1], Math.max(p[2], q[2])); };
    block(C.woodDark, -1, 0, -0.35, 1, 0.75, 0.35);
    block(C.wood, -1.05, 0.75, -0.4, 1.05, 0.88, 0.4);
    for (let n = 0; n < 4; n++) block([C.gold, C.cream, '#7fb0d0', C.clay][n], -0.9 + n * 0.46, 0.88, -0.18, -0.5 + n * 0.46, 1.3, 0.05);
    b.tube(C.trim, 0.06, 0.06, 0.8, at(1.12, 0.95, 0), turned ? [0.4, 0, 0] : [0, 0, -0.4]);
  };
  rack(23.35, TOP, 4.4, true);
  rack(17.5, 0, 8.5, false);
  // Scales.
  b.box(C.wood, 4, 0.72, 10, 6, 0.86, 11);
  for (const x of [4.1, 5.75]) b.box(C.woodDark, x, 0, 10.1, x + 0.15, 0.72, 10.9);
  b.tube(C.trim, 0.06, 0.16, 1.1, [5, 1.4, 10.5]);
  b.box(C.trim, 4.2, 1.88, 10.45, 5.8, 1.97, 10.55);
  for (const x of [4.28, 5.72]) { b.tube(C.trim, 0.32, 0.18, 0.12, [x, 1.3, 10.5], undefined, 12); b.box(C.trim, x - 0.02, 1.3, 10.48, x + 0.02, 1.9, 10.52); }
  // Writing desks.
  for (const { x, z } of DESKS) {
    const y = heightAt(x, z);
    b.box(C.wood, x - 0.95, y + 0.62, z - 0.4, x + 0.95, y + 0.75, z + 0.3);
    for (const dx of [-0.85, 0.72]) b.box(C.woodDark, x + dx, y, z - 0.35, x + dx + 0.13, y + 0.62, z + 0.25);
    for (const dx of [-0.45, 0.45]) {
      b.box(C.cream, x + dx - 0.24, y + 0.75, z - 0.2, x + dx + 0.2, y + 0.78, z + 0.18);
      b.tube(C.woodDark, 0.24, 0.2, 0.32, [x + dx, y + 0.16, z + 0.85]);
    }
    b.tube(C.cream, 0.05, 0.05, 0.2, [x, y + 0.85, z - 0.2]);
  }
  // Stores nobody can walk into, along the edges.
  for (const [x, z, s] of [[2.5, 8.7, 0.8], [3.35, 8.6, 0.6], [15.3, 8.55, 0.7], [19.4, 8.6, 0.8], [2.45, 12.6, 0.55]]) {
    b.box(C.wood, x - s / 2, 0, z - s / 2, x + s / 2, s, z + s / 2);
    b.box(C.woodDark, x - s / 2 - 0.02, s * 0.42, z - s / 2 - 0.02, x + s / 2 + 0.02, s * 0.56, z + s / 2 + 0.02);
  }
  for (const [x, z] of [[9.4, 8.5], [8.9, 8.45], [13.7, 8.5]]) {
    b.tube(C.clay, 0.2, 0.1, 0.5, [x, 0.25, z]);
    b.tube(C.clay, 0.09, 0.2, 0.2, [x, 0.6, z]);
  }
  group.add(b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const lampFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: C.gold }));
  lampFlame.position.set(11.8, TOP + 1.35, 0.7);
  group.add(lampFlame);
  return {
    group,
    /** Called every frame with the shared view, seconds since the last frame, the clock and reduced motion. */
    update() {},
  };
}

/** The building itself: floors, walls, stairs, torches and the great door. */
import * as THREE from '../../vendor/three.module.min.js';
import { C, builder, smooth } from './kit.mjs';
import { CAPTAIN_DOOR, DOOR, HALL_HEIGHT as TOP, STAIR } from './world.mjs';

function buildPalace(material) {
  const b = builder();
  // Floors. Slabs vary a little so walking has something to pass over.
  const slabs = (x0, z0, x1, z1, y, light, dark) => {
    for (let x = x0; x < x1; x += 2) for (let z = z0; z < z1; z += 2) {
      b.box((x + z) / 2 % 2 ? light : dark, x + 0.02, y - 0.2, z + 0.02, Math.min(x + 2, x1) - 0.02, y, Math.min(z + 2, z1) - 0.02);
    }
  };
  b.box(C.navyDark, -0.4, -0.7, -0.4, 24, TOP - 0.1, 8);
  b.box(C.navyDark, 1.6, -0.7, 8, 20, -0.1, 16);
  slabs(0, 0, 24, 8, TOP, C.stone, '#cfb286');
  slabs(2, 8, 20, 16, 0, C.store, C.storeDark);
  // The face between the floors, with arches.
  for (let x = 2.6; x < 19.5; x += 2.45) {
    if (x > 8.4 && x < 13.2) continue;
    b.box(C.wallDark, x, 0, 8, x + 1.5, 1.3, 8.06);
    b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.06, 14, 1, false, -Math.PI / 2, Math.PI), C.wallDark, [x + 0.75, 1.1, 8.03], [Math.PI / 2, 0, 0]);
  }
  // A low kerb keeps the drop readable and hides nobody.
  for (const [x0, x1] of [[0, STAIR.x0], [STAIR.x1, 24]]) b.box(C.trim, x0, TOP, 7.86, x1, TOP + 0.16, 8.1);
  for (let step = 0; step < 6; step++) {
    b.box(step % 2 ? C.stoneDark : C.stone, STAIR.x0 + 0.1, -0.1, 8 + step / 2, STAIR.x1 - 0.1, TOP * (6 - step) / 6 - 0.12, 8.5 + step / 2);
  }
  for (const x of [STAIR.x0 - 0.05, STAIR.x1 - 0.1]) b.box(C.stoneDark, x, -0.1, 8, x + 0.15, 0.55, 11);

  // Back wall of the hall, left open for the great door.
  const high = TOP + 3.3;
  for (const [x0, x1] of [[-0.4, DOOR.x0], [DOOR.x1, 24]]) {
    b.box(C.wall, x0, TOP, -0.4, x1, high, 0);
    b.box(C.wallDark, x0, TOP, 0, x1, TOP + 0.5, 0.06);
    b.box(C.trim, x0, high - 0.35, 0, x1, high - 0.2, 0.08);
  }
  b.box(C.wall, DOOR.x0, TOP + 2.9, -0.4, DOOR.x1, high, 0);
  for (const x of [DOOR.x0 - 0.35, DOOR.x1]) b.box(C.cream, x, TOP, -0.3, x + 0.35, TOP + 3, 0.22);
  b.box(C.cream, DOOR.x0 - 0.35, TOP + 2.9, -0.3, DOOR.x1 + 0.35, TOP + 3.25, 0.22);
  for (const x of [0.35, 9.4, 13.2, 15.6, 22.2]) {
    b.box(C.stoneDark, x, TOP, 0, x + 0.5, high, 0.3);
    b.box(C.trim, x - 0.08, high - 0.5, 0, x + 0.58, high - 0.3, 0.38);
  }
  // Night windows.
  for (const x of [14.05, 21]) {
    b.box(C.cream, x - 0.08, TOP + 1.2, 0, x + 1.18, TOP + 2.75, 0.07);
    b.box('#1d3a66', x, TOP + 1.28, 0.03, x + 1.1, TOP + 2.65, 0.1);
    b.ball(C.cream, 0.16, [x + 0.7, TOP + 2.3, 0.1]);
  }
  // Side wall with the captain's doorway.
  for (const [z0, z1] of [[0, CAPTAIN_DOOR.z - 0.9], [CAPTAIN_DOOR.z + 0.9, 8]]) {
    b.box(C.wall, -0.4, TOP, z0, 0, high, z1);
    b.box(C.trim, 0, high - 0.35, z0, 0.08, high - 0.2, z1);
    b.box(C.wallDark, 0, TOP, z0, 0.06, TOP + 0.5, z1);
  }
  b.box(C.wall, -0.4, TOP + 2.6, CAPTAIN_DOOR.z - 0.9, 0, high, CAPTAIN_DOOR.z + 0.9);
  b.box(C.ink, -0.5, TOP, CAPTAIN_DOOR.z - 0.9, -0.38, TOP + 2.6, CAPTAIN_DOOR.z + 0.9);
  for (const z of [CAPTAIN_DOOR.z - 1.1, CAPTAIN_DOOR.z + 0.9]) b.box(C.cream, 0, TOP, z, 0.16, TOP + 2.7, z + 0.2);
  for (const z of [1.6, 3.7]) { b.box(C.cream, 0, TOP + 0.9, z, 0.05, TOP + 2.7, z + 1.1); b.box(C.red, 0.03, TOP + 1, z + 0.1, 0.08, TOP + 2.6, z + 1); }
  // Storeroom side wall.
  b.box(C.navy, 1.6, 0, 8, 2, 2.3, 16);
  b.box(C.trim, 1.98, 2.05, 8, 2.05, 2.17, 16);
  return b.mesh(material);
}

export function createPalace() {
  const scene = new THREE.Group();
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  scene.add(buildPalace(solid));
  // Torches on the walls. The storeroom's are lit when somebody first goes down.
  const flame = new THREE.MeshBasicMaterial({ color: C.gold });
  const torches = [[9.65, TOP + 2, 0.7, 1], [15.85, TOP + 2, 0.7, 1], [2.5, 1.7, 11.6, 0], [19.2, 1.5, 9, 0]].map(([x, y, z, hall]) => {
    const light = new THREE.PointLight('#ffa63d', 0, 9, 1.4);
    light.position.set(x, y, z);
    const ball = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), flame);
    ball.position.set(x, y, z);
    scene.add(light, ball);
    return { light, ball, hall };
  });
  // The great door and its three locks.
  const doorWood = builder();
  doorWood.box(C.woodDark, 0, 0, -0.12, 1.5, 2.9, 0.08);
  for (const y of [0.4, 1.4, 2.4]) doorWood.box(C.trim, 0, y, 0.08, 1.5, y + 0.12, 0.12);
  const leaves = [doorWood.mesh(solid)];
  leaves.push(leaves[0].clone());
  leaves[0].position.set(DOOR.x0, TOP, -0.08);
  leaves[1].position.set(DOOR.x1, TOP, -0.04);
  leaves[1].rotation.y = Math.PI;
  scene.add(...leaves);
  const lockShut = new THREE.MeshLambertMaterial({ color: '#3a4358' });
  const lockOpen = new THREE.MeshBasicMaterial({ color: '#ffd76e' });
  const locks = [0, 1, 2].map(n => {
    const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.14, 14), lockShut);
    lock.rotation.x = Math.PI / 2;
    lock.position.set(DOOR.x - 0.8 + n * 0.8, TOP + 1.85, 0.12);
    scene.add(lock);
    return lock;
  });
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.9), new THREE.MeshBasicMaterial({ color: '#ffe2a0' }));
  beyond.position.set(DOOR.x, TOP + 1.45, -0.3);
  beyond.visible = false;
  scene.add(beyond);

  let opened = 0;
  return {
    group: scene,
    /** Called every frame with the shared view, seconds since the last frame, the clock and reduced motion. */
    update(view, seconds, clock, still) {
      for (const { light, ball, hall } of torches) {
        const on = hall || view.lit;
        const flicker = still ? 1 : 0.92 + Math.sin(clock * 11 + ball.position.x) * 0.08;
        light.intensity += ((on ? 24 : 0) * flicker - light.intensity) * smooth(5, seconds);
        ball.visible = Boolean(on);
      }
      locks.forEach((lock, n) => { lock.material = view.locks[n] ? lockOpen : lockShut; lock.visible = !view.open; });
      opened += (Number(view.open) - opened) * (still ? 1 : smooth(2.5, seconds));
      leaves[0].rotation.y = opened * 1.75;
      leaves[1].rotation.y = Math.PI - opened * 1.75;
      beyond.visible = opened > 0.02;
    },
  };
}

/** Small helpers shared by the palace, its furniture and its people. */
import * as THREE from '../../vendor/three.module.min.js';

export const C = {
  night: '#0b1628', stone: '#d9bf93', stoneDark: '#b8976a', store: '#7d8aa5', storeDark: '#69758f', wall: '#8f2a2c',
  wallDark: '#6d2024', trim: '#e5a024', cream: '#f4e7ce', wood: '#8a5a35', woodDark: '#5d3b26', navy: '#24344f', navyDark: '#1a2740',
  red: '#b8282e', gold: '#f0b03c', green: '#5f7d5a', clay: '#b96a42', silver: '#c9d1de', ink: '#1b1a24',
};
/** The mosaic's red star, blue moon and gold fish. */
export const THREADS = Object.freeze(['#ec4a3f', '#57a6f2', '#f6c244']);
export const smooth = (rate, seconds) => 1 - Math.exp(-rate * seconds);

/** Collect simple solids into one coloured mesh, so the whole palace is one draw call. */
export function builder() {
  const position = [];
  const normal = [];
  const colour = [];
  const paint = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  function add(geometry, tint, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.applyMatrix4(matrix.compose(new THREE.Vector3(x, y, z), quaternion.setFromEuler(euler.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    flat.computeVertexNormals();
    paint.set(tint);
    for (const value of flat.attributes.position.array) position.push(value);
    for (const value of flat.attributes.normal.array) normal.push(value);
    for (let i = 0; i < flat.attributes.position.count; i++) colour.push(paint.r, paint.g, paint.b);
    geometry.dispose();
    flat.dispose();
  }
  return {
    /** A box from corner to corner. */
    box: (tint, x0, y0, z0, x1, y1, z1) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), tint, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]),
    tube: (tint, top, bottom, height, at, turn, sides = 8) => add(new THREE.CylinderGeometry(top, bottom, height, sides), tint, at, turn),
    ball: (tint, radius, at) => add(new THREE.IcosahedronGeometry(radius, 1), tint, at),
    add,
    mesh(material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    },
  };
}

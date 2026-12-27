import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Vector3 } from '../../vendor/three.module.min.js';
import { catRig } from './animals.mjs';
import { breedCoats } from './cat.mjs';
import { joint, workshop } from './mesh.mjs';

// A raised spot used to show up as a separate lump in profile. At a painted
// boundary, vertices of both colours have the same position and normal.
function paintSeams(geometry, fur) {
  const { position, normal, color } = geometry.attributes;
  const base = new Color(fur).getHex();
  const hue = new Color();
  const point = new Vector3();
  const key = (attr, i) => point.fromBufferAttribute(attr, i).toArray().join(',');
  const seen = new Map();
  const markings = new Set();
  for (let i = 0; i < position.count; i++) {
    const id = key(position, i) + '/' + key(normal, i);
    const paint = hue.fromBufferAttribute(color, i).getHex();
    const prior = seen.get(id);
    if (prior === undefined) seen.set(id, paint);
    else if (prior !== paint && (prior === base || paint === base)) markings.add(prior === base ? paint : prior);
  }
  return markings;
}

test('the Bobtail has two colours painted into both its face and its back at both detail levels', () => {
  const [fur, ginger] = breedCoats[2];
  const orange = new Color(ginger).getHex();
  for (const wide of [true, false]) {
    const kit = workshop({ wide });
    for (const style of ['20', '2367']) {
      const rig = catRig(kit, joint(), 1, false, style);
      const patches = [];
      rig.root.traverse(({ geometry }) => {
        if (!geometry) return;
        const colours = paintSeams(geometry, fur);
        if (colours.has(orange)) patches.push(colours);
      });
      assert.equal(patches.length, 2);
      assert.equal(patches[0].size, 2);
      assert.deepEqual(patches[0], patches[1]);
      rig.dispose();
    }
    kit.dispose();
  }
});

test('painting an existing surface keeps its area and winding, including cuts through vertices', () => {
  const kit = workshop();
  const body = [
    [-5, 0, 3, 4],
    [0, 1, 6, 5],
    [8, 3, 5, 3],
  ];
  function area(markings) {
    const batch = kit.batch(joint());
    batch.solid('#ffe0b3', body, 16, markings);
    const { index, attributes } = batch.mesh().geometry;
    const a = new Vector3(),
      b = new Vector3(),
      c = new Vector3(),
      normal = new Vector3();
    let sum = 0;
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(attributes.position, index.getX(i));
      b.fromBufferAttribute(attributes.position, index.getX(i + 1));
      c.fromBufferAttribute(attributes.position, index.getX(i + 2));
      const face = b.sub(a).cross(c.sub(a));
      normal.fromBufferAttribute(attributes.normal, index.getX(i));
      assert.ok(face.dot(normal) > 0);
      sum += face.length() / 2;
    }
    return sum;
  }
  const plain = area();
  const painted = area([
    ['#e37030', (x, y, z) => z],
    ['#342333', (x) => x - 1.5],
  ]);
  assert.ok(Math.abs(plain - painted) < plain * 1e-6);
  kit.dispose();
});

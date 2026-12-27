/** Small, colour-batched Three.js modelling kit. Units match the simulation.
 * A moving part is one draw, no matter how many spots, slats or stripes it has.
 * Geometry is owned by the view and released with the phone controller. */
import * as T from '../../vendor/three.module.min.js';

export const PI = Math.PI;
export const Y = new T.Vector3(0, 1, 0);
export const vector = (a) => new T.Vector3(...a);
export const place = (parent, child, x = 0, y = 0, z = 0) => {
  child.position.set(x, y, z);
  if (parent) parent.add(child);
  return child;
};
export const joint = (parent, ...pos) => place(parent, new T.Group(), ...pos);

// A cat on the shared screen is often only 25–60 px tall. Keep the same
// skeleton, patterns and palette, with fewer subdivisions at that scale.
export function workshop({ wide = false } = {}) {
  const types = new Map(),
    buffers = new Set(),
    textures = new Set(),
    materials = new Set();
  const grey = new T.MeshLambertMaterial({ vertexColors: true });
  const ink = new T.MeshBasicMaterial({ vertexColors: true });
  // A new player can take an old collar before this world is retired.
  const release = (event) => buffers.delete(event.target);
  materials.add(grey);
  materials.add(ink);
  const shape = (tag, make) => {
    if (!types.has(tag)) types.set(tag, make());
    return types.get(tag);
  };

  function batch(parent, x, y, z) {
    const pos = [],
      colour = [],
      normals = [],
      index = [];
    const matrix = new T.Matrix4(),
      normal = new T.Matrix3(),
      v = new T.Vector3(),
      direction = new T.Quaternion();
    // Shapes are baked in local coordinates. All transforms have positive
    // determinants, so face culling stays correct when a cat turns around.
    function add(geometry, hex, a, b, d, sx = 1, sy = 1, sz = 1, rotation, markings) {
      const { position, normal: n } = geometry.attributes;
      const hue = new T.Color(hex);
      if (Array.isArray(rotation)) direction.setFromEuler(new T.Euler(...rotation));
      else if (rotation) direction.copy(rotation);
      else direction.identity();
      matrix.compose(v.set(a, b, d), direction, new T.Vector3(sx, sy, sz));
      normal.getNormalMatrix(matrix);
      const offset = pos.length / 3;
      const first = index.length;
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(matrix);
        pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyNormalMatrix(normal);
        normals.push(v.x, v.y, v.z);
        colour.push(hue.r, hue.g, hue.b);
      }
      if (geometry.index) for (const t of geometry.index.array) index.push(offset + t);
      else for (let i = 0; i < position.count; i++) index.push(offset + i);
      if (markings) for (const [paint, field] of markings) mark(offset, first, paint, field);
    }
    // Cut the existing triangles where the colour changes. Both sides share
    // a position and smooth normal, but keep separate colours at the seam.
    // No second surface to flicker or cast a shadow as the cat turns.
    function mark(offset, first, paint, field) {
      const end = index.length;
      const count = pos.length / 3;
      const distances = new Float32Array(count - offset);
      const hue = new T.Color(paint);
      for (let i = offset; i < count; i++) {
        const k = 3 * i;
        const d = field(pos[k], pos[k + 1], pos[k + 2]);
        distances[i - offset] = d;
        if (d > 0) hue.toArray(colour, k);
      }
      const splits = new Map();
      const other = new T.Vector3();
      function edge(a, b) {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        const key = lo * count + hi;
        let cut = splits.get(key);
        if (cut === undefined) {
          cut = pos.length / 3;
          splits.set(key, cut);
          const start = distances[lo - offset];
          // Keep a cut at an exact vertex from making zero-area triangles.
          const t = T.MathUtils.clamp(start / (start - distances[hi - offset]), 0.001, 0.999);
          v.fromArray(pos, lo * 3).lerp(other.fromArray(pos, hi * 3), t);
          pos.push(v.x, v.y, v.z, v.x, v.y, v.z);
          v.fromArray(normals, lo * 3)
            .lerp(other.fromArray(normals, hi * 3), t)
            .normalize();
          normals.push(v.x, v.y, v.z, v.x, v.y, v.z);
          for (const src of [lo, hi]) v.fromArray(colour, 3 * src).toArray(colour, colour.length);
        }
        return a < b ? [cut, cut + 1] : [cut + 1, cut];
      }
      for (let i = first; i < end; i += 3) {
        let a = index[i],
          b = index[i + 1],
          c = index[i + 2];
        // Rotate without changing the winding so a is the lone corner.
        const sameAB = distances[a - offset] > 0 === distances[b - offset] > 0;
        const sameAC = distances[a - offset] > 0 === distances[c - offset] > 0;
        if (sameAB) {
          if (sameAC) continue;
          [a, b, c] = [c, a, b];
        } else if (sameAC) [a, b, c] = [b, c, a];
        const [ab, ba] = edge(a, b);
        const [ac, ca] = edge(a, c);
        index[i] = a;
        index[i + 1] = ab;
        index[i + 2] = ac;
        index.push(ba, b, c, ba, c, ca);
      }
    }
    const cube = shape('cube', () => new T.BoxGeometry());
    const ball = shape('ball', () => new T.SphereGeometry(1, wide ? 7 : 11, wide ? 5 : 8));
    const pebble = shape('pebble', () => new T.IcosahedronGeometry(1, 0));
    const cloud = shape('cloud', () => new T.IcosahedronGeometry(1, 1));
    function box(...args) {
      add(cube, ...args);
    }
    function oval(...args) {
      add(ball, ...args);
    }
    function gem(...args) {
      add(pebble, ...args);
    }
    function leaf(...args) {
      add(cloud, ...args);
    }
    function tube(hex, a, b, r, end = r, sides = 9) {
      if (wide) sides = Math.max(5, Math.round(sides * 0.72));
      const u = vector(a),
        v = vector(b);
      const m = u.clone().lerp(v, 0.5);
      const axis = v.sub(u),
        length = axis.length();
      if (length < 0.0001) return;
      const q = new T.Quaternion().setFromUnitVectors(Y, axis.normalize());
      const ratio = end / r;
      const g = shape('tube' + sides + ':' + ratio, () => new T.CylinderGeometry(ratio, 1, 1, sides));
      add(g, hex, m.x, m.y, m.z, r, length, r, q);
    }
    function post(hex, x, y, z, radius, height, cap = radius, sides = 14) {
      tube(hex, [x, y - height / 2, z], [x, y + height / 2, z], radius, cap, sides);
    }
    function hoop(hex, x, y, z, radius, width, rot, sy = 1) {
      const ratio = width / radius;
      const g = shape('hoop' + ratio, () => new T.TorusGeometry(1, ratio, wide ? 4 : 6, wide ? 16 : 24));
      add(g, hex, x, y, z, radius, radius * sy, radius, rot);
    }
    function line(hex, points, r, edges = 0, closed = false) {
      const curve = new T.CatmullRomCurve3(points.map(vector), closed);
      const g = new T.TubeGeometry(
        curve,
        edges || Math.min(48, points.length * (wide ? 2 : 3)),
        r,
        wide ? 4 : 6,
        closed,
      );
      add(g, hex, 0, 0, 0);
      g.dispose();
    }
    /** Skin of a continuous form along the local +Z direction. Ring entries
     * are longitudinal position, height, horizontal and vertical radii. */
    function solid(hex, rings, sides = 14, markings) {
      if (wide) sides = Math.max(6, Math.round(sides * 0.69));
      const p = [],
        idx = [];
      for (let j = 0; j < rings.length; j++) {
        const [z, h, w, d, offset = 0] = rings[j];
        for (let i = 0; i < sides; i++) {
          const a = (i * 2 * PI) / sides;
          p.push(offset + w * Math.cos(a), h + d * Math.sin(a), z);
          if (j) {
            const k = j * sides + i;
            const l = j * sides + ((i + 1) % sides);
            idx.push(k - sides, l - sides, k, k, l - sides, l);
          }
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      add(g, hex, 0, 0, 0, 1, 1, 1, undefined, markings);
      g.dispose();
    }
    function patch(hex, rows) {
      const p = [],
        idx = [],
        width = rows[0].length;
      for (const row of rows) {
        for (const point of row) p.push(...point);
      }
      for (let i = 1; i < rows.length; i++)
        for (let j = 1; j < width; j++) {
          const k = i * width + j;
          idx.push(k - width - 1, k - width, k - 1, k - 1, k - width, k);
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      add(g, hex, 0, 0, 0);
      g.dispose();
    }
    function mesh({ cast = true, receive = true, unlit = false } = {}) {
      if (!index.length) return null;
      const geo = new T.BufferGeometry();
      for (const [k, a] of [
        ['position', pos],
        ['normal', normals],
        ['color', colour],
      ])
        geo.setAttribute(k, new T.Float32BufferAttribute(a, 3));
      geo.setIndex(index);
      buffers.add(geo);
      geo.addEventListener('dispose', release);
      const m = new T.Mesh(geo, unlit ? ink : grey);
      m.castShadow = cast;
      m.receiveShadow = receive;
      return place(parent, m, x, y, z);
    }
    return { box, oval, gem, leaf, tube, post, hoop, line, solid, patch, mesh };
  }
  function surface(parent, canvas, x, y, z, w, h, rx = 0, ry = 0, unlit = false) {
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 2;
    textures.add(texture);
    const g = new T.PlaneGeometry(w, h);
    const m = unlit
      ? new T.MeshBasicMaterial({ map: texture, transparent: true })
      : new T.MeshLambertMaterial({ map: texture });
    materials.add(m);
    buffers.add(g);
    const panel = place(parent, new T.Mesh(g, m), x, y, z);
    panel.rotation.set(rx, ry, 0);
    panel.receiveShadow = !unlit;
    return panel;
  }
  function dispose() {
    for (const list of [types.values(), buffers, textures, materials]) for (const it of list) it.dispose();
    types.clear();
    buffers.clear();
    textures.clear();
    materials.clear();
  }
  return { batch, surface, dispose };
}

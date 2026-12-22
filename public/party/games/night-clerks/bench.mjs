/**
 * Close-up 3D workbenches for the phone's activities: one shared renderer, the materials and models, and a scene for each station.
 * Scenes only draw. The buttons, words and rules of each activity are HTML in activities.mjs, laid exactly over what is drawn here.
 * Everything is lit by one small lamp in a dark palace, so the things that matter sit in its light and the rest is half seen.
 */
import * as THREE from '../../vendor/three.module.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ease = t => 1 - (1 - t) ** 3;
const RIBBON_COLOURS = ['#c81f28', '#2a63c4', '#f0a417'];

function seeded(seed) {
  let value = seed;
  return () => { value = value * 16807 % 2147483647; return value / 2147483647; };
}

/* ---------- Textures ---------- */

const SIZE = 512;
function canvasOf(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d', { willReadFrequently: true }), width, height);
  return canvas;
}
function picture(canvas, colour = true) {
  const texture = new THREE.CanvasTexture(canvas);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
const drawn = (width, height, paint) => picture(canvasOf(width, height, paint));

/** Soft noise that repeats without a seam: a few random dots, stretched large. */
function cloud(ctx, random, cells, alpha, dark = '20,10,0', light = '255,255,255') {
  const pad = 2;
  const small = canvasOf(cells + pad * 2, cells + pad * 2, dots => {
    for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
      const value = random() * 2 - 1;
      dots.fillStyle = `rgba(${value > 0 ? light : dark},${Math.abs(value) * alpha})`;
      for (const dx of [-cells, 0, cells]) for (const dy of [-cells, 0, cells]) dots.fillRect(x + pad + dx, y + pad + dy, 1, 1);
    }
  });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, pad, pad, cells, cells, 0, 0, ctx.canvas.width, ctx.canvas.height);
}
/** Draw something nine times over, so that it continues across the seams. */
function wrapped(ctx, paint) {
  for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) {
    ctx.save();
    ctx.translate(dx, dy);
    paint();
    ctx.restore();
  }
}
function crack(ctx, random, x, y, length, style, width) {
  const steps = Array.from({ length }, () => [random() * 18 - 5, random() * 18 - 9]);
  const turn = random() * TAU;
  wrapped(ctx, () => {
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    let [px, py] = [0, 0];
    for (const [dx, dy] of steps) { px += dx; py += dy; ctx.lineTo(px, py); }
    ctx.stroke();
  });
}
/** Turn a light-is-high picture into a normal map, wrapping at the edges. */
function relief(height, strength) {
  const { width, height: tall } = height;
  const from = height.getContext('2d').getImageData(0, 0, width, tall).data;
  return picture(canvasOf(width, tall, ctx => {
    const image = ctx.createImageData(width, tall);
    const at = (x, y) => from[((y + tall) % tall * width + (x + width) % width) * 4] / 255;
    for (let y = 0; y < tall; y++) for (let x = 0; x < width; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
      const scale = 127 / Math.hypot(nx, ny, 1);
      const i = (y * width + x) * 4;
      image.data[i] = 128 + nx * scale;
      image.data[i + 1] = 128 + ny * scale;
      image.data[i + 2] = 128 + scale;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }), false);
}
const fill = (ctx, colour) => { ctx.fillStyle = colour; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); };
const square = paint => canvasOf(SIZE, SIZE, paint);

/** Each surface paints its colour, near white so that materials can tint it, and its height. */
const SURFACES = {
  wood() {
    const grain = (ctx, dark, light) => {
      const random = seeded(7);
      for (let i = 0; i < 260; i++) {
        const y = random() * SIZE;
        const wave = 2 + random() * 6;
        const phase = Math.floor(random() * 3) + 1;
        const turn = random() * TAU;
        const strong = random();
        ctx.strokeStyle = random() > 0.4 ? `rgba(${dark},${0.05 + strong * 0.3})` : `rgba(${light},${0.04 + strong * 0.16})`;
        ctx.lineWidth = 0.6 + random() * 2.6;
        for (const dy of [-SIZE, 0, SIZE]) {
          ctx.beginPath();
          for (let x = 0; x <= SIZE; x += 16) ctx.lineTo(x, y + dy + Math.sin(x / SIZE * TAU * phase + turn) * wave);
          ctx.stroke();
        }
      }
      // Scars and splits from long use.
      for (let i = 0; i < 16; i++) {
        const [x, y, long] = [random() * SIZE, random() * SIZE, 40 + random() * 150];
        const lean = random() * 8 - 4;
        ctx.strokeStyle = `rgba(${dark},${0.45 + random() * 0.4})`;
        ctx.lineWidth = 1 + random() * 1.6;
        wrapped(ctx, () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + long / 2, y + lean, x + long, y + lean / 2); ctx.stroke(); });
      }
    };
    return {
      repeat: 0.24, strength: 2.6,
      map: square(ctx => { fill(ctx, '#cfc4b8'); grain(ctx, '30,12,4', '255,240,215'); cloud(ctx, seeded(3), 6, 0.55); cloud(ctx, seeded(5), 24, 0.25); }),
      height: square(ctx => { fill(ctx, '#909090'); grain(ctx, '0,0,0', '255,255,255'); }),
    };
  },
  stone() {
    const pits = (ctx, style) => {
      const random = seeded(23);
      for (let i = 0; i < 420; i++) {
        const [x, y, r] = [random() * SIZE, random() * SIZE, 0.8 + random() ** 4 * 8];
        ctx.fillStyle = `rgba(${style},${0.25 + random() * 0.4})`;
        wrapped(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, x, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 5; i++) crack(ctx, random, random() * SIZE, random() * SIZE, 16, `rgba(${style},.75)`, 1.6);
    };
    return {
      repeat: 0.24, strength: 3.4,
      map: square(ctx => { fill(ctx, '#cdc6bb'); cloud(ctx, seeded(3), 5, 0.5, '30,24,14'); cloud(ctx, seeded(8), 22, 0.35, '30,22,12'); cloud(ctx, seeded(4), 160, 0.3); pits(ctx, '30,18,8'); }),
      height: square(ctx => { fill(ctx, '#a0a0a0'); cloud(ctx, seeded(8), 22, 0.5, '0,0,0'); cloud(ctx, seeded(4), 128, 0.38, '0,0,0'); pits(ctx, '0,0,0'); }),
    };
  },
  paper() {
    const strips = (ctx, power) => {
      const random = seeded(41);
      for (let i = 0; i < 1000; i++) {
        const across = random() > 0.42;
        const long = 60 + random() * 200;
        const [x, y] = [random() * SIZE, random() * SIZE];
        ctx.fillStyle = `rgba(${random() > 0.5 ? '255,250,235' : '70,36,8'},${(0.04 + random() * 0.09) * power})`;
        wrapped(ctx, () => ctx.fillRect(x, y, across ? long : 1.6, across ? 1.6 : long));
      }
    };
    return {
      repeat: 0.2, strength: 0.9,
      map: square(ctx => {
        fill(ctx, '#e9e0d0');
        strips(ctx, 1.3);
        cloud(ctx, seeded(12), 4, 0.24, '90,50,14');
        cloud(ctx, seeded(13), 13, 0.24, '80,44,12');
        // Old water marks, darker at their rims.
        const random = seeded(77);
        for (let i = 0; i < 2; i++) {
          const [x, y, r] = [random() * SIZE, random() * SIZE, 26 + random() * 50];
          ctx.strokeStyle = 'rgba(96,52,14,.13)';
          ctx.fillStyle = 'rgba(96,52,14,.07)';
          ctx.lineWidth = 3;
          wrapped(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, i, 0, TAU); ctx.fill(); ctx.stroke(); });
        }
      }),
      height: square(ctx => { fill(ctx, '#808080'); strips(ctx, 3); cloud(ctx, seeded(13), 13, 0.3, '0,0,0'); }),
    };
  },
  cloth() {
    const weave = (ctx, dark, light) => {
      const random = seeded(59);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const over = (x + y) % 2;
        ctx.fillStyle = `rgba(${over ? light : dark},${0.16 + random() * 0.2})`;
        ctx.fillRect(x * 8 + 1, y * 8 + 1, over ? 8 : 6, over ? 6 : 8);
      }
    };
    return {
      repeat: 1.3, strength: 1.7,
      map: square(ctx => { fill(ctx, '#d2c8bc'); weave(ctx, '50,20,4', '255,240,210'); cloud(ctx, seeded(15), 4, 0.4, '50,20,4'); cloud(ctx, seeded(16), 14, 0.3, '50,20,4'); }),
      height: square(ctx => { fill(ctx, '#808080'); weave(ctx, '0,0,0', '255,255,255'); }),
    };
  },
  metal() {
    const wear = ctx => {
      const random = seeded(83);
      for (let i = 0; i < 90; i++) {
        const [x, y, r] = [random() * SIZE, random() * SIZE, 2 + random() ** 3 * 12];
        ctx.fillStyle = `rgba(0,0,0,${0.1 + random() * 0.2})`;
        wrapped(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, y, 0, TAU); ctx.fill(); });
      }
    };
    return {
      repeat: 0.5, strength: 1.5,
      map: square(ctx => { fill(ctx, '#d2cfca'); cloud(ctx, seeded(31), 6, 0.5, '24,18,14'); cloud(ctx, seeded(32), 26, 0.4, '24,18,14'); wear(ctx); }),
      height: square(ctx => { fill(ctx, '#909090'); cloud(ctx, seeded(32), 26, 0.35, '0,0,0'); cloud(ctx, seeded(33), 90, 0.2, '0,0,0'); wear(ctx); }),
      rough: square(ctx => { fill(ctx, '#8a8a8a'); cloud(ctx, seeded(31), 6, 0.55, '255,255,255', '0,0,0'); cloud(ctx, seeded(32), 26, 0.45, '255,255,255', '0,0,0'); }),
    };
  },
  // Coursed blocks, stained by damp from below and soot from above.
  wall() {
    const lay = (ctx, joint, shade) => {
      const random = seeded(97);
      for (let row = 0; row < 4; row++) for (let n = 0; n < 4; n++) {
        const x = n * 128 + (row % 2) * 64;
        ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '0,0,0'},${random() * shade})`;
        wrapped(ctx, () => ctx.fillRect(x, row * 128, 128, 128));
        ctx.strokeStyle = joint;
        ctx.lineWidth = 5 + random() * 3;
        const sag = random() * 5 - 2;
        wrapped(ctx, () => { ctx.beginPath(); ctx.moveTo(x, row * 128 + sag); ctx.lineTo(x + 128, row * 128 - sag); ctx.moveTo(x, row * 128); ctx.lineTo(x + sag, row * 128 + 128); ctx.stroke(); });
      }
      for (let i = 0; i < 9; i++) crack(ctx, random, random() * SIZE, random() * SIZE, 14, joint, 1.5);
    };
    return {
      repeat: 0.19, strength: 4,
      map: square(ctx => { fill(ctx, '#b9b2a8'); cloud(ctx, seeded(51), 5, 0.6, '10,12,16'); cloud(ctx, seeded(52), 20, 0.4, '16,14,12'); cloud(ctx, seeded(53), 120, 0.3); lay(ctx, 'rgba(12,10,12,.8)', 0.16); }),
      height: square(ctx => { fill(ctx, '#b0b0b0'); cloud(ctx, seeded(52), 20, 0.45, '0,0,0'); cloud(ctx, seeded(53), 120, 0.3, '0,0,0'); lay(ctx, 'rgba(0,0,0,.9)', 0.1); }),
    };
  },
};
const PICTURES = {
  glow: () => drawn(256, 256, ctx => {
    const pool = ctx.createRadialGradient(128, 128, 0, 128, 128, 127);
    for (const [stop, colour] of [[0, '#ffd890'], [0.16, '#d9862e'], [0.42, '#6e300a'], [0.72, '#200b03'], [1, '#000']]) pool.addColorStop(stop, colour);
    fill(ctx, pool);
  }),
  flame: () => drawn(8, 128, ctx => {
    const heat = ctx.createLinearGradient(0, 0, 0, 128);
    for (const [stop, colour] of [[0, '#ffa42a'], [0.35, '#ffdc70'], [0.75, '#fffbe6'], [0.92, '#ffe08a'], [1, '#6a78c0']]) heat.addColorStop(stop, colour);
    fill(ctx, heat);
  }),
  web: () => drawn(256, 256, ctx => {
    const random = seeded(29);
    const spokes = Array.from({ length: 8 }, (_, i) => i / 7 * Math.PI / 2 + random() * 0.1 - 0.05);
    ctx.lineWidth = 1.1;
    for (const angle of spokes) {
      ctx.strokeStyle = 'rgba(214,224,240,.75)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * 250, Math.sin(angle) * 250);
      ctx.stroke();
    }
    for (let r = 22; r < 240; r += 13 + random() * 9) for (let i = 0; i < 7; i++) if (random() > 0.16) {
      const [a, b] = [spokes[i], spokes[i + 1]];
      ctx.strokeStyle = `rgba(214,224,240,${0.25 + random() * 0.4})`;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.quadraticCurveTo(Math.cos((a + b) / 2) * r * 0.87, Math.sin((a + b) / 2) * r * 0.87, Math.cos(b) * r, Math.sin(b) * r);
      ctx.stroke();
    }
  }),
};

/* ---------- One renderer, kept between openings because phones limit WebGL contexts ---------- */

let shared = null;
let idle;

function freeShared() {
  if (!shared) return;
  const { renderer, textures, room } = shared;
  shared = null;
  textures.forEach(texture => texture.dispose());
  room.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}

/** What bronze and silver reflect: a black hall, one flame, and a little moonlight. */
function reflections(renderer) {
  const hall = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const materials = [];
  const panel = (colour, power, size, at) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide });
    materials.push(material);
    const mesh = new THREE.Mesh(box, material);
    mesh.scale.set(...size);
    mesh.position.set(...at);
    hall.add(mesh);
  };
  panel('#141a28', 1, [20, 20, 20], [0, 0, 0]);
  panel('#3b2110', 1, [19, 0.5, 19], [0, -8, 0]);
  panel('#ffb45a', 12, [3.4, 4.6, 0.3], [-6, 4, 7]);
  panel('#ffcf94', 2, [7, 0.4, 3], [0, 9, 3]);
  panel('#6f93dc', 2.6, [0.3, 8, 2.4], [9, 2, 2]);
  const maker = new THREE.PMREMGenerator(renderer);
  const target = maker.fromScene(hall, 0.03);
  maker.dispose();
  box.dispose();
  materials.forEach(material => material.dispose());
  return target;
}

function getShared() {
  clearTimeout(idle);
  if (shared) return shared;
  const canvas = document.createElement('canvas');
  canvas.className = 'nc-bench';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  shared = { canvas, renderer, textures: new Map(), surfaces: new Map(), room: reflections(renderer), lost: null };
  canvas.addEventListener('webglcontextlost', () => {
    const lost = shared?.canvas === canvas && shared.lost;
    if (shared?.canvas === canvas) shared = null;
    lost?.();
  });
  return shared;
}

/* ---------- Shapes. Texture coordinates are in world units, so grain keeps one size everywhere ---------- */

/** Smooth the normals of a solid except across real corners, so that no facets show. */
function smoothed(geometry, corner = 0.62) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  const { position } = flat.attributes;
  const faces = [];
  const around = new Map();
  const [a, b, c] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  const keyOf = i => `${Math.round(position.getX(i) * 2000)},${Math.round(position.getY(i) * 2000)},${Math.round(position.getZ(i) * 2000)}`;
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const area = V(0, 0, 0).crossVectors(b, c);
    faces.push({ area, way: area.clone().normalize() });
    for (let k = 0; k < 3; k++) {
      const key = keyOf(i + k);
      if (!around.has(key)) around.set(key, []);
      around.get(key).push(i / 3);
    }
  }
  const normal = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const { way } = faces[Math.floor(i / 3)];
    a.set(0, 0, 0);
    for (const face of around.get(keyOf(i))) if (faces[face].way.dot(way) > corner) a.add(faces[face].area);
    a.normalize().toArray(normal, i * 3);
  }
  flat.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  return flat;
}
function spread(geometry, u, v, shift = 0) {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u + shift, uv.getY(i) * v + shift);
  return geometry;
}
/** Push a shape cut from a flat outline out to `depth`, centred, with rounded edges. */
function cut(shapes, depth, bevel, { segments = 3, curve = 10 } = {}) {
  return smoothed(new THREE.ExtrudeGeometry(shapes, { depth: Math.max(0.001, depth - bevel * 2), bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: curve })
    .translate(0, 0, -(depth / 2 - bevel)));
}
const points = list => new THREE.Shape(list.map(([x, y]) => new THREE.Vector2(x, y)));
function slabShape(width, height, r) {
  const [w, h] = [width / 2, height / 2];
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
  return shape;
}
/** A solid with softened edges, centred on the origin. */
const block = (width, height, depth, bevel = 0.05, corner = bevel * 1.5) => cut(slabShape(width, height, corner), depth, bevel, { curve: 5 });
/** A frame of four bars, the uprights with their grain standing. */
function border(width, height, thick, depth, bevel = 0.05) {
  return merge([-1, 1].flatMap(side => [
    spread(block(width, thick, depth, bevel), 1, 1, side).translate(0, side * (height - thick) / 2, 0),
    spread(block(height - thick * 1.5, thick, depth * 0.94, bevel), 1, 1, side * 2).rotateZ(Math.PI / 2).translate(side * (width - thick) / 2, 0, 0),
  ]));
}
/** Turned on a lathe from [radius, height] pairs, rounded between them. The seam faces away. */
function turned(list, sides = 56, rounded = 2) {
  const path = new THREE.CatmullRomCurve3(list.map(([r, y]) => V(r, y, 0)), false, 'centripetal').getPoints((list.length - 1) * rounded);
  const widest = Math.max(...list.map(([r]) => r));
  const tall = Math.max(...list.map(([, y]) => y)) - Math.min(...list.map(([, y]) => y));
  return spread(new THREE.LatheGeometry(path.map(({ x, y }) => new THREE.Vector2(Math.max(0, x), y)), sides).rotateY(Math.PI), TAU * widest, Math.max(tall, widest));
}
const tube = (list, radius, steps = 28, sides = 12) => spread(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list.map(p => V(...p))), steps, radius, sides), steps * 0.1, TAU * radius);
const ring = (radius, thick, sides = 48, round = 10) => spread(new THREE.TorusGeometry(radius, thick, round, sides), TAU * radius, TAU * thick);
const ball = (radius, sides = 20) => spread(new THREE.SphereGeometry(radius, sides, Math.round(sides * 0.7)), TAU * radius, Math.PI * radius);

/** Join shapes that share a material into one draw call, keeping their smooth normals. */
function merge(list) {
  const flat = list.map(geometry => (geometry.index ? geometry.toNonIndexed() : geometry));
  const result = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const joined = new Float32Array(flat.reduce((sum, geometry) => sum + geometry.attributes[name].array.length, 0));
    let offset = 0;
    for (const geometry of flat) { joined.set(geometry.attributes[name].array, offset); offset += geometry.attributes[name].array.length; }
    result.setAttribute(name, new THREE.BufferAttribute(joined, size));
  }
  list.forEach((geometry, n) => { geometry.dispose(); flat[n].dispose(); });
  return result;
}

const GLYPHS = {
  star: () => [points(Array.from({ length: 10 }, (_, i) => {
    const angle = Math.PI / 2 + i * TAU / 10;
    const r = i % 2 ? 0.48 : 1.08;
    return [Math.cos(angle) * r, Math.sin(angle) * r - 0.05];
  }))],
  moon: () => {
    const arc = (cx, r, from, to) => Array.from({ length: 33 }, (_, i) => {
      const angle = from + (to - from) * i / 32;
      return [cx + Math.cos(angle) * r - 0.05, Math.sin(angle) * r];
    });
    return [points([...arc(0, 0.98, 0.79, TAU - 0.79), ...arc(0.42, 0.74, TAU - 1.22, 1.22)])];
  },
  fish: () => {
    const body = new THREE.Shape();
    body.moveTo(-1.1, 0);
    body.quadraticCurveTo(-0.3, 0.9, 0.5, 0.14).lineTo(1.08, 0.58).quadraticCurveTo(0.86, 0, 1.08, -0.58).lineTo(0.5, -0.14).quadraticCurveTo(-0.3, -0.9, -1.1, 0);
    body.holes.push(new THREE.Path().absarc(-0.62, 0.1, 0.09, 0, TAU, true));
    const gill = new THREE.Path();
    gill.moveTo(-0.3, 0.3).quadraticCurveTo(-0.12, 0, -0.3, -0.3).lineTo(-0.22, -0.3).quadraticCurveTo(-0.02, 0, -0.22, 0.3);
    body.holes.push(gill);
    return [body];
  },
  sun: () => [new THREE.Shape().absarc(0, 0, 0.54, 0, TAU), ...Array.from({ length: 8 }, (_, i) => {
    const angle = i * TAU / 8;
    const at = (r, turn) => [Math.cos(angle + turn) * r, Math.sin(angle + turn) * r];
    return points([at(0.64, -0.3), at(1.12, 0), at(0.64, 0.3)]);
  })],
  jar: () => {
    const body = new THREE.Shape();
    body.moveTo(-0.28, -1);
    body.lineTo(0.28, -1).lineTo(0.24, -0.86).quadraticCurveTo(0.8, -0.2, 0.54, 0.22).quadraticCurveTo(0.26, 0.42, 0.26, 0.72).lineTo(0.4, 0.82).lineTo(0.4, 1);
    body.lineTo(-0.4, 1).lineTo(-0.4, 0.82).lineTo(-0.26, 0.72).quadraticCurveTo(-0.26, 0.42, -0.54, 0.22).quadraticCurveTo(-0.8, -0.2, -0.24, -0.86);
    const handle = side => {
      const shape = new THREE.Shape();
      const at = (x, y) => [x * side, y];
      shape.moveTo(...at(0.22, 0.76));
      shape.bezierCurveTo(...at(1.1, 0.9), ...at(1.02, 0.22), ...at(0.48, 0.04)).lineTo(...at(0.44, 0.2)).bezierCurveTo(...at(0.78, 0.36), ...at(0.8, 0.62), ...at(0.22, 0.56));
      return shape;
    };
    return [body, handle(1), handle(-1)];
  },
};
/** A raised picture `size` units in radius, standing out along +z from z = 0. */
function glyph(name, size, depth) {
  const bevel = Math.min(0.085, depth * 0.45 / size);
  const fine = size > 0.3;
  return smoothed(new THREE.ExtrudeGeometry(GLYPHS[name](), { depth: depth / size - bevel, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel * 0.5, bevelSegments: fine ? 4 : 1, curveSegments: fine ? 16 : 7 }).scale(size, size, size));
}

/** A plump drawstring bag, one unit tall, standing on y = 0. */
function bagShapes() {
  const body = turned([[0.001, 0.012], [0.2, 0], [0.35, 0.035], [0.455, 0.14], [0.488, 0.28], [0.46, 0.42], [0.38, 0.545], [0.265, 0.645], [0.17, 0.71], [0.132, 0.75],
    [0.15, 0.79], [0.215, 0.87], [0.275, 0.95], [0.262, 0.965], [0.18, 0.87], [0.1, 0.8]], 40, 2);
  const { position } = body.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const angle = Math.atan2(z, x);
    // Folds gather towards the string and coins push out lower down.
    const pull = clamp((y - 0.34) / 0.4);
    const low = (1 - pull) * clamp(y * 8);
    const swell = 1 + (Math.cos(angle * 11) * 0.06 + Math.cos(angle * 17 + 1) * 0.045) * pull + (Math.sin(angle * 5 + y * 14) * 0.02 + Math.sin(angle * 9 - y * 23) * 0.012) * low;
    position.setXYZ(i, x * swell, y + (y > 0.85 ? Math.cos(angle * 6) * 0.03 : 0) - Math.cos(angle * 3 + 1) * 0.012 * pull, z * swell);
  }
  body.computeVertexNormals();
  const string = merge([
    ring(0.155, 0.032, 24, 7).rotateX(Math.PI / 2).translate(0, 0.745, 0),
    ring(0.15, 0.026, 24, 7).rotateX(Math.PI / 2 + 0.12).translate(0, 0.705, 0),
    tube([[0.05, 0.74, 0.16], [0.16, 0.7, 0.24], [0.2, 0.58, 0.34], [0.24, 0.49, 0.42]], 0.02, 10, 6),
    ball(0.036, 10).translate(0.245, 0.47, 0.43),
  ]);
  return { body, string };
}

/** A rolled scroll 1.44 tall around the origin, its seal facing +z. */
function scrollShapes() {
  const roll = merge([
    turned([[0.001, -0.47], [0.2, -0.47], [0.262, -0.46], [0.272, -0.4], [0.268, 0], [0.272, 0.4], [0.262, 0.46], [0.2, 0.47], [0.001, 0.47]], 36, 1),
    // The loose outer edge of the sheet.
    block(0.06, 0.9, 0.05, 0.02).rotateY(0.5).translate(0.235, 0, 0.15),
  ]);
  const cuff = y => turned([[0.12, y - 0.05], [0.29, y - 0.05], [0.315, y - 0.02], [0.315, y + 0.02], [0.29, y + 0.05], [0.12, y + 0.05]], 34, 1);
  const knob = [[0.13, 0.5], [0.09, 0.54], [0.09, 0.57], [0.165, 0.6], [0.18, 0.645], [0.15, 0.69], [0.07, 0.715], [0.001, 0.72]];
  const ends = merge([cuff(0.47), cuff(-0.47), turned(knob, 22), turned(knob, 22).rotateZ(Math.PI)]);
  const ribbon = merge([
    turned([[0.276, -0.22], [0.294, -0.2], [0.297, 0], [0.294, 0.2], [0.276, 0.22]], 34, 1),
    // Two tails hanging from under the seal.
    new THREE.BoxGeometry(0.11, 0.32, 0.018).rotateZ(-0.22).rotateX(-0.04).translate(-0.085, -0.27, 0.3),
    new THREE.BoxGeometry(0.11, 0.28, 0.018).rotateZ(0.26).rotateX(-0.04).translate(0.09, -0.25, 0.305),
  ]);
  // Wax that ran before it was pressed.
  const seal = turned([[0.001, -0.03], [0.21, -0.03], [0.232, 0], [0.215, 0.034], [0.192, 0.042], [0.178, 0.03], [0.16, 0.018], [0.001, 0.018]], 36, 1).rotateX(Math.PI / 2);
  const { position } = seal.attributes;
  for (let i = 0; i < position.count; i++) {
    const angle = Math.atan2(position.getY(i), position.getX(i));
    const out = clamp((Math.hypot(position.getX(i), position.getY(i)) - 0.17) / 0.06);
    const run = 1 + (Math.sin(angle * 5) * 0.05 + Math.sin(angle * 3 + 2) * 0.06) * out;
    position.setXY(i, position.getX(i) * run, position.getY(i) * run);
  }
  seal.computeVertexNormals();
  return { roll, ends, ribbon, seal };
}

/** A carved king with blank eyes, looking along +z. About two units tall with his crown. */
function kingHead(fine = 50) {
  const head = new THREE.SphereGeometry(1, fine, Math.round(fine * 0.8)).rotateY(-Math.PI / 2);
  const { position } = head.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const front = clamp(z * 1.6);
    const at = (cx, cy, sx, sy) => Math.exp(-(((Math.abs(x) - cx) / sx) ** 2) - (((y - cy) / sy) ** 2)) * front;
    const beard = clamp((-0.36 - y + Math.abs(x) * 0.5) * 5) * clamp(z + 0.5);
    const hair = clamp((Math.abs(x) - 0.72) * 6) * clamp(0.6 - y);
    const curls = Math.sin(x * 21 + Math.sin(y * 9) * 1.4) * Math.sin(y * 19 + Math.cos(x * 7));
    const out = 0.36 * at(0, 0, 0.09, 0.2) + 0.2 * at(0, -0.13, 0.14, 0.075) + 0.24 * at(0.28, 0.25, 0.25, 0.065) - 0.4 * at(0.3, 0.08, 0.18, 0.11) + 0.25 * at(0.3, 0.065, 0.11, 0.06)
      + 0.14 * at(0.42, -0.13, 0.17, 0.12) + 0.13 * at(0, -0.31, 0.2, 0.04) + 0.13 * at(0, -0.43, 0.16, 0.045) - 0.17 * at(0, -0.37, 0.24, 0.025) - 0.08 * at(0.3, -0.28, 0.08, 0.14)
      + beard * (0.13 + curls * 0.04) + hair * (0.08 + curls * 0.05);
    position.setXYZ(i, x * (0.76 + hair * 0.12), y * (y < 0 ? 1.12 + beard * 0.12 : 1), z * 0.88 + out);
  }
  head.computeVertexNormals();
  spread(head, 5, 3);
  const spikes = Array.from({ length: 13 }, (_, i) => {
    const angle = i * TAU / 13 + Math.PI / 2;
    return turned([[0.1, 0], [0.085, 0.14], [0.03, 0.36], [0.05, 0.4], [0.001, 0.46]], 9, 1).rotateX(0.12).rotateY(Math.PI / 2 - angle).translate(Math.cos(angle) * 0.8, 0.62, Math.sin(angle) * 0.86);
  });
  const crown = merge([turned([[0.76, 0.36], [0.85, 0.38], [0.84, 0.5], [0.86, 0.62], [0.78, 0.66], [0.7, 0.6]], 48).scale(1, 1, 1.06), ...spikes]);
  return { head, crown };
}

/* ---------- The bench ---------- */

const FOV = 24;
const SPREAD = 2 * Math.tan(FOV * Math.PI / 360);
/** Between touches only the flame moves, so a slower picture saves the battery. */
const FLICKER_MS = 70;

/** Open a close-up behind `body`'s controls. Returns null when this phone can't draw one. */
export function openBench(body, { lost }) {
  let gear;
  try { gear = getShared(); } catch { return null; }
  const { canvas, renderer, textures } = gear;
  const view = body.ownerDocument.defaultView;
  const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05070d');
  scene.environment = gear.room.texture;
  scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 90);
  const materials = new Map();
  const own = [];
  const ray = new THREE.Raycaster();
  const spot = V(0, 0, 0);
  let show = {};
  let width = 0;
  let height = 0;
  let centre = [0, 0];
  let scale = 1;
  let reach = 10;
  let frame = 0;
  let timer = 0;
  let last = 0;
  let clock = 0;
  let closed = false;
  let lamp;
  let power = 0;
  gear.lost = lost;
  body.prepend(canvas);

  const texture = name => {
    if (!textures.has(name)) textures.set(name, PICTURES[name]());
    return textures.get(name);
  };
  /** Colour, normals and roughness for a surface, made once. */
  function surface(name) {
    if (!gear.surfaces.has(name)) {
      const { map, height: bumps, rough, repeat, strength } = SURFACES[name]();
      const set = { map: picture(map), normalMap: relief(bumps, strength), ...(rough && { roughnessMap: picture(rough, false) }) };
      for (const [part, made] of Object.entries(set)) {
        made.wrapS = made.wrapT = THREE.RepeatWrapping;
        made.repeat.set(repeat, repeat);
        textures.set(`${name}.${part}`, made);
      }
      gear.surfaces.set(name, set);
    }
    return gear.surfaces.get(name);
  }
  const FINISH = {
    wood: { on: 'wood', roughness: 0.66 }, stone: { on: 'stone', roughness: 0.93 }, paper: { on: 'paper', roughness: 0.88 }, cloth: { on: 'cloth', roughness: 0.82 },
    metal: { on: 'metal', roughness: 0.62, metalness: 0.9 }, wall: { on: 'wall', roughness: 0.95 }, plain: { roughness: 0.5 },
  };
  /** The same finish and colour is always the same material, so fewer are compiled. */
  function paint(finish, colour, extra) {
    const key = finish + colour + (extra ? JSON.stringify(extra) : '');
    if (!materials.has(key)) {
      const { on, ...rest } = FINISH[finish];
      materials.set(key, new THREE.MeshStandardMaterial({ color: colour, ...rest, ...(on && surface(on)), ...extra }));
    }
    return materials.get(key);
  }
  function add(geometry, material, at = [0, 0, 0], parent = scene) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  /** One warm flame that fades with distance and throws long shadows, against cold moonlight. */
  function light(from, towards, strength, { fill: soft = 0.35, angle = 0.62 } = {}) {
    power = strength;
    lamp = new THREE.SpotLight('#ffcb92', strength, 0, angle, 1, 2);
    lamp.position.set(...from);
    lamp.target.position.set(...towards);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.camera.near = 2;
    lamp.shadow.camera.far = 40;
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.03;
    lamp.shadow.radius = 5;
    const moon = new THREE.DirectionalLight('#6f95ea', 0.75);
    moon.position.set(towards[0] + 9, towards[1] + 5, towards[2] + 1);
    moon.target.position.set(...towards);
    scene.add(lamp, lamp.target, moon, moon.target, new THREE.HemisphereLight('#7f93c4', '#2c1a12', soft));
  }
  function wall(z, wide = 34, x = 0, y = 2, colour = '#6c7284') {
    return add(spread(new THREE.PlaneGeometry(wide, wide * 0.6), wide, wide * 0.6), paint('wall', colour), [x, y, z]);
  }
  /** A cobweb in a corner, reaching right and down from its position. */
  function web(size, at, turn = 0, opacity = 0.34) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).translate(size / 2, -size / 2, 0),
      new THREE.MeshBasicMaterial({ map: texture('web'), transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, color: '#8f8a86' }));
    mesh.position.set(...at);
    mesh.rotation.y = turn;
    scene.add(mesh);
  }

  function tick(now) {
    frame = 0;
    if (closed) return;
    const seconds = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    clock += seconds;
    const moving = show.draw?.(seconds, clock);
    if (lamp && !still) lamp.intensity = power * (1 + Math.sin(clock * 7.1) * 0.035 + Math.sin(clock * 12.7 + 1) * 0.03 + Math.sin(clock * 3.3) * 0.03);
    renderer.shadowMap.needsUpdate = renderer.shadowMap.needsUpdate || Boolean(moving);
    renderer.render(scene, camera);
    if (moving) frame = view.requestAnimationFrame(tick);
    else if (!still) timer = view.setTimeout(() => { timer = 0; last = performance.now() - FLICKER_MS; frame ||= view.requestAnimationFrame(tick); }, FLICKER_MS);
  }
  function wake() {
    if (closed) return;
    renderer.shadowMap.needsUpdate = true;
    if (frame) return;
    view.clearTimeout(timer);
    last = performance.now() - 16;
    frame = view.requestAnimationFrame(tick);
  }
  function layout() {
    if (closed || !body.clientWidth) return;
    if (width !== body.clientWidth || height !== body.clientHeight) {
      width = body.clientWidth;
      height = body.clientHeight;
      renderer.setPixelRatio(Math.min(2, view.devicePixelRatio || 1));
      renderer.setSize(width, height, false);
    }
    show.layout?.();
    wake();
  }
  const watcher = new view.ResizeObserver(layout);

  return {
    scene, camera, paint, add, light, wall, web, texture, still, wake, layout,
    /** Textures made for one opening are freed with it. */
    keep(thing) { own.push(thing); return thing; },
    /** Point the camera so that a world area `wide` by `tall` around `at` fits the given pixels. */
    aim({ rect, at, wide, tall, from }) {
      scale = Math.min(rect.w / wide, rect.h / tall);
      reach = height / scale / SPREAD;
      centre = [rect.x + rect.w / 2, rect.y + rect.h / 2];
      camera.aspect = width / height;
      camera.position.set(...at).addScaledVector(spot.set(...from).normalize(), reach);
      camera.lookAt(...at);
      camera.setViewOffset(width, height, width / 2 - centre[0], height / 2 - centre[1], width, height);
      camera.updateMatrixWorld();
    },
    /** Turn an object to face the camera over the middle of a rectangle of the page. Returns its size in world units. */
    face(object, rect, lift = 0) {
      const near = 1 - lift / reach;
      const x = (rect.x + rect.w / 2 - centre[0]) / scale * near;
      const y = -(rect.y + rect.h / 2 - centre[1]) / scale * near;
      object.position.set(x, y, lift - reach).applyMatrix4(camera.matrixWorld);
      object.quaternion.copy(camera.quaternion);
      return { w: rect.w / scale * near, h: rect.h / scale * near };
    },
    /** Lay an HTML control over a point in the scene, never smaller than a fingertip. */
    cover(node, point, wide, tall) {
      spot.copy(point);
      const size = scale * reach / camera.position.distanceTo(spot);
      spot.project(camera);
      const w = Math.max(44, wide * size);
      const h = Math.max(44, tall * size);
      node.style.left = `${((spot.x + 1) / 2 * width - w / 2).toFixed(1)}px`;
      node.style.top = `${((1 - spot.y) / 2 * height - h / 2).toFixed(1)}px`;
      node.style.width = `${w.toFixed(1)}px`;
      node.style.height = `${h.toFixed(1)}px`;
    },
    /** Where a touch meets the upright plane at depth z. */
    reachTo(x, y, z, out) {
      ray.setFromCamera({ x: x / width * 2 - 1, y: 1 - y / height * 2 }, camera);
      return out.copy(ray.ray.origin).addScaledVector(ray.ray.direction, (z - ray.ray.origin.z) / ray.ray.direction.z);
    },
    /** Begin drawing. The scene is laid out again whenever the page or one of `parts` changes size. */
    start(next, parts = []) {
      show = next;
      layout();
      for (const node of [body, ...parts]) watcher.observe(node);
    },
    dispose() {
      if (closed) return;
      closed = true;
      view.cancelAnimationFrame(frame);
      view.clearTimeout(timer);
      watcher.disconnect();
      canvas.remove();
      scene.traverse(node => {
        node.geometry?.dispose();
        if (node.isInstancedMesh || node.isLight) node.dispose();
        node.material?.dispose();
      });
      materials.forEach(material => material.dispose());
      own.forEach(thing => thing.dispose());
      if (shared !== gear) return;
      gear.lost = null;
      idle = setTimeout(freeShared, 60_000);
    },
  };
}

/** Page rectangle of a control, unaffected by the page being turned on its side. */
export function rectOf(node, body) {
  let x = 0;
  let y = 0;
  for (let at = node; at && at !== body; at = at.offsetParent) { x += at.offsetLeft; y += at.offsetTop; }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

/** Something to write on, made to fit the words laid over it: a wax tablet, a sheet or a carved stone. */
function sheet(bench, kind) {
  const group = new THREE.Group();
  const parts = [];
  const part = (material, z = 0) => { const mesh = bench.add(new THREE.BufferGeometry(), material, [0, 0, z], group); parts.push(mesh); return mesh; };
  let key;
  const make = {
    wax: () => {
      const frame = part(bench.paint('wood', '#86603c'));
      const wax = part(bench.paint('stone', '#6b332c', { roughness: 0.55, normalScale: new THREE.Vector2(0.35, 0.35) }), -0.02);
      const pins = part(bench.paint('metal', '#d09a4a'), 0.1);
      return (w, h) => {
        frame.geometry = border(w, h, 0.16, 0.26, 0.05);
        wax.geometry = block(w - 0.2, h - 0.2, 0.1, 0.02);
        pins.geometry = merge([-1, 1].flatMap(x => [-1, 1].map(y => ball(0.05, 14).translate(x * (w / 2 - 0.085), y * (h / 2 - 0.085), 0))));
      };
    },
    paper: () => {
      // A little light of its own keeps dark ink readable at the edge of the lamplight.
      const page = part(bench.paint('paper', '#efd5a2', { side: THREE.DoubleSide, emissive: '#6b4a22', emissiveIntensity: 0.55 }));
      const nails = part(bench.paint('metal', '#a87a40'), 0.05);
      return (w, h) => {
        const geometry = new THREE.PlaneGeometry(w, h, 44, 26);
        const { position, uv } = geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          const [x, y] = [position.getX(i), position.getY(i)];
          uv.setXY(i, x, y);
          const edge = Math.max(Math.abs(x) / (w / 2), Math.abs(y) / (h / 2));
          const rough = edge > 0.99 ? Math.sin(x * 9 + y * 7) * 0.018 + Math.sin(x * 23 - y * 19) * 0.014 : 0;
          const lower = clamp(-y / h * 2) ** 3;
          position.setXYZ(i, x * (1 + rough / w * 2), y * (1 + rough / h * 2), Math.sin(x * 2.1) * 0.025 + lower * 0.16);
        }
        geometry.computeVertexNormals();
        page.geometry = geometry;
        nails.geometry = merge([-1, 1].map(x => ball(0.055, 14).translate(x * (w / 2 - 0.11), h / 2 - 0.11, 0)));
      };
    },
    stone: () => {
      const slab = part(bench.paint('stone', '#b39a72'));
      const face = part(bench.paint('stone', '#f0dcb4', { emissive: '#8a6c40', emissiveIntensity: 0.55, normalScale: new THREE.Vector2(0.45, 0.45) }), 0.02);
      return (w, h) => {
        slab.geometry = border(w, h, 0.13, 0.46, 0.07);
        face.geometry = block(w - 0.16, h - 0.16, 0.24, 0.02);
      };
    },
  }[kind]();
  bench.scene.add(group);
  return {
    group,
    fit(rect, lift) {
      const { w, h } = bench.face(group, rect, lift);
      const next = `${w.toFixed(2)} ${h.toFixed(2)}`;
      if (key === next) return;
      key = next;
      parts.forEach(mesh => mesh.geometry.dispose());
      make(w, h);
    },
  };
}

/** A tarnished oil lamp, its wick at the group's origin. */
function oilLamp(bench, strength = 7) {
  const group = new THREE.Group();
  const bowl = turned([[0.001, -0.95], [0.34, -0.95], [0.37, -0.88], [0.2, -0.8], [0.3, -0.72], [0.62, -0.55], [0.72, -0.36], [0.62, -0.2], [0.4, -0.13], [0.3, -0.16], [0.001, -0.17]], 64).translate(-0.95, 0, 0);
  const nozzle = tube([[-0.55, -0.42, 0], [-0.25, -0.36, 0], [-0.05, -0.2, 0], [0, -0.05, 0]], 0.15, 24, 20);
  const loop = ring(0.3, 0.065, 40, 14).translate(-1.86, -0.3, 0);
  const lid = turned([[0.29, -0.15], [0.27, -0.09], [0.1, -0.03], [0.07, 0.02], [0.1, 0.07], [0.05, 0.12], [0.001, 0.13]], 40).translate(-0.95, 0, 0);
  bench.add(merge([bowl, nozzle, loop, lid]), bench.paint('metal', '#b5743a'), [0, 0, 0], group);
  const flame = new THREE.Mesh(turned([[0.001, 0], [0.08, 0.05], [0.125, 0.16], [0.105, 0.31], [0.05, 0.49], [0.001, 0.7]], 28, 4), new THREE.MeshBasicMaterial({ map: bench.texture('flame'), toneMapped: false }));
  // Undo the world-sized texture coordinates: the flame's colours run once from base to tip.
  spread(flame.geometry, 1, 1 / 0.7);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: bench.texture('glow'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
  halo.position.set(0, 0.25, -0.1);
  halo.scale.setScalar(3.4);
  const glow = new THREE.PointLight('#ff983a', strength, 12, 1.8);
  glow.position.set(0, 0.5, 0.6);
  group.add(flame, halo, glow);
  bench.scene.add(group);
  return {
    group,
    flicker(clock) {
      const wave = bench.still ? 0 : Math.sin(clock * 9) * 0.5 + Math.sin(clock * 14.3 + 1) * 0.5;
      flame.scale.set(1 - wave * 0.06, 1 + wave * 0.12, 1);
      flame.rotation.z = (wave + (bench.still ? 0 : Math.sin(clock * 2.3))) * 0.05;
      halo.material.opacity = 0.58 + wave * 0.06;
      glow.intensity = strength * (1 + wave * 0.12);
      return wave;
    },
  };
}

/** The king's stone likeness, half seen in the dark. */
function bust(bench, at, size, turn = 0) {
  const group = new THREE.Group();
  const stone = bench.paint('stone', '#b3a999', { normalScale: new THREE.Vector2(0.4, 0.4) });
  const { head, crown } = kingHead();
  bench.add(head, stone, [0, 0, 0], group);
  bench.add(crown, stone, [0, 0, 0], group);
  bench.add(turned([[0.36, -0.7], [0.42, -1.2], [0.7, -1.45], [1.25, -1.65], [1.4, -1.95], [1.1, -2.3], [0.6, -2.45], [0.7, -2.7], [0.9, -2.75], [0.001, -2.8]], 48).scale(1, 1, 0.62), stone, [0, 0, 0], group);
  group.position.set(...at);
  group.scale.setScalar(size);
  group.rotation.y = turn;
  bench.scene.add(group);
}

/** Heavy links hanging out of the dark. */
function hangChain(bench, at, count, size) {
  const link = ring(0.11, 0.03, 14, 6).scale(0.75, 1.35, 1);
  const chain = new THREE.InstancedMesh(link, bench.paint('metal', '#5d5148'), count);
  chain.castShadow = chain.receiveShadow = true;
  const pose = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    pose.position.set(0, i * -0.225, 0);
    pose.rotation.y = i % 2 * Math.PI / 2 + 0.4;
    pose.updateMatrix();
    chain.setMatrixAt(i, pose.matrix);
  }
  chain.position.set(...at);
  chain.scale.setScalar(size);
  bench.scene.add(chain);
}

/* ---------- Scales ---------- */

const ARM = 2.55;
const PIVOT = [0, 4.15, -0.7];
const DROP = 2.95;
const homeOf = n => V((n - 4) * 1.04, 0, 1.75);

export function balanceScene(bench) {
  const { add, paint } = bench;
  bench.wall(-5, 34, 1.5, 3.4);
  bench.light([-3.4, 8.8, 9], [0.6, 1.0, 0.4], 700, { fill: 0.8, angle: 0.8 });
  bust(bench, [-1.25, 3.05, -4], 0.92, 0.25);
  add(block(3.4, 0.36, 2, 0.07), paint('stone', '#6b665f'), [-1.25, 0.32, -4]);
  hangChain(bench, [1.35, 6.4, -3.6], 16, 1.1);
  hangChain(bench, [4.6, 7.2, -3.2], 17, 1.25);
  const wood = paint('wood', '#8d6844');
  // The table: thick boards, edge towards us.
  for (let n = 0; n < 4; n++) add(spread(block(26, 0.4, 1.62, 0.06), 1, 1, n * 1.37), wood, [n * 1.7 - 2, -0.2, 2.1 - n * 1.66]);
  add(block(26, 0.55, 0.2, 0.05), paint('wood', '#5d4128'), [0, -0.66, 2.7]);

  const bronze = paint('metal', '#c07c3c');
  const bright = paint('metal', '#dca24c');
  const stand = new THREE.Group();
  stand.position.set(0, 0, PIVOT[2]);
  bench.scene.add(stand);
  add(turned([[0.001, 0], [1.02, 0], [1.06, 0.07], [0.97, 0.17], [0.8, 0.2], [0.79, 0.29], [0.5, 0.4], [0.26, 0.56], [0.17, 0.8], [0.15, 1.3], [0.24, 1.42], [0.24, 1.52], [0.14, 1.62],
    [0.12, 2.7], [0.14, 3.1], [0.27, 3.24], [0.27, 3.36], [0.13, 3.46], [0.12, 3.9], [0.2, 3.98]], 36), bronze, [0, 0, 0], stand);
  // A pomegranate on top, the royal fruit of Judea.
  add(turned([[0.08, 4.36], [0.13, 4.44], [0.27, 4.54], [0.31, 4.7], [0.25, 4.87], [0.12, 4.95], [0.1, 5.0], [0.17, 5.1], [0.05, 5.03], [0.001, 5.0]], 40), bright, [0, -0.05, 0], stand);
  add(merge([[0.97, 0.17], [0.82, 0.24]].map(([r, y]) => ring(r, 0.025).rotateX(Math.PI / 2).translate(0, y, 0))), bright, [0, 0, 0], stand);

  const beam = new THREE.Group();
  beam.position.set(...PIVOT);
  bench.scene.add(beam);
  const outline = new THREE.Shape();
  outline.moveTo(-ARM - 0.12, 0.08);
  outline.quadraticCurveTo(-1.3, 0.09, -0.75, 0.23).quadraticCurveTo(0, 0.41, 0.75, 0.23).quadraticCurveTo(1.3, 0.09, ARM + 0.12, 0.08);
  outline.lineTo(ARM + 0.12, -0.08).quadraticCurveTo(1.2, -0.17, 0.7, -0.15).quadraticCurveTo(0, -0.37, -0.7, -0.15).quadraticCurveTo(-1.2, -0.17, -ARM - 0.12, -0.08);
  add(cut(outline, 0.2, 0.04, { curve: 24 }), bronze, [0, 0, 0], beam);
  add(merge([spread(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 36), 1, 0.5).rotateX(Math.PI / 2), ball(0.115).translate(0, 0, 0.21),
    ...[-1, 1].map(side => ball(0.125).translate(side * (ARM + 0.1), 0, 0)),
    ...[-1, 1].map(side => ring(0.1, 0.028, 24).translate(side * ARM, -0.14, 0))]), bright, [0, 0, 0], beam);
  // The needle hangs from the beam in front of a small dial, so a tilt also reads in the middle.
  add(merge([block(0.05, 1, 0.04, 0.015).translate(0, -0.62, 0.3), turned([[0.07, 0.1], [0.05, 0], [0.001, -0.12]], 16).translate(0, -1.2, 0.3)]), paint('plain', '#c0242a'), [0, 0, 0], beam);
  add(new THREE.RingGeometry(1.05, 1.34, 40, 1, Math.PI * 1.5 - 0.42, 0.84).translate(0, 0, 0.2), paint('paper', '#f4e0b8', { side: THREE.DoubleSide }), [0, PIVOT[1], 0], stand);
  add(merge([-0.3, -0.15, 0, 0.15, 0.3].map(a => new THREE.PlaneGeometry(0.03, a ? 0.12 : 0.22).translate(0, -1.2, 0.21).rotateZ(a))), paint('plain', '#1d100e'), [0, PIVOT[1], 0], stand);

  const dish = merge([
    turned([[0.001, -0.3], [0.5, -0.28], [1.0, -0.18], [1.36, 0], [1.5, 0.12], [1.56, 0.13], [1.55, 0.07], [1.42, -0.06], [1.04, -0.25], [0.5, -0.36], [0.001, -0.38]], 44),
    ring(1.53, 0.05, 56, 7).rotateX(Math.PI / 2).translate(0, 0.12, 0),
    turned([[0.001, -0.36], [0.16, -0.38], [0.12, -0.48], [0.001, -0.54]], 24),
  ]);
  const link = ring(0.062, 0.019, 10, 4).scale(0.72, 1.25, 1);
  const LINKS = 19;
  const lit = new THREE.MeshBasicMaterial({ color: '#ffd56b', toneMapped: false });
  const pans = [-1, 1].map(side => {
    const group = new THREE.Group();
    add(dish, bronze, [0, 0, 0], group);
    const glow = new THREE.Mesh(ring(1.62, 0.055, 72).rotateX(Math.PI / 2).translate(0, 0.12, 0), lit);
    glow.visible = false;
    group.add(glow);
    const chain = new THREE.InstancedMesh(link, bright, LINKS * 3);
    chain.castShadow = true;
    const pose = new THREE.Object3D();
    const top = V(0, DROP - 0.24, 0);
    for (let c = 0; c < 3; c++) {
      const angle = -Math.PI / 2 + c * TAU / 3;
      const foot = V(Math.cos(angle) * 1.5, 0.14, Math.sin(angle) * 1.5);
      const along = top.clone().sub(foot).normalize();
      for (let i = 0; i < LINKS; i++) {
        pose.position.lerpVectors(foot, top, (i + 0.5) / LINKS);
        pose.quaternion.setFromUnitVectors(V(0, 1, 0), along);
        pose.rotateY(i % 2 * Math.PI / 2);
        pose.updateMatrix();
        chain.setMatrixAt(c * LINKS + i, pose.matrix);
      }
    }
    group.add(chain);
    add(turned([[0.001, DROP - 0.2], [0.09, DROP - 0.23], [0.12, DROP - 0.3], [0.001, DROP - 0.34]], 24), bright, [0, 0, 0], group);
    bench.scene.add(group);
    return { group, glow, side, turn: 0, spin: 0 };
  });

  const shapes = bagShapes();
  const cloth = paint('cloth', '#e8a02c');
  const pale = paint('cloth', '#ffc95a', { emissive: '#a05a08' });
  const string = paint('cloth', '#8a2020');
  const token = turned([[0.001, -0.028], [0.23, -0.028], [0.252, 0], [0.23, 0.02], [0.001, 0.02]], 32, 1).rotateX(Math.PI / 2);
  const rim = ring(0.245, 0.024, 30, 6);
  const numbers = Array.from({ length: 9 }, () => bench.keep(drawn(128, 128, () => {})));
  function writeNumbers() {
    numbers.forEach((texture, n) => {
      const ctx = texture.image.getContext('2d');
      fill(ctx, '#f7e6c2');
      ctx.fillStyle = '#1c0d10';
      ctx.font = '700 106px "NC Title", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(n + 1), 64, 102);
      texture.needsUpdate = true;
    });
    bench.wake();
  }
  writeNumbers();
  document.fonts.load('700 106px "NC Title"', '123456789').then(writeNumbers, () => {});
  const mark = new THREE.RingGeometry(0.34, 0.39, 48).rotateX(-Math.PI / 2);
  const bags = numbers.map((map, n) => {
    const group = new THREE.Group();
    const body = add(shapes.body, cloth, [0, 0, 0], group);
    body.rotation.y = n * 0.7 % 0.5;
    add(shapes.string, string, [0, 0, 0], group);
    const tag = new THREE.Group();
    tag.position.set(0, 0.38, 0.47);
    tag.rotation.x = -0.2;
    group.add(tag);
    add(token, paint('plain', '#f3dfb6'), [0, 0, 0], tag);
    add(new THREE.CircleGeometry(0.225, 40), new THREE.MeshStandardMaterial({ map, roughness: 0.75, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 }), [0, 0, 0.026], tag);
    add(rim, bright, [0, 0, 0.012], tag);
    bench.scene.add(group);
    // A worn ring with the bag's number stays on the table where it belongs.
    const home = homeOf(n);
    add(mark, paint('plain', '#3d2212'), [home.x, 0.006, home.z]).castShadow = false;
    add(new THREE.CircleGeometry(0.26, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, transparent: true, opacity: 0.5, color: '#a06c40' }), [home.x, 0.008, home.z]).castShadow = false;
    return { group, body, from: home.clone(), t: 1, where: 0, slot: 0, count: 1, held: null, lift: 0 };
  });

  let goal = 0;
  let angle = 0;
  let speed = 0;
  let judder = 0;
  let chosen = null;
  let covers = [];
  const at = V(0, 0, 0);

  const panAt = (side, turn, out) => out.set(PIVOT[0] + side * ARM * Math.cos(turn), PIVOT[1] + side * ARM * Math.sin(turn) - 0.1 - DROP, PIVOT[2]);
  /** Bags sit three across and pile upwards, so every number stays in sight. */
  function restAt(n, turn, out) {
    const bag = bags[n];
    if (!bag.where) return out.copy(homeOf(n));
    const row = Math.floor(bag.slot / 3);
    const inRow = Math.min(3, bag.count - row * 3);
    panAt(bag.where === 1 ? -1 : 1, turn, out);
    out.x += (bag.slot % 3 - (inRow - 1) / 2) * 0.94;
    out.y += 0.05 + row * 0.74;
    out.z += 0.66 - row * 0.2;
    return out;
  }
  function coverBags() {
    covers.forEach((node, n) => {
      restAt(n, goal, at);
      at.y += 0.46;
      at.z += 0.3;
      bench.cover(node, at, 0.96, 1.05);
    });
  }

  const tablet = sheet(bench, 'wax');
  return {
    set covers(nodes) { covers = nodes; },
    layout(rect, noteRect) {
      bench.aim({ rect, at: [0, 2.06, 0], wide: 10.05, tall: 5.75, from: [0, 0.31, 1] });
      tablet.fit(noteRect, 2.2);
      coverBags();
    },
    pose(next, { tilt, gone, taking, pick }) {
      const counts = [0, 0, 0];
      bags.forEach((bag, n) => {
        const where = next[n];
        if (where !== bag.where) { bag.from.copy(bag.group.position); bag.t = 0; }
        bag.where = where;
        bag.slot = counts[where]++;
        bag.group.visible = !gone.includes(n);
        bag.body.material = taking && pick === n ? pale : cloth;
      });
      bags.forEach(bag => { bag.count = counts[bag.where]; });
      goal = -tilt * 0.155;
      chosen = taking ? pick : null;
      coverBags();
      bench.wake();
    },
    /** Set the beam swinging. The last word on where it stops is pose(). */
    swing(loud) {
      speed += goal ? 0 : 0.9;
      judder = loud ? 0.9 : 0;
      bench.wake();
    },
    /** Which pan is under a touch: 1 left, 2 right, 0 the table. */
    zone(x, y) {
      bench.reachTo(x, y, PIVOT[2] + 0.6, at);
      return at.y < 0.42 ? 0 : at.x < 0 ? 1 : 2;
    },
    drag(n, x, y) {
      const bag = bags[n];
      bag.held ??= V(0, 0, 0);
      bench.reachTo(x, y, 1.5, bag.held);
      bag.held.y = Math.max(0.05, bag.held.y - 0.5);
      const zone = this.zone(x, y);
      pans.forEach(pan => { pan.glow.visible = zone === (pan.side < 0 ? 1 : 2); });
      bench.wake();
    },
    drop(n) {
      const bag = bags[n];
      if (bag.held) { bag.from.copy(bag.group.position); bag.t = 0; bag.held = null; }
      pans.forEach(pan => { pan.glow.visible = false; });
      bench.wake();
    },
    draw(seconds, clock) {
      let moving = false;
      judder = bench.still ? 0 : Math.max(0, judder - seconds);
      if (bench.still) angle = goal;
      else {
        speed += ((goal - angle) * 46 - speed * 3.4) * seconds;
        angle += speed * seconds;
        if (Math.abs(goal - angle) + Math.abs(speed) > 0.0015) moving = true; else { angle = goal; speed = 0; }
      }
      const shake = judder ? Math.sin(clock * 90) * 0.014 * judder : 0;
      beam.rotation.z = angle + shake;
      for (const pan of pans) {
        panAt(pan.side, angle + shake, pan.group.position);
        pan.spin += (-pan.turn * 30 - pan.spin * 3 + speed * 6) * seconds;
        pan.turn = bench.still ? 0 : pan.turn + pan.spin * seconds;
        pan.group.rotation.z = pan.turn * 0.06;
      }
      bags.forEach((bag, n) => {
        const { group } = bag;
        if (bag.held) {
          group.position.lerp(bag.held, bench.still ? 1 : 1 - Math.exp(-30 * seconds));
          group.rotation.z = clamp((bag.held.x - group.position.x) * -0.5, -0.3, 0.3);
          if (group.position.distanceTo(bag.held) > 0.01) moving = true;
          return;
        }
        restAt(n, angle + shake, at);
        const lift = chosen === n ? 0.42 : 0;
        bag.lift += (lift - bag.lift) * (bench.still ? 1 : 1 - Math.exp(-14 * seconds));
        if (Math.abs(lift - bag.lift) > 0.004) moving = true; else bag.lift = lift;
        if (bag.t < 1) {
          bag.t = bench.still ? 1 : Math.min(1, bag.t + seconds / 0.34);
          moving = true;
          const t = ease(bag.t);
          group.position.lerpVectors(bag.from, at, t);
          group.position.y += Math.sin(t * Math.PI) * 0.5;
        } else group.position.copy(at);
        group.position.y += bag.lift;
        group.rotation.z = 0;
      });
      return moving || judder > 0;
    },
  };
}

/* ---------- Archive ---------- */

const CELL = [1.34, 1.5];
const cellAt = n => V((n % 4 - 1.5) * CELL[0], (1 - Math.floor(n / 4)) * CELL[1], 0);

export function shelfScene(bench) {
  const { add, paint } = bench;
  bench.wall(-3.4, 30, 3, 1);
  bench.light([2.6, 4.6, 9.4], [1.4, -0.2, 0], 300, { fill: 0.9, angle: 0.75 });
  const [w, h] = [CELL[0] * 4, CELL[1] * 3];
  const wood = paint('wood', '#805a38');
  const edge = paint('wood', '#98704a');
  add(block(w, h, 0.1, 0.02), paint('wood', '#38261a'), [0, 0, -0.62]);
  const deep = 1.25;
  for (const side of [-1, 1]) add(spread(block(h + 0.2, 0.24, deep, 0.05), 1, 1, side), edge, [side * (w / 2 + 0.1), 0, 0]).rotation.z = Math.PI / 2;
  for (let row = 0; row < 3; row++) add(spread(block(w, 0.17, deep, 0.045), 1, 1, row * 0.77), edge, [0, (1 - row) * CELL[1] - CELL[1] / 2 + 0.02, 0]);
  add(block(w + 0.62, 0.52, deep + 0.1, 0.06), wood, [0, h / 2 + 0.24, 0]);
  add(block(w + 0.9, 0.14, deep + 0.4, 0.06), edge, [0, h / 2 + 0.55, 0]);
  add(block(w + 0.62, 0.2, deep + 0.2, 0.06), wood, [0, -h / 2 - 0.09, 0]);
  // Carved kings watch from above the scrolls.
  const { head, crown } = kingHead(38);
  for (const n of [-1.5, -0.5, 0.5, 1.5]) for (const part of [head, crown]) {
    const face = add(part, paint('wood', '#ad8154'), [n * CELL[0], h / 2 + 0.235, 0.62]);
    face.scale.set(0.2, 0.2, 0.17);
  }
  bench.web(1.1, [-w / 2, h / 2 - 0.02, 0.55], 0.5);
  bench.web(0.7, [-w / 2, -CELL[1] / 2, 0.5], 0.7);
  // An arch over every scroll.
  const arch = new THREE.Shape();
  arch.moveTo(-CELL[0] / 2, 0.02);
  arch.lineTo(-CELL[0] / 2, 0.36).lineTo(CELL[0] / 2, 0.36).lineTo(CELL[0] / 2, 0.02).lineTo(CELL[0] / 2 - 0.09, 0.02);
  arch.quadraticCurveTo(CELL[0] / 2 - 0.12, 0.28, 0, 0.29).quadraticCurveTo(-CELL[0] / 2 + 0.12, 0.28, -CELL[0] / 2 + 0.09, 0.02);
  const arches = [];
  const posts = [];
  for (let n = 0; n < 12; n++) {
    const { x, y } = cellAt(n);
    arches.push(cut(arch, 0.12, 0.02, { segments: 1, curve: 12 }).translate(x, y + CELL[1] / 2 - 0.33, 0.4));
    if (n % 4) posts.push(cut(slabShape(0.1, CELL[1] - 0.1, 0.03), deep - 0.2, 0.03, { segments: 2, curve: 1 }).translate(x - CELL[0] / 2, y, -0.05));
  }
  add(merge([...arches, ...posts]), wood);

  const shapes = scrollShapes();
  const seals = ['star', 'moon', 'fish'].map(name => glyph(name, 0.13, 0.05));
  const parchment = paint('paper', '#f2dcae');
  const ends = [paint('wood', '#80451f', { roughness: 0.5 }), paint('metal', '#f4f8ff', { roughness: 0.42 })];
  const chalk = bench.keep(drawn(128, 128, ctx => {
    const random = seeded(11);
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[18, 16, 112, 112], [110, 18, 16, 110]]) for (let i = 0; i < 26; i++) {
      const [a, b] = [random() * 9 - 4.5, random() * 9 - 4.5];
      ctx.strokeStyle = `rgba(255,${90 + random() * 40},${70 + random() * 30},${0.35 + random() * 0.4})`;
      ctx.lineWidth = 1 + random() * 3;
      ctx.beginPath();
      ctx.moveTo(x0 + a, y0 + b);
      ctx.lineTo(x1 + b, y1 + a);
      ctx.stroke();
    }
  }));
  const crossShape = new THREE.PlaneGeometry(1.05, 1.25);
  const crossPaint = new THREE.MeshBasicMaterial({ map: chalk, transparent: true, depthWrite: false, toneMapped: false });
  const veilShape = new THREE.PlaneGeometry(CELL[0] - 0.12, CELL[1] - 0.18);
  const veil = new THREE.MeshBasicMaterial({ color: '#0a0608', transparent: true, opacity: 0.55, depthWrite: false });
  const halo = new THREE.Mesh(border(CELL[0] - 0.04, CELL[1] - 0.12, 0.07, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: '#ffcf5c', toneMapped: false }));
  halo.visible = false;
  bench.scene.add(halo);
  const clues = sheet(bench, 'paper');
  let scrolls = [];
  let picked = null;
  let covers = [];
  let look = 1;
  const stand = new THREE.Object3D();
  const spot = V(0, 0, 0);
  const turn = new THREE.Quaternion();
  const across = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
  const upright = new THREE.Quaternion();

  function make([ribbon, seal, end], n) {
    const group = new THREE.Group();
    add(shapes.roll, parchment, [0, 0, 0], group);
    add(shapes.ends, ends[end], [0, 0, 0], group);
    add(shapes.ribbon, paint('cloth', RIBBON_COLOURS[ribbon], { roughness: 0.6, side: THREE.DoubleSide, emissive: RIBBON_COLOURS[ribbon], emissiveIntensity: 0.12 }), [0, 0, 0], group);
    const stamp = new THREE.Group();
    stamp.position.set(0, 0, 0.325);
    add(shapes.seal, paint('plain', '#1f1418', { roughness: 0.32 }), [0, 0, 0], stamp);
    add(seals[seal], paint('plain', '#ffe6b0', { emissive: '#ffd890', emissiveIntensity: 0.28 }), [0, 0, 0.012], stamp);
    group.add(stamp);
    const home = cellAt(n).add(V(0, -0.02, 0.12));
    const cross = new THREE.Mesh(crossShape, crossPaint);
    const shade = new THREE.Mesh(veilShape, veil);
    cross.position.copy(home).add(spot.set(0, 0, 0.58));
    shade.position.copy(home).add(spot.set(0, 0, 0.54));
    cross.renderOrder = 1;
    cross.visible = shade.visible = false;
    bench.scene.add(group, cross, shade);
    return { group, stamp, cross, shade, t: 0, home };
  }

  return {
    set covers(nodes) { covers = nodes; },
    fill(list) {
      for (const { group, cross, shade } of scrolls) bench.scene.remove(group, cross, shade);
      scrolls = list.map(make);
      bench.layout();
    },
    layout(rect, lookRect, clueRect) {
      bench.aim({ rect, at: [0, 0.2, 0.5], wide: w + 0.95, tall: h + 0.8, from: [0.05, 0.05, 1] });
      clues.fit(clueRect, 0.3);
      const size = bench.face(stand, lookRect, 1.2);
      look = Math.min(size.w / 1.5, size.h / 0.72, 2.6);
      covers.forEach((node, n) => { bench.cover(node, cellAt(n).add(V(0, 0.02, 0.12)), CELL[0], CELL[1]); });
    },
    pose({ chosen, crossed, gone }) {
      picked = chosen;
      scrolls.forEach((scroll, n) => {
        // A scroll someone has taken stays as a shadow of itself, because clues can speak about its neighbours.
        scroll.gone = gone.includes(n);
        scroll.cross.visible = crossed.has(n) && n !== chosen;
        scroll.shade.visible = (crossed.has(n) || scroll.gone) && n !== chosen;
      });
      halo.visible = chosen !== null;
      if (chosen !== null) halo.position.copy(cellAt(chosen)).add(spot.set(0, 0.02, 0.62));
      bench.wake();
    },
    draw(seconds) {
      let moving = false;
      scrolls.forEach((scroll, n) => {
        const goal = Number(n === picked);
        if (scroll.t !== goal) {
          const step = bench.still ? 1 : seconds / 0.42;
          scroll.t = goal ? Math.min(1, scroll.t + step) : Math.max(0, scroll.t - step * 1.4);
          moving = true;
        }
        const t = scroll.t * scroll.t * (3 - 2 * scroll.t);
        const { group, stamp, home } = scroll;
        group.position.lerpVectors(home, stand.position, t);
        group.position.z += Math.sin(t * Math.PI) * 1.6 - (scroll.gone ? 0.25 * (1 - t) : 0);
        turn.copy(stand.quaternion).multiply(across);
        group.quaternion.slerpQuaternions(upright.identity(), turn, t);
        group.rotateY(Math.sin(t * Math.PI) * 1.6);
        stamp.rotation.z = -Math.PI / 2 * t;
        group.scale.setScalar((scroll.gone ? 0.78 : 0.92) * (1 - t) + look * t);
      });
      return moving;
    },
  };
}

/* ---------- Rack ---------- */

const TILE = 1.62;
const slotX = place => (place - 1.5) * (TILE + 0.12);
const TILE_COLOURS = [['sun', '#e8920c'], ['moon', '#3f6ec4'], ['fish', '#14807c'], ['jar', '#b81f22']];

export function rackScene(bench) {
  const { add, paint } = bench;
  bench.wall(-2.6, 30, 1.5, 0.6);
  bench.light([-3, 6.6, 9], [1.4, -0.4, 0], 470, { fill: 0.8, angle: 0.75 });
  const wood = paint('wood', '#805a38');
  const bronze = paint('metal', '#b8763a');
  const bright = paint('metal', '#dca24c');
  const wide = (TILE + 0.12) * 4 + 0.62;
  // A stone ledge below, and the frame standing on it.
  add(block(30, 1.1, 3.4, 0.12), paint('stone', '#7d746a'), [0, -2.0, 0.2]);
  add(border(wide, TILE + 0.74, 0.31, 0.85, 0.07), wood);
  add(block(wide - 0.3, TILE + 0.4, 0.1, 0.02), paint('wood', '#2b1c14'), [0, 0, -0.3]);
  add(block(wide + 0.36, 0.26, 1.15, 0.08), wood, [0, TILE / 2 + 0.47, 0]);
  add(block(wide + 0.36, 0.3, 1.25, 0.08), wood, [0, -TILE / 2 - 0.5, 0]);
  add(merge([-1, 1].flatMap(x => [-1, 1].map(y => block(0.62, 0.62, 0.1, 0.04).translate(x * (wide / 2 - 0.28), y * (TILE / 2 + 0.1), 0.46)))), bronze);
  add(merge(Array.from({ length: 11 }, (_, n) => ball(0.07, 16).scale(1, 1, 0.6).translate((n - 5) * wide / 11, TILE / 2 + 0.47, 0.58))), bright);
  // The king watches over the rack.
  const { head, crown } = kingHead();
  for (const part of [head, crown]) add(part, bronze, [0, TILE / 2 + 0.92, 0.18]).scale.set(0.44, 0.44, 0.4);
  hangChain(bench, [-3.1, 5.4, -1.6], 17, 1);
  hangChain(bench, [2.6, 5.4, -1.8], 15, 1);
  bench.web(1.2, [-wide / 2 + 0.05, TILE / 2 + 0.36, 0.5], 0, 0.3);
  const lamp = oilLamp(bench, 5);
  lamp.group.position.set(-3.05, -0.98, 1.75);
  lamp.group.scale.setScalar(0.5);

  const stone = paint('stone', '#efd8aa');
  const rim = border(TILE, TILE, 0.12, 0.2, 0.05);
  const slab = block(TILE, TILE, 0.42, 0.07);
  const ringShape = border(TILE + 0.1, TILE + 0.1, 0.07, 0.12, 0.02);
  const lit = new THREE.MeshBasicMaterial({ color: '#ffd56b', toneMapped: false });
  const tiles = TILE_COLOURS.map(([name, colour], n) => {
    const group = new THREE.Group();
    add(spread(slab.clone(), 1, 1, n * 0.9), stone, [0, 0, 0], group);
    add(rim, stone, [0, 0, 0.2], group);
    add(glyph(name, 0.53, 0.2), paint('stone', colour, { roughness: 0.55, emissive: colour, emissiveIntensity: 0.14 }), [0, 0.18, 0.2], group);
    const glow = new THREE.Mesh(ringShape, lit);
    glow.position.z = 0.24;
    glow.visible = false;
    group.add(glow);
    bench.scene.add(group);
    return { group, glow, x: 0, z: 0.1, held: null, ready: false };
  });

  // The pull handle: a bronze box with a slot, an arm and a red grip.
  const box = V(wide / 2 + 0.78, 0, 0);
  const lever = new THREE.Group();
  lever.position.set(box.x, 0, -0.1);
  add(block(0.86, TILE + 0.74, 0.62, 0.08), bronze, [box.x, 0, -0.1]);
  add(block(0.3, TILE + 0.1, 0.1, 0.03), paint('plain', '#120a0a'), [box.x, 0, 0.2]);
  add(merge([-1, 1].flatMap(x => [-1, 1].map(y => ball(0.06, 16).translate(x * 0.31, y * 1.02, 0.22)))), bright, [box.x, 0, 0]);
  add(spread(new THREE.CylinderGeometry(0.075, 0.095, 1.25, 28), 0.5, 1).rotateX(Math.PI / 2).translate(0, 0, 0.62), paint('metal', '#cfd6e0'), [0, 0, 0], lever);
  add(turned([[0.001, -0.6], [0.14, -0.58], [0.21, -0.48], [0.17, -0.36], [0.2, 0], [0.17, 0.36], [0.21, 0.48], [0.14, 0.58], [0.001, 0.6]], 36).rotateZ(Math.PI / 2).translate(0, 0, 1.28), paint('wood', '#d0232a', { roughness: 0.4 }), [0, 0, 0], lever);
  bench.scene.add(lever);
  const clues = sheet(bench, 'stone');

  let order = [0, 1, 2, 3];
  let chosen = null;
  let covers = [];
  let handle = null;
  let pull = 0;
  let pulling = 0;
  let held = false;
  let knock = 0;
  const at = V(0, 0, 0);
  const nearest = x => clamp(Math.round(x / (TILE + 0.12) + 1.5), 0, 3);

  return {
    covers(tileNodes, handleNode) { covers = tileNodes; handle = handleNode; },
    layout(rect, clueRect) {
      bench.aim({ rect, at: [0.62, 0.16, 0.2], wide: wide + 2.0, tall: 3.7, from: [0.06, 0.15, 1] });
      clues.fit(clueRect, 2.6);
      covers.forEach((node, place) => bench.cover(node, V(slotX(place), 0, 0.4), TILE + 0.1, TILE + 0.24));
      bench.cover(handle, V(box.x, 0, 0.9), 1.05, 2.6);
    },
    pose(next, pick) { order = next; chosen = pick; bench.wake(); },
    /** Move a tile with the finger. Returns the slot it is over. */
    drag(place, x, y) {
      const tile = tiles[order[place]];
      bench.reachTo(x, y, 0.8, at);
      tile.held = clamp(at.x, slotX(0) - 0.2, slotX(3) + 0.2);
      bench.wake();
      return nearest(tile.held);
    },
    drop() { tiles.forEach(tile => { tile.held = null; }); bench.wake(); },
    /** Pull the handle by hand. Returns how far down it is, 0 to 1. */
    hold(x, y) {
      bench.reachTo(x, y, 1.1, at);
      held = true;
      pull = clamp((0.62 - at.y) / 1.24);
      bench.wake();
      return pull;
    },
    release() { held = false; bench.wake(); },
    pull() { pulling = 0.42; bench.wake(); },
    /** The mechanism answers: a heavy knock when something is wrong. */
    knock() { knock = 0.5; bench.wake(); },
    draw(seconds, clock) {
      let moving = false;
      const towards = (from, to, rate) => {
        const next = bench.still ? to : from + (to - from) * (1 - Math.exp(-rate * seconds));
        if (Math.abs(next - to) < 0.003) return to;
        moving = true;
        return next;
      };
      lamp.flicker(clock);
      knock = bench.still ? 0 : Math.max(0, knock - seconds);
      pulling = bench.still ? 0 : Math.max(0, pulling - seconds);
      const jolt = knock ? Math.sin(clock * 70) * 0.05 * knock : 0;
      order.forEach((name, place) => {
        const tile = tiles[name];
        const up = tile.held !== null || chosen === place;
        if (!tile.ready) { tile.x = slotX(place); tile.ready = true; }
        tile.x = towards(tile.x, tile.held ?? slotX(place), tile.held === null ? 15 : 34);
        // Passing tiles go over and under each other instead of through.
        const travel = Math.min(1, Math.abs(tile.x - slotX(place)));
        tile.z = towards(tile.z, up ? 0.8 : 0.1 + (travel > 0.05 ? travel * (name % 2 ? 0.6 : 0.15) : 0), 18);
        tile.group.position.set(tile.x + jolt, up ? 0.04 : 0, tile.z);
        tile.glow.visible = up;
      });
      if (!held) pull = towards(pull, pulling ? 1 : 0, pulling ? 16 : 9);
      lever.rotation.x = -0.5 + pull * 1.05;
      return moving || knock > 0 || pulling > 0;
    },
  };
}

/* ---------- Lamp ---------- */

/** Lines of a hurried hand, too worn to read, so nobody doubts where the real message is. */
const scribble = () => drawn(1024, 64, ctx => {
  const random = seeded(19);
  ctx.strokeStyle = '#3a1c0a';
  ctx.lineCap = 'round';
  for (let x = 12; x < 990;) {
    const end = Math.min(1000, x + 24 + random() * 74);
    while (x < end) {
      const [tall, lean] = [9 + random() * 11, random() * 6 - 3];
      ctx.lineWidth = 1.6 + random() * 1.9;
      ctx.beginPath();
      ctx.moveTo(x, 32 - tall * random());
      ctx.quadraticCurveTo(x + 7 + lean, 26 - tall * 0.4, x + 5 + lean, 32 + tall * 0.5);
      if (random() > 0.5) ctx.quadraticCurveTo(x + 9, 40 + tall * 0.3, x + 12, 34);
      ctx.stroke();
      x += 10 + random() * 5;
    }
    x += 13;
  }
});

export function lampScene(bench) {
  const { add, paint } = bench;
  bench.wall(-4, 30, 2, 1);
  bench.light([-4, 5, 9], [0.6, -0.2, 0], 130, { fill: 0.4, angle: 0.7 });
  const wood = paint('wood', '#805a38');
  for (let n = 0; n < 3; n++) add(spread(block(30, 0.4, 1.7, 0.06), 1, 1, n * 1.3), wood, [n * 1.3, -2.6, 1.6 - n * 1.74]);
  const lamp = oilLamp(bench);
  const glow = bench.keep(bench.texture('glow').clone());
  const paper = paint('paper', '#e2c48c', { side: THREE.DoubleSide, emissive: '#ffa63c', emissiveIntensity: 1.1 });
  paper.emissiveMap = glow;
  const page = add(new THREE.BufferGeometry(), paper);
  const rods = add(new THREE.BufferGeometry(), paint('wood', '#5f4026'));
  const caps = add(new THREE.BufferGeometry(), paint('metal', '#c98f42'));
  const ink = add(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: bench.keep(scribble()), transparent: true, opacity: 0.6, depthWrite: false }));
  ink.castShadow = false;
  const parts = [page, rods, caps, ink];
  let size = { w: 1, h: 1 };
  let warm = [0.5, 0.5];
  let goal = [0.5, 0.5];
  let touched = false;

  function shape({ w, h }) {
    parts.forEach(mesh => mesh.geometry.dispose());
    const flat = new THREE.PlaneGeometry(w, h, 60, 40);
    const { position, uv } = flat.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y] = [position.getX(i), position.getY(i)];
      const up = y / (h / 2);
      // Rolled at both ends, torn down the sides, flat where the writing is.
      const torn = Math.abs(x) > w / 2 - 0.01 ? Math.sin(up * 17) * 0.03 + Math.sin(up * 41) * 0.018 : 0;
      position.setXYZ(i, x + torn, y, Math.max(0, Math.abs(up) - 0.84) ** 2 * 7);
      uv.setXY(i, x, y);
    }
    flat.computeVertexNormals();
    // The glow is laid out from corner to corner, apart from the papyrus grain.
    flat.setAttribute('uv1', new THREE.PlaneGeometry(w, h, 60, 40).attributes.uv);
    page.geometry = flat;
    rods.geometry = merge([-1, 1].map(side => turned([[0.12, -w / 2 - 0.15], [0.145, 0], [0.12, w / 2 + 0.15]], 32).rotateZ(Math.PI / 2).translate(0, side * h / 2, 0.1)));
    const cap = side => turned([[0.001, 0], [0.19, 0], [0.21, 0.05], [0.19, 0.12], [0.1, 0.16], [0.14, 0.24], [0.08, 0.32], [0.001, 0.33]], 32).rotateZ(-side * Math.PI / 2).translate(side * (w / 2 + 0.14), 0, 0.1);
    caps.geometry = merge([-1, 1].flatMap(y => [-1, 1].map(x => cap(x).translate(0, y * h / 2, 0))));
    ink.geometry = merge([1, -1].map(side => new THREE.PlaneGeometry(w * 0.86, w * 0.86 / 16).translate(0, side * h * 0.34, 0.014)));
  }

  paper.emissiveMap.channel = 1;
  return {
    /** `letter` is where the page goes, or null when there is nothing to read yet. */
    layout(rect, letter) {
      bench.aim({ rect, at: [0, 0, 0], wide: 9.6, tall: 5, from: [0, 0.05, 1] });
      parts.forEach(mesh => { mesh.visible = Boolean(letter); });
      if (letter) {
        parts.forEach(mesh => { size = bench.face(mesh, letter, 0.3); });
        shape(size);
        bench.reachTo(letter.x + 14, letter.y + letter.h * 0.8, 1.15, lamp.group.position);
      } else bench.reachTo(rect.x + rect.w * 0.55, rect.y + rect.h * 0.46, 0.5, lamp.group.position);
      lamp.group.scale.setScalar(letter ? 0.86 : 1.7);
    },
    /** Warm the page where the finger is, as fractions from the bottom left. */
    warm(x, y) { goal = [x, y]; touched = true; bench.wake(); },
    draw(seconds, clock) {
      const wave = lamp.flicker(clock);
      if (!touched) goal = [bench.still ? 0.5 : 0.5 + Math.sin(clock * 0.9) * 0.22, 0.5];
      const pace = bench.still ? 1 : 1 - Math.exp(-14 * seconds);
      warm = warm.map((value, n) => value + (goal[n] - value) * pace);
      const across = 3.6 + wave * 0.12;
      glow.repeat.set(size.w / across, size.h / across);
      glow.offset.set(0.5 - warm[0] * glow.repeat.x, 0.5 - warm[1] * glow.repeat.y);
      return touched && Math.hypot(goal[0] - warm[0], goal[1] - warm[1]) > 0.004;
    },
  };
}

/* ---------- Door ---------- */

export function doorScene(bench) {
  const { add, paint } = bench;
  bench.light([-3.4, 6, 9], [0.8, 0, 0], 470, { fill: 0.8, angle: 0.8 });
  const plank = [paint('wood', '#7a5534'), paint('wood', '#69472b'), paint('wood', '#87603c')];
  for (let n = 0; n < 13; n++) add(spread(block(14, 1.26, 0.5, 0.08), 1, 1, n * 1.7), plank[n * 5 % 3], [(n - 6) * 1.27, 0, -0.55]).rotation.z = Math.PI / 2;
  const iron = paint('metal', '#6a6470');
  const pale = paint('metal', '#a9a4ae');
  const bronze = paint('metal', '#c98f42');
  const band = add(block(18, 0.62, 0.16, 0.05), iron, [0, 0, -0.24]);
  const studs = add(merge(Array.from({ length: 27 }, (_, n) => ball(0.13, 20).scale(1, 1, 0.7).translate((n - 13) * 0.62, 0, 0))), bronze, [0, 0, -0.14]);
  const legs = merge([spread(new THREE.TorusGeometry(0.62, 0.15, 20, 48, Math.PI), 2, 1), ...[-1, 1].map(side => spread(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 28), 1, 0.6).translate(side * 0.62, -0.31, 0))]);
  const plate = block(2.3, 1.62, 0.62, 0.12, 0.3);
  const trim = border(2.12, 1.44, 0.1, 0.12, 0.04);
  const bagShape = bagShapes();
  const scrollShape = scrollShapes();
  const emblems = [
    group => {
      add(bagShape.body, paint('cloth', '#e8a02c'), [0, -0.52, 0.28], group).scale.setScalar(1.08);
      add(bagShape.string, paint('cloth', '#8a2020'), [0, -0.52, 0.28], group).scale.setScalar(1.08);
    },
    group => {
      const roll = new THREE.Group();
      roll.position.set(0, 0, 0.5);
      roll.rotation.z = Math.PI / 2 - 0.2;
      add(scrollShape.roll, paint('paper', '#f2dcae'), [0, 0, 0], roll);
      add(scrollShape.ends, paint('metal', '#f4f8ff', { roughness: 0.42 }), [0, 0, 0], roll);
      add(scrollShape.ribbon, paint('cloth', RIBBON_COLOURS[0], { side: THREE.DoubleSide }), [0, 0, 0], roll);
      add(scrollShape.seal, paint('plain', '#1f1418', { roughness: 0.32 }), [0, 0, 0.325], roll);
      add(glyph('star', 0.13, 0.05), paint('plain', '#ffe6b0'), [0, 0, 0.337], roll);
      group.add(roll);
    },
    group => TILE_COLOURS.forEach(([name, colour], n) => {
      add(block(0.43, 0.66, 0.2, 0.05), paint('stone', '#efd8aa'), [(n - 1.5) * 0.46, 0, 0.36], group);
      add(glyph(name, 0.17, 0.07), paint('stone', colour, { emissive: colour, emissiveIntensity: 0.14 }), [(n - 1.5) * 0.46, 0, 0.45], group);
    }),
  ];
  const gold = paint('metal', '#ffc862', { roughness: 0.42, emissive: '#7a4708', emissiveIntensity: 0.5 });
  const locks = emblems.map(emblem => {
    const group = new THREE.Group();
    const loop = add(legs, pale, [0, 0.95, 0], group);
    const body = add(plate, iron, [0, 0, 0], group);
    add(trim, bronze, [0, 0, 0.3], group);
    emblem(group);
    const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: bench.texture('glow'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    shine.position.z = -0.4;
    shine.scale.set(5.4, 4.6, 1);
    group.add(shine);
    bench.scene.add(group);
    return { group, loop, body, shine, note: sheet(bench, 'paper'), t: null, goal: 0 };
  });

  return {
    layout(rect, lockRects, noteRects) {
      bench.aim({ rect, at: [0, 0, 0], wide: 10, tall: 4.6, from: [0, 0.02, 1] });
      locks.forEach(({ group, note }, n) => {
        const size = bench.face(group, lockRects[n], 0.3);
        const scale = Math.min(size.w / 2.6, size.h / 2.62);
        group.scale.setScalar(scale);
        group.position.y -= scale * 0.42;
        note.fit(noteRects[n], 0.2);
        band.position.y = studs.position.y = group.position.y;
      });
    },
    pose(open) {
      locks.forEach((lock, n) => {
        lock.goal = open[n];
        lock.t ??= open[n];
        lock.body.material = open[n] ? gold : iron;
        lock.loop.material = open[n] ? gold : pale;
      });
      bench.wake();
    },
    draw(seconds) {
      let moving = false;
      for (const lock of locks) {
        const step = bench.still ? 1 : seconds / 0.6;
        const next = lock.goal ? Math.min(1, lock.t + step) : Math.max(0, lock.t - step);
        if (next !== lock.t) moving = true;
        lock.t = next;
        const t = ease(next);
        lock.loop.position.y = 0.95 + t * 0.32;
        lock.loop.rotation.y = t * 0.75;
        lock.shine.material.opacity = t * 0.4;
      }
      return moving;
    },
  };
}

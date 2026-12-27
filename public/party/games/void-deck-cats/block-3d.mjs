import { PI } from './mesh.mjs';
import { BELL, MAT, NEST } from './block.mjs';
import { BLOCK_W as W, BLOCK_D as D, COLOURS, JETTY, LAKE, STREETS } from './districts.mjs';
import { rng } from './paint.mjs';
import { box } from './things-3d.mjs';
import { cartLane } from './karung-guni.mjs';
import {
  awning,
  bamboo,
  clock,
  courtesyPoster,
  curtains,
  durian,
  eveningWindows,
  fruitPrice,
  gourds,
  kopi,
  kueh,
  liftLobby,
  lifebuoy,
  mail,
  mosaicCat,
  nursery,
  otterNotice,
  payphone,
  pennants,
  seafood,
} from './heartlands.mjs';

const red = '#ef4840',
  clay = '#c96643',
  mint = '#8bc79c',
  cream = '#ffeace',
  ink = '#312e40';
const wood = '#975139',
  pink = '#f4b4af',
  rail = '#f86b59',
  cyan = '#208fab';
const h = PI / 2;
const green = ['#407747', '#669338', '#8bb139', '#96b337', '#b5c438'];
const stalls = {
  stall: ['KOPI 328', red],
  fruit: ['Ah Seng Fruit', '#229963'],
  flowers: ['Orchid Florist', '#ee4775'],
  fishmonger: ['Hock Seafood', '#2a81b1'],
  kueh: ['Nonya Kueh', '#c63f54'],
  shed: ['Garden Club', '#217952'],
};

export function sign(kit, root, words, colour, x, y, z, w, h, invert = false) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * 2.7);
  canvas.height = Math.round(h * 2.7);
  const c = canvas.getContext('2d');
  const fg = invert ? '#fff2cb' : colour;
  const bg = invert ? colour : '#fff2cb';
  c.fillStyle = bg;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.lineWidth = 5;
  c.strokeStyle = fg;
  c.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  c.fillStyle = fg;
  c.font = '900 ' + Math.floor(canvas.height * 0.59) + 'px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(words, canvas.width / 2, canvas.height * 0.49, canvas.width - 31);
  return kit.surface(root, canvas, x, y, z, w, h, 0, 0, true);
}

function pillar(m, x, z, height = 274, w = 63) {
  m.box(cream, x, height / 2, z, w, height, w);
  m.box(mint, x, 43, z, w + 1, 86, w + 1);
  m.box('#4c9c82', x, 5.1, z, w + 1.8, 10.2, w + 1.8);
}

// The block above each court follows the place even after a shuffle.
const facade = {
  home: [cream, rail],
  market: ['#ffddb3', '#099686'],
  school: ['#ffdf8c', '#386ea0'],
  garden: ['#d8e5ad', '#337658'],
  canal: ['#bde0dc', '#2c7991'],
};
export function flats(kit, parent, slot, street) {
  const m = kit.batch(parent);
  const id = STREETS[street].id;
  const school = id === 'school';
  const [light, trim] = facade[id];
  const dx = slot * W;
  eveningWindows(kit, parent, slot, W);
  const rand = rng(street + 733);
  m.box('#d7a88c', dx + W / 2, 213, -375, W, 480, 40);
  m.box('#b28975', dx + W / 2, 0, -145, W, 6, 316);
  m.box(light, dx + W / 2, 232, -118, W + 2, 48, 538);
  m.box('#c79372', dx + W / 2, 206, -111, W, 9, 514);
  m.box('#ffcc9c', dx + W / 2, 233, 151, W + 1, 6, 2);
  m.box(light, dx + W / 2, 464, -93, W, 42, 492);
  // The shallow portrait camera can see above the first corridor from the
  // lift mat. Continue the block upward with open galleries and planters.
  // Each floor is a single culled mesh. Most streets see only the lower one.
  for (let storey = 0; storey < 4; storey++) {
    const level = kit.batch(parent, dx, 485 + storey * 223, 0);
    const edge = storey % 2 ? trim : school ? '#7cb5c8' : '#ed9f79';
    level.box('#926e68', W * 0.5, 103, -106, W, 206, 40);
    level.box(light, W * 0.5, 202, -97, W, 42, 500);
    level.box(edge, W * 0.5, 184, 154, W, 7, 3);
    level.box('#ba836b', W * 0.5, 175, -62, W, 10, 397);
    for (let k = 0; k < 6; k++) {
      const x = ((k + 0.5) * W) / 6;
      level.box(light, x - 144, 89, 118, 28, 181, 52);
      level.box(light, x - 144, 66, -40, 31, 152, 58);
      level.box('#693e40', x, 87, -81, 255, 131, 15);
      for (let pane = 0; pane < 4; pane++) {
        const u = x - 91 + pane * 61;
        level.box((storey + k + pane) % 5 === 2 ? '#648592' : '#496773', u, 89, -69, 55, 118, 12);
        level.box('#d4b191', u, 102, -60, 56, 6, 6);
      }
      level.box(light, x + 9, 35, 104, 281, 71, 30);
      level.box(edge, x + 9, 18, 121, 281, 11, 4);
      level.box(trim, x + 9, 72, 104, 285, 7, 32);
      if ((k + storey) % 2) {
        for (let n = 0; n < 2; n++) {
          const u = x - 61 + n * 62;
          level.post(clay, u, 91, 113, 14, 32, 21, 7);
          for (let j = 0; j < 6; j++)
            level.gem(
              j === 4 ? '#f16179' : green[j % 4],
              u + Math.sin(j * 1.14) * 18,
              115 + (j % 3) * 7,
              109 + Math.cos(j * 1.14) * 14,
              14,
              16,
              13,
            );
        }
      } else {
        level.box('#eccead', x + 33, 95, 46, 95, 70, 75);
        level.box('#af8270', x + 33, 95, 86, 71, 55, 7);
        for (let j = 0; j < 5; j++) level.box('#e5c5ad', x + 33, 74 + j * 10, 91, 71, 4, 3);
      }
    }
    level.mesh({ cast: false });
  }
  const wash = ['#fffbea', '#5870b5', '#ee4445', '#ffe4b4', '#7dd4ca'];
  for (let k = 0; k < 6; k++) {
    const x = dx + (W / 6) * (k + 0.5);
    pillar(m, x, -246, 237);
    m.box(light, x, 347, -126, W / 6 + 1, 192, 126);
    m.box('#3c3946', x, 363, -58, 257, 121, 16);
    for (const a of [-1, 0, 1]) {
      m.box('#527082', x + a * 83, 365, -48, 75, 99, 6);
      m.box('#eab482', x + a * 83, 372, -44, 75, 6, 6);
      m.box('#efc291', x + a * 83, 365, -45, 4, 101, 8);
    }
    m.box(trim, x, 344, 115, W / 6 + 1, 11, 12);
    m.box(trim, x, 273, 115, W / 6 + 1, 8, 8);
    for (let p = 0; p < 13; p++) m.box(trim, x - 146 + p * 23, 307, 115, 5.7, 68, 5.8);
    m.box(light, x - 144, 360, 116, 27, 209, 51);
    if (school) {
      if (k === 3) clock(m, dx + W * 0.5);
    } else if ((k + street * 2) % 6 === 1) bamboo(m, x);
    else if ((k + 2 * street) % 3 !== 0) {
      m.tube('#b8653b', [x - 87, 361, 152], [x + 121, 361, 152], 3);
      for (let n = 0; n < 3; n++) {
        const a = x + n * 63 - 48,
          col = wash[(n + street + k) % 5];
        m.box(col, a, 317, 154, 47, 85, 3.5);
        m.box(col, a, 355, 150, 47, 11, 10);
        if ((street + k + n) % 2) {
          for (const f of [-1, 1]) m.box(col, a + f * 29, 348, 154, 22, 28, 6, [0, 0, f * 0.4]);
          m.box('#ffead4', a, 300, 156, 47, 4, 1);
        } else {
          for (let r = 0; r < 4; r++) m.box('#edb498', a, 289 + r * 18, 156, 47, 3.6, 1.2);
        }
        for (const f of [-1, 1]) m.box('#ffb841', a + f * 18, 361, 156, 5, 14, 6);
      }
    }
    if (k % 2) {
      m.box('#a16558', x, 33, -173, 127, 13, 40);
      for (const f of [-1, 1]) m.box('#704543', x + f * 46, 16, -173, 16, 31, 33);
    }
    if (slot || k === 0 || k === 5) pillar(m, x - 88, -48, 221, 53);
    for (let j = 0; j < 2; j++) m.box('#a4c0ad', x + rand() * 15 - 57, 195, -110 - j * 72, 88, 5, 15);
  }
  if (id === 'home') {
    const x = MAT.x;
    m.box('#f7d4b4', x, 107, -39, 381, 221, 88);
    m.box(mint, x, 37, 1, 382, 74, 13);
    m.box('#375359', x, 86, 12, 179, 174, 18);
    for (const f of [-1, 1]) {
      m.box('#b6c6bf', x + f * 39, 82, 22, 76, 164, 6);
      m.box('#9fb1ae', x + f * 73, 83, 26, 6, 161, 2);
    }
    m.box('#236057', x, 190, 7, 63, 23, 9);
    m.box('#ffb44b', x, 190, 13, 5, 13, 3);
    m.box('#d1d5c7', x + 118, 83, 10, 14, 30, 5);
    m.oval('#faaa2a', x + 118, 85, 15, 5, 5, 2);
    liftLobby(m, kit, parent, x);
    sign(kit, parent, 'LIFT', '#146957', x - 135, 93, 10, 56, 31);
    m.box('#fff0ce', 647, 116, -3, 160, 202, 32);
    m.box('#ef9564', 647, 63, 17, 160, 14, 4);
  }
  m.mesh();
}

// Outside the walkable edge, hedges fill the foreground instead of letting
// the paving end at the edge of an otherwise empty green rectangle.
export function border(kit, scene) {
  const rand = rng(419);
  const borders = [];
  const strip = (x, z, dx, dz) => {
    const m = kit.batch(scene, x, 0, z);
    for (let i = 0; i < 10; i++) {
      const u = dx * i,
        v = dz * i;
      // The rag-and-bone cart enters from the path between the two rows of blocks.
      if (!dz || Math.abs(z + v - cartLane(x)) > 84) {
        m.box('#c7754e', u, 13, v, dx ? 77 : 99, 27, dz ? 77 : 99);
        m.box('#ffc486', u, 28, v, dx ? 77 : 107, 6, dz ? 77 : 107);
        for (let j = 0; j < 9; j++) {
          const q = u + rand() * 79 - 39,
            b = v + rand() * 77 - 41;
          const y = 41 + rand() * 27;
          m.gem(green[j % 4], q, y, b, 26, 21, 34, [rand(), rand(), rand()]);
          if (j % 3 === 0) m.gem(['#f6457d', '#f981a0', '#fff3a0'][(j % 4) % 3], q + 5, y + 21, b, 11, 9, 13);
        }
      }
      if (i % 3 === 1) {
        const px = u + (dz ? Math.sign(x - 2600) * 201 : 0),
          pz = v + (dx ? 383 : 0);
        m.post('#644332', px, 86, pz, 23, 177, 19, 7);
        for (let j = 0; j < 19; j++) {
          const a = j * 2.3996,
            r = 173 * Math.sqrt(rand());
          m.gem(
            green[j % 5],
            px + r * Math.cos(a),
            174 + 120 * (1 - r / 215) + rand() * 24,
            pz + r * Math.sin(a),
            95,
            79,
            98,
            [0, a, 0],
          );
        }
      }
    }
    borders.push({ mesh: m.mesh(), x: x + dx * 5, z: z + dz * 5 });
  };
  for (let i = 0; i < 8; i++) strip(i * 750, 2535, 75, 0);
  for (let i = 0; i < 4; i++) for (const x of [-95, 5610]) strip(x, i * 750, 0, 75);
  return borders;
}

function flower(m, x, y, z, rand, k = 1) {
  for (let i = 0; i < 18; i++) {
    const a = rand() * 6.28,
      r = rand() * 36 * k;
    const u = x + r * Math.cos(a),
      v = z + r * Math.sin(a),
      b = y + rand() * 26 * k;
    m.gem(green[i % 5], u, b, v, k * 15, k * 10, k * 14, [0.4, a, 0.3]);
    if (i % 2) {
      const tone = i % 3 ? '#ef1574' : '#ff538f';
      for (let j = 0; j < 3; j++) {
        const p = j * 2.094;
        m.gem(tone, u + Math.cos(p) * 5 * k, b + 12 * k + Math.sin(p) * 5 * k, v + 9, 6.4 * k, 7.3 * k, 5 * k, [
          0,
          p,
          p,
        ]);
      }
      m.gem('#ffda55', u, b + 11 * k, v + 14, 2.1 * k, 2 * k, 2 * k);
    }
  }
}

function pot(m, x, z, rand, k = 1) {
  m.post(clay, x, 23 * k, z, 20 * k, 46 * k, 28 * k, 10);
  m.post('#f38555', x, 45 * k, z, 29 * k, 8 * k, 30 * k, 10);
  m.post('#85483d', x, 50 * k, z, 26 * k, 2 * k);
  for (const f of [-1, 1]) m.tube('#77432d', [x, 50 * k, z], [x + f * 26 * k, 108 * k, z], 4 * k, 2 * k);
  flower(m, x, 93 * k, z, rand, k * 1.23);
  if (k > 0.85) {
    flower(m, x - 18 * k, 71 * k, z + 6 * k, rand, k * 0.83);
    flower(m, x + 21 * k, 77 * k, z - 7 * k, rand, k * 0.9);
  }
}

function stall(m, f, kit, root, rand) {
  const [title, colour] = stalls[f.kind];
  const w = f.w,
    d = f.d / 2;
  const hasCook = f.kind === 'stall';
  // The kopi counter is staffed. Tuck the awning up under the gallery
  // so you can see the cook from the bell, even at the steeper phone angle.
  const rise = hasCook ? 44 : 0;
  m.box('#784738', 0, 79, -d, w, 166, 11);
  m.box('#a87d61', 0, 102, -d + 17, w - 10, 6, 44);
  m.box('#ce996e', 0, 68, -d + 17, w - 10, 6, 44);
  for (const f of [-1, 1]) {
    m.box(colour, f * (w / 2 - 8), 91 + rise / 2, d - 4, 11, 183 + rise, 12);
    m.box('#ab7349', f * (w / 2 - 7), 82, -d + 1, 14, 164, 16);
  }
  for (let i = 0; i < 10; i++) {
    const x = ((i - 4.5) * w) / 10;
    const tone = i % 2 ? '#fff1d1' : colour;
    m.box(tone, x, 175 + rise, 1, w / 10 + 0.1, 8, d * 2 + 23, [0.24, 0, 0]);
    m.tube(tone, [x - w / 20, 148 + rise, d + 8], [x + w / 20, 148 + rise, d + 8], w / 20, w / 20, 12);
  }
  m.box(colour, 0, 28, d - 9, w, 55, 48);
  m.box('#fdd7ae', 0, 60, d - 8, w + 11, 10, 58);
  m.box('#dfaa86', 0, 60, d + 22, w + 11, 4, 2);
  for (let i = 0; i < 16; i++) {
    const u = rand() * (w - 43) - w / 2 + 19;
    if (hasCook && u > 95) continue;
    const tint = ['#efbf46', '#da8c43', '#a25d33', '#f3dc9e'][i % 4];
    m.box(tint, u, 85 + (i % 2) * 34, -d + 25, 22, 24, 19);
  }
  if (hasCook) {
    const x = BELL.x - f.x;
    m.post('#673b35', x, 68, d + 3, 26, 5);
    m.oval('#ffc238', x, 72, d + 3, 22, 20, 22);
    m.post('#b17138', x, 93, d + 3, 3, 7);
    m.oval('#ffd659', x, 98, d + 3, 7, 4, 7);
    for (const a of [-131, -103, -70, 42]) cup(m, a, 66, d - 4);
    kopi(m, d);
  } else if (f.kind === 'kueh') kueh(m, d);
  else if (f.kind === 'fishmonger') seafood(m, d);
  else if (f.kind === 'shed') nursery(m, d);
  else {
    for (let i = 0; i < 10; i++) {
      const x = ((i - 4.5) * (w - 54)) / 10;
      if (f.kind === 'flowers' && i % 2) pot(m, x, d + 12, rand, 0.54);
      else m.leaf(i % 2 ? '#ffb636' : '#94bb44', x, 78, d - 9, 14, 14, 14);
    }
  }
  awning(kit, root, f.kind, title, colour, 189 + rise, d + 33, Math.min(w * 0.84, 273));
}

function cup(m, x, y, z) {
  m.post('#f1d3b2', x, y + 1, z, 11, 3);
  m.post(cream, x, y + 10, z, 6.5, 16, 8);
  m.post('#338b80', x, y + 10, z, 7.8, 3);
  m.post('#31917a', x, y + 17, z, 8.3, 1);
  m.post('#744431', x, y + 18.2, z, 6, 1);
  m.hoop(cream, x + 8, y + 11, z, 4, 1.3);
}

function stool(m) {
  for (const f of [-1, 1])
    for (const g of [-1, 1]) {
      m.tube('#e53b38', [f * 25, 0, g * 25], [f * 20, 42, g * 20], 6.3, 8, 5);
    }
  m.box(red, 0, 40, 0, 55, 11, 55);
  m.post('#fa594b', 0, 45.4, 0, 29, 5, 28, 16);
  m.post('#bd373a', 0, 48.2, 0, 6, 1);
}

export function tree(m, rand, leafy, fixture) {
  // Prune away from the shops and keep the right-hand serve in sight.
  // The trunk still starts at its original collision boundary.
  const u = fixture.x % W;
  const lean = fixture.courtside ? 1 : u < W * 0.16 ? -1 : u > W * 0.84 ? 1 : 0;
  const spread = lean ? 0.58 : 1;
  const centre = fixture.courtside ? 154 : lean * (lean > 0 ? 91 : 71);
  if (!leafy) {
    m.post('#e37853', 0, 7, 0, 62, 14, 63, 17);
    m.post('#965137', 0, 15, 0, 56, 3);
    m.tube('#86432b', [0, 0, 0], [centre * 0.34 - 8, 162, 2], 28, 19);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      m.tube(
        '#733b2f',
        [centre * 0.25 - 8, 115, 2],
        [centre + Math.cos(a) * 108 * spread, 217 + rand() * 49, Math.sin(a) * 99],
        14,
        6,
        6,
      );
      m.gem('#76a337', Math.cos(a) * 39, 20, Math.sin(a) * 39, 15, 9, 18);
    }
    return;
  }
  const clusters = lean ? 22 : 32;
  const flowers = fixture.h % 3 === 0;
  for (let i = 0; i < clusters; i++) {
    const a = i * 2.39996,
      r = Math.sqrt(i / clusters),
      y = 308 - 72 * r + rand() * 31;
    const x = centre + Math.cos(a) * r * 157 * spread,
      z = Math.sin(a) * r * 123;
    const colour = green[(i + Math.floor(fixture.x / 109)) % 5];
    m.leaf(colour, x, y, z, lean ? 54 : 79, 54, 75, [0.7, a, 0.36]);
    if (flowers && i % 2) {
      for (let k = 0; k < 4; k++)
        m.gem(k === 3 ? '#fff6c8' : '#ffc234', x + (k - 2) * 11, y + 41 + (k % 2) * 14, z + 44, 10, 9, 12);
    }
    for (let j = 0; j < 5; j++)
      m.gem(
        green[Math.floor(rand() * 5)],
        x + (rand() * 136 - 68) * spread,
        y + rand() * 68 - 36,
        z + rand() * 128 - 64,
        25,
        24,
        28,
        [rand(), a, 0.84],
      );
  }
}

function chess(m) {
  m.post('#ca8885', 0, 7, 0, 52, 14, 49, 18);
  m.post('#da9e97', 0, 35, 0, 29, 51, 25, 15);
  m.post(pink, 0, 63, 0, 84, 14, 85, 32);
  m.box('#cb7e3f', 0, 72, 0, 85, 4, 76);
  m.box('#efb76e', 0, 74, 0, 80, 1, 69);
  for (let i = 0; i < 9; i++) {
    m.box('#9e542e', i * 9 - 36, 74.7, 0, 0.67, 0.4, 68);
    m.box('#9e542e', 0, 74.8, i * 8 - 32, 74, 0.4, 0.54);
  }
  m.box('#fed896', 0, 75, 0, 77, 0.8, 7);
  for (let i = 0; i < 22; i++) {
    const x = (i % 9) * 9 - 36,
      z = i < 9 ? -31 : i < 18 ? 32 : i % 2 ? -15 : 15;
    m.post('#ffdd9c', x, 77, z, 4.1, 4);
    m.post(i % 2 ? red : ink, x, 79.4, z, 2.1, 1);
  }
  cup(m, -62, 71, -5);
  cup(m, 58, 71, -24);
}

function bike(m) {
  for (const f of [-1, 1]) {
    m.hoop('#433442', f * 42, 26, 0, 24, 3);
    m.hoop('#e2e2ce', f * 42, 26, 0, 20, 1.3);
    for (let i = 0; i < 6; i++)
      m.tube('#797b85', [f * 42, 26, 0], [f * 42 + 22 * Math.cos(i * 1.047), 26 + 22 * Math.sin(i * 1.047), 0], 0.61);
  }
  const r = '#e85138';
  m.line(
    r,
    [
      [-42, 26, 3],
      [-17, 56, 3],
      [27, 53, 3],
      [2, 24, 3],
      [-42, 26, 3],
    ],
    2.6,
    18,
  );
  m.tube(r, [-17, 56, 3], [2, 24, 3], 2.4);
  m.tube(ink, [-15, 50, 2], [-21, 67, 2], 2.7);
  m.oval(ink, -21, 67, 2, 12, 3.6, 7);
  m.tube(ink, [42, 26, 3], [23, 70, 3], 2.3);
  m.tube(ink, [24, 70, -10], [24, 70, 16], 2.6);
  m.oval('#ffd742', 24, 75, 8, 5.1, 4.5, 4.6);
}

function clothes(m) {
  for (const f of [-1, 1]) {
    m.post('#61717d', f * 111, 58, 0, 3.4, 116);
    m.box('#657381', f * 111, 5, 0, 12, 11, 43);
  }
  m.tube(cream, [-112, 113, 0], [112, 113, 0], 3.3);
  for (const [x, col, w] of [
    [-77, red, 48],
    [30, '#ffbe43', 48],
    [79, cyan, 36],
  ]) {
    m.box(col, x, 78, 2, w, 73, 4);
    for (const f of [1, -1]) {
      m.box(cream, x, 51 + f * 4, 4.2, w, 2, 1);
      m.box('#d39457', x + f * 13, 111, 5, 5.6, 17, 8, [0, 0, f * 0.1]);
    }
  }
}
function drum(m, i) {
  const col = COLOURS[i];
  m.post(wood, 0, 17, 0, 35, 34, 32);
  m.post(col, 0, 56, 0, 47, 58, 47, 22);
  for (const y of [31, 79]) m.post('#77282e', 0, y, 0, 48, 8);
  m.post('#fedab0', 0, 84, 0, 43, 5, 43, 23);
  for (let j = 0; j < 12; j++) {
    const a = (j * PI) / 6;
    m.gem('#ffdb6c', 48 * Math.cos(a), 68, 48 * Math.sin(a), 3, 3, 3);
  }
  for (let j = 0; j <= i; j++) m.post(col, (j - i * 0.5) * 16, 87, 0, 6, 1.4);
}
export function lamp(m, x = 0, y = 0, z = 0, lit = true, k = 1) {
  m.post('#cc7630', x, y, z, 13 * k, 61 * k);
  m.oval(lit ? '#ff5132' : '#a86753', x, y, z, 27 * k, 29 * k, 27 * k);
  for (const f of [-1, 1]) {
    m.hoop('#ffd25d', x, y + f * 11 * k, z, 25 * k, 1.1 * k, [h, 0, 0]);
    m.post('#fec05e', x, y + f * 26 * k, z, 13.6 * k, 6 * k);
  }
  m.post('#efaf32', x, y - 38 * k, z, 3.3 * k, 21 * k);
}
export function extras(kit, root) {
  const m = kit.batch(root);
  box(m, 91, 69, 36);
  m.box('#e08c38', 0, 0.5, 0, 161, 1, 115);
  for (let i = -4; i <= 4; i++) m.box('#ffd381', i * 17, 1.4, 0, 8, 0.8, 113);
  for (let i = -3; i <= 3; i++) m.box('#ffbc60', 0, 1.9, i * 15, 155, 0.5, 6);
  m.mesh();
  sign(kit, root, 'KAYA', '#8f5024', 0, 14, 36.9, 44, 18);
  root.position.set(NEST.x, 0, NEST.z);
}

export function buildProp(kit, root, f) {
  const { kind, w, d } = f;
  const m = kit.batch(root),
    rand = rng(f.x + f.z);
  if (stalls[kind]) stall(m, f, kit, root, rand);
  if (kind.startsWith('drum')) drum(m, Number(kind.at(-1)));
  if (kind.startsWith('valve')) {
    const col = COLOURS[Number(kind.at(-1))];
    m.post('#4b7774', 0, 17, 0, 24, 34, 20);
    m.post('#b9d5bd', 0, 42, 0, 5, 17);
    m.hoop(col, 0, 52, 0, 29, 5, [h, 0, 0]);
    for (let i = 0; i < 3; i++) m.box(col, 0, 52, 0, 57, 6, 6, [0, (i * PI) / 3, 0]);
    m.post(cream, 0, 55, 0, 6, 4);
  }
  if (kind.startsWith('bed')) {
    m.box('#d38d44', 0, 20, 0, w, 40, d);
    m.box('#71402c', 0, 41, 0, w - 12, 3, d - 11);
    for (let i = 0; i < 26; i++)
      m.gem(green[i % 5], rand() * (w - 28) - w / 2 + 15, 56, rand() * (d - 7) - d / 2, 15, 17, 21);
  }
  switch (kind) {
    case 'column':
      pillar(m, 0, 0, 243, 72);
      if (f.x < MAT.x) payphone(m, kit, root);
      else courtesyPoster(m, kit, root);
      break;
    case 'pots':
      pot(m, 0, 0, rand);
      break;
    case 'tree':
      tree(m, rand, false, f);
      break;
    case 'slide': {
      const blue = '#2489c9',
        yellow = '#ffbd33',
        cherry = '#ef4035';
      for (const f of [-1, 1]) {
        const z = f * 39;
        m.post(blue, 89, 54, z, 5.3, 108);
        m.post(blue, 52, 56, z, 5.3, 112);
        m.tube(blue, [88, 107, z], [135, 5, z], 4);
        m.line(
          blue,
          [
            [41, 115, z],
            [47, 148, z],
            [55, 158, z],
            [86, 158, z],
            [96, 154, z],
            [102, 113, z],
          ],
          5.2,
        );
        m.line(
          cherry,
          [
            [-135, 24, z],
            [-113, 22, z],
            [-85, 30, z],
            [-16, 91, z],
            [25, 125, z],
            [58, 127, z],
          ],
          8.4,
        );
      }
      for (let i = 0; i < 5; i++) {
        m.box(yellow, 133 - i * 10.1, 14 + i * 20, 0, 14, 5, 75);
      }
      m.box(yellow, 73, 107, 0, 49, 10, 85);
      // Longitudinal strips share the curve used by the rider.
      const rows = [];
      for (let j = 0; j <= 24; j++) {
        const t = j / 24,
          y = 6 + 105 * t * t * (3 - 2 * t);
        rows.push([
          [-130 + 186 * t, y, 39],
          [-130 + 186 * t, y, -39],
        ]);
        if (j) {
          const prev = rows[j - 1][0],
            now = rows[j][0];
          m.box(
            cherry,
            (prev[0] + now[0]) / 2,
            (prev[1] + now[1]) / 2 - 2,
            0,
            Math.hypot(now[0] - prev[0], now[1] - prev[1]) + 1,
            6,
            77,
            [0, 0, Math.atan2(now[1] - prev[1], now[0] - prev[0])],
          );
        }
      }
      for (const f of [-1, 1])
        m.line(
          '#f8533e',
          rows.map((row) => [row[0][0], row[0][1] + 8, f * 37]),
          6,
          24,
        );
      m.line(
        '#ffbe87',
        rows.map((row) => [row[0][0], row[0][1] + 2, -23]),
        1.3,
        24,
      );
      mosaicCat(m);
      break;
    }
    case 'bike':
      bike(m);
      break;
    case 'line':
      clothes(m);
      break;
    case 'chess':
      chess(m);
      break;
    case 'basket':
      m.post('#0c9893', 0, 23, 0, 32, 46, 39, 18);
      m.post('#73dcbb', 0, 46, 0, 40, 7, 41, 18);
      for (let i = 0; i < 9; i++)
        m.oval([cream, '#ff8d41', '#fac36e'][i % 3], rand() * 40 - 20, 52, rand() * 37 - 18, 12, 9, 16);
      break;
    case 'bag': {
      const col = f.z % D < 800 ? red : '#ffb32a';
      m.box(col, 0, 21, 0, 42, 37, 28);
      m.oval(col, 0, 39, 0, 21, 9, 15);
      m.box('#ffdd77', 0, 16, 17, 33, 14, 10);
      m.hoop(ink, 0, 47, 0, 9, 1.8);
      break;
    }
    case 'tray':
      for (const a of [-1, 1]) for (const b of [-1, 1]) m.post(wood, 40 * a, 23, 24 * b, 4, 46);
      m.box(clay, 0, 47, 0, 105, 10, 68);
      m.post(cream, 0, 55, 0, 42, 5, 43, 24);
      m.hoop('#408891', 0, 58, 0, 35, 1, [h, 0, 0]);
      break;
    case 'crate':
      m.box('#c28642', 0, 20, 0, w, 40, d);
      for (const f of [-1, 1]) m.box('#dfa659', 0, 22 + f * 12, d / 2, w, 11, 4);
      break;
    case 'box':
      box(m);
      break;
    case 'seat':
    case 'stool':
      stool(m);
      break;
    case 'bench':
    case 'stone':
      m.box(pink, 0, f.h - 8, 0, w, 16, d);
      for (const f of [-1, 1]) m.box('#bc8474', w * f * 0.36, 18, 0, 25, 37, d - 9);
      break;
    case 'planter':
    case 'hedge':
    case 'shrub':
      m.box('#d7643f', 0, 23, 0, w, 46, d);
      m.box('#f3a067', 0, 44, 0, w + 6, 9, d + 5);
      for (let i = -1; i <= 1; i++) flower(m, i * w * 0.31, 59, 0, rand, 0.86);
      break;
    case 'mail':
      m.box('#74564c', 0, 62, 0, w, 124, d * 0.51);
      for (let x = -3; x <= 3; x++)
        for (let y = 0; y < 5; y++) {
          m.box((x + y) % 2 ? '#e1c8a2' : '#d4b698', x * 29, 16 + y * 22, d * 0.27, 27, 20, 6);
          m.box('#483e40', x * 29, 20 + y * 22, d * 0.31, 19, 3, 4);
        }
      sign(kit, root, '328', '#216864', 0, 133, d * 0.27, 100, 39);
      mail(m, d);
      break;
    case 'tub':
      m.box('#278ac2', 0, 26, 0, w, 52, d);
      m.box('#66bede', 0, 49, 0, w + 8, 11, d + 6);
      m.box('#83dfdd', 0, 55, 0, w - 12, 2, d - 10);
      for (let i = -4; i <= 4; i++) m.box('#5cbde8', i * 16, 20, d / 2, 5, 33, 6);
      break;
    case 'produce':
    case 'ice':
    case 'cart':
      m.box(kind === 'ice' ? '#99cee1' : wood, 0, 34, 0, w, 51, d);
      for (let j = 0; j < 3; j++) m.box('#f3b472', 0, 24 + j * 15, d / 2, w + 5, 11, 4);
      if (kind === 'cart') for (const f of [-1, 1]) m.hoop(ink, f * w * 0.3, 17, d / 2 + 4, 16, 4);
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < Math.floor(w / 26); i++) {
          if (kind === 'cart' && w > 160 && i <= 2) continue;
          const col = kind === 'ice' ? '#ddf4f4' : ['#f29c18', '#83a624', '#e13f30', '#b3753e'][Math.floor(i / 3) % 4];
          m.gem(col, 14 + i * 26 - w / 2, 68 + j * 5, d / 2 - j * 25 - 21, 13, 16, 14);
        }
      if (kind === 'produce') fruitPrice(m, kit, root, w, f.x % W < W / 2 ? '$2' : '$3');
      if (kind === 'cart' && w > 160) {
        for (const [u, v] of [
          [-70, 20],
          [-31, 18],
          [-52, -19],
        ])
          durian(m, u, v);
      }
      break;
    case 'gate':
      m.box('#2b5367', 0, 39, 0, w, 78, 45);
      m.box('#ef7c4b', 0, 161, 0, w, 41, d);
      for (let i = -2; i <= 2; i++) m.box(cream, i * 171, 83, 0, 22, 166, 58);
      sign(kit, root, 'ANGSANA PRIMARY', '#2e6389', 0, 163, d / 2 + 1, 497, 62, true);
      pennants(m, w - 50, d);
      break;
    case 'bleacher':
      for (let i = 0; i < 3; i++)
        m.box(i % 2 ? '#e6ab76' : cream, 0, 14 + i * 15, d / 2 - i * 38 - 18, w, 27 + i * 30, 38);
      break;
    case 'hoop':
      m.post('#787275', 0, 80, 0, 5, 160);
      m.box(cream, 0, 157, 2, 90, 60, 6);
      m.hoop(red, 0, 143, 28, 24, 3.1, [h, 0, 0]);
      for (let i = 0; i < 8; i++)
        m.tube(
          cream,
          [24 * Math.cos(i * 0.785), 142, 28 + 24 * Math.sin(i * 0.785)],
          [18 * Math.cos(i * 0.785), 111, 28 + 18 * Math.sin(i * 0.785)],
          1.3,
        );
      break;
    case 'gong':
      for (const f of [-1, 1]) {
        m.post(red, f * 57, 59, 0, 6, 118);
        m.box(wood, f * 57, 5, 0, 22, 10, 51);
      }
      m.box('#aa3927', 0, 115, 0, 146, 10, 12);
      m.oval('#ad6330', 0, 61, 0, 49, 49, 6);
      m.oval('#eabe49', 0, 61, 4, 45, 45, 6);
      m.oval('#b37c38', 0, 61, 10, 18, 18, 8);
      break;
    case 'arbour':
      for (const f of [-1, 1]) for (const j of [-1, 1]) m.post(wood, f * 124, 81, j * 47, 8, 162);
      for (let i = -3; i <= 3; i++) m.box(wood, i * 44, 164, 0, 22, 11, 159);
      for (let i = 0; i < 38; i++) m.gem(green[i % 4], rand() * w - w / 2, 167, rand() * d - d / 2, 35, 29, 31);
      gourds(m);
      break;
    case 'tap':
      m.line(
        '#799796',
        [
          [0, 0, 0],
          [0, 83, 0],
          [0, 85, 27],
          [0, 67, 34],
        ],
        9,
      );
      m.post('#ebaf4d', 0, 96, 0, 6, 24);
      m.box(red, 0, 109, 0, 55, 10, 12);
      m.post('#456264', 0, 8, 0, 32, 16);
      break;
    case 'stage':
      m.box(red, 0, 35, 0, w, 70, d);
      for (const f of [-1, 1]) m.post('#a32c31', f * 245, 119, -33, 13, 116);
      m.box('#872936', 0, 198, -33, w + 29, 38, d);
      for (let i = -3; i <= 3; i++) lamp(m, i * 65, 146, -50, true, 0.71);
      curtains(m);
      sign(kit, root, 'ANGSANA CLOSE', '#ba3029', 0, 196, 37, 353, 64, true);
      break;
    case 'dais':
      m.post(red, 0, 32, 0, 73, 64, 73, 12);
      m.post('#ffa238', 0, 58, 0, 75, 10, 75, 12);
      m.post('#ffe5ae', 0, 65, 0, 72, 5, 72, 12);
      break;
    case 'lantern':
      m.post(wood, 0, 39, 0, 23, 78);
      m.post('#f4aa53', 0, 55, 0, 41, 12);
      lamp(m, 0, 115, 0, true, 1.88);
      break;
    case 'sign':
      m.post('#b3533b', 0, 57, 0, 7, 114);
      m.box('#276d80', 0, 106, 0, 137, 57, 11);
      if (f.x % W < W / 2) {
        lifebuoy(m);
        sign(kit, root, 'JETTY', '#276d80', 0, 106, 8.5, 137, 57, true);
      } else otterNotice(kit, root);
      break;
    case 'water': {
      const x = JETTY.x - LAKE.x,
        z = JETTY.z - LAKE.z;
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          m.post('#b84b32', x + 97 * i, 20, z + 107 * j, 13, 40);
          m.post(cream, x + 97 * i, 28, z + 107 * j, 14, 11);
        }
      break;
    }
  }
  return m.mesh();
}

export function sampan(m) {
  m.solid('#9d4925', [
    [-106, 26, 0.1, 0.1],
    [-82, 11, 39, 13],
    [-48, 6, 51, 12],
    [25, 6, 53, 12],
    [68, 11, 41, 11],
    [106, 29, 1, 1],
  ]);
  for (const f of [-1, 1]) {
    m.line(
      '#f8be5d',
      [
        [0, 26, -104],
        [f * 41, 19, -68],
        [f * 53, 14, -7],
        [f * 43, 18, 64],
        [0, 29, 106],
      ],
      5.3,
    );
    m.line(
      '#c63431',
      [
        [0, 21, -100],
        [f * 43, 11, -68],
        [f * 53, 6, -7],
        [f * 42, 10, 65],
        [0, 22, 101],
      ],
      4.5,
    );
    m.box('#df9c56', 0, 18, f * 34, 90, 8, 23);
  }
}
export function bloom(m) {
  for (let i = -1; i <= 1; i++) {
    const x = i * 78,
      y = i === 0 ? 121 : 102;
    m.post('#27914a', x, y / 2, 0, 4, y);
    m.gem('#66a63f', x + 17, 65, 0, 21, 9, 14, [0, 0, 0.66]);
    m.gem('#509532', x - 16, 73, 0, 18, 8, 11, [0, 0, -0.69]);
    for (let j = 0; j < 10; j++) {
      const a = j * 0.628;
      m.oval('#ffbd2f', x + Math.cos(a) * 22, y + Math.sin(a) * 22, 0, 14, 9, 7, [0, 0, a]);
    }
    m.oval('#985332', x, y, 0, 16, 16, 12);
  }
}

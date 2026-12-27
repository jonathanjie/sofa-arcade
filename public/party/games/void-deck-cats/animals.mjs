/** Original 3D cast for the close camera. Local +Z is the actor's nose. */
import { LOOKS } from '../../looks.mjs';
import { breedCoats, coats, irises } from './cat.mjs';
import { joint } from './mesh.mjs';
import { catStyle } from './wardrobe.mjs';

const ink = '#342333',
  pink = '#fc8d88';
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Proportions follow the breed. Collision, perch height and the four
// ground contacts stay on the same skeleton as the original cats.
const proportions = [
  { size: 1.13, build: 0.91, head: 0.88 },
  { size: 0.98, build: 0.93, head: 1.01 },
  { size: 1.08, build: 1.04, head: 0.97 },
  { size: 1.12, build: 1.32, head: 1.06 },
  { size: 1.15, build: 0.87, head: 0.93 },
  { size: 1.09, build: 1.05, head: 0.96 },
  { size: 1.21, build: 1.24, head: 1.05 },
  { size: 1.1, build: 0.99, head: 0.95 },
];
const original = { size: 1.13, build: 1.15, head: 1 };

// A ginger saddle over the right haunch and an ink mantle over the left
// shoulder. Work around the spine, so a patch can curl down either flank.
function saddle(mark, second) {
  return [
    [
      mark,
      (x, y, z) => {
        const a = Math.atan2(x, y - 1);
        const u = (a - 0.34) / 1.6;
        const v = (z + 21.7 - 2.2 * Math.sin(3 * a)) / 13.5;
        return 1 - u * u - v * v + 0.12 * Math.sin(5 * a + z * 0.13);
      },
    ],
    [
      second,
      (x, y, z) => {
        const a = Math.atan2(x, y - 1);
        const u = (a + 0.42) / 1.58;
        const v = (z - 7.2 - 2.3 * Math.sin(2.6 * a)) / 11.8;
        return 1 - u * u - v * v + 0.15 * Math.sin(a * 4 - z * 0.25);
      },
    ],
  ];
}

function mask(kind, mark, cream, second) {
  if (kind === 'calico') {
    return [
      [
        mark,
        (x, y, z) =>
          Math.min(
            -x - 4 + 1.1 * Math.sin(z * 0.22) - 0.033 * (14 - y) ** 2,
            y - 2.6 + 0.17 * z - 1.9 * Math.sin(0.25 * x + 0.12 * z),
          ),
      ],
      [
        second,
        (x, y, z) =>
          Math.min(
            x - 3.6 + 1.5 * Math.cos(z * 0.21) - 0.047 * (14 - y) ** 2,
            y - 7.7 + 0.11 * z + 2.6 * Math.cos(0.26 * x + 0.21 * z),
          ),
      ],
    ];
  }
  if (kind === 'point') {
    return [[mark, (x, y, z) => z - 6.1 - 0.081 * (y - 2.4) ** 2 - 0.055 * (Math.abs(x) - 8) ** 2]];
  }
  if (kind === 'tux') {
    return [[cream, (x, y, z) => Math.min(z - 8, 2.5 + 0.037 * (10 - y) ** 2 - Math.abs(x), y + 7.4, 12.4 - y)]];
  }
  if (kind === 'tabby') {
    return [
      [
        mark,
        (x, y, z) => {
          const a = Math.atan2(Math.abs(x), y + 0.22 * z);
          const brow = 0.145 - Math.min(a, Math.abs(a - 0.46)) - 0.003 * z;
          const cheek = 0.114 - Math.abs(Math.abs(Math.atan2(y + 0.16 * z - 0.6, Math.abs(x))) - 0.19);
          return Math.max(
            Math.min(brow, (z + 6.5) / 25, (13 - z) / 28),
            Math.min(cheek, (z + 2.5) / 20, (10.5 - z) / 20),
          );
        },
      ],
    ];
  }
}

function torso(m, bulk, fur, cream, mark, coat, breed, second) {
  // Tapering through the waist is important at phone size. Stripes follow
  // the surface of each section instead of passing through the abdomen.
  const sections = [
    [-42, 0, 0.1, 0.1],
    [-39, 0, 9, 9],
    [-32, 0.6, 13.7, 13.7],
    [-23, 1, 14.3, 14.8],
    [-13, 1.1, 13.8, 13],
    [-5, 1.6, 12.3, 11.4],
    [4, 1.2, 12.7, 12.2],
    [12, 0.3, 13.3, 13.6],
    [19, 0.7, 14, 14.1],
    [25, 3, 13.8, 14.6],
    [31, 7, 11.7, 15],
    [36, 10, 8.6, 12],
    [39, 10, 0.12, 0.12],
  ];
  const rings = sections.map(([z, h, w, d]) => [z, h, w * bulk, d * bulk]);
  m.solid(fur, rings, 24, coat === 'calico' ? saddle(mark, second) : undefined);
  if (coat !== 'void') {
    m.solid(
      cream,
      rings.slice(1, -1).map(([z, h, w, d]) => [z, h - d * 0.62, w * 0.78, d * 0.44]),
    );
    m.oval(cream, 0, 4, 29, 10.4, 14, 8.8, [0.48, 0, 0]);
  }
  if (breed === 1) {
    for (const f of [-1, 1]) {
      for (const i of [2, 3, 4, 7, 8]) {
        const [z, h, w, d] = rings[i];
        m.tube(mark, [f * 0.57 * w, h + d * 0.83, z], [f * 0.87 * w, h + d * 0.5, z - 3], 1, 0.1, 5);
      }
    }
  } else if (coat === 'tabby') {
    for (const i of [2, 3, 5, 6, 8, 9]) {
      const [z, h, w, d] = rings[i];
      const rows = [];
      for (let j = -10; j <= 10; j++) {
        const a = j * (i % 2 ? 0.145 : 0.161);
        const r = Math.cos(j * 0.15);
        rows.push(
          [-2.4, 0, 2.4].map((q) => {
            const dz = q * r - Math.abs(j) * 0.23;
            const other = rings[i + Math.sign(dz)],
              f = dz === 0 ? 0 : dz / (other[0] - z);
            return [
              (w + 0.21 + (other[2] - w) * f) * Math.sin(a),
              h + (other[1] - h) * f + (d + 0.21 + (other[3] - d) * f) * Math.cos(a),
              z + dz,
            ];
          }),
        );
      }
      m.patch(mark, rows);
    }
  }
}

function ears(m, fur, mark, kind, breed, second) {
  for (const side of [-1, 1]) {
    const x = side * 11.6;
    const tall = breed === 1 || breed === 4 || breed === 6;
    const height = tall ? 5 : breed === 3 || breed === 7 ? -4 : 0;
    const tip = x + side * (breed === 4 ? 6 : breed === 1 ? 3 : 0.7);
    const outer = kind === 'point' ? mark : kind === 'calico' ? (side < 0 ? mark : second) : fur;
    m.solid(
      outer,
      [
        [-8, 14, 0.2, 0.2, x],
        [-6, 16, 6.5, 8.5, x],
        [-3, 17.5 + height / 2, 7, 12.6 + height / 2, tip],
        [-2, 17 + height / 2, 6.8, 12 + height / 2, tall ? tip : x],
        [2, 14 + height / 3, tall ? 8.6 : 7, 10.9 + height / 2, x],
        [5, 12, 6.5, 7, x],
        [6, 11, 1, 1, x],
      ],
      7,
    );
    m.tube(pink, [x, 15, 4], [tip + side * 0.95, 26.8 + height, 0], tall ? 5.2 : 4.4, 0.47, 5);
    if (breed === 6) {
      m.tube(mark, [tip, 29, -3], [side * 16.5, 40, -6], 3.4, 0.24, 5);
      m.tube(fur, [tip + side * 2.3, 28, -3], [side * 20, 36.5, -6], 2.7, 0.2, 5);
    }
  }
}

function face(m, coat, narrow, breed, second) {
  const [fur, mark, cream, kind] = coat;
  const pale = !['tux', 'void', 'point'].includes(kind);
  const edge = narrow ? 19 : breed === 3 ? 22.4 : 21;
  m.solid(
    fur,
    [
      [-19, 4, 0.1, 0.1],
      [-15, 2, 11, 13],
      [-9, 2, 17, 17],
      [-4, 1, edge, 18],
      [4, 0, edge, 17.8],
      [11, -2, 16, 14],
      [15, -3, 12, 10],
      [18, -3, 8, 6],
      [20, -3, 0.1, 0.1],
    ],
    kind === 'tabby' ? 40 : kind === 'tux' ? 20 : 18,
    mask(kind, mark, cream, second),
  );
  ears(m, fur, mark, kind, breed, second);
  if (breed === 3) {
    for (const f of [-1, 1]) m.oval(fur, f * 12.4, -5, 7, 10.2, 10.1, 8.5);
  }
  if (breed === 5 || breed === 6) {
    for (const f of [-1, 1]) {
      m.tube(fur, [f * 14, -2, 2], [f * 26, -5, -4], 8, 0.6, 6);
      m.tube(fur, [f * 14, -6, 3], [f * 23, -13, -3], 7.5, 0.6, 6);
    }
  }
  for (const s of [-1, 1]) {
    if (breed === 4) m.oval(cream, s * 4, -4, 17.2, 5.4, 4.4, 5);
    else m.oval(cream, s * 5, -4, 15.3, 7.2, 6, 6.5);
    for (let i = 0; i < 2; i++) {
      const color = pale ? '#ffedc2' : '#ffedd1';
      m.tube(color, [s * 8, -4 + i * 2, 19], [s * 30, -8 + i * 8, 20], 0.59, 0.22, 5);
    }
  }
  m.oval(cream, 0, -7, 13.2, 8.5, 5.8, 7);
  m.gem('#ae524b', 0, 0.1, 20.5, 3.1, 2.1, 2.6);
  m.line(
    ink,
    [
      [-5, -3.8, 21.5],
      [-2.6, -5.6, 21.2],
      [0, -4.4, 21.1],
      [2.6, -5.6, 21.2],
      [5, -3.8, 21.5],
    ],
    0.54,
  );
}

// Neckwear lives on the chest. Headwear follows every head tilt. Both are
// baked into the existing skin batches and add no extra moving meshes.
function neckwear(m, accessory, radius) {
  if (accessory === 1) {
    m.hoop('#c42231', 0, 7, 25, radius + 0.9, 1.7, [-1.12, 0, 0]);
    m.hoop('#ffbc32', 0, 1, 41, 2.7, 1);
    m.oval('#ffb51a', 0, -5, 42.5, 7.5, 7.5, 7.5);
    m.hoop('#ffe370', 0, -6, 42.5, 7.4, 1, [1.57, 0, 0]);
    m.gem('#ffefa2', 3.4, -2.3, 48.6, 1.9, 1.9, 1.6);
    m.gem('#843627', 0, -8.8, 48.7, 1.4, 1.4, 1.5);
    m.tube('#843627', [0, -9, 48.8], [0, -12.5, 44], 0.85);
  } else if (accessory === 2) {
    // Cut the gingham on the bias, wrapping both cheeks of the bib.
    const checks = ['#d12336', '#fa6a56', '#fff0c7'];
    const bib = (i, j) => {
      const a = (i - j) * 0.26;
      const r = 17.2 - (i + j) * 0.21;
      return [Math.sin(a) * r, 4 - (i + j) * 2.4 + Math.abs(i - j) * 2.8, 25 + Math.cos(a) * r];
    };
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) {
        const hue = checks[(i % 2) + (j % 2)];
        m.patch(hue, [
          [bib(i, j), bib(i, j + 1)],
          [bib(i + 1, j), bib(i + 1, j + 1)],
        ]);
      }
    m.hoop(checks[0], 0, 7, 25, radius, 2.5, [-1.17, 0, 0]);
    m.gem(checks[0], radius, 9, 22, 5, 5, 6);
    m.tube(checks[1], [radius, 9, 21], [radius + 7, 13, 9], 4, 0.4, 4);
    m.tube(checks[0], [radius, 8, 21], [radius + 5, -2, 9], 4, 0.4, 4);
  } else if (accessory === 3) {
    for (const f of [-1, 1]) {
      m.tube('#009994', [0, 0, 42], [f * 15, 1, 40], 3, 8, 7);
      m.gem('#1dc8b8', f * 10, 1.6, 45, 6.5, 5, 3.2);
      m.tube('#015960', [f * 2, 0, 47], [f * 11, 0, 48], 1.5, 0.2, 5);
    }
    m.oval('#007974', 0, 0, 45, 5, 6.4, 4.4);
  }
}

function headwear(m, { head, glasses }) {
  if (head === 4) {
    // Pin the flower a little higher on the ear to clear the spectacle rim.
    const pinX = glasses ? -20 : -18;
    const pinY = glasses ? 21 : 19;
    m.gem('#398454', pinX - 3, pinY, 3, 14, 4.8, 3, [0, 0, -0.93]);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const x = Math.cos(a);
      const y = Math.sin(a);
      m.leaf('#ff578c', pinX + x * 6.5, pinY + y * 6, 7.5 + x * 2.2 - y * 2.5, 7.5, 5.6, 3, [-0.43, -0.31, a]);
      m.gem('#cd0a4f', pinX + x * 3.3, pinY + y * 3.3, 10 + x - y, 4.7, 2.8, 1, [-0.43, -0.31, a]);
    }
    m.tube('#ffb722', [pinX, pinY, 10], [pinX - 3.3, pinY + 6, 16], 1.5, 0.9);
    m.gem('#ffe765', pinX - 3.3, pinY + 6, 16, 2.9, 2.6, 2.9);
  } else if (head === 5) {
    // Long folded pandan blades with a raised central rib.
    m.oval('#19704b', 0, 17.3, 3, 8, 3, 5);
    for (const [x, y, z] of [
      [-17, 27, 6],
      [-6, 35, -17],
      [15, 31, -8],
    ]) {
      const centre = [x * 0.47, y + 0.8, z * 0.38 + 4];
      m.tube('#258346', [0, 16, 4], centre, 3.1, 4.1, 4);
      m.tube('#4ca84b', centre, [x, y, z], 4.1, 0.12, 4);
      m.line(
        '#cce86b',
        [
          [0, 18, 7],
          [centre[0], centre[1] + 2, centre[2] + 2.6],
          [x, y, z],
        ],
        0.86,
        6,
      );
    }
  } else if (head === 6) {
    const height = glasses ? 16.1 : 14.2;
    const tilt = glasses ? -0.23 : -0.14;
    m.hoop('#1554af', 0, 11, 0, 18.2, 3.2, [1.54, 0, 0], 0.8);
    m.oval('#2077db', 0, height, 15, 20.2, 2.4, 11.2, [tilt, 0, 0]);
    m.oval('#8bddf1', 0, height - 0.6, 15.4, 20.9, 1.6, 11.4, [tilt, 0, 0]);
  }
  if (glasses) {
    const brass = '#ed9e20';
    for (const f of [-1, 1]) {
      m.hoop('#75421d', f * 10.3, 4.1, 20, 8.25, 1.62, [0, f * 0.17, 0]);
      m.hoop(brass, f * 10.3, 4.1, 20.9, 8.25, 1.11, [0, f * 0.17, 0]);
      m.line(
        brass,
        [
          [f * 18, 4.5, 19],
          [f * 21, 5.5, 9],
          [f * 19, 6, -2],
          [f * 14, 5, -8],
        ],
        1.23,
        7,
      );
      m.gem('#fff3ac', f * 10.3 - 3, 11.8, 22.2, 1.9, 1.1, 1, [0, 0, 0.41]);
    }
    m.tube(brass, [-3, 5, 22], [3, 5, 22], 1.23);
  }
}

export function catRig(kit, scene, look, small = false, style) {
  const cut = catStyle(look, small ? undefined : style);
  const breed = cut.custom ? cut.breed : -1;
  const coat = cut.custom ? breedCoats[breed] : coats[look];
  const [fur, mark, cream, kind] = coat;
  const second = cut.coat === 12 ? '#dc702d' : ink;
  const slim = cut.custom ? [0, 1, 4, 7].includes(breed) : look === 0;
  const shape = proportions[breed] ?? (slim ? proportions[0] : original);
  const fluffy = breed === 5 || breed === 6;
  const root = joint(scene);
  const back = joint(root, 0, 34, 0);
  const neck = joint(back, 0, 20, 34);
  neck.scale.setScalar(shape.head);
  const eyes = joint(neck, 0, 4, 0);
  const chin = joint(neck, 0, -6, 17);
  const mouth = joint(neck, 0, -8, 19);
  const skin = kit.batch(back);
  torso(skin, shape.build, fur, cream, mark, kind, breed, second);
  skin.tube(fur, [0, 5, 23], [0, 21, 32], 13.5, 12);
  if (fluffy) {
    for (const f of [-1, 1]) {
      skin.tube(fur, [f * 7, 3, 23], [f * 20, -6, 13], 9, 0.6, 7);
      skin.tube(cream, [f * 6, 1, 30], [f * 13, -13, 33], 8.5, 0.6, 7);
    }
    skin.tube(cream, [0, 1, 30], [0, -18, 30], 10.6, 0.6, 7);
  }
  if (cut.custom) {
    const radius = fluffy || breed === 3 ? 18.7 : 15.7;
    skin.tube(LOOKS[look].colour, [0, 6.5, 23], [0, 12, 26], radius + 0.5, radius, 16);
    neckwear(skin, cut.neck, radius);
  } else {
    skin.tube(LOOKS[look].colour, [0, 11, 27], [0, 15, 29], 13.21, 13);
    skin.oval('#fbb428', 0, 6, 41, 3.2, 3.7, 3);
  }
  skin.mesh();
  const m = kit.batch(neck);
  face(m, coat, slim, breed, second);
  headwear(m, cut);
  m.mesh();
  const eye = kit.batch(eyes);
  const iris = irises[breed] ?? '#fddd74';
  const size = breed === 1 ? 1.21 : cut.custom ? 1.11 : 1;
  for (const f of [-1, 1]) {
    const x = f * 9.55;
    eye.oval(iris, x, 0, 13.9, 4.4 * size, 5.3 * size, 2.7, [0, f * 0.41, 0]);
    eye.oval('#241e2a', x + 0.2 * f, 0, 15.35, cut.custom ? 3.08 : 3.5, 4.7, 2.6);
    eye.oval('#fff8d4', x - 0.75, 1.66, 17.7, 0.87, 1, 0.76);
  }
  eye.mesh();
  const voice = kit.batch(chin);
  voice.oval('#791f34', 0, 0, 2.65, 3.7, 4.7, 2.06);
  voice.oval('#fc7c6e', 0, -2, 4.5, 2.1, 1.6, 1.02);
  voice.mesh();
  const legs = [];
  for (const z of [-28, 23])
    for (const f of [-1, 1]) {
      const front = z > 0;
      const shoulder = joint(root, f * 8.1, 34, z);
      const knee = joint(shoulder, 0, -16, front ? -3 : 4);
      const foot = joint(knee, 0, -15, 0);
      const arm = kit.batch(shoulder);
      arm.oval(fur, 0, -5, 0, slim ? 5.9 : 7.6, front ? 12 : 13, front ? 6 : 9.1);
      arm.tube(fur, [0, -3, 0], [0, -16, knee.position.z], slim ? 5.6 : 6.4, 4.5);
      if (kind === 'tabby') arm.tube(mark, [0, -10, front ? -1.9 : 1.1], [0, -12, front ? -2.1 : 1.4], 5.52, 5.25);
      arm.mesh();
      const shin = kit.batch(knee);
      shin.oval(fur, 0, 0, 0, 4.5, 4.5, 4.5);
      shin.tube(fur, [0, 0, 0], [0, -10.7, 0], 4.5, 3.4);
      const paws = breed === 4 ? mark : cream;
      shin.tube(paws, [0, -9.2, 0], [0, -15, 0], 3.84, 3.35);
      shin.mesh();
      const sock = kit.batch(foot);
      sock.oval(paws, 0, 0, 1.8, 4.23, 3.4, 6.4);
      sock.mesh();
      legs.push({ shoulder, knee, foot, f, front });
    }
  let end = joint(back, 0, 4, -36);
  const tail = [];
  const segments = breed === 2 ? 1 : 9;
  const striped = kind === 'tabby' && breed !== 1;
  const tip = breed === 4 || breed === 1 ? mark : breed === 7 || breed === 3 ? fur : cream;
  for (let i = 0; i < segments; i++) {
    const b = kit.batch(end);
    if (breed === 2) {
      b.oval(ink, 0, 1, -12, 10, 10, 10.8, undefined, [
        [cream, (x, y, z) => y - 5 - 0.34 * x - 0.8 * (z + 18) + 1.9 * Math.sin(0.6 * x)],
      ]);
    } else {
      const color = i === 8 ? tip : (striped && i % 2) || kind === 'point' ? mark : fur;
      const r = fluffy ? 6.4 + 4.7 * Math.sin((i + 1) * 0.31) : (slim ? 4.55 : 5.6) - i * 0.105;
      b.tube(color, [0, 0, 0], [0, 0, -8.85], r, r - 0.1, 12);
      b.oval(color, 0, 0, -8.7, r - 0.1, r - 0.1, r - 0.1);
      if (fluffy) for (const f of [-1, 1]) b.tube(color, [f * 5, 0, -6], [f * (r + 2.9), 1, -12.5], 5.2, 0.2, 5);
    }
    b.mesh();
    tail.push(end);
    end = joint(end, 0, 0, -8.74);
  }
  root.scale.setScalar(small ? 0.71 : shape.size);
  let yaw = null,
    phase = look + 1,
    last = null;
  function update(p, t, dt, still = false) {
    const target = Math.atan2(p.dx ?? p.face * 0.65, p.dz ?? 0.65);
    const d = yaw == null ? 0 : angle(yaw, target);
    yaw = yaw == null || still ? target : yaw + d * (1 - Math.exp(-dt / 62));
    const sit = p.hide || (p.on && !p.jumping && p.on !== 'boat') || p.sit;
    const leap = p.jumping;
    const bob = still ? 0 : Math.cos(t * 0.0032 + look);
    if (last && !still && !leap) phase += Math.min(26, Math.hypot(last.x - p.x, last.z - p.z)) * 0.081;
    last = p;
    const walking = p.walk && !sit && !still && p.on !== 'boat';
    const lift = !leap && walking ? 1.1 * Math.abs(Math.sin(phase)) : 0;
    const meow = p.meow && p.meow > 180;
    root.position.set(p.x, (p.h || 0) + (p.on === 'boat' ? 16 : 0), p.z);
    const shake = !still && p.shake ? Math.sin(t * 0.047) * Math.sin((p.shake * Math.PI) / 1040) : 0;
    root.rotation.y = yaw + shake * 0.17;
    back.position.y = (sit ? 27 : 34) + lift + 0.6 * bob;
    back.rotation.x = sit ? -0.59 : leap ? 0.03 : Math.sin(phase) * lift * 0.024;
    back.rotation.y = walking ? Math.sin(phase) * 0.039 : 0;
    back.rotation.z = shake * 0.28;
    neck.rotation.x = (sit ? 0.4 : -0.18) + (leap ? 0.12 : meow ? -0.43 : 0) + 0.04 * bob;
    neck.rotation.y = Math.max(-0.64, Math.min(0.64, d * 0.55)) + 0.12 * bob;
    neck.rotation.z = meow ? 0.12 : p.paw ? -0.11 : shake * 0.48;
    eyes.scale.y = !still && (t + look * 370) % 4370 < 119 ? 0.12 : p.happy ? 0.41 : p.item ? 0.68 : 1;
    chin.visible = Boolean(!p.item && meow);
    for (const { shoulder, knee, foot, f, front } of legs) {
      const a = phase + (f < 0 ? Math.PI : 0) + (front ? 0 : Math.PI);
      const step = walking ? Math.cos(a) : 0;
      const push = walking ? Math.max(0, Math.sin(a)) : 0;
      const swat = !still && p.paw && front && f === 1;
      shoulder.position.y = sit ? (front ? 32 : 17) : 34;
      shoulder.position.z = sit ? (front ? 18 : -17) : front ? 22 : -27;
      shoulder.rotation.x = swat ? -1.37 : leap ? (front ? -1.09 : 1) : sit ? (front ? 0 : -1.66) : step * 0.68;
      knee.rotation.x = sit
        ? front
          ? -0.2
          : 2.57
        : swat
          ? -0.47
          : leap
            ? 0.17
            : (front ? -0.15 : 0.2) - push * (front ? -0.56 : 0.56);
      foot.rotation.x = -(knee.rotation.x + shoulder.rotation.x);
      if (!sit && !leap && !swat) {
        const a = shoulder.rotation.x,
          tilt = knee.rotation.x + a;
        const down = 16 * Math.cos(a) + knee.position.z * Math.sin(a) + 15 * Math.cos(tilt);
        shoulder.scale.y = 1 + (30.8 - down - push * 4 + lift) / Math.max(10, down);
        if (!walking) shoulder.scale.y = 1;
        const paw = 16 * Math.cos(a) + 15 * Math.cos(a) * Math.cos(knee.rotation.x);
        shoulder.position.y = down + (shoulder.scale.y - 1) * paw + 3.1 + push * 4;
      } else shoulder.scale.y = 1;
    }
    for (let i = 0; i < tail.length; i++) {
      const seg = tail[i];
      const base = [0.56, 0.39, 0.37, 0.31, 0.35, 0.38, 0.44, 0.46, 0.49][i];
      seg.rotation.x = (leap ? base * 0.37 : base) + (i === 0 && sit ? 0.45 : 0);
      seg.rotation.y = (i === 0 && sit ? -0.67 : 0) + (still ? 0.019 : Math.sin(t * 0.004 - i * 0.33 + look) * 0.063);
    }
    return mouth;
  }
  function dispose() {
    // A carried object belongs to the estate, even when its cat leaves.
    mouth.clear();
    root.removeFromParent();
    root.traverse((node) => node.geometry?.dispose());
  }
  return { root, mouth, update, style, dispose };
}

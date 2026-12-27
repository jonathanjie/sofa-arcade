/** Original 3D cast for the close camera. Local +Z is the actor's nose. */
import { LOOKS } from '../../looks.mjs';
import { coats } from './cat.mjs';
import { joint } from './mesh.mjs';

const ink = '#342333',
  pink = '#fc8d88';
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

function torso(m, slim, fur, cream, mark, coat) {
  // Tapering through the waist is important at phone size. Stripes follow
  // the surface of each section instead of passing through the abdomen.
  const bulk = slim ? 0.91 : 1.15;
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
  m.solid(fur, rings, 24);
  if (coat !== 'void') {
    m.solid(
      cream,
      rings.slice(1, -1).map(([z, h, w, d]) => [z, h - d * 0.62, w * 0.78, d * 0.44]),
    );
    m.oval(cream, 0, 4, 29, 10.4, 14, 8.8, [0.48, 0, 0]);
  }
  if (coat === 'tabby') {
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
  } else if (coat === 'calico') {
    m.oval(mark, 6, 7, -18, 11, 13, 13);
    m.oval(ink, -8, 6, 9, 10, 12, 13);
  }
}

function ears(m, fur, mark, kind) {
  for (const side of [-1, 1]) {
    const x = side * 11.6;
    m.solid(
      kind === 'point' ? mark : fur,
      [
        [-8, 14, 0.2, 0.2, x],
        [-6, 16, 6.5, 8.5, x],
        [-3, 17.5, 7, 12.6, x + side * 0.7],
        [-2, 17, 6.8, 12, x],
        [2, 14, 7, 10.9, x],
        [5, 12, 6.5, 7, x],
        [6, 11, 1, 1, x],
      ],
      7,
    );
    m.tube(pink, [x, 15, 4], [x + side * 1.65, 26.8, 0], 4.4, 0.47, 5);
  }
}

function face(m, look) {
  const [fur, mark, cream, kind] = coats[look];
  const pale = !['tux', 'void', 'point'].includes(kind);
  const edge = look === 0 ? 19 : 21;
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
    18,
  );
  ears(m, fur, mark, kind);
  if (kind === 'tux') m.oval(cream, 0, 1, 14, 4, 13, 4);
  if (kind === 'calico') m.oval(mark, -12, 4, 5, 8.6, 12.3, 9);
  if (kind === 'point') m.oval(mark, 0, 1, 12, 15, 11, 6);
  if (kind === 'tabby') {
    for (const s of [-1, 0, 1]) {
      m.line(
        mark,
        [
          [s * 6, 16.7, -4],
          [s * 5.6, 16.6, 4],
          [s * 4.7, 14.3, 8.3],
          [s * 4, 11.7, 11.1],
        ],
        2.1,
      );
    }
  }
  for (const s of [-1, 1]) {
    if (kind === 'tabby')
      for (const h of [-4, 2]) m.tube(mark, [s * (edge - 1), h + 2, 2], [s * 16.3, h, 10], 2.2, 0.64);
    m.oval(cream, s * 5, -4, 15.3, 7.2, 6, 6.5);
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

export function catRig(kit, scene, look, small = false) {
  const [fur, mark, cream, kind] = coats[look];
  const slim = look === 0;
  const root = joint(scene);
  const back = joint(root, 0, 34, 0);
  const neck = joint(back, 0, 20, 34);
  if (slim) neck.scale.setScalar(0.88);
  const eyes = joint(neck, 0, 4, 0);
  const chin = joint(neck, 0, -6, 17);
  const mouth = joint(neck, 0, -8, 19);
  const skin = kit.batch(back);
  torso(skin, slim, fur, cream, mark, kind);
  skin.tube(fur, [0, 5, 23], [0, 21, 32], 13.5, 12);
  skin.tube(LOOKS[look].colour, [0, 11, 27], [0, 15, 29], 13.21, 13);
  skin.oval('#fbb428', 0, 6, 41, 3.2, 3.7, 3);
  skin.mesh();
  const m = kit.batch(neck);
  face(m, look);
  m.mesh();
  const eye = kit.batch(eyes);
  for (const f of [-1, 1]) {
    const x = f * 9.55;
    eye.oval('#fddd74', x, 0, 13.9, 4.4, 5.3, 2.7, [0, f * 0.41, 0]);
    eye.oval('#241e2a', x + 0.2 * f, 0, 15.35, 3.5, 4.7, 2.6);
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
      shin.tube(cream, [0, -9.2, 0], [0, -15, 0], 3.84, 3.35);
      shin.mesh();
      const sock = kit.batch(foot);
      sock.oval(cream, 0, 0, 1.8, 4.23, 3.4, 6.4);
      sock.mesh();
      legs.push({ shoulder, knee, foot, f, front });
    }
  let end = joint(back, 0, 4, -36);
  const tail = [];
  for (let i = 0; i < 9; i++) {
    const b = kit.batch(end);
    const color = i === 8 ? cream : (kind === 'tabby' && i % 2) || kind === 'point' ? mark : fur;
    const r = (slim ? 4.55 : 5.6) - i * 0.105;
    b.tube(color, [0, 0, 0], [0, 0, -8.85], r, r - 0.1, 12);
    b.oval(color, 0, 0, -8.7, r - 0.1, r - 0.1, r - 0.1);
    b.mesh();
    tail.push(end);
    end = joint(end, 0, 0, -8.74);
  }
  root.scale.setScalar(small ? 0.71 : 1.13);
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
  return { root, mouth, update };
}

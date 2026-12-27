import { chasePose, wardrobe } from './neighbours.mjs';
import { joint } from './mesh.mjs';

const black = '#352733',
  cream = '#fff0da',
  rose = '#e87865';
const school = ['mei', 'ravi'];
function coiffure(m, id) {
  const { hair, skin, cheek } = wardrobe[id];
  const elder = id === 'lim' || id === 'ahma';
  const glasses = elder || id === 'teh';
  const scarf = id === 'salmah';
  const cap = id === 'partner' || id === 'din';
  m.oval(skin, 0, 0, 0, 17, 19, 17.8);
  m.oval(skin, 0, -5, 3, 15.7, 13.5, 15.7);
  m.oval(skin, 0, -1, 17.7, 2.9, 2.8, 2.8);
  m.oval(cheek, 0, -2, 19.3, 2, 1.4, 1.4);
  for (const f of [-1, 1]) {
    m.oval(skin, 17 * f, -1, -0.5, 3.8, 5.6, 4.1);
    m.oval(cheek, 18 * f, -1, 1, 2, 3.6, 3);
    m.oval(black, f * 7, 0.2, 16.72, 1.6, 2.5, 1.61);
    m.oval(rose, f * 10.6, -4.1, 14, 2.6, 1.73, 1.82);
    if (glasses) {
      m.hoop(black, f * 7.83, 0, 17.8, 6.95, 0.955, [0, 0.25 * f, 0], 0.91);
      m.line(
        black,
        [
          [f * 14.4, 1, 16],
          [f * 17, 2, 5],
          [f * 18, 3, 0],
        ],
        0.83,
      );
    }
    m.tube(hair, [4 * f, 8.4, 15], [10.5 * f, 7.7, 13.3], 1.4, 0.87, 7);
  }
  if (glasses) m.box(black, 0, 1, 18.7, 3, 1.34, 1.34);
  if (scarf) {
    m.oval('#d75966', 0, 3, -3.8, 21, 22, 19.5);
    m.post('#c54a67', 0, -15, -4, 25, 40, 18);
    m.hoop('#f68173', 0, -1, 9.3, 16.8, 2.9, [-0.3, 0, 0], 1.15);
    m.oval('#ed765e', 0, -22, 7, 21, 7, 12);
    m.oval('#ffc249', -8, -21, 17.4, 2.4, 2.5, 2);
  } else {
    m.oval(hair, 0, 4, -5, 18.2, 18, 16.9);
    for (const f of [-1, 1]) m.oval(hair, f * 15, 7, -1.2, 3.4, 10.3, 8.2, [0, 0, -f * 0.14]);
    if (cap) {
      m.oval('#d9985d', 0, 14, -1, 19.4, 10.4, 19.9);
      m.oval('#8c5137', 0, 11, 2, 20.4, 2.6, 21);
      m.oval('#e8b674', 0, 12, 7, 20.6, 4.1, 23);
    } else if (elder) {
      m.oval(hair, -5, 15, 6.2, 14, 5.2, 10, [0, 0.18, 0.39]);
      m.oval(hair, 10, 14, 5, 9, 4, 10, [0, -0.14, -0.57]);
      for (let i = 0; i < 3; i++)
        m.line(
          '#fff4da',
          [
            [-14, 11 + i * 0.8, 10],
            [0, 18 + i, 11],
            [8, 18 + i * 0.62, 6],
          ],
          0.88,
        );
    } else {
      for (let i = 0; i < 7; i++) {
        const a = i * 1.04;
        m.oval(hair, Math.cos(a) * 13, 15 + (i % 2), Math.sin(a) * 13, 7.6, 8, 7.8);
      }
    }
    if (['devi', 'mei', 'ahma'].includes(id)) m.oval(hair, 0, 13, -19, 10, 11, 10);
    if (id === 'mei') for (const f of [-1, 1]) m.oval('#cc2135', f * 6, 19, -21, 7, 4, 4);
  }
}

// Plant the supporting foot through the crouch. The thighs and shins are
// 24 and 23 units long; solve their bend from the desired heel position.
function chaseLimb({ f, hip, knee, boot, shoulder, elbow }, pose, height) {
  const { lean, brace, scoop, stride, step, lift } = pose;
  const tuck = Math.max(0, f * lift);
  const forward = step * f - tuck * 14;
  const down = height - 6 - tuck * 14;
  const bend = Math.acos(Math.min(1, (forward * forward + down * down - 24 ** 2 - 23 ** 2) / (2 * 24 * 23)));
  hip.position.y = height;
  hip.rotation.x = -Math.atan2(forward, down) - Math.atan2(23 * Math.sin(bend), 24 + 23 * Math.cos(bend));
  knee.rotation.x = bend;
  boot.rotation.x = -hip.rotation.x - bend + tuck * 0.46;

  // Pump the arms opposite the feet. Open out at the shoulders, then
  // bring the hands together in front of the runner as the elbows unbend.
  const wind = brace - scoop;
  shoulder.rotation.x = -lean + stride * f * 0.74 * (1 - brace) - wind * 0.64 - scoop * 0.49;
  shoulder.rotation.z = f * (0.24 + 0.96 * wind - 0.18 * scoop);
  elbow.rotation.x = -1.3 + wind * 0.35 + scoop * 1.05;
  elbow.rotation.z = -f * (0.15 + scoop * 0.08);
}

export function resident(kit, scene, id) {
  const { shirt, skin, short, shoe, seam } = wardrobe[id];
  const dress = ['ahma', 'devi', 'salmah'].includes(id);
  const apron = ['hock', 'teh'].includes(id);
  const root = joint(scene);
  root.scale.setScalar(school.includes(id) ? 0.915 : id === 'teh' ? 1 : 1.13);
  const body = joint(root);
  const head = joint(body, 0, 61, 3);
  const shh = joint(head, 0, -8, 17.75);
  const b = kit.batch(body);
  if (id === 'salmah') b.oval(shirt, 0, 5, 0, 20, 14, 20);
  else b.post(short, 0, 2, 0, 18.6, 13, 17);
  b.post(shirt, 0, 24, 0, 20.3, 43, 19.6);
  b.oval(shirt, 0, 43, 0, 20, 8, 18);
  b.post(skin, 0, 46, 0, 8.9, 14);
  // Keep Salmah's hem over her knees when she bends from the waist.
  const skirt = id === 'salmah' ? joint(body) : null;
  if (dress) {
    const hem = skirt ? kit.batch(skirt) : b;
    hem.post(shirt, 0, 0, 0, 25, 36, 17.6);
    hem.post(seam, 0, -17, 0, 25.2, 3.1);
    if (skirt) hem.mesh();
  }
  if (id === 'lim') {
    b.oval(skin, 0, 44, 11, 10, 9, 8.7, [0, 0, 0]);
    b.line(
      '#e3d7c7',
      [
        [-10, 46, 15.8],
        [-5, 38, 19.2],
        [0, 36, 20],
        [6, 38, 18.7],
        [10, 46, 15.8],
      ],
      1.4,
    );
  }
  if (apron) {
    b.post('#246268', 0, 7, 0, 21.3, 34, 20.9);
    b.box('#246268', 0, 28, 18.8, 20, 19, 3);
    b.box('#7cae8e', 0, 12, 20.95, 17, 9, 2);
    for (const f of [-1, 1]) b.tube('#246268', [f * 9, 28, 17], [f * 10, 49, 6], 2.2);
  }
  if (school.includes(id)) {
    b.post('#fff1c5', 0, 29, 0, 20.34, 3.1);
    b.post(seam, 0, 23, 0, 20.34, 2.85);
  }
  if (id === 'partner') {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399,
        y = 12 + (i % 3) * 12;
      for (let j = 0; j < 5; j++) {
        const r = j * Math.PI * 0.4,
          q = a + 0.17 * Math.sin(r);
        b.gem('#ff9b77', Math.cos(q) * 20.4, y + 3.5 * Math.cos(r), Math.sin(q) * 20.4, 2.8, 2.6, 2.8);
      }
      b.gem('#ffdc6c', Math.cos(a) * 21, y, Math.sin(a) * 21, 2.3, 2.3, 2.3);
    }
  } else if (dress) {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.399,
        x = Math.cos(a) * 19.6,
        z = Math.sin(a) * 19.6,
        y = (i % 4) * 8 + 12;
      b.gem(i % 2 ? '#ffb26f' : '#ffd187', x, y, z, 3.7, 3.1, 3.6);
      b.gem('#f85948', x * 1.11, y, z * 1.11, 1.7, 1.7, 1.7);
    }
  }
  b.mesh();
  const h = kit.batch(head);
  coiffure(h, id);
  h.mesh();
  const lip = kit.batch(shh);
  lip.oval('#723131', 0, 0, 0, 3.8, 4, 1.8);
  lip.oval('#ff9791', 0, -2, 1.6, 2.3, 1.36, 0.6);
  lip.mesh();
  const limbs = [];
  for (const f of [-1, 1]) {
    const hip = joint(root, f * 9, 50, 0);
    const knee = joint(hip, 0, -24, 0);
    const boot = joint(knee, 0, -23, 0);
    const leg = kit.batch(hip);
    leg.post(short, 0, -10, 0, 8.4, 25, 9.6);
    leg.oval(short, 0, -20, 0, 8.7, 6, 9.1);
    leg.mesh();
    const shin = kit.batch(knee);
    const calf = dress || apron ? short : skin;
    shin.oval(calf, 0, 0, 0, 7.1, 7.1, 7.1);
    shin.post(calf, 0, -12, 0, 5.3, 23, 6.7);
    shin.mesh();
    const sock = kit.batch(boot);
    const bare = id === 'lim' && f === 1;
    sock.oval(bare || id === 'lim' ? skin : shoe, 0, 0, 4, 6.7, 4.7, 11.6);
    if (!bare) {
      sock.oval(shoe, 0, -2.7, 4, 7.3, 2.25, 12.2);
      sock.line(
        id === 'lim' ? shoe : cream,
        [
          [-6, 0, 6],
          [0, 4.8, 8],
          [6, 0, 6],
        ],
        1.8,
      );
    }
    sock.mesh();
    const shoulder = joint(body, f * 18, 39, 0);
    const elbow = joint(shoulder, 0, -22, 0);
    const arm = kit.batch(shoulder);
    const bareArm = id === 'lim';
    arm.oval(bareArm ? skin : shirt, 0, 0, 0, 7.6, 7.6, 7.6);
    arm.post(skin, 0, -12, 0, 6.1, 22, 7.4);
    if (!bareArm) arm.post(shirt, 0, -7, 0, 8.51, 17, 8);
    arm.mesh();
    const forearm = kit.batch(elbow);
    forearm.oval(skin, 0, 0, 0, 6.4, 6.5, 6.5);
    forearm.post(skin, 0, -9.7, 0, 4.58, 20, 6.3);
    forearm.oval(skin, 0, -23, 1, 5.9, 7.1, 5.6);
    forearm.oval(skin, -f * 4, -21.5, 3.65, 3, 4.5, 2.9);
    if (id === 'lim' && f === -1) {
      forearm.post(black, 0, -15, 0, 5.91, 5.2);
      forearm.oval(cream, -5.2, -15, 0, 2.2, 3.9, 4.4);
    }
    forearm.mesh();
    limbs.push({ shoulder, elbow, hip, knee, boot, f });
  }
  const hand = joint(body, 4, 22, 34);
  let prev,
    yaw = id === 'teh' ? 0.1 : 0;
  function update(p, time, dt, still) {
    const walk = !still && p.walk;
    const hunting = p.mode === 'pursuit';
    const chase = chasePose(p, time, !still);
    const startled = hunting && !chase && !walk && p.say;
    const laugh = p.mode === 'laugh' && !still ? Math.abs(Math.sin(time * 0.013)) : 0;
    const looking = p.mode === 'tidy' || p.mode === 'look';
    const stride = time * (hunting ? 0.013 : 0.008);
    const swing = walk ? Math.sin(stride) : 0;
    const cheer = p.mode === 'cheer';
    const wave = still || !cheer ? 0 : Math.sin(time * 0.008 + p.x);
    const lean = p.sit ? 0.25 - laugh * 0.23 : startled ? 0.43 : hunting ? 0.18 : looking ? 0.58 : 0.01;
    const idle = still ? 0 : Math.sin(time * 0.0022 + p.x * 0.12);
    let tilt = yaw;
    if (chase?.brace && Number.isFinite(p.yaw)) tilt = p.yaw;
    else if (prev && walk && Math.hypot(p.x - prev.x, p.z - prev.z) > 0.25)
      tilt = Math.atan2(p.x - prev.x, p.z - prev.z);
    else if (!walk) tilt = (p.sit ? 1.33 : id === 'teh' ? 0.23 : 0.55) * p.face;
    else if (chase && !prev) tilt = 1.03 * p.face;
    if (prev && !still) {
      const lag = chase?.brace ? 48 : 98;
      yaw += Math.atan2(Math.sin(tilt - yaw), Math.cos(tilt - yaw)) * (1 - Math.exp(-dt / lag));
    } else yaw = tilt;
    prev = p;
    root.position.set(p.x, 0, p.z);
    root.rotation.y = yaw;
    body.position.y = chase ? 53 - chase.stride ** 2 * 5 - chase.brace * 5 : 53 + Math.abs(swing) * 2;
    body.rotation.x = chase ? chase.lean : lean;
    body.rotation.z = wave * 0.07;
    if (skirt) {
      skirt.position.y = chase ? -5 : 0;
      skirt.position.z = chase ? 5 : 0;
      skirt.rotation.x = chase ? -chase.lean - 0.13 : 0;
      skirt.scale.set(1, chase ? 0.8 : 1, chase ? 1.14 : 1);
    }
    if (chase) {
      head.rotation.y = 0;
      head.rotation.x = 0.05 - chase.scoop * 0.33;
      shh.scale.y = chase.brace ? 1.25 : p.say ? 1 : 0.49;
      for (const leg of limbs) chaseLimb(leg, chase, body.position.y);
      return hand;
    }
    head.rotation.y = p.sit ? -p.face * (p.mode === 'laugh' ? 0.69 : 0.14) : startled ? -p.face * 0.35 : idle * 0.163;
    head.rotation.x = p.sit ? 0.1 - laugh * 0.28 : startled ? -0.37 : hunting || p.say ? 0.24 : -0.08;
    shh.scale.y = startled ? 1.27 : p.say ? 0.8 + idle * 0.24 : 0.28 + laugh * 0.83;
    for (const { f, hip, knee, boot, shoulder, elbow } of limbs) {
      hip.rotation.x = p.sit ? -1.49 : swing * f * 0.45;
      knee.rotation.x = p.sit ? 1.51 : Math.max(0, -swing * f) * 0.3;
      boot.rotation.x = -hip.rotation.x - knee.rotation.x;
      hip.position.y = p.sit ? 52 : 53;
      shoulder.rotation.x =
        p.sit || p.carry ? -0.52 : startled ? -0.29 : cheer ? -2.43 + wave * 0.26 * f : -swing * f * 0.47;
      shoulder.rotation.z = f * (cheer ? 0.48 + wave * 0.13 : startled ? 0.43 : p.sit ? 0.25 : 0.166);
      elbow.rotation.x = p.carry ? -1.52 : p.sit ? -1.18 + idle * 0.08 : startled ? -0.22 : hunting ? -0.94 : -0.34;
      elbow.rotation.z = p.carry ? -f * 0.64 : -f * 0.18;
    }
    return hand;
  }
  return { root, update, hand };
}

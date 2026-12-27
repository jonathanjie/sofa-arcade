import { WIDTH } from './block.mjs';
import { PI, joint } from './mesh.mjs';
import { karungGuni, collectorColours, collectorPose, footfall } from './karung-guni.mjs';

const { shirt, trim, shorts, skin, hair, cap, brass, rail, cord, fan } = collectorColours;
const cream = '#fff0cd',
  ink = '#362434',
  rust = '#934130',
  silver = '#bdcecf';

function head(m) {
  m.oval(hair, 0, 5, -4, 20, 22, 18.5);
  m.oval(skin, 0, -1, 2, 18, 20, 18.2);
  m.oval(skin, 0, -6, 4, 16, 14, 16);
  m.oval(skin, 0, -1, 20, 3.6, 3.1, 3.1);
  for (const f of [-1, 1]) {
    m.oval(skin, f * 18, -1, -1, 3.8, 5.9, 4.2);
    m.oval('#ba593b', f * 19, -1, 1.7, 2.2, 3.7, 1.9);
    m.oval(hair, f * 16.9, 7, 2, 3.6, 8.3, 7.8);
    m.line(
      cream,
      [
        [f * 19, 5, 6],
        [f * 19.7, 6, 1],
        [f * 18.9, 7, -6],
      ],
      1.1,
    );
    m.oval(ink, f * 7.3, 1, 18.9, 1.6, 2.55, 1.4);
    m.oval('#e46947', f * 10, -4.7, 16.3, 2.9, 1.6, 1.9);
    m.hoop(ink, f * 8, 0.7, 19.8, 7.1, 0.99, [0, f * 0.32, 0], 0.9);
    m.line(
      ink,
      [
        [f * 14, 1, 17.8],
        [f * 17, 1.5, 10],
        [f * 19, 3, 1],
      ],
      0.9,
    );
    m.tube(hair, [f * 3.1, 8, 17], [f * 11, 8.7, 14.9], 1.52, 0.93);
  }
  m.box(ink, 0, 1.9, 20.6, 3.6, 1.4, 1.2);
  m.oval(cap, 0, 15, -2, 21.7, 13.3, 21);
  m.oval('#a83226', 0, 12, 4, 21.4, 3.6, 20);
  m.oval(cap, 0, 12, 14, 19.7, 2.5, 16.2);
  m.oval(cream, 0, 20, 17.6, 5.2, 4.8, 1.4, [0.4, 0, 0]);
  m.line(
    cap,
    [
      [-2.5, 18.2, 19.7],
      [0, 21.6, 18.7],
      [2.5, 18.2, 19.7],
    ],
    0.82,
  );
  m.oval('#ab3828', 0, 28, -2, 2.9, 1.6, 2.9);
}

function collector(kit, root) {
  const body = joint(root, 0, 51, -55);
  const uniform = kit.batch(body);
  uniform.post(shorts, 0, 1, 0, 18.3, 12, 18.7);
  uniform.post(shirt, 0, 24, 0, 20.8, 41, 18.9);
  uniform.oval(shirt, 0, 43, 0, 19, 7, 18);
  uniform.post(trim, 0, 6, 0, 21.2, 4);
  uniform.post(skin, 0, 47, 1, 10, 13);
  // A striped hand towel draped over one shoulder.
  uniform.hoop(cream, 0, 47, 0, 14.6, 4.3, [PI / 2, 0, 0]);
  for (const f of [-1, 1]) {
    uniform.line(
      cream,
      [
        [f * 13, 47, 2],
        [f * 12, 45, 16],
        [f * 9, 20, 20],
      ],
      4.85,
    );
    uniform.box(cream, f * 9, 22, 20, 10.4, 13, 7);
    uniform.box(cord, f * 9, 19, 20, 10.8, 2, 7.5);
  }
  uniform.mesh();
  const face = joint(body, 0, 65, 4);
  const h = kit.batch(face);
  head(h);
  h.mesh();
  const lip = kit.batch(face, 0, -8.3, 19.9);
  lip.oval('#742932', 0, 0, 0, 4, 4.3, 1.3);
  lip.oval('#f1846e', 0, -2, 1, 2.7, 1.4, 0.9);
  const mouth = lip.mesh();
  const limbs = [-1, 1].map((f) => {
    const leg = kit.batch(root, f * 9.2, 52, -55);
    leg.post(shorts, 0, -10, 0, 9, 24, 9.8);
    leg.post('#60758b', 0, -22, 0, 9.4, 3.8);
    leg.oval(skin, 0, -24, 0, 6.7, 7.3, 7);
    const hip = leg.mesh();
    const shin = kit.batch(hip, 0, -24, 0);
    shin.post(skin, 0, -11, 0, 5.5, 22, 6.7);
    const knee = shin.mesh();
    const foot = kit.batch(knee, 0, -22, 0);
    foot.oval(skin, 0, 0, 4, 6.8, 4.9, 11.6);
    foot.oval(ink, 0, -3.5, 4, 7.7, 2.3, 12.7);
    foot.line(
      trim,
      [
        [-6, 0, 5],
        [0, 4, 10],
        [6, 0, 5],
      ],
      2.1,
    );
    const sandal = foot.mesh();
    const arm = kit.batch(body, f * 19, 38, 0);
    arm.oval(shirt, 0, 0, 0, 8.2, 8.1, 8.3);
    arm.tube(shirt, [0, 0, 0], [f * 2, -14, 10], 8.7, 9);
    arm.tube(trim, [f * 2, -13, 9.4], [f * 2, -16, 11.8], 9.2);
    arm.oval(skin, f * 2, -17, 13, 6.6, 7.2, 7.1);
    const shoulder = arm.mesh();
    const forearm = kit.batch(shoulder, f * 2, -17, 13);
    forearm.tube(skin, [0, 0, 0], [-2 * f, 8, 21], 6.4, 4.4);
    forearm.oval(skin, -f * 2, 8, 22, 5.3, 5.6, 6.9);
    forearm.oval(skin, -f * 6, 10.8, 22, 2.5, 3.3, 4.2);
    for (let i = 0; i < 3; i++) forearm.oval(skin, f * (0.75 - i * 2.4), 8, 27, 1.8, 3.6, 3);
    return { hip, knee, sandal, shoulder, elbow: forearm.mesh(), f };
  });
  return function walk(p, pose) {
    const { step, call, bob, honk } = pose;
    body.position.y = 51 + bob;
    body.rotation.x = 0.12 + 0.06 * p.rain - 0.07 * call;
    face.rotation.y = -p.face * (0.27 + (p.face < 0 ? 0.93 : 0.53) * call);
    face.rotation.x = -0.17 - 0.21 * call + 0.38 * pose.nod;
    mouth.scale.y = 0.21 + pose.mouth * 0.96;
    for (const { f, hip, knee, sandal, shoulder, elbow } of limbs) {
      // Solve the two leg angles to land the sandal flat, even on a turn.
      const { up, forward } = footfall(pose, f);
      hip.position.y = 51.4 - 6.1 * step * step;
      const drop = hip.position.y - 5.8 - 8 * up;
      const d = Math.hypot(forward, drop);
      const thigh = 24,
        shin = 22;
      const bend = Math.acos((thigh * thigh + d * d - shin * shin) / (2 * thigh * d));
      hip.rotation.x = -Math.atan2(forward, drop) - bend;
      knee.rotation.x = Math.acos((d * d - thigh * thigh - shin * shin) / (2 * thigh * shin));
      sandal.rotation.x = -hip.rotation.x - knee.rotation.x;
      const reach = f === -p.face ? call : 0;
      shoulder.rotation.x = -0.82 * reach + 0.052 * honk;
      elbow.rotation.x = -0.41 * reach;
      elbow.rotation.y = 0.25 * reach * f;
    }
  };
}

function trolley(m) {
  m.box(rail, 0, 28, 38, 66, 7, 97);
  m.box('#7fb4a9', 0, 31, 38, 62, 3, 95);
  m.tube(ink, [-27, 76, -16], [27, 76, -16], 2.9);
  for (const f of [-1, 1]) {
    const x = f * 32.5;
    m.line(
      rail,
      [
        [f * 26, 76, -16],
        [x, 72, -15],
        [x, 60, -12],
        [x, 31, -3],
        [x, 28, 3],
        [x, 28, 78],
      ],
      2.3,
    );
    m.tube(rail, [x, 29, 76], [x, 54, 76], 2.1);
    m.tube(rail, [x, 52, 76], [x, 52, -10], 2.3);
    m.tube(silver, [x, 53, 76], [x, 53, -10], 1.1);
    m.box(brass, x, 27, 81, 2.8, 4, 10);
    for (const z of [7, 70]) m.box(rail, f * 24, 18, z, 5, 14, 9);
  }
  m.tube(rail, [-32.5, 52, 76], [32.5, 52, 76], 2);
}

function castors(kit, root, z) {
  const m = kit.batch(root, 0, 14, z);
  m.tube(ink, [-27, 0, 0], [27, 0, 0], 3.2);
  for (const f of [-1, 1]) {
    const x = f * 29;
    m.hoop(ink, x, 0, 0, 10.6, 3.4, [0, PI / 2, 0]);
    m.hoop(silver, x, 0, 0, 7.5, 1.8, [0, PI / 2, 0]);
    m.tube(cream, [x, -7, 0], [x, 7, 0], 1.1);
    m.tube(cream, [x, 0, -7], [x, 0, 7], 1.1);
    m.oval(cap, x, 0, 0, 3.5, 3.4, 3.4);
  }
  return m.mesh();
}

function bundle(m) {
  m.box('#d3914e', 0, 49, 39, 58, 33, 82);
  m.box('#f2c77d', 0, 49, 38, 59, 34, 14);
  for (const f of [-1, 1]) {
    m.box(cream, f * 29.5, 57, 63, 1, 12, 18);
    for (let i = 0; i < 2; i++) m.box(rust, f * 30.1, 59 - i * 3, 63, 0.5, 1.16, 12 - i * 4);
  }
  // Offset folded edges and red plastic string tied in two directions.
  for (let i = 0; i < 7; i++) {
    const paper = [cream, '#d3c8ab', '#f5efdc', '#bebead'][i % 4];
    m.box(paper, 0, 67 + i * 3.5, 39, 57 + (i % 3), 3.6, 80 + (i % 2), [0, Math.sin(i * 3.6) * 0.045, 0]);
  }
  for (const f of [-1, 1]) {
    const z = 39 + f * 22;
    m.box(cord, 0, 78, z, 61, 26.2, 2.9);
    m.box(cord, f * 1.2, 78, 39, 1.5, 27, 83.7);
  }
  // A two-band portable radio, with its little telescopic aerial.
  m.box('#b43523', 0, 104, 19, 36, 25, 37);
  m.line(
    ink,
    [
      [0, 115, 6],
      [0, 122, 7],
      [0, 122, 31],
      [0, 115, 32],
    ],
    2.2,
  );
  m.tube(silver, [8, 115, 32], [7, 141, 42], 1, 0.65);
  m.oval(ink, 7, 141, 42, 1.6, 1.6, 1.6);
  for (const f of [-1, 1]) {
    const x = f * 18.5;
    m.box('#ffcf69', x, 110, 18, 1.8, 5, 30);
    m.box(ink, f * 19.6, 110, 23, 1, 4, 1);
    for (let i = 0; i < 3; i++) m.box(ink, x, 104 - 3.4 * i, 11, 1.4, 1.7, 15);
    for (const z of [24, 31]) m.tube(cream, [x, 100, z], [f * 21, 100, z], 2.63);
  }
  m.box(trim, 0, 93, 62, 30, 5, 30);
  m.box(fan, 0, 95, 62, 29, 3, 28);
  m.post(trim, 0, 108, 62, 3.2, 23);
  m.oval(fan, 0, 119, 62, 9, 8.7, 8.7);
  for (const f of [-1, 1]) {
    m.hoop(trim, f * 4, 119, 62, 18.5, 2, [0, PI / 2, 0]);
    m.hoop(cream, f * 5, 119, 62, 12, 1, [0, PI / 2, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      m.tube(cream, [f * 6, 119, 62], [f * 5, 119 + 18 * Math.cos(a), 62 + 18 * Math.sin(a)], 0.56);
    }
    m.oval(cream, f * 7, 119, 62, 4.3, 4.3, 4.3);
  }
}

function cart(kit, root) {
  const frame = kit.batch(root);
  trolley(frame);
  frame.mesh();
  const rear = castors(kit, root, 7);
  const front = castors(kit, root, 70);
  const stack = kit.batch(root);
  bundle(stack);
  const load = stack.mesh();
  const blades = kit.batch(root, 0, 119, 62);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    blades.oval(fan, 0, 9.1 * Math.cos(a), 9.1 * Math.sin(a), 2, 8.4, 5.9, [a + 0.35, 0, 0]);
  }
  const windmill = blades.mesh();
  const tarp = kit.batch(root, 0, 89, 39);
  tarp.box('#317da2', 0, 0, 0, 61, 5, 84);
  for (const f of [-1, 1]) {
    tarp.box('#266486', f * 30.6, -8, 1, 2, 17, 83);
    tarp.box('#f8ce4d', f * 31.7, -11, 1, 1, 2.4, 83);
  }
  const cover = tarp.mesh();
  const horn = joint(root, 0, 76, -16);
  const trumpet = kit.batch(horn);
  trumpet.line(
    brass,
    [
      [-21, 3, 1],
      [-28, 7, 3],
      [-29, 12, 8],
    ],
    2.4,
  );
  trumpet.tube(brass, [-29, 11, 7], [-29, 17, 16], 2.4, 8.25, 18);
  trumpet.tube(rust, [-29, 17, 16], [-29, 17.5, 16.8], 6.7, 6.7, 18);
  trumpet.mesh();
  const blare = kit.batch(horn, -29, 20, 22);
  for (const f of [-1, 0, 1]) {
    blare.tube('#fff184', [f * 6, 3, 1], [f * 12, f ? 10 : 15, f ? 5 : 8], 1.6, 1, 5);
  }
  const rays = blare.mesh({ unlit: true, cast: false });
  const bulb = kit.batch(horn, -24, 4, -3);
  bulb.oval(ink, 0, 0, 0, 7.4, 7.8, 7.8);
  const rubber = bulb.mesh();
  const lamp = kit.batch(root);
  lamp.box('#ffc338', 0, 28, 87.1, 16, 5, 4);
  const reflector = lamp.mesh({ cast: false, unlit: true });
  return (p, pose) => {
    front.rotation.x = rear.rotation.x = pose.roll;
    load.position.y = 0.46 * pose.bob;
    windmill.rotation.x = pose.roll * 0.12;
    cover.visible = p.rain > 0.01;
    cover.scale.y = p.rain + 0.01;
    // The horn is mounted beside the collector's outer hand.
    horn.position.x = 28 * (1 - p.face);
    horn.rotation.x = 0.14 * pose.honk;
    rubber.scale.y = 1 - 0.49 * pose.honk;
    rays.visible = pose.honk > 0.08;
    rays.scale.setScalar(pose.honk);
    reflector.visible = p.dusk > 0.2;
  };
}

// Only open a window when he actually crosses a cat in the camera's
// view. Check the driver and the two ends of the trolley separately.
function crosses(p, cam, targets) {
  if (!cam || !targets) return false;
  const dx = p.face / Math.hypot(1, p.slope);
  const dz = dx * p.slope;
  return targets.some((cat) => {
    if (Math.abs(cat.x - p.x) > 212 || Math.abs(cat.z - p.z) > 466) return false;
    for (const centre of [-50, 15, 61]) {
      const x = cat.x - (p.x + centre * dx);
      const z = cat.z - (p.z + centre * dz);
      const across = x * cam.cos - z * cam.sin;
      const behind = -x * cam.sin - z * cam.cos;
      const height = (cat.h || 0) + 37;
      const rise = behind * cam.up + height * cam.forward;
      if (behind > -36 && Math.abs(across) < 93 && rise < 145 * cam.forward + 61) return true;
    }
    return false;
  });
}

/** Update only a visible trolley. All geometry belongs to the workshop.
 * The street supplies the cutaway material and releases it on a shuffle. */
export function karungGuniRig(kit, scene, cutaway) {
  const root = joint(scene);
  const walk = collector(kit, root);
  const rattle = cart(kit, root);
  const meshes = [];
  root.traverse((m) => {
    if (m.isMesh) meshes.push({ m, original: m.material });
  });
  let open = false;
  return (s, still, close, time, cam, targets) => {
    const p = karungGuni(s, still ? s.t : time);
    // Enter below the tree canopy. An edge-to-edge TV view can see
    // through to the grass beyond it when the cats are spread out.
    root.visible = !!p && p.x > -266 && p.x < WIDTH + 266 && close(p, 275);
    if (!root.visible) return;
    const pose = collectorPose(p, still);
    root.position.set(p.x, 0, p.z);
    root.rotation.y = Math.atan2(p.face, p.face * p.slope);
    const crossing = crosses(p, cam, targets);
    if (cutaway && open !== crossing) {
      open = crossing;
      for (const { m, original } of meshes) m.material = open ? cutaway : original;
    }
    walk(p, pose);
    rattle(p, pose);
  };
}

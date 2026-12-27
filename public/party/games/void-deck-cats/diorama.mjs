import { fairground, openStall } from './festival.mjs';
import { courtSightlines } from './night-court.mjs';
import { plan } from './plan.mjs';
/** Shared orthographic scene. The TV fits everyone in the room and each
 * phone has its own camera. Do not send model or camera data to the server. */
import * as T from '../../vendor/three.module.min.js';
import { NEST, PLAYTHINGS, WIDTH, DEPTH, SLIDE, SLIDE_END, clamp, distance } from './block.mjs';
import { ARCH, BLOCK_W, BLOCK_D, FLAG, PARADE, festoon, footlights } from './districts.mjs';
import { catRig } from './animals.mjs';
import { resident } from './neighbours-3d.mjs';
import { karungGuniRig } from './karung-guni-3d.mjs';
import { mynah, pup, toy, smallProp } from './things-3d.mjs';
import { bloom, border, buildProp, extras, flats, lamp, sampan, tree } from './block-3d.mjs';
import { groundPrint } from './streets.mjs';
import { contactShadows, sunDirection, sunlight } from './sunlight.mjs';
import { rng } from './paint.mjs';
import { PI, joint, workshop } from './mesh.mjs';

function garden(kit, scene, { BEDS, VALVES, TAP }) {
  const beds = [];
  const wet = '#52dae6',
    dry = '#36625c';
  for (let i = 0; i < 3; i++) {
    const bed = BEDS[i],
      valve = VALVES[i];
    const plant = joint(scene, bed.x, 0, bed.z);
    const m = kit.batch(plant);
    bloom(m);
    m.mesh();
    const tube = (hue) => {
      const p = kit.batch(scene);
      p.line(
        hue,
        [
          [TAP.x, 4, TAP.z],
          [valve.x, 4, TAP.z + 112],
          [valve.x, 4, valve.z],
          [valve.x - 35, 4, valve.z + 81],
          [bed.x, 4, bed.z - 109],
          [bed.x, 36, bed.z],
        ],
        7,
        36,
      );
      return p.mesh({ cast: false });
    };
    const pipe = tube(dry),
      water = tube(wet);
    const spray = kit.batch(scene, bed.x, 0, bed.z);
    for (let n = 0; n < 12; n++) {
      const a = (n * PI) / 6;
      spray.line(
        '#7fe7ef',
        [
          [0, 35, 0],
          [32 * Math.cos(a), 93, 24 * Math.sin(a)],
          [74 * Math.cos(a), 50, 52 * Math.sin(a)],
        ],
        1.87,
        10,
      );
    }
    beds.push({ plant, pipe, water, stream: spray.mesh({ cast: false }) });
  }
  return function update(s, t) {
    beds.forEach(({ plant, pipe, water, stream }, i) => {
      const on = Boolean(s.bloom & (1 << i));
      water.visible = stream.visible = plant.visible = on;
      pipe.visible = !on;
      if (on) {
        plant.rotation.z = Math.sin(t * 0.003 + i) * 0.045;
        stream.rotation.y = t * 0.002;
      }
    });
  };
}

const drops = [
  [-57, 9, 31],
  [54, 27, 17],
  [0, 7, 51],
];
function thingPosition(s, it, object, t, cats, humans, birds, slot) {
  object.visible = it.where !== 'off';
  if (!object.visible) return;
  const crab = it.key.startsWith('crab') && !it.asleep;
  const owner = it.by && cats.get(it.by);
  const person = it.where === 'hand' && s.people.find((p) => p.carry === it.key);
  const mouth = owner?.mouth || (person && humans.get(person.id)?.hand) || (it.where === 'bird' && birds[0].beak);
  if (mouth) {
    if (object.parent !== mouth) mouth.add(object);
    const strap = it.key === 'slipper';
    const grasp = strap ? 12 : 7;
    object.position.set(0, person ? 3 : -grasp, person ? 0 : grasp);
    object.rotation.set(
      strap ? 0.97 : 0.1,
      (strap ? -0.61 : 0) + 0.15 * Math.sin(t * 0.006),
      it.key === 'cushion' ? 0.52 : 0,
    );
    object.scale.setScalar(it.where === 'bird' ? 0.7 : strap ? 1.1 : 0.84);
    return;
  }
  if (object.parent !== slot) slot.add(object);
  const front = it.where === 'line',
    home = it.where === 'nest';
  const y = {
    seat: 55,
    line: 88,
    tray: 69,
    ground: crab ? 10 : it.key === 'tiger' ? 25 : it.key === 'slipper' ? 4 : 12,
    tub: 63,
    gift: it.key === 'duck' ? 11 + Math.sin(t * 0.003) * 2 : 16,
  }[it.where];
  if (home) {
    const [dx, dy, dz] = drops[['cushion', 'tiger', 'fish'].indexOf(it.key)];
    object.position.set(NEST.x + dx, dy, NEST.z + dz);
  } else object.position.set(it.x, y, it.z + (front ? 4 : 0));
  object.scale.setScalar(home ? 0.91 : 1.1);
  object.rotation.set(
    0,
    crab ? Math.sin(t * 0.003 + it.x) * 0.31 : it.key === 'slipper' ? 0.72 : -0.23,
    front ? Math.sin(t * 0.004) * 0.07 : crab ? Math.sin(t * 0.021) * 0.065 : 0,
  );
}

function actors(kit, scene, shared, cutaway) {
  const pushcart = karungGuniRig(kit, scene, cutaway);
  const cats = new Map(),
    humans = new Map(),
    toys = new Map();
  const kitten = catRig(kit, scene, 1, true);
  const partner = { id: 'partner', x: 218, z: 649, face: 1, sit: true };
  const skiff = kit.batch(scene);
  sampan(skiff);
  const boat = skiff.mesh();
  const playthings = PLAYTHINGS.map((prop) => {
    const m = kit.batch(scene);
    smallProp(m, prop);
    return m.mesh();
  });
  const b = kit.batch(scene);
  toy(b, 'ball');
  const ball = b.mesh();
  const pups = Array.from({ length: 3 }, () => {
    const m = kit.batch(scene);
    pup(m);
    return m.mesh();
  });
  const birds = Array.from({ length: 3 }, () => {
    const root = joint(scene);
    const m = kit.batch(root);
    mynah(m);
    m.mesh();
    const wings = [-1, 1].map((f) => {
      const w = kit.batch(root, f * 6, 13, 3);
      w.gem('#364055', f * 8, 0, -4, 12, 2.7, 14, [0, f * 0.32, 0]);
      w.gem('#f4ecd0', f * 15, 0, -9, 5, 2.2, 8, [0, f * 0.32, 0]);
      return w.mesh();
    });
    return { root, wings, beak: joint(root, 0, 18, 26) };
  });
  const byLook = new Map();
  return function update(s, me, time, dt, still, close, cam, targets) {
    const t = still ? 0 : time;
    const k = s.kaya;
    pushcart(s, still, close, time, cam, targets);
    const roll = !still && s.boat.splash ? (Math.sin(s.boat.splash * 0.0187) * s.boat.splash) / 840 : 0;
    kitten.root.visible = close(k);
    if (kitten.root.visible) {
      kitten.update(
        {
          ...k,
          ...(s.won ? { dx: 0.47, dz: 0.85 } : {}),
          h: s.done === 7 ? 0 : 18,
          sit: !k.walk,
          meow: k.say ? 360 : 0,
          happy: s.won,
        },
        t,
        dt,
        still,
      );
    }
    cats.clear();
    for (const rig of byLook.values()) rig.root.visible = false;
    for (const p of s.cats) {
      if (p.far || !close(p)) continue;
      let rig = byLook.get(p.look);
      if (!rig || rig.style !== p.style) {
        rig?.dispose();
        rig = catRig(kit, scene, p.look, false, p.style);
        byLook.set(p.look, rig);
      }
      rig.root.visible = shared || p.id === me.id || distance(p, me) > 13;
      const turn = s.won && distance(p, k) < 340 ? Math.sign(k.x - p.x) : 0;
      rig.update(
        { ...p, ...(turn ? { dx: 0.73 * turn, dz: 0.69, walk: 0 } : {}), h: p.hide ? 0 : p.h, happy: s.won },
        t,
        dt,
        still,
      );
      rig.root.rotation.z = p.on === 'boat' ? 0.155 * roll : 0;
      cats.set(p.id, rig);
    }
    partner.mode = s.people[0].mode === 'pursuit' ? 'laugh' : 'chess';
    for (const p of [...s.people, partner]) {
      const visible = close(p, 200);
      if (visible && !humans.has(p.id)) humans.set(p.id, resident(kit, scene, p.id));
      const rig = humans.get(p.id);
      if (!rig) continue;
      rig.root.visible = visible;
      if (visible) rig.update(p, t, dt, still);
    }
    s.birds.forEach((p, i) => {
      const { root, wings } = birds[i];
      root.visible = close(p);
      root.position.set(p.x, p.fly ? 78 + Math.sin(t * 0.022) * 7 : 1, p.z);
      root.rotation.y = p.face * 1.16;
      const a = p.fly ? Math.sin(t * 0.023) * 1.1 : -1.1;
      wings[0].rotation.z = -a;
      wings[1].rotation.z = a;
    });
    for (const it of s.things) {
      if (!toys.has(it.key)) {
        const m = kit.batch(scene);
        toy(m, it.key);
        toys.set(it.key, m.mesh());
      }
      const object = toys.get(it.key);
      if (it.by && !cats.has(it.by)) {
        object.visible = false;
        continue;
      }
      thingPosition(s, it, object, t, cats, humans, birds, scene);
    }
    for (const m of playthings) m.visible = false;
    for (const p of s.toys ?? []) {
      const m = playthings[p.i],
        { r, kind } = PLAYTHINGS[p.i];
      m.visible = true;
      const tin = kind === 'tin',
        upright = tin && !p.roll;
      m.position.set(p.x, p.h + (upright ? 18 : r), p.z);
      m.rotation.set(p.roll, p.face, tin && !upright ? PI / 2 : 0, 'YXZ');
    }
    ball.position.set(s.ball.x, 19, s.ball.z);
    ball.rotation.set(s.ball.spin, -s.ball.spin * 0.34, 0);
    boat.position.set(s.boat.x, 2 * Math.sin(t * 0.003), s.boat.z);
    boat.rotation.set(0, s.boat.heading, 0.036 * Math.sin(t * 0.003) + 0.255 * roll);
    s.pups.forEach((p, i) => {
      const aboard = !(s.lights & FLAG.canal) && s.boat.aboard & (1 << i);
      const model = pups[i];
      model.position.set(p.x, (aboard ? 32 : 6) + 1.92 * Math.sin(t * 0.003 + i), p.z);
      model.rotation.y = -0.37 + Math.cos(t * 0.003 + i);
    });
  };
}

function rings(kit, scene, { DRUMS }) {
  const markers = [...DRUMS, ...PARADE].map((p, i) => {
    const m = kit.batch(scene, p.x, i < 3 ? 89 : 1.5, p.z);
    if (i >= 3) {
      m.hoop('#ffe869', 0, 0, 0, 89, 6.1, [PI / 2, 0, 0]);
      lamp(m, 0, 102, 0, true, 1.41);
    } else {
      m.hoop('#fff6a9', 0, 0, 0, 52, 6, [PI / 2, 0, 0]);
      for (let i = 0; i < 8; i++)
        m.post('#fff6a9', Math.sin((i * PI) / 4) * 51, 14, Math.cos((i * PI) / 4) * 51, 3, 21);
    }
    return m.mesh({ cast: false, unlit: true });
  });
  const string = Array.from({ length: 5 }, (_, i) => {
    const m = kit.batch(scene, ARCH.x + (i - 2) * 68, 143 + Math.abs(i - 2) * 14, ARCH.z - 175);
    lamp(m);
    return m.mesh({ cast: false, unlit: true });
  });
  return function update(s, t) {
    markers.forEach((o, i) => {
      o.visible = i < 3 ? s.band.flash === i : s.parade === i - 2;
      if (o.visible) o.scale.setScalar(1 + Math.sin(t * 0.008) * 0.06);
    });
    for (let i = 0; i < 5; i++) string[i].visible = Boolean(s.lights & (1 << i));
  };
}

// A string of paper lanterns and little paw prints draw out the route as
// Kaya walks. One texture supplies the coloured bloom for every lamp.
function lights(kit, scene, doc) {
  const all = joint(scene);
  const glow = doc.createElement('canvas');
  glow.width = glow.height = 96;
  const ctx = glow.getContext('2d');
  const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 48);
  for (const [stop, colour] of [
    [0, '#fff7bfed'],
    [0.21, '#ffb22bc2'],
    [0.49, '#ff6c2180'],
    [1, '#ec441300'],
  ])
    g.addColorStop(stop, colour);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  const halos = [];
  function halo(point, size, floor = false) {
    const m = kit.surface(all, glow, point.x, point.h, point.z, size, size, 0, 0, true);
    m.material.depthWrite = false;
    m.material.blending = T.AdditiveBlending;
    m.renderOrder = 3;
    halos.push({ m, floor });
    return m;
  }

  const stage = kit.batch(all);
  const lights = kit.batch(all);
  for (let i = 0; i < festoon.length; i++) {
    const p = festoon[i];
    if (i % 8 === 0) {
      stage.post('#864440', p.x, p.h / 2 + 22, p.z, 7, p.h + 44);
      stage.post('#ffca50', p.x, p.h + 57, p.z, 11, 26);
    }
    if (i) {
      const a = festoon[i - 1];
      stage.tube('#482938', [a.x, a.h + 40, a.z], [p.x, p.h + 40, p.z], 2.7);
    }
    stage.post('#48323a', p.x, p.h + 33, p.z, 1.8, 18);
    lamp(lights, p.x, p.h, p.z, true, i % 2 ? 0.85 : 1.07);
    halo(p, 170);
    halo({ x: p.x, z: p.z + 25, h: 4 }, 310, true);
  }
  stage.mesh();
  lights.mesh({ unlit: true, cast: false });

  const trail = footlights.map((p, i) => {
    const m = kit.batch(all, p.x, 4, p.z);
    m.oval('#ffc056', 0, 0, 0, 10, 2, 9);
    for (let j = -1; j <= 1; j++) m.post('#ffe889', j * 8, 1, j * j * 3 - 12, 3.9, 2);
    const object = m.mesh({ unlit: true, cast: false });
    const a = PARADE[p.stage - 1];
    object.rotation.y = Math.atan2(p.x - a.x, p.z - a.z);
    const haloObject = halo({ ...p, h: 5 }, 92, true);
    return { object, haloObject, stage: p.stage, i };
  });
  const spots = PARADE.map((p) => halo({ ...p, h: 6 }, 419, true));
  const main = halo({ ...ARCH, h: 128 }, 242);
  const central = halo({ x: 2760, z: 1828, h: 5 }, 738, true);
  const flares = Array.from({ length: 14 }, (_, i) => {
    const x = 2103 + ((i * 409) % 1340),
      z = 1432 + ((i * 237) % 689);
    const obj = kit.batch(all, x, 96, z);
    lamp(obj, 0, 0, 0, true, 0.53 + (i % 5) * 0.1);
    const mesh = obj.mesh({ unlit: true, cast: false });
    const light = halo({ x, z, h: 96 }, 118);
    return { mesh, light, x, z, i };
  });
  return function update(s, camera, t, still, show) {
    all.visible = Boolean(s.lights) && show({ x: 2760, z: 1790 }, 947);
    if (!all.visible) return;
    const darkness = s.dusk * 0.001;
    for (const { m, floor } of halos) {
      if (floor) m.rotation.x = -PI / 2;
      else m.quaternion.copy(camera.quaternion);
      m.material.opacity = darkness * (floor ? 0.19 : 0.44);
    }
    main.material.opacity = darkness * 0.52;
    central.material.opacity = darkness * 0.37;
    spots.forEach((m, i) => {
      m.visible = s.won || s.parade === i + 1;
      m.material.opacity = s.won ? 0.37 : 0.54 + 0.14 * Math.cos(t * 0.005);
    });
    for (const { object, haloObject, stage, i } of trail) {
      object.visible = haloObject.visible = stage <= s.parade;
      const pulse = !still && stage === s.parade ? 0.5 + 0.5 * Math.cos(i * 1.06 - t * 0.006) : 0;
      object.scale.setScalar(1 + pulse * 0.43);
      haloObject.material.opacity = 0.26 + pulse * 0.39;
    }
    for (const { mesh, light, x, z, i } of flares) {
      mesh.visible = light.visible = (s.won || (i % 4 === 0 && s.parade > 1)) && Math.abs(x - s.kaya.x) > 185;
      if (!mesh.visible) continue;
      const timer = still ? 3000 : s.won ? Math.max(0, t - s.paradeAt) : t;
      const y = 101 + ((i * 89 + timer * 0.085) % 321);
      mesh.position.set(x + Math.cos(t * 0.001 + i) * 31, y, z);
      mesh.rotation.z = 0.13 * Math.sin(t * 0.003 + i);
      light.position.copy(mesh.position);
    }
  };
}

function street(kit, scene, { FIXTURES, tiles, DRUMS }) {
  const panels = Array.from({ length: 3 }, () => null);
  const p = joint(scene);
  extras(kit, p);
  const meshes = new Map();
  const green = border(kit, scene);
  // A high canopy just outside the frame scatters evening sun across the
  // concrete. Use the real shadow map, so even the actors pick up its shade.
  const shadows = [];
  const rand = rng(938);
  for (const [x, z, w, d] of [
    [229, 961, 238, 180],
    [1011, 466, 236, 156],
    [1515, 1145, 273, 197],
    [2950, 913, 176, 172],
    [1904, 1780, 222, 260],
    [4314, 2202, 147, 185],
  ]) {
    const shade = kit.batch(scene);
    for (let i = 0; i < 20; i++) {
      const a = rand() * 2 * PI,
        r = Math.sqrt(rand()),
        u = x + Math.cos(a) * w * r,
        v = z + Math.sin(a) * d * r;
      // Project back up the ray toward the sun.
      for (let j = 0; j < 8; j++)
        shade.gem('#719842', u + 319 + rand() * 107, 640, v + 187 + rand() * 83, rand() * 18 + 9, 8, rand() * 16 + 12, [
          0,
          rand() * PI,
          0.24,
        ]);
    }
    const shadow = shade.mesh();
    shadow.material = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    shadows.push({ x, z, shadow });
  }
  // Keep the outline of a foreground object. Cutting a small opening in
  // screen space avoids looking through dozens of translucent leaf layers.
  // Up to sixteen cats plus three targets during rehearsal or takraw.
  const windows = Array.from({ length: 19 }, () => new T.Vector3());
  const openings = { value: 0 };
  function reveal(inner, outer, minimum) {
    const material = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: true });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.opening = { value: windows };
      shader.uniforms.openCount = openings;
      shader.uniforms.edge = { value: new T.Vector3(inner, outer, minimum) };
      shader.fragmentShader =
        'uniform vec3 opening[19]; uniform int openCount; uniform vec3 edge;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `float d = 2.0;
         for (int i=0; i<19; ++i) {
           if (i>=openCount) break;
           d = min(d, length(gl_FragCoord.xy - opening[i].xy) / opening[i].z);
         }
         if (d < edge.x && edge.z == 0.0) discard;
         diffuseColor.a *= mix(edge.z, 1.0, smoothstep(edge.x, edge.y, d));
         #include <opaque_fragment>`,
        );
    };
    return material;
  }
  const cutaway = reveal(0.66, 1.2, 0);
  // Keep the passing collector and the slide recognisable even when the
  // cat runs behind them. Only the small opening near the cat fades.
  const softCutaway = reveal(0.37, 0.59, 0.09);
  // Avoid waiting for the other end of the estate before drawing the first
  // frame. Static meshes are shared for all subsequent visits.
  function update(s, targets, close, cam, ratio, project, shared, still) {
    const rehearsal = ['show', 'echo', 'again'].includes(s.band.phase);
    const play = openStall(s, 2) ? courtSightlines(s) : rehearsal ? DRUMS : [];
    openings.value = targets.length + play.length;
    for (let i = 0; i < openings.value; i++) {
      const cat = i < targets.length;
      const p = cat ? targets[i] : play[i - targets.length];
      const [x, y] = project(p, cat ? (p.h || 0) + 37 : (p.h ?? 80));
      const radius = !cat && p.h > 140 ? 165 : 103;
      windows[i].set(x * ratio, (cam.h - y) * ratio, Math.max(shared ? 19 : 48, radius * cam.k) * ratio);
    }
    for (const p of green) {
      p.mesh.visible = !s.won && close(p, 655);
      if (!p.material) p.material = p.mesh.material;
      p.mesh.material = targets.some(
        (me) => p.z - me.z > -430 && (me.z > DEPTH - 670 || me.x < 420 || me.x > WIDTH - 450),
      )
        ? cutaway
        : p.material;
    }
    for (const p of shadows) p.shadow.visible = close(p, 295);
    for (let i = 0; i < 3; i++) {
      const show = close({ x: 920 + i * 1840, z: 0 }, 1040);
      if (show && !panels[i]) {
        panels[i] = joint(scene);
        flats(kit, panels[i], i, tiles[i]);
      }
      if (panels[i]) panels[i].visible = show;
      if (show) panels[i].userData.updateWindows?.(s.dusk);
    }
    for (const f of FIXTURES) {
      const show = close(f, Math.max(f.w, f.d) * 0.55 + 390);
      let data = meshes.get(f);
      if (!show && !data) continue;
      if (!data) {
        const root = joint(scene, f.x, 0, f.z);
        const foliage = f.kind === 'tree' ? kit.batch(root) : null;
        const prop = foliage && DRUMS.some((d) =>
          Math.abs(d.x - f.x) < 140 && f.z > d.z && f.z - d.z < 590)
          ? { ...f, courtside: true } : f;
        const model = buildProp(kit, root, prop);
        if (foliage) tree(foliage, rng(f.x), true, prop);
        const leaves = foliage?.mesh();
        const signs = root.children.filter((o) => o.material?.map);
        data = { root, model, leaves, signs, original: model?.material };
        meshes.set(f, data);
      }
      const { root, model, leaves, original } = data;
      root.visible = show;
      if (!show || !model) continue;
      if (s.won && f.z > 2250) {
        root.visible = false;
        continue;
      }
      let open = false,
        cutLeaves = false;
      const reach = cam.forward / cam.up;
      for (const me of targets) {
        const ahead = f.z - me.z;
        const dx = f.x - me.x - (ahead * cam.sin) / cam.cos;
        const front = ahead + f.d * 0.5;
        const tall = ahead < (f.h - (me.h || 0) + 36) * reach + f.d * 0.5;
        const occludes = front > 2 && tall && Math.abs(dx) < f.w * 0.5 + 55 && f.kind !== 'water';
        if (occludes && f.h >= 89 && !(f.kind === 'slide' && s.prompt?.act === 'riding')) open = true;
        if (leaves && ahead > -40 && ahead < 377 * reach + 226 && Math.abs(dx) < 337) cutLeaves = true;
      }
      const climbing = f.kind === 'slide' && s.prompt?.act === 'slide';
      model.material = open ? (climbing ? softCutaway : cutaway) : original;
      root.userData.updatePhone?.(s, still, open, cutaway);
      for (const sign of data.signs) sign.visible = !open;
      if (leaves) leaves.material = cutLeaves || play.length ? cutaway : original;
      if (f.kind === 'basket') {
        root.rotation.z = s.basket ? -1.1 : 0;
        root.position.y = s.basket ? 25 : 0;
      }
    }
  }
  return {
    update,
    softCutaway,
    dispose() {
      cutaway.dispose();
      softCutaway.dispose();
      for (const p of shadows) p.shadow.material.dispose();
    },
  };
}

export function diorama(canvas, { compact = false, shared = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost()) throw new Error('3D unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  // A TV can outlive several rounds. Reuse its GL context, but drop the old
  // street meshes and floor texture before drawing a new arrangement.
  let art, world;
  let w = canvas.width,
    h = canvas.height;
  return {
    ready: () => !art || art.ready(),
    resize(width, height) {
      w = width;
      h = height;
      art?.resize(w, h);
    },
    render(s, opts) {
      if (world !== plan(s)) {
        art?.dispose();
        world = plan(s);
        art = buildWorld(canvas, gl, renderer, compact, shared, world);
        art.resize(w, h);
      }
      art.render(s, opts);
    },
    coords: () => art?.coords(),
    project: (p, lift) => art?.project(p, lift),
    point: (x, y) => art?.point(x, y),
    axis: (x, y) => ({ x: x * Math.cos(0.18) + y * Math.sin(0.18), z: y * Math.cos(0.18) - x * Math.sin(0.18) }),
    dispose() {
      art?.dispose();
      renderer.dispose();
    },
  };
}
function buildWorld(canvas, gl, renderer, compact, shared, world) {
  const scene = new T.Scene();
  const depth = shared ? 6700 : 3000;
  const camera = new T.OrthographicCamera(-640, 640, 360, -360, 1, 2 * depth + 900);
  const kit = workshop({ wide: shared });
  const sky = new T.HemisphereLight('#e1edff', '#fac5af', 1.52);
  const sun = new T.DirectionalLight('#ffdda7', 2.61);
  scene.background = new T.Color('#56956c');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  const size = compact ? 1024 : shared ? 1280 : 1536;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.normalBias = 0.95;
  sun.shadow.bias = -0.00028;
  sun.shadow.radius = 2.15;
  scene.add(sun, sun.target, sky);
  const layout = street(kit, scene, world);
  const celebrate = lights(kit, scene, canvas.ownerDocument);
  const festival = fairground(kit, scene, world);
  const daylight = sun.color.clone(),
    amber = new T.Color('#ff8751');
  const overheadDay = sky.color.clone(),
    evening = new T.Color('#889aea');
  const pool = new T.PointLight('#ff973b', 0, 967, 1);
  pool.position.set(2760, 295, 1830);
  scene.add(pool);
  const animate = actors(kit, scene, shared, layout.softCutaway);
  const beds = garden(kit, scene, world),
    markers = rings(kit, scene, world);
  const paper = canvas.ownerDocument.createElement('canvas');
  const xPad = 702,
    zPad = 815;
  const wide = WIDTH + 2 * xPad,
    tall = DEPTH + 2 * zPad;
  paper.width = compact ? 2840 : 3976;
  paper.height = Math.round((tall * paper.width) / wide);
  const ctx = paper.getContext('2d');
  ctx.scale(paper.width / wide, paper.height / tall);
  ctx.translate(xPad, zPad);
  groundPrint(ctx, true, world);
  contactShadows(ctx, world);
  const ground = kit.surface(scene, paper, WIDTH / 2, 0, DEPTH / 2, wide, tall, -PI / 2);
  const sunbeams = sunlight(kit, scene, canvas.ownerDocument, ground, world, compact);
  let w = 0,
    h = 0,
    ratio = 1,
    cam = null,
    pan;
  // Only submit another frame once the GPU has caught up. Long command
  // queues otherwise delay input and the room's DOM even between frames.
  let pending,
    missed = 0,
    busy = 0,
    quality = 1;
  function ready() {
    if (!pending) return true;
    const result = gl.clientWaitSync(pending, 0, 0);
    if (result === gl.TIMEOUT_EXPIRED) {
      missed++;
      return false;
    }
    gl.deleteSync(pending);
    pending = null;
    busy = missed >= 2 ? busy + 1 : Math.max(0, busy - 1);
    missed = 0;
    if (busy >= 5 && quality > 0.64) {
      quality *= 0.8;
      busy = 0;
      resolution();
    }
    return true;
  }
  function resolution() {
    ratio =
      quality *
      Math.min(
        1.85,
        canvas.ownerDocument.defaultView.devicePixelRatio || 1,
        (compact ? 1160 : shared ? 1620 : 1750) / Math.max(w, h),
      );
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
  }
  function resize(width, height) {
    w = width;
    h = height;
    resolution();
    pan = null;
  }
  function render(
    s,
    { track, time, dt = 17, still = false, zoom = 1, portrait = false, angle = 0.18, pitch, focus, court } = {},
  ) {
    const me = s.won ? { ...s.kaya, dx: 0, dz: 0, h: 0 } : (s.cats.find((c) => c.id === track) ?? s.cats[0]);
    if (!me || !w || !h) return;
    // Blend into a steeper view as the cat reaches an open court, rather
    // than popping the camera on the exact frame of a street crossing.
    let overhead = 0;
    for (const i of [2, 3, 5]) {
      const { x, z } = world.STREETS[i];
      const edge = Math.min(me.x - x, x + BLOCK_W - me.x, me.z - z, z + BLOCK_D - me.z);
      overhead = Math.max(overhead, clamp((edge + 160) / 320, 0, 1));
    }
    // A shop awning or school gate can sit right below the slide. Lift the
    // view on approach and keep it level for the whole ride to the foot.
    const edge = Math.hypot(me.x - clamp(me.x, SLIDE_END.x, SLIDE.x), me.z - SLIDE.z);
    const playground = clamp((365 - edge) / 252, 0, 1);
    const lift = playground * playground * (3 - 2 * playground);
    overhead = Math.max(overhead, lift);
    const unit = compact
      ? portrait
        ? Math.max(w / 610, h / 1070)
        : Math.min(w / 1070, h / 552)
      : Math.min(w / 1100, h / 636);
    const finale = s.won && !still ? clamp((s.t - s.paradeAt) / 3300, 0, 1) : 0;
    const distanceScale = (1 - 0.16 * overhead) * unit * (s.won ? 0.94 + 0.24 * finale : zoom);
    const yaw = s.won ? -0.08 + 0.31 * finale : angle;
    const low = compact ? (portrait ? 0.64 : 0.544) : 0.473;
    const tilt = pitch ?? (s.won ? 0.41 - 0.1 * finale : low + (0.75 - low) * overhead + 0.15 * lift);
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      up = Math.sin(tilt),
      forward = Math.cos(tilt);
    const x = focus?.x ?? me.x + (still ? 0 : me.dx * 39);
    const z =
      focus?.z ?? me.z - (portrait ? 127 : 37 + (compact ? 37 : 95) * (1 - overhead)) + (still ? 0 : me.dz * 27);
    const target = court ?? { x: clamp(x, 122, WIDTH - 165), z: clamp(z, 40, DEPTH - 93), k: distanceScale };
    if (s.won) {
      target.x = (s.kaya.x + 2760) / 2;
      target.z = s.kaya.z - (portrait ? 19 : 56);
    }
    const f = 1 - Math.exp(-dt * 0.012);
    if (focus?.k && !s.won) pan = { ...focus };
    else if (!pan || still || distance(pan, target) > 1050) pan = target;
    else for (const key of ['x', 'z', 'k']) pan[key] += (target[key] - pan[key]) * f;
    const k = pan.k,
      halfW = w / (2 * k),
      halfH = h / (2 * k);
    Object.assign(camera, { left: -halfW, right: halfW, bottom: -halfH, top: halfH });
    camera.updateProjectionMatrix();
    const cy = portrait ? 73 : 39;
    camera.position.set(pan.x + sin * forward * depth, cy + up * depth, pan.z + cos * forward * depth);
    camera.lookAt(pan.x, cy, pan.z);
    cam = { x: pan.x, z: pan.z, k, cy, up, forward, cos, sin, w, h };
    const sunSize = Math.max(680, halfW + halfH * 0.76);
    const reach = Math.max(1, sunSize / 1950);
    Object.assign(sun.shadow.camera, {
      left: -sunSize,
      right: sunSize,
      top: sunSize,
      bottom: -sunSize,
      near: 110,
      far: 5500 * reach,
    });
    sun.shadow.camera.updateProjectionMatrix();
    const snap = (2 * sunSize) / size;
    const u = Math.round(pan.x / snap) * snap,
      v = Math.round(pan.z / snap) * snap;
    sun.target.position.set(u, 0, v);
    sun.position.set(u + sunDirection.x * reach, sunDirection.y * reach, v + sunDirection.z * reach);
    const dusk = s.dusk * 0.001;
    // The shower falls at 328. Blend light by the framing even on a TV
    // where one cat is under shelter and another is across the canal.
    const rain = s.rain ? (still ? 1 : clamp((s.t - s.rain) / 2200, 0, 1)) : 0;
    const shower = rain * clamp(0.5 + Math.min(BLOCK_W - pan.x, BLOCK_D - pan.z) / 523, 0, 1);
    sun.intensity = (2.61 - 1.32 * shower) * (1 - 0.74 * dusk);
    sun.color.copy(daylight).lerp(amber, dusk);
    sky.color.copy(overheadDay).lerp(evening, dusk);
    sky.intensity = 1.52 - 0.34 * dusk;
    pool.intensity = Math.max(0, dusk - 0.34) * 1370;
    celebrate(
      s,
      camera,
      still ? 0 : (time ?? s.t),
      still,
      (p, r) => distance(p, pan) < r + Math.max(halfW, halfH / up),
    );
    const visible = (p, extra = 149) =>
      Math.abs(p.x - pan.x) < halfW + halfH * 0.52 + extra && Math.abs(p.z - pan.z) < halfH / up + halfW * 0.29 + extra;
    const t = still ? 0 : (time ?? s.t);
    sunbeams(s, camera, cam, t, still, rain, dusk, shower);
    const targets = shared && !s.won ? s.cats : [me];
    layout.update(s, targets, visible, cam, ratio, project, shared, still);
    animate(s, me, t, dt, still, visible, cam, targets);
    markers(s, t);
    beds(s, t);
    festival(s, t, still, visible);
    renderer.render(scene, camera);
    if (pending) gl.deleteSync(pending);
    pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }
  function project(p, lift = 0) {
    const { k, x, z, sin, cos, cy, up, forward } = cam;
    return [
      w / 2 + k * ((p.x - x) * cos - (p.z - z) * sin),
      h / 2 + k * ((p.x - x) * sin * up + (p.z - z) * cos * up + (cy - lift) * forward),
    ];
  }
  function point(localX, localY) {
    const { k, x, z, sin, cos, cy, up, forward } = cam;
    const u = (localX - w / 2) / k,
      v = ((localY - h / 2) / k - cy * forward) / up;
    return { x: clamp(x + u * cos + v * sin, 0, WIDTH), z: clamp(z - u * sin + v * cos, 0, DEPTH) };
  }
  return {
    ready,
    render,
    resize,
    coords: () => cam,
    point,
    project,
    dispose() {
      if (pending) gl.deleteSync(pending);
      kit.dispose();
      layout.dispose();
      sun.shadow.dispose();
    },
  };
}

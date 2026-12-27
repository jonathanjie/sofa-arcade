import { clamp, distance, SLOPE } from './block.mjs';
import { alpha, gradient, group, INK, oval, palette, path, rect, stroke, TAU } from './paint.mjs';
import { plan } from './plan.mjs';

const pieces = [0, 1, 2];

// The sampan can never be a bottleneck. Each fragment also has a line
// to a different bank, with a clear approach past the jetty and benches.
// Hosts and phones sample the same tide from room time, even in still mode.
export function moonReel(s, g, i) {
  const { x, z } = plan(s).LAKE;
  const n = (s.night.seed >>> (5 * i)) & 31;
  const east = i === 1;
  const side = i ? 1 : -1;
  const offset = ((n % 5) - 2) * (east ? 18 : 38);
  const bank = east ? { x: x + 602, z: z + offset } : { x: x - 117 + offset, z: z + 398 * side };
  const ring = east ? { x: x + 396, z: bank.z } : { x: bank.x, z: z + (i ? 212 : -264) };
  const post = east ? { x: bank.x - 16, z: bank.z - 98 } : { x: bank.x + 98, z: bank.z - 16 * side };
  const boat = { x: ring.x - (east ? 148 : 135), z: ring.z + (east ? 22 : 28 * side) };
  const period = 5520 + 460 * ((n + i) % 5);
  const caught = !!(g.hit & (1 << i));
  // Hold the actual catch point for the flight to the centre of the pond.
  const time = caught && g.at[i] ? g.at[i] : s.t;
  const phase = (time - s.night.at + n * 277) / period;
  const drift = Math.sin(phase * 2 * Math.PI);
  const width = 0.35 + g.miss[i] * 0.095;
  const swing = east ? 146 : 167;
  const fragment = { x: ring.x + (east ? 0 : drift * swing), z: ring.z + (east ? drift * swing : 0) };
  return {
    i,
    bank,
    boat,
    ring,
    post,
    fragment,
    caught,
    perfect: Math.abs(drift) < 0.134,
    aligned: Math.abs(drift) <= width,
    radius: swing * width,
    age: g.at[i] ? s.t - g.at[i] : Infinity,
  };
}

function target(s, g, me) {
  const aboard = me?.on === 'boat';
  const world = plan(s);
  // Only use details shared even with the most distant phone.
  const position = (p) => ({ x: Math.round(p.x), z: Math.round(p.z) });
  const from = me ? position(me) : world.JETTY;
  const open = [];
  for (const i of pieces) {
    if (g.hit & (1 << i)) continue;
    const reel = moonReel(s, g, i);
    open.push(aboard ? reel.boat : reel.bank);
  }
  if (open.length < 2) return open[0] ?? world.JETTY;
  const closest = open.reduce((a, b) => (distance(from, a) <= distance(from, b) ? a : b));
  const gap = distance(from, closest);
  // Respect a player already at a reel. Boat crews choose their own line.
  if (!me || aboard || s.cats.length < 5 || gap < 225) return closest;
  const friends = s.cats
    .filter((c) => c.id !== me.id && !c.item)
    .map(position)
    .filter((p) => world.district(p).index === 5);
  if (!friends.length) return closest;
  // Spread simultaneous arrivals over free lines, with a bounded detour.
  // These are only map suggestions. A tap on any float still goes there.
  const first = open[(me.look ^ s.night.seed) % open.length];
  const choices = open.filter((p) => distance(from, p) < gap + 900);
  const count = (p) => friends.filter((c) => distance(c, p) < 204).length;
  return choices.reduce((a, b) => {
    const diff = count(a) - count(b);
    if (diff) return diff < 0 ? a : b;
    if (first === a || first === b) return first;
    return distance(from, a) <= distance(from, b) ? a : b;
  });
}

export const canal = {
  title: 'Paper moon',
  story: 'Din’s moon lantern tore into three pieces on the water.',
  icon: 'moon',
  win: 'A full moon over the canal!',
  target,
  taps(s, me) {
    const taps = [];
    for (const i of pieces) {
      const r = moonReel(s, s.night.games[5], i);
      if (r.caught) continue;
      const shore = s.prompt?.key === 'moon' + i ? s.prompt.spot : r.bank;
      const to = me.on === 'boat' ? r.boat : shore;
      taps.push([r.post, 40, 55, to], [r.ring, 4, 61, to], [r.fragment, 26, 51, to]);
    }
    return taps;
  },
  hint(s, g, me) {
    return me?.on === 'boat'
      ? 'Sail beside the floats. Splash when the paper lights them up.'
      : 'By a reel, tug when the floats light up. Or splash from the sampan.';
  },
  drawIcon: icon,
  // Keep the cat, its line and the lantern together for the whole catch.
  // Use the same framing after the last tug, while the paper is in flight.
  lens(s, me, w, h, compact) {
    const centre = hub(s);
    const near =
      me.on === 'boat' ? 0 : Math.min(...pieces.map((i) => distance(me, moonReel(s, s.night.games[5], i).bank)));
    const lead = clamp((401 - near) / 210, 0, 1);
    if (!lead) return null;
    const tall = compact && h > w;
    return {
      x: mix(me.x, centre.x, 0.45 * lead),
      z: mix(me.z, centre.z, 0.48 * lead) + (tall ? 165 : 38) * lead,
      k: Math.min(w / (tall ? 690 + 180 * lead : 1190 + 170 * lead), h / (600 + 193 * lead)),
    };
  },
  build,
  paper,
};

const gold = '#ffbf42';
const ember = '#d54235';
const knots = '#762e35';
const tea = '#17394b';
const butter = '#fffab0';
const hub = (s) => ({ x: plan(s).LAKE.x + 93, z: plan(s).LAKE.z + 15 });
const mix = (a, b, amount) => a + (b - a) * amount;

function shine(c, x, y, size, tint = butter) {
  group(c, x, y, () => path(c, 'M0 -13Q2 -2 11 0Q2 2 0 13Q-2 2 -11 0Q-2 -2 0 -13', tint), size / 13);
}

function bunny(c) {
  // A single cut-paper rabbit spans all three pieces of Din’s lantern.
  oval(c, 0, 21, 27, 21, knots, null, 0, -0.3);
  oval(c, -15, -2, 18, 16, knots);
  oval(c, -14, -28, 6, 23, knots, null, 0, -0.16);
  oval(c, 0, -26, 6, 23, knots, null, 0, 0.58);
  oval(c, 27, 9, 7, 7, knots);
  oval(c, -21, -4, 3, 3, butter);
  oval(c, -24, 37, 13, 5, knots);
  shine(c, 38, -21, 14, ember);
  shine(c, -47, 14, 9, ember);
}

function moon(c) {
  oval(c, 0, 0, 72, 72, gold, knots, 5);
  oval(c, 0, 0, 65, 65, gradient(c, 0, -55, 0, 65, '#fffdef', '#ffed83', '#ffa334'), butter, 4);
  bunny(c);
}

function icon(c) {
  stroke(c, ember, 4, 0, 13, 0, 22);
  rect(c, -5, 15, 10, 4, knots);
  group(c, 0, -2, () => moon(c), 0.276);
}

// Cut across the same painting on both screens. The seams and the
// rabbit join exactly when the last piece settles into the floating frame.
function petal(c, i) {
  c.save();
  c.beginPath();
  c.moveTo(0, 0);
  const start = (Math.PI * (2 * i - 3)) / 3;
  c.arc(0, 0, 83, start, start + TAU / 3 + 0.014);
  c.closePath();
  c.clip();
  moon(c);
  c.restore();
  const a = start + TAU / 3;
  stroke(c, '#ba542f', 2.5, 0, 0, Math.cos(a) * 71, Math.sin(a) * 71);
}

function cradle(c) {
  const glow = c.createRadialGradient(0, 0, 40, 0, 0, 127);
  glow.addColorStop(0, '#ffcf6499');
  glow.addColorStop(1, '#ffc04300');
  oval(c, 0, 0, 127, 127, glow);
  for (const j of [-1, 0, 1]) stroke(c, ember, 5, 0, 86, 5 * j, 111);
  rect(c, -9, 71, 18, 15, gold, knots, 4, 4);
  oval(c, 0, 0, 82, 82, tea, knots, 8);
  oval(c, 0, 0, 79, 79, null, gold, 5);
  for (let j = 0; j < 12; j++) {
    const a = (TAU * j) / 12;
    if (j % 4 === 2) stroke(c, '#9d805b', 3, 0, 0, 73 * Math.cos(a), 73 * Math.sin(a));
    oval(c, 79 * Math.cos(a), 79 * Math.sin(a), 3.5, 3.5, butter);
  }
}

function pose(s, reel, t, still) {
  const { i, caught, aligned, age } = reel;
  const u = caught ? (still ? 1 : Math.min(1, age / 830)) : 0;
  const to = hub(s);
  const arc = Math.sin(Math.PI * u);
  const ease = u * u * (3 - 2 * u);
  const start = reel.fragment;
  // The centre of a sector is 40 units from the hub of the lantern.
  const a = (TAU * (i - 1)) / 3;
  const scale = 0.76 + 0.24 * ease;
  const x = mix(start.x - Math.cos(a) * 30, to.x, ease);
  const z = mix(start.z, to.z, ease);
  const h = mix(27 + Math.sin(a) * 30, 76, ease) + arc * 86 + (still ? 0 : Math.sin(t / 334 + 1.7) * 3);
  return { x, z, h, scale, ready: aligned && !caught, missed: !caught && age < 410 && !aligned };
}

// A channel marked by two red-and-white floats. The gold knot in the
// middle lights up with a star cue, so timing never depends on sound.
function tide(c, ready, missed) {
  const colour = ready ? butter : missed ? '#ff704e' : '#bdfcea';
  const glow = c.createRadialGradient(0, 0, 8, 0, 0, 93);
  glow.addColorStop(0, ready ? '#ffda63ed' : '#35cdda55');
  glow.addColorStop(1, '#62ffc400');
  oval(c, 0, 0, 93, 85, glow);
  for (const side of [-1, 1]) {
    group(
      c,
      0,
      0,
      () => {
        path(c, 'M48 -46 Q79 0 48 46', null, tea, 12);
        path(c, 'M48 -46 Q79 0 48 46', null, colour, 7);
        for (const j of [-1, 1]) {
          oval(c, 48, 46 * j, 10, 10, ember, tea, 3);
          oval(c, 46, 44 * j, 5, 5, butter);
        }
        if (ready) {
          shine(c, 78, -25, 20);
          shine(c, 72, 22, 10);
        }
      },
      side,
      1,
    );
  }
  oval(c, 0, 0, 13, 13, gold, knots, 4);
  shine(c, 0, 0, 11);
}

function drawPost(c, ready, caught) {
  const thread = ready ? butter : caught ? '#a68559' : gold;
  oval(c, 0, 0, 39, 13, '#16354869');
  rect(c, -25, -44, 50, 40, knots, INK, 3, 7);
  for (const y of [-10, -15, -20, -25, -30, -35]) stroke(c, thread, 4, -25, y, 25, y);
  for (const y of [-7, -39]) oval(c, 0, y, 32, 10, ember, knots, 4);
  oval(c, 0, -42, 26, 7, gold);
  stroke(c, knots, 9, 0, -42, 0, -58, -22, -58);
  oval(c, -22, -62, 6, 10, thread, knots, 3);
  if (ready) flare(c);
}

function flare(c) {
  shine(c, 0, -92, 31, knots);
  shine(c, 0, -92, 26);
  shine(c, 23, -72, 13);
}

function moonOpacity(s) {
  return s.boat.on && distance(s.boat, hub(s)) < 125 ? 0.35 : 1;
}

function spark(c, x, y) {
  shine(c, x, y, 21, ember);
  shine(c, x, y, 17);
}

function paper(c, s, g, t, still, place) {
  const centre = hub(s);
  const base = still ? 76 : 76 + Math.sin(t / 334 + 1.7) * 3;
  place(centre, -22, () => {
    for (let j = 0; j < 4; j++) {
      const cx = Math.sin(j * 16 + t / 330) * 19;
      const w = 67 - j * 11;
      stroke(c, '#ffcb75ad', 7 - j, cx - w, j * 11, cx + w, j * 11);
    }
    alpha(c, moonOpacity(s), () => group(c, 0, -base, () => cradle(c)));
  });
  for (const i of pieces) {
    const r = moonReel(s, g, i);
    const p = pose(s, r, t, still);
    const { ready, missed } = p;
    const { post } = r;
    place(post, -12, () => drawPost(c, ready, r.caught));
    if (!r.caught) {
      place(r.ring, -340, () => {
        const x = post.x - r.ring.x,
          y = (post.z - r.ring.z) * SLOPE - 28;
        stroke(c, knots, 7, x, y, 0, 0);
        stroke(c, ready ? butter : gold, 3, x, y, 0, 0);
        group(
          c,
          0,
          0,
          () => group(c, 0, 0, () => tide(c, ready, missed), r.radius / 62, 1, i === 1 ? TAU / 4 : 0),
          1,
          SLOPE,
        );
      });
    }
    place(p, 0, () => {
      if (!r.caught) oval(c, r.fragment.x - p.x, 0, 28, 8, '#fcdf7ebb');
      alpha(c, r.caught ? moonOpacity(s) : 1, () =>
        group(
          c,
          0,
          -p.h,
          () => {
            petal(c, i);
            if (g.star & (1 << i)) {
              const a = (TAU * (i - 1)) / 3;
              spark(c, 95 * Math.cos(a), 95 * Math.sin(a));
            }
          },
          p.scale,
        ),
      );
    });
  }
}

function reelMesh(kit, scene) {
  const m = kit.batch(scene);
  m.post(knots, 0, 9, 0, 33, 12);
  m.post('#a94024', 0, 21, 0, 23, 32);
  for (let j = 0; j < 5; j++) m.hoop(gold, 0, 15 + j * 5, 0, 24, 2.4, [TAU / 4, 0, 0]);
  m.post(ember, 0, 41, 0, 32, 9);
  m.post('#eb983d', 0, 46, 0, 25, 3);
  m.post(knots, 0, 56, 0, 6, 19);
  m.box(knots, -10, 65, 0, 31, 8, 8);
  m.post(ember, -23, 72, 0, 7, 15);
  m.oval(gold, -23, 80, 0, 7, 3, 7);
  return m.mesh();
}

function build(kit, scene) {
  const parts = [];
  // Paper cutouts are painted once. Translucent edges never write over
  // each other when the three sheets join into a single lantern.
  function sheet(size, draw, tilt = -0.69) {
    const art = palette(document, size, size, 1.5, (c) => group(c, size / 2, size / 2, draw));
    const mesh = kit.surface(scene, art, 0, 0, 0, size, size, tilt, 0, true);
    mesh.material.depthWrite = false;
    parts.push(mesh);
    return mesh;
  }
  const moon = sheet(258, cradle);
  const strips = kit.batch(scene);
  for (let k = 0; k < 6; k++) {
    strips.oval(k % 2 ? '#ffbc60' : butter, Math.sin(k * 16) * 17, 1, k * 14, 64 - k * 9, 1.2, 4);
  }
  const reflection = strips.mesh({ cast: false, unlit: true });
  parts.push(reflection);
  // The three banks reuse the same meshes, materials and art. Only a
  // lantern fragment changes opacity separately as it passes the pilot.
  function duplicate(source) {
    const copy = source.clone();
    scene.add(copy);
    parts.push(copy);
    return copy;
  }
  const strand = kit.batch(scene);
  strand.tube(gold, [0, 0, 0], [0, 0, 100], 2.3);
  const post = reelMesh(kit, scene);
  const thread = strand.mesh({ cast: false, unlit: true });
  parts.push(post, thread);
  const cue = sheet(86, (c) => group(c, 0, 92, () => flare(c)));
  const sparkle = sheet(48, (c) => spark(c, 0, 0));
  const water = pieces.map((j) => sheet(200, (c) => tide(c, j === 1, j === 2), -TAU / 4));
  const reels = pieces.map((i) => {
    const use = i === 0 ? (mesh) => mesh : duplicate;
    const piece = sheet(160, (c) => petal(c, i));
    piece.renderOrder = 3;
    const angle = (TAU * (i - 1)) / 3;
    const star = use(sparkle);
    star.renderOrder = 4;
    piece.add(star);
    star.position.set(95 * Math.cos(angle), -95 * Math.sin(angle), 0);
    return { post: use(post), cue: use(cue), thread: use(thread), piece, star, water: water.map(use) };
  });
  return (s, g, t, still, visible) => {
    for (const part of parts) part.visible = false;
    if (!g) return;
    const centre = hub(s);
    if (visible(centre, 240)) {
      moon.visible = reflection.visible = true;
      moon.material.opacity = moonOpacity(s);
      moon.position.set(centre.x, still ? 76 : 76 + Math.sin(t / 334 + 1.7) * 3, centre.z);
      reflection.position.set(centre.x + Math.sin(t / 371) * 7, 3, centre.z);
    }
    for (const i of pieces) {
      const r = moonReel(s, g, i);
      const p = pose(s, r, t, still);
      const { post, cue, thread, piece, star, water } = reels[i];
      if (visible(r.post)) {
        post.visible = true;
        cue.visible = p.ready;
        cue.position.set(r.post.x, 127, r.post.z);
        post.position.set(r.post.x, 0, r.post.z);
        post.rotation.y = !still && p.missed ? Math.sin(r.age / 68) * 1.1 : 0;
      }
      if (!r.caught && visible(r.ring, 310)) {
        thread.visible = true;
        thread.position.set(r.post.x, 28, r.post.z);
        thread.lookAt(r.ring.x, 6, r.ring.z);
        thread.scale.z = Math.hypot(distance(r.ring, r.post), 22) / 100;
        const marker = water[p.ready ? 1 : p.missed ? 2 : 0];
        marker.visible = true;
        marker.position.set(r.ring.x, 6, r.ring.z);
        marker.rotation.z = i === 1 ? TAU / 4 : 0;
        marker.scale.x = r.radius / 62;
      }
      if (visible(p, 255)) {
        piece.visible = true;
        piece.material.opacity = r.caught ? moonOpacity(s) : 1;
        piece.position.set(p.x, p.h, p.z);
        piece.scale.setScalar(p.scale);
        star.visible = !!(g.star & (1 << i));
      }
    }
  };
}

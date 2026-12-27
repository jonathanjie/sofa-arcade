import { PAYPHONE, clamp, distance } from './block.mjs';
import { plan } from './plan.mjs';
import { INK, PAPER, group, oval, palette, path, rect, stroke, curve } from './paint.mjs';

// The feet of the three receivers. Keep the approach to the original
// ten-cent phone on the pavement, in front of the pillar.
export const receivers = [
  { x: PAYPHONE.x + 6, z: PAYPHONE.z + 66 },
  { x: 916, z: 269 },
  { x: 1412, z: 353 },
];
export function station(s, leg) {
  if (!leg || leg >= 3) return 0;
  return s.night.seed & 1 ? 3 - leg : leg;
}

const colours = ['#ffc64d', '#f57690', '#64ded0'];
const names = ['gold', 'pink', 'mint'];
const routes = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
// Just inside the path by the shed. Farther east, a walking cat can take
// the long way round the arbour via the neighbouring street.
export const perches = (s) => plan(s).BEDS.map(({ x, z }, i) => ({ x: x + (1 - i) * 68, z: z - 455 }));
export function pool(s, i) {
  const { x, z } = plan(s).BEDS[routes[(s.night.seed >>> 1) % routes.length][i]];
  return { x, z: z + 173 };
}

function nextMoth(s, g, me) {
  const points = perches(s);
  const mine = me ? g.guides.indexOf(me.look) : -1;
  if (mine >= 0) return mine;
  const from = me ?? plan(s).TAP;
  const candidates = [0, 1, 2].filter((i) => g.guides[i] === -1);
  if (candidates.length) return candidates.sort((a, b) => distance(points[a], from) - distance(points[b], from))[0];
  const helping = [0, 1, 2].filter((i) => g.guides[i] >= 0);
  return helping.sort((a, b) => distance(pool(s, a), from) - distance(pool(s, b), from))[0] ?? -1;
}

// The landscape jump control has a minimum pixel width. On the shortest
// phones give the rightmost receiver or lantern room beside it.
const thumbRoom = (w, h, compact) => (compact && w >= h ? clamp(785 - w, 0, 220) * 0.64 : 0);

function tin(c) {
  stroke(c, INK, 3, -21, -15, -19, -9, -14, -6, -6, -10);
  group(
    c,
    0,
    0,
    () => {
      rect(c, -13, -16, 26, 31, '#e45240', INK, 2.5, 4);
      rect(c, -13, -8, 26, 13, '#ffc845');
      oval(c, 0, -15, 13.5, 5, '#883d38', PAPER, 2.4);
      oval(c, 0, -14, 8, 2, INK);
      stroke(c, PAPER, 2.5, -12, 10, 12, 10);
    },
    1,
    1,
    -0.43,
  );
  for (const i of [0, 1]) stroke(c, INK, 2.6, 12 + 3 * i, -12 + 5 * i, 17 + 4 * i, -19 + 6 * i);
}

function moth(c, colour = colours[2], fold = 1, i = 0) {
  for (const f of [-1, 1])
    group(
      c,
      0,
      0,
      () => {
        path(c, 'M0 -4 Q8 -20 22 -13 Q24 -3 14 2 Q20 11 11 17 L4 12 Z', colour, INK, 2);
        path(c, 'M5 -5 Q12 -14 21 -12 L18 -7 Q14 -9 5 -5 M6 4 L15 3 L11 11 Z', PAPER);
        for (let j = 0; j <= i; j++) oval(c, 12 + 5 * (j - i / 2), -4 - 1.4 * (j - i / 2), 2.25, 2.6, INK);
        stroke(c, INK, 1.9, 0, -7, 6, -16);
      },
      f * fold,
      1,
    );
  oval(c, 0, 1, 3.8, 11, '#f7a342', INK, 2);
}

export const home = {
  title: 'Tin Can Telephone',
  story: 'Someone upstairs has strung a line from the kopi stall all the way to the laundry.',
  win: 'The whole block heard that!',
  icon: 'tinphone',
  drawIcon: tin,
  target(s, g) {
    return receivers[station(s, g.score + Number(!!g.until))];
  },
  taps(s) {
    const g = s.night.games[0];
    const i = station(s, g.score + Number(!!g.until));
    return [[sockets[i], i ? 83 : 126, 57, receivers[i]]];
  },
  hint(s, g) {
    const where = ['the orange phone', 'the tin by the lift', 'the laundry tin'][
      station(s, g.score + Number(!!g.until))
    ];
    return g.until
      ? 'Answer at ' + where + ' before it stops ringing. A friend can pick up too.'
      : 'Meow or tap the paw at ' + where + '. Follow the ringing along the string.';
  },
  // Frame the whole line on a wide phone as a cat comes into earshot.
  // A narrow one follows the cat along the string instead.
  lens(s, me, w, h, compact) {
    if (s.night.games[0].score === 3) return null;
    const near = Math.min(...receivers.map((p) => distance(me, p)));
    const lead = clamp((510 - near) / 233, 0, 1);
    if (!lead) return null;
    const narrow = compact && h > w;
    const centre = (compact && !narrow ? 1046 : 950) + thumbRoom(w, h, compact);
    const limit = narrow ? 155 : compact ? 650 : 530;
    return {
      x: me.x + clamp(centre - me.x, -limit, limit) * lead,
      z: me.z + (280 - me.z) * lead,
      k: Math.min(w / (narrow ? 840 : 1100 + (compact ? 642 : 348) * lead), h / (571 + 167 * lead)),
    };
  },
  build: buildLine,
  paper: paperLine,
};

export const garden = {
  title: 'Moon Moths',
  story: 'Three moths shelter in the shade. Each is drawn to a different lantern.',
  win: 'Three tiny night lights!',
  icon: 'moth',
  drawIcon: (c) => moth(c),
  target(s, g, me) {
    const i = nextMoth(s, g, me);
    return i < 0 ? plan(s).TAP : g.guides[i] < 0 ? perches(s)[i] : pool(s, i);
  },
  taps(s) {
    const g = s.night.games[3];
    const points = perches(s);
    const taps = [];
    for (const [i, look] of g.guides.entries()) {
      if (look === -2) continue;
      const { x, z } = look === -1 ? points[i] : pool(s, i);
      if (look === -1) taps.push([{ x, z: z - 32 }, 118, 54, points[i]]);
      else taps.push([{ x, z: z - 76 }, 90, 48, { x, z }]);
    }
    return taps;
  },
  hint(s, g, me) {
    const i = nextMoth(s, g, me);
    if (i < 0) return 'All three lanterns are lit.';
    if (g.guides[i] === -1) return 'Tap the paw beside a moth. Lead it to its matching lantern beyond the sunflowers.';
    if (g.guides[i] !== me?.look) return 'Coax at the ' + names[i] + ' lantern when your friend arrives.';
    return 'Stand still inside the ' + names[i] + ' circle to let your moth settle.';
  },
  lens(s, me, w, h, compact) {
    const i = s.night.games[3].guides.indexOf(me.look);
    if (i < 0) return null;
    const p = pool(s, i);
    const dx = clamp(p.x - me.x, -1110, 1110),
      dz = clamp(p.z - me.z, -700, 700);
    const narrow = compact && h > w;
    const gap = compact && !narrow;
    return {
      x:
        me.x +
        dx * (narrow ? 0.22 : 0.5) +
        (gap ? Math.abs(dx) * 0.047 : 0) +
        thumbRoom(w, h, compact) * clamp(dx / 850, -0.55, 1),
      z: me.z + dz * 0.55,
      k: Math.min(
        w / Math.max(narrow ? 740 : 1150, Math.abs(dx) * (narrow ? 0.86 : gap ? 2.16 : 1.62)),
        h / Math.max(644, Math.abs(dz) + 315),
      ),
    };
  },
  build: buildMoths,
  paper: paperMoths,
};

const flat = [Math.PI / 2, 0, 0];
const bright = { cast: false, receive: false, unlit: true };
const gold = '#ffcb48';
const red = '#e4503b';
const bamboo = '#af6736';
const thread = '#ffcf77';

function spill(c, hue) {
  const gradient = c.createRadialGradient(0, 0, 3, 0, 0, 131);
  gradient.addColorStop(0, '#fff3bdad');
  gradient.addColorStop(0.4, hue + '79');
  gradient.addColorStop(1, hue + '00');
  oval(c, 0, 0, 131, 131, gradient);
}

function floorLight(kit, scene, hue) {
  const disc = palette(document, 264, 264, 0.25, (c) => group(c, 132, 132, () => spill(c, hue)));
  const mesh = kit.surface(scene, disc, 0, 0, 0, 264, 264, -Math.PI / 2, 0, true);
  mesh.material.depthWrite = false;
  return mesh;
}

// The phone and the laundry are on opposite ends of a single string.
// Animated light runs along both sections for a call across the whole block.
const sockets = receivers.map((p, i) => ({ x: p.x, z: p.z - 56, h: i ? 130 : 140 }));
const pips = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => [i * 22, 25 - i * i * 2.2]);
function cord(i, f) {
  const a = sockets[i],
    b = sockets[i + 1];
  return [a.x + (b.x - a.x) * f, a.h + (b.h - a.h) * f - 28 * Math.sin(Math.PI * f), a.z + (b.z - a.z) * f];
}

function lineAt(s, g, t, still) {
  const start = station(s, g.score);
  const end = station(s, g.score + 1);
  const called = !!g.until;
  const current = called ? end : start;
  const urgent = called && g.until - s.t < 2500;
  const beat = still ? 1 : Math.sin(t * (urgent ? 0.015 : 0.007));
  const track = start + (end - start) * (still ? 0.53 : (t / 1170) % 1);
  const i = Math.min(1, Math.floor(track));
  // The final six seconds count down even with sound and motion off.
  const seconds = called ? clamp(Math.ceil((g.until - s.t) / 1000), 0, pips.length) : 0;
  return { current, called, beat, seconds, pulse: cord(i, track - i) };
}

function buildLine(kit, scene) {
  const wire = kit.batch(scene);
  for (let i = 0; i < 2; i++)
    wire.line(
      thread,
      Array.from({ length: 9 }, (_, j) => cord(i, j / 8)),
      2,
      12,
    );
  const reel = wire.mesh(bright);
  const tins = sockets.slice(1).map((p) => {
    const stand = kit.batch(scene, p.x, 0, p.z);
    stand.post(bamboo, 0, p.h / 2, -18, 4, p.h + 13);
    stand.tube(gold, [0, p.h, -21], [0, p.h, 10], 4.5);
    stand.tube(INK, [0, p.h, 8], [0, 104, 8], 1.8);
    const can = kit.batch(scene, p.x, 83, p.z + 8);
    can.post(red, 0, 0, 0, 19, 45, 20);
    can.post(gold, 0, 0, 0, 20, 17, 20.5);
    can.post('#693137', 0, 23, 0, 19, 1);
    for (const h of [-21, -15, 17, 23]) can.hoop(PAPER, 0, h, 0, 20, 1.6, flat);
    can.gem(red, 0, 0, 20, 8, 7, 2);
    return { p, post: stand.mesh(), body: can.mesh(bright) };
  });
  const active = kit.batch(scene);
  active.hoop(PAPER, 0, 0, 0, 79, 3.7, flat);
  for (const f of [-1, 1])
    for (let j = -1; j <= 1; j++) {
      active.tube(gold, [f * 37, 92 + j * 15, -46], [f * 56, 92 + j * 29, -46], 3.5, 5, 5);
    }
  const rays = active.mesh(bright);
  const clock = kit.batch(scene);
  for (const [x, y] of pips) {
    clock.gem(INK, x, y, 0, 10, 10, 6);
    clock.gem(gold, x, y, 5, 8, 8, 5);
  }
  const ticks = clock.mesh(bright);
  const perPip = ticks.geometry.index.count / pips.length;
  const glow = floorLight(kit, scene, gold);
  const wave = kit.batch(scene);
  wave.gem(gold, 0, 0, 0, 15, 18, 15);
  wave.gem(PAPER, 0, 0, 8, 8, 12, 9);
  const bead = wave.mesh(bright);
  return (s, g, t, still, visible) => {
    reel.visible = !!g && visible(sockets[1], 590);
    const line = g && lineAt(s, g, t, still);
    for (const [i, { p, post, body }] of tins.entries()) {
      post.visible = body.visible = !!g && visible(p, 210);
      body.rotation.z = line?.called && line.current === i + 1 && !still ? line.beat * 0.18 : -0.13;
    }
    const p = line && receivers[line.current];
    rays.visible = glow.visible = !!g && g.score < 3 && visible(p, 220);
    ticks.visible = rays.visible && line.seconds > 0;
    if (ticks.visible) {
      ticks.position.set(p.x, line.current ? 138 : 166, p.z - 36);
      ticks.geometry.setDrawRange(0, line.seconds * perPip);
    }
    if (rays.visible) {
      glow.position.set(p.x, 2, p.z);
      glow.material.opacity = line.called ? 0.67 + line.beat * 0.17 : 0.41;
      rays.position.set(p.x, 3, p.z);
      rays.scale.setScalar(0.99 + line.beat * 0.055);
    }
    bead.visible = reel.visible && line.called;
    if (bead.visible) bead.position.set(...line.pulse);
  };
}

function paperLine(c, s, g, t, still, place) {
  const line = lineAt(s, g, t, still);
  for (let i = 0; i < 2; i++) {
    const a = sockets[i],
      b = sockets[i + 1],
      dx = b.x - a.x,
      dy = (b.z - a.z) * 0.71;
    place(a, 64, () => curve(c, thread, 3.8, 0, -a.h, dx * 0.3, -a.h + 33, dx * 0.7, dy - b.h + 33, dx, dy - b.h));
    place(b, 68, () => {
      stroke(c, bamboo, 8, 0, 0, 0, -b.h - 9);
      stroke(c, INK, 3, 0, -b.h, 0, -b.h + 22);
      const swing = i + 1 === line.current && line.called && !still ? line.beat * 0.18 : 0;
      group(c, 0, -b.h + 45, () => tin(c), 1.55, 1.55, 0.31 + swing);
    });
  }
  if (g.score >= 3) return;
  place(receivers[line.current], -30, () => {
    oval(c, 0, 0, 77 + line.beat * 5, 43, '#ffdb6040', PAPER, 4);
    for (const f of [-1, 1])
      for (let j = -1; j <= 1; j++) stroke(c, gold, 6, 38 * f, j * 15 - 125, (54 + line.beat * 5) * f, j * 29 - 125);
  });
  if (line.called) {
    const pin = sockets[line.current];
    place(pin, 110, () => {
      for (const [x, y] of pips.slice(0, line.seconds)) oval(c, x, -pin.h - y - 6, 8, 8, gold, INK, 2);
    });
    const [x, y, z] = line.pulse;
    place({ x, z }, 110, () => oval(c, 0, -y, 10, 10, PAPER, gold, 5));
  }
}

// Pips are repeated on the moth and the lantern to make the pair legible
// without colour. The flight follows its guide until it lands at a light.
function flight(s, g, i, t, still) {
  const look = g.guides[i];
  const nest = pool(s, i);
  const settled = look === -2;
  const cat = look < 0 ? null : s.cats.find((c) => c.look === look);
  const from = cat ?? perches(s)[i];
  const u = settled ? 1 : g.settle[i] ? clamp((s.t - g.settle[i]) / 1500, 0, 1) : 0;
  const phase = still ? 0 : t * 0.003 + i * 2.1;
  const x = from.x + (cat ? 78 : 0) + (still ? 0 : Math.cos(phase) * 16);
  const z = from.z + (cat ? 10 : -32) + (still ? 0 : Math.sin(phase) * 13);
  const y = cat ? 99 + (cat.h || 0) : 118;
  return {
    nest,
    settled,
    progress: u,
    glow: settled ? 1 : cat ? 0.58 + u * 0.39 : 0.28,
    x: x + (nest.x - x + 51) * u,
    z: z + (nest.z - z - 59) * u,
    h: y + (96 - y) * u + (still ? 0 : Math.sin(phase * 1.7) * 10 * (1 - u) + Math.sin(u * Math.PI) * 34),
    fold: still || settled ? 0.83 : 0.71 + 0.24 * Math.sin(t * 0.019 + i),
  };
}

function wing(m, f, i) {
  const hue = colours[i];
  m.leaf(INK, f * 17, 9, 0, 21, 13, 4, [0, 0, f * 0.45]);
  m.leaf(hue, f * 17, 9, 1.9, 19, 11.3, 4, [0, 0, f * 0.45]);
  m.leaf(hue, f * 14, -9, 0, 12, 14, 3, [0, 0, -f * 0.48]);
  m.gem(PAPER, f * 16, -10, 2.5, 6, 7, 2);
  for (let j = 0; j <= i; j++) {
    const x = f * (18 + (j - i / 2) * 7);
    m.gem(INK, x, 9 + (j - i / 2) * 3, 5.9, 3.3, 4.5, 2.1);
  }
  m.tube(PAPER, [0, 9, 0], [f * 10, 25, 0], 1.1);
  if (f === 1) m.leaf('#a54332', 0, 0, 3, 4, 17, 4);
}

function buildMoths(kit, scene) {
  const swarm = colours.map((hue, i) => {
    const pool = kit.batch(scene);
    pool.hoop(hue, 0, 3, 0, 95, 4.3, flat);
    pool.hoop(PAPER, 0, 3, 0, 87, 1.8, flat);
    for (let j = 0; j <= i; j++) pool.gem(hue, 22 * (j - i / 2), 5, 68, 8, 4, 8);
    const light = kit.batch(scene);
    light.post(bamboo, 0, 47, 0, 3, 88);
    light.leaf(hue, 0, 90, 0, 29, 34, 28);
    for (const h of [59, 121]) light.post('#77313e', 0, h, 0, 16, 7);
    for (const h of [75, 90, 105]) light.hoop(PAPER, 0, h, 0, h === 90 ? 28 : 24, 1.4, flat);
    for (let j = 0; j <= i; j++) light.gem(INK, 13 * (j - i / 2), 90, 27, 5.5, 8.2, 3.4);
    const wings = [-1, 1].map((f) => {
      const m = kit.batch(scene);
      wing(m, f, i);
      return m.mesh(bright);
    });
    return { wings, lamp: light.mesh(bright), rim: pool.mesh(bright), glow: floorLight(kit, scene, hue) };
  });
  return (s, g, t, still, visible) => {
    for (const [i, { lamp, rim, wings, glow }] of swarm.entries()) {
      const p = g && flight(s, g, i, t, still);
      lamp.visible = glow.visible = !!p && visible(p.nest, 200);
      rim.visible = lamp.visible && !p.settled;
      if (lamp.visible) {
        lamp.position.set(p.nest.x, 0, p.nest.z - 76);
        rim.position.set(p.nest.x, 0, p.nest.z);
        glow.position.set(p.nest.x, 2, p.nest.z);
        glow.material.opacity = p.glow;
      }
      for (const [j, wing] of wings.entries()) {
        wing.visible = !!p && visible(p, 197);
        if (!wing.visible) continue;
        wing.position.set(p.x, p.h, p.z);
        wing.rotation.set(-0.43, (j ? 1 : -1) * Math.acos(p.fold), 0.14);
        wing.scale.setScalar(1 - p.progress * 0.32);
      }
    }
  };
}

function paperMoths(c, s, g, t, still, place) {
  colours.forEach((hue, i) => {
    const p = flight(s, g, i, t, still);
    const { x, z } = p.nest;
    place(p.nest, -78, () => {
      group(
        c,
        0,
        0,
        () => {
          c.globalAlpha *= p.glow;
          spill(c, hue);
        },
        1,
        0.71,
      );
      if (p.settled) return;
      oval(c, 0, 0, 96, 62, null, hue, 5);
      oval(c, 0, 0, 88, 56, null, PAPER, 2.5);
      for (let j = 0; j <= i; j++) oval(c, 22 * (j - i / 2), 42, 7, 5, hue);
    });
    place({ x, z: z - 76 }, 5, () => {
      stroke(c, bamboo, 6, 0, 0, 0, -96);
      oval(c, 0, -90, 29, 34, hue, INK, 3);
      for (const f of [-1, 1]) {
        rect(c, -14, -93 + f * 32, 28, 6, INK);
        oval(c, 0, -90 + f * 13, 24, 5, null, PAPER, 1.8);
      }
      for (let j = 0; j <= i; j++) oval(c, 13 * (j - i / 2), -90, 5, 6, INK);
    });
    place(p, 98, () => group(c, 0, -p.h, () => moth(c, hue, p.fold, i), 1.5 - 0.52 * p.progress));
  });
}

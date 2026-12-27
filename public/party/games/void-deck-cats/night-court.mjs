import { clamp, distance } from './block.mjs';
import { BLOCK_W } from './districts.mjs';
import { group, INK, oval, PAPER, poly, shadow, stroke, TAU } from './paint.mjs';
import { plan } from './plan.mjs';

// Both the room and the two renderers use street-local measurements.
// Never send a set of fixture coordinates with each cat's snapshot.
export function fruitBarrow(s) {
  const seed = s.night.seed;
  const { shift } = plan(s);
  const tile = (x, z) => shift({ x: BLOCK_W + x, z });
  return {
    basket: tile(905 + ((seed >>> 2) % 70), 538 + ((seed >>> 5) % 53)),
    starts: [
      tile(326 + (seed % 83), 763 + ((seed >>> 8) % 40)),
      tile(921 + ((seed >>> 4) % 90), 1052 + ((seed >>> 2) % 44)),
      tile(1375 + ((seed >>> 6) % 112), 703 + (seed % 62)),
    ],
  };
}

const fruitAt = ([x, z]) => ({ x, z });

function standBehind(s, p, basket) {
  const world = plan(s);
  const d = Math.max(1, distance(p, basket));
  for (const length of [86, 48, 0]) {
    const x = p.x + ((p.x - basket.x) * length) / d;
    const z = p.z + ((p.z - basket.z) * length) / d;
    if (world.district({ x, z }).index === 1 && world.onFloor(x, z, 23)) return { x, z };
  }
  return p;
}

function marketTarget(s, g, me) {
  const { basket } = fruitBarrow(s);
  const fruit = g.fruit.filter(Boolean).map(fruitAt);
  if (me) fruit.sort((a, b) => distance(a, me) - distance(b, me));
  return fruit.length ? standBehind(s, fruit[0], basket) : basket;
}

function marketTaps(s) {
  const { basket } = fruitBarrow(s);
  const prompt = s.prompt?.act === 'festival' && s.prompt.key.startsWith('market') ? s.prompt : null;
  const taps = [];
  s.night.games[1].fruit.forEach((f, i) => {
    if (!f) return;
    const p = fruitAt(f);
    const to = prompt?.key === 'market' + i ? prompt.spot : standBehind(s, p, basket);
    taps.push([p, 31, 55, to]);
  });
  // Tapping the goal directly from behind a fruit also sends it rolling.
  if (prompt) taps.push([basket, 24, 89, prompt.spot]);
  return taps;
}

function schoolTaps(s) {
  const g = s.night.games[2];
  if (g.kick) return [];
  const { spot, stand, hoop, i } = court(s, g);
  const to = s.prompt?.key === 'school' + i ? s.prompt.spot : stand;
  const aim = s.prompt?.key === 'school-hold' ? s.prompt.spot : to;
  const { shift, height } = action(s, g);
  return [
    [spot, 30, 53, to],
    [{ x: hoop.x + shift, z: hoop.z }, height, 85, aim],
  ];
}

// The rattan hoop swings on a rope over one of the three drums. A chalk
// circle marks the serve. Use a clear shoulder when a bench blocks the lane.
export function court(s, g) {
  const seed = s.night.seed;
  const stage = Math.min(g.score, 2);
  const i = ((seed % 3) + (seed & 8 ? 2 : 1) * stage) % 3;
  const world = plan(s);
  const hoop = world.DRUMS[i];
  const hand = seed & 64 ? -1 : 1;
  const dx = [0, 135, -135, 199, -199].find((x) => world.onFloor(hoop.x + hand * x, hoop.z + 202, 62));
  const spot = { x: hoop.x + hand * dx, z: hoop.z + 202 };
  // Leave the rattan ball visible beside the cat when a player follows
  // the map pin. Choose the clear side in front of a bench or rain tree.
  const side = [-82, 82, 0].find((x) => world.onFloor(spot.x + x, spot.z + 12, 25));
  // Both sides are within kicking AND pouncing range. The second cat
  // can steady the hoop. Anyone who gets here alone can just play.
  return { hoop, spot, i, stand: { x: spot.x + side, z: spot.z + 12 }, support: { x: spot.x + 36, z: spot.z - 91 } };
}

// Use only public, rounded positions. The server has no extra knowledge
// about a player's destination when choosing which side to offer.
const gap = (cat, p) => Math.hypot(Math.round(cat.x) - p.x, Math.round(cat.z) - p.z);
const supporting = (cat, lane) => gap(cat, lane.support) <= 41;
export const canSteady = (s, g) => !g.kick && (!g.hold || g.hold + 1500 <= s.t);
export function steadyPartner(s, g, me, lane) {
  return (
    s.cats.length >= 5 &&
    canSteady(s, g) &&
    supporting(me, lane) &&
    s.cats.some((c) => c.id !== me.id && !c.item && gap(c, lane.spot) < 116 && !supporting(c, lane))
  );
}

function schoolTarget(s, g, me) {
  const lane = court(s, g);
  if (!me || s.cats.length < 5 || !canSteady(s, g)) return lane.stand;
  if (gap(me, lane.spot) < 116) return supporting(me, lane) ? lane.support : lane.stand;
  // Split simultaneous arrivals without reserving either side. A later
  // arrival takes the empty position. Tapping the ball still picks the serve.
  const team = s.cats.filter((c) => c.id !== me.id && !c.item && gap(c, lane.spot) < 116);
  if (team.length) return team.some((c) => supporting(c, lane)) ? lane.stand : lane.support;
  return (me.look + g.score + s.night.seed) & 1 ? lane.support : lane.stand;
}

export function courtLens(s, me, w, h, compact) {
  if (!me || s.parade || s.won || !s.night?.at) return null;
  const area = plan(s).district(me).index;
  const stall = s.night.games[1];
  if (area === 1 && stall?.score < 3) {
    const { basket } = fruitBarrow(s);
    const near = Math.min(...stall.fruit.filter(Boolean).map((f) => distance(me, fruitAt(f))));
    // Let the basket lead the camera as a runner approaches a fruit,
    // then ease back on departure. Use the closest cat on this phone.
    const lead = clamp((450 - near) / 295, 0, 1);
    if (!lead) return null;
    return {
      x: me.x + (basket.x - me.x) * 0.42 * lead,
      z: me.z + (basket.z - me.z) * 0.36 * lead,
      k: Math.min(w / (h > w ? 680 + 420 * lead : 1050 + 420 * lead), h / (585 + 218 * lead)),
    };
  }
  const g = s.night?.games?.[2];
  if (!g || g.score === 3 || area !== 2) return null;
  const { hoop, spot } = court(s, g);
  if (distance(me, spot) > 245 && distance(me, hoop) > 190) return null;
  return {
    x: hoop.x + (me.x - hoop.x) * 0.32,
    z: hoop.z + 36 + (me.z - spot.z) * 0.38,
    k: Math.min(w / (h > w ? 735 : compact ? 1150 : 860), h / (compact ? 785 : 690)),
  };
}

export function swing(s, g) {
  if (g.kick) return g.aim;
  if (g.hold > s.t || g.score === 3) return 0;
  const time = s.t - (g.hold || s.night.at) + (g.hold ? 0 : s.night.seed % 1900);
  return 137 * Math.sin((time * TAU) / (4540 - g.score * 470));
}
export const schoolAligned = (s, g) => Math.abs(swing(s, g)) <= 52;
export const throughHoop = (g) => Math.abs(g.aim) <= 73;
export const FLIGHT = 650;

export const market = {
  title: 'Durian run',
  story: 'Ah Seng’s durians have rolled off the lorry.',
  win: 'Three for the night market!',
  icon: 'durian',
  hint: () => 'Stand behind a durian and roll it towards the basket. Meow to pull one closer.',
  drawIcon: durian,
  target: marketTarget,
  taps: marketTaps,
  build: market3D,
  paper: marketPaper,
};
export const school = {
  title: 'Takraw time',
  story: 'Mei has hung up a swinging hoop for the rattan ball.',
  win: 'Three clean kicks!',
  icon: 'takraw',
  hint: (s) =>
    s?.cats?.length >= 5
      ? 'Kick when the hoop turns gold. A friend on the far side of the ball can steady it.'
      : 'Kick from the chalk circle when the hoop turns gold. A meow beside the drum steadies it.',
  drawIcon: takraw,
  target: schoolTarget,
  taps: schoolTaps,
  build: school3D,
  paper: schoolPaper,
};

// Spiky husk and a five-strand rattan knot. Keep the same silhouettes on
// the small controller stamps, the illustrated map and the big screen.
const gold = '#ffd558';
const mint = '#42d8ba';
const cane = '#ecac56';
const weave = '#81432c';
const red = '#db4837';
const flat = [Math.PI / 2, 0, 0];

function durian(c) {
  stroke(c, INK, 6, 0, -11, 3, -22);
  stroke(c, '#9c6034', 3, 0, -11, 3, -22);
  oval(c, -4, -19, 7, 3.8, '#72a93d', INK, 1.7, 0.34);
  const spikes = [];
  for (let i = 0; i < 32; i++) {
    const angle = (i * TAU) / 32;
    const r = i % 2 ? 16 : 21;
    spikes.push(Math.cos(angle) * r, Math.sin(angle) * r + 2);
  }
  poly(c, spikes, '#97b439', INK, 2);
  oval(c, -3, 1, 13, 14, '#bbd146');
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const x = i * 9 + j * 1.5,
        y = j * 8 + 3;
      poly(c, [x - 4, y + 1, x, y - 6, x + 5, y + 2], i + j < 0 ? '#fff082' : '#d1de51');
      poly(c, [x + 1, y - 6, x + 5, y + 2, x, y + 3], '#667e2b');
    }
}
function takraw(c) {
  oval(c, 0, 0, 21, 21, '#81462c', INK, 2.4);
  for (let i = 0; i < 5; i++)
    group(
      c,
      0,
      0,
      () => {
        oval(c, 0, 8, 17.8, 10, null, INK, 6);
        oval(c, 0, 8, 17.8, 10, null, i % 2 ? '#f3af39' : '#ffda78', 4.5);
        stroke(c, '#fff2a0', 1.2, -9, 0, 0, -2, 8, -1);
      },
      1,
      1,
      (TAU * i) / 5,
    );
  poly(c, [-4, -6, 4, -6, 7, 1, 0, 7, -7, 1], weave);
}

function husk(m) {
  m.leaf('#7a9125', 0, 0, 0, 27, 29, 26);
  for (let j = -2; j <= 2; j++) {
    const count = 11 - Math.abs(j) * 2;
    const level = j * 0.46;
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5 * (j % 2)) * TAU) / count;
      const v = [Math.cos(a) * Math.cos(level), Math.sin(level) * 1.08, Math.sin(a) * Math.cos(level)];
      m.tube(
        j < 0 ? '#89a731' : i % 2 ? '#d4dc52' : '#bfd145',
        v.map((x) => x * 21),
        v.map((x) => x * 33),
        8,
        0.3,
        5,
      );
    }
  }
  m.tube(weave, [0, 23, 0], [5, 40, 1], 4.5, 3.3);
  m.leaf('#418748', -5, 35, 1, 13, 4.8, 6, [0.18, 0.4, -0.35]);
}

function creel(m) {
  m.post(weave, 0, 16, 0, 76, 29, 89, 26);
  m.post('#612e26', 0, 31, 0, 80, 1, 80, 26);
  for (let i = 0; i < 22; i++) {
    const a = (i * TAU) / 22;
    m.tube(cane, [74 * Math.cos(a), 3, 74 * Math.sin(a)], [89 * Math.cos(a), 33, 89 * Math.sin(a)], 4);
  }
  for (let i = 0; i < 5; i++) m.hoop(i === 4 ? gold : cane, 0, 4 + i * 7, 0, 76 + i * 3.4, i === 4 ? 5 : 2.3, flat);
  for (const d of [-1, 1]) {
    m.hoop(cane, d * 81, 36, 0, 21, 4, [0, Math.PI / 2, d * 0.31]);
    m.tube(red, [d * 82, 41, 0], [d * 106, 12, 12], 4.5);
  }
  m.hoop(red, 0, 2, 0, 103, 4, flat);
  m.hoop('#ffeab2', 0, 2, 0, 112, 2, flat);
  for (const d of [-1, 1]) m.box(red, d * 21, 19, 84, 11, 29, 4, [0, 0, -d * 0.11]);
}

function chalk(m, offset = 0) {
  m.hoop('#fff2bb', 0, 1, 0, 45, 2, flat);
  for (const sign of [-1, 1]) {
    m.tube(gold, [sign * 21, 2, -67 - offset], [0, 2, -82 - offset], 4);
    m.tube(gold, [sign * 21, 2, -83 - offset], [0, 2, -98 - offset], 4);
  }
}

// A knot on each drum remembers the lanes already cleared. They remain
// after the last kick so a late arrival can see what the group achieved.
function knot(m) {
  for (const sign of [-1, 1]) {
    m.box(red, sign * 8, -11, 0, 11, 23, 3, [0, 0, sign * 0.24]);
    m.oval(red, sign * 11, 4, 0, 11, 7, 4, [0, 0, sign * 0.26]);
  }
  m.gem(gold, 0, 4, 4, 10, 12, 6);
}

const spots = [
  [-34, -18],
  [29, -12],
  [0, 28],
];
function contents(basket, i) {
  const [x, z] = spots[i];
  return { x: basket.x + x, z: basket.z + z };
}
function make(kit, scene, build, bright = false) {
  const m = kit.batch(scene);
  build(m);
  return m.mesh(bright ? { cast: false, receive: false, unlit: true } : {});
}
function show(mesh, p, y, visible) {
  mesh.visible = !!p && visible(p, 310);
  if (mesh.visible) mesh.position.set(p.x, y, p.z);
}

function market3D(kit, scene) {
  const basket = make(kit, scene, creel);
  const fruit = spots.map(() => make(kit, scene, husk));
  const arrows = spots.map(() => make(kit, scene, (m) => chalk(m, 71), true));
  return (s, g, t, still, visible) => {
    const goal = g && fruitBarrow(s).basket;
    show(basket, goal, 0, visible);
    fruit.forEach((mesh, i) => {
      const curr = g?.fruit[i];
      const p = curr ? fruitAt(curr) : g && contents(goal, i);
      show(mesh, p, curr ? 31 : 54, visible);
      const angle = curr && !still ? -curr[2] / 10 : i * 0.38;
      const pitch = curr && !still ? (curr[3] ?? 0) / 10 : 0;
      mesh.rotation.set(pitch, 0, angle);
      const arrow = arrows[i];
      show(arrow, curr && standBehind(s, p, goal), 0, visible);
      if (curr) arrow.rotation.y = Math.atan2(p.x - goal.x, p.z - goal.z);
    });
  };
}

function marketPaper(c, s, g, t, still, place) {
  const { basket } = fruitBarrow(s);
  place(basket, -36, () => {
    shadow(c, 4, 8, 87, 38, 28);
    oval(c, 0, 0, 111, 75, null, PAPER, 3);
    oval(c, 0, 0, 102, 69, null, red, 6);
    oval(c, 0, -2, 83, 53, cane, INK, 4);
    for (let x = -70; x <= 70; x += 14) stroke(c, weave, 4, x * 1.1, -22, x, 47 - 0.004 * x * x);
    oval(c, 0, -20, 89, 54, '#71342a', INK, 10);
    oval(c, 0, -20, 89, 54, null, gold, 6);
    for (const d of [-1, 1]) oval(c, d * 84, -26, 11, 19, null, cane, 6);
  });
  g.fruit.forEach((curr, i) => {
    if (!curr) {
      const p = contents(basket, i);
      place(p, 30, () => group(c, 0, -37, () => durian(c), 1.5, 1.5, i * 0.42));
      return;
    }
    const fruit = fruitAt(curr);
    const aim = standBehind(s, fruit, basket);
    place(aim, -100, () => {
      group(
        c,
        0,
        0,
        () => {
          oval(c, 0, 0, 43, 43, null, PAPER, 3);
          for (const y of [-138, -154]) stroke(c, gold, 6, -18, y, 0, y - 12, 18, y);
        },
        1,
        0.71,
        Math.atan2(basket.x - fruit.x, fruit.z - basket.z),
      );
    });
    place(fruit, 12, () => {
      shadow(c, 4, 3, 28, 12, 20);
      group(c, 0, -31, () => durian(c), 1.6, 1.6, still ? 0 : (curr[2] + (curr[3] ?? 0)) / 10);
    });
  });
}

// One pivot carries the hoop. The game locks this angle throughout
// the kick, so even a late join sees the same flight and rebound.
const HOOP_HEIGHT = 184;
const PIVOT = 355;
const RADIUS = 77;
function action(s, g) {
  const { hoop, spot } = court(s, g);
  const shift = swing(s, g);
  const tilt = Math.asin(shift / (PIVOT - HOOP_HEIGHT));
  const height = PIVOT - Math.cos(tilt) * (PIVOT - HOOP_HEIGHT);
  const good = g.kick ? throughHoop(g) : schoolAligned(s, g);
  const elapsed = g.kick ? clamp((s.t - g.kick) / FLIGHT, 0, 2) : 0;
  const u = 1 - Math.abs(1 - elapsed);
  const ball = { x: spot.x + (hoop.x + (good ? shift : 0) - spot.x) * u, z: spot.z + (hoop.z - spot.z) * u };
  const lift = 30 + ((good ? height : HOOP_HEIGHT) - 30) * u + (elapsed < 1 ? 252 : 106) * u * (1 - u);
  return { hoop, spot, tilt, shift, height, good, ball, lift, elapsed };
}

// Keep the chalk, the moving ball and the actual centre of the hoop
// readable through foreground foliage, including on a teammate's camera.
export function courtSightlines(s) {
  const a = action(s, s.night.games[2]);
  return [
    { ...a.spot, h: 15 },
    { ...a.ball, h: a.lift },
    { x: a.hoop.x + a.shift, z: a.hoop.z, h: a.height },
  ];
}

function post(m) {
  // A striped timber frame behind each drum. The player can see the
  // yellow stripe the hoop needs to swing across, even with sound off.
  for (const side of [-1, 1]) {
    const x = side * 215;
    m.post('#33686d', x, 172, -36, 7, 345);
    m.post('#ffdda0', x, 337, -36, 9, 31);
    m.post('#e2c485', x, 8, -36, 19, 13);
    for (let i = 0; i < 4; i++) m.post(red, x, 72 + 64 * i, -36, 7.3, 19);
    m.tube(cane, [x, 307, -36], [x * 0.81, PIVOT, -36], 5);
    m.gem(red, x, PIVOT, -36, 12, 12, 12);
  }
  m.box('#2c6865', 0, PIVOT, -36, 441, 12, 12);
  m.box('#ead38b', 0, PIVOT + 7, -36, 451, 5, 15);
  m.tube(gold, [0, PIVOT, -37], [0, PIVOT, 0], 7);
  m.tube(gold, [0, PIVOT - 5, -40], [0, 84, -40], 4);
  m.gem(gold, 0, PIVOT - 27, -41, 13, 16, 8);
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (181 - 35 * i);
      m.tube([red, gold, mint][i], [x, PIVOT - 4, -36], [x, PIVOT - 40, -36], 17, 0.7, 4);
    }
}
function hoop3D(m, colour) {
  const h = HOOP_HEIGHT - PIVOT;
  m.tube(weave, [0, 0, 0], [0, h + RADIUS, 0], 4.5);
  m.hoop(weave, 0, h, -4, RADIUS, 10);
  m.hoop(colour, 0, h, 3, RADIUS, 8);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    m.gem(PAPER, Math.cos(a) * RADIUS, h + Math.sin(a) * RADIUS, 6, 6.8, 6.8, 5);
  }
  if (colour === gold) {
    // The ready signal also changes shape for colour-blind players.
    for (const side of [-1, 1])
      for (const k of [-1, 0, 1]) m.tube(PAPER, [side * 95, h + k * 22, 0], [side * 111, h + k * 31, 0], 3.7, 2.1, 6);
  }
}
function rattan(m) {
  m.leaf('#744335', 0, 0, 0, 24, 24, 24);
  for (let i = 0; i < 5; i++) m.hoop(i % 2 ? cane : gold, 0, 0, 0, 25, 4.5, [0.81, (i * TAU) / 5, 0.32]);
}
function school3D(kit, scene) {
  const frame = make(kit, scene, post);
  const ring = make(kit, scene, (m) => hoop3D(m, red), true);
  const bright = make(kit, scene, (m) => hoop3D(m, gold), true);
  const line = make(kit, scene, chalk, true);
  const ball = make(kit, scene, rattan);
  const knots = spots.map(() => make(kit, scene, knot, true));
  return (s, g, t, still, visible) => {
    knots.forEach((m, score) => {
      const drum = g && score < g.score && court(s, { score }).hoop;
      show(m, drum && { x: drum.x, z: drum.z + 48 }, 58, visible);
    });
    const active = g && g.score < 3;
    if (!active) {
      for (const m of [frame, ring, bright, line, ball]) m.visible = false;
      return;
    }
    const a = action(s, g);
    show(frame, a.hoop, 0, visible);
    show(ring, !a.good && a.hoop, PIVOT, visible);
    show(bright, a.good && a.hoop, PIVOT, visible);
    ring.rotation.z = bright.rotation.z = a.tilt;
    show(line, a.spot, 0, visible);
    show(ball, a.ball, a.lift, visible);
    ball.rotation.x = still ? 0 : -TAU * a.elapsed;
  };
}

function schoolPaper(c, s, g, t, still, place) {
  for (let score = 0; score < g.score; score++) {
    place(court(s, { score }).hoop, 65, () => {
      for (const sign of [-1, 1]) {
        stroke(c, red, 10, sign * 4, -11, sign * 13, 10);
        oval(c, sign * 11, -14, 11, 8, red, INK, 2, sign * -0.25);
      }
      oval(c, 0, -12, 8, 9, gold, INK, 2);
    });
  }
  if (g.score === 3) return;
  const a = action(s, g);
  place(a.hoop, -66, () => {
    for (const d of [-1, 1]) {
      const x = d * 215;
      shadow(c, x, -15, 21, 7, 33);
      stroke(c, INK, 14, x, -20, x, -277);
      stroke(c, '#41837a', 10, x, -20, x, -277);
      for (let i = 0; i < 5; i++) stroke(c, red, 11, x, -68 - i * 36, x, -76 - i * 36);
      for (let i = 0; i < 3; i++) {
        const u = d * (181 - 35 * i);
        poly(c, [u - 15, -274, u + 15, -274, u, -246], [red, gold, mint][i], INK, 2.4);
      }
    }
    stroke(c, INK, 18, -217, -277, 217, -277);
    stroke(c, cane, 11, -217, -277, 217, -277);
    stroke(c, gold, 5, 0, -274, 0, -82);
  });
  place(a.hoop, 14, () => {
    const y = -a.height * 0.75;
    const dx = RADIUS * Math.sin(a.tilt);
    const anchor = [0, -276, a.shift - dx, y - 53 * Math.cos(a.tilt)];
    stroke(c, INK, 8, ...anchor);
    stroke(c, cane, 4, ...anchor);
    oval(c, a.shift, y, RADIUS, 55, null, INK, 22);
    oval(c, a.shift, y, RADIUS, 55, null, a.good ? gold : red, 15);
    for (let i = 0; i < 6; i++)
      oval(c, a.shift + RADIUS * Math.cos((TAU * i) / 6), y + 55 * Math.sin((TAU * i) / 6), 4, 4, PAPER);
    if (a.good)
      for (const side of [-1, 1])
        for (const k of [-1, 0, 1])
          stroke(c, PAPER, 6, a.shift + side * 95, y + k * 18, a.shift + side * 111, y + k * 25);
  });
  place(a.spot, -30, () => {
    oval(c, 0, 0, 46, 32, null, PAPER, 3);
    for (const y of [-48, -61]) stroke(c, gold, 5, -15, y, 0, y - 10, 15, y);
  });
  place(a.ball, 32, () => {
    shadow(c, 0, 0, 22, 9, 12);
    group(c, 0, -a.lift * 0.75, () => takraw(c), 1.33, 1.33, still ? 0 : -TAU * a.elapsed);
  });
}

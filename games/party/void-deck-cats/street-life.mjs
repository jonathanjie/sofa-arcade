import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { clamp, distance, MAT, SIDE } from '../../../ui/party/games/void-deck-cats/block.mjs';
import {
  ARCH,
  JOB,
  LOST,
  sprinklers,
  BLOCK_W,
  FLAG,
  LIT,
  NOTES,
  PARADE,
  count,
} from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { festivalAction } from './festival.mjs';
import { navigation } from './paths.mjs';
import { noise, removeItem, say, trick } from './reactions.mjs';

export function street(s, seed) {
  const { BOARD, PUPS } = plan(s);
  // Melody and initial pipework are per afternoon. Never reset a friend's
  // completed job when someone else discovers a new street.
  const note = seed % 3;
  const stride = 1 + ((seed >>> 4) & 1);
  return {
    lights: 0,
    dusk: 0,
    catch: 0,
    parade: 0,
    paradeAt: 0,
    water: false,
    bloom: 0,
    splashed: 0,
    taps: [0, 0, 0, 0],
    growers: [],
    pipes: [1, 2, 4, 5, 6][seed % 5],
    band: {
      phase: 'idle',
      beat: 0,
      stage: 0,
      flash: -1,
      when: 0,
      fade: 0,
      players: [],
      tune: [note, (note + stride) % 3, (note + 2 * stride) % 3],
      refrain: (seed >>> 6) % 3,
    },
    boat: { ...BOARD, on: '', aboard: 0, docking: false, splash: 0, heading: -Math.PI / 2, last: 0 },
    pups: PUPS.map((p) => ({ ...p, until: 0 })),
  };
}

export function locals(s) {
  return [
    ['hock', 2552, 298, 7],
    ['mei', 4774, 301, 8],
    ['devi', 1078, 1523, 9],
    ['ahma', 2576, 1590, 10],
    ['din', 3815, 1815, 11],
  ].map(([id, x, z, look]) => ({
    id,
    ...plan(s).shift({ x, z }),
    face: 1,
    walk: false,
    sit: false,
    mode: 'wait',
    until: 0,
    heard: 0,
    carry: '',
    path: [],
    look,
  }));
}
export const crabs = (s) =>
  plan(s).CRABS.map(({ x, z }, i) => ({
    x,
    z,
    key: 'crab' + i,
    asleep: !!(s.jobs & JOB.sleepy),
    where: 'ground',
    by: '',
    at: 0,
    target: null,
    until: 0,
    path: [],
    walk: false,
  }));
// These clear patches sit away from a favour's controls and landing
// points. Deal without replacement and never place a find at its own home.
export function lostThings(s) {
  const world = plan(s);
  const spots = [
    { x: 1350, z: 640 },
    { x: 2591, z: 646 },
    { x: 3183, z: 335 },
    { x: 4250, z: 350 },
    { x: 4820, z: 345 },
    { x: 1199, z: 1592 },
    { x: 2231, z: 1701 },
    { x: 3186, z: 1748 },
    { x: 3905, z: 2072 },
  ].map(world.shift);
  let deal = s.finds ?? 0;
  return Object.entries(LOST).map(([key, { to }]) => {
    const deck = spots.filter((p) => world.district(p).index !== to);
    const spot = deck[deal % deck.length];
    deal = Math.floor(deal / deck.length);
    spots.splice(spots.indexOf(spot), 1);
    return { key, ...spot, where: 'ground', by: '', at: 0 };
  });
}
const announce = (s, id, words, ms = 2700) =>
  say(
    s,
    s.people.find((p) => p.id === id),
    words,
    ms,
  );
function light(s, task, c, spot, words) {
  if (s.lights & FLAG[task]) return;
  s.lights |= FLAG[task];
  c.help++;
  noise(s, spot, 'light', words, 2900, c.id);
  if (s.lights === LIT && !s.night) {
    announce(s, 'ahma', 'Bring the little one over!', 5800);
    noise(s, ARCH, 'parade', 'Lantern square is ready!', 3900);
  }
}

export function extraActions(s, c, offer) {
  const { JETTY, GONG, DRUMS, TAP, VALVES, BEDS } = plan(s);
  if (s.boat.on === c.id) return { act: 'dock', label: s.boat.docking ? 'Docking…' : 'Dock', spot: JETTY };
  offer(GONG, 143, 'Strike gong', 'gong');
  const dance = s.jobs & JOB.dance && s.band.phase === 'echo';
  DRUMS.forEach((p, i) => offer(p, 132, dance ? 'Leap' : NOTES[i], dance ? 'leap' : 'drum', i));
  if (sprinklers(s)) {
    BEDS.forEach((p, i) => {
      if (!(s.splashed & (1 << i))) offer(p, 205, 'Splash', 'splash', i);
    });
  } else {
    offer(TAP, 125, s.water ? 'Turn off' : 'Turn on', 'tap');
    VALVES.forEach((p, i) => offer(p, 119, 'Turn wheel', 'valve', i));
  }
  // A friend arriving at a crowded pier must stay in range when a
  // different cat boards. Map arrivals fan out up to 164 units away.
  offer(JETTY, 168, s.boat.on ? 'Call boat' : 'Board', s.boat.on ? 'ferry' : 'board');
  const waiting = s.night && s.night.stamps.length < s.night.order.length && s.lights === LIT;
  offer(ARCH, 130, waiting ? 'Ask Ah Ma' : s.parade ? 'Call parade' : 'Light up', 'lantern');
  return null;
}

export function deliverCrab(s, c, it) {
  const { TUB } = plan(s);
  const i = Number(it.key.at(-1));
  s.catch |= 1 << i;
  removeItem(s, it, { x: TUB.x + (i - 1) * 38, z: TUB.z }, 'tub');
  c.help++;
  announce(s, 'hock', ['One down, two to go!', 'Just one left!', 'All here!'][count(s.catch) - 1]);
  noise(s, TUB, 'splash', 'Plop!', 800, c.id);
  if (s.catch === 7) light(s, 'market', c, TUB, 'Three crabs, no casualties.');
}

function crabLife(s, dt) {
  const { TUB, CRABS } = plan(s);
  const { landing, walk } = navigation(s);
  for (const [i, crab] of s.things.filter((it) => it.key.startsWith('crab')).entries()) {
    if (crab.where !== 'ground' || crab.asleep) continue;
    if (s.t - crab.at < 720) continue;
    const spot = CRABS[i];
    if (!crab.target || s.t >= crab.until) {
      const a = (s.t + i * 2907) / 765;
      crab.target = landing({ x: spot.x + 161 * Math.sin(a), z: spot.z + 146 * Math.cos(a) });
      crab.until = s.t + 4300 + i * 450;
      crab.path = [];
    }
    walk(crab, crab.target, crab.flee > s.t ? 175 : 47, dt);
    if (distance(crab, TUB) < 92) {
      const owner = s.cats.find((c) => c.id === crab.herder);
      if (owner) deliverCrab(s, owner, crab);
    }
  }
}

export function streetCall(s, c, radius, splash = false) {
  festivalAction(s, c, 'call', splash);
  const { district, BOARD, STREETS } = plan(s);
  const { landing } = navigation(s);
  const market = STREETS[1];
  for (const crab of s.things.filter((it) => it.key.startsWith('crab'))) {
    const d = distance(c, crab);
    if (crab.where !== 'ground' || d > radius * 0.86) continue;
    if (crab.asleep) {
      crab.asleep = false;
      crab.at = s.t;
      noise(s, crab, 'skitter', '!', 720, c.id);
      continue;
    }
    const dx = (crab.x - c.x) / Math.max(1, d),
      dz = (crab.z - c.z) / Math.max(d, 1);
    const x = clamp(crab.x + dx * 325, market.x + 42, market.x + BLOCK_W - 42);
    crab.target = landing({ x, z: clamp(crab.z + dz * 321, market.z + 145, market.z + 1110) });
    crab.until = s.t + 2290;
    crab.flee = s.t + 1710;
    crab.herder = c.id;
    crab.path = [];
    noise(s, crab, 'skitter', '', 460);
  }
  if (!(s.lights & FLAG.canal))
    s.pups.forEach((pup) => {
      const duck = s.tricks & SIDE.duck;
      if (distance(pup, c) <= (duck ? radius * 1.55 : radius)) {
        pup.until = s.t + (duck ? 3500 : 1450);
        pup.target = { x: clamp(c.x, BOARD.x + 53, BOARD.x + 1033), z: clamp(c.z, BOARD.z - 293, BOARD.z + 322) };
      }
    });
  if (s.parade && distance(c, s.kaya) < 340 && district(c).id === 'square') {
    s.kaya.leader = c.id;
    noise(s, s.kaya, 'reply');
  }
}

function strike(s, n, who) {
  const { DRUMS } = plan(s);
  const b = s.band;
  b.flash = n;
  b.fade = s.t + 472;
  noise(s, DRUMS[n], 'drum' + n, NOTES[n] + '!', 615, who);
}
function play(s) {
  const { GONG } = plan(s);
  Object.assign(s.band, { phase: 'show', beat: 0, when: s.t + 1020, flash: -1 });
  noise(s, GONG, 'gong');
  announce(s, 'mei', s.band.stage ? 'Now the long one!' : 'Listen first!', 1600);
}
function drums(s, c, n) {
  const { GONG } = plan(s);
  const b = s.band;
  if (b.phase === 'show') return;
  // Two paws landing on one beat count as a duet. Keep the grace period
  // per drum so a quick response on a different drum still plays, and
  // always accept the next expected note, even if the phrase repeats it.
  const correct = b.phase === 'echo' && b.tune[b.beat] === n;
  const together = !correct && b.unison?.[n] > s.t;
  if ((correct || together) && !b.players.includes(c.id)) {
    b.players.push(c.id);
    if (b.phase === 'jam') c.help++;
  }
  if (together) return;
  strike(s, n, c.id);
  if (b.phase !== 'echo') {
    if (b.phase === 'idle') announce(s, 'mei', 'Gong first. Then we play.');
    return;
  }
  if (!correct) {
    b.phase = 'again';
    b.when = s.t + 1090;
    announce(s, 'mei', 'From the top!', 1200);
    return;
  }
  b.unison ??= [0, 0, 0];
  b.unison[n] = s.t + 120;
  if (++b.beat < b.tune.length) return;
  if (!b.stage) {
    b.phase = 'again';
    b.when = s.t + 1770;
    b.stage = 1;
    const [a, mid, z] = b.tune;
    b.tune = [
      [mid, z, a, z, mid],
      [z, mid, a, mid, a],
      [a, z, mid, z, a],
    ][b.refrain ?? 0];
    announce(s, 'mei', 'Yes! One more round.');
    return;
  }
  b.phase = 'jam';
  for (const p of s.cats) if (b.players.includes(p.id)) p.help++;
  announce(s, 'mei', 'You’re in the band!');
  light(s, 'school', c, GONG, 'A standing ovation!');
}

function rehearse(s) {
  const b = s.band;
  if (s.t >= b.fade) b.flash = -1;
  if (b.when > s.t) return;
  if (b.phase === 'again') play(s);
  else if (b.phase === 'show') {
    if (b.beat < b.tune.length) {
      strike(s, b.tune[b.beat++], 'mei');
      b.when = s.t + 812;
    } else {
      b.phase = 'echo';
      b.beat = 0;
      announce(s, 'mei', s.jobs & JOB.dance ? 'Jump!' : 'Your turn!');
    }
  }
}

// The watering can keeps the red bed watered. The tap and the two
// remaining circuits are still useful, even when the can arrives early.
const wet = (s) => (s.water ? s.pipes : 0) | (s.tricks & SIDE.can ? 1 : 0);
export function waterByHand(s, c) {
  if (s.lights & FLAG.garden || sprinklers(s)) return;
  s.bloom = wet(s);
  if (!s.growers.includes(c.id)) s.growers.push(c.id);
  if (s.bloom === 7 && !sprinklers(s)) bloom(s, c);
}
function spray(s, c, act, i) {
  const { TAP } = plan(s);
  if (s.lights & FLAG.garden) {
    noise(s, c, 'splash', 'Splish!');
    return;
  }
  // Each wheel and the main tap spring back independently. Older saves
  // used one timer for all four, so honour its remaining time once.
  if (!Array.isArray(s.taps)) s.taps = Array(4).fill(s.taps ?? 0);
  const control = act === 'tap' ? 0 : i + 1;
  if (s.taps[control] > s.t) return;
  s.taps[control] = s.t + 280;
  if (act === 'tap') s.water = !s.water;
  else s.pipes ^= [1, 2, 7][i];
  s.bloom = wet(s);
  if (!s.growers.includes(c.id)) s.growers.push(c.id);
  noise(s, c, 'splash', s.water ? '' : 'Squeak', 720);
  if (s.bloom !== 7) {
    if (!s.water) announce(s, 'devi', 'No water. Try the big tap.');
    else if (act === 'valve' && i === 2) announce(s, 'devi', 'Aha, that one flips them all!');
  } else if (sprinklers(s)) {
    announce(s, 'devi', 'Who wants a splash?');
    noise(s, TAP, 'splash');
  } else bloom(s, c);
}

function bloom(s, c) {
  for (const p of s.cats) if (s.growers.includes(p.id)) p.help++;
  announce(s, 'devi', 'Look at them go!');
  light(s, 'garden', c, plan(s).TAP, 'The garden is wide awake.');
}

// Evaluate a jump at the landing site, including jumps from the free controls.
// Cats can cooperate on the same tune or divide the three sprays.
export function streetLanding(s, c) {
  festivalAction(s, c, 'land');
  const { BEDS } = plan(s);
  if (c.on === 'ice') {
    trick(s, c, SIDE.ice, 'Chilled to the toe beans!');
    noise(s, c, 'chill', '', 960);
  }
  if (c.on.startsWith('drum')) {
    const index = Number(c.on.at(-1));
    if (s.jobs & JOB.dance && ['echo', 'again', 'jam'].includes(s.band.phase)) {
      drums(s, c, index);
      trick(s, c, SIDE.drum, 'Four paws on the beat!');
    } else if (s.band.phase !== 'show' && s.band.phase !== 'echo') {
      strike(s, index, c.id);
      trick(s, c, SIDE.drum, 'Four paws on the beat!');
    }
  }
  const bed = BEDS.findIndex((b, i) => s.bloom & (1 << i) && distance(c, b) < 190);
  if (s.water && bed >= 0) {
    if (sprinklers(s) && !(s.splashed & (1 << bed))) {
      s.splashed |= 1 << bed;
      if (!s.growers.includes(c.id)) s.growers.push(c.id);
      noise(s, BEDS[bed], 'splash', count(s.splashed) + '/3', 1100, c.id);
      if (s.splashed === 7) bloom(s, c);
    }
    c.shake = s.t + 1040;
    noise(s, c, 'splash', '', 900);
    trick(s, c, SIDE.garden, 'Who turned that on?');
  }
}

export function disembark(s, forced = false) {
  const { JETTY, BOARD } = plan(s);
  const b = s.boat;
  const pilot = s.cats.find((c) => c.id === b.on);
  if (pilot) {
    Object.assign(pilot, { x: JETTY.x + 28, z: JETTY.z, ax: 0, az: 0, vx: 0, vz: 0, route: [], on: '' });
    if (!forced && b.aboard === 7 && !(s.lights & FLAG.canal)) {
      announce(s, 'din', 'The whole family’s home!');
      light(s, 'canal', pilot, JETTY, 'A boatful of whiskers.');
    }
  }
  Object.assign(b, BOARD, { on: '', docking: false, splash: 0, heading: -Math.PI / 2 });
  noise(s, JETTY, 'splash');
}

export function commandBoat(s, c, input) {
  const { BOARD } = plan(s);
  const b = s.boat;
  b.last = s.t;
  if (input.kind === 'paw') {
    if (distance(c, BOARD) < 82) disembark(s);
    else {
      b.docking = true;
      c.route = [{ ...BOARD }];
      c.ax = c.az = c.lease = 0;
    }
    return true;
  }
  if (input.kind === 'move' || input.kind === 'go') b.docking = false;
  if (input.kind === 'go') {
    c.lease = 0;
    c.route = [{ x: clamp(input.x, BOARD.x, BOARD.x + 1076), z: clamp(input.z, BOARD.z - 307, BOARD.z + 350) }];
    c.ax = c.az = 0;
    return true;
  }
  if (input.kind === 'jump') {
    if (b.splash > s.t) return true;
    b.splash = s.t + 840;
    noise(s, c, 'splash', '', 940);
    streetCall(s, c, 440, true);
    if (distance(c, BOARD) > 355) trick(s, c, SIDE.sampan, 'Rock the boat!');
    return true;
  }
  return false;
}

export function paddle(s, c, dt) {
  const { BOARD } = plan(s);
  const b = s.boat;
  if (s.t - b.last > 26000) {
    disembark(s, true);
    return;
  }
  const d = Math.hypot(c.ax, c.az);
  c.vx += (c.ax * 220 - c.vx) * 0.26;
  c.vz += (c.az * 220 - c.vz) * 0.26;
  const l = Math.hypot(c.vx, c.vz);
  if (l > 17) {
    c.dx = c.vx / l;
    c.dz = c.vz / l;
    b.heading = Math.atan2(c.dx, c.dz);
  }
  b.x = c.x = clamp(c.x + c.vx * dt, BOARD.x, BOARD.x + 1076);
  b.z = c.z = clamp(c.z + c.vz * dt, BOARD.z - 307, BOARD.z + 350);
  if (distance(c, BOARD) < 82 && !d && (b.docking || (b.aboard === 7 && !(s.lights & FLAG.canal)))) disembark(s);
}

function otters(s, dt) {
  const { BOARD, PUPS } = plan(s);
  const b = s.boat;
  s.pups.forEach((p, i) => {
    const row = i - 1;
    if (s.lights & FLAG.canal) {
      p.x = BOARD.x - 14 + i * 64;
      p.z = BOARD.z - 197 + row * 53;
    } else if (b.aboard & (1 << i)) {
      p.x = b.x - Math.sin(b.heading) * 48 + Math.cos(b.heading) * row * 32;
      p.z = b.z - Math.cos(b.heading) * 48 - Math.sin(b.heading) * row * 32;
    } else {
      const t = s.t * 0.001 + i * 2;
      const to =
        p.until > s.t ? p.target : { x: PUPS[i].x + Math.cos(t * 0.74) * 64, z: PUPS[i].z + Math.sin(t * 1.51) * 62 };
      const d = distance(p, to),
        f = Math.min(1, (dt * (p.until > s.t ? 151 : 97)) / Math.max(0.1, d));
      p.x += (to.x - p.x) * f;
      p.z += (to.z - p.z) * f;
      if (b.on && distance(b, p) < 119 && (!(s.jobs & JOB.shy) || p.until > s.t)) {
        b.aboard |= 1 << i;
        noise(s, p, 'pup', 'Pip!', 1100, b.on);
      }
    }
  });
}

export function streetPaw(s, c, act, key) {
  const { GONG, BOARD } = plan(s);
  if (act === 'gong') {
    if (s.lights & FLAG.school) noise(s, GONG, 'gong');
    else if (s.band.phase !== 'show') play(s);
  } else if (act === 'drum') drums(s, c, key);
  else if (act === 'tap' || act === 'valve') spray(s, c, act, key);
  else if (act === 'board') {
    if (s.boat.on) return;
    Object.assign(s.boat, { on: c.id, docking: false, last: s.t });
    Object.assign(c, BOARD, { route: [], vx: 0, vz: 0, ax: 0, az: 0, on: 'boat', h: 0 });
    noise(s, BOARD, 'splash');
  } else if (act === 'ferry') {
    if (s.t - s.boat.last > 9000) disembark(s, true);
    else if (s.night?.games[5]?.score < 3) noise(s, c, 'reply', 'Try the reels on shore!', 1800);
    else if (!(s.lights & FLAG.canal)) noise(s, c, 'reply', 'Meow to call the pups over!', 1800);
    else noise(s, c, 'reply', 'Boat’s out!', 1300);
  } else if (act === 'lantern') parade(s, c);
  else return false;
  return true;
}

function parade(s, c) {
  if (s.lights !== LIT) {
    announce(s, 'ahma', count(s.lights) + ' out of five. I’ll wait!');
    noise(s, ARCH, 'gong');
    return;
  }
  if (s.night && s.night.stamps.length < s.night.order.length) {
    announce(s, 'ahma', 'Kaya needs three stamps. Try the map!');
    noise(s, ARCH, 'gong');
    return;
  }
  if (!s.parade) {
    s.parade = 1;
    s.paradeAt = s.t;
    Object.assign(s.kaya, { x: ARCH.x + 87, z: ARCH.z + 65, path: [] });
    noise(s, ARCH, 'parade', 'Lanterns up!', 2300, c.id);
  }
  s.kaya.leader = c.id;
  announce(s, 'ahma', 'Past the glowing lanterns!');
}

function follow(s, dt) {
  const { district } = plan(s);
  const { walk } = navigation(s);
  const k = s.kaya;
  k.walk = false;
  const spot = PARADE[s.parade - 1];
  if (!spot || s.t - s.paradeAt < 720) return;
  const here = s.cats.filter((c) => district(c).id === 'square');
  const guide = here.find((c) => distance(c, spot) < 160) ?? here.find((c) => c.id === k.leader) ?? here[0];
  if (!guide) {
    k.leader = '';
    return;
  }
  if (k.leader !== guide.id) {
    k.leader = guide.id;
    k.path = [];
  }
  // The paper fan gives the little cat a tailwind on the lantern walk.
  walk(k, distance(guide, spot) < 147 ? spot : guide, s.tricks & SIDE.fan ? 292 : 239, dt, 53);
  if (distance(k, spot) > 146) return;
  s.paradeAt = s.t;
  s.parade++;
  guide.help++;
  noise(s, spot, 'light', 'Pop!', 690, guide.id);
  if (s.parade > PARADE.length) {
    s.won = true;
    for (const c of s.cats) Object.assign(c, { vx: 0, vz: 0, route: [] });
    s.end = s.t + 7400;
    k.walk = false;
    k.leader = '';
    k.say = 'Prrrrrr…';
    k.yelp = s.end;
    noise(s, spot, 'home', 'A place for Kaya.', 7100);
    announce(s, 'ahma', 'Look who’s leading the parade!', 6700);
  }
}

/** Once she's safe, a cat away from the lift can still see her progress. */
export function settled(s, c) {
  Object.assign(s.kaya, MAT, { leader: '', path: [], walk: false, say: 'Prrrr…', yelp: s.t + 3200 });
  s.rain = 0;
  light(s, 'home', c, MAT, 'Kaya is safe and dry.');
}

// Each neighbour leaves their post when their lantern is lit. These are
// real walks across the estate, visible to cats on the way to the square.
const welcome = {
  hock: [FLAG.market, { x: 2459, z: 1612 }],
  mei: [FLAG.school, { x: 3085, z: 1634 }],
  devi: [FLAG.garden, { x: 2526, z: 2050 }],
  din: [FLAG.canal, { x: 3048, z: 2050 }],
};
function joinWalk(s, p, dt) {
  const { walk } = navigation(s);
  const invite = welcome[p.id];
  if (!invite || !(s.lights & invite[0])) return false;
  if (p.mode === 'wait') {
    p.mode = 'pack';
    p.leave = s.t + 3200;
  }
  if (p.mode === 'pack' && s.t >= p.leave) p.mode = 'procession';
  if (p.mode === 'procession' && walk(p, invite[1], 154, dt, 8)) {
    p.mode = 'cheer';
    p.walk = false;
    p.face = p.x < ARCH.x ? 1 : -1;
    if (!s.parade) say(s, p, 'Made it!', 1250);
  }
  return true;
}

export function streetLife(s, dt) {
  const { district } = plan(s);
  // Measured by the help given, so an idle room never runs out of daylight.
  const level = [0, 45, 120, 255, 470, 700][count(s.lights)] + (s.night?.stamps.length ?? 0) * 64;
  s.dusk = Math.min(s.parade ? 1000 : level, s.dusk + Math.round(78 * dt));
  crabLife(s, dt);
  rehearse(s);
  otters(s, dt);
  if (s.parade) follow(s, dt);
  for (const p of s.people.slice(4)) {
    if (joinWalk(s, p, dt)) continue;
    const cat = s.cats.find((c) => distance(c, p) < 260);
    if (!cat) continue;
    if (Math.abs(p.x - cat.x) > 6) p.face = Math.sign(cat.x - p.x);
    if (p.heard > s.t || p.until > s.t) continue;
    p.heard = s.t + 16600;
    const line = {
      hock:
        s.jobs & JOB.sleepy && s.things.some((o) => o.asleep)
          ? 'Shhh. They’re sleeping!'
          : 'My crabs! Back in the blue tub!',
      mei: s.jobs & JOB.dance ? 'Can you dance?' : 'Can you copy my beat?',
      devi: 'The yellow one flips all three.',
      ahma: 'Everyone’s bringing a lantern.',
      din: s.jobs & JOB.shy ? 'They’re shy. Give them a call!' : 'Those little ones need a lift!',
    }[p.id];
    if (!(s.lights & FLAG[district(p).id]) && !s.parade) say(s, p, line);
  }
}

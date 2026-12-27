import { isStyle } from '../../../ui/party/games/void-deck-cats/wardrobe.mjs';
import { LAYOUTS } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import {
  DEPTH,
  MAT,
  NEEDS,
  NEST,
  RACK,
  SLIPPER,
  SEAT,
  TRAY,
  WIDTH,
  clamp,
  distance,
} from '../../../ui/party/games/void-deck-cats/block.mjs';
import { festivalStep, programme, viewFestival } from './festival.mjs';
import { afternoon, family } from './household.mjs';
import { latest, noise } from './reactions.mjs';
import { playthings, tumble, visibleToys } from './physics.mjs';
import { crabs, disembark, locals, street, lostThings } from './street-life.mjs';
import { actions, ballStart, bounce, command, drop, newCat, trot } from './cats.mjs';

const actionKinds = new Set(['jump', 'meow', 'paw', 'rally']);
export function normalizeInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.hasOwn(input, 'kind')) return null;
  const { kind, x, z } = input;
  if (actionKinds.has(kind)) return Object.keys(input).length === 1 ? { kind } : null;
  if (
    !['go', 'move'].includes(kind) ||
    Object.keys(input).length !== 3 ||
    !Object.hasOwn(input, 'x') ||
    !Object.hasOwn(input, 'z') ||
    !Number.isFinite(x) ||
    !Number.isFinite(z)
  )
    return null;
  if (kind === 'go')
    return x >= 0 && x <= WIDTH && z >= 0 && z <= DEPTH ? { kind, x: Math.round(x), z: Math.round(z) } : null;
  if (Math.abs(x) > 1 || Math.abs(z) > 1) return null;
  const d = Math.max(1, Math.hypot(x, z));
  return { kind, x: Math.trunc((x / d) * 1000) / 1000, z: Math.trunc((z / d) * 1000) / 1000 };
}

// Mix the room seed before choosing from short lists. Nearby timestamps and
// consecutive replay numbers should not all give the same assignments.
function afternoonSeed(n, { layout, jobs }) {
  let bits = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  bits = Math.imul(bits ^ (bits >>> 15), 0x735a2d97);
  bits = (bits ^ (bits >>> 15)) >>> 0;
  return { layout: layout ?? bits % LAYOUTS, jobs: jobs ?? bits >>> 28, finds: (bits >>> 8) & 65535 };
}

export function createRound(players, seed = '328', round = 1, match = {}) {
  return startAfternoon(players, seed, { previous: round > 1 ? match.rematch : undefined });
}
export function startAfternoon(players, seed, options = {}) {
  let n = 0;
  for (const c of String(seed)) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
  const world = afternoonSeed(n, options);
  const things = [
    ['cushion', SEAT, 'seat'],
    ['tiger', RACK, 'line'],
    ['fish', TRAY, 'off'],
    ['slipper', SLIPPER],
    ['sock', RACK, 'off'],
    ['shuttle', { x: 1112, z: 1033 }],
  ].map(([key, point, where = 'ground']) => ({ key, ...point, where, by: '', at: 0 }));
  const birds = [0, 1, 2].map((i) => ({
    x: 319 + i * 55,
    z: 362 + (i % 2) * 48,
    target: { x: 320 + i * 56, z: 354 + i * 7 },
    until: 400 + (n % 997) + i * 700,
    flap: 0,
    course: 'wander',
    face: -1,
    walk: false,
    fly: false,
  }));
  return {
    seed: n,
    ...world,
    night: {
      seed: world.finds,
      order: options.festival ?? programme(world.finds, options.previous),
      at: 0,
      games: {},
      stamps: [],
    },
    invites: [],
    ...street(world, n),
    t: 0,
    cats: players.map((player, slot) => newCat(player, slot)),
    people: family().concat(locals(world)),
    birds,
    things: things.concat(crabs(world), lostThings(world)),
    ball: ballStart(),
    toys: playthings(world),
    kaya: { ...NEST, id: 'kaya', face: 1, leader: '', until: 0, walk: false, path: [], say: 'Mew?', yelp: 2950 },
    bell: 0,
    basket: 0,
    chess: 0,
    done: 0,
    tricks: 0,
    won: false,
    rain: 0,
    end: 0,
    next: 0,
    events: [],
  };
}

function addPlayer(previous, player) {
  if (previous.cats.length >= 16 || previous.cats.some((c) => c.id === player.id) || previous.won) return null;
  const s = structuredClone(previous);
  const c = newCat(player, s.cats.length, s.cats);
  s.cats.push(c);
  noise(s, c, 'join', 'Mrrp!');
  return s;
}

export function step(previous, inputs, dt = 50, { departures = [] } = {}) {
  const s = structuredClone(previous);
  // Offline afternoons saved before the tins were added can continue.
  s.toys ??= playthings(s);
  if (s.finds === undefined) {
    s.finds = 0;
    s.things.push(...lostThings(s));
  }
  s.t += dt;
  s.events = s.events.filter((e) => e.t + e.ms > s.t);
  for (const { playerId } of departures) {
    const cat = s.cats.find((c) => c.id === playerId);
    if (!cat) continue;
    if (cat.on === 'boat') disembark(s, true);
    if (cat.item) drop(s, cat, true);
    s.cats = s.cats.filter((c) => c !== cat);
    if (s.kaya.leader === playerId) s.kaya.leader = '';
  }
  // Each call belongs to a place and has a short life. A missed call
  // should never send someone to a player who has left the room.
  s.invites =
    s.cats.length < 2 || s.won
      ? []
      : (s.invites ?? []).filter((p) => p.until > s.t && s.cats.some((c) => c.id === p.id));
  if (s.won) return s;
  // Resolve competing presses against the same frame. A paw intended for
  // the slipper should not take a different object that just became free.
  const intents = new Map();
  for (const { playerId, input } of inputs) {
    if (input.kind !== 'paw' || intents.has(playerId)) continue;
    const cat = s.cats.find((c) => c.id === playerId);
    if (cat) intents.set(playerId, actions(s, cat));
  }
  for (const { playerId, input } of inputs) {
    const cat = s.cats.find((c) => c.id === playerId);
    if (!cat) continue;
    if (input.kind === 'paw') {
      const before = intents.get(playerId);
      const now = actions(s, cat);
      if (before.act !== now.act || before.key !== now.key) continue;
    }
    command(s, cat, input);
  }
  for (const c of s.cats) trot(s, c, dt / 1000);
  bounce(s, dt / 1000);
  tumble(s, dt / 1000);
  afternoon(s, dt / 1000);
  festivalStep(s, dt / 1000);
  return s;
}

const xy = (p) => ({ x: Math.round(p.x), z: Math.round(p.z) });
const publicCat = (s, c) => ({
  ...xy(c),
  id: c.id,
  look: c.look,
  ...(c.style ? { style: c.style } : {}),
  dx: +c.dx.toFixed(2),
  dz: +c.dz.toFixed(2),
  h: Math.round(c.h),
  walk: Math.round(Math.hypot(c.vx, c.vz)),
  on: c.on,
  hide: c.hide,
  item: c.item,
  jumping: c.leap || c.ride ? 1 : 0,
  ...(c.shake > s.t ? { shake: c.shake - s.t } : {}),
  paw: clamp(c.paw - s.t, 0, 300),
  meow: clamp(c.meow - s.t, 0, 720),
});
function publicScene(s, me) {
  const visible = (p) => !me || distance(s.won ? s.kaya : me, p) < 960 || p === me;
  const audible = (e) => visible(e) || (s.night?.at && (e.kind === 'parade' || e.kind === 'light'));
  const { kaya, band } = s;
  const heard = band.phase === 'show' || band.phase === 'echo' ? band.beat : 0;
  return {
    ...(s.invites?.length && !s.won ? { invites: s.invites.map((p) => ({ ...p })) } : {}),
    t: s.t,
    layout: s.layout ?? 0,
    jobs: s.jobs ?? 0,
    done: s.done,
    tricks: s.tricks,
    dusk: s.dusk,
    lights: s.lights,
    ...(s.night?.at ? { night: viewFestival(s) } : {}),
    parade: s.parade,
    paradeAt: s.paradeAt,
    catch: s.catch,
    pipes: s.pipes,
    water: s.water,
    bloom: s.bloom,
    splashed: s.splashed ?? 0,
    boat: {
      ...xy(s.boat),
      on: s.boat.on,
      heading: +s.boat.heading.toFixed(2),
      aboard: s.boat.aboard,
      splash: Math.max(0, s.boat.splash - s.t),
    },
    pups: s.pups.map(xy),
    // Keep only the demonstrated or successfully echoed notes. An unplayed
    // beat occupies a place in the strip without exposing the next drum.
    band: {
      phase: band.phase,
      beat: band.beat,
      tune: band.tune.map((n, i) => (i < heard ? n : null)),
      flash: band.flash,
      stage: band.stage,
    },
    won: s.won,
    rain: s.rain,
    end: s.end,
    basket: s.basket > s.t,
    bell: s.bell > s.t,
    chess: s.chess > s.t,
    cats: s.cats.map((c) =>
      visible(c)
        ? { ...publicCat(s, c), ...(!me ? { feats: c.feats, pranks: c.pranks, help: c.help, calls: c.calls } : {}) }
        : { ...xy(c), id: c.id, look: c.look, ...(c.style ? { style: c.style } : {}), far: true, item: c.item },
    ),
    people: s.people.map((p) => ({
      ...xy(p),
      id: p.id,
      walk: p.walk,
      face: p.face,
      sit: p.sit,
      mode: p.mode,
      carry: p.carry,
      ...(p.reach > s.t
        ? { reach: p.reach - s.t, yaw: +p.yaw.toFixed(2) }
        : p.until > s.t ? { say: p.say } : {}),
    })),
    things: s.things.map((t) => ({
      key: t.key,
      where: t.where,
      by: t.by,
      ...(t.asleep ? { asleep: true } : {}),
      ...xy(t),
    })),
    birds: s.birds.map((b) => ({ ...xy(b), face: b.face, walk: b.walk, fly: b.fly })),
    toys: visibleToys(s, visible),
    ball: { ...xy(s.ball), spin: +s.ball.spin.toFixed(2) },
    kaya: { ...xy(kaya), face: kaya.face, walk: kaya.walk, leader: kaya.leader, say: kaya.yelp > s.t ? kaya.say : '' },
    events: latest(s.events.filter(audible), me ? 5 : 12).map((e) => ({ ...e })),
  };
}

export function projectForPhone(s, id) {
  const c = s.cats.find((c) => c.id === id);
  if (!c) return null;
  const { act, label, spot, key } = actions(s, c);
  return {
    ...publicScene(s, c),
    me: id,
    ...(c.calledUntil > s.t ? { resting: true } : {}),
    prompt: { act, label, spot, ...(key !== undefined && key !== '' ? { key } : {}) },
    to: c.route.length ? xy(c.route.at(-1)) : null,
    home: s.done === NEEDS ? MAT : NEST,
  };
}

export const voidDeckCats = Object.freeze({
  id: 'void-deck-cats',
  minPlayers: 1,
  maxPlayers: 16,
  resumeVersion: 1,
  durationMs: 3 * 60 * 60 * 1000,
  phoneSnapshotMs: 50,
  phoneSnapshotBytes: 8192,
  autoLook: true,
  isStyle,
  normalizeInput,
  createRound,
  rematch: (s) => s.night?.order.slice(),
  addPlayer,
  step,
  projectForPhone,
  projectForTv: (s) => publicScene(s),
  isRoundOver: (s) => Boolean(s.end && s.t >= s.end),
  scores: (s) => s.cats.map((c) => ({ playerId: c.id, score: Number(s.won) })),
});

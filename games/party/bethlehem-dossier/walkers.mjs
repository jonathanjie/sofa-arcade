/**
 * Clerks for the tests who really walk. Each reads only what a phone and the TV show, steers with the stick, and keeps out of the patrols' sight
 * by working out where they will be. Nothing here ships with the game.
 */
import { CLERK_RADIUS, CLERK_SPEED, clamp } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { HOUSES, TOWN } from '../../../ui/party/games/bethlehem-dossier/town-map.mjs';
import { canSee, near, stationOf } from './core.mjs';
import { ROADS } from './part3.mjs';
import { ROOFS, SIGNS, YARDS, factFits, streetOf } from './puzzles-new.mjs';
import { bethlehemDossier as game } from './rules.mjs';

const TICK = 50;
/** A plan is made of strides about this long, however many ticks each takes. */
const STRIDE = 0.42;
const ticksFor = speed => Math.max(1, Math.round(STRIDE / (CLERK_SPEED * speed * TICK / 1000)));
/** A little further and wider than a patrol really sees. */
const WARY = { sight: 5.2, cos: Math.cos(43 * Math.PI / 180), close: 1.3 };
const PLAN_MS = 25_000;
/** The family is slow, and must wait for its moment. */
const LEAD_MS = 45_000;
/** The family walks about this long behind whoever leads them. */
const BEHIND_MS = 1_000;

const gap = (x, z, [x0, z0, x1, z1]) => Math.hypot(x - clamp(x, x0, x1), z - clamp(z, z0, z1));
export const clear = (x, z, room = CLERK_RADIUS + 0.01) => x >= room && x <= 26 - room && z >= room && z <= 16 - room && TOWN.solids.every(box => gap(x, z, box) >= room);
/** The stick that walks along the map's own axes. */
const stickFor = (dx, dz, speed) => ({ kind: 'move', x: (dx - dz) * Math.SQRT1_2 * speed, y: (dx + dz) * Math.SQRT1_2 * speed });
const REST = { kind: 'move', x: 0, y: 0 };

/** Where the patrols will be, tick by tick, if nothing more is heard. `known` is an earlier answer, which is made longer if it still holds. */
export function foresee(state, ms, known) {
  let ghost = { ...state, players: [{ ...state.players[0], at: 'hay0', item: null, stick: { x: 0, y: 0 }, stunMs: 0 }], stage: 'play' };
  let seen = [ghost.p3.patrols];
  if (known && JSON.stringify(known.seen[known.age]) === JSON.stringify(seen[0])) {
    seen = known.seen.slice(known.age);
    ghost.p3 = { ...ghost.p3, patrols: seen.at(-1) };
  }
  while (seen.length <= ms / TICK) {
    ghost = game.step(ghost, [], TICK);
    seen.push(ghost.p3?.patrols ?? []);
  }
  return seen;
}

/**
 * The quickest way to somewhere `reached` accepts, out of sight all the way and for `hold` after arriving. `lag` is for whoever walks behind.
 * They can always wait where they began when it is a `doorway`. Returns a list of [dx, dz], where [0, 0] waits.
 */
export function plan(from, reached, { speed = 1, hold = 0, lag = 0, shun = () => false, eyes = WARY, doorway = false, patrols }) {
  const ticks = ticksFor(speed);
  const stride = CLERK_SPEED * speed * ticks * TICK / 1000;
  // Cells are numbered so that the start is in the middle of the first and last rows it could reach.
  const reach = Math.ceil(26 / stride);
  const wide = reach * 2 + 1;
  const start = reach * wide + reach;
  const spot = cell => ({ x: from.x + (cell % wide - reach) * stride, z: from.z + (Math.floor(cell / wide) - reach) * stride });
  const spots = new Map();
  /** The place, or null where nobody may go. */
  const placeOf = cell => {
    if (!spots.has(cell)) { const at = spot(cell); spots.set(cell, cell === start || (clear(at.x, at.z) && !shun(at)) ? at : null); }
    return spots.get(cell);
  };
  const last = Math.floor((patrols.length - 1) / ticks);
  const known = Array.from({ length: last + 1 }, () => new Map());
  const danger = (n, cell) => {
    const when = Math.min(n, last);
    if (!known[when].has(cell)) { const at = placeOf(cell); known[when].set(cell, patrols[when * ticks].some(patrol => near(patrol, at, eyes.close) || canSee(patrol, at, TOWN, eyes))); }
    return known[when].get(cell);
  };
  const safe = (n, cell, ms) => { for (let later = 0; later <= ms / ticks / TICK; later++) if (danger(n + later, cell)) return false; return true; };
  const layers = [new Map([[start, null]])];
  for (let n = 0; n <= last; n++) {
    const next = new Map();
    for (const cell of layers[n].keys()) {
      if (reached(placeOf(cell)) && safe(n, cell, hold)) {
        const moves = [];
        for (let back = n, to = cell; back > 0; back--) {
          const before = layers[back].get(to);
          moves.unshift([to % wide - before % wide, Math.floor(to / wide) - Math.floor(before / wide)]);
          to = before;
        }
        return moves;
      }
      for (const to of [cell, cell + 1, cell - 1, cell + wide, cell - wide]) {
        // Someone who starts in view has to be let out of it.
        if (!next.has(to) && placeOf(to) && (n * ticks < 12 || (doorway && to === start) || safe(n + 1, to, lag))) next.set(to, cell);
      }
    }
    if (!next.size) return null;
    layers.push(next);
  }
  return null;
}

/** Everyone in one game. `share` is what they shout across the room. */
export function createRoom(state) {
  const room = { state, ticks: 0, share: { claimed: new Set(), fires: null, douse: null, rung: false }, log: [] };
  room.view = id => game.projectForPhone(room.state, id);
  let ahead = { at: null };
  /** What the patrols will do, worked out once a tick for everybody. */
  room.foresee = () => {
    if (ahead.at !== room.ticks) ahead = { at: room.ticks, patrols: foresee(room.state, LEAD_MS, ahead.patrols && { seen: ahead.patrols, age: room.ticks - ahead.at }) };
    return ahead.patrols;
  };
  room.me = id => room.state.players.find(player => player.id === id);
  /** Run every clerk's script side by side until all are done, or `ms` has passed. */
  room.run = (scripts, ms) => {
    const running = new Map(Object.entries(scripts));
    for (let t = 0; t < ms && running.size; t += TICK) {
      // Whoever holds the TV skips the comics.
      while (room.state.stage === 'story' && !room.state.won) room.state = game.step(room.state, [{ host: true, playerId: null, input: { kind: 'page', n: room.state.turn, skip: true } }], TICK);
      const inputs = [];
      for (const [id, script] of running) {
        const { value, done } = script.next();
        if (done) running.delete(id); else if (value) inputs.push({ playerId: id, input: game.normalizeInput(value) });
      }
      const { n } = room.state.news;
      room.state = game.step(room.state, inputs, TICK);
      room.ticks++;
      // Every screen must be able to draw every moment of the walk.
      const { players } = room.state;
      game.projectForPhone(room.state, players[room.ticks % players.length].id);
      game.projectForTv(room.state);
      // Now and then the host restarts, because a saved night carries on from anywhere.
      if (room.ticks % 100 === 0) room.state = JSON.parse(JSON.stringify(room.state));
      if (room.state.news.n !== n && room.state.news.text) room.log.push([room.state.elapsedMs, room.state.news.text]);
    }
    return room.state;
  };
  return room;
}

function* wait(ms) { for (let t = 0; t < ms; t += TICK) yield null; }

/** Walk to `reached`, planning again whenever a patrol does something new. Gives up when `stop` says so, or without patience when there is no safe way. */
export function* walk(room, id, reached, { stop = () => false, patient = true, ...how } = {}) {
  yield REST;
  for (;;) {
    while (room.me(id).stunMs) yield null;
    if (stop()) return false;
    const patrols = room.foresee().slice(0, (how.ms ?? PLAN_MS) / TICK + 1);
    const moves = plan(room.me(id), reached, { ...how, patrols });
    if (!moves && !patient) return false;
    if (!moves) { yield* wait(500); continue; }
    const ticks = ticksFor(how.speed ?? 1);
    let fresh = true;
    for (let n = 0; n < moves.length && fresh; n++) {
      const [dx, dz] = moves[n];
      for (let tick = 0; tick < ticks; tick++) yield stickFor(dx, dz, how.speed ?? 1);
      const now = room.state.p3?.patrols ?? [];
      fresh = !stop() && !room.me(id).stunMs && now.every((patrol, k) => near(patrol, patrols[(n + 1) * ticks][k], 0.5));
    }
    yield REST;
    if (fresh) return true;
  }
}

const closeTo = (spot, r) => at => near(at, spot, r);
/** Standing this near to an item, the button takes it rather than a station. */
const REACH = 0.5;
function* press(room, id) { yield { kind: 'act' }; yield null; return room.me(id); }

const pull = (at, { x, z, r }) => Math.hypot(x - at.x, z - at.z) / r;
/** Whether the button would choose another station from here. */
const crowded = (at, station) => TOWN.stations.some(other => pull(at, other) < pull(at, stationOf(station)));
/** Go to a station and use it. Returns false when someone else closed it first. */
function* sit(room, id, station, how) {
  const { r } = stationOf(station);
  while (room.me(id)?.at !== station) {
    const stop = () => room.state.phase !== phase || (how?.stop?.() ?? false);
    const { phase } = room.state;
    if (!(yield* walk(room, id, at => near(at, stationOf(station), r * 0.8) && !crowded(at, station), { ...how, stop }))) return false;
    if (room.view(id).prompt?.id !== station) return false;
    yield* press(room, id);
  }
  return true;
}
function* rise(room, id) { if (room.me(id).at) yield { kind: 'leave' }; }

/** Fetch lambs, one at a time and at half stride, until no more are wanted. */
function* fetchLambs(room, id) {
  const { share } = room;
  for (;;) {
    const mine = room.me(id);
    const lamb = room.state.floor.filter(item => item.id.startsWith('lamb') && !share.claimed.has(item.id)).sort((a, b) => Math.hypot(a.x - mine.x, a.z - mine.z) - Math.hypot(b.x - mine.x, b.z - mine.z))[0];
    if (!lamb || room.state.phase !== 'find') return;
    share.claimed.add(lamb.id);
    yield* walk(room, id, closeTo(lamb, REACH));
    yield* press(room, id);
    while (room.me(id).item) {
      const fold = room.view(id).aim;
      if (!(yield* walk(room, id, closeTo(stationOf(fold), 0.8), { speed: 0.55 }))) break;
      if (room.me(id).item) yield* press(room, id);
    }
    share.claimed.delete(lamb.id);
  }
}

/** Watch the fires for a whole round, then tell everyone. */
function* watchHills(room, id) {
  if (!(yield* sit(room, id, room.me(id).x < 13 ? 'ladder0' : 'ladder1', { hold: 7_000 }))) return;
  yield* wait(6_500);
  if (room.view(id).act?.kind === 'hills') room.share.fires = Object.fromEntries(room.view(id).act.fires);
  yield* rise(room, id);
}

/** Every house that fits the order and the shepherds' words. */
export function suspects({ homes, marks, order: [street, sign] }) {
  const all = HOUSES.map((_, n) => ({ sign: SIGNS[homes[n * 3]], roof: ROOFS[homes[n * 3 + 1]], yard: YARDS[homes[n * 3 + 2]] }));
  return all.flatMap((house, n) => (streetOf(n) === street && house.sign === sign && marks.every(mark => factFits(house, mark)) ? [n] : []));
}

function* knockLikeAFriend(room, id) {
  const [house, ...others] = suspects(room.view(id));
  if (others.length) throw new Error('the clues leave more than one house');
  if (!(yield* sit(room, id, `house${house}`, { hold: 4_500 }))) return;
  yield* wait(3_000);
  if (room.me(id).at) yield { kind: 'knock', n: room.share.fires[room.view(id).act.sign] };
  yield null;
}

/** One of them turns the page. A second tap would put down whatever they hold. */
function* turnPages(room, turns) { while (room.state.stage === 'story') { yield* wait(800); if (turns) yield { kind: 'act' }; yield null; } }

const burns = (room, id, n) => room.view(id).torches[n] === '1';
function* douse(room, id, n) {
  while (burns(room, id, n) && room.state.phase === 'lead') {
    if (!(yield* sit(room, id, `torch${n}`, { hold: 3_200, stop: () => !burns(room, id, n) }))) yield* wait(500);
    while (room.me(id).at) yield null;
  }
}

/** Keep a torch out, from the nearest hay, until the family is through. */
function* guard(room, id, n) {
  const gone = () => room.state.phase === 'away';
  while (!gone()) {
    yield* douse(room, id, n);
    yield* hide(room, id, () => gone() || burns(room, id, n));
  }
}

/** Walk ahead at the family's pace, and go back for them when they stop. */
function* lead(room, id) {
  const family = () => { const [x, z] = room.view(id).family; return { x, z }; };
  const leading = () => room.state.phase === 'lead';
  while (leading()) {
    if (room.me(id).item !== 'lantern') {
      const lantern = room.state.floor.find(item => item.id === 'lantern');
      if (!lantern) return;
      yield* walk(room, id, closeTo(lantern, REACH));
      yield* press(room, id);
    }
    if (!near(room.me(id), family(), 1.8)) yield* walk(room, id, closeTo(family(), 1.6), { stop: () => !leading() });
    const bright = at => !inLight && lit(at);
    const lit = at => room.view(id).torches.split('').some((burning, n) => burning === '1' && near(stationOf(`torch${n}`), at, 2.7));
    // A torch lit again over their heads is walked away from.
    const inLight = lit(room.me(id));
    const went = yield* walk(room, id, ({ x, z }) => x < 0.8 && z > 13.9 && z < 15.3, {
      patient: false, ms: LEAD_MS, speed: 0.4, lag: BEHIND_MS, shun: bright, stop: () => !leading() || !room.me(id).item || !near(room.me(id), family(), 4),
    });
    if (!went && leading() && room.me(id).item && near(room.me(id), family(), 2)) {
      // No safe way yet. The family waits by the lantern, out of sight as long as they stand still.
      yield* press(room, id);
      const from = room.ticks;
      yield* hide(room, id, () => !leading() || room.ticks - from > 6_000 / TICK);
      continue;
    }
    for (let ms = 0; ms < 3_000 && leading() && !near(room.me(id), family(), 1.3); ms += TICK) yield null;
  }
}

function* leave(room, id) {
  while (room.state.phase === 'away' && room.state.stage === 'play' && !room.me(id).out) {
    yield* walk(room, id, ({ x, z }) => x < 0.8 && z > 13.8 && z < 15.4, { stop: () => room.state.stage !== 'play' });
    if (!room.me(id).out) yield stickFor(-1, 0, 1);
  }
}

function* hide(room, id, until) {
  const hay = TOWN.stations.filter(({ kind }) => kind === 'hay').map(({ id: stack }) => stack);
  while (!until()) {
    const mine = room.me(id);
    const free = hay.filter(stack => room.state.players.filter(({ at }) => at === stack).length < 3).sort((a, b) => Math.hypot(stationOf(a).x - mine.x, stationOf(a).z - mine.z) - Math.hypot(stationOf(b).x - mine.x, stationOf(b).z - mine.z));
    if (!mine.at) yield* sit(room, id, free[0], { stop: until }); else yield null;
  }
}

/** One clerk's whole part. `n` is their place in the group, and each takes the next job that nobody else is doing. */
export function* clerk(room, id, n) {
  const { share } = room;
  const count = room.state.players.length;
  const finding = () => room.state.phase === 'find';
  if (n === count - 1 && count > 1) yield* watchHills(room, id); else yield* fetchLambs(room, id);
  if (count === 1) yield* watchHills(room, id);
  while (finding() && !share.fires && n === count - 1) yield* watchHills(room, id);
  const known = () => n === 0 && share.fires && suspects(room.view(id)).length === 1;
  while (finding()) {
    yield* hide(room, id, () => !finding() || known());
    if (finding()) yield* knockLikeAFriend(room, id);
  }
  yield* turnPages(room, n === 0);
  if (n === 0) {
    // Choose the road with the shortest walk to its torches, and let the family wait at home.
    const cost = pair => pair.reduce((sum, torch) => sum + Math.hypot(stationOf(`torch${torch}`).x - room.me(id).x, stationOf(`torch${torch}`).z - room.me(id).z), 0);
    share.douse = ROADS.toSorted((a, b) => cost(a) - cost(b))[0];
    yield* press(room, id);
  } else while (!share.douse) yield null;
  const dark = () => share.douse.every(torch => room.view(id).torches[torch] === '0');
  if (count === 1) for (const torch of share.douse) yield* douse(room, id, torch);
  else if (n === 1 || n === 2) yield* guard(room, id, share.douse[n - 1]);
  else if (n === 0 && count === 2) yield* douse(room, id, share.douse[1]);
  else if (n === 3) {
    // Ring for the spears, as many times as the order says.
    if (yield* sit(room, id, 'bell0', { hold: 4_000 })) {
      for (let ring = 0; ring < room.view(id).order[2]; ring++) { yield { kind: 'ring' }; yield* wait(300); }
      share.rung = true;
      yield* rise(room, id);
    }
  }
  if (n === 0) {
    yield* hide(room, id, dark);
    yield* lead(room, id);
  } else yield* hide(room, id, () => room.state.phase === 'away');
  yield* leave(room, id);
}

export function playTown(state) {
  const room = createRoom(state);
  room.run(Object.fromEntries(state.players.map(({ id }, n) => [id, clerk(room, id, n)])), 12 * 60_000);
  return room;
}

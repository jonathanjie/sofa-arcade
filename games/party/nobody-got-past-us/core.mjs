/**
 * What both parts share: seats, things in hand, the round button, story pages, hints, names on locks and Tirzah.
 * `part` below is garden.mjs or house.mjs. rules.mjs decides which one is running.
 * General helpers come from The Bethlehem Dossier, whose people walk and press in the same way.
 */
import { nearest, near, pushing, round2, standUp, tell } from '../bethlehem-dossier/core.mjs';
import { sameFloor } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { LOCKS, mapOf } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { FULL_HINT, HINTS } from './hints.mjs';

export { nearest, near, pushing, round2, standUp, tell };

/** The arrow of somebody who does nothing moves to another job after this long. */
export const IDLE_MOVE_MS = 15_000;
/** Then Tirzah calls them by name. */
export const IDLE_CALL_MS = 30_000;
/** Then their place opens to others, and nobody waits for them. */
export const IDLE_GONE_MS = 60_000;
/** When each hint is ready, for a goal without progress. The last one gives the answer. */
export const HINT_AT = [60_000, 120_000, 240_000];
/** Up to this many names go on each lock. */
export const NAMES = 4;
const SAY_MS = 4_000;
const PICKUP_RADIUS = 1.2;
/** The silver is off the belt this long, and then it is back. */
const SILVER_MS = 3_500;

/** `rock3` is the kind `rock`. A rock's id is `rockN-SIZE`, so everyone who sees it can see how tall it is. */
export const kindOf = item => item?.match(/^[a-z]+/)[0] ?? null;
export const numberOf = item => Number(item.match(/\d+/)[0]);
export const own = state => state[`p${state.part}`];
export const here = state => mapOf(state.part, state.p3?.room);
export const alone = state => state.players.length === 1;
export const usersOf = (state, id) => state.players.filter(player => player.at === id);
export const idleFor = (state, player) => state.elapsedMs - player.inputAt;
export const asleep = (state, player) => idleFor(state, player) >= IDLE_GONE_MS;
export const awake = state => state.players.filter(player => !asleep(state, player));

/** Every place on this map now, with the ones that come and go. */
export const stationsOf = (state, part) => [...here(state).stations, ...(part.spots?.(state) ?? [])];
export const stationOf = (state, part, id) => (id ? stationsOf(state, part).find(station => station.id === id) ?? null : null);

/* Seats. Somebody who has gone quiet never keeps a place from others. */

const sleepers = (state, station) => (station.kind === 'hand' ? [] : usersOf(state, station.id).filter(player => asleep(state, player)));
const isFull = (state, station) => usersOf(state, station.id).length >= (station.seats ?? 1);
export const roomAt = (state, station) => !isFull(state, station) || sleepers(state, station).length > 0;

/** A few words for one phone only. */
export function say(state, player, text) {
  player.say = { n: (player.say?.n ?? 0) + 1, text, until: state.elapsedMs + SAY_MS };
}

/* Things in hand. */

export function letGo(state, player) {
  if (!player.item) return;
  // A torch goes out when it is dropped. Everything else waits where it lies.
  if (kindOf(player.item) !== 'torch') state.floor.push({ id: player.item, x: player.x, z: player.z });
  player.item = null;
}
export function take(state, player, id) {
  letGo(state, player);
  player.item = id;
}

export function closeStations(state, part) {
  for (const player of state.players) {
    if (!player.at) continue;
    const station = stationOf(state, part, player.at);
    if (!station || !part.stationOpen(state, station)) standUp(player);
  }
}

/* The round button. */

function target(state, player, part) {
  if (player.at || player.out || player.route) return null;
  const map = here(state);
  let best = null;
  const offer = (distance, value) => { if (!best || distance < best.distance) best = { distance, ...value }; };
  const reach = spot => Math.hypot(spot.x - player.x, spot.z - player.z);
  if (!player.item) for (const item of state.floor) if (reach(item) < PICKUP_RADIUS && sameFloor(item, player, map)) offer(reach(item) - 0.6, { item });
  for (const station of stationsOf(state, part)) {
    if (reach(station) > station.r || !sameFloor(station, player, map) || !part.stationOpen(state, station, player)) continue;
    offer(reach(station) / station.r + (station.kind === 'well' || station.kind === 'table' ? 0.4 : 0), { station });
  }
  return best;
}

/** Seats where the stick works the thing in your hands, so only the button leaves. */
export const HELD = ['beam', 'lamp'];

export function press(state, player, part) {
  if (player.at) {
    const seat = stationOf(state, part, player.at);
    if (HELD.includes(seat?.kind)) standUp(player); else if (seat) part.pressAgain?.(state, player, seat);
    return;
  }
  const found = target(state, player, part);
  if (found?.item) {
    state.floor = state.floor.filter(item => item !== found.item);
    player.item = found.item.id;
    tell(state, 'take', '');
  } else if (found?.station) {
    const { station } = found;
    if (['well', 'table'].includes(station.kind)) { offerSilver(state, player, station.kind); return; }
    if (part.use?.(state, player, station) || !station.seats && station.seats !== undefined) return;
    if (isFull(state, station)) for (const sleeper of sleepers(state, station).slice(0, 1)) standUp(sleeper);
    if (!roomAt(state, station)) return;
    Object.assign(player, { at: station.id, holding: false, release: pushing(state, player), work: 0 });
    // People side by side at one place, not inside each other.
    if (['hand', 'shut'].includes(station.kind)) {
      const along = ((usersOf(state, station.id).length - 1) % 4 - 1.5) * 0.55;
      Object.assign(player, station.x < 2.5 ? { x: station.x, z: station.z + along } : { x: station.x + along, z: station.z });
    }
    part.sat?.(state, player, station);
  } else if (player.item) {
    letGo(state, player);
    tell(state, 'drop', '');
  }
}

const PICK_UP = { rock: 'Lift the rock', bell: 'Pick up the bell', stamp: 'Take the seal' };
/** What the round button says. `busy` greys it out. */
export function prompt(state, player, part) {
  if (player.at) {
    const seat = stationOf(state, part, player.at);
    if (HELD.includes(seat?.kind)) return { label: 'Let go', id: player.at };
    const again = seat && part.seatPrompt?.(state, player, seat);
    return again ? { ...again, id: player.at } : null;
  }
  const found = target(state, player, part);
  if (found?.item) return { label: PICK_UP[kindOf(found.item.id)], id: found.item.id };
  if (found?.station) {
    const { station } = found;
    const special = part.label?.(state, player, station);
    if (special) return { ...special, id: station.id };
    if (station.seats !== 0 && !roomAt(state, station)) return { label: `${usersOf(state, station.id)[0].name} is here`, id: station.id, busy: true };
    return { label: station.label, id: station.id };
  }
  return player.item ? { label: kindOf(player.item) === 'torch' ? 'Put it out' : 'Put it down', id: null } : null;
}

/* The silver. It can be let go of, and it always comes back. It is never a goal, and nothing here is counted against anyone. */

const SILVER = { well: ['You drop the silver down the well.', 'It is back on your belt.'], table: ['You lay the silver on their table.', 'It is back on your belt.'] };
function offerSilver(state, player, where) {
  if (player.pouch !== 1 || state.elapsedMs < player.silverMs) return;
  Object.assign(player, { pouch: 0, silver: where, silverMs: state.elapsedMs + SILVER_MS });
  say(state, player, SILVER[where][0]);
  tell(state, 'silver', '');
}
export function runSilver(state) {
  for (const player of state.players) {
    if (player.pouch !== 0 || !player.silver || state.elapsedMs < player.silverMs) continue;
    player.pouch = 1;
    say(state, player, SILVER[player.silver][1]);
    tell(state, 'clink', '');
  }
}

/* Names on the locks. */

export function sign(lock, { id, name, look }) {
  if (lock.by.length < NAMES && !lock.by.some(other => other.id === id)) lock.by.push({ id, name, look });
}
export const TIRZAH_NAME = Object.freeze({ id: 'tirzah', name: 'Tirzah', look: null });
export const newLocks = part => Object.fromEntries(LOCKS[part].map(lock => [lock, { shut: false, by: [] }]));
export const shutCount = locks => Object.values(locks).filter(({ shut }) => shut).length;
/** The SHUT stamp. It looks and sounds the same every time. */
export function shutLock(state, lock) {
  const { locks } = own(state);
  if (locks[lock].shut) return;
  locks[lock].shut = true;
  state.stamp = { n: state.stamp.n + 1, lock };
  tell(state, 'shut', '');
}

/* Which job each arrow suggests. Nobody is told off for doing another. */

/** Share the open jobs out by `weights`, so that every job has hands and nobody is sent to a finished one. */
export function shareJobs(state, weights) {
  const open = Object.keys(weights);
  const count = job => state.players.filter(player => player.job === job && !asleep(state, player)).length;
  for (const player of state.players) {
    const bored = !player.at && !player.item && state.elapsedMs - Math.max(player.inputAt, player.jobAt) >= IDLE_MOVE_MS;
    if (open.includes(player.job) && !bored) continue;
    const old = player.job;
    player.job = null;
    const others = open.filter(job => job !== old || open.length === 1);
    player.job = others.sort((a, b) => (count(a) + 0.5) / weights[a] - (count(b) + 0.5) / weights[b])[0] ?? null;
    player.jobAt = state.elapsedMs;
  }
}

/** Tirzah calls somebody who has gone quiet, once each time. */
export function callIdle(state, placeOf) {
  for (const player of state.players) {
    if (idleFor(state, player) < IDLE_CALL_MS) { player.called = false; continue; }
    const place = !player.called && !player.at && !player.out && placeOf(player);
    if (!place) continue;
    player.called = true;
    tell(state, 'call', `Tirzah: ${player.name}, we need you at ${place}.`);
  }
}

/* Hints. Each open goal has its own timer, so one stubborn puzzle never spoils another. */

export function progress(state, ...goals) { for (const goal of goals) state.stuckMs[goal] = 0; }
/** `goals` maps each open goal to whether anyone is working on it. A goal nobody works on runs at half speed. */
export function runHints(state, goals, dt) {
  for (const [goal, busy] of Object.entries(goals)) state.stuckMs[goal] = (state.stuckMs[goal] ?? 0) + (busy ? dt : dt / 2);
}
const hintLevel = (state, goal) => HINT_AT.filter(ms => (state.stuckMs[goal] ?? 0) >= ms).length;
export function hintFor(state, player, goal) {
  const level = hintLevel(state, goal);
  if (!level || !HINTS[goal]) return null;
  return level < HINT_AT.length ? HINTS[goal][level - 1] : FULL_HINT[goal](state, player);
}
/** Somebody opened the "?". The same hint on two phones, or read twice, counts once. */
export function readHint(state, goal) {
  const level = hintLevel(state, goal);
  const id = `${state.part}${goal}${level}`;
  if (level && !state.hinted.includes(id)) state.hinted.push(id);
}

/* Finding a way on foot, for Tirzah, the friends, and anyone who walks by themselves. */

const CELL = 0.5;
const CLEAR = 0.42;
export function wayTo(map, from, to) {
  const [wide, deep] = map.size.map(size => Math.floor(size / CELL));
  const blocked = (x, z, room = CLEAR) => map.solids.some(([x0, z0, x1, z1]) => Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) < room);
  const cell = ({ x, z }) => [Math.round(x / CELL), Math.round(z / CELL)];
  const key = (i, j) => j * (wide + 1) + i;
  const [start, goal] = [cell(from), cell(to)];
  const came = new Map([[key(...start), null]]);
  const queue = [start];
  for (let n = 0; n < queue.length && !came.has(key(...goal)); n++) {
    const [i, j] = queue[n];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [a, b] = [i + di, j + dj];
      if (a < 1 || b < 1 || a > wide - 1 || b > deep - 1 || came.has(key(a, b))) continue;
      const home = a === goal[0] && b === goal[1];
      if (!home && (blocked(a * CELL, b * CELL) || (di && dj && (blocked(i * CELL, b * CELL) || blocked(a * CELL, j * CELL))))) continue;
      came.set(key(a, b), [i, j]);
      queue.push([a, b]);
    }
  }
  if (!came.has(key(...goal))) return null;
  const route = [[to.x, to.z]];
  for (let at = came.get(key(...goal)); at; at = came.get(key(...at))) route.unshift([at[0] * CELL, at[1] * CELL]);
  return route.slice(route.length > 1 ? 1 : 0);
}

/**
 * What every part of the night shares: seats, items, prompts, guards, being caught, hints and story pages.
 * `part` below is one of part1.mjs, part2.mjs and part3.mjs. rules.mjs decides which one is running.
 */
import { CAPTAIN_DOOR, DESKS, PALACE, hidden, sameFloor } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { TOWN, mapOf } from '../../../ui/party/games/bethlehem-dossier/town-map.mjs';
import { foundText } from '../../../ui/party/games/bethlehem-dossier/copy.mjs';
import { FULL_HINT, HINTS } from './hints.mjs';

/** Palace escape penalty. Town patrols scale their penalty with the crew. */
export const STUN_MS = 30_000;
/** Both final runs cap the remaining freeze so everyone can move. */
export const DASH_STUN_MS = 4_000;
export const FREE_MS = 5_000;
/** How long everyone has to run once the way out is open. */
export const ESCAPE_MS = 30_000;
/** Long enough for everyone to read a page aloud. */
export const CARD_MS = 10_000;
/** A wrong answer jams that job, so trying everything is slower than working it out. */
export const JAM_MS = 30_000;
/** A phone left alone this long is forgotten. In a seat it takes twice as long, because people there stop to think. */
const FORGOTTEN_MS = 30_000;
/** When each hint is ready, for a goal without progress. The last one says plainly what to do. */
export const HINT_AT = [60_000, 120_000, 240_000];
/** The night grows harder until this much has been played, and then no harder. Nothing ever ends because of it. */
export const LATE_MS = 40 * 60_000;
const STICK_TIMEOUT_MS = 700;
const PICKUP_RADIUS = 1.2;
const CAPTAIN_SPEED = 3.1;
const TURN_SPEED = 4.2;
const CAPTAIN_EYES = { sight: 6, cos: Math.cos(50 * Math.PI / 180) };
export const NOTICE_MS = 450;
/** Guards never look twice at a clerk who is busy at a desk, or see one under the hay. */
const HIDING = ['desk', 'hay'];

const byId = new Map([...PALACE.stations, ...TOWN.stations].map(station => [station.id, station]));
export const stationOf = id => byId.get(id);
export const round2 = value => Math.round(value * 100) / 100;
export const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) <= r;
export const kindOf = item => item?.replace(/\d+$/, '') ?? null;
export const isCrowd = count => count > 2;
/** The running part's own state. */
export const own = state => state[`p${state.part}`];
export const usersOf = (state, id) => state.players.filter(player => player.at === id);
export const alone = state => state.players.length === 1;
export const forgotten = (state, { inputAt, at }) => state.elapsedMs - inputAt > (at ? 2 : 1) * FORGOTTEN_MS;
/** Whoever might give up a seat here. Hiding for a long time is only sensible. */
const sleepers = (state, station) => (HIDING.includes(station.kind) ? [] : usersOf(state, station.id).filter(player => forgotten(state, player)));
const isFull = (state, station) => usersOf(state, station.id).length >= (station.seats ?? 1);
/** Whether another clerk can sit here. A forgotten phone never keeps anyone out. */
export const roomAt = (state, station) => !isFull(state, station) || sleepers(state, station).length > 0;
/** Of these stations, the open ones with a seat to spare. */
export const freeStations = (state, ids, stationOpen) => ids.map(stationOf).filter(station => stationOpen(state, station) && !isFull(state, station));

export function tell(state, kind, text) {
  state.news = { n: state.news.n + 1, kind, text };
}

/** Pause for a page of the story. Nobody can be caught while it is up. A second page waits for the first. */
export function turnPage(state, page) {
  if (state.stage === 'story') { state.pages.push(page); return; }
  Object.assign(state, { stage: 'story', page, cardMs: CARD_MS, turn: state.turn + 1 });
  for (const player of state.players) player.walking = false;
}

/** How late it is, from 0 to 1. The sky pales and the guards hurry with it, but it stays a night that any group can win. */
export const lateness = ({ elapsedMs }) => Math.min(1, elapsedMs / LATE_MS);
/** What guards wait for comes up to a quarter sooner. How long their boots are heard never changes. */
export const sooner = (state, ms) => ms * (1 - 0.25 * lateness(state));

/* Hints. Each open goal has its own timer, so one stubborn puzzle never spoils another. */

const stuckFor = (state, goal) => state.stuckMs[goal] ?? 0;
export function progress(state, ...goals) {
  for (const goal of goals) state.stuckMs[goal] = 0;
}
/** `goals` maps each open goal to whether anyone is working on it. A goal nobody works on runs at half speed. */
export function runHints(state, goals, dt) {
  for (const [goal, busy] of Object.entries(goals)) state.stuckMs[goal] = stuckFor(state, goal) + (busy ? dt : dt / 2);
}
const hintLevel = (state, goal) => HINT_AT.filter(ms => stuckFor(state, goal) >= ms).length;
/** Whether the last hint for this goal is ready. */
export const toldAll = (state, goal) => hintLevel(state, goal) === HINT_AT.length;
/** What the "?" says to this clerk, or null while there is nothing to say. `words` is for a goal with other words in some places. */
export function hintFor(state, player, [goal, words = goal]) {
  const level = hintLevel(state, goal);
  if (!level || !HINTS[words]) return null;
  return level < HINT_AT.length ? HINTS[words][level - 1] : FULL_HINT[words](state, player);
}
/** Somebody opened the "?". The same hint on two phones, or read twice, counts once. */
export function readHint(state, [goal]) {
  const level = hintLevel(state, goal);
  if (!level) return;
  const id = `${goal}${level}`;
  if (state.hinted.includes(id)) return;
  state.hinted.push(id);
  state.hints[state.part - 1]++;
}

/* Items and seats. */

/** Everything on the floor or in someone's hands. */
export const itemsOut = state => [...state.floor.map(({ id }) => id), ...state.players.flatMap(({ item }) => item ?? [])];

/** Whatever a clerk carries lands at their feet. A thread stays where it was laid. */
export function letGo(state, player) {
  if (!player.item) return;
  if (kindOf(player.item) !== 'thread') state.floor.push({ id: player.item, x: player.x, z: player.z });
  player.item = null;
}

export function give(state, player, id) {
  if (player.item) state.floor.push({ id, x: player.x, z: player.z });
  else player.item = id;
}

/** Fewer clerks fetch less. Any of these still lying about beyond their share goes back by itself. */
export function sendBack(state, kind, most) {
  let spare = state.floor.filter(({ id }) => kindOf(id) === kind).length - most;
  state.floor = state.floor.filter(({ id }) => kindOf(id) !== kind || spare-- <= 0);
}

export function standUp(player) {
  Object.assign(player, { at: null, holding: false, ring: null });
}

/** Nobody stays at a station that has just closed. */
export function closeStations(state, stationOpen) {
  for (const player of state.players) if (player.at && !stationOpen(state, stationOf(player.at))) standUp(player);
}

export const pushing = (state, { stick, stickAt }, least = 0.3) => state.elapsedMs - stickAt < STICK_TIMEOUT_MS && Math.hypot(stick.x, stick.y) > least;

function target(state, player, part) {
  // With a thread in hand, the button only lets go of it.
  if (player.at || player.stunMs || player.out || kindOf(player.item) === 'thread') return null;
  const map = mapOf(state.part);
  let best = null;
  const offer = (distance, value) => { if (!best || distance < best.distance) best = { distance, ...value }; };
  if (!player.item) {
    for (const item of state.floor) {
      const distance = Math.hypot(item.x - player.x, item.z - player.z);
      if (distance < PICKUP_RADIUS && sameFloor(item, player, map)) offer(distance - 0.6, { item });
    }
  }
  // A part can add places of its own that come and go.
  for (const station of [...map.stations, ...(part.spots?.(state, player) ?? [])]) {
    if (!part.stationOpen(state, station)) continue;
    const distance = Math.hypot(station.x - player.x, station.z - player.z);
    if (distance <= station.r && sameFloor(station, player, map)) offer(distance / station.r, { station });
  }
  return best;
}

export function press(state, player, part) {
  const found = target(state, player, part);
  if (found?.item) {
    state.floor = state.floor.filter(item => item !== found.item);
    player.item = found.item.id;
    // The first time each kind of thing turns up, the TV says what it is for.
    const kind = kindOf(player.item);
    const fresh = !state.shown.includes(kind);
    if (fresh) state.shown.push(kind);
    tell(state, 'take', fresh ? foundText(player.name, kind, part.aim(state, player)) : '');
  } else if (found?.station) {
    const { station } = found;
    if (isFull(state, station)) for (const sleeper of sleepers(state, station).slice(0, 1)) standUp(sleeper);
    if (part.use?.(state, player, station) || !roomAt(state, station)) return;
    player.at = station.id;
    player.holding = false;
    // A stick already held must be let go first, so nobody bounces straight out of their seat.
    player.release = pushing(state, player);
    if (station.spread) {
      const taken = usersOf(state, station.id).filter(other => other !== player).map(({ side }) => side);
      player.side = [1, 0, 2].find(side => !taken.includes(side));
      Object.assign(player, { x: station.x + (player.side - 1) * station.spread, z: station.z, dir: Math.PI });
    }
  } else if (player.item && !player.at && !player.stunMs) {
    letGo(state, player);
    tell(state, 'drop', '');
  }
}

const PICK_UP = { letter: 'Pick up the letter', bag: 'Pick up the bag', key: 'Take the key', study: 'Take the key', great: 'Take the great key', box: 'Take the sealed box', scroll: 'Take the report',
  shard: 'Pick up the shard', stone: 'Pick up the stone', lamb: 'Pick up the lamb', lantern: 'Take the lantern' };

/** What the round button says. `busy` greys it out. */
export function prompt(state, player, part) {
  const found = target(state, player, part);
  if (found?.item) return { label: PICK_UP[kindOf(found.item.id)], id: found.item.id };
  if (found?.station) {
    const { station } = found;
    const { id } = station;
    const special = part.label?.(state, player, station);
    if (special) return { ...special, id };
    if (!roomAt(state, station)) return { label: station.kind === 'desk' ? 'This desk is full' : `${usersOf(state, id)[0].name} is here`, id, busy: true };
    const [sleeper] = isFull(state, station) ? sleepers(state, station) : [];
    return { label: sleeper ? `Take ${sleeper.name}’s place` : station.label, id };
  }
  return player.item && !player.at && !player.stunMs ? { label: kindOf(player.item) === 'thread' ? 'Let go of the thread' : 'Put it down', id: null } : null;
}

/** Of several spots, the one nearest this clerk. */
export const nearest = (player, spots) => spots.reduce((best, spot) => (
  !best || Math.hypot(spot.x - player.x, spot.z - player.z) < Math.hypot(best.x - player.x, best.z - player.z) ? spot : best), null);

/* Guards. */

/** Turn on the spot. Returns true once they face `heading`. */
export function turnTo(walker, heading, dt) {
  const turn = Math.atan2(Math.sin(heading - walker.dir), Math.cos(heading - walker.dir));
  const most = TURN_SPEED * dt / 1000;
  walker.dir = Math.abs(turn) > most ? walker.dir + Math.sign(turn) * most : heading;
  return Math.abs(turn) <= most;
}

/** Walk along `walker.route`. They turn on the spot, so their gaze sweeps round each corner. */
export function follow(walker, speed, dt) {
  let step = speed * dt / 1000;
  while (step > 0 && walker.route.length) {
    const [x, z] = walker.route[0];
    const distance = Math.hypot(x - walker.x, z - walker.z);
    const heading = distance > 1e-6 ? Math.atan2(x - walker.x, z - walker.z) : walker.dir;
    if (!turnTo(walker, heading, dt)) return;
    const walked = Math.min(step, distance);
    walker.x += Math.sin(heading) * walked;
    walker.z += Math.cos(heading) * walked;
    step -= walked;
    if (walked === distance) walker.route.shift();
  }
}

export const createCaptain = ms => ({ phase: 'away', ms, ...CAPTAIN_DOOR, dir: Math.PI / 2, route: [], visits: 0 });

/** The captain is away, then his boots sound, then he walks `route` and leaves. Returns true as he goes. */
export function walkCaptain(state, dt, { route, boots, rest }) {
  const { captain } = own(state);
  if (captain.phase !== 'walk') {
    captain.ms -= dt;
    if (captain.ms > 0) return false;
    if (captain.phase === 'away') { Object.assign(captain, { phase: 'boots', ms: boots }); tell(state, 'boots', ''); return false; }
    Object.assign(captain, {
      phase: 'walk', ms: 0, ...CAPTAIN_DOOR, dir: Math.PI / 2, visits: captain.visits + 1, route: [...route, [CAPTAIN_DOOR.x, CAPTAIN_DOOR.z]],
    });
  }
  follow(captain, CAPTAIN_SPEED, dt);
  if (captain.route.length) return false;
  Object.assign(captain, { phase: 'away', ms: rest });
  tell(state, 'clear', '');
  return true;
}

/** A clatter brings the captain early. */
export function noise(state, text, boots) {
  tell(state, 'noise', text);
  const { captain } = own(state);
  if (captain.phase === 'away') Object.assign(captain, { phase: 'boots', ms: boots });
}

/** While the captain is about, a clerk is shown the nearest free desk on the same floor. */
export function shelter(state, player) {
  const { captain } = own(state);
  if (state.part !== 2 || !captain || captain.phase === 'away' || state.openedMs !== null) return null;
  return nearest(player, freeStations(state, DESKS.map(({ id }) => id), () => true).filter(desk => sameFloor(desk, player)))?.id ?? null;
}

/** `eyes` is how far a guard sees and the cosine of half the angle. */
export function canSee(guard, person, map = PALACE, { sight, cos } = CAPTAIN_EYES) {
  const dx = person.x - guard.x;
  const dz = person.z - guard.z;
  const distance = Math.hypot(dx, dz);
  const ahead = distance < 0.9 || (dx * Math.sin(guard.dir) + dz * Math.cos(guard.dir)) / distance > cos;
  return distance <= sight && ahead && sameFloor(guard, person, map) && !hidden(guard, person, map);
}

/** In town a small crew has fewer spare hands. Use the current roster at the catch. */
export const townStunMs = count => Math.min(15_000, 5_000 + (count - 1) * 2_000);

export function freeze(state, player) {
  const penalty = state.part === 3 ? townStunMs(state.players.length) : STUN_MS;
  letGo(state, player);
  standUp(player);
  Object.assign(player, { seenMs: 0, stunMs: state.openedMs === null ? penalty : DASH_STUN_MS, caught: player.caught + 1, walking: false });
}

/** Freeze anyone these guards have looked at for long enough. Returns the clerks just caught. */
export function watch(state, dt, guards, eyes) {
  const map = mapOf(state.part);
  const caught = [];
  for (const player of state.players) {
    const safe = player.out || player.stunMs || player.freeMs || HIDING.includes(stationOf(player.at)?.kind);
    const seen = !safe && guards.some(guard => canSee(guard, player, map, eyes));
    player.seenMs = seen ? player.seenMs + dt : Math.max(0, player.seenMs - dt);
    if (player.seenMs < NOTICE_MS) continue;
    freeze(state, player);
    caught.push(player);
  }
  return caught;
}

/** The captain freezes whoever he sees. */
export function captainWatches(state, dt) {
  const { captain } = own(state);
  for (const player of watch(state, dt, captain.phase === 'walk' ? [captain] : [])) {
    tell(state, 'caught', `The captain caught ${player.name}!`);
  }
}

export const publicCaptain = ({ phase, x, z, dir }) => (phase === 'walk' ? { x: round2(x), z: round2(z), d: round2(dir) } : null);
/** The lamp only reaches so far. The TV always shows where he is, and so do frozen phones, so their owners can call it out. */
export const captainFor = (captain, player) => (player.stunMs || near(captain, player, 7.5) ? publicCaptain(captain) : null);

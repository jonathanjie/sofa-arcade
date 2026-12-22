import { STYLE } from '../../../ui/party/games/night-clerks/wardrobe.mjs';
import { hashSeed } from '../whiteout-drift/city.mjs';
import {
  CAPTAIN_DOOR, CAPTAIN_ROUTES, DESKS, DESK_SEATS, DOOR, HALL_SPOTS, STATIONS, STORE_SPOTS, deskSeat, heightAt, moveClerk,
} from '../../../ui/party/games/night-clerks/world.mjs';
import { createArchive, createRack, shuffle } from './puzzles.mjs';

export const NIGHT_MS = 12 * 60_000;
export const CAUGHT_COST_MS = 10_000;
const FIRST_VISIT_MS = 75_000;
const BETWEEN_VISITS_MS = 65_000;
const BOOTS_MS = 5_000;
const CAPTAIN_SPEED = 3.1;
const SIGHT = 6;
const SIGHT_COS = Math.cos(50 * Math.PI / 180);
const NOTICE_MS = 450;
const STUN_MS = 4_000;
const FREE_MS = 5_000;
const ESCAPE_MS = 30_000;
const STICK_TIMEOUT_MS = 700;
/** The opening comic has three cards. Any phone can turn the page. */
export const INTRO_CARDS = 3;
const CARD_MS = 9_000;
const ENDING_MS = 8_000;
const QUIET_WEIGHINGS = 2;
/** A wrong bag or scroll jams that lock, so trying everything is slower than working it out. */
const JAM_MS = 30_000;
/** A letter goes home when the phone holding it has been put down. */
const FORGOTTEN_MS = 30_000;
const PICKUP_RADIUS = 1.2;
const BAGS = 9;
const byId = new Map(STATIONS.map(station => [station.id, station]));
const round2 = value => Math.round(value * 100) / 100;
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) <= r;

function createRound(players, seed) {
  // Mulberry32: puzzle layout depends only on the host's seed.
  let word = hashSeed(seed);
  const random = () => {
    word = (word + 0x6d2b79f5) >>> 0;
    let t = Math.imul(word ^ word >>> 15, word | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const archive = createArchive(random);
  const spots = [shuffle(HALL_SPOTS, random)[0], ...shuffle(STORE_SPOTS, random).slice(0, 2)];
  const letters = shuffle([0, 1, 2], random).map((n, i) => ({ id: `letter${n}`, home: spots[i] }));
  return {
    stage: 'intro', card: 0, cardMs: CARD_MS,
    elapsedMs: 0, lostMs: 0, over: false, won: false,
    players: players.map(({ id, name, look, style }, i) => ({
      id, name, look, style, x: 10 + (i % 4) * 1.1, z: 5.2 + Math.floor(i / 4) * 0.62, dir: 2.35, walking: false,
      stick: { x: 0, y: 0 }, stickAt: 0, release: false, item: null, at: null, side: 0,
      seenMs: 0, stunMs: 0, freeMs: 0, inputAt: 0, out: false, caught: 0, clues: 0, locks: 0,
    })),
    archive, clues: [null, null, null],
    letters, floor: letters.map(({ id, home }) => ({ id, x: home[0], z: home[1] })),
    scales: { heavy: Math.floor(random() * BAGS), put: Array(BAGS).fill(0), log: [], quiet: QUIET_WEIGHINGS },
    racks: [createRack(random), createRack(random)], pulled: null,
    locks: { gold: false, scroll: false, racks: false }, jammedUntil: { bag: 0, scroll: 0 }, openedMs: null,
    storeLit: false,
    captain: { phase: 'away', ms: FIRST_VISIT_MS, x: CAPTAIN_DOOR.x, z: CAPTAIN_DOOR.z, dir: Math.PI / 2, route: [], visits: 0 },
    routes: Array.from({ length: 24 }, (_, i) => (i === 0 ? 'hall' : i === 1 ? 'store' : ['hall', 'store', 'both'][Math.floor(random() * 3)])),
    news: { n: 0, kind: 'start', text: '' },
  };
}

const isInt = (value, high) => Number.isInteger(value) && value >= 0 && value <= high;
const hasOnly = (value, ...keys) => Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

/** Inputs: move the stick, press the button, step away, or work an activity. */
function normalizeInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  if (input.kind === 'move' && hasOnly(input, 'kind', 'x', 'y')) {
    const { x, y } = input;
    if (![x, y].every(axis => Number.isFinite(axis) && Math.abs(axis) <= 1)) return null;
    return { kind: 'move', x, y };
  }
  if (['act', 'leave', 'weigh', 'read', 'pull'].includes(input.kind) && hasOnly(input, 'kind')) return { kind: input.kind };
  if (input.kind === 'take' && hasOnly(input, 'kind', 'n') && isInt(input.n, 11)) return { kind: 'take', n: input.n };
  if (input.kind === 'put' && hasOnly(input, 'kind', 'n', 'pan') && isInt(input.n, BAGS - 1) && isInt(input.pan, 2)) return { kind: 'put', n: input.n, pan: input.pan };
  if (input.kind === 'swap' && hasOnly(input, 'kind', 'a', 'b') && isInt(input.a, 3) && isInt(input.b, 3) && input.a !== input.b) return { kind: 'swap', a: input.a, b: input.b };
  return null;
}

function tell(state, kind, text) {
  state.news = { n: state.news.n + 1, kind, text };
}

/** A clatter brings the captain early. */
function noise(state, text) {
  tell(state, 'noise', text);
  const { captain } = state;
  if (captain.phase === 'away') Object.assign(captain, { phase: 'boots', ms: BOOTS_MS });
}

function sendHome(state, item) {
  const letter = state.letters.find(({ id }) => id === item);
  // A bag goes back to the scales and a scroll to its shelf. Both keep their place there.
  if (letter) state.floor.push({ id: letter.id, x: letter.home[0], z: letter.home[1] });
}

const stationOpen = (state, station) => {
  if (station.kind === 'scales') return !state.locks.gold;
  if (station.kind === 'archive') return !state.locks.scroll;
  if (station.kind === 'lamp') return state.clues.some(clue => !clue);
  if (station.kind === 'rack') return !state.locks.racks;
  if (station.kind === 'door') return state.openedMs === null;
  return true;
};
/** Desks seat three and everyone can look at the door. Other stations hold one clerk. */
const roomAt = (state, station) => station.kind === 'door'
  || state.players.filter(player => player.at === station.id).length < (station.kind === 'desk' ? DESK_SEATS : 1);

function target(state, player) {
  if (player.at || player.stunMs || player.out) return null;
  let best = null;
  const offer = (distance, value) => { if (!best || distance < best.distance) best = { distance, ...value }; };
  if (!player.item) {
    for (const item of state.floor) {
      const distance = Math.hypot(item.x - player.x, item.z - player.z);
      if (distance < PICKUP_RADIUS && Math.abs(heightAt(item.x, item.z) - heightAt(player.x, player.z)) < 1) offer(distance - 0.6, { item });
    }
  }
  for (const station of STATIONS) {
    if (!stationOpen(state, station)) continue;
    const distance = Math.hypot(station.x - player.x, station.z - player.z);
    if (distance > station.r || Math.abs(heightAt(station.x, station.z) - heightAt(player.x, player.z)) > 1) continue;
    offer(distance / station.r, { station });
  }
  return best;
}

function openLock(state, player, lock, text) {
  state.locks[lock] = true;
  player.locks++;
  tell(state, 'lock', text);
  for (const other of state.players) {
    const station = byId.get(other.at);
    if (station && !stationOpen(state, station)) other.at = null;
    // Spare bags and scrolls are no use once their lock is open.
    if ((lock === 'gold' && other.item?.startsWith('bag')) || (lock === 'scroll' && other.item?.startsWith('scroll'))) other.item = null;
  }
  if (lock !== 'racks') state.floor = state.floor.filter(({ id }) => !id.startsWith(lock === 'gold' ? 'bag' : 'scroll'));
  if (Object.values(state.locks).every(Boolean)) {
    state.openedMs = state.elapsedMs;
    for (const other of state.players) if (byId.get(other.at)?.kind === 'door') other.at = null;
    tell(state, 'open', 'The door is open. Everybody out!');
    if (state.captain.phase === 'away') Object.assign(state.captain, { phase: 'boots', ms: BOOTS_MS + 2000 });
  }
}

function tryDoor(state, player) {
  const [, kind, n] = /^(bag|scroll)(\d+)$/.exec(player.item) ?? [];
  if (!kind) { player.at = 'door'; return; }
  if (state.jammedUntil[kind] > state.elapsedMs) return;
  player.item = null;
  const right = kind === 'bag' ? Number(n) === state.scales.heavy : Number(n) === state.archive.answer;
  if (right) openLock(state, player, kind === 'bag' ? 'gold' : 'scroll', `${player.name} opened the ${kind === 'bag' ? 'gold' : 'scroll'} lock!`);
  else {
    state.jammedUntil[kind] = state.elapsedMs + JAM_MS;
    noise(state, `CLANG! ${player.name} brought the wrong ${kind}. That lock is jammed.`);
  }
}

function press(state, player) {
  const found = target(state, player);
  if (found?.item) {
    state.floor = state.floor.filter(item => item !== found.item);
    player.item = found.item.id;
    tell(state, 'take', '');
  } else if (found?.station) {
    if (!roomAt(state, found.station)) return;
    if (found.station.kind === 'door') { tryDoor(state, player); return; }
    player.at = found.station.id;
    // Carrying a spare bag or scroll back to where it came from puts it away.
    if ((found.station.kind === 'scales' && player.item?.startsWith('bag')) || (found.station.kind === 'archive' && player.item?.startsWith('scroll'))) player.item = null;
    // A stick already held must be let go first, so nobody bounces straight out of their seat.
    player.release = state.elapsedMs - player.stickAt < STICK_TIMEOUT_MS && Math.hypot(player.stick.x, player.stick.y) > 0.3;
    if (found.station.kind === 'desk') {
      const taken = state.players.filter(other => other !== player && other.at === found.station.id).map(({ side }) => side);
      player.side = [1, 0, 2].find(side => !taken.includes(side));
      Object.assign(player, deskSeat(DESKS.find(desk => desk.id === found.station.id), player.side), { dir: Math.PI });
    }
  } else if (player.item && !player.at && !player.stunMs) {
    state.floor.push({ id: player.item, x: player.x, z: player.z });
    player.item = null;
    tell(state, 'drop', '');
  }
}

function operate(state, player, input) {
  const station = byId.get(player.at);
  if (!station) return;
  if (station.kind === 'scales') {
    const { scales } = state;
    if (input.kind === 'put') scales.put[input.n] = input.pan;
    if (input.kind === 'take' && input.n < BAGS && !player.item && !holder(state, `bag${input.n}`)) {
      player.item = `bag${input.n}`;
      player.at = null;
      scales.put[input.n] = 0;
      tell(state, 'take', '');
    }
    if (input.kind === 'weigh') {
      const pans = [1, 2].map(pan => scales.put.flatMap((value, n) => (value === pan ? [n] : [])));
      if (!pans[0].length || !pans[1].length) return;
      const weight = bags => bags.length + (bags.includes(scales.heavy) ? 0.5 : 0);
      const tilt = Math.sign(weight(pans[1]) - weight(pans[0]));
      scales.log = [...scales.log, { left: pans[0], right: pans[1], tilt }].slice(-3);
      if (scales.quiet > 0) { scales.quiet--; tell(state, 'weigh', ''); } else noise(state, 'SCREECH! The scales need a rest.');
    }
  } else if (station.kind === 'archive') {
    if (input.kind === 'take' && !player.item && !holder(state, `scroll${input.n}`)) {
      player.item = `scroll${input.n}`;
      player.at = null;
      tell(state, 'take', '');
    }
  } else if (station.kind === 'lamp') {
    const n = letterNumber(player.item);
    if (input.kind === 'read' && n !== null) {
      state.clues[n] = state.archive.letters[n];
      player.item = null;
      player.at = null;
      player.clues++;
      tell(state, 'clue', `${player.name} read a hidden letter.`);
    }
  } else if (station.kind === 'rack') {
    const { tiles } = state.racks[station.id === 'rackA' ? 0 : 1];
    if (input.kind === 'swap') {
      [tiles[input.a], tiles[input.b]] = [tiles[input.b], tiles[input.a]];
      state.pulled = null;
    }
    if (input.kind === 'pull') {
      const right = state.racks.map(rack => rack.answer.every((tile, i) => rack.tiles[i] === tile));
      state.pulled = right;
      if (right.every(Boolean)) openLock(state, player, 'racks', 'Both racks click. The third lock is open!');
      else noise(state, right.some(Boolean) ? `CLUNK! Only the ${right[0] ? 'hall' : 'storeroom'} rack is right.` : 'CLUNK! Both racks are wrong.');
    }
  }
}

const letterNumber = item => (item?.startsWith('letter') ? Number(item.slice(6)) : null);
const holder = (state, item) => state.players.some(player => player.item === item) || state.floor.some(({ id }) => id === item);

function walkCaptain(state, dt) {
  const { captain } = state;
  if (captain.phase !== 'walk') {
    captain.ms -= dt;
    if (captain.ms > 0) return;
    if (captain.phase === 'away') { Object.assign(captain, { phase: 'boots', ms: BOOTS_MS }); tell(state, 'boots', ''); return; }
    const route = state.openedMs !== null ? 'hall' : state.routes[captain.visits % state.routes.length];
    Object.assign(captain, {
      phase: 'walk', ms: 0, ...CAPTAIN_DOOR, dir: Math.PI / 2, visits: captain.visits + 1,
      costly: true,
      route: [...CAPTAIN_ROUTES[route], [CAPTAIN_DOOR.x, CAPTAIN_DOOR.z]],
    });
  }
  let step = CAPTAIN_SPEED * dt / 1000;
  while (step > 0 && captain.route.length) {
    const [x, z] = captain.route[0];
    const distance = Math.hypot(x - captain.x, z - captain.z);
    const heading = distance > 1e-6 ? Math.atan2(x - captain.x, z - captain.z) : captain.dir;
    // He turns on the spot, so his gaze sweeps round each corner.
    const turn = Math.atan2(Math.sin(heading - captain.dir), Math.cos(heading - captain.dir));
    const maxTurn = 4.2 * dt / 1000;
    if (Math.abs(turn) > maxTurn) { captain.dir += Math.sign(turn) * maxTurn; return; }
    captain.dir = heading;
    const walked = Math.min(step, distance);
    captain.x += Math.sin(heading) * walked;
    captain.z += Math.cos(heading) * walked;
    step -= walked;
    if (walked === distance) captain.route.shift();
  }
  if (!captain.route.length) {
    Object.assign(captain, { phase: 'away', ms: BETWEEN_VISITS_MS });
    state.scales.quiet = QUIET_WEIGHINGS;
    tell(state, 'clear', '');
  }
}

export function canSee(captain, player) {
  const dx = player.x - captain.x;
  const dz = player.z - captain.z;
  const distance = Math.hypot(dx, dz);
  if (distance > SIGHT || Math.abs(heightAt(captain.x, captain.z) - heightAt(player.x, player.z)) > 1) return false;
  return distance < 0.9 || (dx * Math.sin(captain.dir) + dz * Math.cos(captain.dir)) / distance > SIGHT_COS;
}

function watch(state, dt) {
  const { captain } = state;
  for (const player of state.players) {
    const atDesk = player.at?.startsWith('desk');
    const seen = captain.phase === 'walk' && !player.out && !atDesk && !player.stunMs && !player.freeMs && canSee(captain, player);
    player.seenMs = seen ? player.seenMs + dt : Math.max(0, player.seenMs - dt);
    if (player.seenMs < NOTICE_MS) continue;
    if (player.item) sendHome(state, player.item);
    Object.assign(player, { item: null, at: null, seenMs: 0, stunMs: STUN_MS, caught: player.caught + 1, walking: false });
    // One visit costs the group once, however many people he catches.
    if (state.openedMs === null && captain.costly) state.lostMs += CAUGHT_COST_MS;
    captain.costly = false;
    tell(state, 'caught', `The captain caught ${player.name}!`);
  }
}

function step(previous, inputs, dt = 50, { departures = [] } = {}) {
  if (previous.over) return previous;
  const state = structuredClone(previous);
  for (const { playerId } of departures) {
    const gone = state.players.find(player => player.id === playerId);
    if (gone?.item) sendHome(state, gone.item);
    state.players = state.players.filter(player => player !== gone);
  }
  if (!state.players.length) { state.over = true; return state; }
  if (state.stage !== 'play') {
    state.cardMs -= dt;
    // A page stays up briefly, so one eager tap cannot skip the whole story.
    const turned = state.stage === 'intro' && state.cardMs < CARD_MS - 700 && inputs.some(({ input }) => input.kind === 'act');
    if (state.cardMs > 0 && !turned) return state;
    if (state.stage === 'end') { state.over = true; return state; }
    state.card++;
    state.cardMs = CARD_MS;
    if (state.card >= INTRO_CARDS) state.stage = 'play';
    return state;
  }
  state.elapsedMs += dt;
  for (const { playerId, input } of inputs) {
    const player = state.players.find(({ id }) => id === playerId);
    if (!player || player.out) continue;
    player.inputAt = state.elapsedMs;
    if (input.kind === 'move') {
      player.stick = { x: input.x, y: input.y };
      player.stickAt = state.elapsedMs;
      const pushing = Math.hypot(input.x, input.y) > 0.3;
      if (!pushing) player.release = false;
      // Pushing the stick is enough to get up from a desk.
      else if (player.at?.startsWith('desk') && !player.release) player.at = null;
    } else if (player.stunMs) continue;
    else if (input.kind === 'act') press(state, player);
    else if (input.kind === 'leave') player.at = null;
    else operate(state, player, input);
  }
  for (const player of state.players) {
    if (player.item?.startsWith('letter') && player.at !== 'lamp' && state.elapsedMs - player.inputAt > FORGOTTEN_MS) {
      sendHome(state, player.item);
      player.item = null;
    }
    if (player.freeMs) player.freeMs = Math.max(0, player.freeMs - dt);
    if (player.stunMs) {
      player.stunMs = Math.max(0, player.stunMs - dt);
      if (!player.stunMs) player.freeMs = FREE_MS;
    }
    const held = Math.hypot(player.stick.x, player.stick.y) > 0.12 && state.elapsedMs - player.stickAt < STICK_TIMEOUT_MS;
    player.walking = held && !player.at && !player.stunMs && !player.out;
    if (!player.walking) continue;
    const next = moveClerk(player, player.stick, dt / 1000);
    if (Math.hypot(next.x - player.x, next.z - player.z) > 0.01) player.dir = Math.atan2(next.x - player.x, next.z - player.z);
    Object.assign(player, next);
    if (player.z > 8.2) state.storeLit = true;
    if (state.openedMs !== null && player.z < 0.9 && player.x > DOOR.x0 && player.x < DOOR.x1) {
      Object.assign(player, { out: true, walking: false, item: null });
      state.won = true;
      tell(state, 'out', `${player.name} is out!`);
    }
  }
  walkCaptain(state, dt);
  watch(state, dt);
  const everyoneOut = state.players.every(player => player.out);
  const finished = state.openedMs === null ? nightLeft(state) <= 0 : everyoneOut || state.elapsedMs - state.openedMs >= ESCAPE_MS;
  if (finished) {
    Object.assign(state, { stage: 'end', cardMs: ENDING_MS });
    tell(state, state.won ? 'won' : 'dawn', '');
  }
  return state;
}

const nightLeft = state => Math.max(0, NIGHT_MS - state.elapsedMs - state.lostMs);

function prompt(state, player) {
  const found = target(state, player);
  if (found?.item) return { label: found.item.id.startsWith('letter') ? 'Pick up the letter' : found.item.id.startsWith('bag') ? 'Pick up the bag' : 'Pick up the scroll', id: found.item.id };
  if (found?.station) {
    const { station } = found;
    if (!roomAt(state, station)) {
      const user = state.players.find(({ at }) => at === station.id);
      return { label: station.kind === 'desk' ? 'This desk is full' : `Busy: help ${user.name}!`, id: station.id, busy: true };
    }
    const carried = /^(bag|scroll)/.exec(player.item)?.[1];
    if (station.kind === 'door' && state.jammedUntil[carried] > state.elapsedMs) {
      return { label: `Jammed for ${Math.ceil((state.jammedUntil[carried] - state.elapsedMs) / 1000)} s`, id: station.id, busy: true };
    }
    if ((station.kind === 'scales' && carried === 'bag') || (station.kind === 'archive' && carried === 'scroll')) return { label: `Put the ${carried} back`, id: station.id };
    if (station.kind === 'door' && carried) return { label: `Try the ${player.item.startsWith('bag') ? 'bag' : 'scroll'} in the lock`, id: station.id };
    return { label: station.label, id: station.id };
  }
  return player.item && !player.at && !player.stunMs ? { label: 'Put it down', id: null } : null;
}

function activity(state, player) {
  const station = byId.get(player.at);
  if (!station) return null;
  const { scales, archive, racks } = state;
  const taken = prefix => [...Array(12).keys()].filter(n => holder(state, `${prefix}${n}`));
  const full = Boolean(player.item);
  switch (station.kind) {
    case 'scales': return { kind: 'scales', put: scales.put, log: scales.log, quiet: scales.quiet, gone: taken('bag'), full };
    case 'archive': return { kind: 'archive', scrolls: archive.scrolls.map(({ r, s, e }) => [r, s, e]), gone: taken('scroll'), full };
    case 'lamp': {
      const n = letterNumber(player.item);
      return { kind: 'lamp', text: n === null ? null : archive.letters[n] };
    }
    case 'rack': {
      const mine = station.id === 'rackA' ? 0 : 1;
      return { kind: 'rack', mine, tiles: racks[mine].tiles, clues: racks[1 - mine].clues, pulled: state.pulled };
    }
    default: return { kind: station.kind };
  }
}

/** What floats above a clerk's head on both screens. */
function badge(state, player) {
  if (player.stunMs) return 'caught';
  const station = byId.get(player.at);
  if (station?.kind === 'rack' && !state.players.some(other => other !== player && byId.get(other.at)?.kind === 'rack')) return 'help';
  return station?.kind ?? null;
}

const publicPlayer = (state, player) => ({
  look: player.look, ...(player.style ? { style: player.style } : {}), x: round2(player.x), z: round2(player.z), d: round2(player.dir),
  w: Number(player.walking), b: badge(state, player), i: player.item?.replace(/\d+$/, '') ?? null,
});
const publicItems = state => state.floor.map(({ id, x, z }) => ({ id, x: round2(x), z: round2(z) }));
const publicCaptain = ({ phase, x, z, dir }) => (phase === 'walk' ? { x: round2(x), z: round2(z), d: round2(dir) } : null);
const publicLocks = ({ locks }) => [locks.gold, locks.scroll, locks.racks].map(Number);

export const nightClerks = {
  id: 'night-clerks', minPlayers: 1, maxPlayers: 16,
  // The night itself ends earlier. This is a backstop for the shared round clock.
  durationMs: INTRO_CARDS * CARD_MS + NIGHT_MS + ESCAPE_MS + ENDING_MS + 5_000,
  // A camera that follows each clerk needs quicker and larger phone packets.
  phoneSnapshotMs: 50, phoneSnapshotBytes: 3_072,
  createRound, normalizeInput, step,
  isStyle: value => typeof value === 'string' && STYLE.test(value),
  isRoundOver: state => state.over,
  scores: state => state.players.map(({ id }) => ({ playerId: id, score: Number(state.won) })),
  projectForPhone(state, playerId) {
    const player = state.players.find(({ id }) => id === playerId);
    if (!player) return null;
    const { captain } = state;
    return {
      stage: state.stage, won: state.won,
      you: { ...publicPlayer(state, player), stun: player.stunMs, seen: round2(player.seenMs / NOTICE_MS), out: player.out, item: player.item },
      others: state.players.filter(other => other !== player && !other.out && near(other, player, 11)).map(other => publicPlayer(state, other)),
      items: publicItems(state),
      // The lamp only reaches so far. The TV always shows where he is.
      captain: captain.phase === 'walk' && near(captain, player, 7.5) ? publicCaptain(captain) : null,
      boots: Number(captain.phase !== 'away'),
      prompt: prompt(state, player), act: activity(state, player),
      clues: state.clues, locks: publicLocks(state), open: Number(state.openedMs !== null), lit: Number(state.storeLit),
      left: Math.ceil(nightLeft(state) / 1000),
    };
  },
  projectForTv(state) {
    return {
      stage: state.stage, card: state.card,
      players: state.players.filter(({ out }) => !out).map(player => ({ ...publicPlayer(state, player), id: player.id, name: player.name })),
      items: publicItems(state), captain: publicCaptain(state.captain), boots: state.captain.phase === 'boots',
      escape: state.openedMs === null ? null : Math.max(0, Math.ceil((ESCAPE_MS - state.elapsedMs + state.openedMs) / 1000)),
      clues: state.clues, locks: publicLocks(state), open: Number(state.openedMs !== null), lit: Number(state.storeLit),
      left: Math.ceil(nightLeft(state) / 1000), night: NIGHT_MS / 1000, news: state.news, won: state.won,
      deeds: state.players.map(({ id, caught, clues, locks, out }) => ({ id, caught, clues, locks, out })),
    };
  },
};

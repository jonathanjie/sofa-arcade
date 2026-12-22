import { STYLE } from '../../../ui/party/games/bethlehem-dossier/wardrobe.mjs';
import { hashSeed } from '../whiteout-drift/city.mjs';
import {
  CAPTAIN_DOOR, CAPTAIN_ROUTES, DESKS, DESK_SEATS, DOOR, GREAT_KEYS, HALL_SPOTS, STATIONS, STORE_SPOTS,
  STUDY, STUDY_DOOR, STUDY_SPEED, deskSeat, heightAt, moveClerk,
} from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import {
  HINTS, NOTCHES, ROADS, STONES, boxTilt, createArchive, createBox, createMarch, createRings, createStar, printed, shuffle, skyOf, turnRing,
} from './puzzles.mjs';

export const NIGHT_MS = 25 * 60_000;
export const CAUGHT_COST_MS = 10_000;
const FIRST_VISIT_MS = 75_000;
const BETWEEN_VISITS_MS = 65_000;
const BOOTS_MS = 5_000;
const CAPTAIN_SPEED = 3.1;
const SIGHT = 6;
const SIGHT_COS = Math.cos(50 * Math.PI / 180);
const NOTICE_MS = 450;
export const STUN_MS = 30_000;
/** The run for the door is as long as a full freeze, so nobody is held longer than this once it opens. */
const RUN_STUN_MS = 4_000;
const FREE_MS = 5_000;
const ESCAPE_MS = 30_000;
const STICK_TIMEOUT_MS = 700;
/** The opening comic has three cards. Any phone can turn the page. */
export const INTRO_CARDS = 3;
const CARD_MS = 9_000;
const ENDING_MS = 8_000;
const QUIET_WEIGHINGS = 3;
/** A wrong bag or scroll jams that job, so trying everything is slower than working it out. */
const JAM_MS = 30_000;
/** Stones that are too heavy bang the pan down. The first few are forgiven. */
const QUIET_CLANGS = 4;
/** Both hands must stay on the star seals this long. */
const STAR_HOLD_MS = 2_000;
const CLOUD_MS = 3_000;
const PRINT_MS = 7_000;
/** Slow Wi-Fi gets this long to stop after Herod sits up. */
const FREEZE_MS = 350;
const BEAT_MS = 2_200;
const BEAT_SLACK_MS = 350;
export const BAR = 12;
/** Hints wait until a job has gone this long without progress. */
const HINT_MS = 60_000;
/** Whatever a clerk carries goes down on the floor when their phone has been left alone. */
const FORGOTTEN_MS = 30_000;
const PICKUP_RADIUS = 1.2;
const BAGS = 9;
/** With three or more clerks, six of the nine bags lie about the palace. */
const BAG_SPOTS = [[8.6, 6.9], [23, 2], [1.2, 5.4], [19.2, 15.2], [9, 11.4], [15.6, 12], [16.6, 6.9], [3, 9.2]];
const FREE_KEY = [11.6, 4.6];
const byId = new Map(STATIONS.map(station => [station.id, station]));
const round2 = value => Math.round(value * 100) / 100;
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) <= r;

const newClerk = ({ id, name, look, style }, i) => ({
  id, name, look, style, x: 10 + (i % 4) * 1.1, z: 5.2 + Math.floor(i / 4) * 0.62, dir: 2.35, walking: false,
  stick: { x: 0, y: 0 }, stickAt: 0, release: false, item: null, at: null, side: 0,
  seenMs: 0, stunMs: 0, freeMs: 0, inputAt: 0, out: false, caught: 0, clues: 0, keys: 0,
  holding: false, sketch: null, ring: null,
});

/** Someone who scans the code during the night slips in beside the desks. */
function addPlayer(previous, player) {
  if (previous.over || previous.stage === 'end') return null;
  const state = structuredClone(previous);
  state.players.push({ ...newClerk(player, state.players.length % 16), inputAt: state.elapsedMs, freeMs: FREE_MS });
  tell(state, 'join', `${player.name} slips into the palace.`);
  return state;
}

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
  const crowd = players.length > 2;
  const bagSpots = shuffle(BAG_SPOTS, random);
  const away = crowd ? shuffle([...Array(BAGS).keys()], random).slice(0, 6) : [];
  const spots = [shuffle(HALL_SPOTS, random)[0], ...shuffle(STORE_SPOTS, random).slice(0, 2)];
  const letters = shuffle([0, 1, 2], random).map((n, i) => ({ id: `letter${n}`, home: spots[i] }));
  return {
    stage: 'intro', card: 0, cardMs: CARD_MS, page: null,
    // keys, rings, latch, study, heave, run
    phase: 'keys',
    elapsedMs: 0, lostMs: 0, over: false, won: false,
    players: players.map(newClerk),
    archive, clues: [null, null, null],
    letters,
    floor: [
      ...letters.map(({ id, home }) => ({ id, x: home[0], z: home[1] })),
      ...away.map((n, i) => ({ id: `bag${n}`, x: bagSpots[i][0], z: bagSpots[i][1] })),
      // The first clerk to walk over this one learns what the night is about.
      { id: 'key0', x: FREE_KEY[0], z: FREE_KEY[1] },
    ],
    keyCount: 1,
    jobs: { star: false, bag: false, scroll: false, soldiers: !crowd }, soldiers: crowd,
    keys: { got: 0, need: crowd ? 4 : 3 }, great: { got: 0, need: crowd ? 5 : 3 },
    star: { ...createStar(random), done: 0, holdMs: 0, cloudMs: 0 },
    march: { ...createMarch(random), rods: [0, 0, 0], said: null, wrong: 0 },
    scales: { heavy: Math.floor(random() * BAGS), light: [], put: Array(BAGS).fill(0), log: [], quiet: QUIET_WEIGHINGS },
    rings: createRings(random), printedMs: null, box: createBox(random),
    herod: { mood: 'asleep', ms: 4_000, waking: 0, costly: true },
    naps: Array.from({ length: 40 }, () => [2_500 + Math.floor(random() * 2_500), 2_000 + Math.floor(random() * 1_200)]),
    heave: { since: BEAT_SLACK_MS + 1, n: 0, bar: 0, pulls: [], last: null },
    jammedUntil: { bag: 0, scroll: 0 }, stuckMs: {}, openedMs: null,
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
  if (['act', 'leave', 'weigh', 'read', 'pull', 'heave'].includes(input.kind) && hasOnly(input, 'kind')) return { kind: input.kind };
  if (input.kind === 'take' && hasOnly(input, 'kind', 'n') && isInt(input.n, 11)) return { kind: 'take', n: input.n };
  if (input.kind === 'put' && hasOnly(input, 'kind', 'n', 'pan') && isInt(input.n, BAGS - 1) && isInt(input.pan, 2)) return { kind: 'put', n: input.n, pan: input.pan };
  if (input.kind === 'turn' && hasOnly(input, 'kind', 'n') && isInt(input.n, NOTCHES - 1)) return { kind: 'turn', n: input.n };
  if (input.kind === 'hold' && hasOnly(input, 'kind', 'on') && typeof input.on === 'boolean') return { kind: 'hold', on: input.on };
  if (input.kind === 'bead' && hasOnly(input, 'kind', 'rod', 'n') && isInt(input.rod, 2) && isInt(input.n, 9)) return { kind: 'bead', rod: input.rod, n: input.n };
  if (input.kind === 'grab' && hasOnly(input, 'kind', 'ring') && isInt(input.ring, 3)) return { kind: 'grab', ring: input.ring };
  if (input.kind === 'ring' && hasOnly(input, 'kind', 'by') && (input.by === 1 || input.by === -1)) return { kind: 'ring', by: input.by };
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

const letterNumber = item => (item?.startsWith('letter') ? Number(item.slice(6)) : null);
const holder = (state, item) => state.players.some(player => player.item === item) || state.floor.some(({ id }) => id === item);
const inStudy = player => player.z < STUDY.z1;
const usersOf = (state, id) => state.players.filter(player => player.at === id);
const alone = state => state.players.length === 1;

/** Whatever a clerk carries lands at their feet. Only Herod takes his own keys back. */
function letGo(state, player) {
  if (!player.item) return;
  const great = /^great(\d)$/.exec(player.item);
  const home = great ? Number(great[1]) : player.item === 'box' ? state.great.need - 1 : -1;
  const [x, z] = home >= 0 && inStudy(player) ? GREAT_KEYS[home] : [player.x, player.z];
  state.floor.push({ id: player.item, x, z });
  player.item = null;
}

function give(state, player, id) {
  if (player.item) state.floor.push({ id, x: player.x, z: player.z });
  else player.item = id;
}

/** Pause for a page of the story. Nobody can be caught while it is up. */
function turnPage(state, page) {
  Object.assign(state, { stage: 'story', page, cardMs: CARD_MS });
  for (const player of state.players) player.walking = false;
}

function finishJob(state, player, job, text) {
  state.jobs[job] = true;
  player.keys++;
  closeStations(state);
  give(state, player, `key${state.keyCount++}`);
  tell(state, 'lock', text);
}

function closeStations(state) {
  for (const other of state.players) {
    const station = byId.get(other.at);
    if (station && !stationOpen(state, station)) Object.assign(other, { at: null, holding: false, ring: null });
  }
  // Bags and letters are no use once their job is done, or once the press has all its keys.
  const spent = id => (id.startsWith('bag') && (state.jobs.bag || state.phase !== 'keys')) || (id.startsWith('letter') && (state.jobs.scroll || state.phase !== 'keys'))
    || (id.startsWith('key') && state.phase !== 'keys');
  state.floor = state.floor.filter(({ id }) => !spent(id));
  for (const other of state.players) if (other.item && spent(other.item)) other.item = null;
}

const JOB_OF = { dial: 'star', window: 'star', abacus: 'soldiers', lookout: 'soldiers', scales: 'bag', archive: 'scroll', lamp: 'scroll' };
const stationOpen = (state, station) => {
  const { kind } = station;
  if (state.phase === 'study' && (kind === 'scales' || kind === 'lamp')) return !state.box.open;
  if (kind === 'desk') return true;
  if (kind === 'press') return ['keys', 'rings'].includes(state.phase);
  if (kind === 'study') return state.phase === 'latch';
  if (kind === 'door') return state.openedMs === null;
  if (kind === 'lamp' && state.clues.every(Boolean)) return false;
  return state.phase === 'keys' && !state.jobs[JOB_OF[kind]];
};
const SEATS = { desk: DESK_SEATS, door: 16, press: 4, lookout: 2, window: 2 };
const roomAt = (state, station) => usersOf(state, station.id).length < (SEATS[station.kind] ?? 1);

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

/** Fit what this clerk carries, if it belongs here. Returns whether the press was used up. */
function fit(state, player, kind) {
  const item = player.item?.replace(/\d+$/, '');
  if (kind === 'press' && item === 'key') {
    player.item = null;
    state.keys.got++;
    if (state.keys.got >= state.keys.need) {
      state.phase = 'rings';
      closeStations(state);
      tell(state, 'lock', 'The chains fall off the press.');
      turnPage(state, 'orders');
    } else tell(state, 'fit', '');
    return true;
  }
  if (kind === 'study' && item === 'study') {
    player.item = null;
    state.phase = 'study';
    // The last great key is shut in a box.
    state.floor.push(...GREAT_KEYS.slice(0, state.great.need).map(([x, z], n) => ({ id: n === state.great.need - 1 ? 'box' : `great${n}`, x, z })));
    tell(state, 'lock', '');
    turnPage(state, 'study');
    return true;
  }
  if (kind === 'door' && item === 'great') {
    player.item = null;
    player.keys++;
    state.great.got++;
    if (state.great.got >= state.great.need) {
      state.phase = 'heave';
      for (const other of state.players) if (inStudy(other)) Object.assign(other, { x: STUDY_DOOR.hall[0], z: STUDY_DOOR.hall[1] });
      // Time to lift the bar once before he comes.
      Object.assign(state.captain, { phase: 'away', ms: 45_000 });
      tell(state, 'lock', '');
      turnPage(state, 'awake');
    } else tell(state, 'fit', '');
    return true;
  }
  return false;
}

/** Stations that are only worth looking at for now. */
const blocked = (state, { kind }, item) => (kind === 'door' && state.phase !== 'heave') || kind === 'study' || (kind === 'press' && state.phase === 'keys')
  || (state.phase === 'study' && item !== 'box' && ((kind === 'scales' && !state.box.on) || kind === 'lamp'));

function takeRing(state, player, wanted) {
  const taken = usersOf(state, 'press').filter(other => other !== player).map(({ ring }) => ring);
  const free = [0, 1, 2, 3].filter(ring => !taken.includes(ring));
  if (wanted === undefined) player.ring = free[0] ?? null;
  else if (free.includes(wanted)) player.ring = wanted;
}

function press(state, player) {
  const found = target(state, player);
  if (found?.item) {
    state.floor = state.floor.filter(item => item !== found.item);
    player.item = found.item.id;
    tell(state, 'take', '');
  } else if (found?.station) {
    const { kind, id } = found.station;
    if (fit(state, player, kind)) return;
    if (blocked(state, found.station, player.item)) return;
    if (kind === 'scales' && player.item === 'box') {
      state.box.on = true;
      player.item = null;
      tell(state, 'fit', '');
    }
    // A bag can be handed over while someone else works the scales.
    if (kind === 'scales' && player.item?.startsWith('bag')) {
      state.scales.put[Number(player.item.slice(3))] = 0;
      player.item = null;
      tell(state, 'drop', '');
      if (!roomAt(state, found.station)) return;
    }
    if (!roomAt(state, found.station)) return;
    player.at = id;
    player.holding = false;
    if (kind === 'press') takeRing(state, player);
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

/** Bags the scales have already proved light. */
function proven(state) {
  const { log, light } = state.scales;
  const { left, right, tilt } = log.at(-1);
  const could = n => (tilt === 0 ? !left.includes(n) && !right.includes(n) : (tilt < 0 ? left : right).includes(n));
  return [...Array(BAGS).keys()].filter(n => light.includes(n) || !could(n));
}

function weighBox(state, player, { kind, n, pan }) {
  const { box } = state;
  if (kind !== 'put' || n >= STONES.length || box.put[n] === Number(pan > 0)) return;
  box.put[n] = Number(pan > 0);
  const tilt = boxTilt(box);
  if (tilt === 0) {
    box.open = true;
    player.keys++;
    closeStations(state);
    give(state, player, `great${state.great.need - 1}`);
    tell(state, 'lock', `${player.name} balanced the box. A great key!`);
  } else if (tilt > 0 && pan > 0) {
    if (++box.clangs > QUIET_CLANGS) noise(state, 'CLANG! The stones hit the table.');
    else tell(state, 'weigh', '');
  } else tell(state, 'drop', '');
}

function operate(state, player, input) {
  const station = byId.get(player.at);
  if (!station) return;
  const progress = () => { state.stuckMs[station.kind] = 0; };
  if (station.kind === 'scales' && state.phase === 'study') weighBox(state, player, input);
  else if (station.kind === 'scales') {
    const { scales } = state;
    if (input.kind === 'put' && !holder(state, `bag${input.n}`)) scales.put[input.n] = input.pan;
    if (input.kind === 'take' && input.n < BAGS && !holder(state, `bag${input.n}`) && state.jammedUntil.bag <= state.elapsedMs) {
      if (input.n === scales.heavy) finishJob(state, player, 'bag', `${player.name} cut open the heavy bag. A key!`);
      else {
        state.jammedUntil.bag = state.elapsedMs + JAM_MS;
        noise(state, `CLATTER! ${player.name} spilled a bag of lead.`);
      }
    }
    if (input.kind === 'weigh') {
      const pans = [1, 2].map(pan => scales.put.flatMap((value, n) => (value === pan ? [n] : [])));
      if (!pans[0].length || !pans[1].length) return;
      const weight = bags => bags.length + (bags.includes(scales.heavy) ? 0.5 : 0);
      const tilt = Math.sign(weight(pans[1]) - weight(pans[0]));
      scales.log = [...scales.log, { left: pans[0], right: pans[1], tilt }].slice(-3);
      // Only a fair weighing proves anything.
      if (pans[0].length === pans[1].length) { scales.light = proven(state); progress(); }
      if (scales.quiet > 0) { scales.quiet--; tell(state, 'weigh', ''); } else noise(state, 'SCREECH! The scales need a rest.');
    }
  } else if (station.kind === 'archive') {
    if (input.kind === 'take' && state.jammedUntil.scroll <= state.elapsedMs) {
      if (input.n === state.archive.answer) finishJob(state, player, 'scroll', `${player.name} found a key rolled in a scroll!`);
      else {
        state.jammedUntil.scroll = state.elapsedMs + JAM_MS;
        noise(state, `CRASH! ${player.name} pulled the wrong scroll.`);
      }
    }
  } else if (station.kind === 'lamp') {
    const n = letterNumber(player.item);
    if (input.kind === 'read' && player.item === 'box') {
      state.box.read = true;
      player.at = null;
      player.clues++;
      state.stuckMs.stones = 0;
      tell(state, 'clue', `${player.name} found signs on the box.`);
    }
    if (input.kind === 'read' && n !== null) {
      state.clues[n] = state.archive.letters[n];
      Object.assign(player, { item: null, at: null });
      player.clues++;
      state.stuckMs.archive = 0;
      tell(state, 'clue', `${player.name} read a hidden letter.`);
    }
  } else if (station.kind === 'dial' || station.kind === 'window') {
    if (input.kind === 'hold') player.holding = input.on;
    // The dial is locked while a hand is on its seal.
    if (input.kind === 'turn' && station.kind === 'dial' && !player.holding) state.star.n = input.n;
  } else if (station.kind === 'abacus') {
    const { march } = state;
    if (input.kind === 'bead') { march.rods[input.rod] = input.n; march.said = null; }
    if (input.kind === 'pull' && march.said === null) {
      march.said = march.rods.filter((n, rod) => n === march.counts[rod]).length;
      if (march.said === 3) finishJob(state, player, 'soldiers', `${player.name} set the abacus. A key!`);
      else if (++march.wrong > 1) noise(state, 'CLUNK! The abacus jams.');
      else tell(state, 'weigh', '');
    }
  } else if (station.kind === 'press') {
    if (input.kind === 'grab') takeRing(state, player, input.ring);
    if (input.kind === 'ring' && player.ring !== null) {
      state.rings = turnRing(state.rings, player.ring, input.by);
      tell(state, 'turn', '');
      if (state.rings.every(ring => ring === 0)) {
        Object.assign(state, { phase: 'latch', printedMs: state.elapsedMs });
        closeStations(state);
        give(state, player, 'study0');
        tell(state, 'print', '');
      }
    }
  } else if (station.kind === 'door' && input.kind === 'heave') {
    const { heave } = state;
    const near = heave.since <= BEAT_SLACK_MS || heave.since >= BEAT_MS - BEAT_SLACK_MS;
    if (near && !heave.pulls.includes(player.id)) heave.pulls.push(player.id);
  }
}

function watchStars(state, dt) {
  const { star } = state;
  star.cloudMs = Math.max(0, star.cloudMs - dt);
  if (state.jobs.star || state.phase !== 'keys') return;
  const [dial] = usersOf(state, 'dial');
  const watchers = usersOf(state, 'window');
  // Everyone remembers the last sky they saw, so one clerk alone can carry it across the hall.
  for (const watcher of watchers) if (!star.cloudMs) {
    const [gold] = skyOf(star, star.skies[star.done]);
    watcher.sketch = { beast: gold.beast, mark: gold.mark };
  }
  const both = dial?.holding && !star.cloudMs && (alone(state) || watchers.some(({ holding }) => holding));
  star.holdMs = both ? star.holdMs + dt : 0;
  if (star.holdMs < STAR_HOLD_MS) return;
  star.holdMs = 0;
  for (const player of [dial, ...watchers]) player.holding = false;
  if (star.n !== star.skies[star.done].notch) {
    star.cloudMs = CLOUD_MS;
    star.n = (star.n + 1) % NOTCHES;
    tell(state, 'wrong', '');
    return;
  }
  star.done++;
  state.stuckMs.dial = state.stuckMs.window = 0;
  if (star.done === star.skies.length) finishJob(state, dial, 'star', 'The star dial springs open. A key!');
  else tell(state, 'clue', '');
}

/** Grandmother's footsteps. He only stirs while someone is in the room with him. */
function watchHerod(state, dt) {
  const { herod } = state;
  if (state.phase !== 'study') return;
  const inside = state.players.filter(inStudy);
  if (!inside.length) { Object.assign(herod, { mood: 'asleep', ms: 3_000 }); return; }
  herod.ms -= dt;
  const [nap, awake] = state.naps[herod.waking % state.naps.length];
  if (herod.ms <= 0) {
    if (herod.mood === 'asleep') {
      // The first two wakings are slow and obvious, so everyone learns the sign.
      Object.assign(herod, { mood: 'stir', ms: herod.waking < 2 ? 1_600 : 900 });
      tell(state, 'stir', '');
    } else if (herod.mood === 'stir') {
      Object.assign(herod, { mood: 'awake', ms: awake, since: 0, costly: true });
      tell(state, 'wake', '');
    } else {
      // A small group makes more trips, so he sleeps longer after each key.
      const calm = state.great.need < 5 ? 1 + 0.2 * state.great.got : 1;
      Object.assign(herod, { mood: 'asleep', ms: nap * calm, waking: herod.waking + 1 });
      tell(state, 'sleep', '');
    }
  }
  if (herod.mood !== 'awake') return;
  herod.since += dt;
  if (herod.since < FREEZE_MS) return;
  for (const player of inside) {
    if (!player.walking) continue;
    letGo(state, player);
    Object.assign(player, { x: STUDY_DOOR.hall[0], z: STUDY_DOOR.hall[1] + 0.6, stunMs: STUN_MS, walking: false, caught: player.caught + 1 });
    if (herod.costly) state.lostMs += CAUGHT_COST_MS;
    herod.costly = false;
    tell(state, 'caught', `HEROD SAW ${player.name.toUpperCase()}!`);
  }
}

/** Most of the clerks at the door must pull together, and at least half of everyone must be there. */
function runHeave(state, dt) {
  const { heave } = state;
  if (state.phase !== 'heave') return;
  const before = heave.since;
  heave.since += dt;
  if (heave.since >= BEAT_MS) { heave.since -= BEAT_MS; heave.n++; tell(state, 'beat', ''); }
  if (!(before < BEAT_SLACK_MS && heave.since >= BEAT_SLACK_MS)) return;
  const crew = usersOf(state, 'door');
  const pulled = crew.filter(({ id }) => heave.pulls.includes(id)).length;
  heave.pulls = [];
  if (!crew.length) { heave.last = null; return; }
  const good = pulled >= Math.ceil(crew.length * 0.6) && crew.length >= Math.ceil(state.players.length / 2);
  heave.last = good ? 'good' : 'weak';
  // It slips, but never below the last quarter.
  heave.bar = good ? heave.bar + 1 : Math.max(Math.floor(heave.bar / 3) * 3, heave.bar - 1);
  if (heave.bar < BAR) return;
  Object.assign(state, { phase: 'run', openedMs: state.elapsedMs });
  closeStations(state);
  for (const player of state.players) player.stunMs = Math.min(player.stunMs, RUN_STUN_MS);
  tell(state, 'open', 'The door is open. Everybody out!');
  if (state.captain.phase === 'away') Object.assign(state.captain, { phase: 'boots', ms: BOOTS_MS + 2000 });
}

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
    letGo(state, player);
    Object.assign(player, { at: null, holding: false, ring: null, seenMs: 0, stunMs: state.openedMs === null ? STUN_MS : RUN_STUN_MS, caught: player.caught + 1, walking: false });
    // One visit costs the group once, however many people he catches.
    if (state.openedMs === null && captain.costly) state.lostMs += CAUGHT_COST_MS;
    captain.costly = false;
    tell(state, 'caught', `The captain caught ${player.name}!`);
  }
}

/** The doorway between the hall and the study carries a clerk from one floor to the other. */
function throughDoorway(player) {
  const reach = Math.abs(player.x - STUDY_DOOR.hall[0]) < 0.75;
  if (!inStudy(player) && reach && player.z < 0.5) Object.assign(player, { x: STUDY_DOOR.study[0], z: STUDY_DOOR.study[1] });
  else if (inStudy(player) && reach && player.z > -0.62) Object.assign(player, { x: STUDY_DOOR.hall[0], z: STUDY_DOOR.hall[1] });
}

function step(previous, inputs, dt = 50, { departures = [] } = {}) {
  if (previous.over) return previous;
  const state = structuredClone(previous);
  for (const { playerId } of departures) {
    const gone = state.players.find(player => player.id === playerId);
    if (gone) letGo(state, gone);
    state.players = state.players.filter(player => player !== gone);
  }
  if (!state.players.length) { state.over = true; return state; }
  if (state.stage !== 'play') {
    state.cardMs -= dt;
    // A page stays up briefly, so one eager tap cannot skip the whole story.
    const turned = state.stage !== 'end' && state.cardMs < CARD_MS - 700 && inputs.some(({ input }) => input.kind === 'act');
    if (state.cardMs > 0 && !turned) return state;
    if (state.stage === 'end') { state.over = true; return state; }
    if (state.stage === 'story') { Object.assign(state, { stage: 'play', page: null }); return state; }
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
    else if (input.kind === 'leave') Object.assign(player, { at: null, holding: false, ring: null });
    else operate(state, player, input);
  }
  for (const player of state.players) {
    if (player.item && !player.at && state.elapsedMs - player.inputAt > FORGOTTEN_MS) {
      letGo(state, player);
    }
    if (player.freeMs) player.freeMs = Math.max(0, player.freeMs - dt);
    if (player.stunMs) {
      player.stunMs = Math.max(0, player.stunMs - dt);
      if (!player.stunMs) player.freeMs = FREE_MS;
    }
    const held = Math.hypot(player.stick.x, player.stick.y) > 0.12 && state.elapsedMs - player.stickAt < STICK_TIMEOUT_MS;
    player.walking = held && !player.at && !player.stunMs && !player.out;
    if (!player.walking) continue;
    const next = moveClerk(player, player.stick, dt / 1000, inStudy(player) ? STUDY_SPEED : undefined);
    if (Math.hypot(next.x - player.x, next.z - player.z) > 0.01) player.dir = Math.atan2(next.x - player.x, next.z - player.z);
    Object.assign(player, next);
    if (player.z > 8.2) state.storeLit = true;
    if (state.phase === 'study') throughDoorway(player);
    if (state.openedMs !== null && player.z < 0.9 && player.x > DOOR.x0 && player.x < DOOR.x1) {
      Object.assign(player, { out: true, walking: false, item: null });
      state.won = true;
      tell(state, 'out', `${player.name} is out!`);
    }
  }
  watchStars(state, dt);
  watchHerod(state, dt);
  runHeave(state, dt);
  walkCaptain(state, dt);
  watch(state, dt);
  for (const { at } of state.players) {
    const kind = jobAt(state, byId.get(at));
    if (HINTS[kind]) state.stuckMs[kind] = (state.stuckMs[kind] ?? 0) + dt / usersOf(state, at).length;
  }
  const everyoneOut = state.players.every(player => player.out);
  const finished = state.openedMs === null ? nightLeft(state) <= 0 : everyoneOut || state.elapsedMs - state.openedMs >= ESCAPE_MS;
  if (finished) {
    Object.assign(state, { stage: 'end', cardMs: ENDING_MS });
    tell(state, state.won ? 'won' : 'dawn', '');
  }
  return state;
}

const nightLeft = state => Math.max(0, NIGHT_MS - state.elapsedMs - state.lostMs);

const PICK_UP = { letter: 'Pick up the letter', bag: 'Pick up the bag', key: 'Take the key', study: 'Take the key', great: 'Take the great key', box: 'Take the sealed box' };
/** The scales weigh bags first and Herod's box later. */
const jobAt = (state, station) => (station?.kind === 'scales' && state.phase === 'study' ? 'stones' : station?.kind);

function prompt(state, player) {
  const found = target(state, player);
  if (found?.item) return { label: PICK_UP[found.item.id.replace(/\d+$/, '')], id: found.item.id };
  if (found?.station) {
    const { station } = found;
    const { kind, id } = station;
    const item = player.item?.replace(/\d+$/, '');
    if ((kind === 'press' && item === 'key') || (kind === 'study' && item === 'study') || (kind === 'door' && item === 'great')) return { label: 'Fit the key', id };
    if (kind === 'press' && state.phase === 'keys') return { label: `${holes(state.keys.need - state.keys.got)}`, id, busy: true };
    if (kind === 'study') return { label: 'Locked', id, busy: true };
    if (kind === 'door' && state.phase !== 'heave') return { label: `${holes(state.great.need - state.great.got)}`, id, busy: true };
    if (kind === 'door') return { label: 'Take the rope', id };
    if (kind === 'scales' && item === 'bag') return { label: 'Add this bag', id };
    if (state.phase === 'study' && item === 'box' && kind === 'scales') return { label: 'Weigh the box', id };
    if (state.phase === 'study' && blocked(state, station, player.item)) return { label: kind === 'lamp' ? 'The lamp waits' : 'The scales wait', id, busy: true };
    if (!roomAt(state, station)) return { label: kind === 'desk' ? 'This desk is full' : `${usersOf(state, id)[0].name} is here`, id, busy: true };
    return { label: station.label, id };
  }
  return player.item && !player.at && !player.stunMs ? { label: 'Put it down', id: null } : null;
}
const holes = n => (n === 1 ? 'One empty keyhole' : `${n} empty keyholes`);

function activity(state, player) {
  const station = byId.get(player.at);
  if (!station) return null;
  const kind = jobAt(state, station);
  const { scales, archive, star, march, heave, box } = state;
  const jam = job => Math.max(0, Math.ceil((state.jammedUntil[job] - state.elapsedMs) / 1000));
  const stuck = state.stuckMs[kind] ?? 0;
  const hint = HINTS[kind] && stuck >= HINT_MS ? { hint: HINTS[kind][stuck >= HINT_MS * 2 ? 1 : 0] } : {};
  const hold = Math.round(star.holdMs / STAR_HOLD_MS * 100) / 100;
  switch (kind) {
    case 'scales': return {
      kind, put: scales.put, log: scales.log, quiet: scales.quiet, light: scales.light, jam: jam('bag'),
      gone: [...Array(BAGS).keys()].filter(n => holder(state, `bag${n}`)), ...hint,
    };
    case 'stones': return { kind, stones: STONES, put: box.put, tilt: boxTilt(box), ...hint };
    case 'archive': return { kind, scrolls: archive.scrolls.map(({ r, s, e }) => [r, s, e]), jam: jam('scroll'), ...hint };
    case 'lamp': {
      if (player.item === 'box') return { kind, text: null, signs: box.order.map(stone => STONES[stone]) };
      const n = letterNumber(player.item);
      return { kind, text: n === null ? null : archive.letters[n] };
    }
    case 'dial': return {
      kind, n: star.n, ring: star.ring, rim: star.rim, done: star.done, need: star.skies.length, hold,
      watched: alone(state) ? 2 : presence(usersOf(state, 'window')), sketch: player.sketch, ...hint,
    };
    case 'window': return {
      kind, sky: skyOf(star, star.skies[star.done]), rim: star.rim, cloud: Number(star.cloudMs > 0), done: star.done, need: star.skies.length, hold,
      turned: presence(usersOf(state, 'dial')), ...hint,
    };
    case 'abacus': return {
      kind, rods: march.rods, marks: march.marks, said: march.said,
      seen: march.marks.map(mark => Number(usersOf(state, ROADS.gate.includes(mark) ? 'gate' : 'road').length > 0)), ...hint,
    };
    case 'lookout': return { kind, place: station.id, kinds: ROADS[station.id], march: march.passing[station.id], t: state.elapsedMs % march.loop, loop: march.loop };
    case 'press': return { kind, locked: 0, mine: player.ring, ...pressView(state), ...hint };
    case 'door': return { kind: 'heave', ...heaveView(state), last: heave.last };
    default: return { kind };
  }
}

/** 0 nobody, 1 somebody there, 2 with a hand on the seal. */
const presence = clerks => (clerks.some(({ holding }) => holding) ? 2 : Number(clerks.length > 0));

function pressView(state) {
  const who = [0, 1, 2, 3].map(ring => usersOf(state, 'press').find(player => player.ring === ring)?.look ?? null);
  return { rings: state.rings, who, text: printed(state.rings) };
}
function heaveView(state) {
  const { heave } = state;
  return {
    beat: BEAT_MS - heave.since, every: BEAT_MS, bar: heave.bar, last: heave.last, n: heave.n,
    crew: usersOf(state, 'door').length, need: Math.ceil(state.players.length / 2),
  };
}

/** What floats above a clerk's head on both screens. */
function badge(state, player) {
  if (player.stunMs) return 'caught';
  const station = byId.get(player.at);
  // A raised hand shows the whole room which job needs a second pair of eyes.
  if (!alone(state) && ((station?.kind === 'dial' && !usersOf(state, 'window').length) || (station?.kind === 'window' && !usersOf(state, 'dial').length)
    || (station?.kind === 'abacus' && !usersOf(state, 'gate').length && !usersOf(state, 'road').length))) return 'help';
  return station?.kind ?? null;
}

const publicPlayer = (state, player) => ({
  look: player.look, ...(player.style ? { style: player.style } : {}), x: round2(player.x), z: round2(player.z), d: round2(player.dir),
  w: Number(player.walking), b: badge(state, player), i: player.item?.replace(/\d+$/, '') ?? null,
});
const publicItems = state => state.floor.map(({ id, x, z }) => ({ id, x: round2(x), z: round2(z) }));
const publicCaptain = ({ phase, x, z, dir }) => (phase === 'walk' ? { x: round2(x), z: round2(z), d: round2(dir) } : null);
/** The three great seals on the door: press, study and the five keys. */
const publicLocks = ({ phase }) => { const past = ['keys', 'rings', 'latch', 'study', 'heave', 'run'].indexOf(phase); return [past > 1, past > 2, past > 3].map(Number); };
/** Moving parts both screens draw in the palace. */
const publicWorks = state => ({
  phase: state.phase, study: Number(['study', 'heave', 'run'].includes(state.phase)), dial: state.star.n, rods: state.march.rods, rings: state.rings,
  press: Number(state.phase !== 'keys'), keys: [state.keys.got, state.keys.need], great: [state.great.got, state.great.need],
});

export const bethlehemDossier = {
  id: 'bethlehem-dossier', minPlayers: 1, maxPlayers: 16,
  // The night itself ends earlier. This is a backstop for the shared round clock.
  durationMs: (INTRO_CARDS + 3) * CARD_MS + NIGHT_MS + ESCAPE_MS + ENDING_MS + 5_000,
  // A camera that follows each clerk needs quicker and larger phone packets.
  phoneSnapshotMs: 50, phoneSnapshotBytes: 3_072,
  createRound, normalizeInput, step, addPlayer,
  // A saved night carries on after a restart. Raise this whenever the shape of the state changes.
  resumeVersion: 1,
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
      clues: state.clues, locks: publicLocks(state), ...publicWorks(state), open: Number(state.openedMs !== null), lit: Number(state.storeLit),
      left: Math.ceil(nightLeft(state) / 1000),
    };
  },
  projectForTv(state) {
    return {
      stage: state.stage, card: state.card, page: state.page,
      players: state.players.filter(({ out }) => !out).map(player => ({ ...publicPlayer(state, player), id: player.id, name: player.name })),
      items: publicItems(state), captain: publicCaptain(state.captain), boots: state.captain.phase === 'boots',
      escape: state.openedMs === null ? null : Math.max(0, Math.ceil((ESCAPE_MS - state.elapsedMs + state.openedMs) / 1000)),
      clues: state.clues, locks: publicLocks(state), ...publicWorks(state), open: Number(state.openedMs !== null), lit: Number(state.storeLit),
      left: Math.ceil(nightLeft(state) / 1000), night: NIGHT_MS / 1000, news: state.news, won: state.won,
      jobs: state.jobs, soldiers: state.soldiers,
      box: state.phase === 'study' && !state.box.open ? { on: Number(state.box.on), signs: state.box.read ? state.box.order.map(stone => STONES[stone]) : null } : null,
      // Only the TV shows Herod sitting up.
      herod: state.phase === 'study' ? state.herod.mood : null,
      star: state.phase === 'keys' && usersOf(state, 'dial').length ? {
        n: state.star.n, ring: state.star.ring, rim: state.star.rim, done: state.star.done, need: 3, hold: state.star.holdMs / STAR_HOLD_MS,
      } : null,
      printing: (state.phase === 'rings' && usersOf(state, 'press').length) || (state.printedMs !== null && state.elapsedMs - state.printedMs < PRINT_MS)
        ? { ...pressView(state), solved: Number(state.phase !== 'rings') } : null,
      heave: state.phase === 'heave' ? heaveView(state) : null,
      deeds: state.players.map(({ id, caught, clues, keys, out }) => ({ id, caught, clues, keys, out })),
    };
  },
};

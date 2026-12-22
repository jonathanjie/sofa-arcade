/**
 * Part two: Escape the palace. Unchain the press, print the study key, rob Herod, then lift the bar and run.
 */
import {
  CAPTAIN_ROUTES, GREAT_KEYS, HALL_HEIGHT, HALL_SPOTS, STORE_SPOTS, STUDY_DOOR, cellAt, cellSpot, floorEdge, heightAt, inStudy, throughDoorway,
} from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import {
  DASH_STUN_MS, ESCAPE_MS, JAM_MS, alone, captainFor, captainWatches, closeStations, createCaptain, freeStations, freeze, give, isCrowd, itemsOut, kindOf, letGo, loseTime, nearest,
  noise as clatter, progress, publicCaptain, roomAt, sendBack, stationOf, tell, turnPage, usersOf, walkCaptain,
} from './core.mjs';
import {
  HINTS, STONES, boxTilt, createArchive, createBox, createRings, printed, shuffle, turnRing,
} from './puzzles.mjs';
import { SHAFT_TOP, apart, createFloor, createMould, createShaft, mouldHolds, shaftStep, tileLetter } from './puzzles-new.mjs';

const FIRST_VISIT_MS = 75_000;
const BETWEEN_VISITS_MS = 65_000;
const BOOTS_MS = 5_000;
/** Time to lift the bar once before the captain comes. */
const HEAVE_REST_MS = 45_000;
/** Stones that are too heavy bang the pan down. The first few are forgiven. */
const QUIET_CLANGS = 4;
const PRINT_MS = 7_000;
/** Slow Wi-Fi gets this long to stop after Herod sits up. */
const FREEZE_MS = 350;
const BEAT_MS = 2_200;
const BEAT_SLACK_MS = 350;
/** Both screens draw the bar with this many notches, however many heaves it takes. */
const BAR_NOTCHES = 12;
const FREE_KEY = [8.6, 6.9];
/** Where a dropped study key waits after a second try begins. */
const STUDY_KEY_SPOT = [15.6, 11.2];
const PHASES = ['keys', 'rings', 'latch', 'study', 'heave', 'run'];

/** The hook takes one turn of each crank this often, and slips at the third wall it hits. */
const CRANK_MS = 150;
const BUMPS = 3;
/** Whoever has looked down the well remembers it this long at the cranks. */
const SKETCH_MS = 25_000;
/** A thread drops when its clerk is this far off the mosaic. */
const STRAY = 0.3;
const THREADS = ['red', 'blue', 'gold'];
const THREAD_REACH = 0.6;

/**
 * Each job hides an iron key, and one more lies in the hall. The press never asks for all five, so no puzzle can stop the night.
 * `JOB_OF` says which stations belong to a job, and `finishJob` ends it.
 */
const JOBS = ['scroll', 'mosaic', 'well', 'mould'];
const JOB_OF = { archive: 'scroll', lamp: 'scroll', shaft: 'well', crank: 'well', mould: 'mould' };
/** What a group of this size has to do. Shards and stones are how many lie about instead of where they belong. */
const quota = count => ({ ...(isCrowd(count) ? { keys: 4, great: 5, bar: 12, shards: 6 } : { keys: 3, great: 3, bar: 8, shards: 0 }), stones: count > 5 ? 6 : isCrowd(count) ? 3 : 0 });
const mostNow = state => quota(Math.min(state.size, state.players.length));
const noise = (state, text) => clatter(state, text, BOOTS_MS);
/** Every shard, or every stone, that someone has yet to bring back. */
const away = (state, kind) => itemsOut(state).filter(id => kindOf(id) === kind);
const gone = (state, kind) => away(state, kind).map(id => Number(id.slice(kind.length)));
const newHeave = (need, bar = 0) => ({ since: BEAT_SLACK_MS + 1, n: 0, bar, need, pulls: [], last: null });

/** Lay out the palace. `kept` is what carryOver saved from the last try. The same seed gives the same answers. */
export function create(state, random, kept) {
  const most = quota(state.size);
  const archive = createArchive(random);
  const [hall, store] = [HALL_SPOTS, STORE_SPOTS].map(spots => shuffle(spots, random));
  const letterSpots = shuffle([hall[0], ...store.slice(0, 2)], random);
  /** These things in any order, each with a spot of its own. */
  const scatter = (kind, count, spots) => {
    const order = shuffle([...Array(count).keys()], random);
    return shuffle(spots, random).slice(0, count).map(([x, z], n) => ({ id: `${kind}${order[n]}`, x, z }));
  };
  const shards = scatter('shard', 8, [...hall.slice(1), ...store.slice(2)]);
  state.phase = kept?.phase ?? 'keys';
  state.p2 = {
    archive, clues: [null, null, null], keyCount: 1,
    jobs: Object.fromEntries(JOBS.map(job => [job, false])),
    keys: { got: 0, need: most.keys }, great: { got: 0, need: most.great },
    rings: createRings(random), printedMs: null, box: createBox(random), boxHome: most.great - 1,
    herod: { mood: 'asleep', ms: 4_000, waking: 0, costly: true },
    naps: Array.from({ length: 40 }, () => [2_500 + Math.floor(random() * 2_500), 2_000 + Math.floor(random() * 1_200)]),
    floor: createFloor(random), well: { ...createShaft(random), best: 0, bumps: 0, jolt: 0, moveAt: [0, 0] }, mould: { ...createMould(random), tray: Array(6).fill(null) },
    // The weighing stones lie about once the press is free. By then the letters and shards have gone from their spots.
    stones: scatter('stone', STONES.length, [...hall, ...store]),
    heave: newHeave(most.bar), jammedUntil: { scroll: 0, mould: 0 }, storeLit: false, escaped: false,
    captain: createCaptain(FIRST_VISIT_MS),
    routes: Array.from({ length: 24 }, (_, i) => (i === 0 ? 'hall' : i === 1 ? 'store' : ['hall', 'store', 'both'][Math.floor(random() * 3)])),
    ...kept?.p2,
  };
  const { p2 } = state;
  const lay = (id, [x, z]) => state.floor.push({ id, x, z });
  if (state.phase === 'keys') {
    letterSpots.forEach((spot, n) => { if (!p2.clues[n] && !p2.jobs.scroll) lay(`letter${n}`, spot); });
    // The first clerk to walk over this one learns what the night is about.
    if (!kept?.freeKey) lay('key0', FREE_KEY);
    state.floor.push(...kept ? shards.filter(({ id }) => kept.shards.includes(id)) : shards.slice(0, most.shards));
  } else state.floor.push(...p2.stones.filter(({ id }) => kept.stones.includes(id)));
  if (state.phase === 'latch') lay('study0', STUDY_KEY_SPOT);
  if (state.phase === 'study') for (const id of kept.great) lay(id, GREAT_KEYS[id === 'box' ? p2.boxHome : Number(id.slice(5))]);
  if (kept) shrink(state);
}

/** What stays finished when dawn comes too soon. Keys found count as fitted, wherever they were left. */
export function carryOver(state) {
  const { p2, phase } = state;
  const { jobs, clues, keyCount, rings, box, boxHome, great, keys, heave, storeLit, floor, well, mould } = p2;
  const out = itemsOut(state);
  const freeKey = !state.floor.some(({ id, x, z }) => id === 'key0' && x === FREE_KEY[0] && z === FREE_KEY[1]);
  const found = out.filter(id => kindOf(id) === 'key' && (id !== 'key0' || freeKey)).length;
  return {
    phase, freeKey,
    great: out.filter(id => kindOf(id) === 'great' || id === 'box'), shards: away(state, 'shard'), stones: away(state, 'stone'),
    p2: {
      jobs, clues, keyCount, rings, box, boxHome, great, storeLit,
      keys: { ...keys, got: keys.got + found },
      heave: newHeave(heave.need), mould,
      // Only a tied thread stays, and the hook waits at the last ledge it passed.
      floor: { ...floor, lines: floor.lines.map((line, n) => (isTied(floor, n) ? line : '')) },
      well: { ...well, hook: lastLedge(well), bumps: 0 },
    },
  };
}

/** Fewer clerks never have more left to do. Runs when someone leaves, and when a try begins again. */
export function shrink(state) {
  const { keys, great, heave } = state.p2;
  const most = mostNow(state);
  sendBack(state, 'shard', most.shards);
  sendBack(state, 'stone', most.stones);
  keys.need = Math.min(keys.need, most.keys);
  great.need = Math.min(great.need, most.great);
  heave.need = Math.min(heave.need, most.bar);
  // One more heave still has to open it.
  heave.bar = Math.min(heave.bar, heave.need - 1);
  if (state.phase === 'keys' && keys.got >= keys.need) unchain(state);
  if (state.phase === 'study' && great.got >= great.need) wakePalace(state);
}

export function stationOpen(state, { kind }) {
  const { phase, openedMs, p2 } = state;
  if (kind === 'desk') return true;
  // The sealed box needs the scales, and so does any stone that is missing from them.
  if (kind === 'scales') return phase === 'study' ? !p2.box.open : ['rings', 'latch'].includes(phase) && away(state, 'stone').length > 0;
  if (kind === 'lamp' && phase === 'study') return !p2.box.open;
  if (kind === 'press') return ['keys', 'rings'].includes(phase);
  if (kind === 'study') return phase === 'latch';
  if (kind === 'door') return openedMs === null;
  if (kind === 'thread') return mosaicOpen(state);
  if (kind === 'lamp' && p2.clues.every(Boolean)) return false;
  return phase === 'keys' && p2.jobs[JOB_OF[kind]] === false;
}

/** Things are no use once their job is done, or once the press has all its keys. */
function tidy(state) {
  const { jobs, box } = state.p2;
  closeStations(state, stationOpen);
  const keys = state.phase === 'keys';
  const useful = {
    letter: keys && !jobs.scroll, thread: keys && !jobs.mosaic, shard: keys && !jobs.mould, key: keys,
    stone: ['rings', 'latch', 'study'].includes(state.phase) && !box.open,
  };
  const spent = id => useful[kindOf(id)] === false;
  state.floor = state.floor.filter(({ id }) => !spent(id));
  for (const player of state.players) if (player.item && spent(player.item)) player.item = null;
}

function finishJob(state, player, job, text) {
  const { p2 } = state;
  p2.jobs[job] = true;
  player.keys++;
  tidy(state);
  give(state, player, `key${p2.keyCount++}`);
  progress(state, 'keys');
  tell(state, 'lock', `${text} Take it to Herod’s press.`);
}

function unchain(state) {
  state.phase = 'rings';
  tidy(state);
  state.floor.push(...state.p2.stones.slice(0, mostNow(state).stones));
  tell(state, 'lock', 'The chains fall off the press.');
  turnPage(state, 'orders');
}

/** The last great key turns. Herod lights the signal fire and everyone is back in the hall. */
function wakePalace(state) {
  state.phase = 'heave';
  tidy(state);
  state.floor = state.floor.filter(({ id }) => id !== 'box' && kindOf(id) !== 'great');
  for (const player of state.players) {
    if (player.item === 'box' || kindOf(player.item) === 'great') player.item = null;
    if (inStudy(player)) Object.assign(player, { x: STUDY_DOOR.hall[0], z: STUDY_DOOR.hall[1] });
  }
  Object.assign(state.p2.captain, { phase: 'away', ms: HEAVE_REST_MS });
  tell(state, 'lock', '');
  turnPage(state, 'awake');
}

/** Stations that are only worth looking at for now. */
const blocked = ({ phase, p2 }, { kind }, item) => (kind === 'door' && phase !== 'heave') || kind === 'study' || (kind === 'press' && phase === 'keys')
  || (item !== 'box' && ((kind === 'scales' && !p2.box.on) || (kind === 'lamp' && phase === 'study')));
/** A box weighed too soon can still be carried to the lamp. */
const canLift = (state, station, item) => station.kind === 'scales' && !item && state.p2.box.on && !state.p2.box.read && roomAt(state, station);
const fits = (kind, item) => (kind === 'press' && item === 'key') || (kind === 'study' && item === 'study') || (kind === 'door' && item === 'great');

function takeRing(state, player, wanted) {
  const taken = usersOf(state, 'press').filter(other => other !== player).map(({ ring }) => ring);
  const free = [0, 1, 2, 3].filter(ring => !taken.includes(ring));
  if (wanted === undefined) player.ring = free[0] ?? null;
  else if (free.includes(wanted)) player.ring = wanted;
}

/* The mosaic. Threads are laid by walking, and only a clerk with a thread in hand marks the tiles. */

const mosaicOpen = ({ phase, p2 }) => phase === 'keys' && !p2.jobs.mosaic;
const holderOf = (state, n) => state.players.find(({ item }) => item === `thread${n}`);
/** The two pegs a thread must join. */
const pegsOf = ({ pegs }, n) => pegs.slice(n * 2, n * 2 + 2);
const isTied = (floor, n) => floor.lines[n].length > 1 && pegsOf(floor, n).includes(floor.lines[n].at(-1));
const cellOf = letter => letter.charCodeAt(0) - 97;
/** Whether another clerk could take a thread and get on with it. */
const threadFree = ({ players, p2: { floor } }) => {
  const held = THREADS.map((_, n) => players.some(({ item }) => item === `thread${n}`));
  return !held.some(Boolean) || held.some((taken, n) => !taken && !isTied(floor, n));
};

/** Every peg, and every loose end. Hands must be empty to take one. */
export function spots(state, { item }) {
  if (item || !mosaicOpen(state)) return [];
  const { floor } = state.p2;
  return THREADS.flatMap((colour, n) => [...new Set(pegsOf(floor, n) + floor.lines[n].slice(-1))]
    .map(tile => ({ id: `thread${n}`, kind: 'thread', ...cellSpot(cellOf(tile)), r: THREAD_REACH, label: `Take the ${colour} thread`, tile })));
}

/** From a loose end the thread goes on. From a peg it starts again. */
function takeThread(state, player, { id, tile }) {
  const n = Number(id.slice(6));
  const { floor } = state.p2;
  if (holderOf(state, n)) return;
  if (pegsOf(floor, n).includes(tile)) floor.lines[n] = tile;
  player.item = id;
  tell(state, 'take', '');
}

function layThread(state, player) {
  const { floor } = state.p2;
  const n = Number(player.item.slice(6));
  const cell = cellAt(player.x, player.z);
  if (floorEdge(player.x, player.z) > STRAY) { letGo(state, player); tell(state, 'drop', ''); return; }
  if (cell === null) return;
  const tile = tileLetter(cell);
  const line = floor.lines[n];
  if (line.includes(tile)) { floor.lines[n] = line.slice(0, line.indexOf(tile) + 1); return; }
  const end = pegsOf(floor, n).includes(tile);
  if (apart(cellOf(line.at(-1)), cell) !== 1 || (floor.pegs.includes(tile) && !end) || floor.lines.join('').includes(tile)) return;
  floor.lines[n] += tile;
  if (!end) return;
  player.item = null;
  if (!THREADS.every((_, other) => isTied(floor, other))) tell(state, 'fit', '');
  else if (floor.lines.join('').length === 25) finishJob(state, player, 'mosaic', `The eagle opened! ${player.name} has its key.`);
  else tell(state, 'wrong', '');
}

/* The well. */

const lastLedge = ({ best, ledges }) => (best ? ledges[best - 1] : SHAFT_TOP);
/** Which ways this clerk's crank moves the hook. While the other crank is empty, one works both. */
const axesOf = (state, { at }) => [0, 1].map(axis => at === `crank${axis}` || !usersOf(state, `crank${axis}`).length);

function turnCrank(state, player, { kind, axis, by }) {
  const { well } = state.p2;
  if (kind !== 'crank' || !axesOf(state, player)[axis] || state.elapsedMs < well.moveAt[axis]) return;
  well.moveAt[axis] = state.elapsedMs + CRANK_MS;
  const next = shaftStep(well.cells, well.hook, axis, by);
  if (next === null) {
    well.jolt++;
    if (++well.bumps < BUMPS) { tell(state, 'weigh', ''); return; }
    Object.assign(well, { bumps: 0, hook: lastLedge(well) });
    noise(state, 'CLANG! The hook slipped in the well.');
    return;
  }
  well.hook = next;
  const ledge = well.ledges.indexOf(next) + 1;
  if (ledge > well.best) { well.best = ledge; progress(state, 'well'); }
  if (next === well.key) finishJob(state, player, 'well', `${player.name} hooked a key out of the well!`); else tell(state, 'turn', '');
}

/* The mould. */

const BENCH = 6;
function mendMould(state, player, { kind, n, cell, turn }) {
  const { mould, jammedUntil } = state.p2;
  if (jammedUntil.mould > state.elapsedMs) return;
  if (kind === 'lay' && !gone(state, 'shard').includes(n)) {
    mould.tray = mould.tray.map(shard => (shard?.[0] === n ? null : shard));
    // Whatever lay there goes back to the bench.
    if (cell < BENCH) mould.tray[cell] = [n, turn];
  } else if (kind === 'pour' && mould.tray.every(Boolean)) {
    if (mouldHolds(mould.shards, mould.tray)) finishJob(state, player, 'mould', `${player.name} cast a new key!`);
    else {
      jammedUntil.mould = state.elapsedMs + JAM_MS;
      noise(state, `CRACK! ${player.name} poured into a broken mould.`);
    }
  }
}

/** Hand over what this clerk carries, if it belongs here. Returns true when that used up the press of the button. */
export function use(state, player, station) {
  const { kind } = station;
  const { p2 } = state;
  const item = kindOf(player.item);
  if (fits(kind, item)) {
    player.item = null;
    if (kind === 'press') {
      p2.keys.got++;
      progress(state, 'keys');
      if (p2.keys.got >= p2.keys.need) unchain(state); else tell(state, 'fit', '');
    } else if (kind === 'study') {
      state.phase = 'study';
      // The last great key is shut in a box.
      p2.boxHome = p2.great.need - 1;
      state.floor.push(...GREAT_KEYS.slice(0, p2.great.need).map(([x, z], n) => ({ id: n === p2.boxHome ? 'box' : `great${n}`, x, z })));
      tell(state, 'lock', '');
      turnPage(state, 'study');
    } else {
      player.keys++;
      p2.great.got++;
      progress(state, 'study');
      if (p2.great.got >= p2.great.need) wakePalace(state); else tell(state, 'fit', '');
    }
    return true;
  }
  if (kind === 'thread') { takeThread(state, player, station); return true; }
  // A shard or a stone can be handed over while someone else works there.
  if (kind === 'mould' && item === 'shard') {
    player.item = null;
    progress(state, 'mould');
    tell(state, 'fit', '');
    return false;
  }
  if (kind === 'scales' && item === 'stone') {
    player.item = null;
    progress(state, 'stones');
    tell(state, 'fit', '');
    return !p2.box.on;
  }
  if (blocked(state, station, item)) return true;
  if (kind === 'scales' && item === 'box') {
    p2.box.on = true;
    player.item = null;
    tell(state, 'fit', '');
  } else if (canLift(state, station, item)) {
    p2.box.on = false;
    player.item = 'box';
    tell(state, 'take', '');
    return true;
  }
  if (kind === 'press' && roomAt(state, station)) takeRing(state, player);
  return false;
}

const holes = n => (n === 1 ? 'One empty keyhole' : `${n} empty keyholes`);
/** What the button says here, when it isn't the station's usual line. */
export function label(state, player, station) {
  const { kind } = station;
  const { phase, p2: { keys, great } } = state;
  const item = kindOf(player.item);
  if (fits(kind, item)) return { label: 'Fit the key' };
  if (kind === 'thread') { const holder = holderOf(state, Number(station.id.slice(6))); return holder ? { label: `${holder.name} has this thread`, busy: true } : null; }
  if (kind === 'mould' && item === 'shard') return { label: 'Add this shard' };
  if (kind === 'scales' && item === 'stone') return { label: 'Add this stone' };
  if (kind === 'press' && phase === 'keys') return { label: holes(keys.need - keys.got), busy: true };
  if (kind === 'study') return { label: 'Locked', busy: true };
  if (kind === 'door') return phase === 'heave' ? { label: 'Take the rope' } : { label: holes(great.need - great.got), busy: true };
  if (kind === 'scales' && item === 'box') return { label: 'Weigh the box' };
  if (canLift(state, station, item)) return { label: 'Take the box' };
  if (blocked(state, station, item)) return { label: kind === 'lamp' ? 'The lamp waits' : 'The scales wait', busy: true };
  return null;
}

function weighBox(state, player, { kind, n, pan }) {
  const { box } = state.p2;
  if (kind !== 'put' || n >= STONES.length || box.put[n] === Number(pan > 0) || gone(state, 'stone').includes(n)) return;
  box.put[n] = Number(pan > 0);
  const tilt = boxTilt(box);
  if (tilt === 0) {
    box.open = true;
    player.keys++;
    tidy(state);
    give(state, player, `great${state.p2.boxHome}`);
    tell(state, 'lock', `${player.name} balanced the box. A great key! Take it to the great door.`);
  } else if (tilt > 0 && pan > 0) {
    if (++box.clangs > QUIET_CLANGS) noise(state, 'CLANG! The stones hit the table.');
    else tell(state, 'weigh', '');
  } else tell(state, 'drop', '');
}

/** Work the activity this clerk is at. */
export function operate(state, player, input) {
  const { kind } = stationOf(player.at) ?? {};
  const { p2 } = state;
  if (kind === 'scales') weighBox(state, player, input);
  else if (kind === 'crank') turnCrank(state, player, input);
  else if (kind === 'mould') mendMould(state, player, input);
  else if (kind === 'archive') {
    if (input.kind !== 'take' || p2.jammedUntil.scroll > state.elapsedMs) return;
    if (input.n === p2.archive.answer) finishJob(state, player, 'scroll', `${player.name} found a key rolled in the prophet Micah’s scroll!`);
    else {
      p2.jammedUntil.scroll = state.elapsedMs + JAM_MS;
      noise(state, `CRASH! ${player.name} pulled the wrong scroll.`);
    }
  } else if (kind === 'lamp') {
    if (input.kind !== 'read') return;
    const item = kindOf(player.item);
    if (item === 'box') {
      p2.box.read = true;
      player.at = null;
      player.clues++;
      progress(state, 'stones');
      tell(state, 'clue', `${player.name} found signs on the box.`);
    } else if (item === 'letter') {
      const n = Number(player.item.slice(6));
      p2.clues[n] = p2.archive.letters[n];
      Object.assign(player, { item: null, at: null });
      player.clues++;
      progress(state, 'scroll');
      tell(state, 'clue', `${player.name} read a hidden letter.`);
    }
  } else if (kind === 'press') {
    if (input.kind === 'grab') takeRing(state, player, input.ring);
    if (input.kind === 'ring' && input.by && player.ring !== null) {
      p2.rings = turnRing(p2.rings, player.ring, input.by);
      tell(state, 'turn', '');
      if (p2.rings.every(ring => ring === 0)) {
        state.phase = 'latch';
        p2.printedMs = state.elapsedMs;
        tidy(state);
        give(state, player, 'study0');
        tell(state, 'print', `${player.name} has the key to Herod’s study. Take it to his door.`);
      }
    }
  } else if (kind === 'door' && input.kind === 'heave') {
    const { since, pulls } = p2.heave;
    const onBeat = since <= BEAT_SLACK_MS || since >= BEAT_MS - BEAT_SLACK_MS;
    if (onBeat && !pulls.includes(player.id)) pulls.push(player.id);
  }
}

/** Only Herod takes his own keys back. */
function takeBack(state, player) {
  const home = player.item === 'box' ? state.p2.boxHome : kindOf(player.item) === 'great' ? Number(player.item.slice(5)) : null;
  if (home === null) return;
  const [x, z] = GREAT_KEYS[home];
  state.floor.push({ id: player.item, x, z });
  player.item = null;
}

/** Grandmother's footsteps. He only stirs while someone is in the room with him. */
function watchHerod(state, dt) {
  const { herod, naps, great } = state.p2;
  if (state.phase !== 'study') return;
  const inside = state.players.filter(inStudy);
  if (!inside.length) { Object.assign(herod, { mood: 'asleep', ms: 3_000 }); return; }
  herod.ms -= dt;
  const [nap, awake] = naps[herod.waking % naps.length];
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
      const calm = great.need < 5 ? 1 + 0.2 * great.got : 1;
      Object.assign(herod, { mood: 'asleep', ms: nap * calm, waking: herod.waking + 1 });
      tell(state, 'sleep', '');
    }
  }
  if (herod.mood !== 'awake') return;
  herod.since += dt;
  if (herod.since < FREEZE_MS) return;
  for (const player of inside) {
    if (!player.walking) continue;
    takeBack(state, player);
    freeze(state, player);
    Object.assign(player, { x: STUDY_DOOR.hall[0], z: STUDY_DOOR.hall[1] + 0.6 });
    if (herod.costly) loseTime(state);
    herod.costly = false;
    tell(state, 'caught', `HEROD SAW ${player.name.toUpperCase()}!`);
  }
}

/** Most of the clerks at the door must pull together, and at least half of everyone must be there. */
function runHeave(state, dt) {
  const { heave, captain } = state.p2;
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
  const quarter = heave.need / 4;
  if (good) progress(state, 'heave');
  // It slips, but never below the last quarter.
  heave.bar = good ? heave.bar + 1 : Math.max(Math.floor(heave.bar / quarter) * quarter, heave.bar - 1);
  if (heave.bar < heave.need) return;
  Object.assign(state, { phase: 'run', openedMs: state.elapsedMs });
  tidy(state);
  for (const player of state.players) if (player.stunMs) player.stunMs = Math.min(player.stunMs, DASH_STUN_MS);
  tell(state, 'open', 'The door is open. Everybody out!');
  if (captain.phase === 'away') Object.assign(captain, { phase: 'boots', ms: BOOTS_MS + 2_000 });
}

/** Nobody got through in time, so the bar must go up again. */
function dropDoor(state) {
  const { need } = state.p2.heave;
  Object.assign(state, { phase: 'heave', openedMs: null });
  state.p2.heave = newHeave(need, need * 0.75);
  Object.assign(state.p2.captain, { phase: 'away', ms: HEAVE_REST_MS });
  tell(state, 'noise', 'THUD! The great door dropped. Lift it again!');
}

/** Move everything that moves by itself. Returns true once this part is won. */
export function step(state, dt) {
  const { captain, routes } = state.p2;
  for (const player of usersOf(state, 'rim')) player.lookedAt = state.elapsedMs;
  watchHerod(state, dt);
  runHeave(state, dt);
  const route = CAPTAIN_ROUTES[state.openedMs === null ? routes[captain.visits % routes.length] : 'hall'];
  walkCaptain(state, dt, { route, boots: BOOTS_MS, rest: BETWEEN_VISITS_MS });
  captainWatches(state, dt);
  if (state.openedMs === null) return false;
  // Someone who got out may leave the game before the others have followed.
  state.p2.escaped ||= state.players.some(({ out }) => out);
  if (state.players.every(({ out }) => out)) return true;
  if (state.elapsedMs - state.openedMs < ESCAPE_MS) return false;
  if (state.p2.escaped) return true;
  dropDoor(state);
  return false;
}

/** After each step a clerk takes. */
export function walked(state, player) {
  if (heightAt(player.x, player.z) < HALL_HEIGHT - 0.1) state.p2.storeLit = true;
  if (state.phase === 'study') Object.assign(player, throughDoorway(player));
  if (kindOf(player.item) === 'thread') layThread(state, player);
}

/** The sealed box only becomes a puzzle once someone has carried it out of the study. */
function boxAbroad({ phase, players, floor, p2: { box } }) {
  if (phase !== 'study' || box.open) return false;
  return box.on || players.some(player => player.item === 'box' && !inStudy(player)) || floor.some(item => item.id === 'box' && !inStudy(item));
}

/** Whether anything is left to steal from Herod. */
const studyHolds = ({ floor }) => floor.some(item => (kindOf(item.id) === 'great' || item.id === 'box') && inStudy(item));

/** Every open goal, and whether anyone is working on it. */
export function goals(state) {
  const { phase, players, p2: { jobs } } = state;
  const at = (...ids) => ids.some(id => usersOf(state, id).length);
  const carried = (...kinds) => players.some(({ item }) => kinds.includes(kindOf(item)));
  if (phase === 'keys') {
    const work = {
      scroll: at('archive', 'lamp') || carried('letter'), mosaic: carried('thread'), well: at('rim', 'crank0', 'crank1'), mould: at('kiln') || carried('shard'),
    };
    const open = Object.entries(work).filter(([job]) => !jobs[job]);
    return { keys: carried('key') || open.some(([, busy]) => busy), ...Object.fromEntries(open) };
  }
  if (phase === 'rings') return { rings: at('press') };
  if (phase === 'latch') return { latch: carried('study') };
  if (phase === 'study') return { study: carried('great') || players.some(inStudy), ...(boxAbroad(state) ? { stones: at('scales', 'lamp') || carried('box') } : {}) };
  return phase === 'heave' ? { heave: at('door') } : {};
}

const GOAL_OF_ITEM = { letter: 'scroll', thread: 'mosaic', shard: 'mould', study: 'latch', great: 'study', box: 'stones' };
/** The goal this clerk is on: where they are, else what they carry, else the phase. Some places and some moments have their own words. */
export function goalOf(state, player) {
  const kind = stationOf(player.at)?.kind;
  const item = kindOf(player.item);
  if (kind === 'press') return ['rings'];
  if (kind === 'door') return ['heave'];
  if (kind === 'scales' || (kind === 'lamp' && state.phase === 'study')) return ['stones'];
  if (JOB_OF[kind] === 'well' && alone(state)) return ['well', HINTS.wellAlone];
  if (JOB_OF[kind]) return [JOB_OF[kind]];
  if (item === 'stone' && boxAbroad(state)) return ['stones'];
  if (state.phase === 'study' && item !== 'box' && !inStudy(player)) {
    if (item === 'great') return ['study', HINTS.great];
    // Herod has nothing left, so nobody should be sent back in to him.
    if (!studyHolds(state)) return boxAbroad(state) ? ['stones'] : ['study', HINTS.great];
  }
  return [GOAL_OF_ITEM[item] ?? state.phase];
}

const JOB_PLACES = ['archive', 'lamp', 'rim', 'crank0', 'crank1', 'kiln'];
/** The places that matter now. */
export function places(state) {
  const { phase, p2: { box } } = state;
  if (phase === 'keys') return [...JOB_PLACES.filter(id => stationOpen(state, stationOf(id))), ...(mosaicOpen(state) ? ['mosaic'] : []), 'press'];
  const stones = away(state, 'stone').length ? ['scales'] : [];
  if (phase === 'rings') return ['press', ...stones];
  if (phase === 'latch') return ['study', ...stones];
  if (phase === 'study') return [...(studyHolds(state) ? ['study'] : []), 'door', ...(boxAbroad(state) ? [...(box.read ? [] : ['lamp']), 'scales'] : stones)];
  return ['door'];
}

const BELONGS = { key: 'press', letter: 'lamp', shard: 'kiln', stone: 'scales', study: 'study', great: 'door' };
/** Where this clerk should head: a station's id or a spot. Someone in the study is shown its doorway first. */
export function aim(state, player) {
  const { phase, floor, p2: { box, clues } } = state;
  const spot = item => [item.x, item.z];
  const headFor = choice => choice && (stationOf(choice.id) ? choice.id : spot(choice));
  const loose = (...kinds) => floor.filter(({ id }) => kinds.includes(kindOf(id)));
  const item = kindOf(player.item);
  const inside = inStudy(player);
  if (item) return inside ? STUDY_DOOR.study : item === 'box' ? (box.read ? 'scales' : 'lamp') : BELONGS[item] ?? null;
  if (phase === 'keys') {
    // The lamp and the press are no use with empty hands, nor is the shelf until all three letters are read, nor the kiln while shards lie about.
    const useful = id => id !== 'lamp' && (id !== 'archive' || clues.every(Boolean)) && (id !== 'kiln' || !loose('shard').length);
    return headFor(nearest(player, [
      ...freeStations(state, JOB_PLACES.filter(useful), stationOpen), ...(mosaicOpen(state) && threadFree(state) ? [stationOf('mosaic')] : []), ...loose('key', 'letter', 'shard'),
    ]));
  }
  if (phase === 'rings') return headFor(nearest(player, [...freeStations(state, ['press'], stationOpen), ...loose('stone')]));
  if (phase === 'latch') return headFor(loose('study')[0] ?? nearest(player, loose('stone')) ?? stationOf('study'));
  if (phase === 'study') {
    const [here, there] = [true, false].map(side => loose('great', 'box', 'stone').filter(thing => inStudy(thing) === side));
    if (inside) return here.length ? spot(nearest(player, here)) : STUDY_DOOR.study;
    if (there.length) return spot(nearest(player, there));
    if (box.on && !box.open && roomAt(state, stationOf('scales'))) return 'scales';
    return here.length ? 'study' : 'door';
  }
  return 'door';
}

function activity(state, player) {
  const station = stationOf(player.at);
  if (!station) return null;
  const { kind } = station;
  const { archive, box, jammedUntil, well, mould } = state.p2;
  const jam = job => Math.max(0, Math.ceil((jammedUntil[job] - state.elapsedMs) / 1000));
  switch (kind) {
    case 'scales': return { kind: 'stones', stones: STONES, put: box.put, gone: gone(state, 'stone'), tilt: boxTilt(box) };
    case 'shaft': return { kind, ...shaftView(well), bumps: well.bumps, crew: [0, 1].map(axis => usersOf(state, `crank${axis}`).length) };
    // Nobody at a crank sees the shaft. Whoever has just looked down it still remembers.
    case 'crank': return {
      kind, axes: axesOf(state, player).map(Number), bumps: well.bumps, jolt: well.jolt, watched: Number(usersOf(state, 'rim').length > 0),
      sketch: player.lookedAt && state.elapsedMs - player.lookedAt < SKETCH_MS ? shaftView(well) : null,
    };
    case 'mould': return { kind, shards: mould.shards, gone: gone(state, 'shard'), tray: mould.tray, jam: jam('mould') };
    case 'archive': return { kind, scrolls: archive.scrolls.map(({ r, s, e }) => [r, s, e]), jam: jam('scroll') };
    case 'lamp': {
      if (player.item === 'box') return { kind, text: null, signs: box.order.map(stone => STONES[stone]) };
      return { kind, text: kindOf(player.item) === 'letter' ? archive.letters[Number(player.item.slice(6))] : null };
    }
    case 'press': return { kind, locked: 0, mine: player.ring, ...pressView(state) };
    case 'door': return { kind: 'heave', ...heaveView(state) };
    default: return { kind };
  }
}

const shaftView = ({ cells, hook, key, ledges }) => ({ cells, hook, key, ledges });

/** A raised hand shows the whole room that the well needs a second pair of hands, or of eyes. */
export function help(state, { kind }) {
  const empty = (...ids) => ids.every(id => !usersOf(state, id).length);
  return !alone(state) && ((kind === 'shaft' && empty('crank0', 'crank1')) || (kind === 'crank' && empty('rim')));
}

function pressView(state) {
  const { rings } = state.p2;
  const who = [0, 1, 2, 3].map(ring => usersOf(state, 'press').find(player => player.ring === ring)?.look ?? null);
  return { rings, who, text: printed(rings) };
}

function heaveView(state) {
  const { heave } = state.p2;
  return {
    beat: BEAT_MS - heave.since, every: BEAT_MS, bar: Math.round(heave.bar / heave.need * BAR_NOTCHES), last: heave.last, n: heave.n,
    crew: usersOf(state, 'door').length, need: Math.ceil(state.players.length / 2),
  };
}

/** What a phone needs to know about this part, or the TV when there is no `player`. */
export function project(state, player) {
  const { phase, p2 } = state;
  const { captain, box, herod } = p2;
  const past = PHASES.indexOf(phase);
  const shared = {
    // The three great seals on the door: press, study and the great keys.
    clues: p2.clues, locks: [past > 1, past > 2, past > 3].map(Number),
    study: Number(past > 2), rings: p2.rings, press: Number(past > 0), lit: Number(p2.storeLit),
    keys: [p2.keys.got, p2.keys.need], great: [p2.great.got, p2.great.need],
    // Threads lie on the floor for everyone to see, with the look of whoever holds each one.
    floor: mosaicOpen(state) ? { p: p2.floor.pegs, l: p2.floor.lines, h: THREADS.map((_, n) => holderOf(state, n)?.look ?? null) } : null,
    eagle: Number(p2.jobs.mosaic), well: { depth: p2.jobs.well ? 0 : Math.floor(p2.well.hook / 7) },
    kiln: stationOpen(state, stationOf('kiln')) ? p2.mould.shards.length - away(state, 'shard').length : null,
  };
  if (player) return { ...shared, act: activity(state, player), captain: captainFor(captain, player), boots: Number(captain.phase !== 'away') };
  return {
    ...shared, captain: publicCaptain(captain), boots: captain.phase === 'boots', jobs: p2.jobs,
    box: phase === 'study' && !box.open ? { on: Number(box.on), signs: box.read ? box.order.map(stone => STONES[stone]) : null } : null,
    // Only the TV shows Herod sitting up.
    herod: phase === 'study' ? herod.mood : null,
    printing: (phase === 'rings' && usersOf(state, 'press').length) || (p2.printedMs !== null && state.elapsedMs - p2.printedMs < PRINT_MS)
      ? { ...pressView(state), solved: Number(phase !== 'rings') } : null,
    heave: phase === 'heave' ? heaveView(state) : null,
  };
}

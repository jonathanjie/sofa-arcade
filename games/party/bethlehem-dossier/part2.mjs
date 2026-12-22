/**
 * Part two: Escape the palace. Unchain the press, print the study key, rob Herod, then lift the bar and run.
 * The star, the soldiers and the bags are played here until part one has them.
 */
import {
  CAPTAIN_ROUTES, GREAT_KEYS, HALL_HEIGHT, HALL_SPOTS, STORE_SPOTS, STUDY_DOOR, heightAt, inStudy, throughDoorway,
} from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import {
  DASH_STUN_MS, ESCAPE_MS, alone, captainFor, closeStations, createCaptain, freeze, give, isCrowd, kindOf, loseTime, nearest, noise as clatter, progress, publicCaptain, roomAt,
  stationOf, tell, turnPage, usersOf, walkCaptain, watch,
} from './core.mjs';
import {
  HINTS, NOTCHES, ROADS, STONES, boxTilt, createArchive, createBox, createMarch, createRings, createStar, printed, shuffle, skyOf, turnRing,
} from './puzzles.mjs';

const FIRST_VISIT_MS = 75_000;
const BETWEEN_VISITS_MS = 65_000;
const BOOTS_MS = 5_000;
/** Time to lift the bar once before the captain comes. */
const HEAVE_REST_MS = 45_000;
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
/** Both screens draw the bar with this many notches, however many heaves it takes. */
const BAR_NOTCHES = 12;
export const BAGS = 9;
/** With three or more clerks, six of the nine bags lie about the palace. */
const BAG_SPOTS = [[8.6, 6.9], [23, 2], [1.2, 5.4], [19.2, 15.2], [9, 11.4], [15.6, 12], [16.6, 6.9], [3, 9.2]];
const FREE_KEY = [11.6, 4.6];
/** Where a dropped study key waits after a second try begins. */
const STUDY_KEY_SPOT = [15.6, 11.2];
const PHASES = ['keys', 'rings', 'latch', 'study', 'heave', 'run'];

const quota = count => (isCrowd(count) ? { keys: 4, great: 5, bar: 12 } : { keys: 3, great: 3, bar: 8 });
const noise = (state, text) => clatter(state, text, BOOTS_MS);
const newHeave = (need, bar = 0) => ({ since: BEAT_SLACK_MS + 1, n: 0, bar, need, pulls: [], last: null });
const itemsOut = state => [...state.floor.map(({ id }) => id), ...state.players.flatMap(({ item }) => item ?? [])];
const isOut = (state, item) => itemsOut(state).includes(item);

/** Lay out the palace. `kept` is what carryOver saved from the last try. The same seed gives the same answers. */
export function create(state, random, kept) {
  const most = quota(state.size);
  const crowd = isCrowd(state.size);
  const archive = createArchive(random);
  const bagSpots = shuffle(BAG_SPOTS, random);
  const scattered = shuffle([...Array(BAGS).keys()], random).slice(0, 6);
  const letterSpots = shuffle([shuffle(HALL_SPOTS, random)[0], ...shuffle(STORE_SPOTS, random).slice(0, 2)], random);
  state.phase = kept?.phase ?? 'keys';
  state.p2 = {
    archive, clues: [null, null, null], keyCount: 1,
    jobs: { star: false, bag: false, scroll: false, soldiers: !crowd }, soldiers: crowd,
    keys: { got: 0, need: most.keys }, great: { got: 0, need: most.great },
    star: { ...createStar(random), done: 0, holdMs: 0, cloudMs: 0 },
    march: { ...createMarch(random), rods: [0, 0, 0], said: null, wrong: 0 },
    scales: { heavy: Math.floor(random() * BAGS), light: [], put: Array(BAGS).fill(0), log: [], quiet: QUIET_WEIGHINGS },
    rings: createRings(random), printedMs: null, box: createBox(random), boxHome: most.great - 1,
    herod: { mood: 'asleep', ms: 4_000, waking: 0, costly: true },
    naps: Array.from({ length: 40 }, () => [2_500 + Math.floor(random() * 2_500), 2_000 + Math.floor(random() * 1_200)]),
    heave: newHeave(most.bar), jammedUntil: { bag: 0, scroll: 0 }, storeLit: false,
    captain: createCaptain(FIRST_VISIT_MS),
    routes: Array.from({ length: 24 }, (_, i) => (i === 0 ? 'hall' : i === 1 ? 'store' : ['hall', 'store', 'both'][Math.floor(random() * 3)])),
    ...kept?.p2,
  };
  const { p2 } = state;
  const lay = (id, [x, z]) => state.floor.push({ id, x, z });
  if (state.phase === 'keys') {
    letterSpots.forEach((spot, n) => { if (!p2.clues[n] && !p2.jobs.scroll) lay(`letter${n}`, spot); });
    const bags = kept ? kept.bags : crowd ? scattered : [];
    if (!p2.jobs.bag) for (const n of bags) lay(`bag${n}`, bagSpots[scattered.indexOf(n)]);
    // The first clerk to walk over this one learns what the night is about.
    if (!kept?.freeKey) lay('key0', FREE_KEY);
  }
  if (state.phase === 'latch') lay('study0', STUDY_KEY_SPOT);
  if (state.phase === 'study') for (const id of kept.great) lay(id, GREAT_KEYS[id === 'box' ? p2.boxHome : Number(id.slice(5))]);
  if (kept) shrink(state);
}

/** What stays finished when dawn comes too soon. Keys found count as fitted, wherever they were left. */
export function carryOver(state) {
  const { p2, phase } = state;
  const { jobs, clues, keyCount, soldiers, star, scales, rings, box, boxHome, great, keys, heave, storeLit } = p2;
  const out = itemsOut(state);
  const freeKey = !state.floor.some(({ id, x, z }) => id === 'key0' && x === FREE_KEY[0] && z === FREE_KEY[1]);
  const found = out.filter(id => kindOf(id) === 'key' && (id !== 'key0' || freeKey)).length;
  return {
    phase, freeKey,
    bags: out.filter(id => kindOf(id) === 'bag').map(id => Number(id.slice(3))),
    great: out.filter(id => kindOf(id) === 'great' || id === 'box'),
    p2: {
      jobs, clues, keyCount, soldiers, rings, box, boxHome, great, storeLit,
      keys: { ...keys, got: keys.got + found },
      star: { ...star, holdMs: 0, cloudMs: 0 },
      scales: { ...scales, quiet: QUIET_WEIGHINGS },
      heave: newHeave(heave.need),
    },
  };
}

/** Fewer clerks never have more left to do. Runs when someone leaves, and when a try begins again. */
export function shrink(state) {
  const { keys, great, heave } = state.p2;
  const most = quota(Math.min(state.size, state.players.length));
  keys.need = Math.min(keys.need, most.keys);
  great.need = Math.min(great.need, most.great);
  heave.need = Math.min(heave.need, most.bar);
  // One more heave still has to open it.
  heave.bar = Math.min(heave.bar, heave.need - 1);
  if (state.phase === 'keys' && keys.got >= keys.need) unchain(state);
  if (state.phase === 'study' && great.got >= great.need) wakePalace(state);
}

const JOB_OF = { dial: 'star', window: 'star', abacus: 'soldiers', lookout: 'soldiers', scales: 'bag', archive: 'scroll', lamp: 'scroll' };
export function stationOpen({ phase, openedMs, p2 }, { kind }) {
  if (phase === 'study' && (kind === 'scales' || kind === 'lamp')) return !p2.box.open;
  if (kind === 'desk') return true;
  if (kind === 'press') return ['keys', 'rings'].includes(phase);
  if (kind === 'study') return phase === 'latch';
  if (kind === 'door') return openedMs === null;
  if (kind === 'lamp' && p2.clues.every(Boolean)) return false;
  return phase === 'keys' && !p2.jobs[JOB_OF[kind]];
}

/** Bags and letters are no use once their job is done, or once the press has all its keys. */
function tidy(state) {
  const { jobs } = state.p2;
  closeStations(state, stationOpen);
  const keys = state.phase === 'keys';
  const useful = { bag: keys && !jobs.bag, letter: keys && !jobs.scroll, key: keys };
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
  tell(state, 'lock', text);
}

function unchain(state) {
  state.phase = 'rings';
  tidy(state);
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
  || (phase === 'study' && item !== 'box' && ((kind === 'scales' && !p2.box.on) || kind === 'lamp'));
/** A box weighed too soon can still be carried to the lamp. */
const canLift = (state, station, item) => station.kind === 'scales' && !item && state.p2.box.on && !state.p2.box.read && roomAt(state, station);
const fits = (kind, item) => (kind === 'press' && item === 'key') || (kind === 'study' && item === 'study') || (kind === 'door' && item === 'great');

function takeRing(state, player, wanted) {
  const taken = usersOf(state, 'press').filter(other => other !== player).map(({ ring }) => ring);
  const free = [0, 1, 2, 3].filter(ring => !taken.includes(ring));
  if (wanted === undefined) player.ring = free[0] ?? null;
  else if (free.includes(wanted)) player.ring = wanted;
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
  // A bag can be handed over while someone else works the scales.
  if (kind === 'scales' && item === 'bag') {
    p2.scales.put[Number(player.item.slice(3))] = 0;
    player.item = null;
    tell(state, 'drop', '');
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
  if (kind === 'press' && phase === 'keys') return { label: holes(keys.need - keys.got), busy: true };
  if (kind === 'study') return { label: 'Locked', busy: true };
  if (kind === 'door') return phase === 'heave' ? { label: 'Take the rope' } : { label: holes(great.need - great.got), busy: true };
  if (kind === 'scales' && item === 'bag') return { label: 'Add this bag' };
  if (kind === 'scales' && item === 'box') return { label: 'Weigh the box' };
  if (canLift(state, station, item)) return { label: 'Take the box' };
  if (blocked(state, station, item)) return { label: kind === 'lamp' ? 'The lamp waits' : 'The scales wait', busy: true };
  return null;
}

/** Bags the scales have already proved light. */
function proven({ log, light }) {
  const { left, right, tilt } = log.at(-1);
  const could = n => (tilt === 0 ? !left.includes(n) && !right.includes(n) : (tilt < 0 ? left : right).includes(n));
  return [...Array(BAGS).keys()].filter(n => light.includes(n) || !could(n));
}

function weighBox(state, player, { kind, n, pan }) {
  const { box } = state.p2;
  if (kind !== 'put' || n >= STONES.length || box.put[n] === Number(pan > 0)) return;
  box.put[n] = Number(pan > 0);
  const tilt = boxTilt(box);
  if (tilt === 0) {
    box.open = true;
    player.keys++;
    tidy(state);
    give(state, player, `great${state.p2.boxHome}`);
    tell(state, 'lock', `${player.name} balanced the box. A great key!`);
  } else if (tilt > 0 && pan > 0) {
    if (++box.clangs > QUIET_CLANGS) noise(state, 'CLANG! The stones hit the table.');
    else tell(state, 'weigh', '');
  } else tell(state, 'drop', '');
}

function weighBags(state, player, input) {
  const { scales, jammedUntil } = state.p2;
  if (input.kind === 'put' && !isOut(state, `bag${input.n}`)) scales.put[input.n] = input.pan;
  if (input.kind === 'take' && input.n < BAGS && !isOut(state, `bag${input.n}`) && jammedUntil.bag <= state.elapsedMs) {
    if (input.n === scales.heavy) finishJob(state, player, 'bag', `${player.name} cut open the heavy bag. A key!`);
    else {
      jammedUntil.bag = state.elapsedMs + JAM_MS;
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
    if (pans[0].length === pans[1].length) { scales.light = proven(scales); progress(state, 'bag'); }
    if (scales.quiet > 0) { scales.quiet--; tell(state, 'weigh', ''); } else noise(state, 'SCREECH! The scales need a rest.');
  }
}

/** Work the activity this clerk is at. */
export function operate(state, player, input) {
  const { kind } = stationOf(player.at) ?? {};
  const { p2 } = state;
  if (kind === 'scales' && state.phase === 'study') weighBox(state, player, input);
  else if (kind === 'scales') weighBags(state, player, input);
  else if (kind === 'archive') {
    if (input.kind !== 'take' || p2.jammedUntil.scroll > state.elapsedMs) return;
    if (input.n === p2.archive.answer) finishJob(state, player, 'scroll', `${player.name} found a key rolled in a scroll!`);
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
  } else if (kind === 'dial' || kind === 'window') {
    if (input.kind === 'hold') player.holding = input.on;
    // The dial is locked while a hand is on its seal.
    if (input.kind === 'turn' && kind === 'dial' && !player.holding) p2.star.n = input.n;
  } else if (kind === 'abacus') {
    const { march } = p2;
    if (input.kind === 'bead') { march.rods[input.rod] = input.n; march.said = null; }
    if (input.kind === 'pull' && march.said === null) {
      march.said = march.rods.filter((n, rod) => n === march.counts[rod]).length;
      if (march.said === 3) finishJob(state, player, 'soldiers', `${player.name} set the abacus. A key!`);
      else if (++march.wrong > 1) noise(state, 'CLUNK! The abacus jams.');
      else tell(state, 'weigh', '');
    }
  } else if (kind === 'press') {
    if (input.kind === 'grab') takeRing(state, player, input.ring);
    if (input.kind === 'ring' && player.ring !== null) {
      p2.rings = turnRing(p2.rings, player.ring, input.by);
      tell(state, 'turn', '');
      if (p2.rings.every(ring => ring === 0)) {
        state.phase = 'latch';
        p2.printedMs = state.elapsedMs;
        tidy(state);
        give(state, player, 'study0');
        tell(state, 'print', '');
      }
    }
  } else if (kind === 'door' && input.kind === 'heave') {
    const { since, pulls } = p2.heave;
    const onBeat = since <= BEAT_SLACK_MS || since >= BEAT_MS - BEAT_SLACK_MS;
    if (onBeat && !pulls.includes(player.id)) pulls.push(player.id);
  }
}

function watchStars(state, dt) {
  const { star, jobs } = state.p2;
  star.cloudMs = Math.max(0, star.cloudMs - dt);
  if (jobs.star || state.phase !== 'keys') return;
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
  progress(state, 'star');
  if (star.done === star.skies.length) finishJob(state, dial, 'star', 'The star dial springs open. A key!');
  else tell(state, 'clue', '');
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
  const { captain, scales, routes } = state.p2;
  watchStars(state, dt);
  watchHerod(state, dt);
  runHeave(state, dt);
  const route = CAPTAIN_ROUTES[state.openedMs === null ? routes[captain.visits % routes.length] : 'hall'];
  if (walkCaptain(state, dt, { route, boots: BOOTS_MS, rest: BETWEEN_VISITS_MS })) scales.quiet = QUIET_WEIGHINGS;
  for (const player of watch(state, dt, captain.phase === 'walk' ? [captain] : [])) {
    // One visit costs the group once, however many people he catches.
    if (captain.costly) loseTime(state);
    captain.costly = false;
    tell(state, 'caught', `The captain caught ${player.name}!`);
  }
  if (state.openedMs === null) return false;
  if (state.players.every(({ out }) => out)) return true;
  if (state.elapsedMs - state.openedMs < ESCAPE_MS) return false;
  if (state.players.some(({ out }) => out)) return true;
  dropDoor(state);
  return false;
}

/** After each step a clerk takes. */
export function walked(state, player) {
  if (heightAt(player.x, player.z) < HALL_HEIGHT - 0.1) state.p2.storeLit = true;
  if (state.phase === 'study') Object.assign(player, throughDoorway(player));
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
      star: at('dial', 'window'), bag: at('scales') || carried('bag'),
      scroll: at('archive', 'lamp') || carried('letter'), soldiers: at('abacus', 'gate', 'road'),
    };
    const open = Object.entries(work).filter(([job]) => !jobs[job]);
    return { keys: carried('key') || open.some(([, busy]) => busy), ...Object.fromEntries(open) };
  }
  if (phase === 'rings') return { rings: at('press') };
  if (phase === 'latch') return { latch: carried('study') };
  if (phase === 'study') return { study: carried('great') || players.some(inStudy), ...(boxAbroad(state) ? { stones: at('scales', 'lamp') || carried('box') } : {}) };
  return phase === 'heave' ? { heave: at('door') } : {};
}

const GOAL_OF_ITEM = { letter: 'scroll', bag: 'bag', study: 'latch', great: 'study', box: 'stones' };
/** The goal this clerk is on: where they are, else what they carry, else the phase. Some places and some moments have their own words. */
export function goalOf(state, player) {
  const kind = stationOf(player.at)?.kind;
  const item = kindOf(player.item);
  if (JOB_OF[kind] === 'star' && alone(state)) return ['star', HINTS.starAlone];
  if (kind === 'window') return ['star', HINTS.window];
  if (kind === 'press') return ['rings'];
  if (kind === 'door') return ['heave'];
  if (JOB_OF[kind]) return [state.phase === 'study' ? 'stones' : JOB_OF[kind]];
  if (state.phase === 'study' && item !== 'box' && !inStudy(player)) {
    if (item === 'great') return ['study', HINTS.great];
    // Herod has nothing left, so nobody should be sent back in to him.
    if (!studyHolds(state)) return boxAbroad(state) ? ['stones'] : ['study', HINTS.great];
  }
  return [GOAL_OF_ITEM[item] ?? state.phase];
}

const JOB_PLACES = ['archive', 'lamp', 'dial', 'window', 'abacus', 'scales', 'gate', 'road'];
/** The places that matter now. */
export function places(state) {
  const { phase, p2: { box } } = state;
  if (phase === 'keys') return [...JOB_PLACES.filter(id => stationOpen(state, stationOf(id))), 'press'];
  if (phase === 'rings') return ['press'];
  if (phase === 'latch') return ['study'];
  if (phase === 'study') return [...(studyHolds(state) ? ['study'] : []), 'door', ...(boxAbroad(state) ? [...(box.read ? [] : ['lamp']), 'scales'] : [])];
  return ['door'];
}

const BELONGS = { key: 'press', letter: 'lamp', bag: 'scales', study: 'study', great: 'door' };
/** Where this clerk should head: a station's id or a spot. Someone in the study is shown its doorway first. */
export function aim(state, player) {
  const { phase, floor, p2: { box, clues } } = state;
  const spot = item => [item.x, item.z];
  const loose = (...kinds) => floor.filter(({ id }) => kinds.includes(kindOf(id)));
  const item = kindOf(player.item);
  const inside = inStudy(player);
  if (item) return inside ? STUDY_DOOR.study : item === 'box' ? (box.read ? 'scales' : 'lamp') : BELONGS[item];
  if (phase === 'keys') {
    // The lamp and the press are no use with empty hands, nor is the shelf until all three letters are read.
    const useful = id => id !== 'lamp' && (id !== 'archive' || clues.every(Boolean));
    const jobs = JOB_PLACES.filter(useful).map(stationOf).filter(station => stationOpen(state, station) && roomAt(state, station));
    const choice = nearest(player, [...jobs, ...loose('key', 'letter')]) ?? nearest(player, loose('bag'));
    return choice && (stationOf(choice.id) ? choice.id : spot(choice));
  }
  if (phase === 'rings') return roomAt(state, stationOf('press')) ? 'press' : null;
  if (phase === 'latch') return loose('study').map(spot)[0] ?? 'study';
  if (phase === 'study') {
    const [here, there] = [true, false].map(side => loose('great', 'box').filter(thing => inStudy(thing) === side));
    if (inside) return here.length ? spot(nearest(player, here)) : STUDY_DOOR.study;
    if (there.length) return spot(nearest(player, there));
    if (box.on && !box.open && roomAt(state, stationOf('scales'))) return 'scales';
    return here.length ? 'study' : 'door';
  }
  return 'door';
}

/** 0 nobody, 1 somebody there, 2 with a hand on the seal. */
const presence = clerks => (clerks.some(({ holding }) => holding) ? 2 : Number(clerks.length > 0));

function activity(state, player) {
  const station = stationOf(player.at);
  if (!station) return null;
  const { kind } = station;
  const { scales, archive, star, march, box, jammedUntil } = state.p2;
  const jam = job => Math.max(0, Math.ceil((jammedUntil[job] - state.elapsedMs) / 1000));
  const hold = Math.round(star.holdMs / STAR_HOLD_MS * 100) / 100;
  switch (kind) {
    case 'scales': return state.phase === 'study' ? { kind: 'stones', stones: STONES, put: box.put, tilt: boxTilt(box) } : {
      kind, put: scales.put, log: scales.log, quiet: scales.quiet, light: scales.light, jam: jam('bag'),
      gone: [...Array(BAGS).keys()].filter(n => isOut(state, `bag${n}`)),
    };
    case 'archive': return { kind, scrolls: archive.scrolls.map(({ r, s, e }) => [r, s, e]), jam: jam('scroll') };
    case 'lamp': {
      if (player.item === 'box') return { kind, text: null, signs: box.order.map(stone => STONES[stone]) };
      return { kind, text: kindOf(player.item) === 'letter' ? archive.letters[Number(player.item.slice(6))] : null };
    }
    case 'dial': return {
      kind, n: star.n, ring: star.ring, rim: star.rim, done: star.done, need: star.skies.length, hold,
      watched: alone(state) ? 2 : presence(usersOf(state, 'window')), sketch: player.sketch,
    };
    case 'window': return {
      kind, sky: skyOf(star, star.skies[star.done]), rim: star.rim, cloud: Number(star.cloudMs > 0), done: star.done, need: star.skies.length, hold,
      turned: presence(usersOf(state, 'dial')),
    };
    case 'abacus': return {
      kind, rods: march.rods, marks: march.marks, said: march.said,
      seen: march.marks.map(mark => Number(usersOf(state, ROADS.gate.includes(mark) ? 'gate' : 'road').length > 0)),
    };
    case 'lookout': return { kind, place: station.id, kinds: ROADS[station.id], march: march.passing[station.id], t: state.elapsedMs % march.loop, loop: march.loop };
    case 'press': return { kind, locked: 0, mine: player.ring, ...pressView(state) };
    case 'door': return { kind: 'heave', ...heaveView(state) };
    default: return { kind };
  }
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

/** A raised hand shows the whole room which job needs a second pair of eyes. */
export function help(state, { kind }) {
  const empty = (...ids) => ids.every(id => !usersOf(state, id).length);
  return !alone(state) && ((kind === 'dial' && empty('window')) || (kind === 'window' && empty('dial')) || (kind === 'abacus' && empty('gate', 'road')));
}

/** What a phone needs to know about this part, or the TV when there is no `player`. */
export function project(state, player) {
  const { phase, p2 } = state;
  const { captain, star, box, herod } = p2;
  const past = PHASES.indexOf(phase);
  const shared = {
    // The three great seals on the door: press, study and the great keys.
    clues: p2.clues, locks: [past > 1, past > 2, past > 3].map(Number),
    study: Number(past > 2), dial: star.n, rods: p2.march.rods, rings: p2.rings, press: Number(past > 0), lit: Number(p2.storeLit),
    keys: [p2.keys.got, p2.keys.need], great: [p2.great.got, p2.great.need],
  };
  if (player) return { ...shared, act: activity(state, player), captain: captainFor(captain, player), boots: Number(captain.phase !== 'away') };
  return {
    ...shared, captain: publicCaptain(captain), boots: captain.phase === 'boots', jobs: p2.jobs, soldiers: p2.soldiers,
    box: phase === 'study' && !box.open ? { on: Number(box.on), signs: box.read ? box.order.map(stone => STONES[stone]) : null } : null,
    // Only the TV shows Herod sitting up.
    herod: phase === 'study' ? herod.mood : null,
    star: phase === 'keys' && usersOf(state, 'dial').length ? {
      n: star.n, ring: star.ring, rim: star.rim, done: star.done, need: star.skies.length, hold: star.holdMs / STAR_HOLD_MS,
    } : null,
    printing: (phase === 'rings' && usersOf(state, 'press').length) || (p2.printedMs !== null && state.elapsedMs - p2.printedMs < PRINT_MS)
      ? { ...pressView(state), solved: Number(phase !== 'rings') } : null,
    heave: phase === 'heave' ? heaveView(state) : null,
  };
}

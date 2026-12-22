/** Part one: Serve Herod. Read the star, count the soldiers and weigh the tribute, then print his report. */
import { CAPTAIN_ROUTES } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import {
  JAM_MS, alone, captainFor, captainWatches, closeStations, createCaptain, freeStations, give, isCrowd, itemsOut, kindOf, nearest, noise as clatter, progress, publicCaptain, round2,
  sendBack, stationOf, tell, usersOf, walkCaptain,
} from './core.mjs';
import { STREET_MARKS } from './puzzles-new.mjs';
import { HINTS, NOTCHES, ROADS, createMarch, createStar, shuffle, skyOf } from './puzzles.mjs';

/** A bigger group is done sooner, and must still meet the captain while he gives plenty of warning. */
const firstVisit = count => (count > 4 ? 45_000 : isCrowd(count) ? 75_000 : 135_000);
const BETWEEN_VISITS_MS = 100_000;
const QUIET_WEIGHINGS = 3;
/** Both hands must stay on the star seals this long. */
const STAR_HOLD_MS = 2_000;
const CLOUD_MS = 3_000;
const PULL_MS = 2_000;
/** Anyone this long at a job is named on the order. */
const CREDIT_MS = 3_000;
export const BAGS = 9;
const BAG_SPOTS = [[8.6, 6.9], [23, 2], [1.2, 5.4], [19.2, 15.2], [9, 11.4], [15.6, 12], [16.6, 6.9], [3, 9.2], [13.6, 6.6], [13.4, 4.4], [7, 15.3]];
/** The three reports, in the order they are printed. `scroll0` is the first. */
const JOBS = ['star', 'soldiers', 'tribute'];
const JOB_OF = { dial: 'star', window: 'star', abacus: 'soldiers', lookout: 'soldiers', scales: 'tribute' };
const PLACES = ['dial', 'window', 'abacus', 'scales', 'gate', 'road'];

const bagsAway = count => (count > 8 ? BAGS : isCrowd(count) ? 6 : 0);
const crewNeeded = state => Math.min(4, Math.ceil(state.players.length / 2));
/** The first visit gives everyone longer to find a desk. */
const boots = state => (state.p1.captain.visits ? 6_000 : 10_000);
const noise = (state, text) => clatter(state, text, boots(state));
const isAway = (state, n) => itemsOut(state).includes(`bag${n}`);
/** Open until its report is worked out. */
const isOpen = (state, job) => state.phase === 'jobs' && !state.p1.reports[JOBS.indexOf(job)];

/** Lay out the jobs. `kept` is what carryOver saved from the last try. The same seed gives the same answers. */
export function create(state, random, kept) {
  const { street, counts } = state.case;
  const spots = shuffle(BAG_SPOTS, random);
  const scattered = shuffle([...Array(BAGS).keys()], random);
  state.phase = kept?.phase ?? 'jobs';
  state.p1 = {
    // Each report is 0 until it is worked out, 1 while it is on its way, and 2 at the press.
    reports: [0, 0, 0], pullMs: 0, captain: createCaptain(firstVisit(state.size)),
    star: { ...createStar(random, { rounds: 2, mark: STREET_MARKS[street] }), done: 0, holdMs: 0, cloudMs: 0 },
    march: { ...createMarch(random, counts), rods: [0, 0, 0], said: null, wrong: 0 },
    scales: { heavy: Math.floor(random() * BAGS), light: [], put: Array(BAGS).fill(0), log: [], quiet: QUIET_WEIGHINGS, jammedUntil: 0 },
    ...kept?.p1,
  };
  for (const n of kept?.bags ?? scattered.slice(0, bagsAway(state.size))) {
    const [x, z] = spots[scattered.indexOf(n)];
    state.floor.push({ id: `bag${n}`, x, z });
  }
  if (kept) shrink(state);
}

/** What stays finished when Herod runs out of patience. A report on its way counts as handed in. */
export function carryOver(state) {
  const { reports, star, scales } = state.p1;
  const done = reports.map(report => report && 2);
  return {
    phase: done.every(Boolean) ? 'pull' : 'jobs', bags: [...Array(BAGS).keys()].filter(n => isAway(state, n)),
    p1: { reports: done, star: { ...star, holdMs: 0, cloudMs: 0 }, scales: { ...scales, quiet: QUIET_WEIGHINGS, jammedUntil: 0 } },
  };
}

/** Fewer clerks never have more left to do. Bags beyond their share go back to the scales. */
export function shrink(state) {
  sendBack(state, 'bag', bagsAway(Math.min(state.size, state.players.length)));
}

export function stationOpen(state, { kind }) {
  if (kind === 'desk') return true;
  if (kind === 'press') return state.phase === 'jobs';
  if (kind === 'pull') return state.phase === 'pull';
  return Boolean(JOB_OF[kind]) && isOpen(state, JOB_OF[kind]);
}

/** Everyone who helps is named on the order, even after they leave. */
function credit(state, { id, name, look }, job) {
  const names = state.work[job];
  if (!names.some(other => other.id === id)) names.push({ id, name, look });
}

function creditWork(state, dt) {
  for (const player of state.players) {
    const job = JOB_OF[stationOf(player.at)?.kind];
    if (!job) continue;
    player.shifts[job] = (player.shifts[job] ?? 0) + dt;
    if (player.shifts[job] >= CREDIT_MS) credit(state, player, job);
  }
}

/** Whoever finishes a job holds its report. */
function finishJob(state, player, job, text) {
  const n = JOBS.indexOf(job);
  state.p1.reports[n] = 1;
  credit(state, player, job);
  closeStations(state, stationOpen);
  if (job === 'tribute') {
    // The other bags are no use now.
    state.floor = state.floor.filter(({ id }) => kindOf(id) !== 'bag');
    for (const other of state.players) if (kindOf(other.item) === 'bag') other.item = null;
  }
  give(state, player, `scroll${n}`);
  progress(state, 'jobs');
  tell(state, 'lock', text);
}

/** Hand over what this clerk carries, if it belongs here. Returns true when that used up the press of the button. */
export function use(state, player, { kind }) {
  const { reports, scales } = state.p1;
  const item = kindOf(player.item);
  if (kind === 'press' && item === 'scroll') {
    reports[Number(player.item.slice(6))] = 2;
    player.item = null;
    progress(state, 'jobs');
    const all = reports.every(report => report === 2);
    if (all) state.phase = 'pull';
    tell(state, all ? 'lock' : 'fit', '');
  }
  // Nobody works the press until all three reports are in.
  if (kind === 'press') return true;
  // A bag can be handed over while someone else works the scales.
  if (kind === 'scales' && item === 'bag') {
    scales.put[Number(player.item.slice(3))] = 0;
    player.item = null;
    credit(state, player, 'tribute');
    tell(state, 'drop', '');
  }
  return false;
}

/** What the button says here, when it isn't the station's usual line. */
export function label({ p1: { reports } }, player, { kind }) {
  const item = kindOf(player.item);
  if (kind === 'press' && item === 'scroll') return { label: 'Hand in the report' };
  if (kind === 'press') return { label: ['One line is missing', 'Two lines are missing', 'Three lines are missing'][reports.filter(report => report < 2).length - 1], busy: true };
  return kind === 'scales' && item === 'bag' ? { label: 'Add this bag' } : null;
}

/** Bags the scales have already proved light. */
function proven({ log, light }) {
  const { left, right, tilt } = log.at(-1);
  const could = n => (tilt === 0 ? !left.includes(n) && !right.includes(n) : (tilt < 0 ? left : right).includes(n));
  return [...Array(BAGS).keys()].filter(n => light.includes(n) || !could(n));
}

function weighBags(state, player, input) {
  const { scales } = state.p1;
  if (input.kind === 'put' && !isAway(state, input.n)) scales.put[input.n] = input.pan;
  if (input.kind === 'take' && input.n < BAGS && !isAway(state, input.n) && scales.jammedUntil <= state.elapsedMs) {
    if (input.n === scales.heavy) finishJob(state, player, 'tribute', 'Strangers’ gold, and a house token. Take the report to the press.');
    else {
      // A wrong bag jams the scales, so trying everything is slower than working it out.
      scales.jammedUntil = state.elapsedMs + JAM_MS;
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
    if (pans[0].length === pans[1].length) { scales.light = proven(scales); progress(state, 'tribute'); }
    if (scales.quiet > 0) { scales.quiet--; tell(state, 'weigh', ''); } else noise(state, 'SCREECH! The scales need a rest.');
  }
}

/** Work the activity this clerk is at. */
export function operate(state, player, input) {
  const { kind } = stationOf(player.at);
  const { star, march } = state.p1;
  if (kind === 'scales') weighBags(state, player, input);
  else if (kind === 'dial' || kind === 'window') {
    if (input.kind === 'hold') player.holding = input.on;
    // The dial is locked while a hand is on its seal.
    if (input.kind === 'turn' && kind === 'dial' && !player.holding) star.n = input.n;
  } else if (kind === 'abacus') {
    if (input.kind === 'bead') { march.rods[input.rod] = input.n; march.said = null; }
    if (input.kind === 'pull' && march.said === null) {
      march.said = march.rods.filter((n, rod) => n === march.counts[rod]).length;
      if (march.said === 3) finishJob(state, player, 'soldiers', 'Every soldier counted. Take the report to the press.');
      else if (++march.wrong > 1) noise(state, 'CLUNK! The abacus jams.');
      else tell(state, 'weigh', '');
    }
  }
}

function watchStars(state, dt) {
  const { star } = state.p1;
  star.cloudMs = Math.max(0, star.cloudMs - dt);
  if (!isOpen(state, 'star')) return;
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
  const helpers = watchers.filter(({ holding }) => holding);
  for (const player of [dial, ...watchers]) player.holding = false;
  if (star.n !== star.skies[star.done].notch) {
    star.cloudMs = CLOUD_MS;
    star.n = (star.n + 1) % NOTCHES;
    tell(state, 'wrong', '');
    return;
  }
  star.done++;
  progress(state, 'star');
  for (const helper of helpers) credit(state, helper, 'star');
  if (star.done === star.skies.length) finishJob(state, dial, 'star', 'The star has stopped. Take the report to the press.');
  else tell(state, 'clue', '');
}

/** Move everything that moves by itself. Returns true once the press is pulled. */
export function step(state, dt) {
  const { p1 } = state;
  creditWork(state, dt);
  watchStars(state, dt);
  if (walkCaptain(state, dt, { route: CAPTAIN_ROUTES.hall, boots: boots(state), rest: BETWEEN_VISITS_MS })) p1.scales.quiet = QUIET_WEIGHINGS;
  captainWatches(state, dt);
  p1.pullMs = state.phase === 'pull' && usersOf(state, 'pull').length >= crewNeeded(state) ? p1.pullMs + dt : 0;
  return p1.pullMs >= PULL_MS;
}

/** Every open goal, and whether anyone is working on it. */
export function goals(state) {
  if (state.phase === 'pull') return { pull: usersOf(state, 'pull').length > 0 };
  const busy = job => state.players.some(({ at, item }) => JOB_OF[stationOf(at)?.kind] === job || (job === 'tribute' && kindOf(item) === 'bag'));
  const open = Object.fromEntries(JOBS.filter(job => isOpen(state, job)).map(job => [job, busy(job)]));
  return { jobs: Object.values(open).some(Boolean) || state.players.some(({ item }) => kindOf(item) === 'scroll'), ...open };
}

/** The goal this clerk is on: where they are, else what they carry, else the phase. */
export function goalOf(state, player) {
  const { kind } = stationOf(player.at) ?? {};
  if (JOB_OF[kind] === 'star') return ['star', alone(state) ? HINTS.starAlone : HINTS[kind === 'window' ? 'window' : 'star']];
  return [JOB_OF[kind] ?? (kindOf(player.item) === 'bag' ? 'tribute' : state.phase)];
}

/** The places that matter now. */
export const places = state => (state.phase === 'pull' ? ['pull'] : [...PLACES.filter(id => stationOpen(state, stationOf(id))), 'press']);

/** Where this clerk should head: a station's id or a spot. */
export function aim(state, player) {
  const item = kindOf(player.item);
  if (item) return item === 'bag' ? 'scales' : 'press';
  if (state.phase === 'pull') return 'pull';
  const loose = kind => state.floor.filter(({ id }) => kindOf(id) === kind);
  // With every seat taken, two heads are still better than one.
  const choice = nearest(player, [...freeStations(state, PLACES, stationOpen), ...loose('scroll')]) ?? nearest(player, loose('bag'))
    ?? nearest(player, PLACES.map(stationOf).filter(station => stationOpen(state, station)));
  return choice && (stationOf(choice.id) ? choice.id : [choice.x, choice.z]);
}

/** 0 nobody, 1 somebody there, 2 with a hand on the seal. */
const presence = clerks => (clerks.some(({ holding }) => holding) ? 2 : Number(clerks.length > 0));

function activity(state, player) {
  const station = stationOf(player.at);
  if (!station) return null;
  const { kind } = station;
  const { scales, star, march } = state.p1;
  const hold = round2(star.holdMs / STAR_HOLD_MS);
  switch (kind) {
    case 'scales': return {
      kind, put: scales.put, log: scales.log, quiet: scales.quiet, light: scales.light, jam: Math.max(0, Math.ceil((scales.jammedUntil - state.elapsedMs) / 1000)),
      gone: [...Array(BAGS).keys()].filter(n => isAway(state, n)),
    };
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
    default: return { kind };
  }
}

/** A raised hand shows the whole room which job needs a second pair of eyes. */
export function help(state, { kind }) {
  const empty = (...ids) => ids.every(id => !usersOf(state, id).length);
  return !alone(state) && ((kind === 'dial' && empty('window')) || (kind === 'window' && empty('dial')) || (kind === 'abacus' && empty('gate', 'road')));
}

/** What a phone needs to know about this part, or the TV when there is no `player`. */
export function project(state, player) {
  const { captain, star, march, reports, pullMs } = state.p1;
  const shared = {
    reports, dial: star.n, rods: march.rods,
    // The storeroom is lit, and nobody has chained the press yet.
    lit: 1, press: 1,
    pull: state.phase === 'pull' ? { crew: usersOf(state, 'pull').length, need: crewNeeded(state), done: round2(pullMs / PULL_MS) } : null,
  };
  if (player) return { ...shared, act: activity(state, player), captain: captainFor(captain, player), boots: Number(captain.phase !== 'away') };
  return {
    ...shared, captain: publicCaptain(captain), boots: captain.phase === 'boots', first: Number(!captain.visits),
    star: usersOf(state, 'dial').length ? { n: star.n, ring: star.ring, rim: star.rim, done: star.done, need: star.skies.length, hold: star.holdMs / STAR_HOLD_MS } : null,
  };
}

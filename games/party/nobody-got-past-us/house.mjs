/**
 * Part three, in its short form: friends and patrols knock while the crew carry the beam and make the other locks ready.
 * Then they count who came in, shut everything, and the ending in rules.mjs begins. Afterwards everyone goes home.
 * Not built yet: jars, linked shutters with a lookout, window slits, boots on the stairs and leading friends upstairs.
 */
import { stickToWorld, within } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { BEAM, CREW_SPOTS, FRIEND_SPOTS, LOCKS, handleSpot, handles, houseMap } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { KNOCK_MS, heard, tapTimes } from '../../../ui/party/games/nobody-got-past-us/timeline.mjs';
import { TALKS } from '../../../ui/party/games/nobody-got-past-us/copy.mjs';
import { follow } from '../bethlehem-dossier/core.mjs';
import {
  TIRZAH_NAME, alone, asleep, awake, callIdle, closeStations, idleFor, nearest, newLocks, progress, pushing, roomAt, round2, runSilver, say, shareJobs, shutLock, sign, standUp, tell, usersOf, wayTo,
} from './core.mjs';
import { beamHits, beamHome, createBeam, createKnocks } from './puzzles.mjs';

const FIRST_KNOCK_MS = 40_000;
/** Between two knocks, at least and at most. */
const KNOCK_REST_MS = 4_000;
const KNOCK_LATEST_MS = 45_000;
/** Somebody at the door does not stand there for nothing. */
const DOOR_FIRST_MS = 5_000;
const DOOR_LATEST_MS = 16_000;
export const ANSWER_MS = 2_000;
const CALL_MS = 30_000;
const FRIEND_ANSWERS_MS = 60_000;
/** Friends who were here before anyone knocked. No screen says how many. */
export const HERE_BEFORE = 5;
const FRIEND_SPEED = 2.8;
const CARRY_SPEED = 1.7;
/** Below this the beam does not turn, so two thumbs that nearly agree carry it straight. */
const STEADY = 0.3;
const HALFWAY_X = 4.6;
/** One pull each this often, so a drag is a drag. */
const DRAG_MS = 600;
const RUNG_MS = 250;
/** The wind blows a shutter open again unless its other half is shut this soon. A ladder left hanging slips a rung. */
const BLOWN_MS = 3_600;
const SLIPS_MS = 2_400;
/** A beam that hits something thuds, but not all the time. */
const THUD_MS = 1_400;
/** The count: once somebody has said a number, the others have this long. Then the chalk people are counted one by one. */
const VOTE_MS = 25_000;
const VOTE_LATEST_MS = 60_000;
export const CHALK_MS = 700;
const COUNTED_MS = 4_000;
const TALK_MS = 6_500;
const COVER_MS = 30_000;
/** On the way home, stragglers walk out by themselves. */
const HOME_AFTER_FIRST_MS = 20_000;
const HOME_MS = 60_000;

const carriersFor = players => (players < 6 ? 2 : players < 9 ? 3 : 4);
const READY = ['back', 'shutters', 'hatch'];
/** How many pulls each place needs. */
const needsFor = players => ({ back: players < 3 ? 1 : players < 9 ? 2 : 3, hatch: players < 3 ? 5 : 7, win: 2 });

export function create(state, random) {
  const { room, beam } = createBeam(random, state.size);
  const need = needsFor(state.size);
  state.phase = 'work';
  state.floor = [];
  state.p3 = {
    locks: newLocks(3), room, beam: { ...beam, ready: false, half: false, still: true }, count: carriersFor(state.size),
    ...createKnocks(random, state.size), next: 0, again: false, used: [], knock: null, restMs: 0, steps: 0, spent: 0, tally: 0,
    // Pulls so far and pulls needed, for each place that is made ready.
    ready: { back: [0, need.back], hatch: [0, need.hatch], win0: [0, need.win], win1: [0, need.win], win2: [0, need.win], win3: [0, need.win] },
    pulledAt: {}, thudAt: 0, doorMs: 0, poll: { ms: 0, said: {}, shownMs: null },
    jolt: null, walkers: [], inside: HERE_BEFORE, talk: [], talkMs: 0, arrived: 0, partMs: 0,
    jobs: [], shutMs: 0, homeMs: 0, firstOut: null,
  };
}

const isWin = id => id.startsWith('win');
const full = ([done, need]) => done >= need;
const working = state => state.phase === 'work';
const windowsDark = ({ ready }) => [0, 1, 2, 3].every(n => full(ready[`win${n}`]));
/** A lock that is ready has a white chalk tick. The red SHUT is saved for the end. */
export function isReady(state, lock) {
  const { p3 } = state;
  if (p3.jolt === lock) return false;
  if (lock === 'beam') return p3.beam.ready;
  if (lock === 'bolt') return p3.next >= p3.visits.length;
  return lock === 'shutters' ? windowsDark(p3) : full(p3.ready[lock]);
}
const JOLT_AT = { back: 'back', shutters: 'win1', hatch: 'hatch' };

/** People leaving never leaves more work than hands. */
export function shrink(state) {
  const { p3, players } = state;
  p3.count = Math.min(p3.count, carriersFor(players.length));
  const need = needsFor(players.length);
  for (const [id, pulls] of Object.entries(p3.ready)) pulls[1] = Math.max(1, Math.min(pulls[1], need[isWin(id) ? 'win' : id] ?? 1));
  for (const player of players) if (player.at?.startsWith('beam') && Number(player.at.slice(4)) >= p3.count) standUp(player);
  if (state.phase === 'shut') handOver(state);
}

/* Places. */

/** The beam's handles move with it. */
export function spots(state) {
  const { p3 } = state;
  if (!working(state) || p3.beam.ready) return [];
  return handles(p3.count).map((along, n) => {
    const { x, z } = handleSpot(p3.beam, along);
    return { id: `beam${n}`, kind: 'beam', along, x, z, r: 1.5, label: 'Lift the beam' };
  });
}

export function stationOpen(state, { id, kind, lock }, player) {
  const { p3, phase } = state;
  if (kind === 'table') return player?.pouch === 1 && phase !== 'home';
  switch (kind) {
    case 'beam': case 'door': case 'wall': return working(state) && (kind !== 'door' || p3.next < p3.visits.length);
    case 'ready': return working(state) && (!full(p3.ready[id]) || (p3.jolt === lock && JOLT_AT[lock] === id));
    case 'shut': return (phase === 'shut' && (!player || jobOf(state, player)?.lock === lock)) || (phase === 'home' && (!player || (player.lock === lock && !player.free)));
    default: return false;
  }
}

const OPEN_UP = { beam: 'Lift the beam', back: 'Lift the bar', shutters: 'Open the shutters', hatch: 'Open the hatch', bolt: 'Slide the bolt back' };
export function label(state, player, { kind, lock }) {
  if (kind === 'ready' && state.p3.jolt === lock) return { label: 'Pull it tight' };
  return kind === 'shut' && state.phase === 'home' ? { label: OPEN_UP[lock] } : null;
}
export const use = () => false;
export function sat(state, player, { kind }) {
  player.answer = null;
  if (kind === 'wall') player.read = true;
}

/* The beam. Every carrier pulls their own end, and the beam makes of it what a stiff piece of wood would. */

function carryBeam(state, dt) {
  const { beam, room, locks } = state.p3;
  if (beam.ready) return;
  const held = spots(state).flatMap(spot => usersOf(state, spot.id).map(player => ({ spot, player, push: pushing(state, player, 0.12) && !player.release ? stickToWorld(player.stick.x, player.stick.y) : { x: 0, z: 0 } })));
  if (alone(state) && held.length === 1) {
    // Tirzah has the other end. She holds it still, or walks along.
    const [{ spot, push }] = held;
    const other = spots(state).findLast(({ id }) => id !== spot.id);
    held.push({ spot: other, push: beam.still ? { x: 0, z: 0 } : push });
  }
  if (held.length < 2) return;
  const mean = pick => held.reduce((sum, hand) => sum + pick(hand), 0) / held.length;
  const [vx, vz] = [mean(({ push }) => push.x), mean(({ push }) => push.z)];
  const middle = mean(({ spot }) => spot.along);
  const spread = held.reduce((sum, { spot }) => sum + (spot.along - middle) ** 2, 0);
  const [sin, cos] = [Math.sin(beam.a), Math.cos(beam.a)];
  // How hard they pull across the beam, further out counting for more.
  let turn = held.reduce((sum, { spot, push }) => sum + (spot.along - middle) * ((push.x - vx) * cos - (push.z - vz) * sin), 0) / spread;
  if (Math.abs(turn) < STEADY / BEAM.length) turn = 0;
  const step = CARRY_SPEED * dt / 1000;
  const moved = ([x, z, a]) => ({ x: beam.x + (x - middle * (Math.sin(beam.a + a) - sin)) , z: beam.z + (z - middle * (Math.cos(beam.a + a) - cos)), a: beam.a + a });
  const all = [vx * step, vz * step, turn * step];
  // Against something, it slides along, swings where it is, or stops. An end that somebody holds still stays still.
  const pushingAll = held.every(({ push }) => push.x || push.z);
  const tries = [all, all.map(value => value / 2), ...(pushingAll ? [[all[0], all[1], 0], [0, 0, all[2]], [all[0], 0, 0], [0, all[1], 0]] : [])];
  const next = tries.map(moved).find(at => !beamHits(at, room));
  // Everyone pulls, and it hardly moves: it is up against the pillar, the table or a wall.
  if (pushingAll && Math.hypot(all[0], all[1]) + Math.abs(all[2]) > 0.02 && next !== undefined && beamHits(moved(all), room) && state.elapsedMs - p3Thud(state) > THUD_MS) { state.p3.thudAt = state.elapsedMs; tell(state, 'thud', ''); }
  if (next && Math.hypot(next.x - beam.x, next.z - beam.z) + Math.abs(next.a - beam.a) > 1e-5) Object.assign(beam, next);
  for (const { player } of held) if (player) sign(locks.beam, player);
  if (!beam.half && beam.x < HALFWAY_X) { beam.half = true; jobStep(state); progress(state, 'beam'); }
  if (!beamHome(beam)) return;
  Object.assign(beam, { ...BEAM.home, a: 0, ready: true });
  for (const player of state.players) if (player.at?.startsWith('beam')) standUp(player);
  jobStep(state);
  tell(state, 'ready', 'Beam ready. It goes on after the last friend.');
}
const p3Thud = ({ p3 }) => p3.thudAt || -THUD_MS;
/** Carriers go where their handle goes. */
function followBeam(state) {
  for (const spot of spots(state)) for (const player of usersOf(state, spot.id)) {
    const n = Number(spot.id.slice(4));
    const { x, z } = handleSpot(state.p3.beam, spot.along, n % 2 ? 0.42 : -0.42);
    Object.assign(player, { x: Math.max(0.4, Math.min(9.7, x)), z: Math.max(8.4, Math.min(16.6, z)), dir: state.p3.beam.a + (n % 2 ? -1 : 1) * Math.PI / 2 });
  }
}

/* The knocks. */

/** One knock comes after each step of the work, so the door and the work take turns. */
function jobStep(state) { state.p3.steps++; }
const allWorkReady = state => state.p3.beam.ready && READY.every(lock => isReady(state, lock));

function runKnocks(state, dt) {
  const { p3 } = state;
  const { knock, visits } = p3;
  if (p3.next >= visits.length) return;
  if (!knock) {
    p3.restMs += dt;
    const waiting = !alone(state) && usersOf(state, 'door').length > 0;
    p3.doorMs = waiting ? p3.doorMs + dt : 0;
    // Alone, nobody knocks while both hands are full.
    if (alone(state) && state.players[0].at && !['door', 'wall'].includes(state.players[0].at)) return;
    const due = !p3.next && !p3.again ? p3.partMs >= FIRST_KNOCK_MS || p3.steps > 0 || p3.doorMs >= DOOR_FIRST_MS
      : p3.restMs >= KNOCK_REST_MS && (p3.again || p3.steps > p3.spent || p3.restMs >= (waiting ? DOOR_LATEST_MS : KNOCK_LATEST_MS) || allWorkReady(state));
    if (!due) return;
    if (!p3.again && p3.next) p3.spent = Math.min(p3.steps, p3.spent + 1);
    p3.again = false;
    p3.knock = { ms: 0, sayMs: 0, say: null, called: false };
    for (const player of state.players) player.answer = null;
    tell(state, 'knock', '');
    return;
  }
  knock.ms += dt;
  const [doorman] = usersOf(state, 'door');
  const answer = doorman?.answer ?? null;
  knock.sayMs = answer && answer === knock.say ? knock.sayMs + dt : 0;
  knock.say = answer;
  if (knock.sayMs >= ANSWER_MS) { answerKnock(state, answer === 'open', doorman); return; }
  if (!knock.called && knock.ms >= CALL_MS) {
    knock.called = true;
    const [one, two] = awake(state).filter(({ at }) => !at);
    if (one) tell(state, 'call', two ? `Tirzah: ${one.name}, the door! ${two.name}, read the wall!` : `Tirzah: ${one.name}, the door!`);
  }
  // Somebody who lives here knows them all. It can never get stuck.
  if (knock.ms >= FRIEND_ANSWERS_MS) answerKnock(state, visits[p3.next].friend !== null, null);
}

function answerKnock(state, open, player) {
  const { p3 } = state;
  const { friend, people } = p3.visits[p3.next];
  Object.assign(p3, { knock: null, restMs: 0 });
  if (player) player.answer = null;
  if (friend !== null && !open) {
    p3.again = true;
    tell(state, 'wrong', 'They wait, and knock again.');
    return;
  }
  p3.next++;
  progress(state, 'knock');
  if (friend === null) {
    if (!open) { tell(state, 'clear', 'Boots walk away. Well done.'); return; }
    // A friend looks through the peephole first, so the door never opens to a patrol.
    p3.jolt = READY.find(lock => isReady(state, lock)) ?? null;
    if (p3.jolt) progress(state, 'ready');
    tell(state, 'patrol', p3.jolt ? 'Not one of us! They shook a lock loose.' : 'Not one of us! Keep still.');
    return;
  }
  p3.used.push(friend);
  p3.tally += people;
  p3.arrived++;
  for (let n = 0; n < people; n++) {
    const [x, z] = FRIEND_SPOTS[p3.inside + p3.walkers.length];
    const from = { x: 0.9, z: 12.2 + n * 0.5 };
    p3.walkers.push({ ...from, dir: Math.PI / 2, wait: n * 700, route: wayTo(houseMap(p3.room), from, { x, z }) ?? [[x, z]] });
  }
  const last = p3.next >= p3.visits.length;
  if (p3.arrived === 1) p3.talk.push(...TALKS.lamb);
  if (p3.arrived === 3) p3.talk.push(...TALKS.peter);
  if (last) p3.talk.push(...TALKS.cleopas);
  tell(state, 'friend', last ? 'Cleopas and his friend are in. That is everyone.' : people > 1 ? `${people} friends are in.` : 'A friend is in.');
  closeStations(state, { spots, stationOpen });
}

function runPeople(state, dt) {
  const { p3 } = state;
  for (const walker of [...p3.walkers]) {
    if (walker.wait > 0) { walker.wait -= dt; continue; }
    follow(walker, FRIEND_SPEED, dt);
    if (walker.route.length) continue;
    p3.walkers = p3.walkers.filter(other => other !== walker);
    p3.inside++;
  }
  if (!p3.talk.length) return;
  p3.talkMs += dt;
  if (p3.talkMs >= TALK_MS) { p3.talk.shift(); p3.talkMs = 0; }
}

/* The other locks, the count, and shutting it all. */

function pull(state, player, { id, lock, kind }) {
  const { p3 } = state;
  if (state.elapsedMs - (player.dragAt ?? -9_999) < (id === 'hatch' ? RUNG_MS : DRAG_MS)) return;
  player.dragAt = state.elapsedMs;
  if (kind === 'ready') {
    sign(p3.locks[lock], player);
    if (p3.jolt === lock) { p3.jolt = null; tell(state, 'ready', ''); closeStations(state, { spots, stationOpen }); return; }
    const before = isReady(state, lock);
    p3.ready[id][0]++;
    p3.pulledAt[id] = state.elapsedMs;
    progress(state, 'ready');
    if (!before && isReady(state, lock)) { jobStep(state); tell(state, 'ready', { back: 'Back door ready.', shutters: 'Every window is dark.', hatch: 'Ladder up. Hatch ready.' }[lock]); } else tell(state, 'fit', '');
    closeStations(state, { spots, stationOpen });
  } else if (state.phase === 'home') {
    player.free = true;
    standUp(player);
    tell(state, 'unlock', '');
  } else shutOne(state, jobOf(state, player), player);
}

/** Half a job does not stay done. */
function letSlip(state) {
  const { p3 } = state;
  for (const [id, pulls] of Object.entries(p3.ready)) {
    if (!pulls[0] || full(pulls) || id === 'back') continue;
    const since = state.elapsedMs - (p3.pulledAt[id] ?? 0);
    if (since < (id === 'hatch' ? SLIPS_MS : BLOWN_MS)) continue;
    pulls[0]--;
    p3.pulledAt[id] = state.elapsedMs;
    tell(state, 'bang', id === 'hatch' ? '' : 'Bang! The wind blew a shutter open.');
  }
}

/** Everyone says a number before anyone can look. The chalk is covered until then. */
export function vote(state, player, n) {
  const { poll } = state.p3;
  if (state.phase !== 'count' || poll.shownMs !== null) return;
  const first = !(player.id in poll.said);
  poll.said[player.id] = n;
  if (first) tell(state, 'fit', '');
}
export const standStill = state => state.phase === 'count';
/** How many chalk people have been uncovered, or null while people are still thinking. */
const uncovered = ({ p3: { poll, tally } }) => (poll.shownMs === null ? null : Math.min(tally, Math.floor(poll.shownMs / CHALK_MS)));
function runCount(state, dt) {
  const { poll, tally } = state.p3;
  if (poll.shownMs === null) {
    const said = state.players.filter(({ id }) => id in poll.said).length;
    poll.ms += dt;
    if (said) poll.firstMs = (poll.firstMs ?? 0) + dt;
    if (!(said && awake(state).every(({ id }) => id in poll.said)) && (poll.firstMs ?? 0) < VOTE_MS && poll.ms < VOTE_LATEST_MS) return;
    poll.shownMs = 0;
    tell(state, 'cloth', '');
    return;
  }
  const before = uncovered(state);
  poll.shownMs += dt;
  if (uncovered(state) !== before) tell(state, 'chalk', '');
  if (poll.shownMs >= tally * CHALK_MS + COUNTED_MS) startShut(state);
}
function startShut(state) {
  const { p3 } = state;
  state.phase = 'shut';
  // One lock each, spread evenly. A small group goes round again until every lock has somebody.
  const { players } = state;
  const people = Math.max(players.length, LOCKS[3].length);
  p3.jobs = Array.from({ length: people }, (_, i) => ({ lock: LOCKS[3][i % LOCKS[3].length], id: players[i % players.length].id, done: false }));
  for (const each of players) { standUp(each); each.lock = p3.jobs.find(({ id }) => id === each.id).lock; }
  progress(state, 'count', 'shut');
  tell(state, 'counted', '');
}
/** What this player still has to shut. The bolt is always last. */
const jobOf = ({ p3 }, { id }) => p3.jobs.filter(job => job.id === id && !job.done).sort((a, b) => (a.lock === 'bolt') - (b.lock === 'bolt'))[0] ?? null;
const stillToShut = ({ p3 }) => LOCKS[3].filter(lock => lock !== 'bolt' && !p3.locks[lock].shut).length;

function shutOne(state, job, player) {
  const { p3 } = state;
  if (!job) return;
  if (job.lock === 'bolt' && stillToShut(state)) { if (player) say(state, player, `Hold the door. ${stillToShut(state)} still to come.`); return; }
  job.done = true;
  progress(state, 'shut');
  sign(p3.locks[job.lock], player ?? TIRZAH_NAME);
  if (p3.jobs.every(({ lock, done }) => lock !== job.lock || done)) shutLock(state, job.lock); else tell(state, 'fit', '');
  if (!player) return;
  standUp(player);
  if (!jobOf(state, player)) goUp(state, player);
}
/** Whoever is done walks up to the others. */
function goUp(state, player) {
  const [x, z] = CREW_SPOTS[state.players.indexOf(player) % CREW_SPOTS.length];
  player.route = wayTo(houseMap(state.p3.room), player, { x, z }) ?? [[x, z]];
}
/** Locks of people who have gone are shut by whoever is left. */
function handOver(state) {
  const { p3, players } = state;
  for (const job of p3.jobs) if (!job.done && !players.some(({ id }) => id === job.id)) {
    const free = players.toSorted((a, b) => p3.jobs.filter(({ id, done }) => id === a.id && !done).length - p3.jobs.filter(({ id, done }) => id === b.id && !done).length)[0];
    job.id = free.id;
    free.route = null;
  }
}

function runShut(state, dt) {
  const { p3 } = state;
  p3.shutMs += dt;
  // Tirzah does it for a phone that has gone to sleep.
  if (p3.shutMs < COVER_MS) return false;
  for (const player of state.players) {
    const job = jobOf(state, player);
    if (job && (idleFor(state, player) >= COVER_MS || asleep(state, player)) && !(job.lock === 'bolt' && stillToShut(state))) { shutOne(state, job, null); if (!jobOf(state, player)) { standUp(player); goUp(state, player); } }
  }
  return false;
}

/** After the pages, much later that night. */
export function startHome(state) {
  const { p3 } = state;
  state.phase = 'home';
  Object.assign(p3, { homeMs: 0, firstOut: null });
  state.players.forEach((player, i) => {
    const [x, z] = CREW_SPOTS[i % CREW_SPOTS.length];
    Object.assign(player, { x, z, dir: 0, at: null, route: null, item: null, free: false, out: false, lock: player.lock ?? LOCKS[3][i % 5], inputAt: state.elapsedMs });
  });
}
const DOOR_OUT = { x: 0.45, z: 12.5 };
function runHome(state, dt) {
  const { p3 } = state;
  p3.homeMs += dt;
  const { exit } = houseMap(p3.room);
  for (const player of state.players) if (!player.out && player.free && within(exit, player)) {
    Object.assign(player, { out: true, walking: false, route: null });
    p3.firstOut ??= p3.homeMs;
    tell(state, 'out', `${player.name} goes home.`);
  }
  if (p3.homeMs >= HOME_MS || (p3.firstOut !== null && p3.homeMs - p3.firstOut >= HOME_AFTER_FIRST_MS)) {
    for (const player of state.players) if (!player.out && !player.route) {
      standUp(player);
      Object.assign(player, { free: true, route: wayTo(houseMap(p3.room), player, DOOR_OUT) ?? [[DOOR_OUT.x, DOOR_OUT.z]] });
    }
  }
  return state.players.every(({ out }) => out);
}

export function operate(state, player, input, station) {
  const { kind } = station;
  if (kind === 'door' && input.kind === 'answer') player.answer = input.say === 'none' ? null : input.say;
  if ((kind === 'ready' || kind === 'shut') && input.kind === 'drag') pull(state, player, station);
  if (kind === 'beam' && input.kind === 'tirzah') state.p3.beam.still = input.still;
}

/** A group this small keeps nobody waiting at the door. Someone goes when they hear the knock. */
const NO_DOORMAN = 3;
/** One or two players cannot be upstairs and at the door, so their phones keep what they have read. */
const KEEPS_WALL = 2;
const WEIGHTS = { beam: 3, knock: 2, shutters: 2, back: 1, hatch: 1, jolt: 9 };
/** What still needs hands, with how many. */
function openJobs(state) {
  const { p3 } = state;
  const open = {
    beam: !p3.beam.ready, knock: p3.next < p3.visits.length && (Boolean(p3.knock) || state.players.length > NO_DOORMAN), jolt: Boolean(p3.jolt), shutters: !windowsDark(p3), back: !full(p3.ready.back), hatch: !full(p3.ready.hatch),
  };
  return Object.fromEntries(Object.entries({ ...WEIGHTS, beam: p3.count }).filter(([job]) => open[job]));
}

/** Returns `'ending'` as the last lock shuts, and `'gone'` once everyone is on their way home. */
export function step(state, dt) {
  const { p3 } = state;
  runSilver(state);
  p3.partMs += dt;
  runPeople(state, dt);
  if (state.phase === 'home') return runHome(state, dt) && 'gone';
  if (state.phase === 'shut') { runShut(state, dt); return p3.jobs.every(({ done }) => done) && 'ending'; }
  if (state.phase === 'count') { runCount(state, dt); return null; }
  const jobs = openJobs(state);
  shareJobs(state, jobs);
  callIdle(state, player => ({ beam: 'the beam', knock: 'the door', shutters: 'the windows', back: 'the back door', hatch: 'the ladder', jolt: 'the loose lock' }[player.job]));
  carryBeam(state, dt);
  followBeam(state);
  letSlip(state);
  runKnocks(state, dt);
  closeStations(state, { spots, stationOpen });
  if (p3.next >= p3.visits.length && allWorkReady(state)) {
    for (const player of state.players) { standUp(player); player.walking = false; }
    state.phase = 'count';
    tell(state, 'count', '');
  }
  return null;
}

/* What each screen may see. */

const GOAL_OF = { door: 'knock', wall: 'knock', beam: 'beam', ready: 'ready', shut: 'shut' };
export function goalOf(state, player, station) {
  if (!working(state)) return state.phase;
  return GOAL_OF[station?.kind] ?? (['beam', 'knock'].includes(player.job) ? player.job : 'ready');
}
export function goals(state) {
  if (!working(state)) return { [state.phase]: true };
  const jobs = openJobs(state);
  return {
    ...(jobs.beam ? { beam: usersOf(state, 'beam0').length + usersOf(state, 'beam1').length > 0 } : {}),
    ...(state.p3.knock ? { knock: true } : {}), ...(['jolt', 'shutters', 'back', 'hatch'].some(job => jobs[job]) ? { ready: true } : {}),
  };
}

export function places(state) {
  const { p3, phase } = state;
  if (phase === 'count') return [];
  if (phase === 'shut') return [...new Set(p3.jobs.filter(({ done }) => !done).map(({ lock }) => `shut-${lock}`))];
  if (phase === 'home') return [];
  return [
    ...spots(state).map(({ id }) => id), ...houseMap(p3.room).stations.filter(station => station.kind === 'ready' && stationOpen(state, station)).map(({ id }) => id),
    ...(p3.next < p3.visits.length ? ['door', 'wall'] : []),
  ];
}

const at = (state, id) => houseMap(state.p3.room).stations.find(station => station.id === id);
export function aim(state, player) {
  const { p3, phase } = state;
  if (phase === 'count') return null;
  if (phase === 'shut') { const job = jobOf(state, player); return job ? `shut-${job.lock}` : null; }
  if (phase === 'home') return player.free ? [DOOR_OUT.x, DOOR_OUT.z] : `shut-${player.lock}`;
  if (p3.knock && (state.players.length <= NO_DOORMAN || player.job === 'knock')) {
    // One or two look at the wall once, and then the phone remembers it. While one reads, the other goes to the door.
    if (state.players.length <= KEEPS_WALL && !player.read && !state.players.some(({ id, at: seat, read }) => (seat === 'door' && read) || (seat === 'wall' && id !== player.id))) return 'wall';
    if (!usersOf(state, 'door').length) return 'door';
    if (state.players.length > KEEPS_WALL && !usersOf(state, 'wall').length) return 'wall';
  }
  if (player.job === 'knock') return usersOf(state, 'door').length || alone(state) ? 'wall' : 'door';
  const jolted = p3.jolt && JOLT_AT[p3.jolt];
  if (player.job === 'jolt' && jolted) return jolted;
  const free = player.job === 'beam' ? spots(state)
    : ['win0', 'win1', 'win2', 'win3', 'back', 'hatch'].map(id => at(state, id)).filter(station => stationOpen(state, station) && (player.job === 'shutters') === isWin(station.id) && (isWin(station.id) || station.id === player.job));
  return nearest(player, free.filter(station => roomAt(state, station)))?.id ?? null;
}

function panel(state, player, { id, kind, lock }) {
  const { p3 } = state;
  const wall = () => p3.wall.map((groups, n) => [...groups, Number(p3.used.includes(n))]);
  switch (kind) {
    case 'beam': return { kind, alone: Number(alone(state)), still: Number(p3.beam.still), hands: spots(state).filter(spot => usersOf(state, spot.id).length).length + Number(alone(state)) };
    case 'wall': return { kind, wall: wall() };
    case 'door': {
      const { knock } = p3;
      const groups = knock && p3.visits[p3.next].groups;
      // Before this knock has been heard once, the dots appear one tap at a time.
      return {
        kind, knock: Number(Boolean(knock)), heard: knock ? (knock.ms >= KNOCK_MS ? groups : heard(groups, knock.ms)) : [0, 0, 0], say: player.answer ?? null,
        done: knock ? round2(Math.min(1, knock.sayMs / ANSWER_MS)) : 0,
        // One or two players cannot be everywhere, so a phone keeps what it has read.
        ...(state.players.length <= KEEPS_WALL && player.read ? { wall: wall() } : {}),
      };
    }
    case 'ready': { const [done, need] = p3.jolt === lock ? [0, 1] : p3.ready[id]; return { kind, lock, done, need, jolt: Number(p3.jolt === lock) }; }
    case 'shut': {
      const mine = p3.jobs.filter(job => job.lock === lock);
      return { kind, lock, open: Number(state.phase === 'home'), done: mine.filter(({ done }) => done).length, need: mine.length, wait: lock === 'bolt' && state.phase === 'shut' ? stillToShut(state) : 0 };
    }
    default: return null;
  }
}

/** Who has said a number. The numbers themselves wait until every chalk person is uncovered. */
function pollFor(state) {
  const { poll, tally } = state.p3;
  const done = uncovered(state) === tally;
  return { shown: uncovered(state), said: state.players.map(({ id }) => (id in poll.said ? (poll.shownMs === null ? 1 : poll.said[id]) : null)), done: Number(done) };
}

export function project(state, player, station) {
  const { p3 } = state;
  const { beam, knock } = p3;
  const view = {
    room: p3.room, beam: [round2(beam.x), round2(beam.z), Math.round(beam.a * 1000) / 1000, Number(beam.ready)],
    // One digit for each lock, in order: 1 once it is ready.
    ready: LOCKS[3].map(lock => Number(isReady(state, lock))).join(''), shades: [0, 1, 2, 3].map(n => (full(p3.ready[`win${n}`]) ? 1 : p3.ready[`win${n}`]?.[0] ? 2 : 0)).join(''), rungs: p3.ready.hatch ? round2(p3.ready.hatch[0] / p3.ready.hatch[1]) : 0,
    jolt: p3.jolt, tally: state.phase === 'count' ? uncovered(state) ?? 0 : p3.tally, ...(state.phase === 'count' ? { poll: pollFor(state) } : {}), inside: p3.inside, talk: p3.talk[0] ?? null, left: p3.visits.slice(p3.next).filter(({ friend }) => friend !== null).length, knocking: Number(Boolean(knock)),
    friends: p3.walkers.filter(({ wait }) => wait <= 0).map(({ x, z, dir }) => [round2(x), round2(z), round2(dir)]),
  };
  if (player) return { ...view, act: station ? panel(state, player, station) : state.phase === 'count' ? { kind: 'tally', mine: p3.poll.said[player.id] ?? null, shown: uncovered(state), tally: uncovered(state) ?? 0 } : null, ...(state.phase === 'shut' ? { lock: jobOf(state, player)?.lock ?? null } : state.phase === 'home' ? { lock: player.lock, free: Number(player.free) } : {}) };
  // The TV plays the knock aloud. It never says whether anyone knows it, and never shows the wall.
  return {
    ...view, wait: state.phase === 'shut' ? stillToShut(state) : 0,
    // Who has not shut their last lock yet, so the room can call them.
    late: state.phase === 'shut' ? state.players.filter(player => jobOf(state, player)).map(({ name, look }) => ({ name, look })) : [],
    knock: knock && { t: knock.ms % KNOCK_MS, round: Math.floor(knock.ms / KNOCK_MS), taps: tapTimes(p3.visits[p3.next].groups) },
  };
}

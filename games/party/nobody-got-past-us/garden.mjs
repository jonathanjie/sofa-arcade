/** Part one: shut the tomb. Five locks, then the night watch in watch.mjs, then the quake in rules.mjs. */
import { BELL_SPOTS, FIRES, GARDEN, LOCKS, PLACES, PLACE_IDS, ROCK_SPOTS, TIRZAH } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { follow } from '../bethlehem-dossier/core.mjs';
import {
  TIRZAH_NAME, alone, awake, callIdle, closeStations, kindOf, near, nearest, newLocks, numberOf, progress, round2, runSilver, say, shareJobs, shutCount, shutLock, sign, take, tell, usersOf, wayTo,
} from './core.mjs';
import { SEAL_POSTS, createBells, createGaps, createRopes, createSeal, crosses, fillGaps, gapCount, pathCount, ropeCount, sealMatches, stepsApart } from './puzzles.mjs';
import * as watch from './watch.mjs';

export const PULL_MS = 2_000;
const WIND_MS = { calm: [6_000, 10_000], lean: 1_400, blow: 2_400 };
/** Feet that were already moving when the wind arrives have this long to stop. */
const WIND_GRACE_MS = 350;
/** Wind comes sooner while somebody carries a torch. */
const TORCH_WIND = 1.8;
const CALL_PULL_MS = 14_000;
/** A right print stays up this long before the seal goes into a hand. */
const PRINT_MS = 2_400;
/** Alone, Tirzah carries things for a job that you have started. She waits this long before each. */
const TIRZAH_MS = 5_000;
const TIRZAH_SPEED = 3;
const TRIP = 1;
const WEIGHTS = { ropes: 2, seal: 3, bells: 2, fires: 2, gaps: 2 };
const PULLERS = 4;
/** Above this many players, a post has its hook on one side and its dots on the other. */
const SPLIT_POSTS = 8;

export const fireCount = players => (players < 2 ? 3 : players < 9 ? 4 : 6);
const firesOf = ({ fires }) => FIRES.slice(0, fires.lit.length);
const pathsOf = ({ bells }) => PLACE_IDS.filter(place => place in bells.posts);
const building = state => state.phase === 'locks';
const isOpen = (state, lock) => building(state) && !state.p1.locks[lock].shut;
const allTied = ({ ends }) => !ends.flat().includes(null);
/** Always two, unless somebody plays alone. */
const pullersNeeded = state => (alone(state) ? 1 : Math.min(PULLERS, Math.max(2, Math.ceil(state.players.length / 5))));

export function create(state, random) {
  const { size } = state;
  const ropes = createRopes(random, ropeCount(size));
  const seal = createSeal(random);
  const bells = createBells(random, pathCount(size));
  const gaps = createGaps(random, gapCount(size));
  state.phase = 'locks';
  state.p1 = {
    locks: newLocks(1),
    // `ends` are the two rings each rope is tied to, or null. `pullMs` counts once every rope is tied.
    ropes: { ...ropes, ends: ropes.knots.map(() => [null, null]), pullMs: 0 },
    seal: { ...seal, cut: Array.from({ length: 4 }, () => ({ hook: 0, dots: 0 })), said: null, done: false, holdMs: 0, by: null },
    bells: { ...bells, hung: Object.fromEntries(Object.keys(bells.posts).map(place => [place, null])), tested: {} },
    fires: { lit: Array(fireCount(size)).fill(0) },
    gaps: { needs: gaps.needs, filled: Object.fromEntries(Object.keys(gaps.needs).map(place => [place, []])) },
    wind: { phase: 'calm', ms: 9_000 },
    // Alone, `task` is what she is carrying, and where to.
    tirzah: { ...TIRZAH[1], dir: 0, ms: 0, task: null, route: [] },
    seeds: Array.from({ length: 24 }, () => random()), night: null, log: [],
  };
  state.floor = [
    ...gaps.rocks.map((size, n) => ({ id: `rock${n}-${size}`, x: ROCK_SPOTS[n][0], z: ROCK_SPOTS[n][1] })),
    ...bells.bells.map((note, n) => ({ id: `bell${n}`, x: BELL_SPOTS[n][0], z: BELL_SPOTS[n][1] })),
  ];
}

/** Nothing here waits for people who have left: every count uses who is present now. The watch hands out less trouble. */
export function shrink(state) { if (state.p1.night) watch.shrink(state); }

export const spots = state => (state.p1.night ? watch.spots(state) : []);

export function stationOpen(state, station, player) {
  const { p1 } = state;
  const { kind, place } = station;
  if (kind === 'well') return player?.pouch === 1 && !player.item;
  if (!building(state)) return watch.stationOpen(state, station, player);
  switch (kind) {
    case 'ropes': return isOpen(state, 'ropes');
    case 'seal': return isOpen(state, 'seal') && !p1.seal.done;
    case 'stone': return isOpen(state, 'seal') && (!player || player.item === 'stamp');
    case 'post': return (isOpen(state, 'seal') && !p1.seal.done && SEAL_POSTS.includes(place)) || (isOpen(state, 'bells') && place in p1.bells.posts);
    case 'hut': return isOpen(state, 'fires') && (!player || !player.item || player.item === 'torch');
    case 'fire': return isOpen(state, 'fires') && p1.fires.lit[numberOf(station.id)] === 0 && (!player || player.item === 'torch');
    case 'gap': return isOpen(state, 'gaps') && place in p1.gaps.needs && (!player || kindOf(player.item) === 'rock' || (!player.item && p1.gaps.filled[place].length > 0));
    default: return false;
  }
}

const sum = list => list.reduce((total, size) => total + size, 0);
const sizeOf = item => Number(item.at(-1));

/** A lock is shut for good. Anything still lying about for it goes away. */
function finish(state, lock) {
  const { p1 } = state;
  shutLock(state, lock);
  progress(state, lock);
  const spare = { bells: 'bell', gaps: 'rock', fires: 'torch' }[lock];
  if (spare) {
    state.floor = state.floor.filter(({ id }) => kindOf(id) !== spare);
    for (const player of state.players) if (kindOf(player.item) === spare) player.item = null;
  }
  closeStations(state, { spots, stationOpen });
  if (shutCount(p1.locks) === LOCKS[1].length) watch.begin(state);
}

/** What a press of the button does here at once. Returns true when that was all of it. */
export function use(state, player, { id, kind, place }) {
  const { p1 } = state;
  if (kind === 'stone') {
    player.item = null;
    sign(p1.locks.seal, player);
    finish(state, 'seal');
    return true;
  }
  if (kind === 'hut') {
    player.item = player.item === 'torch' ? null : 'torch';
    tell(state, player.item ? 'light' : 'drop', '');
    return true;
  }
  if (kind === 'fire') {
    p1.fires.lit[numberOf(id)] = 1;
    player.item = null;
    sign(p1.locks.fires, player);
    progress(state, 'fires');
    tell(state, 'light', '');
    if (p1.fires.lit.every(Boolean)) finish(state, 'fires');
    return true;
  }
  if (kind === 'gap') { workGap(state, player, place); return true; }
  return false;
}

function workGap(state, player, place) {
  const { locks, gaps: { needs, filled } } = state.p1;
  if (!player.item) {
    take(state, player, filled[place].pop());
    tell(state, 'take', '');
    return;
  }
  const room = needs[place] - sum(filled[place].map(sizeOf));
  if (sizeOf(player.item) > room) { say(state, player, room ? 'Too tall. Try a smaller rock.' : 'This gap is full.'); tell(state, 'wrong', ''); return; }
  filled[place].push(player.item);
  player.item = null;
  sign(locks.gaps, player);
  tell(state, 'fit', '');
  checkWall(state, place);
}
function checkWall(state, place) {
  const { needs, filled } = state.p1.gaps;
  if (sum(filled[place].map(sizeOf)) === needs[place]) progress(state, 'gaps');
  if (Object.entries(needs).every(([at, need]) => sum(filled[at].map(sizeOf)) === need)) finish(state, 'gaps');
}

export function label(state, player, station) {
  const { kind, place } = station;
  if (kind === 'gap' && building(state)) return { label: player.item ? 'Put the rock in' : 'Lift a rock out' };
  if (kind === 'hut' && player.item === 'torch') return { label: 'Put the torch out' };
  if (kind === 'post' && building(state) && kindOf(player.item) === 'bell' && place in state.p1.bells.posts) return { label: 'Try the bell here' };
  return watch.label(state, player, station);
}

/** With nine or more, two people at a post stand on two sides of it. */
const split = state => state.size > SPLIT_POSTS;
export function sat(state, player, { kind, id }) {
  if (kind === 'post') player.side = usersOf(state, id).some(other => other !== player && !other.side) ? 1 : 0;
  watch.sat(state, player, { kind, id });
}

/* What people do in a panel. */

function workRopes(state, player, input) {
  const { ropes, locks } = state.p1;
  const { rings, rusted, knots, ends } = ropes;
  if (input.kind === 'hold') { player.holding = input.on && allTied(ropes); return; }
  // `tie` puts one end of a rope on a ring, or takes it off with -1.
  if (input.kind !== 'tie' || input.n >= knots.length || input.ring >= rings) return;
  const { n, end, ring } = input;
  if (ring < 0) { ends[n][end] = null; ropes.pullMs = 0; return; }
  const other = ends[n][1 - end];
  const taken = ends.some((pair, rope) => pair.some((at, side) => at === ring && !(rope === n && side === end)));
  const refuse = text => { say(state, player, text); tell(state, 'wrong', ''); };
  if (rusted.includes(ring)) { refuse('That ring is rusted through.'); return; }
  if (taken) { refuse('That ring has a rope.'); return; }
  if (other !== null && stepsApart(ring, other, rings) !== knots[n]) { refuse('This rope does not reach.'); return; }
  if (other !== null && ends.some((pair, rope) => rope !== n && !pair.includes(null) && crosses(pair, [ring, other]))) { refuse('Ropes must not cross.'); return; }
  ends[n][end] = ring;
  if (other === null) return;
  sign(locks.ropes, player);
  // Only a rope that lies right helps, but nobody is told which that is.
  if (ends.filter(pair => !pair.includes(null)).length > (ropes.best ?? 0)) { ropes.best = (ropes.best ?? 0) + 1; progress(state, 'ropes'); }
  tell(state, 'fit', '');
}

function workSeal(state, player, input) {
  const { seal, locks } = state.p1;
  if (seal.said === 4) return;
  if (input.kind === 'cut') { Object.assign(seal.cut[input.corner], { hook: input.hook, dots: input.dots }); seal.said = null; }
  if (input.kind !== 'print' || seal.said !== null) return;
  seal.said = sealMatches(seal.cut, seal.answer);
  sign(locks.seal, player);
  tell(state, 'print', seal.said === 4 ? '4 of 4 match! That is the seal.' : `${seal.said} of 4 match.`);
  if (seal.said > (seal.best ?? 0)) { seal.best = seal.said; progress(state, 'seal'); }
  if (seal.said === 4) Object.assign(seal, { holdMs: PRINT_MS, by: player.id });
}
/** Everyone sees that it is right, and then the cutter has it in hand. */
function finishSeal(state, dt) {
  const { seal } = state.p1;
  if (!seal.holdMs) return;
  seal.holdMs = Math.max(0, seal.holdMs - dt);
  if (seal.holdMs) return;
  seal.done = true;
  closeStations(state, { spots, stationOpen });
  const cutter = state.players.find(({ id }) => id === seal.by);
  if (cutter) take(state, cutter, 'stamp'); else state.floor.push({ id: 'stamp', x: 9.8, z: 4.6 });
}

function workPost(state, player, input, place) {
  const { bells } = state.p1;
  if (input.kind === 'round') { player.side = 1 - player.side; return; }
  if (input.kind !== 'hang' || !isOpen(state, 'bells') || !(place in bells.posts)) return;
  const old = bells.hung[place];
  if (kindOf(player.item) !== 'bell') {
    // With empty hands, `hang` takes the bell down again.
    if (old === null || player.item) return;
    player.item = `bell${old}`;
    bells.hung[place] = null;
  } else {
    bells.hung[place] = numberOf(player.item);
    player.item = old === null ? null : `bell${old}`;
    sign(state.p1.locks.bells, player);
  }
  delete bells.tested[place];
  tell(state, 'fit', '');
}

export function operate(state, player, input, station) {
  if (!building(state)) { watch.operate(state, player, input, station); return; }
  if (station.kind === 'ropes') workRopes(state, player, input);
  if (station.kind === 'seal') workSeal(state, player, input);
  if (station.kind === 'post') workPost(state, player, input, station.place);
}

/* What moves by itself. */

/** Somebody has walked under a bell that has not rung yet. */
function testBells(state) {
  const { bells } = state.p1;
  if (!isOpen(state, 'bells')) return;
  for (const place of pathsOf(state.p1)) {
    const hung = bells.hung[place];
    const [x, z] = PLACES[place].trip;
    const walker = hung !== null && !(place in bells.tested) && state.players.find(player => player.walking && near(player, { x, z }, TRIP));
    if (!walker) continue;
    const right = bells.bells[hung] === bells.posts[place];
    bells.tested[place] = Number(right);
    if (right) progress(state, 'bells');
    tell(state, right ? 'ring' : 'clank', right ? '' : `Clank! ${walker.name}, that bell is wrong.`);
  }
  if (pathsOf(state.p1).every(place => bells.tested[place])) finish(state, 'bells');
}

function blowWind(state, dt) {
  const { wind, seeds } = state.p1;
  wind.ms -= wind.phase === 'calm' && state.players.some(({ item, walking }) => item === 'torch' && walking) ? dt * TORCH_WIND : dt;
  if (wind.ms > 0) return;
  if (wind.phase === 'calm') { Object.assign(wind, { phase: 'lean', ms: WIND_MS.lean }); return; }
  if (wind.phase === 'lean') { Object.assign(wind, { phase: 'blow', ms: WIND_MS.blow }); tell(state, 'wind', ''); return; }
  const [least, most] = WIND_MS.calm;
  wind.n = (wind.n ?? 0) + 1;
  Object.assign(wind, { phase: 'calm', ms: least + (most - least) * seeds[wind.n % seeds.length] });
}
function blowTorches(state) {
  const { wind } = state.p1;
  if (wind.phase !== 'blow' || wind.ms > WIND_MS.blow - WIND_GRACE_MS) return;
  for (const player of state.players) if (player.item === 'torch' && player.walking) {
    player.item = null;
    say(state, player, 'The wind blew it out. Stand still next time.');
    tell(state, 'blown', `Whoosh! ${player.name}’s torch is out.`);
  }
}

function pullRopes(state, dt) {
  const { ropes, locks } = state.p1;
  if (!isOpen(state, 'ropes')) return;
  const hands = !allTied(ropes) ? [] : usersOf(state, 'ropes').filter(({ holding }) => holding);
  const short = pullersNeeded(state) - hands.length;
  ropes.pullMs = short <= 0 ? ropes.pullMs + dt : 0;
  // Tied, and somebody pulls, but not enough people: the whole room hears it.
  ropes.shortMs = short > 0 && hands.length ? (ropes.shortMs ?? CALL_PULL_MS - 1_500) + dt : ropes.shortMs;
  if (ropes.shortMs >= CALL_PULL_MS) { ropes.shortMs = 0; tell(state, 'help', `The ropes are ready! ${short} more to pull.`); }
  if (ropes.pullMs < PULL_MS) return;
  for (const player of hands) sign(locks.ropes, player);
  finish(state, 'ropes');
}

const wallFull = ({ gaps: { needs, filled } }, place) => sum(filled[place].map(sizeOf)) === needs[place];
/** What Tirzah could carry next: a bell or the rocks for one place, once the player has got one right without her. */
function nextTask(state) {
  const { bells, gaps } = state.p1;
  const [player] = state.players;
  const far = places => places.sort((a, b) => Math.hypot(PLACES[b].post[0] - player.x, PLACES[b].post[1] - player.z) - Math.hypot(PLACES[a].post[0] - player.x, PLACES[a].post[1] - player.z));
  if (isOpen(state, 'bells') && pathsOf(state.p1).some(place => bells.tested[place])) {
    for (const place of far(pathsOf(state.p1).filter(other => bells.hung[other] === null && player.at !== `post-${other}`))) {
      const bell = state.floor.find(({ id }) => kindOf(id) === 'bell' && bells.bells[numberOf(id)] === bells.posts[place]);
      if (bell) return { lock: 'bells', place, items: [bell.id] };
    }
  }
  const walls = Object.keys(gaps.needs);
  if (isOpen(state, 'gaps') && walls.some(place => wallFull(state.p1, place))) {
    // She takes only rocks that still leave a way to fill the rest.
    const rocks = state.floor.filter(({ id }) => kindOf(id) === 'rock').map(({ id }) => id);
    if (kindOf(player.item) === 'rock') rocks.push(player.item);
    const fit = fillGaps(rocks.map(sizeOf), walls.map(place => gaps.needs[place] - sum(gaps.filled[place].map(sizeOf))));
    if (fit) for (const place of far(walls.filter(other => !wallFull(state.p1, other)))) {
      const items = rocks.filter((_, n) => walls[fit[n]] === place);
      if (items.length && !items.includes(player.item)) return { lock: 'gaps', place, items };
    }
  }
  return null;
}
/** She fetches and carries, on foot, so nobody wonders who did it. She never starts a job. */
function runTirzah(state, dt) {
  const { tirzah, locks, bells, gaps } = state.p1;
  const going = spot => { tirzah.route = wayTo(GARDEN, tirzah, spot) ?? [[spot.x, spot.z]]; };
  if (tirzah.task && locks[tirzah.task.lock].shut) { tirzah.task = null; going(TIRZAH[1]); }
  if (tirzah.route.length) { follow(tirzah, TIRZAH_SPEED, dt); if (tirzah.route.length) return; }
  const { task } = tirzah;
  if (task) {
    const { lock, place, items } = task;
    tirzah.task = null;
    going(TIRZAH[1]);
    sign(locks[lock], TIRZAH_NAME);
    if (lock === 'bells') {
      if (bells.hung[place] !== null) { state.floor.push(...items.map(id => ({ id, x: tirzah.x, z: tirzah.z }))); return; }
      Object.assign(bells.hung, { [place]: numberOf(items[0]) });
      bells.tested[place] = 1;
      progress(state, 'bells');
      tell(state, 'ring', 'Tirzah: That one rings true.');
    } else if (sum(items.map(sizeOf)) > gaps.needs[place] - sum(gaps.filled[place].map(sizeOf))) state.floor.push(...items.map((id, n) => ({ id, x: tirzah.x + n * 0.6, z: tirzah.z })));
    else { gaps.filled[place].push(...items); tell(state, 'fit', 'Tirzah: That gap is full.'); checkWall(state, place); }
    return;
  }
  const next = alone(state) ? nextTask(state) : null;
  tirzah.ms = next ? tirzah.ms + dt : 0;
  if (tirzah.ms < TIRZAH_MS) return;
  tirzah.ms = 0;
  tirzah.task = next;
  state.floor = state.floor.filter(({ id }) => !next.items.includes(id));
  const [x, z] = next.lock === 'bells' ? PLACES[next.place].trip : [(PLACES[next.place].gap[0] * 4 + PLACES[next.place].inner[0]) / 5, (PLACES[next.place].gap[1] * 4 + PLACES[next.place].inner[1]) / 5];
  going({ x, z });
  tell(state, 'help', next.lock === 'bells' ? `Tirzah: Like that! I will do the ${PLACES[next.place].name.toLowerCase()} bell.` : `Tirzah: I will fill the ${PLACES[next.place].name.toLowerCase()} gap.`);
}

/** Returns true when the garden is done and the ground is about to shake. */
export function step(state, dt) {
  runSilver(state);
  if (!building(state)) return watch.step(state, dt);
  // Whoever has started something keeps that job.
  for (const player of state.players) { const lock = doing(state, player); if (lock && isOpen(state, lock)) Object.assign(player, { job: lock, jobAt: state.elapsedMs }); }
  shareJobs(state, Object.fromEntries(Object.entries(WEIGHTS).filter(([lock]) => isOpen(state, lock))));
  callIdle(state, player => ({ ropes: 'the stone', seal: 'the seal', bells: 'the bells', fires: 'the fires', gaps: 'the wall' }[player.job]));
  // Everyone remembers which posts they have seen, and where they have already tried the bell in their hand.
  for (const player of state.players) {
    if (player.tried?.bell !== player.item) player.tried = null;
    if (!player.at?.startsWith('post-')) continue;
    const place = player.at.slice(5);
    if (state.p1.seal.posts[place]) player.rub[place] = 1;
    if (kindOf(player.item) !== 'bell') continue;
    player.tried ??= { bell: player.item, places: [] };
    if (!player.tried.places.includes(place)) player.tried.places.push(place);
  }
  if (isOpen(state, 'fires')) { blowWind(state, dt); blowTorches(state); }
  finishSeal(state, dt);
  testBells(state);
  pullRopes(state, dt);
  if (building(state)) runTirzah(state, dt);
  return false;
}

/* What each screen may see. */

const JOB_OF = { rock: 'gaps', bell: 'bells', torch: 'fires', stamp: 'seal', ropes: 'ropes', bench: 'seal' };
/** The lock this player is plainly working on, if any. */
function doing(state, player) { return JOB_OF[kindOf(player.item) ?? player.at] ?? null; }

const LOCK_OF = { ropes: 'ropes', seal: 'seal', post: 'seal', stone: 'seal' };
export function goalOf(state, player, station) {
  if (!building(state)) return watch.goalOf(state, player, station);
  if (player.item) return doing(state, player);
  if (station?.kind === 'post' && !(isOpen(state, 'seal') && SEAL_POSTS.includes(station.place))) return 'bells';
  return LOCK_OF[station?.kind] ?? player.job ?? 'ropes';
}
export function goals(state) {
  if (!building(state)) return watch.goals(state);
  return Object.fromEntries(LOCKS[1].filter(lock => isOpen(state, lock)).map(lock => [lock, awake(state).some(player => player.job === lock)]));
}

/** The places that matter now, for the gold rings on both screens. Only open jobs have one. */
export function places(state) {
  if (!building(state)) return watch.places(state);
  const { bells, fires, gaps, seal } = state.p1;
  return [
    ...(isOpen(state, 'ropes') ? ['ropes'] : []), ...(isOpen(state, 'seal') ? (seal.done ? ['stone'] : ['bench', ...SEAL_POSTS.map(place => `post-${place}`).filter(id => !(isOpen(state, 'bells') && id.slice(5) in bells.posts && !bells.tested[id.slice(5)]))]) : []),
    ...(isOpen(state, 'bells') ? pathsOf(state.p1).filter(place => !bells.tested[place]).map(place => `post-${place}`) : []),
    ...(isOpen(state, 'fires') ? ['hut', ...fires.lit.flatMap((lit, n) => (lit ? [] : [`fire${n}`]))] : []),
    ...(isOpen(state, 'gaps') ? Object.keys(gaps.needs).filter(place => sum(gaps.filled[place].map(sizeOf)) < gaps.needs[place]).map(place => `gap-${place}`) : []),
  ];
}

const at = id => GARDEN.stations.find(station => station.id === id);
const loose = (state, kind) => state.floor.filter(({ id }) => kindOf(id) === kind);
const to = spot => spot && (spot.kind ? spot.id : [round2(spot.x), round2(spot.z)]);

/** Where this player's gold arrow leads: a station's id, or a spot. */
/** The gaps that still have room for this rock. */
const gapsFor = ({ needs, filled }, rock) => Object.keys(needs).filter(place => needs[place] - sum(filled[place].map(sizeOf)) >= sizeOf(rock));

export { pressAgain, seatPrompt } from './watch.mjs';
export function aim(state, player) {
  if (!building(state)) return watch.aim(state, player);
  const { bells, fires, gaps, ropes, seal } = state.p1;
  const kind = kindOf(player.item);
  if (kind === 'stamp') return 'stone';
  if (kind === 'torch') return to(nearest(player, firesOf(state.p1).filter((_, n) => !fires.lit[n]).map(({ id }) => at(id))));
  if (kind === 'rock') {
    return to(nearest(player, gapsFor(gaps, player.item).map(place => at(`gap-${place}`)))) ?? null;
  }
  const untested = pathsOf(state.p1).filter(place => bells.hung[place] !== null && !(place in bells.tested)).map(place => ({ x: PLACES[place].trip[0], z: PLACES[place].trip[1] }));
  if (kind === 'bell') {
    const open = pathsOf(state.p1).filter(place => bells.hung[place] === null || bells.tested[place] === 0);
    const fresh = open.filter(place => !player.tried?.places.includes(place));
    return to(nearest(player, (fresh.length ? fresh : open).map(place => at(`post-${place}`))));
  }
  if (untested.length && player.job === 'bells') return to(nearest(player, untested));
  // Every rope is tied, and one more pair of hands would finish it.
  if (isOpen(state, 'ropes') && allTied(ropes) && usersOf(state, 'ropes').length < pullersNeeded(state)) return 'ropes';
  const mine = aimFor(state, player, player.job);
  if (mine) return mine;
  // There is nothing left to fetch for that lock, so lend a hand with another.
  for (const lock of ['seal', 'bells', 'gaps', 'fires']) { const spot = lock !== player.job && isOpen(state, lock) && aimFor(state, player, lock); if (spot) return spot; }
  if (isOpen(state, 'ropes')) return 'ropes';
  return isOpen(state, 'seal') && !seal.done ? nearest(player, SEAL_POSTS.map(place => at(`post-${place}`))).id : null;
}
/** Where this lock needs one more, or null when everything for it is in somebody’s hands. */
function aimFor(state, player, lock) {
  const { bells, fires, gaps, seal } = state.p1;
  switch (lock) {
    case 'ropes': return usersOf(state, 'ropes').length < 5 ? 'ropes' : null;
    case 'fires': return state.players.filter(({ item }) => item === 'torch').length < fires.lit.filter(lit => !lit).length ? 'hut' : null;
    // Rocks only come out again once no rock that is left fits anywhere.
    case 'gaps': return to(nearest(player, loose(state, 'rock').filter(({ id }) => gapsFor(gaps, id).length))) ?? (state.players.some(({ item }) => kindOf(item) === 'rock' && gapsFor(gaps, item).length) ? null : to(nearest(player, Object.keys(gaps.needs).filter(place => gaps.filled[place].length).map(place => at(`gap-${place}`)))));
    case 'bells': return to(nearest(player, loose(state, 'bell'))) ?? to(nearest(player, pathsOf(state.p1).filter(place => bells.tested[place] === 0).map(place => at(`post-${place}`))));
    case 'seal': {
      if (seal.done) return to(nearest(player, loose(state, 'stamp')));
      if (!alone(state) && !usersOf(state, 'bench').length) return 'bench';
      const free = SEAL_POSTS.filter(place => !usersOf(state, `post-${place}`).length);
      // First a post that nobody has seen yet, then any that nobody is reading out.
      const unread = free.filter(place => !state.players.some(({ rub }) => rub[place]));
      return to(nearest(player, (unread.length || alone(state) ? unread : free).map(place => at(`post-${place}`)))) ?? (usersOf(state, 'bench').length ? null : 'bench');
    }
    default: return null;
  }
}

/** What the open panel shows. This is the only place a clue ever leaves the host, and only to whoever is there. */
function panel(state, player, station) {
  const { p1 } = state;
  const { ropes, seal, bells } = p1;
  if (!building(state)) return watch.panel(state, player, station);
  switch (station.kind) {
    case 'ropes': return {
      kind: 'ropes', rings: ropes.rings, rusted: ropes.rusted, knots: ropes.knots, ends: ropes.ends, pull: round2(ropes.pullMs / PULL_MS),
      hands: usersOf(state, 'ropes').filter(({ holding }) => holding).length, need: pullersNeeded(state), on: Number(player.holding),
    };
    case 'seal': return {
      kind: 'seal', cut: seal.cut.map(({ hook, dots }) => [hook, dots]), said: seal.said,
      // Alone, the phone keeps a rubbing of every post that has been read.
      ...(alone(state) ? { rub: Object.keys(player.rub).map(place => { const { corner, hook, dots } = seal.posts[place]; return [place, corner, hook, dots]; }) } : {}),
    };
    case 'post': {
      const { place } = station;
      const face = isOpen(state, 'seal') && !seal.done && seal.posts[place];
      const ringing = isOpen(state, 'bells') && place in bells.posts;
      const carving = face && { corner: face.corner, ...(!split(state) || !player.side ? { hook: face.hook } : {}), ...(!split(state) || player.side ? { dots: face.dots } : {}) };
      return {
        kind: 'post', place, ...(carving ? { carving, sides: Number(split(state)) } : {}),
        ...(ringing ? { note: bells.posts[place], hung: bells.hung[place] === null ? null : bells.bells[bells.hung[place]], tested: bells.tested[place] ?? null } : {}),
      };
    }
    default: return null;
  }
}

/** What both screens may know. Nothing here gives anything away. */
function shared(state) {
  const { fires, gaps, bells, tirzah } = state.p1;
  return {
    fires: fires.lit.join(''), gaps: Object.entries(gaps.needs).map(([place, need]) => [place, need, gaps.filled[place].map(sizeOf)]),
    // Which bell hangs where. Its note is a secret.
    hung: pathsOf(state.p1).map(place => [place, bells.hung[place], bells.tested[place] ?? null]),
    tirzah: [tirzah.x, tirzah.z, tirzah.dir], ...(building(state) ? {} : watch.shared(state)),
  };
}

export function project(state, player, station) {
  const { p1 } = state;
  const view = shared(state);
  if (player) {
    const { wind, bells } = p1;
    return {
      ...view, act: station ? panel(state, player, station) : null,
      // The trees lean on the TV first. A player alone sees them lean on the phone too.
      wind: isOpen(state, 'fires') ? (wind.phase === 'blow' ? 2 : wind.phase === 'lean' && alone(state) ? 1 : 0) : 0,
      ...(kindOf(player.item) === 'bell' ? { bell: bells.bells[numberOf(player.item)] } : {}),
      ...(building(state) ? {} : watch.forPhone(state, player)),
    };
  }
  const { ropes, wind, seal } = p1;
  return {
    ...view, wind: isOpen(state, 'fires') ? ['calm', 'lean', 'blow'].indexOf(wind.phase) : 0,
    ropes: { rings: ropes.rings, rusted: ropes.rusted, knots: ropes.knots, ends: ropes.ends, pull: round2(ropes.pullMs / PULL_MS) }, sealed: Number(seal.done),
    ...(building(state) ? {} : watch.forTv(state)),
  };
}

/**
 * Part three: Get the family out. Bring lambs to the shepherds, knock like a friend, then lead the family to the Egypt road by lantern.
 * Patrols walk the streets all the while, and come to any noise.
 */
import {
  EGYPT_ROAD, HOUSES, LAMB_SPOTS, NODES, PATROLS, PLINTHS, STREETS, TOWN,
} from '../../../ui/party/games/bethlehem-dossier/town-map.mjs';
import { SHEPHERDS, TALES, factText } from '../../../ui/party/games/bethlehem-dossier/copy.mjs';
import { hidden, within } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import {
  DASH_STUN_MS, ESCAPE_MS, JAM_MS, NOTICE_MS, canSee, closeStations, follow, freeStations, isCrowd, kindOf, lateness, letGo, near, nearest, progress, round2, sendBack, sooner, stationOf, tell, townStunMs,
  turnPage, turnTo, usersOf, watch,
} from './core.mjs';
import { ROOFS, SIGNS, YARDS, createKnocks } from './puzzles-new.mjs';
import { shuffle } from './puzzles.mjs';

/** The shepherds, in the order of their facts: one knows the roof and the other the yard. */
const FOLDS = ['foldW', 'foldE'];
const LADDERS = ['ladder0', 'ladder1'];
const BELLS = ['bell0', 'bell1'].map(stationOf);
const TORCHES = PLINTHS.map((_, n) => stationOf(`torch${n}`));
/** Putting out both torches of a pair opens a road from any house. */
export const ROADS = [[0, 3], [0, 5], [1, 2], [1, 4]];

export const EYES = { sight: 5, cos: Math.cos(40 * Math.PI / 180) };
/** Late in the night every patrol walks up to this much faster. */
const LATE_HURRY = 0.1;
/** A patrol that has been called hurries, and looks round for a while when it gets there. */
const HURRY = 1.2;
const LOOK_MS = 4_000;
const SWEEP = Math.PI / 3;

/** A stick pushed this far for this long startles a lamb. Then it is quiet for a while. */
const FULL_STRIDE = 0.6;
const BLEAT_MS = 400;
const BLEAT_REST_MS = 4_000;

const DOUSE_MS = 3_000;
const RELIGHT_MS = 90_000;
/** Patrols only light torches again when there are this many clerks to guard them. */
const RELIGHT_CROWD = 6;
const TORCH_REACH = 2.5;

const RING_MS = 250;
const RINGS = 12;
/** The count is judged once the bell has been quiet this long. */
const HUSH_MS = 1_800;
const BELL_REST_MS = 20_000;
/** A patrol that answers its own number stares at the bell this long. */
const ANSWER_MS = 15_000;

const FAMILY_SPEED = 1.8;
const FAMILY_GAP = 1.2;
/** They join a lantern this near, and lose heart when it is further ahead than their patience. */
const JOIN = 2;
const PATIENCE = 6;
const TRAIL = 120;
/** Nobody notices them once they have stood still this long. */
const STILL_MS = 600;

const lambsFor = count => (count > 9 ? 4 : count > 5 ? 3 : isCrowd(count) ? 2 : 1);
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const spotOf = ([x, z]) => ({ x, z });
const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const lambsLeft = ({ folds }) => folds.reduce((sum, { got, need }) => sum + need - got, 0);
const indexOf = ({ id }) => Number(id.replace(/\D/g, ''));

/** Lay out the town. The same seed gives the same answers. */
export function create(state, random) {
  const spots = shuffle(LAMB_SPOTS, random);
  const need = lambsFor(state.size);
  state.phase = 'find';
  state.p3 = {
    folds: FOLDS.map(() => ({ got: 0, need })),
    knocks: createKnocks(random), doorsUntil: 0, said: null, woken: null,
    // Whoever has watched the hills needs no arrow back to them.
    watched: [],
    torches: TORCHES.map(() => ({ outAt: null, ms: 0 })),
    bells: BELLS.map(() => ({ count: 0, lastAt: 0, restUntil: 0 })),
    patrols: PATROLS.filter(({ crowd }) => !crowd || isCrowd(state.size)).map(({ kind, loop }) => (
      { kind, ...spotOf(loop[0]), dir: facing(spotOf(loop[0]), spotOf(loop[1])), next: 0, route: [], call: null })),
    family: null, warned: false,
  };
  spots.slice(0, lambsLeft(state.p3)).forEach(([x, z], n) => state.floor.push({ id: `lamb${n}`, x, z }));
}

/** Fewer clerks never have more left to do. Runs when someone leaves. */
export function shrink(state) {
  const cap = townStunMs(state.players.length);
  for (const player of state.players) player.stunMs = Math.min(player.stunMs, cap);
  if (state.phase !== 'find') return;
  const most = lambsFor(Math.min(state.size, state.players.length));
  state.p3.folds.forEach((fold, n) => {
    if (fold.got >= fold.need) return;
    fold.need = Math.max(fold.got, Math.min(fold.need, most));
    if (fold.got === fold.need) shareFact(state, n);
  });
  const held = state.players.filter(({ item }) => kindOf(item) === 'lamb').length;
  sendBack(state, 'lamb', Math.max(0, lambsLeft(state.p3) - held));
  tidy(state);
}

export function stationOpen({ phase, p3 }, station) {
  const { id, kind } = station;
  if (kind === 'hay') return true;
  if (phase === 'away') return false;
  if (kind === 'bell') return true;
  if (kind === 'torch') return p3.torches[indexOf(station)].outAt === null;
  if (phase !== 'find') return false;
  if (kind === 'fold') { const { got, need } = p3.folds[FOLDS.indexOf(id)]; return got < need; }
  return kind === 'knock' || kind === 'hills';
}

/** Lambs are no use once both shepherds are content, nor the lantern once the family is away. */
function tidy(state) {
  closeStations(state, stationOpen);
  const useful = { lamb: state.phase === 'find' && lambsLeft(state.p3) > 0, lantern: state.phase === 'lead' };
  state.floor = state.floor.filter(({ id }) => useful[kindOf(id)]);
  for (const player of state.players) if (player.item && !useful[kindOf(player.item)]) player.item = null;
}

/** Tell the next tales of the night Jesus was born. Without a `count`, tell all that are left. */
export function tellTales(state, count = TALES.length) {
  for (const page of TALES.slice(state.told, state.told + count).flat()) turnPage(state, page);
  state.told = Math.min(TALES.length, state.told + count);
}

// A larger flock can come home one lamb at a time. Amos counts them in.
// Uri knows each at a glance. The last arrival always gets the house clue.
const GREETINGS = [
  ['One. Stay counted this time.', 'Two. I know that bleat.', 'Three. My knees thank you.'],
  ['I know those ears!', 'Look at that muddy nose!', 'There’s my little runner!'],
];
function shareFact(state, n) {
  progress(state, 'find', 'lambs');
  tell(state, 'clue', `${SHEPHERDS[n]} says, “${factText(state.case.facts[n])}”`);
  if (state.told >= TALES.length) return;
  // Either fold can finish first. If a departure completes both together,
  // the second memory waits until the escape but keeps its own speaker.
  state.tellers ??= [];
  state.tellers[state.told] = n;
  if (state.stage === 'play') tellTales(state, 1);
}

/** Hand over a lamb. Nobody stays with a shepherd, so the press of the button is always used up. */
export function use(state, player, { id, kind }) {
  if (kind !== 'fold') return false;
  if (kindOf(player.item) !== 'lamb') return true;
  const n = FOLDS.indexOf(id);
  const fold = state.p3.folds[n];
  player.item = null;
  player.lambs++;
  fold.got++;
  if (fold.got === fold.need) shareFact(state, n);
  else {
    progress(state, 'lambs');
    tell(state, 'fit', `${SHEPHERDS[n]} says, “${GREETINGS[n][fold.got - 1]}”`);
  }
  tidy(state);
  return true;
}

/** What the button says here, when it isn't the station's usual line. */
export function label(_state, player, station) {
  if (station.kind !== 'fold') return null;
  return kindOf(player.item) === 'lamb' ? { label: station.label } : { label: 'He has lost his lambs', busy: true };
}

/* Patrols. They keep to the streets and lanes, and those cross at NODES. */

/** From anywhere on the streets to a crossing, with one corner on the way. */
function wayTo({ x, z }, [toX, toZ]) {
  const inStreet = STREETS.some(street => Math.abs(street.z - z) < 1e-3);
  return [inStreet ? [toX, z] : [x, toZ], [toX, toZ]];
}
const walkTo = (from, [x, z]) => Math.abs(from.x - x) + Math.abs(from.z - z);
const closest = (list, distance) => list.reduce((best, each) => (distance(each) < distance(best) ? each : best));

/** Send a patrol to the crossing nearest `spot`. Without a `patrol`, the first to get there goes. One that is answering a bell hears nothing else. */
function call({ p3: { patrols } }, { x, z }, patrol = null) {
  const node = closest(NODES, each => away(spotOf(each), { x, z }));
  const free = patrols.filter(each => !each.call?.bell);
  const sent = patrol ?? (free.length ? closest(free, each => walkTo(each, node)) : null);
  if (sent) Object.assign(sent, { call: { x, z, bell: Boolean(patrol), ms: 0 }, route: wayTo(sent, node) });
}

function noise(state, text, spot, source) {
  tell(state, 'noise', text);
  // Only the public sound of a knock or bleat goes to the TV. Never
  // use the hidden destination, an NPC's target, or the correct bell.
  state.news.source = source;
  state.news.spot = { x: round2(spot.x), z: round2(spot.z) };
  call(state, spot);
}

function walkPatrol(state, patrol, dt) {
  const { speed: usual, loop } = PATROLS.find(({ kind }) => kind === patrol.kind);
  const speed = usual * (1 + LATE_HURRY * lateness(state));
  if (patrol.route.length) { follow(patrol, patrol.call ? speed * HURRY : speed, dt); return; }
  if (!patrol.call) {
    patrol.next = (patrol.next + 1) % loop.length;
    patrol.route = [loop[patrol.next]];
    follow(patrol, speed, dt);
    return;
  }
  const { call: { bell, ms } } = patrol;
  turnTo(patrol, facing(patrol, patrol.call) + (bell ? 0 : SWEEP * Math.sin(ms / LOOK_MS * Math.PI * 2)), dt);
  patrol.call.ms += dt;
  if (patrol.call.ms < (bell ? ANSWER_MS : LOOK_MS)) return;
  const corner = closest(loop, each => walkTo(patrol, each));
  Object.assign(patrol, { call: null, next: loop.indexOf(corner), route: wayTo(patrol, corner) });
}

/** A lamb held at full stride bleats. */
function hearLambs(state, dt) {
  for (const player of state.players) {
    const loud = kindOf(player.item) === 'lamb' && player.walking && Math.hypot(player.stick.x, player.stick.y) > FULL_STRIDE;
    // Below nothing, the lamb is still catching its breath.
    player.loudMs = loud ? player.loudMs + dt : Math.min(0, player.loudMs + dt);
    if (player.loudMs < BLEAT_MS) continue;
    player.loudMs = BLEAT_MS - BLEAT_REST_MS;
    noise(state, `BAA! ${player.name} startled a lamb.`, player, 'lamb');
  }
}

function burnTorches(state, dt) {
  const { torches, patrols, family } = state.p3;
  const relit = Math.min(state.size, state.players.length) >= RELIGHT_CROWD;
  torches.forEach((torch, n) => {
    const spot = TORCHES[n];
    if (torch.outAt === null) {
      const crew = usersOf(state, spot.id);
      torch.ms = crew.length && torch.ms + dt * Math.min(2, crew.length);
      if (torch.ms < DOUSE_MS) return;
      Object.assign(torch, { outAt: state.elapsedMs, ms: 0 });
      for (const player of crew) player.torches++;
      closeStations(state, stationOpen);
      tell(state, 'douse', '');
    } else if (relit && state.elapsedMs - torch.outAt >= sooner(state, RELIGHT_MS) && patrols.some(patrol => near(patrol, spot, TORCH_REACH)) && !(family && near(family, spot, TORCH_REACH + 1))) {
      torch.outAt = null;
      tell(state, 'relight', 'A patrol lit a torch again.');
    }
  });
}

/* Bells. */

function ring(state, player) {
  const { elapsedMs } = state;
  const bell = state.p3.bells[indexOf(stationOf(player.at))];
  if (bell.restUntil > elapsedMs || bell.count >= RINGS || (bell.count && elapsedMs - bell.lastAt < RING_MS)) return;
  bell.count++;
  bell.lastAt = elapsedMs;
  player.rings++;
  tell(state, 'ring', '');
  const { x, z } = stationOf(player.at);
  state.news.spot = { x, z };
}

const THEIR_NAME = { spear: 'spears', torch: 'torches', horse: 'horses' };
/** Each patrol comes to its own number on Herod's order. Any other number brings whoever is nearest. */
function judgeBells(state) {
  const { p3: { bells, patrols }, case: { counts }, elapsedMs } = state;
  bells.forEach((bell, n) => {
    if (!bell.count || elapsedMs - bell.lastAt < HUSH_MS) return;
    const kind = Object.keys(counts).find(each => counts[each] === bell.count);
    const patrol = patrols.find(each => each.kind === kind);
    Object.assign(bell, { count: 0, restUntil: elapsedMs + BELL_REST_MS });
    if (patrol) {
      call(state, BELLS[n], patrol);
      progress(state, 'bell');
      tell(state, 'bell', `The ${THEIR_NAME[kind]} are coming to the bell.`);
    } else if (kind) tell(state, 'bell', 'Nobody answers.');
    else noise(state, 'CLANG! That is nobody’s number.', BELLS[n], 'bell');
  });
}

/* The door and the family. */

function knock(state, player, n) {
  const { p3, case: { homes, home } } = state;
  if (p3.doorsUntil > state.elapsedMs) return;
  const house = indexOf(stationOf(player.at));
  const friend = n === p3.knocks[homes[house].sign];
  if (friend && house === home) { findFamily(state, player); return; }
  if (friend) progress(state, 'knock');
  Object.assign(p3, { said: friend ? 'house' : 'knock', woken: house, doorsUntil: state.elapsedMs + JAM_MS });
  noise(state, friend ? 'A stranger answers.' : 'Nobody trusts that knock.', HOUSES[house], 'door');
}

function findFamily(state, player) {
  state.phase = 'lead';
  Object.assign(state.p3, { doorsUntil: 0, woken: null });
  letGo(state, player);
  tidy(state);
  player.item = 'lantern';
  wakeFamily(state);
  tell(state, 'lock', '');
  for (const page of ['name', 'dream', 'found']) turnPage(state, page);
}

/** They wait at their own door. `wait` is why they are not following: 'light' with the `torch` in their way, 'lost' or 'hiding'. `trail` is where the lantern has been since they last saw it close by, and null until then. */
function wakeFamily(state) {
  const { home } = state.case;
  const { x, z } = HOUSES[home];
  state.p3.family = { x, z, dir: 0, trail: null, shelter: home, passed: [home], hiding: false, stillMs: STILL_MS, seenMs: 0, wait: null, torch: null };
}

/** Nobody walks through walls, so they only cut a corner with room to spare. */
const clearing = { blockers: TOWN.solids.map(([x0, z0, x1, z1]) => [x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3]) };
/** Whether a burning torch shines on this spot. */
export const inLight = (p3, spot) => litBy(p3, spot) >= 0;
/** Which burning torch shines there, or -1. */
const litBy = ({ torches }, spot) => TORCHES.findIndex((torch, n) => torches[n].outAt === null && near(torch, spot, TORCH_REACH) && !hidden(torch, spot, TOWN));

/** Remember where the lantern goes. Doubling back cuts the loop. */
function trackLantern(family, { x, z }) {
  if (near(family, { x, z }, JOIN) && !hidden(family, { x, z }, clearing)) family.trail = [[x, z]];
  const { trail } = family;
  if (!trail) return;
  const back = trail.findIndex(spot => near(spotOf(spot), { x, z }, 0.3));
  if (back >= 0) trail.length = back + 1;
  if (!trail.length || !near(spotOf(trail.at(-1)), { x, z }, 0.25)) trail.push([x, z]);
  // Too far to remember. The lantern must come back for them.
  if (trail.length > TRAIL) family.trail = null;
}

/** Walk the trail, but never into torchlight. */
function followLantern(state, dt) {
  const { p3 } = state;
  const { family } = p3;
  // They wait while the lantern stands on the ground.
  const leader = state.players.find(({ item }) => item === 'lantern');
  const torch = family.wait === 'light' ? family.torch : null;
  family.wait = null;
  if (!leader) return;
  trackLantern(family, leader);
  if (!family.trail || family.hiding) { family.wait = family.hiding ? 'hiding' : 'lost'; return; }
  const trail = [...family.trail.map(spotOf), { x: leader.x, z: leader.z }];
  const length = trail.reduce((sum, spot, n) => sum + away(spot, n ? trail[n - 1] : family), 0);
  // At the arch they walk right up to the light, and through.
  let step = Math.min(FAMILY_SPEED * dt / 1000, length - (within(TOWN.exit, leader) ? 0 : FAMILY_GAP));
  if (length > PATIENCE) {
    // Going back for them is no use while the same torch still burns.
    family.wait = torch !== null && p3.torches[torch].outAt === null ? 'light' : 'lost';
    return;
  }
  if (step <= 1e-6) return;
  const walker = { x: family.x, z: family.z, dir: family.dir };
  let passed = 0;
  for (const spot of trail) {
    const distance = away(walker, spot);
    if (distance > 1e-6) walker.dir = facing(walker, spot);
    const walked = Math.min(step, distance);
    walker.x += Math.sin(walker.dir) * walked;
    walker.z += Math.cos(walker.dir) * walked;
    step -= walked;
    if (walked < distance || step <= 0) break;
    passed++;
  }
  if (inLight(p3, walker) && !inLight(p3, family)) {
    Object.assign(family, { wait: 'light', torch: litBy(p3, walker) });
    if (!p3.warned) tell(state, 'light', 'They won’t cross the torchlight.');
    p3.warned = true;
    return;
  }
  family.trail.splice(0, passed);
  Object.assign(family, walker, { stillMs: 0 });
  const door = HOUSES.findIndex(house => near(house, family, 1.6));
  if (door < 0 || door === family.shelter) return;
  family.shelter = door;
  // Going back and forth past the same doors is not getting anywhere.
  if (family.passed.includes(door)) return;
  family.passed.push(door);
  progress(state, 'lead');
}

/** Soldiers only notice them moving, or when they nearly walk into them. Then the family slips back into the last doorway. Nobody ever harms them. */
function hideFamily(state, dt) {
  const { family, patrols } = state.p3;
  const inView = patrols.some(patrol => canSee(patrol, family, TOWN, EYES));
  const close = patrols.some(patrol => near(patrol, family, 1.2) && !hidden(patrol, family, TOWN));
  if (!inView && !close) family.hiding = false;
  const seen = !family.hiding && (close || (inView && family.stillMs < STILL_MS));
  family.seenMs = seen ? family.seenMs + dt : Math.max(0, family.seenMs - dt);
  if (family.seenMs < NOTICE_MS) return;
  const { x, z } = HOUSES[family.shelter];
  // They stay in the doorway until the soldiers look away.
  Object.assign(family, { x, z, dir: 0, trail: null, hiding: true, stillMs: STILL_MS, seenMs: 0 });
  tell(state, 'caught', 'A patrol saw them! They slipped into a doorway.');
}

function leadFamily(state, dt) {
  const { family } = state.p3;
  if (!family) return;
  family.stillMs += dt;
  followLantern(state, dt);
  hideFamily(state, dt);
  if (within(TOWN.exit, family)) openRoad(state);
}

/** The family is through the arch, and nothing can undo that. Everyone else has a moment to follow. */
function openRoad(state) {
  Object.assign(state, { phase: 'away', openedMs: state.elapsedMs, won: true });
  state.p3.family = null;
  for (const player of state.players) {
    if (player.item === 'lantern') player.led++;
    player.stunMs = Math.min(player.stunMs, DASH_STUN_MS);
    // Whoever is already under the arch need not step out and back.
    if (within(TOWN.exit, player)) Object.assign(player, { out: true, walking: false });
  }
  tidy(state);
  tell(state, 'open', 'The family is through! Everybody after them!');
}

/** Work the activity this clerk is at. */
export function operate(state, player, input) {
  const { kind } = stationOf(player.at);
  if (kind === 'knock' && input.kind === 'knock') knock(state, player, input.n);
  if (kind === 'bell' && input.kind === 'ring') ring(state, player);
}

/** Move everything that moves by itself. Returns true once this part is won. */
export function step(state, dt) {
  const { p3 } = state;
  for (const player of usersOf(state, 'ladder0').concat(usersOf(state, 'ladder1'))) if (!p3.watched.includes(player.id)) p3.watched.push(player.id);
  if (p3.woken !== null && p3.doorsUntil <= state.elapsedMs) p3.woken = p3.said = null;
  hearLambs(state, dt);
  burnTorches(state, dt);
  judgeBells(state);
  for (const patrol of p3.patrols) walkPatrol(state, patrol, dt);
  for (const player of watch(state, dt, p3.patrols, EYES)) tell(state, 'caught', `A patrol caught ${player.name}!`);
  leadFamily(state, dt);
  return state.openedMs !== null && (state.players.every(({ out }) => out) || state.elapsedMs - state.openedMs >= ESCAPE_MS);
}

/** Every open goal, and whether anyone is working on it. */
export function goals(state) {
  const { phase, players, p3 } = state;
  const at = (...kinds) => players.some(player => kinds.includes(stationOf(player.at)?.kind));
  const carried = kind => players.some(({ item }) => kindOf(item) === kind);
  if (phase === 'away') return {};
  const bell = at('bell');
  if (phase === 'lead') return { lead: carried('lantern') || at('torch') || bell, bell };
  const [lambs, door] = [carried('lamb'), at('knock', 'hills')];
  return { find: lambs || door, knock: door, bell, ...(lambsLeft(p3) ? { lambs } : {}) };
}

const GOAL_OF_KIND = { knock: 'knock', bell: 'bell' };
const GOAL_OF_ITEM = { lamb: 'lambs', lantern: 'lead' };
/** The goal this clerk is on: where they are, else what they carry, else the phase. */
export function goalOf({ phase }, player) {
  const kind = stationOf(player.at)?.kind;
  if (kind === 'hills') return ['knock', 'hills'];
  return [GOAL_OF_KIND[kind] ?? GOAL_OF_ITEM[kindOf(player.item)] ?? phase];
}

/** The places that matter now. Doors are never among them, because which one matters is the puzzle. */
export function places(state) {
  const ids = { find: [...FOLDS, ...LADDERS, 'bell0', 'bell1'], lead: [...TORCHES.map(({ id }) => id), 'bell0', 'bell1'], away: [] }[state.phase];
  return ids.filter(id => stationOpen(state, stationOf(id)));
}

/** Where this clerk should head: a station's id or a spot. It never gives the family's house away. */
export function aim(state, player) {
  const { phase, floor, p3 } = state;
  const item = kindOf(player.item);
  if (item === 'lantern') {
    const { wait, torch, x, z } = p3.family;
    return wait === 'light' ? TORCHES[torch].id : wait ? [x, z] : EGYPT_ROAD;
  }
  if (phase === 'away') return EGYPT_ROAD;
  if (item) return nearest(player, FOLDS.map(stationOf).filter(fold => stationOpen(state, fold)))?.id ?? null;
  // A lost lamb or a lantern on the ground comes first.
  const loose = nearest(player, floor);
  if (loose) return [loose.x, loose.z];
  if (phase === 'find') return p3.watched.includes(player.id) ? null : nearest(player, freeStations(state, LADDERS, stationOpen))?.id ?? null;
  // The torch that stops the family comes next, even when a pair is already out.
  if (p3.family.wait === 'light') return TORCHES[p3.family.torch].id;
  // One open road is enough.
  if (ROADS.some(pair => pair.every(n => p3.torches[n].outAt !== null))) return null;
  return nearest(player, freeStations(state, TORCHES.map(({ id }) => id), stationOpen))?.id ?? null;
}

const secondsTo = (state, until) => Math.max(0, Math.ceil((until - state.elapsedMs) / 1000));

function activity(state, player) {
  const station = stationOf(player.at);
  if (!station) return null;
  const { kind } = station;
  const { p3 } = state;
  switch (kind) {
    case 'hills': return { kind, fires: Object.entries(p3.knocks), t: state.elapsedMs };
    case 'knock': return { kind, sign: state.case.homes[indexOf(station)].sign, jam: secondsTo(state, p3.doorsUntil), said: p3.woken === indexOf(station) ? p3.said : null };
    case 'bell': { const { count, restUntil } = p3.bells[indexOf(station)]; return { kind, count, rest: secondsTo(state, restUntil) }; }
    case 'torch': return { kind, out: round2(p3.torches[indexOf(station)].ms / DOUSE_MS) };
    default: return { kind };
  }
}

/** Phones hear about patrols this near. Someone frozen hears about them all, and can call them out. */
const PATROL_REACH = 11;

/** What a phone needs to know about this part, or the TV when there is no `player`. */
export function project(state, player) {
  const { case: { homes, facts }, p3 } = state;
  const { family } = p3;
  const shown = patrol => !player || player.stunMs || near(patrol, player, PATROL_REACH);
  const shared = {
    // A sign, a roof and a yard for each house in turn.
    homes: homes.map(({ sign, roof, yard }) => `${SIGNS.indexOf(sign)}${ROOFS.indexOf(roof)}${YARDS.indexOf(yard)}`).join(''),
    torches: p3.torches.map(({ outAt }) => Number(outAt === null)).join(''),
    patrols: p3.patrols.filter(shown).map(({ kind, x, z, dir }) => [kind, round2(x), round2(z), round2(dir)]),
    family: family && [round2(family.x), round2(family.z), round2(family.dir), Number(family.stillMs === 0)],
    ...(family?.wait ? { wait: family.wait, torch: family.torch } : {}),
    marks: facts.filter((_, n) => p3.folds[n].got >= p3.folds[n].need),
    lambs: p3.folds.flatMap(({ got, need }) => [got, need]),
  };
  return player ? { ...shared, act: activity(state, player) } : { ...shared, bells: p3.bells.map(({ count }) => count), woken: p3.woken };
}

/**
 * The night watch: two watches of trouble at the wall, then every hand on a lock.
 * Trouble never undoes a SHUT stamp, and a watch ends when its troubles are dealt with. Part of garden.mjs.
 */
import { FIRES, GARDEN, LOCKS, PLACES, PLACE_IDS, TIRZAH, alongPath } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { HUSH_AT } from '../../../ui/party/games/nobody-got-past-us/timeline.mjs';
import {
  TIRZAH_NAME, alone, asleep, awake, callIdle, closeStations, idleFor, letGo, near, nearest, numberOf, progress, pushing, roomAt, round2, say, sign, standUp, tell, usersOf,
} from './core.mjs';
import { shuffle } from './puzzles.mjs';

/** Everyone gets a moment to look round before the first trouble, and between two. */
const START_MS = 5_000;
const BETWEEN_MS = 2_500;
/** An animal's clock runs only while somebody stands at a post. First come nudges. It shows itself only after a long time. */
const EMPTY_MS = 18_000;
const NUDGE_MS = 45_000;
const SECOND_NUDGE_MS = 80_000;
const HIDDEN_MS = 180_000;
/** Somebody who presses just after the animal has gone was still right. */
const GONE_MS = 5_000;
const GOAT_SPEED = 1.5;
/** Where a goat stands, and how far it runs before it slips back past a driver without help. */
const GOAT_AT = 0.45;
const GOAT_SLIPS = 0.75;
/** Where a goat turns and bolts back between its driver's legs. Then somebody has to get behind it again. */
const GOAT_TURNS = [0.6, 0.84];
const GOAT_TURNED = 0.3;
const DRIVE_REACH = 2.4;
/** The fox needs this long in the light. It darts from side to side, and the lamp has to follow it. */
const FOX_MS = 3_500;
const FOX_SPEED = 1.7;
const FOX_RESTS = [900, 1_900];
/** How near the light must be, when the whole picture runs from -1 to 1. */
export const LAMP_WIDE = 0.4;
/** A low fire needs this many breaths, never two in a row from one person. Leave it, and it cools. */
export const BREATHS = 8;
const BREATH_MS = 300;
const COOLS_MS = 2_600;
const TIRZAH_BREATH_MS = 800;
const HAUL_MS = 2_000;
/** A rope works loose in this many places before it holds. */
const HAULS = 2;
/** A third pair of hands makes any job quicker. */
const HELP_REACH = 3;
const HELP_RATE = 1.5;
/** Tirzah puts a hand on for anyone whose phone is asleep. */
const COVER_MS = 30_000;
const TOUCH_MS = 1_200;

/** How many troubles there are at once, and in each of the first two watches. */
export const atOnce = (players, watch = 1) => (watch === 1 ? (players < 4 ? 1 : players < 7 ? 2 : players < 12 ? 3 : 4) : players < 3 ? 1 : players < 5 ? 2 : players < 7 ? 3 : players < 10 ? 4 : players < 13 ? 5 : 6);
export const troubles = (players, watch = 1) => (watch === 1 ? (players < 2 ? 2 : players < 3 ? 3 : players < 5 ? 4 : players < 9 ? 6 : 8) : players < 2 ? 3 : players < 3 ? 4 : players < 5 ? 5 : players < 9 ? 8 : 11);
/** No two of the first three in a watch are alike, so the log has different lines to tell. */
const ANIMALS = ['goat0', 'fox', 'goat1', 'goat2', 'fox', 'goat0', 'fox', 'goat1'];
/** In the second watch the wind is up, and everything comes at once. Bells still ring, so nobody can leave the posts. */
const EVERYTHING = ['fire', 'rope', 'goat1', 'fire', 'fox', 'fire', 'goat0', 'rope', 'fire', 'fox', 'fire'];
const COATS = ['grey', 'white', 'black'];

const paths = state => PLACE_IDS.filter(place => place in state.p1.bells.posts);
const noteOf = (state, place) => state.p1.bells.posts[place];
const random = state => { const { p1 } = state; p1.draw = (p1.draw ?? 0) + 1; return p1.seeds[p1.draw % p1.seeds.length]; };

export function begin(state) {
  startWatch(state, 1);
}
function startWatch(state, n) {
  const next = (n === 1 ? ANIMALS : EVERYTHING).slice(0, troubles(state.players.length, n));
  state.phase = `watch${n}`;
  state.p1.night = { n, wait: START_MS, next, list: [], made: state.p1.night?.made ?? 0, coverMs: 0, hushMs: null, mine: {}, touched: [] };
  for (const player of state.players) { letGo(state, player); standUp(player); }
  state.floor = [];
  Object.assign(state.p1.tirzah, TIRZAH[1]);
  tell(state, 'watch', '');
}

/** With fewer people there is less trouble to come. */
export function shrink(state) {
  const { night } = state.p1;
  const most = troubles(Math.max(1, state.players.length), night.n);
  night.next = night.next.slice(0, Math.max(0, most - night.list.length));
}

/* Trouble. */

function arrive(state) {
  const { night, fires } = state.p1;
  // Animals never come by two paths that share a note, so a bell always means one place.
  const taken = night.list.map(({ place }) => place);
  const notes = taken.map(place => noteOf(state, place));
  const ways = paths(state).filter(place => !taken.includes(place) && !notes.includes(noteOf(state, place)));
  const free = FIRES.slice(0, fires.lit.length).filter(({ id }) => !night.list.some(({ fire }) => fire === id));
  const first = night.next.findIndex(kind => (kind === 'rope' ? !night.list.some(trouble => trouble.kind === 'rope') : kind === 'fire' ? free.length : ways.length));
  if (first < 0) return;
  const [kind] = night.next.splice(first, 1);
  const base = { id: `t${night.made++}`, ms: 0, work: 0 };
  if (kind === 'rope') {
    night.list.push({ ...base, kind, place: 'rock', seen: true, rope: Math.floor(random(state) * state.p1.ropes.knots.length), left: HAULS });
    tell(state, 'creak', 'A rope is working loose!');
    return;
  }
  if (kind === 'fire') {
    const { id, place } = free[Math.floor(random(state) * free.length)];
    night.list.push({ ...base, kind, place, fire: id, seen: true, last: null, restMs: 0 });
    tell(state, 'low', `The fire by ${placeText(place)} is low!`);
    return;
  }
  const open = shuffle(ways, () => random(state));
  const twin = place => paths(state).some(other => other !== place && noteOf(state, other) === noteOf(state, place));
  const place = open.find(other => !twin(other)) ?? open[0];
  night.list.push({ ...base, kind: kind.replace(/\d/, ''), coat: kind.startsWith('goat') ? COATS[numberOf(kind)] : null, place, s: GOAT_AT, seen: false, ...(kind === 'fox' ? { x: 0, to: 0.6, waitMs: 0, lamp: 0 } : { turns: 0 }) });
  tell(state, 'alarm', '');
}
export const placeText = place => ({ olive: 'the olives', rock: 'the rock', well: 'the well', thorns: 'the thorns', gate: 'the gate' }[place]);

const spotOf = trouble => {
  if (trouble.kind === 'fire') { const { x, z } = FIRES.find(({ id }) => id === trouble.fire); return { x, z }; }
  if (trouble.kind === 'rope') return { x: 14, z: 2 };
  return alongPath(trouble.place, trouble.kind === 'fox' ? 0.62 : trouble.s);
};

/** Each trouble brings its own places to stand. They go when it does. */
export function spots(state) {
  const { night } = state.p1;
  return night.list.filter(({ seen }) => seen).flatMap(({ id, kind, place, fire }) => {
    const make = (role, spot, label, r = 1.1) => ({ id: `${role}-${id}`, kind: role, trouble: id, x: spot.x, z: spot.z, r, label });
    if (kind === 'goat') return [make('block', alongPath(place, 0), 'Block the path', 1.3)];
    if (kind === 'fox') return [make('lamp', alongPath(place, 0.3), 'Shine the lamp'), make('open', alongPath(place, 0.88), 'Open the gap')];
    if (kind === 'fire') {
      const { x, z } = FIRES.find(({ id: own }) => own === fire);
      // One place on each side, for the same job.
      return [make('feed', { x: x - 0.75, z: z + 0.95 }, 'Blow on the fire'), { ...make('shield', { x: x + 0.75, z: z + 0.95 }, 'Blow on the fire'), kind: 'feed' }].map(spot => ({ ...spot, seats: 2 }));
    }
    return [];
  });
}

export function stationOpen(state, { id, kind, lock }) {
  const { night } = state.p1;
  if (!night) return false;
  if (kind === 'post') return moreAnimals(state) && id.slice(5) in state.p1.bells.posts;
  if (kind === 'creak' || kind === 'haul') return night.list.some(trouble => trouble.kind === 'rope') && !(kind === 'creak' && alone(state));
  if (kind === 'hand') return state.phase === 'last' && night.hushMs === null && Boolean(LOCKS[1].includes(lock));
  // Alone, Tirzah blocks the path and opens the gap.
  return ['block', 'lamp', 'open', 'feed'].includes(kind) && !(alone(state) && ['block', 'open'].includes(kind));
}
/** Posts stay open for as long as an animal may still come. */
const moreAnimals = ({ phase, p1: { night } }) => phase === 'watch1' || (phase === 'watch2' && (night.next.some(kind => ANIMALS.includes(kind)) || night.list.some(({ seen }) => !seen)));
export const label = (state, player, { kind }) => (kind === 'post' && state.p1.night ? { label: 'Watch this path' } : null);
export function sat(state, player, { kind, id }) {
  // Two on one side of a fire kneel next to each other.
  if (kind === 'feed' && usersOf(state, id).length > 1) player.z += 0.6;
}

const fireOf = (state, player) => state.p1.night.list.find(({ id, kind }) => kind === 'fire' && player.at?.endsWith(`-${id}`));
const blowers = (state, { id }) => state.players.filter(({ at }) => at === `feed-${id}` || at === `shield-${id}`);
/** What the round button does in a seat, or null where it does nothing. */
export function seatPrompt(state, player, { kind }) {
  const fire = kind === 'feed' && fireOf(state, player);
  if (!fire) return null;
  const waits = !alone(state) && blowers(state, fire).length < 2;
  if (waits) return { label: 'Shout for one more', busy: true };
  return fire.last === player.id ? { label: 'Not you again', busy: true } : { label: 'Blow!' };
}
/** One breath. Two people have to take turns, so they have to call them. */
export function pressAgain(state, player, station) {
  const fire = fireOf(state, player);
  if (!fire || seatPrompt(state, player, station)?.busy || fire.restMs < BREATH_MS) return;
  breathe(state, fire, player);
}
function breathe(state, fire, { id }) {
  Object.assign(fire, { last: id, restMs: 0, work: fire.work + 1 });
  if (id !== 'tirzah') fire.by = id;
  tell(state, 'puff', '');
}

export function operate(state, player, input, { kind, place }) {
  const { night, ropes } = state.p1;
  if (kind === 'post' && input.kind === 'alarm') {
    const animal = night.list.find(trouble => trouble.place === place && (trouble.kind === 'goat' || trouble.kind === 'fox'));
    // A right answer is never told that it is wrong, however late it comes.
    if (animal && !animal.seen) { reveal(state, animal, player); standUp(player); }
    else if (animal) { say(state, player, 'Yes! Go and help.'); standUp(player); tell(state, 'fit', ''); }
    else if (night.gone?.place === place && state.elapsedMs - night.gone.at < GONE_MS) say(state, player, 'You were right. It has gone now.');
    else { player.wrongAt = state.elapsedMs; tell(state, 'wrong', ''); }
  }
  if (kind === 'haul' && input.kind === 'haul' && input.n < ropes.knots.length) player.haul = input.n < 0 ? null : input.n;
}

function reveal(state, animal, finder) {
  animal.seen = true;
  progress(state, 'watch');
  const what = animal.kind === 'fox' ? 'A fox' : `A ${animal.coat} goat`;
  tell(state, 'found', `${finder ? `${finder.name}: ` : ''}${what} by ${placeText(animal.place)}!`);
}

const DONE = {
  goat: ({ coat }) => `led out a ${coat} goat by`, fox: () => 'scared off a fox by', fire: () => 'saved a fire by', rope: () => 'hauled a rope tight by',
};
/** The log names one person: whoever finished the job. It is kept for the guardroom. */
function dealtWith(state, trouble, person) {
  const { night, log } = state.p1;
  const who = person ?? TIRZAH_NAME;
  night.list = night.list.filter(other => other !== trouble);
  night.wait = BETWEEN_MS;
  if (trouble.kind === 'goat' || trouble.kind === 'fox') night.gone = { place: trouble.place, at: state.elapsedMs };
  log.push({ watch: night.n, kind: trouble.coat ? `${trouble.coat} goat` : trouble.kind, place: trouble.place, id: who.id, name: who.name, look: who.look });
  progress(state, 'watch');
  tell(state, 'done', `${who.name} ${DONE[trouble.kind](trouble)} ${placeText(trouble.place)}.`);
}

function runTrouble(state, trouble, dt) {
  if (!trouble.seen) { runHidden(state, trouble, dt); return; }
  trouble.ms += dt;
  const at = role => usersOf(state, `${role}-${trouble.id}`)[0];
  const spot = spotOf(trouble);
  const crowd = state.players.filter(player => near(player, spot, HELP_REACH)).length > 2;
  const rate = crowd ? HELP_RATE : 1;
  if (trouble.kind === 'goat') { runGoat(state, trouble, dt * rate, Boolean(at('block')) || alone(state)); return; }
  if (trouble.kind === 'rope') { runRope(state, trouble, dt * rate); return; }
  if (trouble.kind === 'fire') { runFire(state, trouble, dt); return; }
  runFox(state, trouble, dt, rate, at('lamp'), at('open') ?? (alone(state) ? TIRZAH_NAME : null));
}

/** Somebody has to work out whose bell it is. Tirzah nudges and does not tell. */
function runHidden(state, animal, dt) {
  const watchers = state.players.filter(({ at }) => at?.startsWith('post-'));
  if (!watchers.length) return;
  const before = animal.ms;
  animal.ms += dt;
  const passes = ms => before < ms && animal.ms >= ms;
  const manned = watchers.some(({ at }) => at === `post-${animal.place}`);
  if (passes(EMPTY_MS) && !manned) tell(state, 'call', 'Tirzah: Nobody stands at that bell! Try an empty post.');
  if (passes(NUDGE_MS) && manned) tell(state, 'call', 'Tirzah: Ring your own bell. Does it match the TV?');
  // Only a phone at the wrong post hears this.
  if (passes(SECOND_NUDGE_MS)) for (const player of watchers) if (!state.p1.night.list.some(({ seen, place }) => !seen && player.at === `post-${place}`)) say(state, player, 'It is not your bell. Try another post.');
  if (animal.ms >= HIDDEN_MS) reveal(state, animal, null);
}

function runFire(state, fire, dt) {
  fire.restMs += dt;
  if (alone(state) && fire.last && fire.last !== 'tirzah' && fire.restMs >= TIRZAH_BREATH_MS) breathe(state, fire, TIRZAH_NAME);
  if (fire.restMs >= COOLS_MS && fire.work) Object.assign(fire, { work: fire.work - 1, restMs: 0, last: null });
  if (fire.work >= BREATHS) dealtWith(state, fire, state.players.find(({ id }) => id === fire.by));
}

/** The stick swings the lamp. The fox darts out of the light, waits, and darts again. */
function runFox(state, fox, dt, rate, lamp, opener) {
  const far = fox.to - fox.x;
  fox.x += Math.sign(far) * Math.min(Math.abs(far), FOX_SPEED * dt / 1000);
  fox.waitMs -= dt;
  if (Math.abs(far) < 0.01 && fox.waitMs <= 0) {
    fox.to = (fox.x > 0 ? -1 : 1) * (0.25 + 0.65 * random(state));
    fox.waitMs = FOX_RESTS[0] + (FOX_RESTS[1] - FOX_RESTS[0]) * random(state);
  }
  const aim = lamp && pushing(state, lamp, 0) && !lamp.release ? lamp.stick.x : 0;
  fox.lamp += (aim - fox.lamp) * Math.min(1, dt / 90);
  fox.lit = Boolean(lamp) && Math.abs(fox.lamp - fox.x) < LAMP_WIDE;
  fox.work = fox.lit && opener ? fox.work + dt * rate : Math.max(0, fox.work - dt / 3);
  if (fox.work >= FOX_MS) dealtWith(state, fox, lamp);
}

/** A goat walks away from whoever is behind it, but without somebody on the path it slips round them. */
function runGoat(state, goat, dt, blocked) {
  const { inner, gap } = PLACES[goat.place];
  const [along, across] = [gap[0] - inner[0], gap[1] - inner[1]];
  const long = Math.hypot(along, across);
  const spot = alongPath(goat.place, goat.s);
  const driver = nearest(spot, state.players.filter(player => !player.at && near(player, spot, DRIVE_REACH)
    // Behind it is the garden side.
    && ((player.x - inner[0]) * along + (player.z - inner[1]) * across) / long ** 2 < goat.s - 0.02));
  const move = GOAT_SPEED * dt / 1000 / long;
  if (driver && !goat.bolt) {
    goat.s += move;
    goat.by = driver.id;
    if (goat.turns < GOAT_TURNS.length && goat.s >= GOAT_TURNS[goat.turns]) { goat.turns++; goat.bolt = true; tell(state, 'slip', goat.turns === 1 ? 'It turned round! Get behind it again.' : ''); return; }
    if (!blocked && goat.s >= GOAT_SLIPS) { goat.bolt = true; tell(state, 'slip', 'It slipped past! Block the path.'); }
  } else {
    // It wanders back to where it was eating, and quickly if it got past somebody.
    const back = (goat.bolt ? GOAT_TURNED : GOAT_AT) - goat.s;
    goat.s += Math.sign(back) * Math.min(Math.abs(back), move * (goat.bolt ? 3 : 0.3));
    if (goat.bolt && Math.abs(GOAT_TURNED - goat.s) < 0.01) goat.bolt = false;
  }
  if (goat.s >= 1) dealtWith(state, goat, state.players.find(({ id }) => id === goat.by));
}

function runRope(state, trouble, dt) {
  const hauler = usersOf(state, 'haul').find(({ haul }) => haul === trouble.rope);
  trouble.work = hauler ? trouble.work + dt : 0;
  if (trouble.work < HAUL_MS) return;
  trouble.work = 0;
  trouble.left--;
  for (const player of usersOf(state, 'haul')) player.haul = null;
  progress(state, 'watch');
  if (!trouble.left) { dealtWith(state, trouble, hauler); return; }
  const count = state.p1.ropes.knots.length;
  trouble.rope = (trouble.rope + 1 + Math.floor(random(state) * (count - 1))) % count;
  tell(state, 'creak', '');
}

/* The last watch. */

function startLast(state) {
  const { night, tirzah } = state.p1;
  state.phase = 'last';
  Object.assign(night, { list: [], coverMs: 0 });
  // One lock each, spread evenly. Alone, one after another.
  state.players.forEach((player, n) => { night.mine[player.id] = LOCKS[1][n % LOCKS[1].length]; });
  Object.assign(tirzah, TIRZAH[1]);
  tell(state, 'last', '');
}
/** The lock this player's phone names, or null once they have touched all of theirs. */
export function mineOf(state, player) {
  const { night } = state.p1;
  if (alone(state)) return LOCKS[1].find(lock => !night.touched.includes(lock)) ?? null;
  return night.mine[player.id] ?? null;
}

function runLast(state, dt) {
  const { night, locks } = state.p1;
  if (night.hushMs !== null) {
    night.hushMs += dt;
    return night.hushMs >= HUSH_AT.end;
  }
  night.coverMs += dt;
  for (const player of state.players) {
    // Somebody who came in late needs a lock too.
    night.mine[player.id] ??= LOCKS[1].toSorted((a, b) => count(night, a) - count(night, b))[0];
    const mine = mineOf(state, player);
    if (!mine || player.at !== `hand-${mine}`) { player.work = 0; continue; }
    player.work += dt;
    // An idle guard can be named on the log too. Only a real touch leaves a memory.
    player.touchedLock = mine;
    sign(locks[mine], player);
    if (alone(state) && player.work >= TOUCH_MS) { night.touched.push(mine); player.work = 0; tell(state, 'fit', ''); if (night.touched.length < LOCKS[1].length) standUp(player); }
  }
  const ready = alone(state) ? night.touched.length === LOCKS[1].length
    : state.players.every(player => player.at === `hand-${night.mine[player.id]}` || (night.coverMs >= COVER_MS && idleFor(state, player) >= COVER_MS / 2) || asleep(state, player));
  if (!ready) return false;
  // Nobody is left without a name, whatever their phone was doing.
  for (const player of state.players) if (!alone(state)) sign(locks[night.mine[player.id]], player);
  for (const lock of LOCKS[1]) if (!locks[lock].by.length) sign(locks[lock], TIRZAH_NAME);
  night.hushMs = 0;
  state.p1.log.push({ watch: 3, kind: 'hands', place: null, id: null, name: null, look: null });
  tell(state, 'hush', '');
  return false;
}
const count = ({ mine }, lock) => Object.values(mine).filter(own => own === lock).length;

/** Returns true when it is dawn. */
export function step(state, dt) {
  const { night } = state.p1;
  if (state.phase === 'last') return runLast(state, dt);
  callIdle(state, () => 'the wall');
  night.wait = Math.max(0, night.wait - dt);
  if (!night.wait && night.next.length && night.list.length < atOnce(state.players.length, night.n)) { arrive(state); night.wait = BETWEEN_MS; }
  for (const trouble of [...night.list]) runTrouble(state, trouble, dt);
  closeStations(state, { spots, stationOpen });
  if (night.list.length || night.next.length) return false;
  if (night.n === 1) startWatch(state, 2); else startLast(state);
  return false;
}

/* What each screen may see. */

export const goalOf = state => (state.phase === 'last' ? 'last' : 'watch');
export const goals = state => ({ [goalOf(state)]: state.p1.night.hushMs === null && (state.phase === 'last' || awake(state).some(({ at }) => at)) });

export function places(state) {
  const { night } = state.p1;
  if (state.phase === 'last') return night.hushMs === null ? LOCKS[1].map(lock => `hand-${lock}`) : [];
  return [
    ...(moreAnimals(state) ? paths(state).map(place => `post-${place}`) : []),
    ...spots(state).filter(spot => stationOpen(state, spot)).map(({ id }) => id), ...['creak', 'haul'].filter(id => stationOpen(state, { id, kind: id })),
  ];
}

export function aim(state, player) {
  const { night } = state.p1;
  if (state.phase === 'last') { const mine = night.hushMs === null && mineOf(state, player); return mine ? `hand-${mine}` : null; }
  // First the trouble that needs another pair of hands, then a goat to drive, then a post to stand at.
  const open = [...spots(state), ...GARDEN.stations.filter(({ kind }) => kind === 'haul' || kind === 'creak')].filter(station => stationOpen(state, station) && roomAt(state, station));
  const free = open.filter(({ id }) => !usersOf(state, id).length);
  const goats = night.list.filter(({ kind, seen }) => kind === 'goat' && seen).map(goat => {
    const { x, z } = alongPath(goat.place, Math.max(0.12, goat.s - 0.2));
    return { goat, x, z };
  }).filter(({ goat }) => alone(state) || usersOf(state, `block-${goat.id}`).length > 0);
  const choice = nearest(player, [...free, ...goats]);
  if (choice) return choice.goat ? [round2(choice.x), round2(choice.z)] : choice.id;
  const posts = moreAnimals(state) ? paths(state).map(place => GARDEN.stations.find(({ id }) => id === `post-${place}`)) : [];
  // Then wherever one more helps, with the fewest people first.
  const crowd = ({ id }) => usersOf(state, id).length;
  const empty = nearest(player, posts.filter(post => !crowd(post)));
  const more = [...open, ...posts].sort((a, b) => crowd(a) - crowd(b));
  return (empty ?? nearest(player, more.filter(spot => crowd(spot) === crowd(more[0]))))?.id ?? null;
}

export function panel(state, player, { kind, place }) {
  const { night, ropes } = state.p1;
  const loose = night.list.find(trouble => trouble.kind === 'rope');
  if (kind === 'post') return { kind: 'watch', place, note: noteOf(state, place), wrong: Number(state.elapsedMs - (player.wrongAt ?? -9_999) < 1_500) };
  if (kind === 'creak') return { kind: 'creak', rope: loose.rope, knots: ropes.knots, ends: ropes.ends, rings: ropes.rings, rusted: ropes.rusted, left: loose.left };
  if (kind === 'haul') return {
    kind: 'haul', haul: player.haul ?? null, knots: ropes.knots, ends: ropes.ends, rings: ropes.rings, rusted: ropes.rusted, left: loose.left, done: round2(loose.work / HAUL_MS),
    ...(alone(state) ? { rope: loose.rope } : {}),
  };
  return null;
}

const DONE_MS = { fox: FOX_MS, fire: BREATHS, rope: HAUL_MS };
export function shared(state) {
  const { night } = state.p1;
  return {
    left: night.next.length + night.list.length,
    // Only trouble that has been found is on any screen.
    trouble: night.list.filter(({ seen }) => seen).map(trouble => {
      const { x, z } = spotOf(trouble);
      return { id: trouble.id, k: trouble.kind, ...(trouble.coat ? { coat: trouble.coat } : {}), place: trouble.place, x: round2(x), z: round2(z), done: trouble.kind === 'goat' ? round2(trouble.s) : round2(trouble.work / DONE_MS[trouble.kind]),
        // The fox and the light on it, from -1 on the left to 1 on the right.
        ...(trouble.kind === 'fox' ? { fox: round2(trouble.x), lamp: round2(trouble.lamp), lit: Number(Boolean(trouble.lit)) } : {}) };
    }),
    ...(state.phase === 'last' ? { hush: night.hushMs, hands: state.players.filter(({ at }) => at?.startsWith('hand-')).length } : {}),
  };
}
export const forPhone = (state, player) => (state.phase === 'last' ? { lock: mineOf(state, player) } : {});
/** The bells that are ringing now, by how they swing. Never where. */
export const forTv = state => ({ rings: state.p1.night.list.filter(({ seen }) => !seen).map(trouble => noteOf(state, trouble.place)) });

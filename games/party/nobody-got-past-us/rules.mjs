/**
 * Nobody Got Past Us on the host: stages, story pages, the quake, the ending, and what each screen may see.
 * The garden, guardroom and house each run one part. core.mjs holds what they share.
 */
import { STYLE } from '../../../ui/party/games/bethlehem-dossier/wardrobe.mjs';
import { AFTER_GUARD, AFTER_PEACE, AFTER_QUAKE, LAST_PAGES, OPENING } from '../../../ui/party/games/nobody-got-past-us/copy.mjs';
import { CREW_SPOTS, LOCKS, SEATED, walk } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { ENDING_AT, PAST_AT, QUAKE_AT, isDark } from '../../../ui/party/games/nobody-got-past-us/timeline.mjs';
import { hashSeed } from '../whiteout-drift/city.mjs';
import { follow } from '../bethlehem-dossier/core.mjs';
import { HELD, asleep, awake, here, hintFor, idleFor, kindOf, letGo, near, own, press, prompt, pushing, readHint, round2, runHints, standUp, stationOf, tell } from './core.mjs';
import * as garden from './garden.mjs';
import * as guardroom from './guardroom.mjs';
import * as house from './house.mjs';

const PARTS = { 1: garden, 2: guardroom, 3: house };
// There is no walking at the Captain's table.
const arrival = (state, index) => state.part === 2 ? { x: 0, z: 0, dir: 0 } : here(state).spawn(index);
const TITLE_MS = 3_500;
/** A page stays up briefly, so one eager press on the TV cannot turn two. */
const PAGE_HOLD_MS = 700;
/** Leave time for the light to turn, the witnesses to speak and, on paid, the last pouch to empty. */
const HOLDS = { cross: 4_200, dawn: 3_400, witness: 2_400, hands: 3_600, fish: 2_400, paid: 5_600 };
const holdOf = ({ page }) => HOLDS[page] ?? PAGE_HOLD_MS;
/** Once somebody takes the job, the others have this long to press too. Then the silver spills. */
const JOB_WAIT_MS = 15_000;
export const SPILL_MS = 6_500;
const OWN_FEET = 3.4;
/** Phones hear about people and things this near. */
const PHONE_REACH = 11;
/** In the last watch, feet and silver are heard, but not on every step. */
const CLINK_MS = 1_500;

/** Mulberry32. Every answer depends only on the seed. */
function randomFrom(seed) {
  let word = seed;
  return () => {
    word = (word + 0x6d2b79f5) >>> 0;
    let t = Math.imul(word ^ word >>> 15, word | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Everything about a player that a new part clears. */
const fresh = () => ({
  walking: false, stick: { x: 0, y: 0 }, stickAt: 0, release: false, item: null, at: null, side: 0, holding: false, work: 0, route: null, out: false,
  job: null, jobAt: 0, called: false, rub: {}, haul: null, answer: null, read: false, lock: null, free: false,
});
const newPlayer = ({ id, name, look, style }, spot) => ({ id, name, look, style, ...fresh(), ...spot, inputAt: 0, pouch: 0, silver: null, silverMs: 0, say: null });

function createRound(players, seed) {
  const state = {
    // `turn` counts every page shown, so a press always means the page the TV had up. `then` is what the last of them leads to.
    stage: 'story', page: null, pages: [], pageMs: 0, turn: 0, then: null,
    part: 1, size: players.length, elapsedMs: 0, partMs: { 1: 0, 2: 0, 3: 0 }, momentMs: 0, phase: null, players: players.map(player => newPlayer(player)), floor: [], stuckMs: {}, hinted: [],
    news: { n: 0, kind: 'start', text: '' }, stamp: { n: 0, lock: null }, job: null, seed, won: false, over: false, p1: null, p2: null, p3: null,
    // What the garden leaves for later: who shut which lock, and who dealt with which trouble.
    kept: null,
  };
  startPart(state, 1);
  showPages(state, OPENING, 'job');
  return state;
}

export function startPart(state, part) {
  const random = randomFrom(hashSeed(`${state.seed}:${part}`));
  Object.assign(state, { part, size: state.players.length, stuckMs: {}, floor: [], p1: null, p2: null, p3: null });
  state.stamp.lock = null;
  PARTS[part].create(state, random);
  state.players.forEach((player, i) => Object.assign(player, { ...fresh(), release: pushing(state, player), inputAt: state.elapsedMs, say: null, ...arrival(state, i) }));
}

function showPages(state, [page, ...pages], then) {
  Object.assign(state, { stage: 'story', page, pages, then, pageMs: 0, turn: state.turn + 1 });
  for (const player of state.players) player.walking = false;
}
/** The pages straight after “Peace be to you” cannot be skipped. Neither can the very last page. */
const isFixed = state => AFTER_PEACE.includes(state.page) || (state.then === 'over' && !state.pages.length);

/** Only the TV turns a page. If nobody does, the story waits. */
function runStory(state, inputs, dt) {
  state.pageMs += dt;
  const asked = inputs.filter(({ host, input }) => host && input.kind === 'page' && input.n === state.turn);
  const skip = !isFixed(state) && asked.some(({ input }) => input.skip);
  if (!skip && !(state.pageMs > holdOf(state) && asked.some(({ input }) => !input.skip))) return;
  if (skip) state.pages = state.then === 'over' ? state.pages.slice(-1) : [];
  if (state.pages.length) { Object.assign(state, { page: state.pages.shift(), pageMs: 0, turn: state.turn + 1 }); return; }
  const { then } = state;
  Object.assign(state, { page: null, then: null, turn: state.turn + 1 });
  if (then === 'over') { state.over = true; return; }
  if (then === 'job') { Object.assign(state, { stage: 'job', job: { taken: [], waitMs: 0, spillMs: null } }); return; }
  state.stage = 'play';
  if (then === 'guard') startPart(state, 2);
  if (then === 'house') startPart(state, 3);
  if (then === 'home') house.startHome(state);
}

/** Everyone presses “Take the job”, and the silver spills. The TV can press for a phone that does not. */
function runJob(state, inputs, dt) {
  const { job, players } = state;
  job.taken = job.taken.filter(id => players.some(player => id === player.id));
  if (job.spillMs === null) {
    for (const { playerId, host, input } of inputs) {
      if (host && input.kind === 'page' && !input.skip && input.n === state.turn) job.taken = players.map(({ id }) => id);
      if (input.kind === 'take' && players.some(({ id }) => id === playerId) && !job.taken.includes(playerId)) { job.taken.push(playerId); tell(state, 'silver', ''); }
    }
    if (job.taken.length) job.waitMs += dt;
    if (!players.every(({ id }) => job.taken.includes(id)) && job.waitMs < JOB_WAIT_MS) return;
    job.spillMs = 0;
    for (const player of players) player.pouch = 1;
    tell(state, 'spill', '');
    return;
  }
  job.spillMs += dt;
  if (job.spillMs < SPILL_MS) return;
  state.job = null;
  state.stage = 'play';
  // People may have come and gone during the opening, so share out the work again.
  startPart(state, 1);
}

/** `quake`, `ending` and `past` run on a clock that nobody can hurry. */
function startMoment(state, stage) {
  Object.assign(state, { stage, momentMs: 0 });
  for (const player of state.players) Object.assign(player, { walking: false, holding: false, item: null });
}
const MARKS = { quake: [[QUAKE_AT.bells, 'allbells'], [QUAKE_AT.shake, 'quake'], [QUAKE_AT.still, 'still']], ending: [[ENDING_AT.shut + 50, 'bolted'], [ENDING_AT.here, 'silence'], [ENDING_AT.end - 500, 'breathe']], past: [] };
function runMoment(state, dt) {
  const before = state.momentMs;
  state.momentMs += dt;
  for (const [at, kind] of MARKS[state.stage]) if (before < at && state.momentMs >= at) tell(state, kind, '');
  if (state.stage === 'quake' && state.momentMs >= QUAKE_AT.end) showPages(state, AFTER_QUAKE, 'guard');
  else if (state.stage === 'ending' && state.momentMs >= ENDING_AT.end) showPages(state, AFTER_PEACE, 'home');
  else if (state.stage === 'past' && state.momentMs >= PAST_AT.end) { state.won = true; showPages(state, LAST_PAGES, 'over'); }
}

const namesOn = locks => Object.fromEntries(Object.entries(locks).map(([lock, { by }]) => [lock, by.map(({ name, look }) => ({ name, look }))]));
function finishPlay(state, how) {
  if (state.part === 1) {
    state.kept = { ropes: state.p1.ropes.answer.length, locks: namesOn(state.p1.locks), log: state.p1.log };
    startMoment(state, 'quake');
  } else if (how === 'gone') startMoment(state, 'past');
  else {
    startMoment(state, 'ending');
    // Any friend still on the way in has arrived.
    Object.assign(state.p3, { inside: state.p3.inside + state.p3.walkers.length, walkers: [] });
    state.players.forEach((player, i) => { const [x, z] = CREW_SPOTS[i % CREW_SPOTS.length]; standUp(player); Object.assign(player, { x, z, dir: 0, route: null }); });
  }
}

/** Someone who scans the code later slips in where this part began, with silver on their belt like everyone else. */
function addPlayer(previous, player) {
  if (previous.over || previous.won || previous.players.length >= 16) return null;
  const state = structuredClone(previous);
  state.players.push({ ...newPlayer(player, arrival(state, state.players.length)), inputAt: state.elapsedMs, jobAt: state.elapsedMs, pouch: state.job?.spillMs === null || state.then === 'job' ? 0 : state.kept && state.then === 'home' ? 2 : 1 });
  if (state.phase === 'home') { state.players.at(-1).lock = LOCKS[3][state.players.length % 5]; state.players.at(-1).pouch = 2; }
  tell(state, 'join', `${player.name} is here to help.`);
  return state;
}

/* Inputs. */

const isInt = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const isFlag = value => typeof value === 'boolean';
/** Every input a phone may send, with a check for each of its values. */
const INPUTS = {
  ...guardroom.INPUTS,
  pin: { n: n => isInt(n, 0, 3) },
  jar: { from: n => isInt(n, 0, 3), to: n => isInt(n, 0, 3), mark: n => isInt(n, 0, 2), height: n => isInt(n, 1, 2) },
  move: { x: n => Number.isFinite(n) && Math.abs(n) <= 1, y: n => Number.isFinite(n) && Math.abs(n) <= 1 },
  act: {}, leave: {}, hint: {}, take: {},
  tie: { n: n => isInt(n, 0, 4), end: n => isInt(n, 0, 1), ring: n => isInt(n, -1, 11) }, hold: { on: isFlag },
  cut: { corner: n => isInt(n, 0, 3), hook: n => isInt(n, 0, 1), dots: n => isInt(n, 0, 3) }, print: {},
  hang: {}, round: {}, alarm: {}, haul: { n: n => isInt(n, -1, 4) },
  answer: { say: value => ['open', 'still', 'none'].includes(value) }, drag: {}, count: { n: n => isInt(n, 0, 30) }, tirzah: { still: isFlag },
};
function normalizeInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.kind !== 'string' || !Object.hasOwn(INPUTS, input.kind)) return null;
  const checks = Object.entries(INPUTS[input.kind]);
  if (Object.keys(input).length !== checks.length + 1 || !checks.every(([key, check]) => Object.hasOwn(input, key) && check(input[key]))) return null;
  return { kind: input.kind, ...Object.fromEntries(checks.map(([key]) => [key, input[key]])) };
}
/** The TV may only turn pages: `n` is the turn it is showing, and `skip` drops the rest of these pages. No phone can send this. */
function normalizeHostInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.kind !== 'page' || Object.keys(input).length !== 3) return null;
  if (!isInt(input.n, 0, Number.MAX_SAFE_INTEGER) || !isFlag(input.skip)) return null;
  return { kind: 'page', n: input.n, skip: input.skip };
}

function steer(state, player, { x, y }) {
  Object.assign(player, { stick: { x, y }, stickAt: state.elapsedMs });
  if (!pushing(state, player)) player.release = false;
}
function takeInput(state, player, input, part) {
  const station = stationOf(state, part, player.at);
  // A phone repeats a resting stick only when it lets go, so any input means somebody is there.
  player.inputAt = state.elapsedMs;
  if (input.kind === 'move') {
    steer(state, player, input);
    if (station && !HELD.includes(station.kind) && SEATED.includes(station.kind) && pushing(state, player) && !player.release) standUp(player);
  } else if (input.kind === 'hint') readHint(state, part.goalOf(state, player, station));
  else if (input.kind === 'act') press(state, player, part);
  else if (input.kind === 'leave') standUp(player);
  else if (input.kind === 'count') part.vote?.(state, player, input.n);
  else if (station) part.operate(state, player, input, station);
}

/** Feet and silver are the only sounds in the last watch. */
function clink(state, player) {
  if (state.phase !== 'last' || !player.walking || player.pouch !== 1 || !own(state).night.coverMs || state.elapsedMs - (state.clinkedAt ?? -CLINK_MS) < CLINK_MS) return;
  state.clinkedAt = state.elapsedMs;
  tell(state, 'clink', '');
}

function moveAll(state, dt) {
  const map = here(state);
  const part = PARTS[state.part];
  for (const player of state.players) {
    if (player.item && asleep(state, player)) letGo(state, player);
    if (player.route) {
      follow(player, OWN_FEET, dt);
      player.walking = player.route.length > 0;
      if (!player.route.length) player.route = null;
      continue;
    }
    // Somebody busy in a panel is working, however long they think.
    player.walking = pushing(state, player, 0.12) && !player.release && !player.at && !player.out && !part.standStill?.(state);
    if (!player.walking) continue;
    const next = walk(player, player.stick, dt / 1000, map, player.item);
    if (Math.hypot(next.x - player.x, next.z - player.z) > 0.01) player.dir = Math.atan2(next.x - player.x, next.z - player.z);
    Object.assign(player, next);
    clink(state, player);
  }
}

function step(previous, inputs, dt = 50, { departures = [] } = {}) {
  if (previous.over) return previous;
  const state = structuredClone(previous);
  const part = PARTS[state.part];
  for (const { playerId } of departures) {
    const gone = state.players.find(player => player.id === playerId);
    if (!gone) continue;
    letGo(state, gone);
    state.players = state.players.filter(player => player !== gone);
  }
  if (!state.players.length) { state.over = true; return state; }
  if (departures.length && (state.part !== 2 || state.stage === 'play')) part.shrink(state);
  if (state.stage !== 'play') {
    // A thumb lifted while nobody can walk still counts as lifted.
    for (const { playerId, input } of inputs) { const player = input.kind === 'move' && state.players.find(({ id }) => id === playerId); if (player) steer(state, player, input); }
    if (state.stage === 'story') runStory(state, inputs, dt); else if (state.stage === 'job') runJob(state, inputs, dt); else runMoment(state, dt);
    // The silver goes by itself. Nobody handed anything over.
    if (state.page === 'paid') for (const player of state.players) player.pouch = 2;
    return state;
  }
  state.elapsedMs += dt;
  state.partMs[state.part] += dt;
  if (part === guardroom) {
    for (const { playerId, input } of inputs) {
      const player = state.players.find(({ id }) => id === playerId);
      if (player) guardroom.accept(state, player, input);
    }
    if (guardroom.step(state, dt) === 'house') showPages(state, AFTER_GUARD, 'house');
    return state;
  }
  for (const { playerId, input } of inputs) {
    const player = state.players.find(({ id }) => id === playerId);
    if (player && !player.out && !player.route) takeInput(state, player, input, part);
  }
  moveAll(state, dt);
  const done = part.step(state, dt);
  runHints(state, part.goals(state), dt);
  if (done) finishPlay(state, done);
  return state;
}

/* What each screen may see. */

const itemShown = item => (kindOf(item) === 'rock' ? `rock${item.at(-1)}` : kindOf(item));
const publicPlayer = (state, player) => ({
  look: player.look, ...(player.style ? { style: player.style } : {}), x: round2(player.x), z: round2(player.z), d: round2(player.dir), w: Number(player.walking),
  b: stationOf(state, PARTS[state.part], player.at)?.kind ?? null, i: itemShown(player.item),
});
const publicItems = floor => floor.map(({ id, x, z }) => ({ id, x: round2(x), z: round2(z) }));
const shared = state => {
  const moment = ['quake', 'ending', 'past'].includes(state.stage);
  return {
    stage: state.stage, part: state.part, phase: state.phase, page: state.page, t: moment ? state.momentMs : 0, dark: Number(isDark({ stage: state.stage, t: state.momentMs })),
    title: Number(state.stage === 'play' && state.partMs[state.part] < TITLE_MS), time: Math.floor(state.elapsedMs / 1000), places: state.stage === 'play' ? PARTS[state.part].places?.(state) ?? [] : [],
    // One digit for each lock, in the order of LOCKS: 1 once it is shut.
    locks: (LOCKS[state.part] ?? []).map(lock => Number(own(state).locks[lock].shut)).join(''), won: state.won,
  };
};

export const nobodyGotPastUs = {
  id: 'nobody-got-past-us', minPlayers: 1, maxPlayers: 16,
  // No clock ends the game. This only closes a night that somebody left running.
  durationMs: 3 * 3_600_000,
  phoneSnapshotMs: 50, phoneSnapshotBytes: 3_072,
  createRound, normalizeInput, normalizeHostInput, step, addPlayer,
  // A saved night carries on after a restart. Raise this whenever the shape of the state changes.
  resumeVersion: 2,
  isStyle: value => typeof value === 'string' && STYLE.test(value),
  isRoundOver: state => state.over,
  scores: state => state.players.map(({ id }) => ({ playerId: id, score: Number(state.won) })),
  projectForPhone(state, playerId) {
    const player = state.players.find(({ id }) => id === playerId);
    if (!player) return null;
    const part = PARTS[state.part];
    const playing = state.stage === 'play';
    if (part === guardroom) return {
      ...shared(state), ...(playing ? guardroom.project(state, player) : {}),
      you: { look: player.look, pouch: player.pouch },
    };
    const station = stationOf(state, part, player.at);
    const view = part.project(state, player, playing ? station : null);
    const hint = playing && !player.out ? hintFor(state, player, part.goalOf(state, player, station)) : null;
    const aim = playing && !player.at && !player.out && !player.route ? part.aim(state, player) : null;
    // Trouble and the beam move about, so the phone's own map does not know where they are.
    const moving = typeof aim === 'string' && (part.spots?.(state) ?? []).find(({ id }) => id === aim);
    return {
      ...(state.stage === 'story' && state.page === 'seal' && player.touchedLock ? { memory: player.touchedLock } : {}),
      ...(state.stage === 'story' && state.page === 'pouch' && player.latched ? { memory: player.latched } : {}),
      ...shared(state), ...view, ...(hint ? { hint } : {}),
      ...(state.job ? { job: { mine: Number(state.job.taken.includes(playerId)), t: state.job.spillMs } } : {}),
      you: {
        ...publicPlayer(state, player), item: player.item, out: Number(player.out), pouch: player.pouch, at: player.at, solo: Number(state.players.length === 1), auto: Number(Boolean(player.route)),
        ...(player.say && player.say.until > state.elapsedMs ? { say: [player.say.n, player.say.text] } : {}),
      },
      others: state.players.filter(other => other !== player && !other.out && near(other, player, PHONE_REACH)).map(other => publicPlayer(state, other)),
      items: publicItems(state.floor.filter(item => near(item, player, PHONE_REACH))),
      prompt: playing ? prompt(state, player, part) : null, aim, ...(moving ? { aimAt: [round2(moving.x), round2(moving.z)] } : {}),
    };
  },
  projectForTv(state) {
    const { locks = {} } = own(state);
    const view = state.part === 2 && state.stage !== 'play' ? {} : PARTS[state.part].project(state);
    return {
      ...shared(state), ...view, turn: state.turn, last: Number(state.then === 'over' && !state.pages.length), fixed: Number(state.stage === 'story' && isFixed(state)), hold: Number(state.stage === 'story' && state.page in HOLDS && state.pageMs <= holdOf(state)),
      names: namesOn(locks), kept: state.page === 'seal' && state.kept ? state.kept.locks : null, stamp: state.stamp,
      job: state.job && { taken: state.job.taken.length, of: state.players.length, by: state.job.taken, t: state.job.spillMs },
      players: state.players.map(player => ({ ...publicPlayer(state, player), id: player.id, name: player.name, out: Number(player.out), pouch: player.pouch, idle: Number(state.stage === 'play' && idleFor(state, player) >= 30_000 && !player.at) })),
      awake: awake(state).length, items: publicItems(state.floor), news: state.news, times: [state.partMs[1], state.partMs[2], state.partMs[3]].map(ms => Math.floor(ms / 1000)), hints: state.hinted.length,
    };
  },
};

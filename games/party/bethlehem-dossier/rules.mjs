/**
 * The Bethlehem Dossier on the host: stages, parts, clocks and what each screen may see.
 * Each part runs in its own module. core.mjs holds what they share.
 */
import { STYLE } from '../../../ui/party/games/bethlehem-dossier/wardrobe.mjs';
import { SEATED, walk, within } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { mapOf } from '../../../ui/party/games/bethlehem-dossier/town-map.mjs';
import { ENDING, PRINT_AT, STORY } from '../../../ui/party/games/bethlehem-dossier/copy.mjs';
import { hashSeed } from '../whiteout-drift/city.mjs';
import {
  CARD_MS, ESCAPE_MS, FREE_MS, NOTICE_MS, forgotten, hintFor, kindOf, lateness, letGo, near, press, prompt, pushing, readHint, round2, runHints, shelter, standUp, stationOf, tell, turnPage,
} from './core.mjs';
import * as part1 from './part1.mjs';
import * as part2 from './part2.mjs';
import * as part3 from './part3.mjs';
import { BEATS, createCase } from './puzzles-new.mjs';
import { NOTCHES } from './puzzles.mjs';

const PARTS = [null, part1, part2, part3];
/** The night runs from one of these to the other. */
export const FIRST_PART = 1;
export const LAST_PART = 3;
/** Everyone gets a moment to look round. The town is more dangerous. */
const SAFE_MS = [null, FREE_MS, FREE_MS, 20_000];
/** The part's title stays up this long over live play. */
const TITLE_MS = 3_500;
export const INTRO_CARDS = STORY.length;
/** A page stays up briefly, so one eager press on the TV cannot turn two. */
const PAGE_HOLD_MS = 700;
/** The last picture hangs in silence this long before its words appear. */
const QUIET_MS = 3_000;
/** Where the captain stands to thank the clerks, looking at the press. */
const PRAISE = { x: 16.6, z: 10, dir: Math.atan2(14.9 - 16.6, 8.5 - 10) };
/** The order burns once half the clerks have held it this long in all, or by itself in the end. */
const BURN_HOLD_MS = 4_000;
const BURN_MS = 25_000;
/** Phones hear about clerks and items this near. */
const PHONE_REACH = 11;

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

/** Everything about a clerk that a new part clears. */
const fresh = () => ({
  walking: false, stick: { x: 0, y: 0 }, stickAt: 0, release: false, item: null, at: null, side: 0,
  seenMs: 0, stunMs: 0, freeMs: FREE_MS, out: false, holding: false, sketch: null, ring: null, lookedAt: 0, loudMs: 0,
});
const newClerk = ({ id, name, look, style }, spot) => ({ id, name, look, style, ...fresh(), ...spot, inputAt: 0, shifts: {}, caught: 0, clues: 0, keys: 0, lambs: 0, torches: 0, rings: 0, led: 0 });

function createRound(players, seed) {
  const state = {
    // `turn` counts every page shown, so a press always means the page the TV had up. Only the TV turns pages.
    stage: 'intro', card: 0, cardMs: CARD_MS, page: null, pages: [], turn: 0, journal: [],
    // The kinds of thing someone has picked up, and how many of the shepherds' tales have been told.
    shown: [], told: 0,
    // Only play is counted: no comic, no press at work, no burning order, no pause. `partMs` and `hints` have one entry for each part.
    // Nothing ends when they grow. They are kept for the last screen, and for comparing nights later.
    part: FIRST_PART, size: players.length, elapsedMs: 0, partMs: [0, 0, 0], hints: [0, 0, 0], hinted: [], openedMs: null,
    phase: null, players: players.map(player => newClerk(player)), floor: [], stuckMs: {}, news: { n: 0, kind: 'start', text: '' },
    seeds: [1, 2, 3].map(part => hashSeed(`${seed}:${part}`)), won: false, over: false, p1: null, p2: null, p3: null,
    // The clerks work out this case for Herod, see it printed as his order, and use it to reach the family first. `work` is who helped.
    case: createCase(randomFrom(hashSeed(`${seed}:case`)), players.length), work: { star: [], soldiers: [], tribute: [] }, report: null, print: null, burn: null, ink: [],
  };
  startPart(state, FIRST_PART);
  return state;
}

export function startPart(state, part) {
  const { spawn } = mapOf(part);
  // Clerks are already standing in the palace when they turn against Herod.
  const stay = state.part === 1 && part === 2;
  Object.assign(state, {
    part, size: state.players.length, openedMs: null, stuckMs: {}, hinted: [], floor: [], p1: null, p2: null, p3: null,
  });
  state.players.forEach((player, i) => Object.assign(player, {
    // A thumb still on the stick must lift before it walks again.
    ...fresh(), release: pushing(state, player), freeMs: SAFE_MS[part], inputAt: state.elapsedMs, ...(stay ? {} : spawn(i)),
  }));
  PARTS[part].create(state, randomFrom(state.seeds[part - 1]));
}

/** What follows the running part. The next part waits behind its story pages. */
export function finishPart(state) {
  if (state.part === 1) startPrint(state);
  else if (state.part < LAST_PART) {
    for (const page of ['reread', 'road', 'town']) turnPage(state, page);
    startPart(state, state.part + 1);
  } else {
    Object.assign(state, { won: true, burn: { ms: 0, totalMs: 0 } });
    for (const player of state.players) { standUp(player); Object.assign(player, { out: false, stunMs: 0, seenMs: 0 }); }
    turnPage(state, 'egypt');
    // Whoever found the house without the shepherds still hears what they saw.
    part3.tellTales(state);
  }
}

/** Herod's press prints everything the clerks worked out, and then one line they did not. */
function startPrint(state) {
  const { work, players, case: { street, sign, counts } } = state;
  Object.assign(state, {
    stage: 'print', print: { ms: 0, taps: 0 },
    report: { street, sign, counts, who: [work.star, work.soldiers, work.tribute], pulled: players.map(({ id }) => id) },
  });
  state.p1.captain.phase = 'away';
  for (const player of players) player.walking = false;
  tell(state, 'hammer', '');
}
const canStop = ({ ms }) => ms >= PRINT_AT.red && ms < PRINT_AT.late;

/** Nothing skips this, and nothing stops it. */
function runPrint(state, inputs, dt) {
  const { print } = state;
  // Every strike jars the roller. Only the first leaves a clerk's print on the order.
  if (canStop(print)) for (const { playerId, input } of inputs) {
    if (input.kind !== 'stop') continue;
    const clerk = state.players.find(player => player.id === playerId);
    if (!clerk) continue;
    print.taps++;
    state.ink ??= []; // A night saved before the press kept handprints.
    if (!state.ink.some(({ id }) => id === playerId)) state.ink.push({ id: playerId, look: clerk.look, name: clerk.name });
  }
  print.ms += dt;
  if (print.ms >= PRINT_AT.gone) Object.assign(state.p1.captain, { phase: 'walk', ...PRAISE });
  if (print.ms < PRINT_AT.end) return;
  state.print = null;
  turnPage(state, 'gifts');
  turnPage(state, 'warned');
  turnPage(state, 'turn');
  startPart(state, 2);
}

/** They can still destroy it. */
function runBurn(state, inputs, dt) {
  const { burn, players } = state;
  for (const { playerId, input } of inputs) {
    const player = input.kind === 'hold' && players.find(({ id }) => id === playerId);
    if (player) player.holding = input.on;
  }
  burn.totalMs += dt;
  if (handsOn(state) >= handsNeeded(state)) burn.ms += dt;
  if (burn.ms >= BURN_HOLD_MS || burn.totalMs >= BURN_MS) {
    const [page, ...pages] = ENDING;
    Object.assign(state, { stage: 'end', page, pages, cardMs: CARD_MS, turn: state.turn + 1 });
  }
}
const handsOn = ({ players }) => players.filter(({ holding }) => holding).length;
const handsNeeded = ({ players }) => Math.ceil(players.length / 2);

/** Someone who scans the code during the night slips in where this part began. */
function addPlayer(previous, player) {
  if (previous.over || previous.stage === 'end') return null;
  const state = structuredClone(previous);
  state.players.push({ ...newClerk(player, mapOf(state.part).spawn(state.players.length % 16)), inputAt: state.elapsedMs });
  tell(state, 'join', `${player.name} slips in to help.`);
  return state;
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
  if (['act', 'leave', 'hint', 'weigh', 'read', 'pull', 'heave', 'stop', 'ring'].includes(input.kind) && hasOnly(input, 'kind')) return { kind: input.kind };
  if (input.kind === 'take' && hasOnly(input, 'kind', 'n') && isInt(input.n, 11)) return { kind: 'take', n: input.n };
  if (input.kind === 'put' && hasOnly(input, 'kind', 'n', 'pan') && isInt(input.n, part1.BAGS - 1) && isInt(input.pan, 2)) return { kind: 'put', n: input.n, pan: input.pan };
  if (input.kind === 'turn' && hasOnly(input, 'kind', 'n') && isInt(input.n, NOTCHES - 1)) return { kind: 'turn', n: input.n };
  if (input.kind === 'hold' && hasOnly(input, 'kind', 'on') && typeof input.on === 'boolean') return { kind: 'hold', on: input.on };
  if (input.kind === 'bead' && hasOnly(input, 'kind', 'rod', 'n') && isInt(input.rod, 2) && isInt(input.n, 9)) return { kind: 'bead', rod: input.rod, n: input.n };
  if (input.kind === 'grab' && hasOnly(input, 'kind', 'ring') && isInt(input.ring, 3)) return { kind: 'grab', ring: input.ring };
  if (input.kind === 'crank' && hasOnly(input, 'kind', 'axis', 'by') && isInt(input.axis, 1) && (input.by === 1 || input.by === -1)) return { kind: 'crank', axis: input.axis, by: input.by };
  if (input.kind === 'lay' && hasOnly(input, 'kind', 'n', 'cell', 'turn') && isInt(input.n, 7) && isInt(input.cell, 6) && isInt(input.turn, 3)) return { kind: 'lay', n: input.n, cell: input.cell, turn: input.turn };
  if (input.kind === 'pour' && hasOnly(input, 'kind')) return { kind: 'pour' };
  if (input.kind === 'knock' && hasOnly(input, 'kind', 'n') && isInt(input.n, 2 ** BEATS - 1)) return { kind: 'knock', n: input.n };
  // One turn of a ring on the press. Without `by`, it is one pull on a bell.
  if (input.kind === 'ring' && hasOnly(input, 'kind', 'by') && (input.by === 1 || input.by === -1)) return { kind: 'ring', by: input.by };
  return null;
}

/** The TV may only turn pages: `n` is the page it has up, and `skip` drops the rest of the comic. No phone can send this. */
function normalizeHostInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  if (input.kind !== 'page' || !hasOnly(input, 'kind', 'n', 'skip') || !isInt(input.n, Number.MAX_SAFE_INTEGER) || typeof input.skip !== 'boolean') return null;
  return { kind: 'page', n: input.n, skip: input.skip };
}

/** Remember the stick. A released stick arms it again. */
function steer(state, player, { x, y }) {
  Object.assign(player, { stick: { x, y }, stickAt: state.elapsedMs });
  if (!pushing(state, player)) player.release = false;
}

/** The stick is still followed while nobody can walk, so a thumb lifted meanwhile counts as lifted. */
function followSticks(state, inputs) {
  for (const { playerId, input } of inputs) {
    const player = input.kind === 'move' && state.players.find(({ id }) => id === playerId);
    if (player) steer(state, player, input);
  }
}

/**
 * A page turns by itself in time, or when the TV asks. A skip drops the rest of this comic.
 * The very last page stays until the TV moves on, and nothing skips it.
 */
function runStory(state, inputs, dt) {
  const asked = inputs.filter(({ host, input }) => host && input.kind === 'page' && input.n === state.turn);
  const last = isLastPage(state);
  const skip = !last && asked.some(({ input }) => input.skip);
  state.cardMs -= dt;
  const next = state.cardMs < CARD_MS - PAGE_HOLD_MS && asked.some(({ input }) => !input.skip);
  if (!skip && !next && (last || state.cardMs > 0)) return;
  if (last) { state.over = true; return; }
  Object.assign(state, { cardMs: CARD_MS, turn: state.turn + 1 });
  if (state.stage === 'intro') {
    state.card = skip ? INTRO_CARDS : state.card + 1;
    if (state.card < INTRO_CARDS) return;
    state.stage = 'play';
    // Clerks may have come and gone during the comic, so share out the work again.
    startPart(state, FIRST_PART);
    return;
  }
  // File a scene only when the TV has moved past it. A skipped scene can still be read in private.
  if (state.stage === 'story') (state.journal ??= []).push(state.page, ...(skip ? state.pages : []));
  if (skip) state.pages = state.stage === 'end' ? state.pages.slice(-1) : [];
  state.page = state.pages.shift() ?? null;
  if (!state.page) state.stage = state.burn ? 'burn' : 'play';
}
const isLastPage = ({ stage, pages }) => stage === 'end' && !pages.length;

function takeInput(state, player, input, part) {
  player.inputAt = state.elapsedMs;
  if (input.kind === 'move') {
    steer(state, player, input);
    if (pushing(state, player) && !player.release && SEATED.includes(stationOf(player.at)?.kind)) standUp(player);
  } else if (input.kind === 'hint') readHint(state, part.goalOf(state, player));
  else if (player.stunMs) return;
  else if (input.kind === 'act') press(state, player, part);
  else if (input.kind === 'leave') standUp(player);
  else if (player.at) part.operate(state, player, input);
}

function moveAll(state, dt, part) {
  const map = mapOf(state.part);
  for (const player of state.players) {
    if (player.item && forgotten(state, player)) letGo(state, player);
    player.freeMs = Math.max(0, player.freeMs - dt);
    if (player.stunMs) {
      player.stunMs = Math.max(0, player.stunMs - dt);
      if (!player.stunMs) player.freeMs = FREE_MS;
    }
    player.walking = pushing(state, player, 0.12) && !player.release && !player.at && !player.stunMs && !player.out;
    if (!player.walking) continue;
    const next = walk(player, player.stick, dt / 1000, map, player.item);
    if (Math.hypot(next.x - player.x, next.z - player.z) > 0.01) player.dir = Math.atan2(next.x - player.x, next.z - player.z);
    Object.assign(player, next);
    part.walked?.(state, player);
    if (state.openedMs !== null && within(map.exit, player)) {
      Object.assign(player, { out: true, walking: false, item: null });
      tell(state, 'out', `${player.name} is out!`);
    }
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
  if (departures.length && ['play', 'story'].includes(state.stage)) part.shrink?.(state);
  if (state.stage !== 'play') {
    followSticks(state, inputs);
    (state.stage === 'print' ? runPrint : state.stage === 'burn' ? runBurn : runStory)(state, inputs, dt);
    return state;
  }
  state.elapsedMs += dt;
  state.partMs[state.part - 1] += dt;
  for (const { playerId, input } of inputs) {
    const player = state.players.find(({ id }) => id === playerId);
    if (player && !player.out) takeInput(state, player, input, part);
  }
  // Someone has just turned a page, so nobody walks or gets caught any more.
  if (state.stage !== 'play') return state;
  moveAll(state, dt, part);
  const done = part.step(state, dt);
  runHints(state, part.goals(state), dt);
  if (done) finishPart(state);
  return state;
}

/** What floats above a clerk's head on both screens. */
function badge(state, player) {
  if (player.stunMs) return 'caught';
  const station = stationOf(player.at);
  return station && PARTS[state.part].help?.(state, station) ? 'help' : station?.kind ?? null;
}

const publicPlayer = (state, player) => ({
  look: player.look, ...(player.style ? { style: player.style } : {}), x: round2(player.x), z: round2(player.z), d: round2(player.dir),
  w: Number(player.walking), b: badge(state, player), i: kindOf(player.item),
});
const publicItems = floor => floor.map(({ id, x, z }) => ({ id, x: round2(x), z: round2(z) }));
/** Herod's order: the street, the sign and how many of each soldier. */
const orderOf = ({ street, sign, counts: { spear, torch, horse } }) => [street, sign, spear, torch, horse];
/** One bit for each printed line this clerk helped with, in the order they are printed, and 8 for being there when it was printed. */
const mineOf = ({ who, pulled }, id) => who.reduce((bits, names, n) => bits | names.some(name => name.id === id) << n, pulled.includes(id) << 3);
/** How much of the order is ash, from 0 to 1. It creeps on even with nobody holding it. */
const ash = ({ ms, totalMs }) => round2(Math.min(1, Math.max(ms / BURN_HOLD_MS, totalMs / BURN_MS)));
/** What both screens show whichever part is running. */
const shared = state => ({
  stage: state.stage, won: state.won, part: state.part, phase: state.phase, title: Number(state.partMs[state.part - 1] < TITLE_MS),
  places: PARTS[state.part].places(state), ...(state.report ? { order: orderOf(state.report) } : {}), open: Number(state.openedMs !== null),
  // Whole seconds of play so far, and how late the night looks.
  time: Math.floor(state.elapsedMs / 1000), late: round2(lateness(state)),
});

export const bethlehemDossier = {
  id: 'bethlehem-dossier', minPlayers: 1, maxPlayers: 16,
  // No clock ends the game. This only closes a night that somebody left running.
  durationMs: 3 * 3_600_000,
  // A camera that follows each clerk needs quicker and larger phone packets.
  phoneSnapshotMs: 50, phoneSnapshotBytes: 3_072,
  createRound, normalizeInput, normalizeHostInput, step, addPlayer,
  // The journal and ink are optional for existing v5 nights. Raise this on incompatible changes.
  resumeVersion: 5,
  isStyle: value => typeof value === 'string' && STYLE.test(value),
  isRoundOver: state => state.over,
  scores: state => state.players.map(({ id }) => ({ playerId: id, score: Number(state.won) })),
  projectForPhone(state, playerId) {
    const player = state.players.find(({ id }) => id === playerId);
    if (!player) return null;
    const part = PARTS[state.part];
    const { act, ...view } = part.project(state, player);
    // One "?" serves both. A panel shows the hint for its puzzle, and a clerk on foot the hint for what they carry.
    const text = hintFor(state, player, part.goalOf(state, player));
    const hint = text ? { hint: text } : {};
    const panel = act && !SEATED.includes(act.kind);
    const target = player.at || player.stunMs || player.out ? null : shelter(state, player) ?? part.aim(state, player);
    return {
      ...shared(state), ...view, ...(state.report ? { mine: mineOf(state.report, playerId) } : {}),
      ...(state.stage === 'play' && state.journal?.length ? { journal: state.journal.slice() } : {}),
      ...(['story', 'end'].includes(state.stage) ? { page: state.page } : {}),
      ...(state.ink?.some(({ id }) => id === playerId) ? { ink: 1 } : {}),
      ...(state.print ? { print: { t: state.print.ms, stop: Number(canStop(state.print)) } } : {}),
      ...(state.stage === 'burn' ? { burn: { done: ash(state.burn), on: Number(player.holding) } } : {}),
      you: { ...publicPlayer(state, player), stun: player.stunMs, seen: round2(player.seenMs / NOTICE_MS), out: player.out, item: player.item },
      others: state.players.filter(other => other !== player && !other.out && near(other, player, PHONE_REACH)).map(other => publicPlayer(state, other)),
      items: publicItems(state.floor.filter(item => near(item, player, PHONE_REACH))),
      prompt: prompt(state, player, part), act: panel ? { ...act, ...hint } : act, ...(panel ? {} : hint),
      aim: Array.isArray(target) ? target.map(round2) : target,
    };
  },
  projectForTv(state) {
    return {
      ...shared(state), ...PARTS[state.part].project(state),
      card: state.card, page: state.page, turn: state.turn, last: Number(isLastPage(state)), print: state.print && { t: state.print.ms, taps: state.print.taps },
      burn: state.stage === 'burn' ? { done: ash(state.burn), hands: handsOn(state), need: handsNeeded(state) } : null,
      ...(state.ink?.length ? { ink: state.ink.map(({ name, look }) => ({ name, look })) } : {}),
      // Who helped with each printed line.
      who: state.report?.who.map(names => names.map(({ name, look }) => ({ name, look }))) ?? null,
      quiet: Number(state.stage === 'end' && state.page === 'safe' && state.cardMs > CARD_MS - QUIET_MS),
      players: state.players.filter(({ out }) => !out).map(player => ({ ...publicPlayer(state, player), id: player.id, name: player.name })),
      items: publicItems(state.floor),
      escape: state.openedMs === null ? null : Math.max(0, Math.ceil((ESCAPE_MS - state.elapsedMs + state.openedMs) / 1000)),
      times: state.partMs.map(ms => Math.floor(ms / 1000)), news: state.news,
      deeds: state.players.map(({ id, caught, clues, keys, lambs, torches, rings, led }) => ({ id, caught, clues, keys, lambs, torches, rings, led })),
    };
  },
};

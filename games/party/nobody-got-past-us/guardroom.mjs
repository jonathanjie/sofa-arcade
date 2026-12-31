/**
 * Part two. No walking. A torn left edge (A–H) fits just one numbered
 * right edge (1–8). These records are the crew's own game, not scripture.
 * The host deals each half to one phone initially, but anyone can reach
 * across for another slip, even when a player goes quiet or leaves.
 */
import { HINT_AT, tell } from './core.mjs';
import { shuffle } from './puzzles.mjs';
import { placeText } from './watch.mjs';

const bounded = high => n => Number.isInteger(n) && n >= 0 && n <= high;
const hand = bounded(15);
export const INPUTS = {
  guardTurn: { hand, other: bounded(16) },
  guardJoin: { hand, other: hand },
  guardInk: { hand, word: bounded(3) },
  guardAlibi: { a: bounded(4), b: bounded(4) },
  guardVote: { a: bounded(4), b: bounded(4) },
};

const WATCH = ['Dusk', 'First watch', 'Second watch', 'Last watch'];
const JOB = { rope: 'hauled a rope', fox: 'chased a fox', fire: 'fed the fire' };
const LOCK = { ropes: 'tied the ropes', seal: 'cut the seal', bells: 'hung the bells', fires: 'lit the fires', gaps: 'built the wall' };
// The two impossible lines concern one instant. Nothing here asks the
// players to assert what happened at the tomb while they could not see.
const EYES = [
  'We all slept through the theft.',
  'We saw their faces as they stole him.',
  'We were sent to guard the tomb.',
  'The stone stood open at dawn.',
  'We took our pay before the watch.',
];
const WAIT = 16;
const label = n => n < 8 ? 'ABCDEFGH'[n] : String(n - 7);
const joinMs = 2_500;
const voteMs = 12_000;
const revealMs = 6_000;

function records(kept, count, random) {
  const events = kept?.log ?? [];
  const first = events.find(e => e.watch === 1);
  const second = events.find(e => e.watch === 2);
  const other = shuffle(events.filter(e => e !== first && e !== second && e.watch !== 3), random);
  const lines = [first, second, ...other].filter(Boolean).map(({ watch, kind, place, name }) =>
    [WATCH[watch], name, JOB[kind] ?? `led out a ${kind}`, `by ${placeText(place)}`]);
  // If a very large crew arrives after a small group's watch, use the
  // earlier signed locks, too. Only use words that came from this night.
  for (const [lock, names] of Object.entries(kept?.locks ?? {})) {
    if (names.length) lines.push([WATCH[0], names[0].name, LOCK[lock], 'at the tomb']);
  }
  // Also useful when a fixture enters the guardroom on its own.
  for (const words of ['lit the fires', 'put up bells', 'set the seal', 'tied the ropes', 'filled the gaps', 'stood guard', 'checked the wall']) {
    if (lines.length >= count - 1) break;
    lines.push([WATCH[0], 'The crew', words, 'at the tomb']);
  }
  return shuffle([...lines.slice(0, count - 1), [WATCH[3], 'The crew', 'stood guard', 'at every lock']], random);
}

// Little substitutions from the same garden start to add up. His last
// watch always says the crew fell asleep, the very claim heard in the comic.
function forge(words, word, log, random) {
  if (words[0] === WATCH[3]) return 'fell asleep';
  const options = [
    WATCH.slice(0, 3),
    [...log.map(row => row[1]), 'Tirzah', 'The Captain'],
    [...Object.values(JOB), 'lit a torch', 'checked the wall'],
    ['by the well', 'by the rock', 'by the gate', 'by the olives', 'by the thorns'],
  ][word];
  return shuffle(options.filter(s => s !== words[word]), random)[0];
}

// Compare three signed entries. A player may have done both jobs, and
// two watches can use the same post. Never assume names or places differ.
// Keep the actual slips in their original positions even when a guard leaves.
function alibi(rows, random) {
  const picks = WATCH.slice(1).map(watch => rows.findIndex(row => row.words[0] === watch));
  if (picks.includes(-1)) return null;
  const [first, second, last] = picks;
  const a = label(first), b = label(second);
  const [, guard, action, post] = rows[first].words;
  const [, nextGuard, nextAction, nextPost] = rows[second].words;
  const [early, late] = random() < .5 ? [first, last] : [second, last];
  const [one, two] = shuffle(picks, random);
  const time = index => rows[index].words[0].toLowerCase();
  const pairs = [
    [`${label(early)} came before ${label(late)}.`, `${label(early)} came after ${label(late)}.`],
    [`${a} and ${b} bear the same name.`, `${a} and ${b} bear different names.`],
    [`${a} and ${b} name the same post.`, `${a} and ${b} name different posts.`],
    [`${label(one)} was the ${time(one)}.`, `${label(one)} was the ${time(two)}.`],
    [`We ${action} before we ${nextAction}.`, `We ${nextAction} before we ${action}.`],
  ];
  if (guard !== nextGuard) pairs[1].reverse();
  if (post !== nextPost) pairs[2].reverse();
  // Repeating a job tells us nothing about its order.
  if (action === nextAction) pairs[4] = ['Both early watches show the same job.', 'The two early watches show different jobs.'];
  const shuffled = shuffle(pairs, random);
  const falseLines = shuffle([0, 1, 2, 3, 4], random).slice(0, 2).sort((x, y) => x - y);
  // Sometimes the hour has washed off the first two entries. The
  // scribe's cross-reference survives, pointing to the numbered half
  // the players matched earlier. Either direction fixes the full order.
  const blot = random() < .5 ? null : random() < .5 ? first : second;
  return {
    blot, picks: picks.sort((x, y) => x - y),
    claims: shuffled.map((pair, i) => pair[Number(falseLines.includes(i))]),
    falseLines, corrections: falseLines.map(i => shuffled[i][0]),
  };
}

export function create(state, random) {
  const count = Math.max(3, Math.ceil(state.players.length / 2));
  const signs = shuffle([0, 1, 2, 3, 4, 5, 6, 7], random);
  const numbers = shuffle(signs.slice(0, count).map((_, i) => 8 + i), random);
  // Even in a small room the two sorted piles should need reassembling.
  if (numbers.every((n, i) => n === i + 8)) numbers.push(numbers.shift());
  const changed = Array.from({ length: 2 }, () => shuffle([0, 1, 2, 3], random)).flat();
  const log = records(state.kept, count, random);
  const last = log.findIndex(row => row[0] === WATCH[3]);
  const verb = changed.indexOf(2, last < 4 ? 0 : 4);
  [changed[last], changed[verb]] = [changed[verb], changed[last]];
  const rows = log.map((words, i) => ({
    words, sign: signs[i], right: numbers[i], word: changed[i], lie: forge(words, changed[i], log, random),
    joined: false, fixed: false,
  }));
  state.phase = 'shards';
  state.p2 = {
    rows, seats: [], thought: 0, pause: 0, spoken: false, attempt: 0, wait: 0,
    order: shuffle(EYES.map((_, i) => i), random), alibi: alibi(rows, random),
  };
  deal(state);
}

function rowFor(rows, n) {
  return n < 8 ? rows[n] : rows.find(row => row.right === n);
}
const closed = (row, phase) => phase === 'shards' ? row.joined : row.fixed;
function newSeat(id) {
  return { id, hand: WAIT, other: WAIT, note: '', until: 0, vote: null };
}
const both = rows => rows.flatMap((_, i) => [i, i + 8]);

// Assign different unsolved halves where possible. Keep everyone's place
// across reconnects. No player ever owns an exclusive lock on a slip.
function deal({ p2, phase, players }) {
  const { rows, seats } = p2;
  const free = both(rows).filter(n => !closed(rowFor(rows, n), phase));
  if (!free.length) return;
  for (const { id } of players) {
    let seat = seats.find(s => s.id === id);
    if (!seat) { seat = newSeat(id); seats.push(seat); }
    if (free.includes(seat.hand)) {
      if (!free.includes(seat.other)) seat.other = WAIT;
      continue;
    }
    const load = n => seats.filter(s => s.hand === n).length;
    seat.hand = free.sort((a, b) => load(a) - load(b))[0];
    seat.other = WAIT;
    seat.note = '';
  }
}

// Joining the room and stepping the clock are separate operations. Deal a
// read-only preview of the new seats so the first tap uses the same hand.
function preview(state) {
  const { p2 } = state;
  if (p2.seats.length === state.players.length || p2.pause) return p2.seats;
  const table = { ...p2, seats: p2.seats.map(s => ({ ...s })) };
  deal({ ...state, p2: table });
  return table.seats;
}

export function shrink({ p2, players }) {
  p2.seats = p2.seats.filter(s => players.some(p => p.id === s.id));
}

const letterOf = (rows, n) => n < 8 ? n : rows.findIndex(row => row.right === n);
const mate = (rows, n) => n < 8 ? rows[n].right : letterOf(rows, n);
const voting = phase => phase === 'alibi' || phase === 'witness';
function spoken({ phase, p2 }, [a, b]) {
  if (phase === 'alibi') return p2.alibi.falseLines.includes(a) && p2.alibi.falseLines.includes(b) && a !== b;
  return p2.order[a] + p2.order[b] === 1 && a !== b;
}
const level = p2 => HINT_AT.filter(ms => p2.thought >= ms).length;
const note = (state, seat, text) => {
  seat.note = text;
  seat.until = state.elapsedMs + 2_600;
};

export function accept(state, player, input) {
  const { phase, p2 } = state;
  if (!player || p2.pause || p2.spoken || !(input.kind === 'hint' || Object.hasOwn(INPUTS, input.kind))) return;
  player.inputAt = state.elapsedMs;
  if (input.kind === 'hint') {
    const key = '2' + phase + level(p2);
    if (level(p2) && !state.hinted.includes(key)) state.hinted.push(key);
    return;
  }
  if (voting(phase)) {
    let seat = p2.seats.find(s => s.id === player.id);
    if (!seat) { seat = newSeat(player.id); p2.seats.push(seat); }
    const { a, b } = input;
    if (input.kind !== (phase === 'alibi' ? 'guardAlibi' : 'guardVote') || a === b || seat.vote) return;
    seat.vote = [a, b];
    tell(state, 'ink', '');
    return;
  }
  if (p2.seats.length !== state.players.length) deal(state);
  const seat = p2.seats.find(s => s.id === player.id);
  const { rows } = p2;
  const { hand: n, other, word } = input;
  const row = rowFor(rows, n);
  if (!row || closed(row, phase)) return;
  if (input.kind === 'guardTurn') {
    if (other !== WAIT && (phase !== 'shards' || !rowFor(rows, other) || (n < 8) === (other < 8) || closed(rowFor(rows, other), phase))) return;
    if (seat.hand === n && seat.other === other) return;
    Object.assign(seat, { hand: n, other, note: '' });
    tell(state, 'tear', '');
    return;
  }
  if (seat.hand !== n) return; // Late message from a slip already put down.
  if (phase === 'shards' && input.kind === 'guardJoin') {
    const piece = rowFor(rows, other);
    if (seat.other !== other || !piece || piece.joined || (n < 8) === (other < 8)) return;
    if (row !== piece) { note(state, seat, 'The cuts don’t meet.'); return; }
    row.joined = true;
    tell(state, 'match', '');
  } else if (phase === 'oath' && input.kind === 'guardInk') {
    if (row.word !== word) { note(state, seat, 'That part was in the log.'); return; }
    row.fixed = true;
    tell(state, 'ink', '');
  } else return;
  p2.thought = 0;
  if (rows.every(r => closed(r, phase))) p2.pause = joinMs;
  else deal(state);
}

export function step(state, dt) {
  const { p2, phase, players } = state;
  if (p2.pause) {
    p2.pause = Math.max(0, p2.pause - dt);
    if (p2.pause) return;
    p2.thought = 0;
    if (phase === 'witness') return 'house';
    if (phase === 'shards') {
      state.phase = 'oath';
      p2.seats = [];
      deal(state);
      tell(state, 'silver', '');
    } else {
      // Earlier saved nights had just one vote. Keep their existing deal.
      state.phase = phase === 'oath' && p2.alibi ? 'alibi' : 'witness';
      Object.assign(p2, { spoken: false, attempt: 0, wait: 0 });
      p2.seats = players.map(p => newSeat(p.id));
      tell(state, 'tear', '');
    }
    return;
  }
  p2.thought += dt;
  if (!voting(phase)) {
    if (p2.seats.length !== players.length) deal(state);
    return;
  }
  const votes = p2.seats.filter(s => s.vote);
  if (!votes.length) { p2.wait = 0; return; }
  p2.wait += dt;
  if (votes.length < players.length && p2.wait < voteMs) return;
  p2.wait = 0;
  // At least half of the people who spoke have to agree. A phone left on
  // the table can never veto the people still telling the story.
  if (votes.filter(s => spoken(state, s.vote)).length >= Math.ceil(votes.length / 2)) {
    p2.spoken = true;
    p2.pause = revealMs;
    tell(state, 'truth', '');
  } else {
    p2.seats.forEach(s => { s.vote = null; });
    p2.attempt++;
    tell(state, 'tear', '');
  }
}

function nudge({ phase, p2 }, n) {
  const step = level(p2);
  if (!step || p2.pause) return null;
  const { rows, order } = p2;
  if (phase === 'alibi') {
    const [a, b] = p2.alibi.falseLines;
    const faded = p2.alibi.blot != null;
    const letterAt = watch => label(p2.alibi.picks.find(i => rows[i].words[0] === WATCH[watch]));
    return [
      faded ? 'The scribe numbered the right halves. Which one came first?' : 'The letters are on our three slips. Read them off the TV.',
      faded ? `First ${letterAt(1)}, then ${letterAt(2)}, last ${letterAt(3)}. Check names and posts too.` : 'Sort the slips by watch, then compare the names and posts.',
      `Challenge lines ${a + 1} and ${b + 1}. ${p2.alibi.corrections.join(' ')}`,
    ][step - 1];
  }
  if (phase === 'witness') return [
    'The Captain wants you to say two things at once.',
    'What can a sleeping guard see?',
    `Put lines ${order.indexOf(0) + 1} and ${order.indexOf(1) + 1} together.`,
  ][step - 1];
  if (phase === 'shards') return [
    'Compare the three rows cut into the wax.',
    'Read from top to bottom. Find the same three counts.',
    `${label(n)} fits ${label(mate(rows, n))}. Press the two halves together.`,
  ][step - 1];
  const row = rowFor(rows, n);
  return [
    'The Captain changed just one piece of each line.',
    'Read your half aloud. Turn the slip to read the other half.',
    `Strike out “${row.lie}”. Your log says “${row.words[row.word]}”.`,
  ][step - 1];
}

const counts = sign => [1 + (sign & 1), 1 + ((sign >> 1) & 1), 1 + (sign >> 2)];
const torn = (rows, n) => {
  const row = rowFor(rows, n);
  return { cuts: counts(row.sign), words: n < 8 ? row.words.slice(0, 2) : row.words.slice(2) };
};

function restored({ rows, alibi: { picks, blot } }) {
  return picks.map(i => {
    const { right, words } = rows[i];
    const row = { letter: label(i), right, words };
    if (blot == null || words[0] === WATCH[3]) return row;
    const other = picks.find(j => j !== i && rows[j].words[0] !== WATCH[3]);
    const when = words[0] === WATCH[1] ? 'Before' : 'After';
    const stamp = i === blot ? `${when} No. ${label(rows[other].right)}` : '—';
    return { ...row, words: [stamp, ...words.slice(1)] };
  });
}

/** The TV never sees a cut, an unjoined line, a forgery or a vote. */
export function project(state, player) {
  const { phase, p2, players } = state;
  const { rows } = p2;
  if (voting(phase)) {
    const { seats } = p2;
    const seat = player && seats.find(s => s.id === player.id);
    const count = seats.filter(s => s.vote).length;
    const common = {
      count, of: players.length, retry: p2.attempt,
      left: p2.wait ? Math.ceil((voteMs - p2.wait) / 1000) : 0,
    };
    if (phase === 'alibi') {
      const { corrections } = p2.alibi;
      if (p2.spoken) return { guard: { ...common, reveal: corrections } };
      if (!player) return { guard: { ...common, ledger: restored(p2) } };
    }
    if (p2.spoken) return { guard: { ...common, reveal: EYES.slice(0, 2) } };
    return { guard: player ? {
      ...common, lines: phase === 'alibi' ? p2.alibi.claims : p2.order.map(i => EYES[i]), vote: seat?.vote ?? null, hint: nudge(state),
    } : common };
  }
  const completed = rows.map(row => closed(row, phase));
  const done = completed.filter(Boolean).length;
  const common = { done, of: rows.length, pause: Boolean(p2.pause), solo: players.length === 1 };
  const seats = preview(state);
  if (!player) return { guard: {
    ...common,
    // Only the slip labels a player holds are public. Once the second
    // task starts, read the originals to one another to catch his edits.
    hands: players.map(player => seats.find(s => s.id === player.id)?.hand ?? WAIT),
    ledger: rows.map(row => closed(row, phase)
      ? { right: row.right, words: row.words, fixed: row.fixed }
      : row.joined ? { right: row.right } : {}),
  } };
  if (p2.pause) return { guard: common };
  const seat = seats.find(s => s.id === player.id);
  const n = seat.hand;
  const row = rowFor(rows, n);
  const guard = {
    ...common, hand: n, hint: nudge(state, n),
    note: seat.until > state.elapsedMs ? seat.note : '',
    free: both(rows).filter(i => !closed(rowFor(rows, i), phase)),
    piece: torn(rows, n),
  };
  if (phase === 'shards') {
    if (seat.other !== WAIT) { guard.other = seat.other; guard.peek = torn(rows, seat.other); }
  } else {
    guard.mate = mate(rows, n);
    guard.copy = row.words.map((word, i) => i === row.word ? row.lie : word);
  }
  return { guard };
}

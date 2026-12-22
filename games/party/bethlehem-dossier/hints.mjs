/** Everything the "?" can say. The longer a goal goes without progress, the more it tells, and the last hint says plainly what to do. */
import { HOUSES, STREETS } from '../../../ui/party/games/bethlehem-dossier/town-map.mjs';
import { ENDS, RIBBONS, SEALS, STONES, skyOf } from './puzzles.mjs';
import { BEATS, shaftStep, streetOf } from './puzzles-new.mjs';

/** Two hints for each goal, shown only when a clerk asks. The first nudges and the second tells how. A few places have words of their own. */
export const HINTS = Object.freeze({
  jobs: ['Three jobs, three reports.', 'Go to a gold ring on the floor and finish the job there. Carry each report to Herod’s press.'],
  keys: ['Every puzzle in these two rooms hides an iron key.', 'Go to a gold ring on the floor and solve what stands there. Carry each key to Herod’s press.'],
  star: ['Someone should be looking at the real sky.', 'Turn the ring until each beast stands over the same landmark as in the window. Then both press the seal together.'],
  window: ['Someone is waiting at the star dial for what you can see.', 'Tell the dial which beast stands over which landmark. Then both press the seal together.'],
  starAlone: ['Look out of the window first. Your phone remembers the sky.', 'Turn the ring until the beast stands over the same landmark as in the window, then hold the seal.'],
  soldiers: ['Who passes the gate? Who passes the road?', 'Look out through the barred arches downstairs. Set each rod to how many of that soldier go by.'],
  tribute: ['Eight of these weigh the same.', 'Weigh three bags against three. The heavy bag is on the side that drops. If they balance, it is in the rest.'],
  pull: ['The page is ready. The press won’t move by itself.', 'Half of you must pull the press together, and never more than four.'],
  scroll: ['The sealed letters know which scroll.', 'Find three sealed letters, warm each at the lamp, and take the one scroll that fits them all.'],
  mosaic: ['The floor hates a bare tile.', 'Join each pair of pegs and cover every tile. Some threads must go the long way round.'],
  well: ['The hook is blind. Someone at the rim is not.', 'One person looks down the well and calls the way. The others turn the cranks. Three bumps and the hook slips.'],
  wellAlone: ['The hook is blind. Your phone remembers what you saw.', 'Look down the well, then go and turn a crank while your phone still shows the way. Three bumps and the hook slips.'],
  mould: ['Not every piece came from this pot.', 'Tap a piece to turn it. Smooth edges go outside and every seam must match. Two are left over.'],
  rings: ['Watch what the chain drags with it.', 'Start with the first ring and work along. The first word is HEROD.'],
  latch: ['The press gave up more than a message.', 'It printed a key. Carry it to the small door between the lamp and the great door.'],
  study: ['Only the TV shows when he stirs.', 'Someone watches the TV and calls out. Everyone in the study stands still until he sleeps again.'],
  great: ['A great key is no use until it is in the great door.', 'Carry every great key to the great door and fit it.'],
  stones: ['The stones are not equal. A light upstairs knows their order.', 'Warm the box at the hall lamp to see the signs from lightest to heaviest. Try the heaviest stone first, and take back any that is too much.'],
  find: ['His order names a street and a sign. That still leaves three houses.', 'Two shepherds each know one more thing about the house. Bring them their lost lambs, then match every clue to what you see on the TV.'],
  lambs: ['Full stride scares a lamb.', 'Carry each lamb to a shepherd. Push the stick only half way and it stays quiet.'],
  knock: ['The hills are talking.', 'Climb a ladder and find the fire with the same sign as the door. Copy its long and short flashes.'],
  hills: ['The hills are talking.', 'Find the fire with the same sign as the door. Call out its long and short flashes to whoever is knocking.'],
  lead: ['They won’t cross torchlight. You needn’t put out every torch.', 'Two torches on one road are enough. Stand at a torch to put it out, then walk ahead with the lantern.'],
  bell: ['Each patrol answers to its own number.', 'Look at Herod’s order. Ring once for each soldier, and that patrol comes to the bell.'],
  heave: ['The drum keeps time for the rope.', 'At least half of you must take the rope. Pull together every time the drum beats.'],
});

const kindOf = item => item?.replace(/\d+$/, '');
const list = words => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]);
/** The same step many times over is said once. Each is [word, word, word] into ['down 2', 'right']. */
function runs(steps) {
  const found = [];
  for (const step of steps) if (found.at(-1)?.[0] === step) found.at(-1)[1]++; else found.push([step, 1]);
  return found.map(([step, times]) => (times > 1 ? `${step} ${times}` : step));
}

/* Part one. */

const goldBeast = ({ p1: { star } }) => skyOf(star, star.skies[Math.min(star.done, star.skies.length - 1)])[0];
const starHint = end => state => { const { beast, mark } = goldBeast(state); return `At the star dial, turn the ring until the ${beast} is over the ${mark}. ${end}`; };
const PLURAL = { spear: 'spears', torch: 'torches', horse: 'horses' };
const NEXT_REPORT = [
  ({ players }) => (players.length > 1 ? 'Do the star next. One of you looks out of the window and says where the gold beast stands. One of you turns the star dial to match.'
    : 'Do the star next. Look out of the window, then go to the star dial and turn it to match.'),
  () => 'Count the soldiers next. Look out at the gate and at the road, count each kind, and set the numbers on the abacus.',
  () => 'Weigh the bags next. Bring any loose bags to the scales, then weigh three bags against three.',
];
function nextReport(state) {
  const { reports } = state.p1;
  if (reports.includes(1)) return 'A finished report is not at the press yet. Whoever has it takes it to Herod’s press. If it was dropped, look on the floor.';
  return NEXT_REPORT[Math.max(0, reports.indexOf(0))](state);
}
function heavyBag({ p1: { scales: { heavy } }, floor, players }) {
  const id = `bag${heavy}`;
  const away = floor.some(item => item.id === id) || players.some(({ item }) => item === id);
  return `Bag ${heavy + 1} is the heavy one. ${away ? 'Bring it to the scales. Then choose' : 'At the scales, choose'} “Cut one open”, tap bag ${heavy + 1} and cut it.`;
}

/* Part two. */

/** The easiest key that is still hidden. */
function nextKey(state) {
  const { p2: { jobs }, floor, players } = state;
  if ([...floor.map(({ id }) => id), ...players.map(({ item }) => item)].some(id => kindOf(id) === 'key')) return 'There is an iron key on the floor or in somebody’s hands. Take it to Herod’s press and fit it.';
  if (!jobs.scroll) return 'Try the scrolls next. Pick up each sealed letter, read it at the lamp, then go to the scroll shelf and take the scroll they describe.';
  if (!jobs.well) return 'Try the well next. One person looks down it and says which way to go. The others turn the cranks.';
  if (!jobs.mould) return 'Try the kiln next. Bring every piece of the mould there and fit six of them together.';
  return 'Try the mosaic floor next. Take a thread at its peg and walk it to the other peg of its colour.';
}
function rightScroll({ p2: { archive: { scrolls, answer } } }) {
  const { r, s, e } = scrolls[answer];
  return `Go to the scroll shelf. Take the scroll with a ${RIBBONS[r]} ribbon, a ${SEALS[s]} seal and ${ENDS[e]} ends.`;
}

const SIDE = 5;
const cellOf = letter => letter.charCodeAt(0) - 97;
const COLOURS = ['red', 'blue', 'gold'];
const STEP = { 1: 'right', [-1]: 'left', [SIDE]: 'down', [-SIDE]: 'up' };
/** One thread at a time. A thread that lies in the way has to come up first. */
function nextThread({ p2: { floor: { lines, answer } } }) {
  const backwards = line => [...line].reverse().join('');
  const right = n => [answer[n], backwards(answer[n])].includes(lines[n]);
  const n = COLOURS.findIndex((_, thread) => !right(thread));
  if (n < 0) return 'Every thread is right.';
  const blocker = COLOURS.findIndex((_, other) => other !== n && [...lines[other]].some(tile => answer[n].includes(tile)));
  if (blocker >= 0) return `The ${COLOURS[blocker]} thread is in the way. Take it at one of its pegs, then let go of it.`;
  const cells = [...answer[n]].map(cellOf);
  const [from, to] = [cells[0], cells.at(-1)];
  const [row, last] = [from, to].map(cell => Math.floor(cell / SIDE));
  const peg = row !== last ? (row < last ? 'upper' : 'lower') : from < to ? 'left' : 'right';
  return `Take the ${COLOURS[n]} thread at its ${peg} peg. Walk ${runs(cells.slice(1).map((cell, i) => STEP[cell - cells[i]])).join(', ')}.`;
}

const WAYS = [[0, 1, 'right'], [0, -1, 'left'], [1, 1, 'down'], [1, -1, 'up']];
/** The next few turns of the cranks, from wherever the hook hangs. */
function nextTurns({ p2: { well: { cells, hook, key } } }) {
  const came = new Map([[key, null]]);
  for (const cell of came.keys()) for (const [axis, by] of WAYS) {
    const next = shaftStep(cells, cell, axis, by);
    if (next !== null && !came.has(next)) came.set(next, cell);
  }
  const steps = [];
  for (let cell = hook; came.get(cell) !== null && came.has(cell); cell = came.get(cell)) steps.push(WAYS.find(([axis, by]) => shaftStep(cells, cell, axis, by) === came.get(cell))[2]);
  const turns = runs(steps);
  return `Move the hook ${turns.slice(0, 4).join(', then ')}${turns.length > 4 ? '. Then look here again' : ', and it has the key'}.`;
}

const TRAY = 6;
const TRAY_PLACES = ['top left', 'top middle', 'top right', 'bottom left', 'bottom middle', 'bottom right'];
/** The next piece of the mould as [piece, place], or null when all are right. The tray is as good turned half round, so keep what is nearly done. */
export function nextPiece({ p2: { mould: { tray, answer } }, floor, players }) {
  const round = answer.map((_, cell) => { const [n, turn] = answer[TRAY - 1 - cell]; return [n, (turn + 2) % 4]; });
  const wrong = plan => plan.flatMap(([n, turn], cell) => (tray[cell]?.[0] === n && tray[cell][1] === turn ? [] : [[n, cell]]));
  const left = [answer, round].map(wrong).sort((a, b) => a.length - b.length)[0];
  if (!left.length) return null;
  const away = n => floor.some(({ id }) => id === `shard${n}`) || players.some(({ item }) => item === `shard${n}`);
  return left.find(([n]) => !away(n)) ?? [];
}
function pieceHint(state) {
  const next = nextPiece(state);
  if (!next) return 'All six pieces are right. Slide the ladle across to pour.';
  if (!next.length) return 'The next piece is not here yet. Look for the pieces on the floor and bring them to the kiln.';
  return `At the kiln, put the glowing piece at the ${TRAY_PLACES[next[1]]} of the tray. Tap it until its smooth edges face outward.`;
}

function rightStones({ p2: { box: { order, weight, on } } }) {
  const names = order.flatMap((stone, n) => (weight >> n & 1 ? [`the ${STONES[stone]}`] : []));
  return `${on ? 'On the scales, use' : 'Put the sealed box on the scales. Then use'} ${list(names)} against it, and no other stone. If one is missing, look for it on the floor.`;
}

/* Part three. */

const beatsOf = pattern => Array.from({ length: BEATS }, (_, n) => (pattern >> (BEATS - 1 - n) & 1 ? 'long' : 'short')).join(', ');
function theirHouse({ p3: { folds }, case: { home } }) {
  const wanted = folds.reduce((sum, { got, need }) => sum + need - got, 0);
  if (wanted) return `The shepherds still want ${wanted === 1 ? 'one lamb' : `${wanted} lambs`}. Pick one up, push the stick half way and follow the gold arrow. Then each shepherd tells you about the house.`;
  const beside = HOUSES.flatMap((_, n) => (streetOf(n) === streetOf(home) ? [n] : []));
  return `It is the ${['first', 'second', 'third', 'last'][beside.indexOf(home)]} house from the left on ${STREETS[streetOf(home)].name}. Go to its door, and knock as the fire under the same sign flashes.`;
}
/** At a door, its own sign. Anywhere else, the sign on Herod's order. */
function rightKnock({ p3: { knocks }, case: { homes, sign: ordered } }, { at }) {
  const sign = at?.startsWith('house') ? homes[Number(at.slice(5))].sign : ordered;
  return `Under the sign of the ${sign}, the knock is ${beatsOf(knocks[sign])}. Tap for short and hold for long.`;
}
const rightRings = ({ p3: { patrols }, case: { counts } }) => `Ring ${list(patrols.map(({ kind }) => `${counts[kind]} times for the ${PLURAL[kind]}`))}. Then let the bell rest, and they come to it.`;

/** The last hint for the same goals. It says what to do, answer and all. */
export const FULL_HINT = Object.freeze({
  jobs: nextReport,
  keys: nextKey,
  star: starHint('Then hold the seal here while someone holds the one at the window.'),
  window: starHint('Then hold the seal here while someone holds the one at the star dial.'),
  starAlone: starHint('Then hold the seal for two seconds.'),
  soldiers: ({ p1: { march: { marks, counts } } }) => `At the abacus, set ${list(marks.map((mark, n) => `${counts[n]} for the ${PLURAL[mark]}`))}. Then pull the chain.`,
  tribute: heavyBag,
  pull: ({ players }) => { const crew = Math.min(4, Math.ceil(players.length / 2)); return `Go to Herod’s press and push the button.${crew > 1 ? ` It takes ${crew} of you.` : ''} Then leave the stick alone for two seconds.`; },
  scroll: rightScroll,
  mosaic: nextThread,
  well: nextTurns,
  wellAlone: nextTurns,
  mould: pieceHint,
  rings: () => 'Turn the first ring until the message starts with H. Turn the second until it says HE, the third until HER, and the fourth until HEROD.',
  latch: () => 'Find the new key, on the floor or in somebody’s hands. Take it to the door of Herod’s study, beside the great door, and push the button.',
  study: () => 'Go in while Herod sleeps. When the TV shows him stir, everybody in there lets go of the stick. When he sleeps again, take one key each and carry it to the great door.',
  great: () => 'Pick up a great key, take it to the great door in the hall and push the button. Look on the floor for any that were dropped.',
  stones: rightStones,
  find: theirHouse,
  lambs: () => 'Push the stick only half way and follow the gold arrow to a shepherd. Then push the button. If soldiers come, go round a house or hide in the hay.',
  knock: rightKnock,
  hills: rightKnock,
  lead: () => 'Follow the gold arrow to a torch and push the button. Stay until it goes out. When the arrow is gone, a road is open. Then walk slowly to the Egypt road with the lantern.',
  bell: rightRings,
  heave: ({ players }) => `Go to the great door and push the button to take the rope. ${players.length > 1 ? `It takes ${Math.ceil(players.length / 2)} of you. ` : ''}Pull the rope down each time the drum beats, and wait in between.`,
});

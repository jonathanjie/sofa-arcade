/** Private puzzle generation. Every answer is checked to be the only one. */
export const RIBBONS = Object.freeze(['red', 'blue', 'gold']);
export const SEALS = Object.freeze(['star', 'moon', 'fish']);
export const ENDS = Object.freeze(['wooden', 'silver']);
export const COLUMNS = 4;
const ROWS = ['top', 'middle', 'bottom'];

export function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
const below = (count, random) => Math.floor(random() * count);

/** Pick `count` clues that leave one candidate, with every clue needed. */
function pickClues(clues, candidates, answer, count, random) {
  const matches = set => candidates.filter(candidate => set.every(clue => clue.test(candidate)));
  for (let attempt = 0; attempt < 4000; attempt++) {
    const set = shuffle(clues, random).slice(0, count);
    if (new Set(set.map(clue => clue.kind)).size < count) continue;
    const left = matches(set);
    if (left.length !== 1 || left[0] !== answer) continue;
    if (set.every(clue => matches(set.filter(other => other !== clue)).length > 1)) return set.map(clue => clue.text);
  }
  return null;
}

/** Twelve scrolls on a 4 by 3 shelf, and three letters that name one. */
export function createArchive(random) {
  for (;;) {
    const all = RIBBONS.flatMap((_, r) => SEALS.flatMap((_seal, s) => ENDS.map((_end, e) => ({ r, s, e }))));
    const scrolls = shuffle(all, random).slice(0, 12).map((scroll, n) => ({ ...scroll, n }));
    const answer = scrolls[Math.floor(random() * scrolls.length)];
    const beside = (scroll, test) => [scroll.n - 1, scroll.n + 1].some(n => n >= 0 && n < 12
      && Math.floor(n / COLUMNS) === Math.floor(scroll.n / COLUMNS) && test(scrolls[n]));
    const row = scroll => Math.floor(scroll.n / COLUMNS);
    const clues = [
      ...RIBBONS.map((name, r) => ({ kind: 'ribbon', text: `Its ribbon is not ${name}.`, test: s => s.r !== r })),
      ...SEALS.map((name, n) => ({ kind: 'seal', text: `Its seal is not a ${name}.`, test: s => s.s !== n })),
      ...ENDS.map((name, e) => ({ kind: 'ends', text: `Its ends are ${name}.`, test: s => s.e === e })),
      ...ROWS.map((name, n) => ({ kind: 'row', text: `It is not on the ${name} shelf.`, test: s => row(s) !== n })),
      ...SEALS.map((name, n) => ({ kind: 'beside', text: `It lies right beside a ${name} seal.`, test: s => beside(s, other => other.s === n) })),
      { kind: 'edge', text: 'It is at one end of its shelf.', test: s => [0, COLUMNS - 1].includes(s.n % COLUMNS) },
    ].filter(clue => clue.test(answer));
    const letters = pickClues(clues, scrolls, answer, 3, random);
    if (letters) return { scrolls, answer: answer.n, letters };
  }
}


export const BEASTS = Object.freeze(['lion', 'wolf', 'fish', 'whale', 'bull', 'goat', 'ram', 'crab', 'scorpion', 'eagle', 'snake', 'horse']);
export const LANDMARKS = Object.freeze(['tower', 'palm', 'camel', 'arch', 'well', 'tent', 'ship', 'gate', 'hill', 'dome', 'tree', 'wall']);
export const NOTCHES = 12;

/**
 * The dial and the sky it must match. `skies` lists one hidden notch for each star, never the notch already showing.
 * With a `mark`, the gold beast in the last sky stands over that landmark.
 */
export function createStar(random, { rounds = 3, mark } = {}) {
  const ring = shuffle(BEASTS, random);
  const rim = shuffle(LANDMARKS, random);
  const n = below(NOTCHES, random);
  const skies = [];
  for (let last = n; skies.length < rounds;) {
    const notch = (last + 2 + below(NOTCHES - 3, random)) % NOTCHES;
    // The whole sky turns together, so any beast in view is a true witness. The gold one is only the brightest.
    skies.push({ notch, seen: shuffle([...Array(NOTCHES).keys()], random).slice(0, 3) });
    last = notch;
  }
  if (mark) {
    const sky = skies.at(-1);
    const gold = (rim.indexOf(mark) - sky.notch + NOTCHES) % NOTCHES;
    sky.seen = [gold, ...sky.seen.filter(beast => beast !== gold)].slice(0, 3);
  }
  return { ring, rim, n, skies };
}
export const skyOf = ({ ring, rim }, { notch, seen }) => seen.map((i, order) => ({ beast: ring[i], mark: rim[(i + notch) % NOTCHES], gold: Number(order === 0) }));

export const SOLDIERS = Object.freeze(['spear', 'torch', 'horse']);
/** Which soldiers pass each opening. */
export const ROADS = Object.freeze({ gate: Object.freeze(['spear', 'torch']), road: Object.freeze(['horse']) });

/** Three different counts, on three rods in any order. The same soldiers pass every time round. `totals` fixes how many there are of each. */
export function createMarch(random, totals = null) {
  const drawn = shuffle([4, 5, 6, 7, 8, 9], random).slice(0, 3);
  const marks = shuffle(SOLDIERS, random);
  const counts = totals ? marks.map(mark => totals[mark]) : drawn;
  const passing = Object.fromEntries(Object.entries(ROADS).map(([place, kinds]) => {
    const line = shuffle(kinds.flatMap((kind, k) => Array(counts[marks.indexOf(kind)]).fill(k)), random);
    let at = 600;
    return [place, line.map(kind => {
      const start = at;
      at += (place === 'gate' ? 850 : 1350) + 50 * below(10, random);
      return [kind, start];
    })];
  }));
  const loop = Math.max(...Object.values(passing).map(line => line.at(-1)[1])) + 7000;
  return { counts, marks, passing, loop };
}

export const MESSAGE = 'HEROD KNOWS. SEIZE THE CLERKS.';
/** Turning one ring drags the next. A scramble takes at least eight turns to undo. */
export function turnRing(rings, ring, by) {
  return rings.map((value, i) => (i === ring || i === ring + 1 ? (value + by + 10) % 10 : value));
}
export function createRings(random) {
  for (;;) {
    const turns = Array.from({ length: 4 }, () => below(10, random) - 4);
    if (turns.reduce((sum, turn) => sum + Math.abs(turn), 0) < 8) continue;
    return turns.reduce((rings, turn, i) => turnRing(rings, i, turn), [0, 0, 0, 0]);
  }
}
/** Each ring shifts every fourth letter. */
export function printed(rings) {
  let letter = 0;
  return MESSAGE.replace(/[A-Z]/g, char => String.fromCharCode(65 + (char.charCodeAt(0) - 65 + rings[letter++ % 4]) % 26));
}

/** Signs cut into the six weighing stones, and drawn on the sealed box in ink that only the lamp shows. */
export const STONES = Object.freeze(['sun', 'moon', 'fish', 'jar', 'palm', 'crown']);

/**
 * Herod's sealed box weighs exactly as much as three of the stones. Each stone outweighs all the smaller ones together, so only one set balances.
 * `order` lists the stones from lightest to heaviest.
 */
export function createBox(random) {
  const order = shuffle([0, 1, 2, 3, 4, 5], random);
  const inside = shuffle([0, 1, 2, 3, 4, 5], random).slice(0, 3);
  return { order, weight: inside.reduce((sum, stone) => sum + 2 ** order.indexOf(stone), 0), on: false, open: false, read: false, put: [0, 0, 0, 0, 0, 0], clangs: 0 };
}
/** 1 when the stones are too heavy, -1 when they are too light, 0 when the box opens. */
export const boxTilt = ({ order, weight, put }) => Math.sign(put.reduce((sum, on, stone) => sum + on * 2 ** order.indexOf(stone), 0) - weight);

/** One pair for each goal, shown only when a clerk opens the hint. The first nudges and the second tells. The window shares the star's timer. */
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

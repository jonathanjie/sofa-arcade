/** Puzzles for the escape and for Bethlehem. As in puzzles.mjs, every answer is checked to be the only one. */
import { shuffle } from './puzzles.mjs';

const below = (count, random) => Math.floor(random() * count);

/* ---------- The house in Bethlehem ---------- */

export const SIGNS = Object.freeze(['fish', 'jar', 'sun']);
export const ROOFS = Object.freeze(['washing', 'palm', 'dome']);
export const YARDS = Object.freeze(['jars', 'cart', 'goat']);
/** The landmark each street is named after. The last gold star stands over it. */
export const STREET_MARKS = Object.freeze(['palm', 'well', 'tower']);
/** The other houses are too near the way out, so they are only decoys. */
export const HOMES = Object.freeze([0, 1, 2, 3, 5, 6, 7, 10, 11]);
export const streetOf = house => Math.floor(house / 4);
/** Does a house fit a shepherd's fact, such as ['roof', 'dome', 0] for "not a dome"? */
export const factFits = (house, [kind, value, is]) => (house[kind] === value) === Boolean(is);

/**
 * Twelve houses, the family's among them, and everything the reports say. The street and the sign leave three houses, and
 * both shepherds' facts are needed to choose. `size` is how many clerks there are, and one or two have fewer soldiers to count.
 */
export function createCase(random, size = 3) {
  const deal = kinds => shuffle(kinds.flatMap(kind => Array(4).fill(kind)), random);
  // In a third of cases one shepherd says what the house has. Left to chance, nearly every fact would be a "not".
  const sure = random() < 1 / 3 ? below(2, random) : null;
  const facts = (kind, kinds, truth, is) => shuffle(kinds, random).filter(value => (value === truth) === is).map(value => [kind, value, Number(is)]);
  for (;;) {
    const [signs, roofs, yards] = [SIGNS, ROOFS, YARDS].map(deal);
    const homes = signs.map((sign, n) => ({ sign, roof: roofs[n], yard: yards[n] }));
    if (new Set(homes.map((house, n) => `${streetOf(n)}${Object.values(house)}`)).size < 12) continue;
    for (const home of shuffle(HOMES, random)) {
      const { sign, roof, yard } = homes[home];
      const street = streetOf(home);
      const known = [n => streetOf(n) === street, n => homes[n].sign === sign];
      const left = set => homes.filter((_, n) => set.every(test => test(n))).length;
      if (left(known) !== 3) continue;
      for (const about of facts('roof', ROOFS, roof, sure === 0)) for (const beside of facts('yard', YARDS, yard, sure === 1)) {
        const tests = [...known, n => factFits(homes[n], about), n => factFits(homes[n], beside)];
        if (left(tests) !== 1 || tests.some(test => left(tests.filter(other => other !== test)) < 2)) continue;
        const [spear, torch, horse] = shuffle(size < 3 ? [3, 4, 5, 6] : [4, 5, 6, 7, 8, 9], random);
        return { homes, home, street, sign, counts: { spear, torch, horse }, facts: [about, beside] };
      }
    }
  }
}

export const BEATS = 5;
/**
 * A knock for each sign. The first beat is the highest bit, and 1 is long.
 * Each has two or three long beats, and any two differ in at least two places.
 */
export function createKnocks(random) {
  const ones = n => n.toString(2).replaceAll('0', '').length;
  const patterns = [];
  for (const n of shuffle([...Array(2 ** BEATS).keys()].filter(n => [2, 3].includes(ones(n))), random)) {
    if (patterns.length < SIGNS.length && patterns.every(other => ones(n ^ other) >= 2)) patterns.push(n);
  }
  return Object.fromEntries(SIGNS.map((sign, n) => [sign, patterns[n]]));
}

/* ---------- The mosaic floor ---------- */

const SIDE = 5;
const TILES = SIDE * SIDE;
/** Tiles are written as letters, a to y, row by row. */
export const tileLetter = cell => String.fromCharCode(97 + cell);
const BESIDE = Array.from({ length: TILES }, (_, n) => [n >= SIDE && n - SIDE, n % SIDE < SIDE - 1 && n + 1, n < TILES - SIDE && n + SIDE, n % SIDE > 0 && n - 1].filter(cell => cell !== false));
/** Steps between two tiles, along rows and columns. */
export const apart = (a, b) => Math.abs(a % SIDE - b % SIDE) + Math.abs(Math.floor(a / SIDE) - Math.floor(b / SIDE));

/** A walk through every tile, taking the tightest corners first. */
function wander(random) {
  for (;;) {
    const path = [below(TILES, random)];
    const free = new Set(Array(TILES).keys());
    free.delete(path[0]);
    while (free.size) {
      const onward = BESIDE[path.at(-1)].filter(n => free.has(n)).map(n => ({ n, ways: BESIDE[n].filter(next => free.has(next)).length + random() * 1.5 }));
      if (!onward.length) break;
      const { n } = onward.reduce((best, each) => (each.ways < best.ways ? each : best));
      path.push(n);
      free.delete(n);
    }
    if (!free.size) return path;
  }
}

/** How many ways three threads can join their pegs and cover every tile. Stops at two. */
function countFloors(pegs) {
  const used = new Set(pegs);
  let found = 0;
  /** A bare tile needs a way in and a way out. The loose end counts, and so do pegs that are still waiting. */
  const stranded = (head, line) => [...Array(TILES).keys()].some(n => !used.has(n)
    && BESIDE[n].filter(next => !used.has(next) || next === head || pegs.indexOf(next) > line * 2).length < 2);
  (function extend(head, line) {
    for (const next of BESIDE[head]) {
      if (found > 1) return;
      if (next === pegs[line * 2 + 1]) {
        if (line < 2) extend(pegs[line * 2 + 2], line + 1); else if (used.size === TILES) found++;
      } else if (!used.has(next)) {
        used.add(next);
        if (!stranded(next, line)) extend(next, line);
        used.delete(next);
      }
    }
  }(pegs[0], 0));
  return found;
}

/** Three pairs of pegs, red then blue then gold. `answer` is the one way to join them that leaves no tile bare. */
export function createFloor(random) {
  for (;;) {
    const path = wander(random);
    const first = SIDE + below(TILES - SIDE * 3 + 1, random);
    const second = SIDE + below(TILES - first - SIDE * 2 + 1, random);
    const lines = shuffle([path.slice(0, first), path.slice(first, first + second), path.slice(first + second)], random);
    const pegs = lines.flatMap(line => [line[0], line.at(-1)]);
    // Tile 4 is beside the lamp, so a peg there would fight the lamp for the button.
    if (pegs.includes(4) || lines.some(line => apart(line[0], line.at(-1)) === 1)) continue;
    // Someone has to go the long way round.
    if (!lines.some(line => line.length - 1 >= apart(line[0], line.at(-1)) + 2)) continue;
    if (countFloors(pegs) !== 1) continue;
    const write = cells => cells.map(tileLetter).join('');
    return { pegs: write(pegs), lines: ['', '', ''], answer: lines.map(write) };
  }
}

/* ---------- The well ---------- */

const WIDE = 7;
/** Open sides of a cell: 1 up, 2 right, 4 down, 8 left. Each with its step, and the same opening seen from the other cell. */
const SIDES = [[1, -WIDE, 4], [2, 1, 8], [4, WIDE, 1], [8, -1, 2]];
export const SHAFT_TOP = 3;

/** The next cell when a crank turns, across for axis 0 and up or down for axis 1. Null when the hook hits a wall. */
export function shaftStep(cells, hook, axis, by) {
  const [bit, step] = SIDES[axis ? (by > 0 ? 2 : 0) : (by > 0 ? 1 : 3)];
  return parseInt(cells[hook], 16) & bit ? hook + step : null;
}

/** A shaft seen from the side, with one route from the top middle to anywhere. Its ledges are a third and two thirds of the way to the key. */
export function createShaft(random) {
  for (;;) {
    const open = Array(WIDE * WIDE).fill(0);
    const from = Array(WIDE * WIDE).fill(-1);
    const stack = [SHAFT_TOP];
    from[SHAFT_TOP] = SHAFT_TOP;
    while (stack.length) {
      const cell = stack.at(-1);
      const onward = SIDES.filter(([, step]) => {
        const next = cell + step;
        return from[next] === -1 && (Math.abs(step) > 1 || Math.floor(next / WIDE) === Math.floor(cell / WIDE));
      });
      if (!onward.length) { stack.pop(); continue; }
      const [bit, step, back] = onward[below(onward.length, random)];
      open[cell] |= bit;
      open[cell + step] |= back;
      from[cell + step] = cell;
      stack.push(cell + step);
    }
    for (const key of shuffle(Array.from({ length: WIDE }, (_, n) => WIDE * (WIDE - 1) + n), random)) {
      const route = [key];
      while (route[0] !== SHAFT_TOP) route.unshift(from[route[0]]);
      const moves = route.length - 1;
      const turns = route.filter((cell, n) => n > 0 && n < moves && cell - route[n - 1] !== route[n + 1] - cell).length;
      if (moves < 16 || moves > 24 || turns < 8) continue;
      return { cells: open.map(sides => sides.toString(16)).join(''), hook: SHAFT_TOP, key, route, ledges: [1, 2].map(n => route[Math.round(moves * n / 3)]) };
    }
  }
}

/* ---------- The mould ---------- */

const ACROSS = 3;
const TRAY = 6;
/**
 * A shard's edges are written north, east, south, west: 0 is smooth, A to C a tongue and a to c its notch.
 * Each turn is a quarter turn clockwise, so what faced north faces east.
 */
export const edgeOf = (shard, turn, side) => shard[(side - turn + 4) % 4];
const turned = (shard, turn) => [0, 1, 2, 3].map(side => edgeOf(shard, turn, side)).join('');
/** A tongue fits only its own notch. */
export const seamFits = (a, b) => a !== b && a !== '0' && a.toLowerCase() === b.toLowerCase();
const outside = (cell, side) => [cell < ACROSS, cell % ACROSS === ACROSS - 1, cell >= ACROSS, cell % ACROSS === 0][side];

/** Does the shard in this place suit the rim and the shards above it and to its left? */
function suits(shards, tray, cell) {
  const edge = (at, side) => edgeOf(shards[tray[at][0]], tray[at][1], side);
  return [0, 1, 2, 3].every(side => outside(cell, side) === (edge(cell, side) === '0'))
    && (cell < ACROSS || seamFits(edge(cell, 0), edge(cell - ACROSS, 2)))
    && (cell % ACROSS === 0 || seamFits(edge(cell, 3), edge(cell - 1, 1)));
}
/** Whether the mould will hold metal. `tray` has [shard, turn] in each place, or null. */
export const mouldHolds = (shards, tray) => tray.every(Boolean) && tray.every((_, cell) => suits(shards, tray, cell));

/** Every way to fill the tray. */
function assemblies(shards) {
  const found = [];
  const tray = [];
  (function lay(cell) {
    if (cell === TRAY) { found.push([...tray]); return; }
    for (let n = 0; n < shards.length; n++) {
      if (tray.slice(0, cell).some(([other]) => other === n)) continue;
      for (let turn = 0; turn < 4; turn++) {
        tray[cell] = [n, turn];
        if (suits(shards, tray, cell)) lay(cell + 1);
      }
    }
  }(0));
  return found;
}

/** Six true shards and two that nearly match. `answer` fills the tray, and is as good turned half round. */
export function createMould(random) {
  const other = edge => (edge < 'a' ? edge.toLowerCase() : edge.toUpperCase());
  for (;;) {
    const cells = Array.from({ length: TRAY }, () => ['0', '0', '0', '0']);
    cells.forEach((edges, cell) => {
      for (const [side, beside, facing] of [[1, cell + 1, 3], [2, cell + ACROSS, 0]]) {
        if (outside(cell, side)) continue;
        edges[side] = 'ABCabc'[below(6, random)];
        cells[beside][facing] = other(edges[side]);
      }
    });
    const decoys = [0, 1].map(() => {
      const copy = [...cells[below(TRAY, random)]];
      const side = shuffle([0, 1, 2, 3].filter(each => copy[each] !== '0'), random)[0];
      copy[side] = shuffle([...'ABCabc'].filter(edge => edge !== copy[side]), random)[0];
      return copy;
    });
    // Neither its number nor the way it lies gives a shard away.
    const shards = shuffle([...cells, ...decoys].map(edges => edges.join('')), random).map(shard => turned(shard, below(4, random)));
    if (shards.some((shard, n) => shards.slice(0, n).some(twin => [0, 1, 2, 3].some(turn => turned(twin, turn) === shard)))) continue;
    const found = assemblies(shards);
    if (found.length === 2) return { shards, answer: found[0] };
  }
}

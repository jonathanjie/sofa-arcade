/** Private puzzle generation. Every answer is checked to be the only one. */
export const RIBBONS = Object.freeze(['red', 'blue', 'gold']);
export const SEALS = Object.freeze(['star', 'moon', 'fish']);
export const ENDS = Object.freeze(['wooden', 'silver']);
export const TILES = Object.freeze(['sun', 'moon', 'fish', 'jar']);
export const COLUMNS = 4;
const ROWS = ['top', 'middle', 'bottom'];
const PLACES = ['first', 'second', 'third', 'fourth'];

export function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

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
      ...RIBBONS.map((name, r) => ({ kind: 'besideRibbon', text: `Nothing right beside it has a ${name} ribbon.`, test: s => !beside(s, other => other.r === r) })),
      { kind: 'twin', text: 'No other scroll has both its ribbon and its seal.', test: s => scrolls.every(o => o === s || o.r !== s.r || o.s !== s.s) },
      { kind: 'edge', text: 'It is at one end of its shelf.', test: s => [0, COLUMNS - 1].includes(s.n % COLUMNS) },
    ].filter(clue => clue.test(answer));
    const letters = pickClues(clues, scrolls, answer, 3, random);
    if (letters) return { scrolls, answer: answer.n, letters };
  }
}

function permutations(list) {
  return list.length < 2 ? [list] : list.flatMap((item, i) =>
    permutations([...list.slice(0, i), ...list.slice(i + 1)]).map(rest => [item, ...rest]));
}
export const ORDERS = Object.freeze(permutations([0, 1, 2, 3]));

/** One rack of four tiles. Its three clues are carved on the other rack. */
export function createRack(random) {
  for (;;) {
    const answer = ORDERS[Math.floor(random() * ORDERS.length)];
    const clues = [];
    for (let a = 0; a < 4; a++) {
      const one = TILES[a];
      clues.push(
        { kind: `end${a}`, text: `The ${one} is at one end.`, test: o => [0, 3].includes(o.indexOf(a)) },
        { kind: `end${a}`, text: `The ${one} is not at either end.`, test: o => ![0, 3].includes(o.indexOf(a)) },
        ...PLACES.map((place, p) => ({ kind: `not${a}`, text: `The ${one} is not ${place}.`, test: o => o[p] !== a })),
      );
      for (let b = 0; b < 4; b++) {
        if (a === b) continue;
        const two = TILES[b];
        clues.push({ kind: `left${Math.min(a, b)}${Math.max(a, b)}`, text: `The ${one} is somewhere left of the ${two}.`, test: o => o.indexOf(a) < o.indexOf(b) });
        if (a > b) continue;
        clues.push(
          { kind: `near${a}${b}`, text: `The ${one} touches the ${two}.`, test: o => Math.abs(o.indexOf(a) - o.indexOf(b)) === 1 },
          { kind: `near${a}${b}`, text: `The ${one} does not touch the ${two}.`, test: o => Math.abs(o.indexOf(a) - o.indexOf(b)) !== 1 },
        );
      }
    }
    const picked = pickClues(clues.filter(clue => clue.test(answer)), ORDERS, answer, 3, random);
    if (!picked) continue;
    const wrong = ORDERS.filter(order => order !== answer);
    return { answer, clues: picked, tiles: [...wrong[Math.floor(random() * wrong.length)]] };
  }
}

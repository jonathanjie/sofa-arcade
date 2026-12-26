/** Jars stand in four two-high niches. The first three are painted, the last belongs to the bar.
 * A jar can rest above any other. There is always a way back, even with two hands at work. */
import { shuffle } from './puzzles.mjs';

const key = jars => jars.map(rack => rack.join('')).join('/');
const home = [[0, 0], [1, 1], [2, 2], []];
const solved = key(home);
export const sortedJars = jars => key(jars) === solved;

export function createJars(random) {
  // All six pots start out of place. One niche has room to shuffle them.
  const pair = shuffle([0, 1, 2], random);
  const racks = [[], [], [], shuffle([pair[0], pair[1]], random)];
  racks[pair[0]] = shuffle([pair[2], pair[1]], random);
  racks[pair[1]] = shuffle([pair[2], pair[0]], random);
  return racks;
}

/** Another hand might have lifted this very pot. Even identical jars sit at different heights. */
export function moveJar(jars, { from, to, mark, height }) {
  if (from === to || jars[from].length !== height || jars[from].at(-1) !== mark || jars[to].length >= 2) return false;
  jars[to].push(jars[from].pop());
  return true;
}

/** Every move can be undone. Working backwards from the sorted jars gives a shortest way home
 * from all 900 arrangements. Build this only if somebody asks for the last hint. */
function waysHome() {
  const moves = new Map([[solved, null]]);
  const queue = [home];
  for (const jars of queue) {
    for (const [from, rack] of jars.entries()) {
      if (!rack.length) continue;
      for (const [to, dest] of jars.entries()) {
        if (from === to || dest.length >= 2) continue;
        const next = jars.map(stack => stack.slice());
        const mark = next[from].pop();
        next[to].push(mark);
        const name = key(next);
        if (moves.has(name)) continue;
        moves.set(name, Object.freeze({ from: to, to: from, mark, height: next[to].length }));
        queue.push(next);
      }
    }
  }
  return moves;
}
let moves;
export function firstMove(jars) {
  moves ??= waysHome();
  return moves.get(key(jars)) ?? null;
}

import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { BACK_WALL, DEPTH, WIDTH, clamp, distance, inside } from '../../../ui/party/games/void-deck-cats/block.mjs';

const STEP = 43;
const COLS = Math.floor(WIDTH / STEP);
const CLEAR = 22;
const ROWS = 1 + Math.floor((DEPTH - BACK_WALL - 2 * CLEAR) / STEP);

// Rooms with different seeds can advance on the same server tick. Keep the
// path graph with its geometry, never with a global current room.
const graphs = new WeakMap();
export function navigation(s) {
  const map = plan(s);
  if (!graphs.has(map)) graphs.set(map, build(map));
  return graphs.get(map);
}

function build({ onFloor, FIXTURES }) {
  /** Enter a point from the closest usable side, including props on tables.
   * This is also how objects find the ground after a player disconnects. */
  function landing(point, r = CLEAR, from = point) {
    const p = { x: clamp(point.x, r, WIDTH - r), z: clamp(point.z, r + BACK_WALL, DEPTH - r) };
    if (onFloor(p.x, p.z, r)) return p;
    let best;
    let lowest = Infinity;
    for (const f of FIXTURES) {
      if (!inside(p, f, r)) continue;
      const dx = f.w / 2 + r + 1;
      const dz = f.d / 2 + r + 1;
      for (const q of [
        { x: p.x, z: f.z + dz },
        { x: p.x, z: f.z - dz },
        { z: p.z, x: f.x - dx },
        { z: p.z, x: f.x + dx },
      ]) {
        const cost = distance(q, p) + 0.68 * distance(q, from);
        if (cost < lowest && onFloor(q.x, q.z, r)) {
          best = q;
          lowest = cost;
        }
      }
    }
    return best ?? closest(p);
  }

  /** Slabs protect thin legs and corners even when an entire path is skipped. */
  function clear(a, b, r = CLEAR) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    for (const f of FIXTURES) {
      const w = f.w / 2 + r,
        d = f.d / 2 + r;
      if (
        Math.max(a.x, b.x) <= f.x - w ||
        Math.min(a.x, b.x) >= f.x + w ||
        Math.max(a.z, b.z) <= f.z - d ||
        Math.min(a.z, b.z) >= f.z + d
      )
        continue;
      if (!dx || !dz) return false;
      const x1 = (f.x - w - a.x) / dx,
        x2 = (f.x + w - a.x) / dx;
      const z1 = (f.z - d - a.z) / dz,
        z2 = (f.z + d - a.z) / dz;
      if (Math.max(0, Math.min(x1, x2), Math.min(z1, z2)) < Math.min(1, Math.max(x1, x2), Math.max(z1, z2)))
        return false;
    }
    return true;
  }

  const shiftX = (WIDTH - COLS * STEP) / 2;
  // Anchor the top row to the back wall. The gap behind the bicycle is
  // narrower than one grid cell but still wide enough for a cat.
  const shiftZ = BACK_WALL + CLEAR - STEP * 0.5;
  const grid = Array.from({ length: COLS * ROWS }, (_, i) => {
    const x = ((i % COLS) + 0.5) * STEP + shiftX;
    const z = (Math.floor(i / COLS) + 0.5) * STEP + shiftZ;
    return onFloor(x, z, CLEAR) ? { i, x, z, links: [] } : null;
  });
  for (const p of grid) {
    if (!p) continue;
    for (const step of [-1, 1, -COLS, COLS, COLS - 1, COLS + 1, -COLS - 1, -COLS + 1]) {
      const next = grid[p.i + step];
      if (next && Math.abs(next.x - p.x) < STEP * 1.1 && clear(p, next)) p.links.push(next.i);
    }
  }

  // The regular lattice misses narrow passages such as the gap between
  // Uncle Lim’s table and the red stool. Link each accessible corner to
  // its nearby lattice points and to other corners in the same cell.
  const corners = [];
  for (const f of FIXTURES) {
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const x = f.x + a * (f.w / 2 + CLEAR);
        const z = f.z + b * (f.d / 2 + CLEAR);
        if (!onFloor(x, z, CLEAR)) continue;
        const p = { x, z, i: grid.length, links: [] };
        for (const q of neighbours(p, 3)) {
          if (clear(p, q)) {
            p.links.push(q.i);
            q.links.push(p.i);
          }
        }
        grid.push(p);
        corners.push(p);
      }
  }

  const spot = ({ x, z }) => ({ x, z });
  function neighbours(point, range) {
    const col = Math.floor((point.x - shiftX) / STEP),
      row = Math.floor((point.z - shiftZ) / STEP);
    const list = [];
    for (let z = Math.max(0, row - range); z <= Math.min(ROWS - 1, row + range); z++) {
      for (let x = Math.max(0, col - range); x <= Math.min(COLS - 1, col + range); x++) {
        const p = grid[z * COLS + x];
        if (p) list.push(p);
      }
    }
    const radius = range * STEP;
    for (const corner of corners) {
      if (Math.abs(corner.x - point.x) <= radius && Math.abs(corner.z - point.z) <= radius) list.push(corner);
    }
    return list;
  }
  function closest(point) {
    let best,
      d = Infinity;
    const near = neighbours(point, 3);
    for (const p of near.length ? near : grid) {
      if (!p) continue;
      const away = distance(p, point);
      if (away < d) {
        best = p;
        d = away;
      }
    }
    return spot(best);
  }

  /** A shared, fixed-size navigation mesh. A straight route is usually enough.
   * Unseen turns are removed so a neighbour rounds a pot without zigzagging. */
  function route(from, target) {
    const end = landing(target, CLEAR, from);
    if (clear(from, end, CLEAR - 1)) return [end];
    const prev = new Int16Array(grid.length).fill(-2);
    const queue = [];
    if (!onFloor(from.x, from.z)) {
      const floor = landing(from, CLEAR, end);
      return [floor, ...route(floor, end)];
    }
    // A cat can stand in a narrower passage than the grid spacing. Find
    // visible neighbours from its exact position, never through a chair.
    const start = from;
    const first = closest(start);
    for (const p of neighbours(start, 3)) {
      if (distance(p, start) > distance(first, start) + 92 || !clear(start, p, CLEAR - 1)) continue;
      queue.push(p.i);
      prev[p.i] = -1;
    }
    for (let head = 0; head < queue.length; head++) {
      const p = grid[queue[head]];
      if (distance(p, end) < 725 && clear(p, end, CLEAR - 1)) {
        const reverse = [end];
        let i = p.i;
        while (i >= 0) {
          const next = prev[i];
          if (!clear(next < 0 ? start : grid[next], reverse.at(-1), CLEAR - 1)) reverse.push(spot(grid[i]));
          i = next;
        }
        return reverse.reverse();
      }
      for (const i of p.links)
        if (prev[i] === -2) {
          queue.push(i);
          prev[i] = p.i;
        }
    }
    return [];
  }

  /** Walkers, unlike the cats, always follow the ground. */
  function walk(p, target, speed, dt, stop = 4) {
    p.walk = false;
    if (distance(p, target) <= stop) return true;
    const goal = landing(target, CLEAR, p);
    if (distance(p, goal) < 2) return true;
    if (!p.path?.length || distance(p.path.at(-1), goal) > 46 || clear(p, goal, CLEAR - 1)) {
      p.path = route(p, goal);
    }
    const next = p.path[0];
    if (!next) return false;
    const d = distance(p, next);
    const fraction = Math.min(1, (speed * dt) / Math.max(0.01, d));
    const dx = (next.x - p.x) * fraction;
    const dz = (next.z - p.z) * fraction;
    p.x += dx;
    p.z += dz;
    p.dx = dx;
    p.dz = dz;
    if (Math.abs(dx) > 0.4) p.face = Math.sign(dx);
    p.walk = true;
    if (fraction === 1) p.path.shift();
    return distance(p, target) <= stop || distance(p, goal) < 2;
  }

  return { landing, clear, route, walk };
}

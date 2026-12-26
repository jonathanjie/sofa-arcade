/** Where things land on a phone's picture, and how to keep them clear of the buttons. Plain sums, so tests need no screen. */
import { clamp } from './world.mjs';

const { SQRT1_2, SQRT2 } = Math;
const length = Math.hypot(1, 0.86, 1);
/** From the ground towards the camera. */
export const VIEW = Object.freeze([1 / length, 0.86 / length, 1 / length]);
const RIGHT = [SQRT1_2, 0, -SQRT1_2];
const UP = [-VIEW[1] * SQRT1_2, VIEW[0] * SQRT2, -VIEW[1] * SQRT1_2];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** World units from the top of a phone's picture to the bottom. Held sideways, it shows about eighteen across. */
export const phoneTall = aspect => Math.max(9.5 / aspect, 8.2);

/** The focus and zoom that show all these people, or things this `tall`, inside `clear`, which is left, top, right and bottom in pixels. */
export function frameAll(people, map, { width, height }, [left, top, right, bottom], most = 0.55, tall = 2) {
  const points = people.flatMap(({ x, z }) => [0, tall].map(lift => [x, map.heightAt(x, z) + lift, z]));
  const span = (axis, room) => { const at = points.map(point => dot(point, axis)); return [Math.min(...at) - room, Math.max(...at) + room]; };
  const [west, east] = span(RIGHT, 0.6);
  const [low, high] = span(UP, 0.3);
  const unit = height / phoneTall(width / height);
  // A page still loading its styles can leave no clear space at all.
  const zoom = clamp(Math.min((right - left) / (east - west), (bottom - top) / (high - low)) / unit, 0.2, most);
  // The middle of the people goes to the middle of the clear space, which is not the middle of the screen.
  const across = (west + east) / 2 - (left + right - width) / 2 / (unit * zoom);
  const up = (low + high) / 2 + (top + bottom - height) / 2 / (unit * zoom);
  const depth = dot(points[0], VIEW);
  return { zoom, focus: [0, 1, 2].map(i => RIGHT[i] * across + UP[i] * up + VIEW[i] * depth) };
}

/** While exploring, asking for a hint also reveals a route on this phone alone.
 * Keep urgent warnings, deliveries and calls to gather visible for everyone. */
export function guide({ aim, you, phase, wait }, reading) {
  if (!aim) return false;
  return Boolean(you.i || reading || String(aim).startsWith('desk') || ['pull', 'heave', 'run', 'away'].includes(phase)
    || (phase === 'lead' && (wait === 'light' || String(aim).startsWith('torch'))));
}

/** Half an arrow, or enough of a ring to notice. */
const ROOM = 20;
const within = ({ x, y }, [left, top, right, bottom], room) => x > left - room && x < right + room && y > top - room && y < bottom + room;

/**
 * Where an arrow should stand to lead from a clerk to a ring, or null when the ring can be seen.
 * `picture` is the space it may use, and `blocks` are the boxes of whatever is drawn on top.
 */
export function arrowTo(from, to, picture, blocks) {
  const [left, top, right, bottom] = picture;
  const covered = spot => blocks.some(block => within(spot, block, ROOM));
  if (within(to, picture, 0) && !covered(to)) return null;
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const reach = clamp(Math.min(dx ? ((dx > 0 ? right : left) - from.x) / dx : 1, dy ? ((dy > 0 ? bottom : top) - from.y) / dy : 1), 0, 1);
  const edge = { x: clamp(from.x + dx * reach, left, right), y: clamp(from.y + dy * reach, top, bottom) };
  // The nearest clear spot lines up with the edge of a block, or with where the arrow would have been.
  const xs = [edge.x, ...blocks.flatMap(block => [block[0] - ROOM, block[2] + ROOM])];
  const ys = [edge.y, ...blocks.flatMap(block => [block[1] - ROOM, block[3] + ROOM])];
  const away = ({ x, y }) => Math.hypot(x - edge.x, y - edge.y);
  const [spot = edge] = xs.flatMap(x => ys.map(y => ({ x, y }))).filter(at => within(at, picture, 0.01) && !covered(at)).sort((a, b) => away(a) - away(b));
  return { ...spot, angle: Math.atan2(to.y - spot.y, to.x - spot.x) };
}

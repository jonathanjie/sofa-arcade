/**
 * The palace: map, collision and station positions. The host simulates with
 * this module, and each phone uses the same moves to predict its own clerk.
 * Nothing here is secret. Puzzle answers stay in the host's puzzles.mjs.
 *
 * x runs along the back wall and z towards the viewer. The records hall is the
 * upper floor (z < 8) and the storeroom is the lower one, joined by one stair.
 * Herod's study lies behind the back wall (z < 0), higher still, through a doorway.
 *
 * PALACE at the end gathers all of it into one map object. Bethlehem has another in town-map.mjs.
 * Code outside a map asks the map, and never tests where a floor or a room begins.
 */
export const HALL_HEIGHT = 2;
export const STAIR = Object.freeze({ x0: 10, x1: 13, z0: 8, z1: 11 });
export const DOOR = Object.freeze({ x0: 17, x1: 20, x: 18.5 });
export const CAPTAIN_DOOR = Object.freeze({ x: 0, z: 6.6 });
export const HALL = Object.freeze({ x0: 0, z0: 0, x1: 24, z1: 8 });
export const STORE = Object.freeze({ x0: 2, z0: 8, x1: 20, z1: 16 });
export const STUDY = Object.freeze({ x0: 14, z0: -6, x1: 24, z1: 0 });
export const STUDY_HEIGHT = 5.4;
/** Stepping through the doorway carries a clerk between these two spots. */
export const STUDY_DOOR = Object.freeze({ hall: Object.freeze([14.7, 0.9]), study: Object.freeze([14.9, -1.1]) });
/** Five great keys lie round Herod's couch. */
export const GREAT_KEYS = Object.freeze([[19.7, -5.3], [19.7, -3.7], [20.6, -2.2], [22.1, -1.6], [23.4, -2.8]]);
export const CLERK_SPEED = 4.4;
/** Everyone creeps while Herod sleeps. */
export const STUDY_SPEED = 2.2;
export const CLERK_RADIUS = 0.38;
/** Places without a panel. Press to join, and push the stick to leave. */
export const SEATED = Object.freeze(['desk', 'hay', 'pull', 'torch']);

export const DESKS = Object.freeze([
  { x: 3.6, z: 4.6 }, { x: 7.4, z: 4.6 }, { x: 16.2, z: 4.6 }, { x: 19.4, z: 4.6 },
  { x: 5, z: 13.9 }, { x: 8.6, z: 13.9 }, { x: 14.2, z: 13.9 }, { x: 17.6, z: 13.9 },
].map((desk, i) => Object.freeze({ ...desk, id: `desk${i}` })));

/** Three clerks fit behind each desk, on the side facing the viewer. */
export const DESK_SEATS = 3;
const DESK_SPREAD = 0.62;
export const deskSeat = (desk, side) => ({ x: desk.x + (side - 1) * DESK_SPREAD, z: desk.z + 0.85 });

/** The mosaic, five tiles by five. It is turned 45 degrees, so its rows run left to right on the screens. */
export const FLOOR = Object.freeze({ x: 11.5, z: 4.62, tile: 0.84, side: 5, speed: 2.2 });

/** One person fits at a station unless it has more `seats`. A `spread` sits them that far apart, side by side. */
export const STATIONS = Object.freeze([
  { id: 'archive', kind: 'archive', x: 5.5, z: 1.6, r: 2.7, label: 'Search the scrolls' },
  { id: 'lamp', kind: 'lamp', x: 11.8, z: 1.9, r: 1.5, label: 'Use the lamp' },
  { id: 'dial', kind: 'dial', x: 1.7, z: 2.9, r: 1.5, label: 'Turn the star dial' },
  { id: 'window', kind: 'window', x: 21.8, z: 0.95, r: 1.5, seats: 3, label: 'Watch the sky' },
  { id: 'abacus', kind: 'abacus', x: 22.2, z: 4.4, r: 1.6, label: 'Use the abacus' },
  { id: 'door', kind: 'door', x: DOOR.x, z: 1, r: 2, seats: 16, label: 'Look at the locks' },
  { id: 'scales', kind: 'scales', x: 5, z: 11.7, r: 1.7, label: 'Use the scales' },
  { id: 'gate', kind: 'lookout', x: 7.9, z: 9.1, r: 1.3, seats: 3, label: 'Watch the gate' },
  { id: 'road', kind: 'lookout', x: 2.7, z: 13.2, r: 1.3, seats: 3, label: 'Watch the road' },
  { id: 'press', kind: 'press', x: 14.9, z: 9.9, r: 1.9, seats: 4, label: 'Use Herod’s press' },
  // The same press once the three reports are in. Everyone pulls it together, so it needs no panel.
  { id: 'pull', kind: 'pull', x: 14.9, z: 9.9, r: 1.9, seats: 16, label: 'Pull the press' },
  // The mosaic takes its presses at its pegs and loose threads. This only marks its place.
  { id: 'mosaic', kind: 'mosaic', x: FLOOR.x, z: FLOOR.z, r: 0.6, label: 'Mend the mosaic' },
  { id: 'rim', kind: 'shaft', x: 11.4, z: 13.7, r: 1, seats: 3, label: 'Look down the well' },
  { id: 'crank0', kind: 'crank', x: 10.1, z: 15, r: 0.85, label: 'Turn the crank' },
  { id: 'crank1', kind: 'crank', x: 12.7, z: 15, r: 0.85, label: 'Turn the crank' },
  { id: 'kiln', kind: 'mould', x: 18, z: 10.7, r: 1.2, label: 'Mend the mould' },
  { id: 'study', kind: 'study', x: STUDY_DOOR.hall[0], z: STUDY_DOOR.hall[1], r: 1.5, label: 'Go into the study' },
  ...DESKS.map(desk => ({ id: desk.id, kind: 'desk', x: desk.x, z: desk.z + 0.85, r: 1.35, seats: DESK_SEATS, spread: DESK_SPREAD, label: 'Look busy' })),
].map(Object.freeze));

/** Letters, shards and weighing stones turn up in these corners, all of them clear of the mosaic. */
export const HALL_SPOTS = Object.freeze([[9.6, 1.4], [4.6, 6.6], [17.6, 6.9], [23, 7.1], [14.6, 1.6], [20.6, 5.9]]);
export const STORE_SPOTS = Object.freeze([
  [3.4, 15.2], [7.2, 12], [7, 15.3], [18.4, 9.2], [16.2, 11.6], [19.2, 15.3], [8.8, 10.6], [16.2, 15.3], [3, 9.3], [13.4, 13.1],
]);

const alongFloor = (x, z) => ({ u: (x - FLOOR.x - z + FLOOR.z) * Math.SQRT1_2, v: (x - FLOOR.x + z - FLOOR.z) * Math.SQRT1_2 });
const offFloor = (u, v) => ({ x: FLOOR.x + (u + v) * Math.SQRT1_2, z: FLOOR.z + (v - u) * Math.SQRT1_2 });
/** The middle of the nearest column or row. */
const lane = value => clamp(Math.round(value / FLOOR.tile), -2, 2) * FLOOR.tile;

/** Walk the mosaic with a thread in hand: only along rows and columns, drifting onto the middle of the tiles. */
export function floorStep({ x, z }, stick, seconds) {
  const { u, v } = alongFloor(x, z);
  const step = FLOOR.speed * Math.min(1, Math.hypot(stick.x, stick.y)) * seconds;
  const ease = value => value + clamp(lane(value) - value, -step, step);
  return Math.abs(stick.x) >= Math.abs(stick.y) ? offFloor(u + Math.sign(stick.x) * step, ease(v)) : offFloor(ease(u), v + Math.sign(stick.y) * step);
}
/** The tile someone stands on, counted along each row from 0, or null between tiles. */
export function cellAt(x, z) {
  const { u, v } = alongFloor(x, z);
  if (Math.abs(u - lane(u)) > 0.3 || Math.abs(v - lane(v)) > 0.3) return null;
  return (Math.round(lane(v) / FLOOR.tile) + 2) * FLOOR.side + Math.round(lane(u) / FLOOR.tile) + 2;
}
export const cellSpot = cell => offFloor((cell % FLOOR.side - 2) * FLOOR.tile, (Math.floor(cell / FLOOR.side) - 2) * FLOOR.tile);
/** How far someone has stepped off the mosaic. The thread drops beyond 0.3. */
export const floorEdge = (x, z) => { const { u, v } = alongFloor(x, z); return Math.max(Math.abs(u), Math.abs(v)) - FLOOR.side * FLOOR.tile / 2; };

export const CAPTAIN_ROUTES = Object.freeze({
  hall: [[21.4, 6.6], [21.4, 2.9], [2, 2.9], [2, 6.6]],
  store: [[11.5, 6.6], [11.5, 12.4], [3.4, 12.4], [18.6, 12.4], [11.5, 12.4], [11.5, 6.6]],
  both: [[11.5, 6.6], [11.5, 12.4], [3.4, 12.4], [18.6, 12.4], [11.5, 12.4], [11.5, 6.6], [21.4, 6.6], [21.4, 2.9], [2, 2.9], [2, 6.6]],
});

const box = (x0, z0, x1, z1) => Object.freeze([x0, z0, x1, z1]);
export const SOLIDS = Object.freeze([
  // The drop between the floors, open only at the stair, and the stair's sides.
  box(0, 7.85, STAIR.x0, 8.15), box(STAIR.x1, 7.85, 24, 8.15),
  box(9.85, 8, 10.1, 11), box(12.9, 8, 13.15, 11),
  // Furniture.
  box(2.6, 0, 8.4, 0.95), box(11, 0, 12.6, 1.2), box(22.9, 3.4, 23.8, 5.4), box(0.1, 2.2, 1.2, 3.6),
  box(4, 10, 6, 11), box(13.9, 8, 15.9, 9),
  // The well and the kiln.
  box(10.6, 14.4, 12.2, 15.6), box(18.7, 10, 20, 11.4),
  // Herod's couch.
  box(21, -5.8, 23.6, -4.2),
  ...DESKS.map(({ x, z }) => box(x - 0.95, z - 0.4, x + 0.95, z + 0.3)),
]);

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const inStudy = ({ z }) => z < STUDY.z1;

/** The doorway between the hall and the study carries a clerk from one floor to the other. */
export function throughDoorway({ x, z }) {
  if (Math.abs(x - STUDY_DOOR.hall[0]) >= 0.75) return null;
  const to = inStudy({ z }) ? z > -0.62 && STUDY_DOOR.hall : z < 0.5 && STUDY_DOOR.study;
  return to ? { x: to[0], z: to[1] } : null;
}

export const PALACE = Object.freeze({
  id: 'palace', solids: SOLIDS, stations: STATIONS,
  /** Nothing in the palace is tall enough to hide behind. */
  blockers: Object.freeze([]),
  /** Reaching this strip once the door is open means a clerk is out. */
  exit: box(DOOR.x0, 0, DOOR.x1, 0.9),
  /** The middle of the TV's picture. */
  centre: Object.freeze([12.3, 2.1, 7.7]),
  /** Floor height. The stair is a ramp for movement. */
  heightAt(x, z) {
    if (z < STUDY.z1) return STUDY_HEIGHT;
    if (z <= STAIR.z0) return HALL_HEIGHT;
    if (z < STAIR.z1 && x > STAIR.x0 - 0.1 && x < STAIR.x1 + 0.1) return HALL_HEIGHT * (STAIR.z1 - z) / (STAIR.z1 - STAIR.z0);
    return 0;
  },
  /** Keep a step inside the walls. Only the doorway joins the study to the hall, so nobody slides through the wall. */
  confine(from, x, z) {
    const study = inStudy(from);
    const room = study ? STUDY : z > 8 ? STORE : HALL;
    return {
      x: clamp(x, room.x0 + CLERK_RADIUS, room.x1 - CLERK_RADIUS),
      z: study ? clamp(z, STUDY.z0 + CLERK_RADIUS, STUDY.z1 - 0.5) : clamp(z, HALL.z0 + CLERK_RADIUS, STORE.z1 - CLERK_RADIUS),
    };
  },
  speedAt: (x, z) => (inStudy({ z }) ? STUDY_SPEED : CLERK_SPEED),
  /** Where a phone looks. Near an edge the clerk leaves the middle, so the picture stays full of palace. */
  lookAt: (x, z) => [clamp(x, 6, 21), inStudy({ z }) ? Math.max(-4, z) : clamp(z, 3.2, 12)],
  /** Clerks start in rows beside the desks. */
  spawn: i => ({ x: 10 + (i % 4) * 1.1, z: 5.2 + Math.floor(i / 4) * 0.62, dir: 2.35 }),
});
export const { heightAt } = PALACE;

/** Whether two spots share a floor, near enough to reach from one to the other. */
export const sameFloor = (a, b, map = PALACE) => Math.abs(map.heightAt(a.x, a.z) - map.heightAt(b.x, b.z)) <= 1;
export const within = ([x0, z0, x1, z1], { x, z }) => x > x0 && x < x1 && z > z0 && z < z1;

/** Whether anything tall stands on the straight line between two people. */
export function hidden(from, to, map = PALACE) {
  return map.blockers.some(([x0, z0, x1, z1]) => {
    // Clip the line against each pair of walls. Something is left only if it passes through the box.
    let enter = 0;
    let leave = 1;
    for (const [start, end, low, high] of [[from.x, to.x, x0, x1], [from.z, to.z, z0, z1]]) {
      const run = end - start;
      if (Math.abs(run) < 1e-9) { if (start <= low || start >= high) return false; continue; }
      const [a, b] = [(low - start) / run, (high - start) / run];
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return enter < leave;
  });
}

/** Thumbstick axes are screen axes. Turn them by the camera's 45 degrees. */
export function stickToWorld(x, y) {
  const length = Math.max(1, Math.hypot(x, y));
  return { x: (x + y) / length * Math.SQRT1_2, z: (y - x) / length * Math.SQRT1_2 };
}

/** Move a clerk and slide along anything solid. Without a `speed`, the map sets the pace. */
export function moveClerk(from, stick, seconds, speed, map = PALACE) {
  const heading = stickToWorld(stick.x, stick.y);
  const step = (speed ?? map.speedAt(from.x, from.z)) * seconds;
  let x = from.x + heading.x * step;
  let z = from.z + heading.z * step;
  for (let pass = 0; pass < 2; pass++) {
    for (const [x0, z0, x1, z1] of map.solids) {
      const nearX = clamp(x, x0, x1);
      const nearZ = clamp(z, z0, z1);
      const dx = x - nearX;
      const dz = z - nearZ;
      const distance = Math.hypot(dx, dz);
      if (distance >= CLERK_RADIUS) continue;
      if (distance > 1e-6) {
        x = nearX + dx / distance * CLERK_RADIUS;
        z = nearZ + dz / distance * CLERK_RADIUS;
      } else {
        // The centre is inside. Leave by the nearest side.
        const exits = [[x - x0, 'x', x0 - CLERK_RADIUS], [x1 - x, 'x', x1 + CLERK_RADIUS],
          [z - z0, 'z', z0 - CLERK_RADIUS], [z1 - z, 'z', z1 + CLERK_RADIUS]].sort((a, b) => a[0] - b[0]);
        if (exits[0][1] === 'x') x = exits[0][2]; else z = exits[0][2];
      }
    }
    ({ x, z } = map.confine(from, x, z));
  }
  return { x, z };
}

/** One step of a clerk's walk. The host and the clerk's own phone both use this, so they agree. A thread in hand keeps to the mosaic's tiles. */
export const walk = (from, stick, seconds, map, item) => (item?.startsWith('thread') ? floorStep(from, stick, seconds) : moveClerk(from, stick, seconds, undefined, map));

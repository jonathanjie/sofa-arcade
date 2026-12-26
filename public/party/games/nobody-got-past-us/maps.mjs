/**
 * The garden and the house: map data only. The host and every phone move people with it.
 * Nothing here is secret. Notes, carvings, knocks and other answers stay on the host.
 *
 * x runs along the back wall and z towards the viewer, seen from the same corner as The Bethlehem Dossier.
 */
import { CLERK_RADIUS, clamp, moveClerk } from '../bethlehem-dossier/world.mjs';

const freeze = value => { for (const part of Object.values(value)) if (part && typeof part === 'object') freeze(part); return Object.freeze(value); };
const box = (x, z, wide, deep = wide) => [x - wide / 2, z - deep / 2, x + wide / 2, z + deep / 2];

export const SPEED = 4.4;
/** The five locks of each part, in the order both screens show them. */
export const LOCKS = freeze({ 1: ['ropes', 'seal', 'bells', 'fires', 'gaps'], 3: ['beam', 'back', 'shutters', 'hatch', 'bolt'] });
/** One maker's mark for each colour, so no two players in a room share one. */
export const MARKS = freeze(['Ring', 'Key', 'Jug', 'Leaf', 'Wheel', 'Ladder', 'Arch', 'Comb', 'Arrow', 'Wave', 'Bird', 'Horn', 'Hill', 'Boot', 'Basket', 'Saw']);
/** Seats without a panel. Press to join. Pushing the stick leaves, except from the beam, which the stick carries. */
export const SEATED = freeze(['hand', 'block', 'lamp', 'open', 'feed', 'shield', 'beam']);

/* The garden. */

/**
 * The five named places. `post` is the carved stone. Its path runs from `gap`, at the wall, to `inner`, where someone can block it.
 * `trip` is where a person walking the path rings its bell.
 */
export const PLACES = freeze({
  olive: { name: 'Olive', post: [5, 3.4], gap: [1.1, 4.9], inner: [8, 5.6], trip: [3, 5.2] },
  rock: { name: 'Rock', post: [23, 3.4], gap: [26.9, 4.9], inner: [20, 5.6], trip: [25, 5.2] },
  well: { name: 'Well', post: [5, 12], gap: [1.1, 13.6], inner: [8.4, 13.4], trip: [3, 13.5] },
  thorns: { name: 'Thorns', post: [23, 12], gap: [26.9, 13.6], inner: [19.6, 13.4], trip: [25, 13.5] },
  gate: { name: 'Gate', post: [12.3, 15], gap: [14, 17.1], inner: [14, 12.2], trip: [14, 15.6] },
});
export const PLACE_IDS = freeze(Object.keys(PLACES));
/** Smaller groups open fewer of them. Each list starts with the ones that are always there. */
export const PATHS = freeze(['well', 'thorns', 'gate', 'olive', 'rock']);
export const GAPS = freeze(['olive', 'thorns', 'gate', 'well', 'rock']);
/** Where the fires stand, and which place each belongs to. */
export const FIRES = freeze([
  { id: 'fire0', place: 'olive', x: 7.6, z: 8 }, { id: 'fire1', place: 'well', x: 7.4, z: 15.6 }, { id: 'fire2', place: 'thorns', x: 20.6, z: 15.6 },
  { id: 'fire3', place: 'rock', x: 20.4, z: 8 }, { id: 'fire4', place: 'gate', x: 10.4, z: 12.4 }, { id: 'fire5', place: 'gate', x: 17.6, z: 14.4 },
]);
export const STONE = freeze({ x: 14, z: 1.2, box: [12.1, 0, 15.9, 1.9] });
export const HUT = freeze([12.7, 7.4, 15.3, 9.2]);
export const WELL = freeze([1.7, 9, 3.3, 10.6]);
export const BENCH = freeze([8.7, 3, 10.9, 3.9]);
/** Trunks, thorn bushes and boulders. `tree`s lean in the wind. */
export const GROWTH = freeze([
  { kind: 'tree', x: 2.4, z: 2.4, r: 0.35 }, { kind: 'tree', x: 4.4, z: 7.6, r: 0.4 }, { kind: 'tree', x: 10.4, z: 6.6, r: 0.35 },
  { kind: 'boulder', x: 25.6, z: 2.2, r: 0.8 }, { kind: 'boulder', x: 23.6, z: 7.4, r: 0.6 },
  { kind: 'thorn', x: 25.4, z: 10.8, r: 0.7 }, { kind: 'thorn', x: 22.6, z: 9.8, r: 0.5 }, { kind: 'tree', x: 18.6, z: 5.6, r: 0.35 },
]);
/** Loose rocks lie round the basket and loose bells by the bell rack. */
export const BASKET = freeze([16.9, 10.8, 18.1, 11.6]);
export const RACK = freeze([9.3, 9.9, 11.1, 10.4]);
export const ROCK_SPOTS = freeze([[16.4, 12.4], [17.5, 12.5], [18.6, 12], [18.9, 10.9], [18.3, 9.9], [17.2, 9.9], [16.1, 10.7], [19.6, 11.9], [16.2, 13.3], [19.3, 9.9]]);
export const BELL_SPOTS = freeze([[9.3, 11.2], [10.2, 11.2], [11.1, 11.2], [8.6, 10.4], [11.8, 10.4]]);
/** The guards beside the hut never move. */
export const GUARDS = freeze([{ x: 11.9, z: 8.6, dir: 0.4 }, { x: 16.1, z: 8.6, dir: -0.4 }]);
/** Where Tirzah stands when she is not helping. */
export const TIRZAH = freeze({ 1: { x: 11.6, z: 4.6 }, 3: { x: 12.8, z: 11.4 } });
/** The one place in the garden to put a hand on each lock in the last watch. */
export const HANDS = freeze({ ropes: [12.9, 2.6], seal: [15.2, 2.6], bells: [5, 13], fires: [20.6, 16.6], gaps: [2, 4.9] });

const GARDEN_STATIONS = [
  { id: 'ropes', kind: 'ropes', x: 12.9, z: 2.6, r: 1.3, seats: 5, label: 'Tie the ropes' },
  { id: 'stone', kind: 'stone', x: 15.2, z: 2.6, r: 1.2, seats: 0, label: 'Press your seal' },
  { id: 'bench', kind: 'seal', x: 9.8, z: 4.5, r: 1.2, label: 'Cut the seal' },
  { id: 'hut', kind: 'hut', x: 14, z: 9.9, r: 1.3, seats: 0, label: 'Light a torch' },
  { id: 'well', kind: 'well', x: 2.5, z: 11.2, r: 0.9, seats: 0, label: 'Drop the silver in' },
  ...PLACE_IDS.map(place => ({ id: `post-${place}`, kind: 'post', place, x: PLACES[place].post[0], z: PLACES[place].post[1] + 0.85, r: 1.1, seats: 4, label: 'Look at the post' })),
  ...PLACE_IDS.map(place => ({ id: `gap-${place}`, kind: 'gap', place, x: PLACES[place].gap[0], z: PLACES[place].gap[1], r: 1.3, seats: 0, label: 'Lift a rock out' })),
  ...FIRES.map(({ id, place, x, z }) => ({ id, kind: 'fire', place, x, z: z + 1, r: 1.2, seats: 0, label: 'Light the fire' })),
  // The same two places at the stone, for a rope that has worked loose.
  { id: 'creak', kind: 'creak', x: 12.9, z: 2.6, r: 1.3, seats: 1, label: 'Listen to the ropes' },
  { id: 'haul', kind: 'haul', x: 15.2, z: 2.6, r: 1.3, seats: 2, label: 'Haul a rope' },
  ...LOCKS[1].map(lock => ({ id: `hand-${lock}`, kind: 'hand', lock, x: HANDS[lock][0], z: HANDS[lock][1], r: 1.4, seats: 16, label: 'Put your hand on it' })),
];

export const GARDEN = freeze({
  id: 'garden', stations: GARDEN_STATIONS, blockers: [],
  solids: [STONE.box, HUT, WELL, BENCH, BASKET, RACK, ...GUARDS.map(({ x, z }) => box(x, z, 0.5)), ...PLACE_IDS.map(place => box(...PLACES[place].post, 0.5)),
    ...FIRES.map(({ x, z }) => box(x, z, 0.8)), ...GROWTH.map(({ x, z, r }) => box(x, z, r * 2))],
  size: [28, 18],
  /** The middle of the TV's picture. */
  centre: [14, 0.6, 8.8],
  heightAt: () => 0,
  /** The rock face stands behind and the garden wall runs round the rest. */
  confine: (from, x, z) => ({ x: clamp(x, 0.5, 27.5), z: clamp(z, 1.2, 17.6) }),
  speedAt: () => SPEED,
  lookAt: (x, z) => [clamp(x, 6, 22), clamp(z, 3.6, 14)],
  spawn: i => ({ x: 12.2 + (i % 4) * 1.2, z: 16.6 - Math.floor(i / 4) * 0.7, dir: Math.PI }),
});

/** The 5:3 sets use the same orthographic view as the live scenes.
 * Centre is [x, y, z] and tall is the picture height in world units. */
export const SETS = freeze({
  garden: { centre: GARDEN.centre, tall: 22.8 },
  house: { centre: [6.9, 1.85, 8.1], tall: 17.2 },
  lane: { centre: [-59.4, 1.15, 8], tall: 7.4 },
});

/** Where an animal is on its path: 0 at `inner` and 1 at the gap. */
export const alongPath = (place, s) => { const { inner, gap } = PLACES[place]; return { x: inner[0] + (gap[0] - inner[0]) * s, z: inner[1] + (gap[1] - inner[1]) * s }; };

/* The house. The upper room is the back half, one floor up, and one stair joins it to the lower room. */

export const UPSTAIRS = 2.2;
export const STAIR = freeze({ x0: 10, x1: 12, z0: 7, z1: 10 });
/** The part of the lower room where the beam can move. */
export const BEAM_ROOM = freeze([0.1, 8.15, 9.7, 16.9]);
export const BEAM = freeze({ length: 5.6, thick: 0.36, home: { x: 0.55, z: 12.5 } });
/** Painted on the insides of the shutters. The patrol route is known only to the host. */
export const SIGNS = freeze(['Moon', 'Leaf', 'Sun', 'Bird']);
/** Each kind of place in the house, by lock. The beam goes across the street door. */
const HOUSE_STATIONS = [
  { id: 'door', kind: 'door', x: 1.1, z: 12.5, r: 1.3, label: 'Go to the door' },
  { id: 'wall', kind: 'wall', x: 1.1, z: 3.6, r: 1.6, seats: 6, label: 'Read the wall' },
  { id: 'table', kind: 'table', x: 6.7, z: 5, r: 0.9, seats: 0, label: 'Lay the silver down' },
  { id: 'back', kind: 'ready', lock: 'back', x: 8.4, z: 8.9, r: 1.2, seats: 4, label: 'Fetch the bar' },
  ...[2, 5, 8, 11].map((x, n) => ({ id: `win${n}`, kind: 'ready', lock: 'shutters', x, z: 1, r: 1.1, seats: 2, label: 'Shutter this window' })),
  { id: 'hatch', kind: 'ready', lock: 'hatch', x: 12.6, z: 3.9, r: 1.3, seats: 4, label: 'Pull up the ladder' },
  { id: 'lookout', kind: 'lookout', x: 12.6, z: 3.9, r: 1.3, seats: 2, label: 'Look over the roof' },
  { id: 'shut-beam', kind: 'shut', lock: 'beam', x: 1.1, z: 12.5, r: 1.3, seats: 16, label: 'Drop the beam' },
  { id: 'shut-back', kind: 'shut', lock: 'back', x: 8.4, z: 8.9, r: 1.3, seats: 16, label: 'Bar the back door' },
  { id: 'shut-shutters', kind: 'shut', lock: 'shutters', x: 5, z: 1, r: 1.3, seats: 16, label: 'Shut the shutters' },
  { id: 'shut-hatch', kind: 'shut', lock: 'hatch', x: 12.6, z: 3.9, r: 1.3, seats: 16, label: 'Shut the hatch' },
  { id: 'shut-bolt', kind: 'shut', lock: 'bolt', x: 11, z: 5.9, r: 1.3, seats: 16, label: 'Slide the bolt' },
];
const HOUSE_SOLIDS = [
  // Between the floors, open only at the stair, and the sides of the stair.
  [0, 6.9, 10, 8], [12, 6.9, 14, 8], [9.8, 8, 10, 10], [12, 8, 12.2, 10],
  // The friends' table, the ladder, and the jars by the back door.
  [5, 3.1, 8.4, 4.3], [12.3, 2.4, 12.9, 3], [9.2, 8, 9.8, 9.4],
];
/** The friends sit here, the first ones and everyone who is let in. */
export const FRIEND_SPOTS = freeze([[5.4, 2.6], [6.7, 2.5], [8, 2.6], [4.4, 3.2], [9, 3.3], [4.5, 4.3], [9, 4.3], [3.4, 2.5], [10, 2.5], [3.4, 3.8], [10.1, 3.6], [3.4, 5], [9.9, 4.8], [2.6, 3], [2.6, 4.4], [10.9, 3.2]]);
/** The crew stand here for the ending, in a loose half ring. */
export const CREW_SPOTS = freeze([[4.6, 5.6], [8.8, 5.6], [5.6, 6], [7.8, 6], [6.7, 6.2], [3.4, 6.1], [10, 6.1], [2.4, 5.6], [11, 5.4], [1.4, 5], [12, 5], [1.4, 6.1], [12, 6.2], [2.4, 6.4], [11, 6.4], [0.8, 5.6]]);

// Two at the beam. A larger crew is already spread through the house. The centre
// of the store stays clear for the pillar, table and whatever angle the beam takes.
const HOUSE_ENTRY = [
  [10.2, 11.4], [10.2, 15.15], [1.1, 11.25], [4.25, 5.8],
  [8.55, 5.65], [13.05, 13.2], [1.15, 4.8], [8.85, 1.85],
  [12.9, 4.9], [2.55, 2], [1.15, 15.25], [13, 10.5],
  [3, 4], [10.2, 3.7], [12.85, 16.1], [1.15, 8.7],
];
const byRoom = new Map();
/** The house around this game's own pillar and table, which are `[x, z, wide, deep]`. */
export function houseMap(room = []) {
  const key = String(room);
  if (byRoom.has(key)) return byRoom.get(key);
  const map = freeze({
    id: 'house', stations: HOUSE_STATIONS, blockers: [], solids: [...HOUSE_SOLIDS, ...room.map(item => box(...item))],
    size: [14, 17], centre: [6.6, 1.2, 8.2],
    /** Reaching the street once your lock is open means you are on your way home. */
    exit: [0, 11.6, 0.75, 13.4],
    heightAt(x, z) {
      if (z <= STAIR.z0) return UPSTAIRS;
      return x > STAIR.x0 - 0.1 && x < STAIR.x1 + 0.1 && z < STAIR.z1 ? UPSTAIRS * (STAIR.z1 - z) / (STAIR.z1 - STAIR.z0) : 0;
    },
    confine: (from, x, z) => ({ x: clamp(x, CLERK_RADIUS, 14 - CLERK_RADIUS), z: clamp(z, CLERK_RADIUS, 17 - CLERK_RADIUS) }),
    speedAt: () => SPEED,
    lookAt: (x, z) => [clamp(x, 4, 10), clamp(z, 3, 13.5)],
    spawn(i) {
      const [x, z] = HOUSE_ENTRY[i % HOUSE_ENTRY.length];
      return { x, z, dir: x < 7 ? Math.PI / 2 : -Math.PI / 2 };
    },
  });
  if (byRoom.size > 40) byRoom.clear();
  byRoom.set(key, map);
  return map;
}
/** `room` is the view's own `room`, which only the house has. */
export const mapOf = (part, room) => (part === 3 ? houseMap(room) : GARDEN);

/** Heavy things slow people down. A rock's size is the last digit of its id. */
export const loadOf = item => (item?.startsWith('rock') ? 1 - 0.08 * Number(item.at(-1)) : 1);
/** One step of somebody's walk. The host and that person's own phone both use this, so they agree. */
export const walk = (from, stick, seconds, map, item) => moveClerk(from, stick, seconds, SPEED * loadOf(item), map);

/* The beam: a straight timber with its middle at x, z. At angle 0 it runs along z, like the street door. */

export const beamEnds = ({ x, z, a }, half = BEAM.length / 2) => [[x - Math.sin(a) * half, z - Math.cos(a) * half], [x + Math.sin(a) * half, z + Math.cos(a) * half]];
/** How far along the beam each of these handles is from its middle. */
export const handles = count => Array.from({ length: count }, (_, n) => (n / (count - 1) - 0.5) * (BEAM.length - 1));
export const handleSpot = ({ x, z, a }, along, side = 0) => ({ x: x + Math.sin(a) * along + Math.cos(a) * side, z: z + Math.cos(a) * along - Math.sin(a) * side });

/**
 * Bethlehem: map data only, in the same shape as PALACE in world.mjs. The host and every phone move people with it.
 * Nothing here is secret. Which house the family is in stays on the host.
 *
 * Three streets run left to right, with four houses along the back of each. Doors face the viewer and the ground is flat.
 */
import { CLERK_RADIUS, CLERK_SPEED, PALACE, clamp } from './world.mjs';

const freeze = list => Object.freeze(list.map(Object.freeze));
const COLUMNS = [[2, 6], [8, 12], [14, 18], [20, 24]];
const ROWS = [[0, 2.2], [5.6, 7.8], [11.2, 13.2]];
export const STREETS = freeze([{ name: 'Palm Street', z: 3.9 }, { name: 'Well Street', z: 9.6 }, { name: 'Tower Street', z: 14.9 }]);
const DOORS = [[4, 10, 16, 22], [2.8, 10, 16, 22], [2.8, 11.1, 16.4, 22]];
const DOOR_Z = [2.75, 8.35, 13.75];

/** `box` is its walls. A knock is heard from `x, z`, just outside the door. */
export const HOUSES = freeze(ROWS.flatMap(([z0, z1], street) => COLUMNS.map(([x0, x1], n) => (
  { id: `house${street * 4 + n}`, street, box: Object.freeze([x0, z0, x1, z1]), x: DOORS[street][n], z: DOOR_Z[street] }))));

export const PALM = Object.freeze([11.15, 2.2, 11.65, 2.7]);
export const WELL = Object.freeze([10.95, 7.8, 12, 8.85]);
export const TOWER = Object.freeze([14.2, 13.2, 15.3, 14.2]);
/** Plinths sit flush against the walls. A clerk would get stuck behind a free-standing one. */
export const PLINTHS = freeze([
  [1.5, 11.95, 2, 12.45], [4.35, 13.2, 4.85, 14.15], [7.5, 11.95, 8, 12.45], [1.5, 6.45, 2, 6.95], [9.65, 13.2, 10.15, 14.15], [4.05, 7.8, 4.55, 8.65],
]);

const each = (id, spots, rest) => spots.map(([x, z], n) => ({ id: `${id}${n}`, x, z, ...rest }));
/** Hay is not solid. Up to three people hide in each stack. */
const STATIONS = freeze([
  ...HOUSES.map(({ id, x, z }) => ({ id, kind: 'knock', x, z, r: 0.9, label: 'Knock' })),
  // Neither ladder can be seen from a patrol's own round.
  ...each('ladder', [[13, 1.1], [19, 1.1]], { kind: 'hills', r: 1.1, seats: 2, label: 'Look to the hills' }),
  // Nobody stays at a shepherd. The lamb is handed over.
  { id: 'foldW', kind: 'fold', x: 1, z: 1.2, r: 1.1, seats: 0, label: 'Hand over the lamb' },
  { id: 'foldE', kind: 'fold', x: 19, z: 12.2, r: 1.1, seats: 0, label: 'Hand over the lamb' },
  ...each('bell', [[14.6, 2.75], [20.3, 8.35]], { kind: 'bell', r: 0.95, label: 'Ring the bell' }),
  ...each('torch', [[1.7, 12.2], [4.6, 13.95], [7.7, 12.2], [1.7, 6.7], [9.9, 13.95], [4.3, 8.45]], { kind: 'torch', r: 1.3, seats: 4, label: 'Put out the torch' }),
  ...each('hay', [[7, 1.1], [25, 1.1], [5.4, 2.75], [17.4, 2.75], [5.7, 8.35], [17.4, 8.35], [23.4, 8.35], [8.5, 13.75], [17.8, 13.75]],
    { kind: 'hay', r: 0.95, seats: 3, spread: 0.45, label: 'Hide' }),
]);

export const LAMB_SPOTS = freeze([
  [7, 6.7], [13, 6.7], [23.2, 5], [24.9, 8.8], [13, 12.3], [24.6, 12.3], [20.6, 14.9], [3, 5], [10.5, 5], [13.3, 15.1], [23.4, 10.6], [1.1, 8],
]);

const LANES = [0.85, 7, 13, 19, 25];
/** Where streets and lanes cross, in rows from the back. */
export const NODES = freeze(STREETS.flatMap(({ z }) => LANES.map(x => [x, z])));
/** `LINKS[n]` lists the crossings next to crossing `n`. */
export const LINKS = freeze(NODES.map((_, n) => NODES.flatMap((_node, m) => {
  const [across, along] = [n % LANES.length - m % LANES.length, Math.floor(n / LANES.length) - Math.floor(m / LANES.length)];
  return Math.abs(across) + Math.abs(along) === 1 ? [m] : [];
})));

/** Each patrol starts at its first point. The horses only ride for three or more clerks, and begin by riding away from them. */
export const PATROLS = freeze([
  { kind: 'spear', speed: 1.76, loop: freeze([[7, 3.9], [19, 3.9], [19, 9.6], [7, 9.6]]) },
  { kind: 'torch', speed: 1.76, loop: freeze([[13, 14.9], [0.85, 14.9], [0.85, 9.6], [13, 9.6]]) },
  { kind: 'horse', speed: 2.32, crowd: true, loop: freeze([[25, 3.9], [0.85, 3.9], [0.85, 14.9], [25, 14.9]]) },
]);

/** Where the lantern leads: just under the arch. */
export const EGYPT_ROAD = Object.freeze([0.6, 14.7]);
export const TOWN = Object.freeze({
  id: 'town', stations: STATIONS,
  solids: Object.freeze([...HOUSES.map(house => house.box), PALM, WELL, TOWER, ...PLINTHS]),
  blockers: Object.freeze([...HOUSES.map(house => house.box), TOWER]),
  /** The Egypt road. */
  exit: Object.freeze([0, 13.6, 0.9, 15.6]),
  centre: Object.freeze([13.3, 1, 8.3]),
  heightAt: () => 0,
  confine: (from, x, z) => ({ x: clamp(x, CLERK_RADIUS, 26 - CLERK_RADIUS), z: clamp(z, CLERK_RADIUS, 16 - CLERK_RADIUS) }),
  speedAt: () => CLERK_SPEED,
  lookAt: (x, z) => [clamp(x, 6, 23), clamp(z, 3.2, 12.8)],
  /** They come in at the edge of town, out of reach of the nearest door. */
  spawn: i => ({ x: 23.05 + (i % 4) * 0.85, z: 3 + Math.floor(i / 4) * 0.65, dir: -Math.PI / 2 }),
});

/** The first two parts happen in the palace. */
export const mapOf = part => (part === 3 ? TOWN : PALACE);

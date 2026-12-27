/** The public part of Block 328. Coordinates are ground distances. The picture
 * foreshortens z, and height above the ground is measured separately. */
import { BLOCK_W, BLOCK_D, EXTRA, district } from './districts.mjs';
export const WIDTH = BLOCK_W * 3;
export const DEPTH = BLOCK_D * 2;
export const SLOPE = 0.71;
export const RADIUS = 21;
// Keep the narrow slits behind gateposts and columns out of the play area.
export const BACK_WALL = 70;
export const NEST = { x: 919, z: 770 };
export const MAT = { x: 920, z: 157 };
export const SEAT = { x: 482, z: 642 };
export const BELL = { x: 344, z: 171 };
// The handset faces the footpath from the east pillar of the coffee stall.
export const PAYPHONE = { x: 482, z: 163 };
export const TRAY = { x: 226, z: 264 };
export const RACK = { x: 1510, z: 251 };
export const BASKET = { x: 1640, z: 356 };
export const GOAL = { x: 1626, z: 838 };
export const BOX = { x: 1194, z: 592 };
export const BIKE = { x: 1118, z: 150 };
export const SLIPPER = { x: 524, z: 731 };
export const SLIDE = { x: 1328, z: 1109 };
export const SLIDE_END = { x: 1050, z: 1109 };
export const BALL = { x: 1390, z: 881 };
export const CRATE = { x: 1368, z: 246 };
// A stable index lets phones look up mesh and material without receiving
// contact, velocity or spin history in every snapshot. h is ground clearance.
export const PLAYTHINGS = [
  { kind: 'tin', colour: '#dd4534', x: 281, z: 1085, h: 51, r: 14 },
  { kind: 'tin', colour: '#208f85', x: 315, z: 1085, h: 51, r: 14 },
  { kind: 'tin', colour: '#f7ad28', x: 349, z: 1085, h: 51, r: 14 },
  { kind: 'yarn', colour: '#df3469', x: 745, z: 530, h: 0, r: 23 },
  { kind: 'orange', colour: '#fe861b', x: 2458, z: 537, h: 0, r: 17 },
  { kind: 'orange', colour: '#ff9832', x: 2252, z: 660, h: 0, r: 17 },
];
export const CUSHION = 1,
  TIGER = 2,
  FISH = 4;
export const NEEDS = CUSHION | TIGER | FISH;
export const WISHES = [
  {
    key: 'cushion',
    bit: CUSHION,
    title: 'A soft seat',
    short: 'Cushion',
    place: SEAT,
    clue: 'One slipper under the chess table…',
    hint: 'Meow or steal his slipper.',
  },
  {
    key: 'tiger',
    bit: TIGER,
    title: 'A friend',
    short: 'Tiger',
    place: RACK,
    clue: 'Stripes on the washing line…',
    hint: 'Tip the basket. Pounce on the tiger.',
  },
  {
    key: 'fish',
    bit: FISH,
    title: 'Supper',
    short: 'Fish',
    place: BELL,
    clue: 'The mynahs know that bell…',
    hint: 'Ring the bell. Meow at the birds.',
  },
];
export const SIDE = {
  seat: 1,
  goal: 2,
  box: 4,
  bell: 8,
  basket: 16,
  slippers: 32,
  slide: 64,
  ice: 128,
  drum: 256,
  garden: 512,
  sampan: 1024,
  shuttle: 2048,
  tins: 4096,
  yarn: 8192,
  fruit: 16384,
  can: 32768,
  fan: 65536,
  duck: 131072,
};
export const TRICKS = [
  ['seat', 'Keep his seat warm'],
  ['goal', 'Score between the schoolbags'],
  ['box', 'Disappear into a box'],
  ['bell', 'Play the bicycle bell'],
  ['basket', 'Unpack the washing'],
  ['slippers', 'Put a slipper on the lift mat'],
  ['slide', 'Go down the playground slide'],
  ['ice', 'Sit on the market ice'],
  ['drum', 'Land on a drum between songs'],
  ['garden', 'Leap through a sprinkler'],
  ['sampan', 'Rock the boat out on the canal'],
  ['shuttle', 'Take the shuttlecock to school'],
  ['tins', 'Clear the three tins off the wall'],
  ['yarn', 'Roll the wool to Kaya’s box'],
  ['fruit', 'Send an orange to the crab tub'],
  ['can', 'Bring the watering can to the garden tap'],
  ['fan', 'Bring the fan to the big lantern'],
  ['duck', 'Bring the rubber duck to the jetty'],
];
export const NAMES = {
  tiger: 'Tiger',
  fish: 'Fish',
  cushion: 'Cushion',
  slipper: 'Slipper',
  sock: 'Sock',
  shuttle: 'Shuttlecock',
  ball: 'Football',
  can: 'Watering can',
  fan: 'Paper fan',
  duck: 'Rubber duck',
  crab0: 'Crab',
  crab1: 'Crab',
  crab2: 'Crab',
};
export const SPOTS = {
  kopi: { x: 308, z: 96 },
  laundry: RACK,
  chess: SEAT,
  football: GOAL,
  home: NEST,
  lift: MAT,
};
/** Footprints also set the top of a jump. Tall pillars and trees are solid.
 * The stool and the cardboard box have their own sitting animations. */
export const FIXTURES = [
  ['stall', 228, 87, 407, 158, 166],
  ['tray', TRAY.x, TRAY.z, 103, 63, 52],
  ['column', 500, 96, 73, 99, 390],
  ['pots', 676, 76, 92, 94, 122],
  ['bike', BIKE.x, BIKE.z, 133, 40, 87],
  ['column', 1263, 97, 72, 100, 390],
  ['crate', CRATE.x, CRATE.z, 77, 73, 42],
  ['line', RACK.x + 28, RACK.z, 226, 30, 111],
  ['basket', BASKET.x, BASKET.z, 76, 65, 45],
  ['chess', 345, 641, 135, 112, 65],
  ['stool', 218, 649, 64, 64, 46],
  ['seat', SEAT.x, SEAT.z, 64, 64, 46],
  ['stool', 343, 777, 62, 61, 46],
  ['bench', 786, 417, 202, 62, 43],
  ['box', BOX.x, BOX.z, 86, 75, 39],
  ['hedge', 99, 494, 181, 90, 80],
  ['planter', 1383, 540, 184, 91, 80],
  ['shrub', 1716, 600, 199, 78, 86],
  ['tree', 43, 685, 88, 86, 420],
  ['stone', 315, 1085, 219, 74, 51],
  ['slide', SLIDE.x - 89, SLIDE.z, 274, 94, 152],
  ['tree', 1772, 1104, 105, 104, 430],
  ['bag', GOAL.x - 8, GOAL.z - 94, 42, 37, 40],
  ['bag', GOAL.x - 8, GOAL.z + 94, 42, 37, 40],
  ['mail', 1708, 62, 210, 100, 127],
  ...EXTRA,
].map(([kind, x, z, w, d, h]) => ({ kind, x, z, w, d, h }));
export const at = (kind) => FIXTURES.find((o) => o.kind === kind);
export const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const inside = (a, b, extra = 0) =>
  Math.abs(a.x - b.x) < b.w / 2 + extra && Math.abs(a.z - b.z) < b.d / 2 + extra;
export const onFloor = (x, z, r = RADIUS, fixtures = FIXTURES) =>
  x >= r && z >= r + BACK_WALL && x <= WIDTH - r && z <= DEPTH - r && !fixtures.some((o) => inside({ x, z }, o, r));

export function zone({ x, z }, area = district({ x, z })) {
  if (area.index !== 0) return area.name;
  if (z < 425) return x < 580 ? 'Kopi stall' : x > 1270 ? 'Washing line' : 'Lift lobby';
  if (x < 615) return 'Chess corner';
  if (x > 1270) return 'Ball court';
  return z > 970 ? 'Footpath' : 'Rain tree';
}

export function nearestWish(scene, cat) {
  if (scene.done === NEEDS) return 'kitten';
  const carried = WISHES.find((w) => w.key === cat.item);
  if (carried) return carried.key;
  return WISHES.filter((w) => !(scene.done & w.bit)).sort((a, b) => distance(a.place, cat) - distance(b.place, cat))[0]
    ?.key;
}

export function objectAt(scene, key) {
  const item = scene.things.find((o) => o.key === key);
  if (!item) return null;
  if (item.by) return scene.cats.find((c) => c.id === item.by) ?? item;
  if (item.where === 'bird') return scene.birds[0];
  if (item.where === 'hand') return scene.people.find((p) => p.carry === key) ?? item;
  if (item.where === 'off') return null;
  return item;
}

export function destination(scene, cat, key) {
  if (scene.done === NEEDS) return scene.kaya.leader === cat.id ? MAT : scene.kaya;
  if (cat.item === key) return NEST;
  if (key === 'cushion' && scene.people[0].sit && scene.things.some((it) => it.key === key && it.where === 'seat'))
    return objectAt(scene, 'slipper') ?? SEAT;
  if (key === 'fish' && !objectAt(scene, key)) return BELL;
  return objectAt(scene, key) ?? NEST;
}

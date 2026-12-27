/** A single walkable coordinate system. The six rectangles below are camera
 * and map bounds, never portals. Every resident can cross a boundary. */
export const BLOCK_W = 1840,
  BLOCK_D = 1220;
export const STREETS = [
  [
    'home',
    'Block 328',
    '#287366',
    'Get Kaya under cover',
    'Kaya’s going to get soaked. She won’t leave without her three treasures.',
  ],
  ['market', 'Wet market', '#b64632', 'Round up the crabs', 'Three crabs are making a break for it!'],
  [
    'school',
    'Angsana Primary',
    '#385399',
    'Join the rehearsal',
    'The lion dance troupe is a drummer short. Mei knows the call.',
  ],
  [
    'garden',
    'Community garden',
    '#41793e',
    'Wake the sunflowers',
    'Three thirsty flowerbeds. Someone left the hose running in circles.',
  ],
  [
    'square',
    'Lantern square',
    '#9a3551',
    'Lead the lantern walk',
    'Five lanterns for the parade. The little one gets to lead.',
  ],
  [
    'canal',
    'Otter canal',
    '#16647e',
    'Sail the sampan',
    'Three otter pups are waving from the water. They want a ride back to the jetty.',
  ],
].map(([id, name, colour, task, story], index) => ({
  id,
  name,
  colour,
  task,
  story,
  index,
  x: (index % 3) * BLOCK_W,
  z: Math.floor(index / 3) * BLOCK_D,
}));
export const district = (p) => STREETS[(p.z >= BLOCK_D ? 3 : 0) + (p.x >= 2 * BLOCK_W ? 2 : p.x >= BLOCK_W ? 1 : 0)];
const point = (x, z) => ({ x, z });
export const TUB = point(2698, 271);
export const CRABS = [point(2160, 813), point(2795, 580), point(3320, 888)];
export const GONG = point(4602, 246);
export const DRUMS = [point(4188, 653), point(4600, 654), point(5012, 653)];
export const COLOURS = ['#e65640', '#238bb4', '#e9a620'];
export const NOTES = ['Boom', 'Tak', 'Ting'];
export const TAP = point(852, 1497);
export const BEDS = [point(352, 2078), point(919, 2078), point(1486, 2078)];
export const VALVES = [point(599, 1760), point(1233, 1760), point(918, 1888)];
export const JETTY = point(3932, 1778);
export const BOARD = point(4087, 1778);
export const LAKE = { x: 4630, z: 1800, w: 1134, d: 725 };
export const PUPS = [point(4418, 1556), point(5056, 1706), point(4705, 2055)];
export const ARCH = point(2760, 1620);
export const PARADE = [point(2162, 2112), point(2683, 2221), point(3304, 2090), point(3348, 1579), point(2749, 1842)];
export const STOPS = [point(920, 771), TUB, GONG, TAP, ARCH, JETTY];
export const FLAG = { home: 1, market: 2, school: 4, garden: 8, canal: 16 };
export const LIT = 31;
// Optional lost-and-found. The same station is used on the map, in the
// illustrated notebook and for the actual handover in the street.
export const LOST = {
  can: { to: 3, icon: 'faucet', line: 'Water for the first bed!' },
  fan: { to: 4, icon: 'lantern', line: 'A tailwind for Kaya!' },
  duck: { to: 5, icon: 'jetty', line: 'The pups hear you from farther away!' },
};
// The low four bits of jobs select independently playable street stories.
// Undefined jobs (old saves) preserve the original set of tasks.
export const JOB = { sleepy: 1, dance: 2, shy: 4, splash: 8 };
export const sprinklers = (s) => !!(s.jobs & JOB.splash) && s.bloom === 7 && !(s.lights & FLAG.garden);
export const sleeping = (s) => !!(s.jobs & JOB.sleepy) && s.things.some((p) => p.asleep);
// Long festoons over the stage. The same sockets anchor the paper and 3D lamps.
export const festoon = Array.from({ length: 17 }, (_, i) => {
  const x = 2760 + (i - 8) * 94;
  return { x, z: 1482 + Math.abs(i - 8) * 11, h: 244 + Math.cos((i * Math.PI) / 4) * 39 };
});
export const footlights = PARADE.flatMap((p, i) => {
  const a = i ? PARADE[i - 1] : ARCH;
  const n = Math.ceil(Math.hypot(a.x - p.x, a.z - p.z) / 80);
  return Array.from({ length: n }, (_, j) => ({
    x: a.x + ((p.x - a.x) * (j + 0.5)) / n,
    z: a.z + ((p.z - a.z) * (j + 0.5)) / n,
    stage: i + 1,
  }));
});
export const count = (n) => n.toString(2).replaceAll('0', '').length;
export const lit = (s, i) => (i === 4 ? s.won : Boolean(s.lights & FLAG[STREETS[i].id]));
export const EXTRA = [
  ['fruit', 2157, 197, 390, 214, 198],
  ['fishmonger', 2711, 134, 431, 126, 209],
  ['flowers', 3359, 198, 374, 183, 199],
  ['tub', TUB.x, TUB.z, 153, 86, 56],
  ['produce', 2264, 556, 294, 98, 69],
  ['produce', 3188, 512, 314, 97, 69],
  ['cart', 2570, 867, 184, 105, 70],
  ['cart', 3066, 952, 146, 83, 62],
  ['ice', 2065, 963, 88, 95, 76],
  ['ice', 3538, 698, 90, 100, 85],
  ['tree', 1998, 399, 110, 108, 390],
  ['tree', 3492, 1047, 114, 110, 375],
  ['gate', GONG.x, 111, 754, 133, 188],
  ['gong', GONG.x, GONG.z, 137, 59, 121],
  ['tree', 3895, 210, 94, 95, 410],
  ['tree', 5313, 217, 102, 97, 399],
  ['bleacher', 3894, 869, 186, 127, 98],
  ['bleacher', 5321, 847, 184, 135, 90],
  ['hoop', 3916, 464, 60, 42, 168],
  ['hoop', 5284, 454, 60, 41, 168],
  ...DRUMS.map(({ x, z }, i) => ['drum' + i, x, z, 92, 87, 80]),
  ['bench', 4600, 1020, 200, 68, 56],
  ['tree', 5020, 1070, 94, 90, 370],
  ['arbour', 354, 1449, 296, 118, 204],
  ['shed', 1483, 1457, 313, 173, 231],
  ['tree', 179, 1775, 95, 98, 415],
  ['tree', 1635, 1732, 103, 95, 378],
  ['tap', TAP.x, TAP.z, 54, 46, 80],
  ...VALVES.map(({ x, z }, i) => ['valve' + i, x, z, 56, 56, 56]),
  ...BEDS.map(({ x, z }, i) => ['bed' + i, x, z, 298, 154, 59]),
  ['bench', 647, 2299, 197, 56, 44],
  ['pots', 1279, 2301, 104, 83, 125],
  ['lantern', ARCH.x, ARCH.z, 94, 86, 152],
  ['stage', 2758, 1398, 555, 138, 149],
  ['kueh', 2122, 1428, 286, 177, 195],
  ['tree', 2041, 1811, 108, 97, 388],
  ['tree', 3493, 1935, 119, 112, 373],
  ['dais', 2444, 1856, 143, 144, 62],
  ['dais', 3097, 1895, 146, 133, 62],
  ['stone', 2999, 2293, 221, 77, 45],
  ['stone', 2344, 2288, 214, 76, 43],
  ['tree', 3829, 1388, 106, 98, 382],
  ['tree', 5328, 2149, 108, 102, 359],
  ['sign', 3916, 1556, 109, 29, 126],
  ['sign', 5331, 1639, 107, 37, 126],
  ['bench', 4183, 2309, 210, 72, 46],
  ['stone', 5017, 2284, 196, 69, 42],
  ['water', LAKE.x, LAKE.z, LAKE.w, LAKE.d, 520],
];

export function localTask(s, i) {
  if (lit(s, i))
    return [
      'Kaya is dry.',
      'The crabs are back.',
      'Encore!',
      'In full bloom.',
      'The whole block is here.',
      'A family reunion.',
    ][i];
  const { band, parade, boat } = s;
  const { story } = STREETS[i];
  switch (i) {
    case 0:
      return s.rain ? 'Kaya’s scared of the rain. Call her over and lead her to the lift.' : story;
    case 1:
      if (sleeping(s)) return 'Hock’s crabs are fast asleep. A good meow should do it.';
      return s.catch
        ? count(s.catch) + '/3 back in the blue tub. The rest are still on the loose.'
        : story + ' Hock’s blue tub is empty.';
    case 2:
      if (s.jobs & JOB.dance)
        return band.phase === 'echo'
          ? 'Jump to Mei’s beat. ' + band.beat + '/' + band.tune.length
          : 'The school needs a lion dancer. Mei will show you the steps.';
      return band.phase === 'show'
        ? 'Mei is playing. Watch the drums.'
        : band.phase === 'echo'
          ? 'Your turn. ' + band.beat + ' of ' + band.tune.length + ' beats.'
          : story;
    case 3:
      if (sprinklers(s)) return 'Splash in all three sprinklers. ' + count(s.splashed) + '/3';
      return count(s.bloom) + '/3 beds watered. ' + (s.water ? 'Follow the spray.' : story);
    case 4:
      return s.lights === LIT
        ? parade
          ? 'Lead Kaya past the glowing lanterns. ' + (parade - 1) + '/5'
          : 'All five lanterns are lit. Call the parade at the big lantern!'
        : story + ' ' + count(s.lights) + '/5';
    case 5:
      if (s.jobs & JOB.shy && boat.aboard !== 7)
        return 'Shy pups! Call them over to the boat. ' + count(boat.aboard) + '/3';
      return boat.on
        ? count(boat.aboard) === 3
          ? 'Back to the jetty!'
          : count(boat.aboard) + '/3 pups aboard. Steer over to the others.'
        : story;
  }
}

export function whisper(s, i) {
  switch (i) {
    case 0:
      return 'Meow. Lead Kaya to the lift mat.';
    case 1:
      return sleeping(s) ? 'Meow. Carry them to the tub.' : 'Carry the crabs to the blue tub.';
    case 2:
      return s.jobs & JOB.dance ? 'Gong first. Jump on the drums.' : 'Gong first. Copy Mei’s beat.';
    case 3:
      return sprinklers(s) ? 'Jump in each spray.' : 'Tap first. Yellow flips all three.';
    case 4:
      return s.lights === LIT ? 'Light the lantern. Follow the glow.' : 'Five favours. Five lights.';
    case 5:
      return s.jobs & JOB.shy ? 'Meow near each pup. Dock.' : 'Sail to the pups. Dock.';
  }
}

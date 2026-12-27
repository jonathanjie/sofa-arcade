// Streets have permanent IDs (pins, lanterns, calls) and a physical slot
// which changes per game. Never read an on-screen position as a street ID.
import * as base from './districts.mjs';
import { FIXTURES, onFloor } from './block.mjs';

const movable = [1, 2, 3, 5]; // Keep Kaya's block and the parade as landmarks.
export const LAYOUTS = 24;
const maps = [];
function design(layout) {
  const tiles = base.STREETS.map((d) => d.index);
  const choices = [...movable];
  let code = layout;
  for (const slot of movable) {
    const pick = code % choices.length;
    code = Math.floor(code / choices.length);
    tiles[slot] = choices.splice(pick, 1)[0];
  }
  const streets = base.STREETS.map((place) => {
    const slot = tiles.indexOf(place.index);
    const { x, z } = base.STREETS[slot];
    return { ...place, x, z, slot };
  });
  // Vary the streets inside their bounds. Footprints, NPCs, controller
  // targets, sprites and instruments all pass through this transform.
  const mirrorMarket = layout % 2 === 1;
  const court = Math.floor(layout / 2) % 3;
  const courtyard = [
    [
      [508, 653],
      [920, 654],
      [1332, 653],
    ],
    [
      [920, 498],
      [1315, 772],
      [525, 772],
    ],
    [
      [1308, 530],
      [523, 530],
      [920, 810],
    ],
  ][court];
  const wheels = [
    [
      [599, 540],
      [1233, 540],
      [918, 668],
    ],
    [
      [1238, 572],
      [610, 567],
      [925, 530],
    ],
    [
      [410, 551],
      [1456, 551],
      [945, 655],
    ],
  ][Math.floor(layout / 3) % 3];
  const den = [
    [
      [738, 336],
      [1376, 486],
      [1025, 835],
    ],
    [
      [1240, 824],
      [690, 674],
      [1032, 365],
    ],
    [
      [700, 688],
      [1361, 714],
      [1206, 390],
    ],
  ][Math.floor(layout / 5) % 3];
  function move(p, index) {
    const origin = base.STREETS[index];
    const dest = streets[index];
    let x = p.x - origin.x,
      z = p.z - origin.z;
    if (index === 1 && mirrorMarket) x = base.BLOCK_W - x;
    if (index === 2 || index === 3 || index === 5) {
      const [objects, points] =
        index === 2 ? [base.DRUMS, courtyard] : index === 3 ? [base.VALVES, wheels] : [base.PUPS, den];
      const i = objects.findIndex((q) => p.x === q.x && p.z === q.z);
      if (i !== -1) [x, z] = points[i];
    }
    return { ...p, x: dest.x + x, z: dest.z + z };
  }
  function shift(p) {
    return move(p, base.district(p).index);
  }
  const fixtures = FIXTURES.map(shift);
  return {
    layout,
    tiles,
    shift,
    STREETS: streets,
    FIXTURES: fixtures,
    STOPS: base.STOPS.map(shift),
    district: (p) => streets[tiles[base.district(p).index]],
    onFloor: (x, z, r) => onFloor(x, z, r, fixtures),
    TUB: shift(base.TUB),
    CRABS: base.CRABS.map(shift),
    GONG: shift(base.GONG),
    DRUMS: base.DRUMS.map(shift),
    TAP: shift(base.TAP),
    BEDS: base.BEDS.map(shift),
    VALVES: base.VALVES.map(shift),
    JETTY: shift(base.JETTY),
    BOARD: shift(base.BOARD),
    LAKE: shift(base.LAKE),
    PUPS: base.PUPS.map(shift),
  };
}

// A room transmits a small layout number, never a copy of all the geometry.
// Older single-player saves use the original arrangement (number zero).
export function plan(s) {
  const n = s?.layout;
  const layout = Number.isInteger(n) && n >= 0 && n < LAYOUTS ? n : 0;
  return (maps[layout] ??= design(layout));
}

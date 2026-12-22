import assert from 'node:assert/strict';
import test from 'node:test';
import * as puzzles from '../../../../games/party/bethlehem-dossier/puzzles-new.mjs';
import { ROOFS, SIGNS, YARDS, YARD_SPOTS, behindHouse, sightFrom } from './town.mjs';
import { HOUSES, PALM, PLINTHS, TOWER, TOWN, WELL } from './town-map.mjs';
import { VIEW } from './view.mjs';
import { hidden, within } from './world.mjs';

test('the town reads house digits in the order the host writes them', () => {
  assert.deepEqual([SIGNS, ROOFS, YARDS], [puzzles.SIGNS, puzzles.ROOFS, puzzles.YARDS]);
});

test('rings show through a house only from behind it', () => {
  for (const { x, z } of HOUSES) assert.equal(behindHouse(x, z), false, 'doors face the viewer');
  assert.equal(behindHouse(9.5, 5.2), true, 'just behind a house');
  assert.equal(behindHouse(7, 3.2), false, 'out in the street');
  const { x, z } = TOWN.spawn(0);
  assert.equal(behindHouse(x, z), false, 'where everyone arrives');
});

test('nothing stands between the camera and the jars, cart or goat by a door', () => {
  YARD_SPOTS.forEach(([middle, back], house) => {
    for (const x of [middle - 0.4, middle, middle + 0.4]) for (const z of [back + 0.1, back + 0.5]) {
      for (const [[x0, z0, x1, z1], tall] of [...PLINTHS.map(box => [box, 1.6]), [WELL, 2], [PALM, 2.6], [TOWER, 3.1]]) {
        // The line of sight climbs as it goes, so it passes over anything far enough in front.
        const enters = Math.max(x0 - x, z0 - z, 0);
        assert.ok(enters >= Math.min(x1 - x, z1 - z) || enters * VIEW[1] / VIEW[0] > tall, `house ${house}, ${x}, ${z}`);
      }
    }
  });
});

test('a patrol is drawn seeing exactly as far as the rules let it see', () => {
  for (const [x, z, turn] of [[7, 3.9, 0], [13, 9.6, 2.4], [0.85, 14.9, 1.57], [19, 6.5, -2.2], [12.9, 10.4, 0.6]]) {
    const rays = sightFrom(x, z, turn);
    assert.ok(rays.length <= 48 && rays.every(([angle], n) => Math.abs(angle) <= 0.6982 && (!n || angle >= rays[n - 1][0])));
    for (const [angle, far] of rays) {
      const at = reach => ({ x: x + Math.sin(turn + angle) * reach, z: z + Math.cos(turn + angle) * reach });
      assert.ok(far > 0 && far <= 5);
      assert.equal(hidden({ x, z }, at(far - 0.01), TOWN), false);
      assert.ok(far === 5 || hidden({ x, z }, at(far + 0.01), TOWN) || !within([0, 0, 26, 16], at(far + 0.01)), `${x}, ${z}, ${angle}`);
    }
  }
});

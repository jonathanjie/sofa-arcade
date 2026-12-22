import assert from 'node:assert/strict';
import test from 'node:test';
import * as puzzles from '../../../../games/party/bethlehem-dossier/puzzles-new.mjs';
import { ROOFS, SIGNS, YARDS, behindHouse } from './town.mjs';
import { HOUSES, TOWN } from './town-map.mjs';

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

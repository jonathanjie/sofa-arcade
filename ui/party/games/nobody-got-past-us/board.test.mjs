import test from 'node:test';
import assert from 'node:assert/strict';
import { groupCrew } from './board.mjs';

test('a crowd shares one flag, then the guards who walk away get their names back', () => {
  const guards = Array.from({ length: 16 }, (_, i) => ({ x: 300 + i % 4 * 10, y: 200 + Math.floor(i / 4) * 4, player: { id: i } }));
  assert.deepEqual(groupCrew(guards, 360), [{ x: 315, y: 200, players: guards.map(guard => guard.player) }]);
  guards[0].x += 120;
  guards[1].x += 120;
  const groups = groupCrew(guards, 360);
  assert.deepEqual(groups.map(group => group.players.length), [14, 1, 1]);
  assert.deepEqual(groups.slice(1).map(group => group.players[0].id), [0, 1]);
  assert.deepEqual(groupCrew([], 360), []);
});

test('a line of guards across the scene keeps a separate flag at each end', () => {
  const line = Array.from({ length: 16 }, (_, i) => ({ x: 40 + i * 35, y: 180, player: i }));
  const groups = groupCrew(line, 360);
  assert.ok(groups.length > 1);
  assert.deepEqual(groups.flatMap(group => group.players).sort((a, b) => a - b), line.map(guard => guard.player));
  for (const group of groups) for (const i of group.players) assert.ok(Math.abs(line[i].x - group.x) <= 45);
});

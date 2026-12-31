import assert from 'node:assert/strict';
import test from 'node:test';
import { BEAM, GARDEN, PLACES, houseMap, walk } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';
import { heard, tapTimes } from '../../../ui/party/games/nobody-got-past-us/timeline.mjs';
import { beamHits, beamHome, beamRoute, createBeam, createBells, createGaps, createKnocks, createRopes, createSeal, crosses, fillGaps, gapCount, mirrored, pathCount, patrolCount, sameKnock, sealMatches, solveRopes, stepsApart, SEAL_POSTS } from './puzzles.mjs';
import { wayTo } from './core.mjs';

function seeded(n) {
  let word = n * 7919 + 1;
  return () => { word = Math.imul(word, 48271) % 2147483647; return (word >>> 0) % 2147483647 / 2147483647; };
}
const many = (count, run) => { for (let n = 0; n < count; n++) run(seeded(n), n); };

test('the ropes have exactly one answer, which crosses nothing and misses the rusted rings', () => {
  for (const count of [3, 4, 5]) many(80, random => {
    const ropes = createRopes(random, count);
    assert.equal(solveRopes(ropes).length, 1);
    assert.equal(ropes.rusted.length, 2);
    const used = ropes.answer.flat();
    assert.equal(new Set(used).size, count * 2);
    assert.ok(used.every(ring => !ropes.rusted.includes(ring)));
    assert.deepEqual(ropes.answer.map(pair => stepsApart(...pair, ropes.rings)).sort(), [...ropes.knots].sort());
    for (const [i, one] of ropes.answer.entries()) for (const other of ropes.answer.slice(i + 1)) assert.equal(crosses(one, other), false);
  });
});

test('the four old stones show every corner of the print once, and the stamp is its mirror', () => {
  many(100, random => {
    const { posts, answer } = createSeal(random);
    assert.deepEqual(Object.keys(posts).sort(), [...SEAL_POSTS].sort());
    assert.deepEqual(Object.values(posts).map(({ corner }) => corner).sort(), [0, 1, 2, 3]);
    for (const face of Object.values(posts)) { const cut = mirrored(face); assert.deepEqual({ ...cut, ...answer[cut.corner] }, cut); }
    assert.equal(sealMatches(answer, answer), 4);
    assert.notEqual(sealMatches(Object.values(posts).sort((a, b) => a.corner - b.corner), answer), 4, 'copying without turning it round must fail');
  });
});

test('every bell has a post, and every post its bell', () => {
  for (const players of [1, 5, 9, 16]) many(40, random => {
    const count = pathCount(players);
    const { bells, posts } = createBells(random, count);
    assert.equal(bells.length, count);
    assert.deepEqual([...bells].sort(), Object.values(posts).sort());
  });
});

test('the rocks can always fill the gaps exactly', () => {
  for (const players of [1, 9]) many(80, random => {
    const { needs, rocks } = createGaps(random, gapCount(players));
    const [sizes, wanted] = [rocks.map(rock => rock.size ?? Number(String(rock.id ?? rock).at(-1))), Object.values(needs)];
    const put = fillGaps(sizes, wanted);
    assert.ok(put);
    wanted.forEach((need, gap) => assert.equal(sizes.filter((_, n) => put[n] === gap).reduce((sum, size) => sum + size, 0), need));
  });
});

test('every friend knocks once, and a patrol knocks wrong or with a knock that has been used', () => {
  for (const players of [1, 4, 16]) many(60, random => {
    const { wall, visits } = createKnocks(random, players);
    const friends = visits.filter(({ friend }) => friend !== null);
    assert.deepEqual(friends.map(({ friend }) => friend).sort(), wall.map((_, n) => n));
    assert.equal(visits.length - friends.length, patrolCount(players));
    for (const { friend, groups } of friends) assert.ok(sameKnock(groups, wall[friend]));
    visits.forEach(({ friend, groups }, n) => {
      const known = wall.findIndex(knock => sameKnock(knock, groups));
      const used = visits.slice(0, n).some(visit => visit.friend === known);
      assert.equal(friend !== null, known >= 0 && !used);
    });
    wall.forEach((knock, n) => assert.ok(wall.every((other, m) => n === m || !sameKnock(knock, other))));
    assert.deepEqual(friends.at(-1), visits.at(-1), 'the last to come is a friend');
  });
});

test('the first knock and the stolen rhythm change across nights without creating an ambiguous caller', () => {
  const first = new Set(), copied = new Set();
  many(150, random => {
    const { wall, visits } = createKnocks(random, 16);
    first.add(visits[0].friend === null ? 'patrol' : 'friend');
    const heard = [];
    for (const [i, { friend, groups }] of visits.entries()) {
      if (friend !== null) { heard.push(groups); continue; }
      assert.notEqual(visits[i + 1].friend, null);
      const known = heard.findIndex(other => sameKnock(other, groups));
      if (known >= 0) {
        copied.add(known);
        continue;
      }
      assert.ok(!wall.some(other => sameKnock(other, groups)));
      assert.ok(visits.slice(i + 1).some(other => other.friend !== null
        && other.groups.filter((n, j) => n !== groups[j]).length === 1));
    }
  });
  assert.equal(first.size, 2);
  assert.deepEqual(copied, new Set([0, 1, 2]));
});

test('a knock is heard one tap at a time', () => {
  assert.deepEqual(heard([2, 1, 3], 0), [0, 0, 0]);
  assert.deepEqual(heard([2, 1, 3], tapTimes([2, 1, 3])[1][0]), [2, 1, 0]);
  assert.deepEqual(heard([2, 1, 3], 6_000), [2, 1, 3]);
});

test('the beam always has a way to the street door, by two people or by one with Tirzah at either end', () => {
  const reach = (BEAM.length - 1) / 2;
  many(20, random => {
    const { room, beam } = createBeam(random, 2);
    assert.equal(beamHits(beam, room), false);
    assert.equal(beamHome(beam), false);
    assert.ok(beamRoute(beam, room).length > 8);
  });
  many(12, random => {
    const { room, beam } = createBeam(random, 1);
    for (const hinge of [reach, -reach]) assert.ok(beamRoute(beam, room, undefined, hinge));
  });
});

test('every place can be walked to, with a rock in hand too', () => {
  const visit = (map, start) => {
    for (const station of map.stations) {
      const route = wayTo(map, start, station);
      assert.ok(route, `no way to ${station.id}`);
      const [x, z] = route.at(-1);
      assert.ok(Math.hypot(x - station.x, z - station.z) <= (station.r ?? 1.2), `${station.id} is out of reach`);
    }
  };
  for (let n = 0; n < 16; n++) {
    visit(GARDEN, GARDEN.spawn(n));
    const map = houseMap(createBeam(seeded(n), 2).room);
    visit(map, map.spawn(n));
  }
  assert.equal(Object.keys(PLACES).length, 5);
});

test('nobody walks through a wall or off the map', () => {
  for (const map of [GARDEN, houseMap(createBeam(seeded(3), 2).room)]) many(20, random => {
    let at = map.spawn(0);
    for (let n = 0; n < 400; n++) {
      const turn = random() * 7;
      // The host steps 50 ms at a time, and a phone never more than 100.
      at = { ...at, ...walk(at, { x: Math.cos(turn), y: Math.sin(turn) }, 0.05 * (1 + (n % 2)), map, null) };
      assert.ok(at.x > 0 && at.z > 0 && at.x < map.size[0] && at.z < map.size[1]);
      assert.ok(map.solids.every(([x0, z0, x1, z1]) => !(at.x > x0 && at.x < x1 && at.z > z0 && at.z < z1)), `inside something at ${at.x}, ${at.z}`);
    }
  });
});

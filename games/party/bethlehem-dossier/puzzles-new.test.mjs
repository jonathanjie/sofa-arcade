import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { FLOOR, cellAt, cellSpot, floorEdge, floorStep } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { SOLDIERS, createMarch, createStar, skyOf } from './puzzles.mjs';
import {
  BEATS, HOMES, ROOFS, SHAFT_TOP, SIGNS, STREET_MARKS, YARDS, createCase, createFloor, createKnocks, createMould, createShaft, edgeOf, factFits, mouldHolds, shaftStep, streetOf,
} from './puzzles-new.mjs';

const SEEDS = 150;
function seeded(n) {
  let word = n * 7919 + 1;
  return () => { word = Math.imul(word, 48271) % 2147483647; return (word >>> 0) % 2147483647 / 2147483647; };
}
/** Check one puzzle for each seed. None may keep a game waiting, even on a slow, busy machine. */
function each(make, check, slowest = 400) {
  for (let n = 0; n < SEEDS; n++) {
    const start = performance.now();
    const puzzle = make(seeded(n), n);
    assert.ok(performance.now() - start < slowest, `seed ${n} took ${Math.round(performance.now() - start)} ms`);
    assert.deepEqual(make(seeded(n), n), puzzle, 'the same seed makes the same puzzle');
    check(puzzle, n);
  }
}

test('four reports leave one house, and every report is needed', () => {
  let sure = 0;
  each((random, n) => createCase(random, n % 2 ? 2 : 3), ({ homes, home, street, sign, counts, facts }, n) => {
    for (const [kind, values] of [['sign', SIGNS], ['roof', ROOFS], ['yard', YARDS]]) {
      for (const value of values) assert.equal(homes.filter(house => house[kind] === value).length, 4, `four of ${value}`);
    }
    assert.equal(new Set(homes.map((house, i) => JSON.stringify([streetOf(i), house]))).size, 12, 'no two houses match');
    assert.ok(HOMES.includes(home));
    assert.deepEqual([streetOf(home), homes[home].sign], [street, sign]);
    assert.deepEqual(facts.map(([kind]) => kind), ['roof', 'yard']);
    sure += facts.filter(([, , is]) => is).length;
    const left = skip => homes.map((_, i) => i).filter(i => (skip === 0 || streetOf(i) === street) && (skip === 1 || homes[i].sign === sign)
      && facts.every((fact, f) => skip === f + 2 || factFits(homes[i], fact)));
    assert.deepEqual(left(), [home]);
    for (let skip = 0; skip < 4; skip++) assert.ok(left(skip).length > 1, `report ${skip} is needed`);
    assert.equal(homes.filter((house, i) => streetOf(i) === street && house.sign === sign).length, 3);
    const numbers = SOLDIERS.map(kind => counts[kind]);
    assert.equal(new Set(numbers).size, 3);
    const [least, most] = n % 2 ? [3, 6] : [4, 9];
    assert.ok(numbers.every(number => number >= least && number <= most), String(numbers));
  });
  assert.ok(sure > SEEDS / 5 && sure < SEEDS / 2, `${sure} facts say what the house has`);
});

test('the last gold star names the street, and the march matches the counts', () => {
  each(random => {
    const about = createCase(random);
    return { about, star: createStar(random, { rounds: 2, mark: STREET_MARKS[about.street] }), march: createMarch(random, about.counts) };
  }, ({ about, star, march }) => {
    assert.equal(star.skies.length, 2);
    star.skies.forEach((sky, i) => {
      assert.notEqual(sky.notch, i ? star.skies[i - 1].notch : star.n, 'each star needs a turn');
      const seen = skyOf(star, sky);
      assert.equal(new Set(seen.map(({ beast }) => beast)).size, 3);
      const answers = [...Array(12).keys()].filter(notch => seen.every(({ beast, mark }) => star.rim[(star.ring.indexOf(beast) + notch) % 12] === mark));
      assert.deepEqual(answers, [sky.notch]);
    });
    const gold = skyOf(star, star.skies.at(-1)).filter(each => each.gold);
    assert.deepEqual(gold.map(({ mark }) => mark), [STREET_MARKS[about.street]]);
    const passed = Object.fromEntries(SOLDIERS.map(kind => [kind, 0]));
    for (const [kind] of march.passing.gate) passed[['spear', 'torch'][kind]]++;
    passed.horse = march.passing.road.length;
    assert.deepEqual(passed, about.counts);
    assert.deepEqual(march.marks.map(mark => about.counts[mark]), march.counts);
  });
});

test('no knock can be mistaken for another', () => {
  each(createKnocks, knocks => {
    assert.deepEqual(Object.keys(knocks), SIGNS);
    const beats = Object.values(knocks).map(n => [...n.toString(2).padStart(BEATS, '0')]);
    for (const [i, pattern] of beats.entries()) {
      assert.equal(pattern.length, BEATS);
      assert.ok([2, 3].includes(pattern.filter(beat => beat === '1').length));
      for (const other of beats.slice(0, i)) assert.ok(pattern.filter((beat, n) => beat !== other[n]).length >= 2);
    }
  });
});

/** Lay every thread every way, with none of the generator's shortcuts. */
function floorLayouts(pegs) {
  const near = n => [n - 5, n + 5, ...(n % 5 ? [n - 1] : []), ...(n % 5 < 4 ? [n + 1] : [])].filter(next => next >= 0 && next < 25);
  const taken = new Set(pegs);
  const lines = [[pegs[0]], [pegs[2]], [pegs[4]]];
  const full = [];
  let joined = 0;
  (function walk(line) {
    for (const next of near(lines[line].at(-1))) {
      if (next === pegs[line * 2 + 1]) {
        if (line < 2) { walk(line + 1); continue; }
        joined++;
        if (taken.size === 25) full.push(lines.map((each, n) => [...each, pegs[n * 2 + 1]]));
      } else if (!taken.has(next)) {
        taken.add(next);
        lines[line].push(next);
        walk(line);
        lines[line].pop();
        taken.delete(next);
      }
    }
  }(0));
  return { full, joined };
}

test('one way to lay the mosaic leaves no tile bare', () => {
  each(createFloor, ({ pegs, lines, answer }, n) => {
    const cells = [...pegs].map(letter => letter.charCodeAt(0) - 97);
    assert.equal(new Set(cells).size, 6);
    assert.ok(!cells.includes(4), 'the lamp keeps its button');
    assert.deepEqual(lines, ['', '', '']);
    assert.equal(new Set(answer.join('')).size, 25);
    if (n % 6) return; // Trying every layout takes a while.
    const { full, joined } = floorLayouts(cells);
    assert.deepEqual(full.map(layout => layout.map(line => line.map(cell => String.fromCharCode(97 + cell)).join(''))), [answer]);
    assert.ok(joined > 1, 'the pegs can also be joined with tiles left bare');
  });
});

test('one route leads down the well, past two ledges', () => {
  each(createShaft, ({ cells, hook, key, route, ledges }) => {
    assert.match(cells, /^[0-9a-f]{49}$/);
    assert.equal(hook, SHAFT_TOP);
    assert.ok(key >= 42);
    // The shortest way, found from scratch.
    const steps = new Map([[hook, 0]]);
    let walls = 0;
    for (const cell of steps.keys()) for (const [axis, by] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
      const next = shaftStep(cells, cell, axis, by);
      if (next === null) { walls++; continue; }
      assert.ok(next >= 0 && next < 49 && (axis || Math.floor(next / 7) === Math.floor(cell / 7)), 'no way out of the shaft');
      assert.equal(shaftStep(cells, next, axis, -by), cell, 'every opening works both ways');
      if (!steps.has(next)) steps.set(next, steps.get(cell) + 1);
    }
    assert.equal(steps.size, 49);
    assert.equal(4 * 49 - walls, 2 * 48, 'no loops, so there is one route to each cell');
    assert.equal(steps.get(key), route.length - 1);
    assert.ok(steps.get(key) >= 16 && steps.get(key) <= 24);
    assert.ok(route.indexOf(ledges[0]) > 0 && route.indexOf(ledges[0]) < route.indexOf(ledges[1]) && ledges[1] !== key);
  });
});

test('six shards make one mould, and two are lying', () => {
  each(createMould, ({ shards, answer }) => {
    assert.equal(shards.length, 8);
    for (const shard of shards) assert.match(shard, /^[0A-Ca-c]{4}$/);
    assert.ok(mouldHolds(shards, answer));
    assert.ok(mouldHolds(shards, answer.toReversed().map(([n, turn]) => [n, (turn + 2) % 4])), 'half round, it is the same mould');
    assert.ok(!mouldHolds(shards, answer.with(2, null)));
    // Fill the tray backwards, matching raw letters, and count what works.
    const pair = (a, b) => a.charCodeAt(0) - b.charCodeAt(0) === 32 || b.charCodeAt(0) - a.charCodeAt(0) === 32;
    let found = 0;
    (function fill(cell, laid) {
      if (cell < 0) { found++; return; }
      for (let n = 0; n < 8; n++) if (!laid.some(piece => piece?.n === n)) for (let turn = 0; turn < 4; turn++) {
        const [north, east, south, west] = [0, 1, 2, 3].map(side => edgeOf(shards[n], turn, side));
        const [right, under] = [cell % 3 < 2 && laid[cell + 1], cell < 3 && laid[cell + 3]];
        if ((cell > 2) !== (south === '0') || (cell < 3) !== (north === '0') || (cell % 3 === 2) !== (east === '0') || (cell % 3 === 0) !== (west === '0')) continue;
        if ((right && !pair(east, right.west)) || (under && !pair(south, under.north))) continue;
        fill(cell - 1, laid.with(cell, { n, north, west }));
      }
    }(5, Array(6).fill(null)));
    assert.equal(found, 2, 'one mould, and the same mould turned half round');
  });
  assert.equal(edgeOf('A000', 1, 1), 'A', 'one turn takes north to east');
});

test('a thread is walked the same way on a phone and on the host', () => {
  for (let cell = 0; cell < 25; cell++) {
    const { x, z } = cellSpot(cell);
    assert.equal(cellAt(x, z), cell);
    assert.ok(floorEdge(x, z) < 0);
  }
  assert.equal(cellAt((cellSpot(0).x + cellSpot(1).x) / 2, (cellSpot(0).z + cellSpot(1).z) / 2), null, 'between two tiles');
  assert.equal(cellAt(FLOOR.x + 3, FLOOR.z + 3), null);
  assert.ok(floorEdge(FLOOR.x + 3, FLOOR.z) > 0);
  // Right on the stick goes along the row, and down goes to the next one.
  const go = (from, stick, ms, slice) => { let at = from; for (let t = 0; t < ms; t += slice) at = floorStep(at, stick, slice / 1000); return at; };
  assert.equal(cellAt(...Object.values(go(cellSpot(12), { x: 1, y: 0 }, 400, 16))), 13);
  assert.equal(cellAt(...Object.values(go(cellSpot(12), { x: 0, y: 1 }, 400, 16))), 17);
  each(random => Array.from({ length: 12 }, () => ({ x: random() * 2 - 1, y: random() * 2 - 1, ms: 400 * (1 + Math.floor(random() * 2)) })), moves => {
    let [host, phone] = [cellSpot(12), cellSpot(12)];
    for (const { ms, ...stick } of moves) {
      host = go(host, stick, ms, 50);
      phone = go(phone, stick, ms, 16);
      assert.ok(Math.hypot(host.x - phone.x, host.z - phone.z) < 1e-6);
    }
  });
});

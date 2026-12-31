import assert from 'node:assert/strict';
import test from 'node:test';
import { HOUSES, NODES, STREETS, TOWN } from '../../../ui/party/games/bethlehem-dossier/town-map.mjs';
import { SHEPHERDS, TALES, factText, storyPage } from '../../../ui/party/games/bethlehem-dossier/copy.mjs';
import { within } from '../../../ui/party/games/bethlehem-dossier/world.mjs';
import { HINT_AT, LATE_MS, canSee, near, stationOf } from './core.mjs';
import { EYES, ROADS, inLight } from './part3.mjs';
import { FULL_HINT, HINTS } from './hints.mjs';
import { HOMES, streetOf } from './puzzles-new.mjs';
import { bethlehemDossier as game, finishPart, startPart } from './rules.mjs';
import { clear, foresee, plan, playTown, suspects } from './walkers.mjs';

const roster = count => Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `Clerk ${i + 1}`, look: i }));
/** Straight into Bethlehem, with Herod's order already printed. */
const start = (count = 1, seed = 'town') => {
  const state = { ...game.createRound(roster(count), seed), stage: 'play', told: TALES.length };
  const { street, sign, counts } = state.case;
  state.report = { street, sign, counts, who: [[], [], []], pulled: [] };
  startPart(state, 3);
  return state;
};
/** The same without patrols or the first safe seconds, so a test can look at one rule. */
const quiet = (count, seed) => {
  const state = start(count, seed);
  state.p3.patrols = [];
  for (const player of state.players) player.freeMs = 0;
  return state;
};
/** One patrol, standing where a test wants it until something calls it. */
const post = (state, kind, x, z, dir = 0) => {
  const patrol = { kind, x, z, dir, next: 0, route: [], call: { x: x + Math.sin(dir), z: z + Math.cos(dir), bell: true, ms: -1e9 } };
  state.p3.patrols = [...state.p3.patrols.filter(other => other.kind !== kind), patrol];
  return state;
};
/** The same, but free to hear things. */
const listen = (state, kind, x, z) => { Object.assign(post(state, kind, x, z).p3.patrols.at(-1).call, { bell: false }); return state; };
const phone = (state, id = 'p1') => game.projectForPhone(state, id);
const tv = state => game.projectForTv(state);
const patrolOf = (state, kind) => state.p3.patrols.find(patrol => patrol.kind === kind);
const send = (state, playerId, input) => {
  const clean = game.normalizeInput(input);
  assert.ok(clean, JSON.stringify(input));
  return game.step(state, [{ playerId, input: clean }], 50);
};
const idle = (state, ms) => { for (let t = 0; t < ms; t += 50) state = game.step(state, [], 50); return state; };
const put = (state, x, z, n = 0) => { Object.assign(state.players[n], { x, z }); return state; };
const act = (state, id, n = 0) => { const { x, z } = stationOf(id); return send(put(state, x, z, n), `p${n + 1}`, { kind: 'act' }); };
const carry = (state, id, n = 0) => { state.floor = state.floor.filter(item => item.id !== id); state.players[n].item = id; return state; };
/** Hold the stick towards a point of the map for a while. */
const push = (state, dx, dz, speed, ms, id = 'p1') => {
  for (let t = 0; t < ms; t += 50) state = send(state, id, { kind: 'move', x: (dx - dz) * Math.SQRT1_2 * speed, y: (dx + dz) * Math.SQRT1_2 * speed });
  return state;
};
const leave = (state, ...ids) => game.step(state, [], 50, { departures: ids.map(playerId => ({ playerId, reason: 'expired' })) });
const join = (state, id) => game.addPlayer(state, { id, name: id, look: 15 });
/** Whoever holds the TV asks for the next page, or skips the rest of the comic. */
const remote = (state, skip = false) => game.step(state, [{ host: true, playerId: null, input: { kind: 'page', n: state.turn, skip } }], 50);
/** Turn the story page that is showing. */
const turn = state => { assert.equal(state.stage, 'story'); return remote(idle(state, 1_000)); };
const saved = state => JSON.parse(JSON.stringify(state));
const lambsOut = state => state.floor.filter(({ id }) => id.startsWith('lamb')).length;

/** The family wakes, and the first clerk holds the lantern at their door. */
const found = (count, seed) => {
  let s = quiet(count, seed);
  const { home, homes } = s.case;
  s = act(s, `house${home}`);
  s = send(s, 'p1', { kind: 'knock', n: s.p3.knocks[homes[home].sign] });
  assert.deepEqual([s.stage, s.page, s.phase], ['story', 'name', 'lead']);
  assert.deepEqual(s.pages, ['dream', 'found']);
  return remote(s, true);
};
/** The same with the family standing somewhere else. */
const standing = (x, z, count = 1) => {
  const s = found(count);
  Object.assign(s.p3.family, { x, z, trail: null, shelter: s.case.home, stillMs: 1_000 });
  return s;
};

/* ---------- The map ---------- */

test('every house needs two torches out, and only the four roads open', () => {
  /** Everywhere the family can walk to from the arch, on a fine grid. */
  const walkable = out => {
    const torches = Array.from({ length: 6 }, (_, n) => ({ outAt: out.includes(n) ? 0 : null }));
    const key = (i, j) => i * 100 + j;
    const seen = new Set([key(2, 60)]);
    const queue = [[2, 60]];
    while (queue.length) {
      const [i, j] = queue.pop();
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const at = { x: a / 4, z: b / 4 };
        if (seen.has(key(a, b)) || !clear(at.x, at.z) || inLight({ torches }, at)) continue;
        seen.add(key(a, b));
        queue.push([a, b]);
      }
    }
    return HOMES.filter(home => { const { x, z } = HOUSES[home]; return [...seen].some(spot => Math.hypot(Math.floor(spot / 100) / 4 - x, spot % 100 / 4 - z) < 0.3); });
  };
  assert.deepEqual(walkable([]), []);
  for (let a = 0; a < 6; a++) {
    assert.deepEqual(walkable([a]), [], `torch ${a} alone`);
    for (let b = a + 1; b < 6; b++) assert.deepEqual(walkable([a, b]), ROADS.some(road => road.includes(a) && road.includes(b)) ? HOMES : [], `torches ${a} and ${b}`);
  }
});

test('the family can reach the Egypt road from every house, past two patrols or three, early and late', () => {
  let solved = 0;
  let tried = 0;
  for (const count of [1, 3]) for (const elapsedMs of [0, LATE_MS]) {
    const patrols = foresee(Object.assign(start(count), { elapsedMs }), 80_000);
    for (const home of HOMES) for (const from of [0, 11_000, 23_000]) {
      const times = ROADS.map(road => {
        const torches = Array.from({ length: 6 }, (_, n) => ({ outAt: road.includes(n) ? 0 : null }));
        const moves = plan(HOUSES[home], at => within(TOWN.exit, at), {
          speed: 1.8 / 4.4, shun: at => inLight({ torches }, at), eyes: { ...EYES, close: 1.2 }, doorway: true, patrols: patrols.slice(from / 50, from / 50 + 1_140),
        });
        return moves ? moves.length / 4 : Infinity;
      });
      tried += times.length;
      solved += times.filter(Number.isFinite).length;
      assert.ok(Math.min(...times) <= 30, `house ${home} with ${count} at ${elapsedMs} and ${from}: ${times}`);
    }
  }
  // Now and then the soldiers shut one road for a while, but never all four.
  assert.ok(solved >= tried * 0.97, `${solved} of ${tried}`);
});

/* ---------- Whole games, on foot ---------- */

test('the last hour of the night is still fair to every group', () => {
  for (const [count, seed] of [[1, 'seed7'], [1, 'seed23'], [2, 'seed8'], [4, 'seed7'], [8, 'seed16'], [16, 'seed7']]) {
    const first = start(count, seed);
    first.elapsedMs = LATE_MS * 3;
    const { state, log } = playTown(first);
    assert.deepEqual([state.stage, state.page, state.won], ['story', 'egypt', true], `${count} ${seed}: ${log.map(([ms, text]) => `${Math.round(ms / 1000)} ${text}`).join(' | ')}`);
  }
});

for (const [count, seeds] of [[1, ['seed7', 'seed11', 'seed23', 'seed43']], [2, ['seed8']], [3, ['seed7', 'seed16']], [8, ['seed7']], [16, ['seed7']]]) {
  test(`${count} can walk through Bethlehem with every patrol about`, () => {
    for (const seed of seeds) {
      const first = start(count, seed);
      const { state, log } = playTown(first);
      const told = `${seed}: ${log.map(([ms, text]) => `${Math.round(ms / 1000)} ${text}`).join(' | ')}`;
      assert.deepEqual([state.stage, state.page, state.won], ['story', 'egypt', true], told);
      assert.equal(state.players.reduce((sum, { lambs }) => sum + lambs, 0), first.p3.folds.reduce((sum, { need }) => sum + need, 0));
      assert.equal(state.players.reduce((sum, { led }) => sum + led, 0), 1);
      assert.ok(state.players.reduce((sum, { torches }) => sum + torches, 0) >= 2);
    }
  });
}

/* ---------- Patrols ---------- */

test('a noise calls the nearest patrol, which hurries, looks round and goes back to its rounds', () => {
  const corner = ({ x, z }) => NODES.some(node => Math.hypot(node[0] - x, node[1] - z) < 0.01);
  let s = quiet(3);
  s = listen(listen(s, 'spear', 13, 3.9), 'horse', 25, 14.9);
  s = carry(put(s, 7.4, 4.4), 'lamb0');
  s.floor = [];
  s = push(s, 0, 1, 1, 400);
  assert.equal(s.news.source, 'lamb');
  const tv = game.projectForTv(s);
  const { x, z } = tv.players[0];
  assert.deepEqual(tv.news.spot, { x, z });
  assert.equal(game.projectForPhone(s, 'p1').news, undefined);
  assert.match(s.news.text, /Clerk 1 startled a lamb/);
  assert.ok(patrolOf(s, 'spear').call.ms === 0 && patrolOf(s, 'horse').call.ms < 0, 'only the nearest comes');
  s = put(s, 7, 1.1);
  s.players[0].at = 'hay0';
  s = idle(s, 2_250);
  const spear = patrolOf(s, 'spear');
  assert.ok(spear.x < 9.3 && spear.x > 8.9, `Responding spear at ${spear.x} after turning and hurrying towards the lamb`);
  s = idle(s, 1_150);
  const turns = [];
  for (let t = 0; t < 3_800; t += 50) { s = game.step(s, [], 50); turns.push(patrolOf(s, 'spear').dir); assert.ok(corner(patrolOf(s, 'spear'))); }
  assert.ok(Math.max(...turns) - Math.min(...turns) > Math.PI / 2, 'it looks both ways');
  s = idle(s, 1_000);
  assert.equal(patrolOf(s, 'spear').call, null);

  // Called again and again, patrols never leave the streets, and always come home.
  const loop = ({ x, z }) => (Math.abs(z - 3.9) < 0.01 || Math.abs(z - 9.6) < 0.01 ? x > 6.99 && x < 19.01 : (Math.abs(x - 7) < 0.01 || Math.abs(x - 19) < 0.01) && z > 3.89 && z < 9.61);
  s = start(3);
  s.players.forEach((player, n) => Object.assign(player, { at: `hay${n}`, x: stationOf(`hay${n}`).x, z: 1.1 }));
  for (let n = 0; n < 40; n++) {
    const target = HOUSES[n * 7 % 12];
    s.p3.bells[n % 2] = { count: 12, lastAt: -1e6, restUntil: 0 };
    if (n % 3 === 0) Object.assign(s.p3.patrols[n % 2], { call: null, route: [], ...(n % 2 ? { x: 13, z: 14.9 } : { x: 7, z: 9.6 }), next: n % 2 ? 0 : 3 });
    Object.assign(s.p3, { doorsUntil: 0 });
    Object.assign(s.players[2], { at: target.id });
    s = send(s, 'p3', { kind: 'knock', n: 0 });
    for (let t = 0; t < 1_500 + n * 137; t += 50) {
      s = game.step(s, [], 50);
      for (const { x, z, kind } of s.p3.patrols) assert.ok(STREETS.some(street => Math.abs(street.z - z) < 0.01) || [0.85, 7, 13, 19, 25].some(lane => Math.abs(lane - x) < 0.01), `${kind} at ${x}, ${z}`);
    }
  }
  s.players[2].at = 'hay2';
  s = idle(s, 40_000);
  assert.ok(loop(patrolOf(s, 'spear')), JSON.stringify(patrolOf(s, 'spear')));
});

test('town catches scale with the current crew and a departure can shorten a freeze', () => {
  for (const [count, seconds] of [[1, 5], [2, 7], [3, 9], [4, 11], [5, 13], [6, 15], [16, 15]]) {
    let s = put(post(quiet(count), 'spear', 7, 3.9, Math.PI / 2), 10, 3.9);
    for (let i = 0; i < 20 && !s.players[0].stunMs; i++) s = idle(s, 50);
    assert.equal(phone(s).you.stun, seconds * 1000);
    if (count === 3) assert.ok(phone(leave(s, 'p3')).you.stun <= 7_000);
  }
});

test('patrols catch clerks they see, but not behind a house or in the hay', () => {
  let s = post(quiet(4), 'spear', 7, 3.9, Math.PI / 2);
  // In plain view, behind a house, in the hay, and just behind the soldiers.
  put(put(put(put(s, 10, 3.9), 9, 9.6, 1), 5.4, 2.75, 2), 6.4, 3.9, 3);
  s.players[2].at = 'hay2';
  s = idle(carry(s, 'lamb0'), 500);
  assert.deepEqual(s.players.map(({ caught }) => caught), [1, 0, 0, 1]);
  assert.deepEqual([s.stage, s.players[0].stunMs > 10_800, s.players[0].item], ['play', true, null]);
  assert.ok(s.floor.some(({ id, x }) => id === 'lamb0' && x === 10), 'the lamb is let go at their feet');
  assert.match(s.news.text, /A patrol caught Clerk/);
});

test('horses ride for three or more, and everyone starts with twenty safe seconds', () => {
  for (const [count, kinds] of [[1, ['spear', 'torch']], [2, ['spear', 'torch']], [3, ['spear', 'torch', 'horse']]]) assert.deepEqual(start(count).p3.patrols.map(({ kind }) => kind), kinds);
  assert.equal(leave(start(3), 'p3').p3.patrols.length, 3);
  let s = post(start(1), 'spear', 25, 3.9, -Math.PI / 2);
  s = idle(put(s, 23, 3.9), 19_900);
  assert.equal(s.players[0].caught, 0);
  assert.equal(idle(s, 700).players[0].caught, 1);
  // Someone still reading Herod's order has not been seen when their safety ends.
  for (const count of [1, 3, 8, 16]) assert.ok(idle(start(count), 22_000).players.every(player => !player.caught && !player.seenMs), `${count} clerks`);
});

test('no patrol on its own round sees either ladder', () => {
  // One lap of the longest round, with every patrol about.
  for (const patrols of foresee(start(3), 40_000)) for (const patrol of patrols) {
    for (const id of ['ladder0', 'ladder1']) assert.ok(!canSee(patrol, stationOf(id), TOWN, EYES), `${patrol.kind} at ${patrol.x}, ${patrol.z} sees ${id}`);
  }
});

/* ---------- Lambs and shepherds ---------- */

test('half a stick keeps a lamb quiet, and a full stride calls a patrol every four seconds', () => {
  let s = carry(put(quiet(1), 3, 14.9), 'lamb0');
  s = push(s, 1, 0, 0.59, 3_000);
  assert.equal(s.news.kind, 'start', 'nothing heard');
  assert.ok(s.players[0].x > 10, 'and yet it is quick enough');
  s = push(s, -1, 0, 1, 350);
  assert.notEqual(s.news.kind, 'noise');
  // A pause lets the lamb settle.
  s = push(push(s, -1, 0, 0.5, 50), -1, 0, 1, 350);
  assert.notEqual(s.news.kind, 'noise');
  s = push(s, -1, 0, 1, 50);
  assert.equal(s.news.kind, 'noise');
  const { n } = s.news;
  s = push(s, 1, 0, 1, 3_950);
  assert.equal(s.news.n, n);
  assert.equal(push(s, -1, 0, 1, 50).news.n, n + 1);
  // Nobody hears a clerk with empty hands.
  s = quiet(1);
  assert.notEqual(push(put(s, 3, 14.9), 1, 0, 1, 2_000).news.kind, 'noise');
});

test('each shepherd wants his share, then tells everyone what he knows', () => {
  for (const [count, need] of [[1, 1], [2, 1], [3, 2], [5, 2], [6, 3], [9, 3], [10, 4], [16, 4]]) {
    const s = start(count);
    assert.deepEqual([phone(s).lambs, lambsOut(s)], [[0, need, 0, need], need * 2], `${count} clerks`);
  }
  let s = quiet(3);
  const { facts } = s.case;
  assert.deepEqual(phone(put(s, 1, 1.2)).prompt, { label: 'He has lost his lambs', busy: true, id: 'foldW' });
  assert.equal(act(s, 'foldW').players[0].at, null);
  for (const id of ['foldW', 'foldE']) {
    const { x, z } = stationOf(id);
    assert.deepEqual(phone(carry(put(structuredClone(s), x, z), 'lamb0')).prompt, { label: 'Hand over the lamb', id });
  }
  assert.deepEqual(phone(s).marks, []);
  s = put(carry(s, 'lamb0'), 1, 1.2);
  assert.deepEqual(phone(s).prompt, { label: 'Hand over the lamb', id: 'foldW' });
  s = act(s, 'foldE');
  assert.deepEqual([phone(s).lambs, s.players[0].item, s.players[0].at, s.players[0].lambs, phone(s).marks], [[0, 2, 1, 2], null, null, 1, []]);
  s = act(carry(s, 'lamb1'), 'foldE');
  assert.deepEqual([phone(s).marks, s.news.kind], [[facts[1]], 'clue']);
  assert.ok(s.news.text.includes(factText(facts[1])));
  assert.ok(!phone(s).places.includes('foldE') && phone(s).places.includes('foldW'));
  assert.equal(phone(carry(put(s, 18, 9.6), 'lamb2')).aim, 'foldW', 'he has enough');
  s = act(act(s, 'foldW'), 'foldW', 1);
  s = act(carry(s, 'lamb3', 1), 'foldW', 1);
  assert.deepEqual([tv(s).marks, lambsOut(s)], [facts, 0]);
  assert.deepEqual(suspects(phone(s)), [s.case.home], 'the order and both shepherds leave one house');

  assert.equal(factText(['roof', 'dome', 0]), 'Their roof is not a dome.');
  assert.equal(factText(['yard', 'goat', 1]), 'There’s a goat in the yard.');
});

test('each happy shepherd tells more of the night Jesus was born, and nobody goes without', () => {
  let s = Object.assign(quiet(1), { told: 0 });
  s = act(carry(s, 'lamb0'), 'foldE');
  assert.deepEqual([s.stage, s.page, s.pages], ['story', 'angel', ['born', 'army']]);
  assert.ok(s.news.text.includes(factText(s.case.facts[1])));
  s = act(carry(turn(turn(turn(s))), 'lamb1'), 'foldW');
  assert.deepEqual([s.stage, s.page, s.pages], ['story', 'trough', []]);
  assert.equal(turn(s).stage, 'play');
  // The angel warned Joseph before anyone knocked. Whoever needed no shepherd hears the tales once the family is away.
  for (let told = 0; told <= TALES.length; told++) {
    s = Object.assign(quiet(1), { told });
    const { home, homes } = s.case;
    s = send(act(s, `house${home}`), 'p1', { kind: 'knock', n: s.p3.knocks[homes[home].sign] });
    assert.deepEqual([s.page, ...s.pages], ['name', 'dream', 'found']);
    s = remote(s, true);
    assert.equal(s.stage, 'play');
    finishPart(s);
    assert.deepEqual([s.page, ...s.pages], ['egypt', ...TALES.slice(told).flat()]);
    assert.equal(remote(s, true).stage, 'burn');
  }
  // A shepherd's word may come because somebody left. If a page is up already, his tale waits for the end.
  s = Object.assign(quiet(3), { told: 0 });
  s = leave(act(carry(s, 'lamb0'), 'foldW'), 'p3');
  assert.deepEqual([s.stage, s.page, s.told, s.p3.folds[0]], ['story', 'angel', 1, { got: 1, need: 1 }]);
  s = Object.assign(quiet(3), { told: 0 });
  s = act(carry(act(carry(s, 'lamb0'), 'foldW'), 'lamb1'), 'foldE');
  s = leave(s, 'p3');
  assert.deepEqual([[s.page, ...s.pages], s.told, tv(s).marks.length], [TALES[0], 1, 2]);
  assert.deepEqual(s.tellers, [0, 1], 'the deferred memory keeps the second shepherd');
});

test('each shepherd remembers his own flock and speaks in the order the clerks visit', () => {
  for (const order of [[1, 0], [0, 1]]) {
    let s = Object.assign(quiet(16), { told: 0 });
    for (const n of order) {
      const fold = ['foldW', 'foldE'][n];
      const greetings = new Set();
      for (let i = 0; i < 4; i++) {
        s = act(carry(s, `lamb${4 * n + i}`), fold);
        assert.ok(s.news.text.startsWith(SHEPHERDS[n]));
        if (i < 3) {
          assert.equal(s.stage, 'play');
          assert.ok(s.news.text && !s.news.text.includes('undefined'));
          greetings.add(s.news.text);
        }
      }
      assert.equal(greetings.size, 3);
      assert.ok(s.news.text.includes(factText(s.case.facts[n])));
      s = remote(saved(s), true);
    }
    assert.deepEqual(tv(s).marks, s.case.facts);
    for (const snapshot of [tv(s), phone(s)]) {
      assert.deepEqual(snapshot.tellers, order);
      TALES.forEach((pages, i) => {
        for (const key of pages) assert.ok(storyPage(key, snapshot).text.includes(SHEPHERDS[order[i]]));
      });
    }
  }
});

/* ---------- The knock ---------- */

test('only the hills show the knocks, and a wrong one shuts every door for half a minute', () => {
  let s = listen(quiet(2, 'knock'), 'spear', 13, 3.9);
  s.players[1].freeMs = s.players[0].freeMs = 1e9;
  const { home, homes } = s.case;
  s = act(s, 'ladder0', 1);
  const { act: hills } = phone(s, 'p2');
  assert.deepEqual([hills.kind, hills.fires.map(([sign]) => sign), typeof hills.t], ['hills', ['fish', 'jar', 'sun'], 'number']);
  const right = Object.fromEntries(hills.fires)[homes[home].sign];
  s = act(s, `house${home}`);
  assert.deepEqual(phone(s).act, { kind: 'knock', sign: homes[home].sign, jam: 0, said: null });
  s = send(s, 'p1', { kind: 'knock', n: right ^ 1 });
  assert.deepEqual([phone(s).act.jam, phone(s).act.said, s.news.text, tv(s).woken], [30, 'knock', 'Nobody trusts that knock.', home]);
  assert.equal(patrolOf(s, 'spear').call.ms, 0, 'someone heard that');
  assert.equal(phone(act(send(structuredClone(s), 'p2', { kind: 'leave' }), `house${(home + 1) % homes.length}`, 1), 'p2').act.said, null, 'the answer is heard at that door only');
  s = send(s, 'p1', { kind: 'knock', n: right });
  assert.equal(s.phase, 'find', 'the door is barred');
  const other = homes.findIndex((house, n) => n !== home && house.sign === homes[home].sign);
  s = act(send(s, 'p1', { kind: 'leave' }), `house${other}`);
  assert.equal(phone(s).act.jam, 30, 'and so is every other');
  s = idle(s, 30_000);
  assert.deepEqual([phone(s).act.jam, tv(s).woken], [0, null]);
  s = send(s, 'p1', { kind: 'knock', n: right });
  assert.deepEqual([phone(s).act.said, s.news.text, tv(s).woken], ['house', 'A stranger answers.', other]);

  s = carry(idle(s, 30_000), 'lamb0');
  s = send(act(send(s, 'p1', { kind: 'leave' }), `house${home}`), 'p1', { kind: 'knock', n: right });
  assert.deepEqual([s.page, s.phase, s.players.map(({ item, at }) => [item, at]), lambsOut(s)], ['name', 'lead', [['lantern', null], [null, null]], 0]);
  s = remote(s, true);
  assert.deepEqual(phone(s).family, [HOUSES[home].x, HOUSES[home].z, 0, 0]);
  for (const id of ['ladder0', 'house0', 'foldW']) assert.notEqual(phone(put(s, stationOf(id).x, stationOf(id).z, 1), 'p2').prompt?.id, id, `${id} is shut`);
});

/* ---------- Torches and bells ---------- */

test('a torch takes three seconds alone and half that together, and six clerks see it lit again', () => {
  let s = act(quiet(6), 'torch3');
  s = idle(s, 1_400);
  assert.deepEqual(phone(s).act, { kind: 'torch', out: 0.48 });
  assert.equal(idle(s, 1_500).p3.torches[3].outAt, null);
  assert.equal(phone(idle(s, 1_550)).torches, '111011');
  s = push(s, 0, 1, 1, 50);
  assert.deepEqual([s.players[0].at, s.p3.torches[3].ms], [null, 0], 'the stick leaves it, and it flares up');
  s = act(act(send(s, 'p1', { kind: 'move', x: 0, y: 0 }), 'torch3'), 'torch3', 1);
  s = idle(s, 1_450);
  assert.deepEqual([phone(s).torches, s.players.map(({ torches }) => torches), s.players[0].at], ['111011', [1, 1, 0, 0, 0, 0], null]);
  assert.ok(phone(put(s, 1.4, 7.4)).prompt?.id !== 'torch3', 'nothing left to put out');

  const { outAt } = s.p3.torches[3];
  for (const player of s.players) player.freeMs = 1e9;
  s = idle(post(s, 'torch', 0.85, 7.6), 89_000);
  assert.equal(phone(s).torches, '111011');
  assert.equal(phone(idle(structuredClone(s), 1_100)).torches, '111111');
  assert.equal(phone(idle(leave(structuredClone(s), 'p6'), 5_000)).torches, '111011', 'five are too few to guard them');
  // The family is never caught in new light.
  const led = found(6);
  Object.assign(led.p3.torches[3], { outAt: led.elapsedMs - 100_000 });
  Object.assign(led.p3.family, { x: 1, z: 9.5 });
  post(led, 'torch', 0.85, 5);
  assert.equal(idle(structuredClone(led), 100).p3.torches[3].outAt, led.p3.torches[3].outAt);
  led.p3.family.z = 11;
  assert.equal(idle(led, 100).p3.torches[3].outAt, null);
  assert.ok(outAt > 0);
});

test('each patrol answers to its own number, and any other brings the nearest', () => {
  const ring = (state, times) => {
    state = act(state, 'bell1');
    for (let n = 0; n < times; n++) state = idle(send(state, 'p1', { kind: 'ring' }), 250);
    return state;
  };
  const night = () => { const s = listen(listen(listen(quiet(3), 'spear', 0.85, 3.9), 'torch', 0.85, 9.6), 'horse', 0.85, 14.9); s.players[0].freeMs = 1e9; return s; };
  for (const kind of ['spear', 'torch', 'horse']) {
    let s = night();
    s = ring(s, s.case.counts[kind]);
    assert.deepEqual([phone(s).act, tv(s).bells], [{ kind: 'bell', count: s.case.counts[kind], rest: 0 }, [0, s.case.counts[kind]]]);
    s = idle(s, 1_800);
    assert.deepEqual([phone(s).act.count, phone(s).act.rest], [0, 20]);
    assert.deepEqual(s.p3.patrols.map(({ call }) => Boolean(call.bell)), ['spear', 'torch', 'horse'].map(each => each === kind));
    s = idle(s, 12_500);
    const patrol = patrolOf(s, kind);
    assert.ok(Math.hypot(patrol.x - 19, patrol.z - 9.6) < 0.01);
    assert.ok(Math.abs(patrol.dir - Math.atan2(20.3 - 19, 8.35 - 9.6)) < 0.01, 'it stares at the bell');
    // Nothing else moves it for a quarter of a minute.
    const [x, z] = [patrol.x, patrol.z];
    s.players[0].at = null;
    s = push(carry(put(s, 17, 9.6), 'lamb0'), -1, 0, 1, 500);
    assert.equal(s.news.kind, 'noise');
    assert.deepEqual([patrolOf(s, kind).x, patrolOf(s, kind).z], [x, z]);
  }
  let s = night();
  const wrong = [1, 2, 3, 10, 11, 12].find(n => !Object.values(s.case.counts).includes(n));
  s = ring(s, wrong);
  const { x, z } = stationOf('bell1');
  assert.deepEqual(tv(s).news.spot, { x, z });
  s = idle(s, 1_800);
  assert.deepEqual(tv(s).news.spot, { x, z });
  assert.match(s.news.text, /nobody’s number/);
  assert.deepEqual(s.p3.patrols.map(({ call }) => call.ms >= 0), [false, true, false], 'the torches were nearest');

  // The horses stay at home for one or two clerks.
  s = quiet(1);
  s.players[0].freeMs = 1e9;
  listen(listen(s, 'spear', 13, 9.6), 'torch', 0.85, 9.6);
  s = idle(ring(s, s.case.counts.horse), 1_800);
  assert.deepEqual([s.news.text, s.p3.patrols.every(({ call }) => call.ms < 0)], ['Nobody answers.', true]);

  // A bell takes one pull each quarter second, twelve at most, and none while it rests.
  s = act(quiet(1), 'bell0');
  s = send(send(s, 'p1', { kind: 'ring' }), 'p1', { kind: 'ring' });
  assert.equal(phone(s).act.count, 1);
  for (let n = 0; n < 14; n++) s = idle(send(s, 'p1', { kind: 'ring' }), 250);
  assert.deepEqual([phone(s).act.count, s.players[0].rings], [12, 12]);
  s = send(idle(s, 1_800), 'p1', { kind: 'ring' });
  assert.equal(phone(s).act.count, 0);
  assert.equal(phone(send(idle(s, 20_000), 'p1', { kind: 'ring' })).act.count, 1);
});

/* ---------- The family ---------- */

/** Walk the lantern to a spot in a straight line. */
const walkTo = (state, x, z, speed = 0.4) => {
  for (let n = 0; n < 4_000 && !near(state.players[0], { x, z }, 0.12); n++) {
    const [dx, dz] = [x - state.players[0].x, z - state.players[0].z];
    const far = Math.hypot(dx, dz);
    state = push(state, dx / far, dz / far, Math.min(speed, far / 0.22), 50);
  }
  return send(state, 'p1', { kind: 'move', x: 0, y: 0 });
};
const spotOf = ({ p3: { family } }) => [family.x, family.z];

test('the family follows the lantern’s own path, and waits when it is put down or too far ahead', () => {
  let s = walkTo(put(standing(7, 9.6), 7, 9.6), 8.6, 9.6);
  s = idle(put(s, 10, 9.6), 2_000);
  assert.deepEqual(spotOf(s)[1], 9.6);
  s = idle(put(standing(7, 9.6), 11, 9.6), 2_000);
  assert.deepEqual(spotOf(s), [7, 9.6], 'they have not seen it yet');
  assert.deepEqual([phone(s).wait, phone(s).aim], ['lost', [7, 9.6]]);

  // Round the corner of a house, never through it.
  s = walkTo(put(standing(7, 9.6), 7, 8.4), 7, 3.9);
  s = walkTo(s, 10, 3.9);
  for (let n = 0; n < 100; n++) { s = game.step(s, [], 50); assert.ok(clear(...spotOf(s), 0.25), `${spotOf(s)}`); }
  assert.ok(Math.abs(Math.hypot(10 - spotOf(s)[0], 3.9 - spotOf(s)[1]) - 1.2) < 0.15, 'they keep a little behind');
  assert.equal(phone(s).family[3], 0);

  const down = send(structuredClone(s), 'p1', { kind: 'act' });
  assert.equal(down.players[0].item, null);
  assert.deepEqual(spotOf(idle(walkTo(down, 13, 3.9), 2_000)), spotOf(down), 'no lantern, no walking');

  // A quick clerk gets too far ahead. They wait until the lantern comes back along the street.
  s = walkTo(s, 18, 3.9, 1);
  s = idle(s, 3_000);
  const waiting = spotOf(s);
  assert.ok(waiting[0] < 13, `${waiting}`);
  assert.deepEqual(spotOf(idle(s, 1_000)), waiting);
  s = idle(walkTo(s, waiting[0] + 4, 3.9), 1_000);
  assert.ok(spotOf(s)[0] > waiting[0] + 0.5);

  // Doubling back leaves no loop to walk.
  s = walkTo(walkTo(put(standing(7, 9.6), 8, 9.6), 11.5, 9.6, 1), 8.5, 9.6, 1);
  assert.ok(s.p3.family.trail.length < 8, `${s.p3.family.trail.length} spots`);
});

test('they stop at torchlight, and pass once the torch is out', () => {
  let s = put(standing(0.85, 9.6), 0.85, 10.4);
  s = idle(walkTo(s, 0.85, 14), 3_000);
  assert.match(s.news.text, /torchlight/);
  const [, z] = spotOf(s);
  assert.ok(z < 12.2 && !inLight(s.p3, s.p3.family));
  assert.deepEqual([phone(s).wait, phone(s).aim, tv(s).wait], ['light', 'torch0', 'light']);
  // Whoever has empty hands is sent there too, even with a pair of torches out.
  const helped = structuredClone(s);
  for (const n of [1, 4]) helped.p3.torches[n].outAt = helped.elapsedMs;
  helped.players.push({ ...structuredClone(helped.players[0]), id: 'p2', item: null, x: 6, z: 14.9 });
  assert.equal(phone(helped, 'p2').aim, 'torch0');
  // Walking on does not change what stops them.
  assert.equal(phone(idle(put(structuredClone(s), 6, 14.9), 100)).wait, 'light');
  s.p3.torches[0].outAt = s.elapsedMs;
  s = walkTo(s, 0.85, 12.5);
  s = idle(walkTo(s, 0.85, 14), 1_500);
  assert.equal(s.phase, 'away', 'nothing else stands between them and the arch');
});

test('a patrol that sees them only sends them back to a doorway', () => {
  const night = () => { const s = standing(10, 3.9); s.players[0].freeMs = 1e9; s.p3.family.shelter = 1; return put(s, 10.8, 3.9); };
  // Standing still, they are not noticed even in plain view.
  let s = idle(post(night(), 'spear', 14, 3.9, -Math.PI / 2), 5_000);
  assert.deepEqual(spotOf(s), [10, 3.9]);
  s = walkTo(s, 12.6, 3.9);
  assert.deepEqual([spotOf(s), s.p3.family.trail], [[HOUSES[1].x, HOUSES[1].z], null]);
  assert.match(s.news.text, /slipped into a doorway/);
  assert.equal(phone(idle(structuredClone(s), 50)).wait, 'hiding');
  assert.ok(!('stunMs' in s.p3.family), 'nobody ever seizes them');
  // They stay hidden for as long as the patrol watches the door.
  s = idle(put(s, 10.8, 3.2), 11_000);
  assert.deepEqual(spotOf(s), [HOUSES[1].x, HOUSES[1].z]);
  // Close by, they are noticed even standing still.
  s = post(night(), 'spear', 10, 4.9, 0);
  s = idle(s, 500);
  assert.deepEqual(spotOf(s), [HOUSES[1].x, HOUSES[1].z]);
  // The last doorway they walked past is the one they choose.
  s = put(standing(12, 3.9), 13, 3.9);
  s.p3.patrols = [];
  s.stuckMs.lead = 60_000;
  s = walkTo(s, 19, 3.9);
  assert.equal(s.p3.family.shelter, 2);
  assert.ok(s.stuckMs.lead < 60_000, 'a new door is progress');
  // Leading them to and fro past the same doors is not, so the last hint still comes.
  s = walkTo(walkTo(s, 9.5, 3.9, 0.3), 19, 3.9, 0.3);
  s.stuckMs.lead = HINT_AT.at(-1);
  s = walkTo(s, 9.5, 3.9, 0.3);
  assert.equal(s.p3.family.shelter, 1);
  s = walkTo(s, 19, 3.9, 0.3);
  assert.equal(s.p3.family.shelter, 2);
  assert.equal(phone(s).hint, FULL_HINT.lead(s));
});

test('the family passing the arch wins, even if every clerk is then caught', () => {
  let s = put(standing(2.5, 14.9, 3), 1.6, 14.9);
  s.p3.torches = s.p3.torches.map(() => ({ outAt: s.elapsedMs, ms: 0 }));
  s.players[2].stunMs = 25_000;
  s = push(s, -1, 0, 1, 3_000);
  assert.deepEqual([s.phase, s.won, s.openedMs !== null, phone(s).family, phone(s).open], ['away', true, true, null, 1]);
  assert.deepEqual([s.players[0].out, s.players[0].led, s.players[0].item, s.floor.length], [true, 1, null, 0]);
  assert.ok(s.players[2].stunMs <= 4_000, 'they soon run too');
  assert.deepEqual([phone(s, 'p2').aim, phone(s).places], [[0.6, 14.7], []]);
  s = post(put(put(s, 10, 9.6, 1), 10.5, 9.6, 2), 'spear', 8, 9.6, Math.PI / 2);
  Object.assign(s.players[1], { freeMs: 0 });
  s = idle(s, 1_000);
  assert.ok(s.players[1].caught && s.players[1].stunMs <= 4_000);
  s = idle(s, 25_000);
  // Nobody is still frozen, or in the hay, while the order burns.
  s.players[1].stunMs = 8_000;
  s.players[2].at = 'hay0';
  s = idle(s, 5_000);
  assert.deepEqual([s.stage, s.page, s.won], ['story', 'egypt', true]);
  assert.deepEqual([tv(s).players.map(({ b }) => b), phone(s, 'p2').you.stun], [[null, null, null], 0]);
  assert.equal(turn(s).stage, 'burn');
});

/* ---------- Coming and going ---------- */

test('people can come and go anywhere in Bethlehem, and a saved night carries on', () => {
  const nights = {
    find: () => carry(start(3), 'lamb0'),
    ...Object.fromEntries(['house3', 'ladder0', 'bell1', 'torch4', 'hay5'].map(id => [id, () => act(start(3), id)])),
    lead: () => found(3),
    guard: () => act(send(found(3), 'p1', { kind: 'act' }), 'torch1'),
    away: () => { const s = found(3); Object.assign(s.p3.family, { x: 0.8, z: 14.9 }); return game.step(s, [], 50); },
  };
  for (const [where, night] of Object.entries(nights)) {
    let s = saved(join(night(), 'p4'));
    assert.deepEqual([s.players[3].x, s.players[3].freeMs], [TOWN.spawn(3).x, 5_000]);
    const { item } = s.players[0];
    s = leave(s, 'p1');
    if (item) assert.ok(s.floor.some(({ id }) => id === item), `${where} drops ${item}`);
    s = send(send(s, 'p4', { kind: 'move', x: 0.5, y: 0 }), 'p2', { kind: 'act' });
    for (const id of ['p2', 'p4']) assert.ok(phone(s, id), where);
    assert.equal(tv(s).players.length, 3, where);
    assert.deepEqual(saved(game.step(saved(s), [], 50)), saved(game.step(s, [], 50)), where);
    s = idle(s, 2_000);
    if (where === 'lead') assert.deepEqual([s.p3.family.stillMs > 600, s.phase], [true, 'lead'], 'the family waits by a dropped lantern');
    assert.equal(leave(s, 'p2', 'p3', 'p4').over, true, where);
  }
});

test('joiners bring no more lambs, and leavers take some away', () => {
  assert.deepEqual(phone(join(start(2), 'p3')).lambs, [0, 1, 0, 1]);
  let s = quiet(3);
  s = act(carry(s, 'lamb0'), 'foldW');
  s = carry(carry(s, 'lamb1'), 'lamb2', 1);
  s = leave(s, 'p3');
  // One lamb is now enough for each, so the first shepherd is content already.
  assert.deepEqual([phone(s).lambs, phone(s).marks, lambsOut(s)], [[1, 1, 0, 1], [s.case.facts[0]], 0]);
  s = act(s, 'foldE');
  assert.deepEqual([phone(s).lambs, s.players[1].item], [[1, 1, 1, 1], null], 'the spare lamb runs off');
  assert.equal(leave(start(16), 'p16').p3.folds[0].need, 4);
});

/* ---------- What the screens hear ---------- */

test('the arrow and the gold rings help without giving the house away', () => {
  let s = quiet(3);
  s.floor = [{ id: 'lamb0', x: 20, z: 5 }, { id: 'lamb1', x: 3, z: 5 }];
  assert.deepEqual(phone(s).aim, [20, 5]);
  assert.deepEqual(phone(s).places, ['foldW', 'foldE', 'ladder0', 'ladder1', 'bell0', 'bell1']);
  assert.equal(phone(carry(structuredClone(s), 'lamb0')).aim, 'foldE');
  s.floor = [];
  assert.equal(phone(s).aim, 'ladder1');
  s = send(act(s, 'ladder1'), 'p1', { kind: 'leave' });
  assert.equal(phone(s).aim, null, 'whoever has seen the hills knows what they need');
  for (let n = 0; n < 20; n++) {
    s = act(quiet(3, `aim ${n}`), 'ladder0', 1);
    for (const spot of [[4, 4], [22, 9], [12, 14.9]]) for (const item of [null, 'lamb0']) {
      const night = put(structuredClone(s), ...spot);
      const view = phone(item ? carry(night, item) : night);
      for (const text of [view.aim, ...view.places]) assert.doesNotMatch(String(text), /house/, `${item}`);
    }
  }
  s = found(3);
  assert.deepEqual(phone(s).aim, [0.6, 14.7]);
  assert.deepEqual(phone(s).places, ['torch0', 'torch1', 'torch2', 'torch3', 'torch4', 'torch5', 'bell0', 'bell1']);
  assert.equal(phone(put(s, 1, 8, 1), 'p2').aim, 'torch3');
  s.p3.torches[1].outAt = s.p3.torches[4].outAt = 1;
  assert.equal(phone(s, 'p2').aim, null, 'one road is open');
  assert.deepEqual(phone(s).places.length, 6);
});

test('hints in Bethlehem come after a minute, and tell more after two', () => {
  let s = idle(quiet(1), 119_900);
  assert.equal(phone(s).hint, undefined, 'at half speed while nobody does anything');
  s = idle(s, 100);
  assert.equal(phone(s).hint, HINTS.find[0]);
  assert.equal(phone(idle(s, 120_000)).hint, HINTS.find[1]);
  s = act(quiet(1), 'ladder0');
  s = idle(s, 60_000);
  assert.equal(phone(s).act.hint, HINTS.hills[0]);
  s = act(send(idle(s, 60_000), 'p1', { kind: 'leave' }), 'house0');
  assert.equal(phone(s).act.hint, HINTS.knock[1]);
  s = idle(act(quiet(1), 'bell0'), 60_000);
  assert.equal(phone(s).act.hint, HINTS.bell[0]);
  s = idle(carry(quiet(2), 'lamb0'), 29_000);
  s.players[0].inputAt = 1e9;
  s = idle(s, 31_000);
  assert.deepEqual([phone(s).hint, phone(s, 'p2').hint], [HINTS.lambs[0], HINTS.find[0]]);
  s = found(1);
  s.players[0].inputAt = 1e9;
  s = idle(s, 60_000);
  assert.equal(phone(s).hint, HINTS.lead[0]);
  assert.equal(phone(idle(s, 60_000)).hint, HINTS.lead[1]);
});

test('the last hints in Bethlehem name the house, the knock and the bells', () => {
  for (let n = 0; n < 12; n++) {
    let s = quiet(3, `told ${n}`);
    const say = () => { for (const goal of Object.keys(HINTS)) s.stuckMs[goal] = HINT_AT.at(-1); const view = phone(s); return view.act?.hint ?? view.hint; };
    assert.match(say(), /^The shepherds still want 4 lambs\./);
    s.p3.folds = s.p3.folds.map(({ need }) => ({ got: need, need }));
    const [, place, street] = say().match(/^It is the (\w+) house from the left on ([^.]+)\./);
    const row = HOUSES.map((house, home) => ({ ...house, home })).filter(({ home }) => STREETS[streetOf(home)].name === street).sort((a, b) => a.x - b.x);
    const { home } = place === 'last' ? row.at(-1) : row[['first', 'second', 'third'].indexOf(place)];
    assert.equal(home, s.case.home);
    s = act(s, 'bell0');
    s.p3.patrols = start(3).p3.patrols;
    const { counts } = s.case;
    assert.ok(say().includes(`${counts.spear} times for the spears`) && say().includes(`${counts.horse} times for the horses`));
    s.p3.patrols = [];
    s = act(send(s, 'p1', { kind: 'leave' }), `house${home}`);
    const beats = say().match(/the knock is ([^.]+)\./)[1].split(', ').reduce((word, beat) => word * 2 + Number(beat === 'long'), 0);
    s = send(s, 'p1', { kind: 'knock', n: beats });
    assert.deepEqual([s.stage, s.phase], ['story', 'lead'], `told ${n}`);
  }
  assert.ok(FULL_HINT.lead().includes('Egypt road'));
});

test('packets stay small with sixteen clerks together, and never tell a secret', () => {
  const view = (state, where) => {
    const packet = phone(state);
    const bytes = Buffer.byteLength(JSON.stringify(packet));
    assert.ok(bytes < game.phoneSnapshotBytes - 300, `${where}: ${bytes}`);
    for (const text of [packet, tv(state)].map(JSON.stringify)) assert.doesNotMatch(text, /"(home|facts|knocks|route|trail|shelter|counts|case|seeds|call|answer)"/, where);
    // The knocks are only ever seen from a ladder.
    if (packet.act?.kind !== 'hills') assert.doesNotMatch(JSON.stringify([packet, tv(state)]), /fires|\["(fish|jar|sun)",/, where);
    assert.ok(packet.hint ?? packet.act?.hint ?? state.phase === 'away', `${where} has a hint`);
    return bytes;
  };
  let most = 0;
  for (const stuckMs of HINT_AT) for (const phase of ['find', 'lead', 'away']) {
    const s = phase === 'find' ? start(16) : found(16);
    s.journal = ['gifts', 'warned', 'turn', 'orders', 'study', 'awake', 'reread', 'road', 'town', ...TALES.flat(), 'name', 'dream', 'found'];
    s.tellers = [1, 0];
    s.phase = phase;
    if (phase === 'away') Object.assign(s, { openedMs: s.elapsedMs }).p3.family = null;
    s.p3.folds = [{ got: 4, need: 4 }, { got: 4, need: 4 }];
    post(post(post(s, 'spear', 12.21, 9.61, -1.57), 'torch', 13.01, 9.61, -1.57), 'horse', 13.21, 9.61, -1.57);
    for (const player of s.players) Object.assign(player, { style: '12345670', x: 11.23, z: 9.27, dir: -2.35, item: phase === 'find' ? 'lamb0' : null });
    s.floor = Array.from({ length: phase === 'find' ? 8 : 0 }, (_, n) => ({ id: `lamb${n}`, x: 11.23, z: 9.27 }));
    s.players[0].item = null;
    s.elapsedMs = 9_876_543;
    for (const goal of Object.keys(HINTS)) s.stuckMs[goal] = stuckMs;
    most = Math.max(most, view(s, phase));
    s.players[0].stunMs = 20_000;
    most = Math.max(most, view(s, `${phase}, frozen`));
    s.players[0].stunMs = 0;
    for (const station of TOWN.stations) { s.players[0].at = station.id; most = Math.max(most, view(s, `${phase} ${station.id}`)); }
  }
  assert.ok(most > 1_500, 'a crowd really was in view');

  const s = post(quiet(2), 'spear', 0.85, 3.9);
  put(s, 24, 14.9);
  assert.deepEqual(phone(s).patrols.map(([kind]) => kind), [], 'too far to see by lantern');
  s.players[0].stunMs = 5_000;
  assert.deepEqual(phone(s).patrols, tv(s).patrols, 'someone frozen can call them all out');
  assert.match(phone(s).homes, /^[012]{36}$/);
});

test('part three only takes the inputs it knows', () => {
  for (const good of [{ kind: 'knock', n: 0 }, { kind: 'knock', n: 31 }, { kind: 'ring' }]) assert.deepEqual(game.normalizeInput(good), good);
  for (const bad of [{ kind: 'knock' }, { kind: 'knock', n: 32 }, { kind: 'knock', n: 1.5 }, { kind: 'knock', n: 1, x: 1 }, { kind: 'ring', n: 1 }]) assert.equal(game.normalizeInput(bad), null);
  // An input for another station changes nothing.
  let s = act(quiet(1), 'house0');
  for (const input of [{ kind: 'ring' }, { kind: 'pull' }, { kind: 'grab', ring: 1 }]) s = send(s, 'p1', input);
  assert.deepEqual([s.p3.bells[0].count, s.p3.doorsUntil], [0, 0]);
});

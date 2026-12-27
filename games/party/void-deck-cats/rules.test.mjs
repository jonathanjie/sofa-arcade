import test from 'node:test';
import assert from 'node:assert/strict';
import { voidDeckCats as game, startAfternoon } from './rules.mjs';
import { LAYOUTS, plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { JOB, LOST } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { stalls } from '../../../ui/party/games/void-deck-cats/festival.mjs';
import { schoolAligned } from '../../../ui/party/games/void-deck-cats/night-court.mjs';
import { moonReel } from '../../../ui/party/games/void-deck-cats/night-canal.mjs';
import { navigation } from './paths.mjs';
import { groupLens } from '../../../ui/party/games/void-deck-cats/scene.mjs';
import {
  BASKET,
  BELL,
  BIKE,
  BOX,
  DEPTH,
  FIXTURES,
  MAT,
  NEEDS,
  NEST,
  PAYPHONE,
  RACK,
  SEAT,
  SIDE,
  SLIDE,
  SLIDE_END,
  SLIPPER,
  TRAY,
  WIDTH,
  distance,
  onFloor,
} from '../../../ui/party/games/void-deck-cats/block.mjs';
import {
  ARCH,
  BEDS,
  BOARD,
  DRUMS,
  FLAG,
  GONG,
  JETTY,
  LIT,
  PARADE,
  STOPS,
  TAP,
  TUB,
  VALVES,
} from '../../../ui/party/games/void-deck-cats/districts.mjs';

const { clear, landing, route } = navigation();
const players = Array.from({ length: 16 }, (_, look) => ({ look, id: 'p' + look, name: 'Cat ' + (look + 1) }));
const move = (x, z) => ({ kind: 'move', x, z });
const order = (input, playerId = 'p0') => {
  const clean = game.normalizeInput(input);
  assert.ok(clean);
  return { playerId, input: clean };
};
const original = { layout: 0, jobs: 0 };
function afternoon(seed = '328', n = 1, options = original) {
  let state = options
    ? startAfternoon(players.slice(0, n), seed, options)
    : game.createRound(players.slice(0, n), seed);
  const cat = (i = 0) => state.cats[i];
  const phone = (i = 0) => game.projectForPhone(state, cat(i).id);
  function tick(...orders) {
    state = game.step(state, orders);
  }
  function wait(ms) {
    for (let i = 0; i < ms; i += 50) tick();
  }
  function act(kind = 'paw', i = 0) {
    tick(order({ kind }, cat(i).id));
  }
  function go({ x, z }, i = 0) {
    tick(order({ kind: 'go', x, z }, cat(i).id));
    for (let n = 0; n < 690 && phone(i).to; n++) tick();
    assert.equal(phone(i).to, null, 'finished walking to ' + x + ',' + z);
  }
  function use(target, expected, i = 0) {
    go(target, i);
    assert.equal(phone(i).prompt.act, expected, phone(i).prompt.label + ' at ' + JSON.stringify(target));
    act('paw', i);
  }
  return {
    cat,
    phone,
    tick,
    wait,
    go,
    act,
    use,
    get s() {
      return state;
    },
  };
}

test('the school strip only knows beats already shown or echoed in this phrase', () => {
  const a = afternoon('turn-taking', 2);
  const { GONG, DRUMS } = plan(a.s);
  const strip = (expected) => {
    for (const view of [game.projectForTv(a.s), a.phone(), a.phone(1)]) {
      assert.deepEqual(view.band.tune, expected);
    }
  };
  const blank = [null, null, null];
  const [first, second, third] = a.s.band.tune;
  strip(blank);
  a.use(GONG, 'gong');
  strip(blank);
  a.wait(1050);
  strip([first, null, null]);
  a.wait(850);
  strip([first, second, null]);
  a.wait(850);
  strip([first, second, third]);
  a.wait(850);
  assert.equal(a.s.band.phase, 'echo');
  strip(blank);
  a.use(DRUMS[first], 'drum');
  strip([first, null, null]);
  a.use(DRUMS[second], 'drum');
  a.use(DRUMS[third], 'drum');
  strip([null, null, null, null, null]);
});

test('a chorus on the next tick cannot push Mei’s beat off the TV or a nearby phone', () => {
  const a = afternoon('lion-dance', 16);
  const { GONG, DRUMS } = plan(a.s);
  a.use(GONG, 'gong');
  a.wait(1050);
  const beat = a.s.events.find((e) => e.kind.startsWith('drum'));
  assert.ok(beat && beat.who === 'mei');
  for (const cat of a.s.cats) Object.assign(cat, DRUMS[0]);
  a.tick(...players.map(({ id }) => order({ kind: 'meow' }, id)));
  for (const view of [game.projectForTv(a.s), a.phone(), a.phone(15)]) {
    assert.ok(view.events.some((e) => e.n === beat.n && e.kind === beat.kind));
    assert.deepEqual(view.events, view.events.toSorted((a, b) => a.n - b.n));
    assert.ok(view.events.length <= (view.me ? 5 : 12));
  }
  a.wait(750);
  assert.ok(!a.s.events.some((e) => e.n === beat.n));
});

test('the ten-cent phone answers once over a chorus, even on the smallest street snapshot', () => {
  const a = afternoon('party-line', 16);
  a.go(PAYPHONE);
  assert.ok(distance(a.cat(), PAYPHONE) < 139);
  // Simultaneous presses would otherwise evict the moving receiver.
  for (const cat of a.s.cats) Object.assign(cat, { x: a.cat().x, z: a.cat().z });
  const chorus = () => a.tick(...players.map(({ id }) => order({ kind: 'meow' }, id)));
  chorus();
  const answer = a.s.events.find((e) => e.kind === 'receiver');
  assert.ok(answer);
  for (const view of [game.projectForTv(a.s), a.phone(), a.phone(15)]) {
    assert.deepEqual(view.events.filter((e) => e.kind === 'receiver'), [answer]);
    assert.deepEqual(view.events, view.events.toSorted((a, b) => a.n - b.n));
    assert.ok(view.events.length <= (view.me ? 5 : 12));
  }
  a.wait(750);
  chorus();
  assert.deepEqual(a.s.events.filter((e) => e.kind === 'receiver'), [answer]);
  a.wait(1000);
  assert.ok(!a.s.events.some((e) => e.kind === 'receiver'));
  a.go(PAYPHONE);
  a.act('meow');
  assert.ok(a.s.events.some((e) => e.kind === 'receiver' && e.n > answer.n));
  const away = afternoon();
  away.act('meow');
  assert.ok(!away.s.events.some((e) => e.kind === 'receiver'));
});

// Real player inputs throughout, including the escape from the chase.
// The planted puzzle, music and wandering neighbours vary with the seed.
function bringKayaHome(a) {
  a.use(SLIPPER, 'take');
  a.use({ x: 780, z: 644 }, 'drop');
  a.wait(450);
  a.use(SEAT, 'take');
  assert.equal(a.cat().item, 'cushion');
  a.use(NEST, 'drop');
  a.wait(400);
  a.use(BASKET, 'basket');
  a.use(RACK, 'pounce');
  a.wait(650);
  assert.equal(a.cat().item, 'tiger');
  a.use(NEST, 'drop');
  a.wait(400);
  a.use(BELL, 'bell');
  a.wait(1400);
  a.use(TRAY, 'take');
  assert.equal(a.cat().item, 'fish');
  a.use(NEST, 'drop');
  assert.equal(a.s.done, NEEDS);
  assert.ok(a.s.rain);
  assert.equal(a.s.lights & FLAG.home, 0);
  a.wait(400);
  a.act('meow');
  a.go({ x: 934, z: 584 });
  a.go({ x: 1000, z: 414 });
  a.act('meow');
  a.go(MAT);
  a.wait(2200);
  assert.ok(a.s.lights & FLAG.home);
  assert.equal(a.s.rain, 0);
}
function catchCrabs(a, i) {
  const { TUB } = plan(a.s);
  for (let crab = 0; crab < 3; crab++) {
    const key = 'crab' + crab;
    for (let n = 0; n < 8 && !a.cat(i).item; n++) {
      a.go(
        a.phone(i).things.find((item) => item.key === key),
        i,
      );
      if (a.phone(i).prompt.act === 'wake') {
        a.act('meow', i);
        a.wait(350);
      }
      if (a.phone(i).prompt.act === 'take') a.act('paw', i);
    }
    assert.equal(a.cat(i).item, key);
    a.use(TUB, 'drop', i);
    a.wait(400);
  }
  assert.equal(a.s.catch, 7);
  assert.ok(a.s.lights & FLAG.market);
}
function rehearsal(a, i) {
  const { GONG, DRUMS } = plan(a.s);
  const dance = !!(a.s.jobs & JOB.dance);
  a.use(GONG, 'gong', i);
  for (const size of [3, 5]) {
    // Copy only the flashes that the phone actually showed.
    const heard = [];
    let prev = -1;
    for (let t = 0; t < 180 && a.phone(i).band.phase !== 'echo'; t++) {
      a.tick();
      const phase = a.phone(i).band;
      const next = phase.phase === 'show' ? phase.flash : -1;
      if (next >= 0 && next !== prev) heard.push(next);
      prev = next;
    }
    assert.equal(heard.length, size);
    for (const note of heard) {
      a.use(DRUMS[note], dance ? 'leap' : 'drum', i);
      a.wait(dance ? 610 : 400);
    }
  }
  assert.equal(a.s.band.phase, 'jam');
  assert.ok(a.s.lights & FLAG.school);
}
function rescue(a, i) {
  const { JETTY, BOARD } = plan(a.s);
  a.use(JETTY, 'board', i);
  a.wait(400);
  for (let pup = 0; pup < 3; pup++) {
    for (let n = 0; n < 5 && !(a.s.boat.aboard & (1 << pup)); n++) {
      a.go(a.phone(i).pups[pup], i);
      a.act('meow', i);
      a.wait(550);
    }
    assert.ok(a.s.boat.aboard & (1 << pup));
  }
  a.go(BOARD, i);
  a.wait(900);
  assert.equal(a.s.boat.on, '');
  assert.ok(a.s.lights & FLAG.canal);
}
function grow(a, i) {
  const { TAP, VALVES, BEDS } = plan(a.s);
  a.use(TAP, 'tap', i);
  a.wait(400);
  for (const n of [2, 0, 1])
    if (!(a.s.bloom & (1 << n))) {
      a.use(VALVES[n], 'valve', i);
      a.wait(400);
    }
  assert.equal(a.s.bloom, 7);
  if (a.s.jobs & JOB.splash) {
    assert.equal(a.s.lights & FLAG.garden, 0);
    for (const [slot, bed] of BEDS.entries()) {
      a.use(bed, 'splash', i);
      a.wait(650);
      assert.ok(a.s.splashed & (1 << slot));
    }
  }
  assert.ok(a.s.lights & FLAG.garden);
}

function lostAndFound(a) {
  for (const [key, { to }] of Object.entries(LOST)) {
    a.use(
      a.phone().things.find((t) => t.key === key),
      'take',
    );
    a.use(plan(a.s).STOPS[to], 'drop');
    a.wait(400);
    assert.ok(a.s.tricks & SIDE[key]);
    assert.equal(a.phone().things.find((t) => t.key === key).where, 'gift');
  }
}
// Follow the available phone targets with actual commands. The tests
// have no privileged access to the physics, answer windows or claims.
function festival(a, i = 0) {
  const order = a.phone(i).night.order;
  assert.equal(order.length, 3);
  assert.equal(new Set(order).size, 3);
  for (const id of order) {
    const approach = () => {
      const s = a.phone(i);
      const me = s.cats.find((p) => p.id === s.me);
      a.go(stalls[id].target(s, s.night.games[id], me), i);
    };
    const game = () => a.phone(i).night.games[id];
    for (let n = 0; n < 12 && game().score < 3; n++) {
      approach();
      const key = a.phone(i).prompt.key;
      assert.equal(a.phone(i).prompt.act, 'festival', JSON.stringify([id, a.phone(i).prompt, game()]));
      if (id === 2 || id === 5) {
        const ready = (s, g) => id === 2 ? schoolAligned(s, g) : moonReel(s, g, +key.at(-1)).aligned;
        const end = a.s.t + 8500;
        while (!ready(a.phone(i), game()) && a.s.t < end) a.tick();
      }
      a.act('paw', i);
      a.wait(id === 1 ? 1550 : 850);
      if (id === 3) {
        approach();
        a.wait(2500);
      }
    }
    assert.equal(game().score, 3, 'finish ' + stalls[id].title);
    assert.ok(a.phone(i).night.stamps.includes(id));
  }
}

function lanternWalk(a, i = 0) {
  assert.equal(a.s.lights, LIT);
  assert.equal(a.s.won, false);
  festival(a, i);
  a.use(ARCH, 'lantern', i);
  a.wait(800);
  for (const [j, p] of PARADE.entries()) {
    a.go(p, i);
    a.wait(2200);
    assert.equal(a.s.parade, j + 2);
  }
  assert.equal(a.s.won, true);
}

for (const n of [1, 2, 8, 16]) {
  test(
    n + (n === 1 ? ' cat' : ' cats') + ' can finish the entire walk, from the lost slipper to the last light',
    () => {
      const a = afternoon('katong-' + n, n, null);
      const startingPoint = structuredClone(a.s);
      bringKayaHome(a);
      catchCrabs(a, 1 % n);
      rehearsal(a, 2 % n);
      rescue(a, 3 % n);
      grow(a, 4 % n);
      lanternWalk(a, 5 % n);
      assert.equal(game.isRoundOver(a.s), false);
      a.wait(7500);
      assert.equal(game.isRoundOver(a.s), true);
      assert.deepEqual(
        game.scores(a.s),
        players.slice(0, n).map((p) => ({ playerId: p.id, score: 1 })),
      );
      assert.deepEqual(startingPoint, game.createRound(players.slice(0, n), 'katong-' + n));
    },
  );
}

test('one cat can finish every trick and light every lantern on the same walk', () => {
  const a = afternoon('cake');
  function jump(point) {
    a.go(point);
    a.act('jump');
    a.wait(750);
  }
  function scored(label) {
    assert.ok(a.s.tricks & SIDE[label], label);
  }
  a.use({ x: 1320, z: 886 }, 'kick');
  a.wait(900);
  scored('goal');
  bringKayaHome(a);
  scored('basket');
  // Revisit the chess table after taking the cushion.
  a.use(SLIPPER, 'take');
  a.go({ x: 780, z: 644 });
  a.use(MAT, 'drop');
  scored('slippers');
  jump(SEAT);
  scored('seat');
  a.use({ x: 706, z: 477 }, 'bat');
  a.wait(1400);
  scored('yarn');
  jump({ x: 315, z: 1085 });
  a.wait(2600);
  scored('tins');
  a.use(BIKE, 'bike');
  a.use(BOX, 'box');
  a.use(SLIDE, 'slide');
  a.wait(1900);
  scored('bell');
  scored('box');
  scored('slide');
  a.use({ x: 2434, z: 586 }, 'bat');
  a.wait(1700);
  scored('fruit');
  catchCrabs(a, 0);
  jump(FIXTURES.find((f) => f.kind === 'ice'));
  scored('ice');
  a.use(
    a.phone().things.find((t) => t.key === 'shuttle'),
    'take',
  );
  a.use(GONG, 'drop');
  a.wait(400);
  scored('shuttle');
  // The shuttle used to steal the next paw press from the gong.
  assert.equal(a.phone().prompt.act, 'gong');
  assert.equal(a.phone().people.find((p) => p.id === 'mei').carry, 'shuttle');
  rehearsal(a, 0);
  jump(DRUMS[0]);
  scored('drum');
  grow(a, 0);
  jump(BEDS[0]);
  scored('garden');
  rescue(a, 0);
  a.use(JETTY, 'board');
  jump({ x: 4890, z: 1940 });
  scored('sampan');
  a.act();
  a.wait(4900);
  assert.equal(a.cat().on, '');
  assert.equal(a.s.lights, LIT);
  lostAndFound(a);
  assert.equal(a.cat().pranks, 18);
  festival(a);
  a.use(ARCH, 'lantern');
  a.wait(800);
  for (const p of PARADE) {
    a.go(p);
    a.wait(2200);
  }
  assert.equal(a.s.won, true);
});

test('small passages by the kopi tray, stool, lift and school have a route in both directions', () => {
  const points = [
    { x: 183, z: 210.5 },
    { x: 326, z: 724.5 },
    { x: 1172, z: 108 },
    { x: 1606, z: 300.4 },
    { x: 4137, z: 91 },
    { x: 4985, z: 91 },
    ...STOPS,
    ...DRUMS,
    ...VALVES,
    ...PARADE,
    ...FIXTURES,
  ];
  for (const p of points) {
    const q = landing(p, 21);
    assert.ok(onFloor(q.x, q.z));
    for (const [from, to] of [
      [q, NEST],
      [NEST, q],
    ]) {
      const path = route(from, to);
      assert.ok(path.length, 'route at ' + JSON.stringify(p));
      let last = from;
      for (const next of path) {
        assert.ok(clear(last, next, 21));
        assert.ok(onFloor(next.x, next.z));
        last = next;
      }
      assert.ok(distance(last, to) < 6);
    }
  }
});

test('inputs never choose the acting cat or name a target player', () => {
  for (const input of [
    null,
    undefined,
    [],
    5,
    { kind: 'win' },
    { kind: 'jump', x: 1 },
    { kind: 'rally', x: 400, z: 551 },
    { kind: 'paw', playerId: 'p4' },
    { kind: 'go', x: 10 },
    { kind: 'go', x: -1, z: 0 },
    { kind: 'go', x: WIDTH, z: DEPTH + 1 },
    move(NaN, 0),
    move(1.1, 0),
    move('0', 1),
    move(0, Infinity),
  ]) {
    assert.equal(game.normalizeInput(input), null);
  }
  assert.ok(Math.hypot(...Object.values(game.normalizeInput(move(1, 1))).slice(1)) <= 1);
  assert.deepEqual(game.normalizeInput({ kind: 'go', x: 120.4, z: 25.8 }), { kind: 'go', x: 120, z: 26 });
  const a = afternoon();
  a.tick(order(move(1, 0)));
  a.wait(900);
  const p = a.phone().cats[0];
  a.wait(2000);
  assert.deepEqual(a.phone().cats[0], p);
  a.tick(order({ kind: 'go', ...TUB }));
  assert.ok(a.phone().to);
  a.tick(order(move(0, 0)));
  assert.equal(a.phone().to, null);
});

test('the slide locks in its arc and ends on safe ground, and the box releases a hidden cat', () => {
  const a = afternoon();
  a.use(SLIDE, 'slide');
  a.wait(400);
  assert.ok(a.cat().h >= 110);
  a.act('jump');
  a.wait(1400);
  assert.equal(distance(a.cat(), SLIDE_END), 0);
  assert.equal(a.cat().h, 0);
  assert.ok(a.s.tricks & SIDE.slide);
  a.use(BOX, 'box');
  a.wait(500);
  assert.ok(a.cat().hide);
  a.go(BIKE);
  assert.equal(a.cat().hide, false);
  assert.equal(a.phone().prompt.act, 'bike');
  a.act();
  assert.ok(a.s.tricks & SIDE.bell);
});

test('no duplicates on a simultaneous grab, and a leaving cat gives up its item', () => {
  const a = afternoon('pasir', 2);
  a.go(SLIPPER);
  a.go(SLIPPER, 1);
  a.tick(order({ kind: 'paw' }), order({ kind: 'paw' }, 'p1'));
  assert.deepEqual(
    a.s.cats.map((c) => c.item),
    ['slipper', ''],
  );
  assert.equal(a.s.things.find((t) => t.key === 'slipper').by, 'p0');
  const next = game.step(a.s, [], 50, { departures: [{ playerId: 'p0' }] });
  assert.equal(next.cats.length, 1);
  assert.equal(game.projectForPhone(next, 'p0'), null);
  const it = next.things.find((t) => t.key === 'slipper');
  assert.equal(it.where, 'ground');
  assert.ok(onFloor(it.x, it.z));
  assert.equal(it.by, '');
  assert.equal(game.addPlayer(next, players[1]), null);
  const added = game.addPlayer(next, players[2]);
  assert.equal(added.cats.length, 2);
  assert.ok(distance(...added.cats) > 103);
  assert.equal(next.cats.length, 1);
});

test('a map call stays put without diverting a player, and clears on timeout, departure or cancellation', () => {
  const lone = afternoon();
  lone.act('rally');
  assert.equal(lone.phone().invites, undefined);
  const a = afternoon('finding friends', 3);
  a.go(JETTY, 1);
  const original = a.phone(1).prompt;
  a.tick(order({ kind: 'rally' }), order({ kind: 'rally' }, 'p2'));
  assert.equal(a.phone(1).invites.length, 1);
  assert.deepEqual(a.phone(1).prompt, original);
  assert.equal(a.phone(1).to, null);
  const call = a.phone(1).invites[0];
  assert.equal(call.id, 'p0');
  assert.equal(call.name, players[0].name);
  assert.equal(call.area, 0);
  a.go(SEAT);
  assert.deepEqual(a.phone(2).invites, [call]);
  a.go(call, 1);
  assert.ok(distance(a.cat(1), call) < 146);
  const left = game.step(a.s, [], 50, { departures: [{ playerId: 'p0' }] });
  assert.equal(game.projectForPhone(left, 'p2').invites, undefined);
  a.act('rally');
  assert.equal(a.phone(1).invites, undefined);
  a.act('rally', 1);
  assert.equal(a.phone().invites[0].id, 'p1');
  a.wait(27000);
  assert.equal(a.phone().invites, undefined);
});

test('pins on a rearranged map still guide a cat to the caller and fit on every phone', () => {
  const a = afternoon('reunion', 16, { layout: 17, jobs: 15 });
  const world = plan(a.s);
  const { STOPS } = world;
  for (const [i, p] of STOPS.entries()) a.go(p, i);
  a.tick(...players.map((p) => order({ kind: 'rally' }, p.id)));
  const calls = a.phone(6).invites;
  assert.equal(calls.length, 6);
  for (const call of calls) {
    assert.equal(world.district(call).index, call.area);
    assert.equal(call.id, 'p' + call.area);
  }
  a.tick(...players.map((p) => order({ kind: 'meow' }, p.id)));
  for (const [i] of players.entries()) {
    const packet = a.phone(i);
    assert.ok(Buffer.byteLength(JSON.stringify(packet)) < game.phoneSnapshotBytes);
    assert.deepEqual(packet.invites, calls);
  }
  const call = calls.find((p) => p.area === 5);
  a.go(call, 6);
  assert.equal(world.district(a.cat(6)).id, 'canal');
  // Leave the first cat room, but keep both cats within reach of the pier.
  assert.ok(distance(a.cat(6), a.cat(5)) > 60);
  assert.equal(a.phone(6).prompt.act, 'board');
  a.act('paw', 5);
  assert.equal(a.phone(6).prompt.act, 'ferry');
});
test('calls from a sampan meet at the jetty and the six streets share one bounded map', () => {
  const a = afternoon('call and answer', 16);
  for (const [i, p] of STOPS.entries()) a.go(p, i);
  a.act('paw', 5);
  a.go({ x: 4780, z: 1790 }, 5);
  assert.equal(a.cat(5).on, 'boat');
  a.tick(...players.map((p) => order({ kind: 'rally' }, p.id)));
  const pins = a.phone().invites;
  assert.equal(pins.length, 6);
  assert.equal(new Set(pins.map((p) => p.area)).size, 6);
  assert.equal(pins[5].x, JETTY.x);
  assert.equal(pins[5].z, JETTY.z);
  assert.equal(pins[5].id, 'p5');
  assert.deepEqual(game.projectForTv(a.s).invites, pins);
  for (const [i] of players.entries()) {
    const packet = a.phone(i);
    assert.ok(Buffer.byteLength(JSON.stringify(packet)) < game.phoneSnapshotBytes - 400);
  }
});

test('a sleeping or disconnected pilot can never strand the boat in the lake', () => {
  const a = afternoon('punggol', 2);
  a.use(JETTY, 'board');
  a.go(a.phone().pups[0]);
  const left = game.step(a.s, [], 50, { departures: [{ playerId: 'p0' }] });
  assert.equal(left.boat.on, '');
  assert.equal(distance(left.boat, BOARD), 0);
  assert.equal(left.boat.aboard, a.s.boat.aboard);
  a.wait(26500);
  assert.equal(a.s.boat.on, '');
  assert.ok(onFloor(a.cat().x, a.cat().z));
  a.use(JETTY, 'board', 1);
  assert.equal(a.s.boat.on, 'p1');
});

test('the round resumes from plain data with no timers, models or route mesh in the projections', () => {
  const a = afternoon('bishan', 16);
  assert.equal(game.addPlayer(a.s, { id: 'p16', look: 1 }), null);
  a.tick(...players.map((p) => order({ kind: 'meow' }, p.id)));
  a.tick(...players.map((p) => order({ kind: 'go', ...TUB }, p.id)));
  const state = JSON.parse(JSON.stringify(a.s));
  assert.deepEqual(JSON.parse(JSON.stringify(game.step(state, []))), JSON.parse(JSON.stringify(game.step(a.s, []))));
  const tv = game.projectForTv(state);
  assert.equal(tv.me, undefined);
  assert.equal(tv.cats.length, 16);
  assert.ok(tv.cats.every((c) => c.calls === 1));
  for (const player of players) {
    const view = game.projectForPhone(state, player.id);
    assert.ok(view.cats.every((c) => !('route' in c || 'calls' in c || 'lease' in c)));
    assert.ok(view.events.length <= 5);
    assert.ok(!('seed' in view));
    assert.ok(Buffer.byteLength(JSON.stringify(view)) < game.phoneSnapshotBytes - 400);
  }
});

test('one Dock press returns to land, and steering can interrupt the return', () => {
  const a = afternoon();
  a.use(JETTY, 'board');
  a.go({ x: 4890, z: 1940 });
  a.act('jump');
  assert.ok(a.s.tricks & SIDE.sampan);
  assert.ok(a.phone().boat.splash > 0);
  a.act();
  assert.ok(a.s.boat.docking);
  a.tick(order(move(1, 0)));
  assert.equal(a.s.boat.docking, false);
  a.wait(800);
  assert.equal(a.s.boat.on, 'p0');
  a.act();
  a.wait(6800);
  assert.equal(a.s.boat.on, '');
  assert.equal(a.s.lights & FLAG.canal, 0);
  assert.ok(onFloor(a.cat().x, a.cat().z));
});

test('a wet cat can shake, play a drum, chill on ice and deliver a shuttlecock without spoiling rehearsal', () => {
  const a = afternoon();
  const jump = (p) => {
    a.go(p);
    a.act('jump');
    a.wait(575);
  };
  jump(FIXTURES.find((f) => f.kind === 'ice'));
  assert.equal(a.cat().on, 'ice');
  assert.ok(a.s.tricks & SIDE.ice);
  jump(DRUMS[1]);
  assert.equal(a.cat().on, 'drum1');
  assert.ok(a.s.tricks & SIDE.drum);
  assert.equal(a.s.band.phase, 'idle');
  assert.ok(a.s.events.some((e) => e.kind === 'drum1'));
  a.use(
    a.s.things.find((t) => t.key === 'shuttle'),
    'take',
  );
  a.use(GONG, 'drop');
  assert.ok(a.s.tricks & SIDE.shuttle);
  grow(a);
  jump(BEDS[0]);
  assert.ok(a.s.tricks & SIDE.garden);
  assert.ok(a.phone().cats[0].shake);
  a.wait(1150);
  assert.equal(a.phone().cats[0].shake, undefined);
  assert.equal(a.s.lights, FLAG.garden);
});

test('a new destination chosen during a jump survives the landing', () => {
  const a = afternoon();
  a.go(DRUMS[0]);
  a.act('jump');
  a.wait(150);
  assert.ok(a.cat().leap);
  a.go(TAP);
  assert.equal(a.phone().prompt.act, 'tap');
  assert.equal(a.cat().on, '');
  assert.ok(onFloor(a.cat().x, a.cat().z));
});

test('Uncle Lim only catches the cat still holding his slipper', () => {
  const a = afternoon('katong', 2);
  a.use(SLIPPER, 'take');
  a.wait(1400);
  assert.equal(a.cat().item, 'slipper');
  a.wait(1500);
  const caught = a.phone().events.find((e) => e.kind === 'caught');
  assert.equal(caught?.who, 'p0');
  assert.equal(a.cat().item, '');
  const b = afternoon('katong');
  b.use(SLIPPER, 'take');
  b.use({ x: 780, z: 644 }, 'drop');
  b.wait(450);
  b.use(SEAT, 'take');
  b.wait(800);
  assert.equal(b.s.people[0].carry, 'slipper');
  assert.ok(!b.phone().events.some((e) => e.kind === 'caught'));
});

test('a cat can pause on the mat to give Kaya the cushion after a chase', () => {
  const a = afternoon('welcome mat');
  a.use(SLIPPER, 'take');
  a.wait(1100);
  a.go(NEST);
  a.wait(3200);
  assert.equal(a.cat().item, '');
  a.use(SEAT, 'take');
  a.go(NEST);
  assert.equal(a.phone().prompt.label, 'Give Kaya');
  a.wait(5300);
  assert.equal(a.phone().prompt.label, 'Give Kaya');
  a.act();
  assert.ok(a.s.done);
  assert.equal(a.cat().item, '');
});

test('the TV bounds include crossing cats, jumps, new arrivals and Kaya without abrupt zoom-in', () => {
  for (const [w, h] of [
    [1920, 970],
    [830, 397],
    [1100, 745],
    [2560, 825],
    [410, 610],
  ]) {
    let lens;
    const centre = { x: 960, z: 830, h: 0 };
    function frame(cats, parade = false) {
      const kaya = { x: 2690, z: 1620 };
      lens = groupLens({ cats, kaya, parade }, w, h, lens, 33);
      const { angle, pitch, focus } = lens;
      assert.ok(focus.k > 0);
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      for (const cat of parade ? [...cats, kaya] : cats) {
        const dx = cat.x - focus.x,
          dz = cat.z - focus.z;
        const sx = ((dx * cos - dz * sin) * focus.k) / w;
        const sy = (((dx * sin + dz * cos) * Math.sin(pitch) - (cat.h || 0) * Math.cos(pitch)) * focus.k) / h;
        assert.ok(Math.abs(sx) <= 0.426001, 'horizontal safe area');
        assert.ok(Math.abs(sy) <= 0.352001, 'vertical safe area');
      }
      return lens.k;
    }
    const start = frame([centre]);
    for (let i = 0; i < 32; i++) assert.equal(frame([{ ...centre, x: centre.x + i }]), start);
    for (let i = 0; i <= 110; i++) {
      const t = i / 110;
      frame([
        { x: WIDTH * t, z: DEPTH * t, h: (i % 7) * 25 },
        { x: WIDTH * (1 - t), z: DEPTH * (1 - t) },
      ]);
    }
    const spread = frame(
      Array.from({ length: 16 }, (_, i) => ({
        x: i % 2 ? 62 : WIDTH - 62,
        z: i % 4 ? DEPTH - 45 : 74,
        h: i * 12,
      })),
      true,
    );
    assert.ok(spread < start * 0.6);
    assert.ok(frame([centre]) < start * 0.8);
    for (let i = 0; i < 160; i++) frame([centre]);
    assert.ok(lens.k > start * 0.99);
  }
});

test('jumping on the stone ledge dislodges the tins and three individual swats also work', () => {
  const a = afternoon('tins', 2);
  a.go({ x: 315, z: 1085 });
  a.act('jump');
  a.wait(605);
  assert.equal(a.cat().on, 'stone');
  assert.ok(a.s.toys.slice(0, 3).some((p) => p.h > 51));
  assert.ok(a.phone(1).events.some((e) => e.kind === 'tin'));
  a.wait(2800);
  assert.ok(a.s.tricks & SIDE.tins);
  assert.equal(a.cat().pranks, 1);
  for (const p of a.s.toys.slice(0, 3)) {
    assert.equal(p.h, 0);
    assert.ok(onFloor(p.x, p.z, 14));
  }
  const b = afternoon('three shots');
  for (const x of [281, 315, 349]) {
    b.use({ x, z: 1005 }, 'bat');
    b.wait(700);
  }
  assert.ok(b.s.tricks & SIDE.tins);
  assert.equal(b.cat().pranks, 1);
});

test('credit goes to the cat who clears the ledge, even after another player goes first', () => {
  const a = afternoon('shared ledge', 2);
  for (const [x, i] of [
    [281, 0],
    [315, 0],
    [349, 1],
  ]) {
    a.use({ x, z: 1005 }, 'bat', i);
    a.wait(700);
  }
  assert.ok(a.s.tricks & SIDE.tins);
  assert.equal(a.cat().pranks, 0);
  assert.equal(a.cat(1).pranks, 1);
  assert.equal(a.s.events.find((e) => e.kind === 'trick')?.who, 'p1');
});

test('swats carry momentum through a row and old saved afternoons gain the new toys', () => {
  const a = afternoon();
  delete a.s.toys;
  assert.ok(a.phone().toys.length);
  a.use({ x: 181, z: 1085 }, 'bat');
  a.wait(450);
  const [first, second, last] = a.s.toys;
  assert.ok(first.x > 281 && second.x > 315);
  assert.ok(last.x > 470 && last.h < 51);
  assert.equal(last.owner, a.cat().id);
  assert.equal(a.s.tricks & SIDE.tins, 0);
  a.wait(4100);
  for (const p of [0, 1, 2]) assert.ok(a.s.toys[p].rest);
});

test('players can line up touches on the wool and oranges and share the result', () => {
  const a = afternoon('two shots', 2);
  a.use({ x: 706, z: 477 }, 'bat');
  a.wait(1100);
  assert.ok(a.s.tricks & SIDE.yarn);
  assert.equal(a.phone(1).kaya.say, 'Prrrr…');
  assert.ok(!a.phone(1).toys.some((p) => 'owner' in p || 'vx' in p || 'next' in p));
  a.use({ x: 2434, z: 586 }, 'bat', 1);
  a.wait(1700);
  assert.ok(a.s.tricks & SIDE.fruit);
  assert.equal(a.s.catch, 0);
  assert.equal(a.phone().tricks, a.phone(1).tricks);
  assert.equal(a.cat().pranks, 1);
  assert.equal(a.cat(1).pranks, 1);
  assert.equal(
    a.phone().toys.find((p) => p.i === 4),
    undefined,
  );
  const tv = game.projectForTv(a.s);
  assert.equal(tv.toys.length, 6);
  assert.deepEqual(
    a.phone(1).toys.find((p) => p.i === 4),
    tv.toys[4],
  );
});

test('walk-to stops short of a loose toy but steering into one nudges it', () => {
  const a = afternoon();
  const wool = { x: 745, z: 530 };
  a.go(wool);
  const d = distance(a.cat(), wool);
  assert.ok(d > 44 && d < 75);
  assert.equal(a.phone().prompt.act, 'bat');
  assert.equal(a.s.toys[3].rest, true);
  const v = move((wool.x - a.cat().x) / d, (wool.z - a.cat().z) / d);
  for (let i = 0; i < 4; i++) a.tick(order(v));
  assert.equal(a.s.toys[3].rest, false);
  assert.ok(distance(wool, a.s.toys[3]) > 9);
});

test('sixteen simultaneous directions to each map stop leave room for every cat', () => {
  const a = afternoon('void deck', 16);
  for (const [i, p] of STOPS.entries()) {
    a.tick(...players.map((c) => order({ kind: 'go', ...p }, c.id)));
    for (let n = 0; n < 530 && a.s.cats.some((c) => c.route.length); n++) a.tick();
    const expected = ['hello', 'swat', 'gong', 'tap', 'lantern', 'board'][i];
    for (const [j, c] of a.s.cats.entries()) {
      assert.equal(c.route.length, 0);
      assert.ok(safe(c));
      assert.equal(a.phone(j).prompt.act, expected);
      assert.ok(a.s.cats.every((other) => other === c || distance(other, c) > 31));
      assert.ok(Buffer.byteLength(JSON.stringify(a.phone(j))) < game.phoneSnapshotBytes - 400);
    }
    function safe(c) {
      return distance(p, c) <= 165 && onFloor(c.x, c.z);
    }
  }
});

test('the school pin brings a full room to the gong even when a drum sits just behind it', () => {
  for (const layout of [2, 3, 8, 9, 14, 15, 20, 21]) {
    const a = afternoon('328', 16, { layout, jobs: 0 });
    const { GONG } = plan(a.s);
    a.tick(...players.map((p) => order({ kind: 'go', ...GONG }, p.id)));
    for (let t = 0; t < 600 && a.s.cats.some((p) => p.route.length); t++) a.tick();
    for (const [i, cat] of a.s.cats.entries()) {
      assert.equal(cat.route.length, 0);
      assert.equal(a.phone(i).prompt.act, 'gong', 'layout ' + layout + ', cat ' + cat.id);
    }
  }
});

test('every estate links the lift to all six streets, with matching props, paths and water', () => {
  const arrangements = new Set();
  for (let layout = 0; layout < LAYOUTS; layout++) {
    const a = afternoon('tanjong', 2, { layout, jobs: 15 });
    const m = plan(a.s);
    const nav = navigation(a.s);
    arrangements.add(m.tiles.join());
    assert.equal(m.tiles[0], 0);
    assert.equal(m.tiles[4], 4);
    assert.equal(new Set(m.tiles).size, 6);
    const phone = a.phone(1);
    assert.equal(plan(phone), m);
    assert.equal(phone.jobs, a.s.jobs);
    assert.equal(m.district(phone.boat).id, 'canal');
    assert.equal(m.district(phone.things.find((p) => p.key === 'crab0')).id, 'market');
    for (const [i, stop] of m.STOPS.entries()) {
      assert.equal(m.district(stop).index, i);
      const path = nav.route(a.cat(), stop);
      assert.ok(path.length, 'route to ' + i + ' in ' + layout);
      assert.ok(distance(path.at(-1), stop) < 180);
      assert.ok(path.every((p) => m.onFloor(p.x, p.z)));
    }
    for (const f of m.FIXTURES) assert.ok(!m.onFloor(f.x, f.z));
    const water = m.FIXTURES.find((f) => f.kind === 'water');
    assert.equal(distance(water, m.LAKE), 0);
    assert.ok(m.PUPS.every((p) => m.district(p).id === 'canal' && !m.onFloor(p.x, p.z)));
  }
  assert.equal(arrangements.size, LAYOUTS);
});

test('a second solo route can be completed with all four street surprises', () => {
  const a = afternoon('Kaya', 1, { layout: 17, jobs: 15 });
  catchCrabs(a, 0);
  grow(a, 0);
  rescue(a, 0);
  rehearsal(a, 0);
  bringKayaHome(a);
  assert.equal(a.s.lights, LIT);
  festival(a);
  a.use(ARCH, 'lantern');
  a.wait(800);
  for (const stop of PARADE) {
    a.go(stop);
    a.wait(2200);
  }
  assert.ok(a.s.won);
});

test('map walks outlast the idle timeout, then a parked cat releases its find', () => {
  const a = afternoon('run-13-2', 1, { layout: 13, jobs: 2 });
  a.use(
    a.phone().things.find((t) => t.key === 'duck'),
    'take',
  );
  const before = a.s.t;
  a.go(plan(a.s).JETTY);
  assert.ok(a.s.t - before > 24000);
  assert.equal(a.cat().item, 'duck');
  a.wait(19000);
  assert.equal(a.cat().item, 'duck');
  a.wait(5200);
  assert.equal(a.cat().item, '');
  const duck = a.phone().things.find((t) => t.key === 'duck');
  assert.equal(duck.where, 'ground');
  assert.ok(plan(a.s).onFloor(duck.x, duck.z));
  a.use(duck, 'take');
  a.wait(400);
  a.use(plan(a.s).JETTY, 'drop');
  assert.ok(a.s.tricks & SIDE.duck);
});

test('the same seed deals the same streets and finds, including after an old save is read', () => {
  const layouts = new Set(),
    quests = new Set(),
    deals = new Set();
  for (let n = 0; n < 512; n++) {
    const state = game.createRound(players.slice(0, 1), 'kopi-' + n);
    const world = plan(state);
    layouts.add(state.layout);
    quests.add(state.jobs);
    const finds = state.things.filter((t) => LOST[t.key]);
    assert.equal(finds.length, 3);
    assert.equal(new Set(finds.map((f) => f.x + ',' + f.z)).size, 3);
    for (const item of finds) {
      assert.notEqual(world.district(item).index, LOST[item.key].to);
      assert.ok(world.onFloor(item.x, item.z, 23), item.key + ' at ' + item.x + ',' + item.z);
    }
    deals.add(finds.map((p) => world.district(p).id).join());
  }
  assert.equal(layouts.size, LAYOUTS);
  assert.equal(quests.size, 16);
  assert.ok(deals.size > 35);
  const old = afternoon('chat', 1).s;
  delete old.layout;
  delete old.jobs;
  delete old.finds;
  delete old.splashed;
  old.things = old.things.filter((t) => !LOST[t.key]);
  const again = game.step(game.step(old, []), []);
  const view = game.projectForPhone(again, 'p0');
  assert.equal(view.things.filter((t) => LOST[t.key]).length, 3);
  assert.equal(view.layout, 0);
  assert.equal(view.jobs, 0);
  assert.deepEqual(view.boat.x, BOARD.x);
});
test('a helper cat can water the red bed and call shy pups for a different pilot', () => {
  const a = afternoon('neighbour', 2, { layout: 17, jobs: 15 });
  const world = plan(a.s);
  const deliver = (key) => {
    const it = a.phone(1).things.find((t) => t.key === key);
    a.use(it, 'take', 1);
    a.use(world.STOPS[LOST[key].to], 'drop', 1);
    a.wait(400);
  };
  deliver('can');
  assert.equal(a.phone().bloom, 1);
  assert.equal(a.phone().water, false);
  grow(a, 0);
  deliver('duck');
  // A second cat remains on dry land while the pilot steers close.
  const shore = { x: world.LAKE.x - world.LAKE.w / 2 - 45, z: world.PUPS[0].z };
  a.go(shore, 1);
  a.use(world.JETTY, 'board', 0);
  a.wait(450);
  a.go(a.phone().pups[0], 0);
  a.wait(450);
  assert.equal(a.s.boat.aboard, 0);
  assert.equal(a.s.boat.on, a.cat(0).id);
  assert.ok(world.onFloor(a.cat(1).x, a.cat(1).z));
  a.act('meow', 1);
  a.wait(600);
  assert.ok(a.s.boat.aboard & 1);
  assert.ok(a.s.pups[0].until - a.s.t > 2000);
});

if (process.env.SOFA_EXHAUSTIVE) {
  // Use real commands for every layout and set of jobs. Rotate the order so
  // we also exercise the transitions between different pairs of streets.
  for (let layout = 0; layout < LAYOUTS; layout++) {
    test('estate ' + layout + ' supports all sixteen combinations of errands', () => {
      for (let jobs = 0; jobs < 16; jobs++) {
        const a = afternoon('run-' + layout + '-' + jobs, 1, { layout, jobs });
        const tasks = [bringKayaHome, catchCrabs, rehearsal, grow, rescue];
        const offset = (layout + jobs) % tasks.length;
        for (const task of [...tasks.slice(-offset), ...tasks.slice(0, -offset)]) task(a, 0);
        lostAndFound(a);
        lanternWalk(a);
      }
    });
  }
}

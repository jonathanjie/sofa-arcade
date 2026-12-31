/** Every puzzle's answer is made here, and checked before anyone sees it. Everything depends only on `random`. */
import { BEAM, BEAM_ROOM, GAPS, PATHS, beamEnds } from '../../../ui/party/games/nobody-got-past-us/maps.mjs';

const pick = (list, random) => list[Math.floor(random() * list.length)];
export function shuffle(list, random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/* The ropes. Iron rings stand in a circle round the stone, and a rope with `k` knots joins two rings `k` steps apart. */

const LONGEST = 5;
export const ropeCount = players => (players < 3 ? 3 : players < 9 ? 4 : 5);
/** Steps between two rings, the short way round. */
export const stepsApart = (a, b, rings) => Math.min(Math.abs(a - b), rings - Math.abs(a - b));
/** Whether two ropes cross. Rings are numbered round the circle. */
export const crosses = ([a, b], [c, d]) => {
  const inside = ring => ring > Math.min(a, b) && ring < Math.max(a, b);
  return inside(c) !== inside(d) && ![a, b].includes(c) && ![a, b].includes(d);
};

/** Every way to join these rings in pairs without two ropes crossing. */
export function* pairings(rings) {
  if (!rings.length) { yield []; return; }
  for (let i = 1; i < rings.length; i += 2) {
    for (const inner of pairings(rings.slice(1, i))) for (const outer of pairings(rings.slice(i + 1))) yield [[rings[0], rings[i]], ...inner, ...outer];
  }
}
const knotsOf = (pairs, rings) => pairs.map(([a, b]) => stepsApart(a, b, rings)).sort((a, b) => b - a);
/** All answers to a set of ropes. */
export function solveRopes({ rings, rusted, knots }) {
  const good = [...Array(rings).keys()].filter(ring => !rusted.includes(ring));
  const wanted = String([...knots].sort((a, b) => b - a));
  return [...pairings(good)].filter(pairs => String(knotsOf(pairs, rings)) === wanted);
}

export function createRopes(random, count) {
  const rings = count * 2 + 2;
  for (;;) {
    const rusted = shuffle([...Array(rings).keys()], random).slice(0, 2).sort((a, b) => a - b);
    const good = [...Array(rings).keys()].filter(ring => !rusted.includes(ring));
    const knots = knotsOf(pick([...pairings(good)], random), rings);
    // The longest rope is where to start, and it needs a longer rope than its neighbours to be worth a thought.
    if (knots[0] > LONGEST || knots[0] < 3 || (count > 3 && knots[1] < 2)) continue;
    const answers = solveRopes({ rings, rusted, knots });
    if (answers.length !== 1) continue;
    const answer = answers[0].toSorted((a, b) => stepsApart(...b, rings) - stepsApart(...a, rings));
    // The ropes lie about in no order. `answer` matches the longest first.
    return { rings, rusted, knots: shuffle(knots, random), answer };
  }
}

/* The seal. Corners are 0 top left, 1 top right, 2 bottom left, 3 bottom right. A hook is 0 to the left or 1 to the right. */

export const SEAL_POSTS = Object.freeze(['gate', 'olive', 'well', 'rock']);
/** What to cut on the stamp, so that it prints what the posts show. */
export const mirrored = ({ corner, hook, dots }) => ({ corner: corner ^ 1, hook: 1 - hook, dots });

export function createSeal(random) {
  const corners = shuffle([0, 1, 2, 3], random);
  const dots = shuffle([0, 1, 2, 3], random);
  // Two hooks each way, so no single guess is right for all of them.
  const hooks = shuffle([0, 0, 1, 1], random);
  const posts = Object.fromEntries(SEAL_POSTS.map((place, n) => [place, { corner: corners[n], hook: hooks[n], dots: dots[n] }]));
  const answer = [];
  for (const post of Object.values(posts)) { const { corner, ...cut } = mirrored(post); answer[corner] = cut; }
  return { posts, answer };
}
export const sealMatches = (cut, answer) => cut.filter(({ hook, dots }, corner) => hook === answer[corner].hook && dots === answer[corner].dots).length;

/* The bells. Notes run from 0, the lowest, to 3. */

export const pathCount = players => (players < 5 ? 3 : players < 9 ? 4 : 5);
export function createBells(random, count) {
  const paths = PATHS.slice(0, count);
  // The fifth path borrows a note from another, and either of those two bells fits either path.
  const spread = shuffle([0, 1, 2, 3].slice(0, Math.min(count, 4)), random);
  const notes = shuffle(count > 4 ? [...spread, pick(spread, random)] : spread, random);
  const posts = Object.fromEntries(paths.map((place, n) => [place, notes[n]]));
  let bells;
  do bells = shuffle(notes, random); while (bells.every((note, n) => note === notes[n]));
  return { posts, bells };
}

/* The rocks, 1 to 4 blocks high. */

export const gapCount = players => (players < 9 ? 3 : 5);
export function createGaps(random, count) {
  for (;;) {
    const fills = Array.from({ length: count }, () => Array.from({ length: 2 }, () => 1 + Math.floor(random() * 4)));
    const rocks = fills.flat();
    const needs = fills.map(([a, b]) => a + b);
    if (new Set(rocks).size < 3 || needs.some(need => need < 3) || new Set(needs).size < 2) continue;
    return { needs: Object.fromEntries(GAPS.slice(0, count).map((place, n) => [place, needs[n]])), rocks: shuffle(rocks, random) };
  }
}
/** Which gap each of these rocks can go into so that every gap is full and none is left, or null. `needs` is a list. */
export function fillGaps(rocks, needs) {
  const order = rocks.map((size, n) => [size, n]).sort((a, b) => b[0] - a[0]);
  const left = [...needs];
  const at = [];
  const place = i => {
    if (i === order.length) return left.every(need => !need);
    const [size, n] = order[i];
    return left.some((need, gap) => {
      if (need < size || left.indexOf(need) < gap) return false;
      left[gap] -= size;
      at[n] = gap;
      if (place(i + 1)) return true;
      left[gap] += size;
      return false;
    });
  };
  return place(0) ? at : null;
}

/* The knocks: three groups of one to three taps. */

export const FRIEND_KNOCKS = 4;
const ALL_KNOCKS = [1, 2, 3].flatMap(a => [1, 2, 3].flatMap(b => [1, 2, 3].map(c => [a, b, c])));
const differ = (a, b) => a.filter((count, n) => count !== b[n]).length;
export const sameKnock = (a, b) => !differ(a, b);
export const patrolCount = players => (players < 2 ? 1 : players < 9 ? 2 : 3);

/** `wall` is what is scratched upstairs. `visits` is everyone who will come, in order. The last is always Cleopas and his companion. */
export function createKnocks(random, players) {
  const wall = shuffle(ALL_KNOCKS, random).slice(0, FRIEND_KNOCKS);
  const order = shuffle([...wall.keys()], random);
  // Five to nine people in all.
  const people = shuffle([1 + Math.floor(random() * 3), 1 + Math.floor(random() * 2), 1 + Math.floor(random() * 2)], random).concat(2);
  const friends = order.map((knock, n) => ({ friend: knock, groups: wall[knock], people: people[n] }));
  // The first knock may be a stranger's. Even a large room must listen
  // instead of alternating open / still by rote. Never follow a patrol
  // with a second patrol, or interrupt the final two travellers.
  const slots = shuffle([0, 1, 2, 3], random).slice(0, patrolCount(players));
  // A patrol might have heard any visitor who has already come inside.
  // In a group encounter both an exact replay and a close imitation.
  const echoes = slots.filter(slot => slot > 0);
  const copied = players === 1 && random() < .5 ? null : echoes[0];
  const visits = friends.slice(0, 3);
  for (const slot of slots.sort((a, b) => b - a)) {
    let groups;
    if (slot === copied) {
      groups = pick(friends.slice(0, slot), random).groups;
    } else {
      // Imitate someone still expected. Even if all three possible final
      // beats occur on the wall there are six one-group changes, at most
      // three claimed by other friends.
      const target = pick(friends.slice(slot), random).groups;
      const candidates = ALL_KNOCKS.filter(knock => differ(knock, target) === 1
        && wall.every(friend => !sameKnock(knock, friend))
        && visits.every(visitor => !sameKnock(knock, visitor.groups)));
      groups = pick(candidates, random);
    }
    visits.splice(slot, 0, { friend: null, groups, people: 0 });
  }
  return { wall, visits: [...visits, friends[3]] };
}

/* The beam. It is moved by hand, so the way must leave room for hands that shake. */

const HALF = BEAM.length / 2;
const [WEST, NORTH, EAST, SOUTH] = BEAM_ROOM;
/** The gap a route must keep, beyond the beam's own thickness. */
const SHAKY = 0.16;

/** Whether a beam here touches a wall or a thing. `room` holds `[x, z, wide, deep]`, and `spare` is extra space all round. */
export function beamHits(beam, room, spare = 0) {
  const thick = BEAM.thick / 2 + spare;
  const [[x0, z0], [x1, z1]] = beamEnds(beam);
  if (Math.min(x0, x1) < WEST + spare || Math.max(x0, x1) > EAST - spare || Math.min(z0, z1) < NORTH + spare || Math.max(z0, z1) > SOUTH - spare) return true;
  return room.some(([x, z, wide, deep]) => {
    // Turn the box into the beam's own axes and test both pairs of sides.
    const [dx, dz] = [x - beam.x, z - beam.z];
    const [sin, cos] = [Math.sin(beam.a), Math.cos(beam.a)];
    const [w, d] = [wide / 2, deep / 2];
    return Math.abs(dx * sin + dz * cos) < HALF + spare + w * Math.abs(sin) + d * Math.abs(cos)
      && Math.abs(dx * cos - dz * sin) < thick + w * Math.abs(cos) + d * Math.abs(sin)
      && Math.abs(dx) < w + HALF * Math.abs(sin) + thick && Math.abs(dz) < d + HALF * Math.abs(cos) + thick;
  });
}

const STEP = 0.4;
const TURNS = 12;
const TURN = Math.PI / TURNS;
/** The nearest way to say an angle, because a beam has no front. */
export const flat = a => a - Math.round(a / Math.PI) * Math.PI;
/** On its hooks across the street door, or near enough to drop there. */
export const beamHome = ({ x, z, a }) => x < BEAM.home.x + 0.35 && Math.abs(z - BEAM.home.z) < 0.5 && Math.abs(flat(a)) < 0.16;

/**
 * The shortest way to the street door, as a list of beams, or null. It never comes nearer than `spare` to anything.
 * With `hinge`, the beam only swings round that end's handle: Tirzah holds it still while one player walks the other round.
 * Without, two or more people swing it any way they like.
 */
export function beamRoute(from, room, spare = SHAKY, hinge = null) {
  const pace = hinge ? STEP / 2 : STEP;
  const at = ([i, j, k]) => ({ x: BEAM.home.x + i * pace, z: BEAM.home.z + j * pace, a: k * TURN });
  const key = ([i, j, k]) => (i + 100) * 1e5 + (j + 100) * 100 + ((k % TURNS) + TURNS) % TURNS;
  const swing = ([i, j, k], by) => {
    if (!hinge) return [i, j, k + by];
    const [a, b] = [k * TURN, (k + by) * TURN];
    return [Math.round(i + hinge * (Math.sin(a) - Math.sin(b)) / pace), Math.round(j + hinge * (Math.cos(a) - Math.cos(b)) / pace), k + by];
  };
  const snap = [Math.round((from.x - BEAM.home.x) / pace), Math.round((from.z - BEAM.home.z) / pace), Math.round(from.a / TURN)];
  const came = new Map([[key(snap), null]]);
  const queue = [snap];
  // Close to the door the beam has to touch the wall, so only the first and last stretch may come nearer.
  const free = node => { const beam = at(node); return !beamHits(beam, room, spare) || (beam.x < 1 && !(node[2] % TURNS) && !beamHits(beam, room, 0.01)); };
  // A swing is a wide sweep, so look at the places between its start and its end too.
  const sweeps = (from, to) => [1 / 3, 2 / 3].every(part => {
    const [a, b] = [at(from), at(to)];
    const turned = a.a + (b.a - a.a) * part;
    const spot = hinge ? { x: a.x + hinge * (Math.sin(a.a) - Math.sin(turned)), z: a.z + hinge * (Math.cos(a.a) - Math.cos(turned)) } : { x: a.x, z: a.z };
    return !beamHits({ ...spot, a: turned }, room, Math.min(spare, spot.x < 1 ? 0.01 : spare));
  });
  for (let n = 0; n < queue.length; n++) {
    const node = queue[n];
    const [i, j, k] = node;
    if (!i && !j && !(k % TURNS)) {
      const route = [];
      for (let step = node; step; step = came.get(key(step))) route.unshift(at(step));
      return route;
    }
    for (const next of [[i - 1, j, k], [i + 1, j, k], [i, j - 1, k], [i, j + 1, k], swing(node, 1), swing(node, -1)]) {
      if (came.has(key(next)) || !free(next) || (next[2] !== k && !sweeps(node, next))) continue;
      came.set(key(next), node);
      queue.push(next);
    }
  }
  return null;
}
const START_X = BEAM.home.x + 20 * STEP;

/** A pillar and a table that make people swing the beam, and always leave a way. */
export function createBeam(random, players = 2) {
  for (;;) {
    const pillar = [3 + random() * 2.4, 11.2 + random() * 2.6, 0.9, 0.9].map(n => Math.round(n * 10) / 10);
    const upright = random() < 0.5;
    const table = [2.6 + random() * 4.4, 9.4 + random() * 6.2, upright ? 0.9 : 1.9, upright ? 1.9 : 0.9].map(n => Math.round(n * 10) / 10);
    const room = [pillar, table];
    // People must be able to walk between the two, and to the door.
    if (Math.abs(pillar[0] - table[0]) < (pillar[2] + table[2]) / 2 + 0.9 && Math.abs(pillar[1] - table[1]) < (pillar[3] + table[3]) / 2 + 0.9) continue;
    const beam = { x: START_X, z: BEAM.home.z + Math.round((random() - 0.5) * 5) * STEP, a: 0 };
    if (beamHits(beam, room, SHAKY)) continue;
    const route = beamRoute(beam, room);
    if (!route || route.length > 62) continue;
    // Sliding straight across must not be enough.
    if (!route.some(({ a }) => Math.abs(flat(a)) > 0.5)) continue;
    // One player can only slide it, or swing it round Tirzah's hands, and may have taken either end.
    const reach = (BEAM.length - 1) / 2;
    if (players < 2 && (!beamRoute(beam, room, SHAKY, reach) || !beamRoute(beam, room, SHAKY, -reach))) continue;
    return { room, beam };
  }
}

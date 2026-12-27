import { distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { BLOCK_W, BLOCK_D } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { receivers, station, perches, pool } from '../../../ui/party/games/void-deck-cats/night-garden.mjs';
import { noise } from './reactions.mjs';

function receiver(s, g) {
  return receivers[station(s, g.score + Number(!!g.until))];
}

function relay(s, g, c) {
  if (s.t < g.lock || distance(c, receiver(s, g)) > 112) return;
  if (g.until) {
    if (s.t > g.until) return;
    const other = s.cats.find((cat) => cat.id === g.caller && cat !== c);
    if (other) other.help++;
    c.help++;
    g.score++;
    g.until = 0;
    g.caller = null;
    g.extra = other ? 2000 : 0;
    noise(s, c, other ? 'trick' : 'ding', other ? 'Double act!' : g.score + '/3', 1150);
  } else {
    const start = receiver(s, g);
    g.caller = c.id;
    const end = receivers[station(s, g.score + 1)];
    g.until = s.t + (distance(start, end) > 700 ? 9000 : 6800) + g.extra;
    noise(s, end, 'bell', '', 1000, c.id);
  }
  // One call, one reply, even when a whole room meows on the same tick.
  g.lock = s.t + 550;
}

export const home = {
  start: () => ({ score: 0, until: 0, lock: 0, caller: null, extra: 0 }),
  view: (s, g) => ({ score: g.score, until: g.until }),
  prompt(s, g, c) {
    const spot = receiver(s, g);
    if (distance(c, spot) > 112) return null;
    return { act: 'festival', label: g.until ? 'Answer' : 'Call', key: g.until ? 'line-answer' : 'line-call', spot };
  },
  paw: relay,
  call(s, g, c, splash) {
    if (!splash) relay(s, g, c);
  },
  tick(s, g) {
    if (!g.until || s.t <= g.until) return;
    noise(s, receiver(s, g), 'plate', 'Missed it!', 1350);
    g.until = 0;
    g.caller = null;
    g.extra = Math.min(g.extra + 3500, 17500);
  },
};

function leader(s, g, i) {
  return s.cats.find((c) => c.id === g.owners[i] && c.look === g.guides[i]);
}

function mothAction(s, g, c) {
  for (let i = 0; i < 3; i++) {
    if (g.guides[i] < 0 || g.guides[i] === c.look) continue;
    const spot = pool(s, i);
    if (distance(c, spot) > 123) continue;
    const cat = leader(s, g, i);
    if (cat && !cat.leap && distance(cat, spot) <= 104) return { i, spot, cat };
  }
  if (g.guides.includes(c.look)) return;
  const points = perches(s);
  const i = points.findIndex((p, j) => g.guides[j] === -1 && distance(p, c) <= 116);
  if (i >= 0) return { i, spot: points[i] };
}

function coax(s, g, c) {
  const action = mothAction(s, g, c);
  if (!action) return;
  const { i, cat } = action;
  if (cat) return settle(s, g, i, cat, c);
  g.guides[i] = c.look;
  g.owners[i] = c.id;
  g.last[i] = s.t;
  noise(s, c, 'wings', '', 650);
}

function settle(s, g, i, cat, helper) {
  g.guides[i] = -2;
  g.owners[i] = null;
  g.settle[i] = 0;
  g.score++;
  cat.help++;
  if (helper) helper.help++;
  noise(s, pool(s, i), 'ding', g.score + '/3', 1250, cat.id);
}

export const garden = {
  start: () => ({
    score: 0,
    guides: [-1, -1, -1],
    owners: [null, null, null],
    last: [0, 0, 0],
    settle: [0, 0, 0],
  }),
  view: (s, g) => ({ score: g.score, guides: [...g.guides], settle: [...g.settle] }),
  prompt(s, g, c) {
    const action = mothAction(s, g, c);
    return action ? { act: 'festival', label: 'Coax', key: 'moth' + action.i, spot: action.spot } : null;
  },
  paw: coax,
  call(s, g, c, splash) {
    if (!splash) coax(s, g, c);
  },
  tick(s, g) {
    const { x, z } = plan(s).STREETS[3];
    for (let i = 0; i < 3; i++) {
      if (g.guides[i] < 0) continue;
      const cat = leader(s, g, i);
      const still = cat && !cat.leap && !cat.ride && Math.hypot(cat.vx, cat.vz) < 34;
      if (cat && !still) g.last[i] = s.t;
      // The shortest walk round the outer flowerbeds can briefly use the
      // neighbouring footpath. Release a guide only on a real departure.
      if (
        !cat ||
        cat.x < x - 320 ||
        cat.x > x + BLOCK_W + 320 ||
        cat.z < z - 320 ||
        cat.z > z + BLOCK_D + 320 ||
        s.t - g.last[i] > 18000
      ) {
        g.guides[i] = -1;
        g.owners[i] = null;
        g.settle[i] = 0;
        continue;
      }
      if (still && distance(cat, pool(s, i)) <= 104) {
        g.settle[i] ||= s.t;
        if (s.t - g.settle[i] >= 1500) settle(s, g, i, cat);
      } else g.settle[i] = 0;
    }
  },
};

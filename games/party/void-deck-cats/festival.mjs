import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { ARCH, LIT } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { noise, say } from './reactions.mjs';
import { home, garden } from './night-garden.mjs';
import { market, school } from './night-court.mjs';
import { canal } from './night-canal.mjs';

// Street IDs stay put even when the blocks switch places. Never consume
// the generator that drives the birds or residents to choose a programme.
const stalls = [home, market, school, garden, null, canal];
const streets = [0, 1, 2, 3, 5];

export function programme(seed, previous) {
  const pool = streets.filter((i) => !previous?.includes(i));
  const order = [];
  let n = seed;
  while (order.length < 3) {
    // Bring back just one familiar game on a return visit.
    if (!pool.length) pool.push(...previous);
    const i = n % pool.length;
    n = Math.floor(n / pool.length);
    order.push(pool.splice(i, 1)[0]);
  }
  return order;
}

export function festivalAction(s, c, method, key) {
  if (!s.night?.at || s.parade) return;
  const i = plan(s).district(c).index;
  const game = s.night.games[i];
  if (game?.score < 3) return stalls[i][method]?.(s, game, c, key);
}

export function festivalStep(s, dt) {
  const n = s.night;
  if (!n || s.lights !== LIT || s.parade) return;
  const host = s.people.find((p) => p.id === 'ahma');
  if (!n.at) {
    n.at = s.t;
    for (const i of n.order) n.games[i] = stalls[i].start(s);
    say(s, host, 'The night stalls are open!', 4600);
    noise(s, ARCH, 'parade', 'Lantern festival · Three stamps for Kaya', 4500);
    return;
  }
  for (const i of n.order) {
    const game = n.games[i];
    if (game.score < 3) stalls[i].tick?.(s, game, dt);
    if (game.score === 3 && !n.stamps.includes(i)) {
      n.stamps.push(i);
      noise(s, plan(s).STOPS[i], 'light', 'A stamp for Kaya · ' + n.stamps.length + '/3', 2250);
      if (n.stamps.length === n.order.length) {
        say(s, host, 'Bring the little one over!', 5800);
        noise(s, ARCH, 'parade', 'Meet in Lantern square!', 3900);
      }
    }
  }
}

export function viewFestival(s) {
  const { seed, order, at, games, stamps } = s.night;
  const view = {};
  if (!s.parade) for (const i of order) view[i] = stalls[i].view(s, games[i]);
  return { seed, order: [...order], at, games: view, stamps: [...stamps] };
}

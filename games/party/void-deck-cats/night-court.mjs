import { distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { BLOCK_D, BLOCK_W } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import {
  canSteady,
  court,
  FLIGHT,
  fruitBarrow,
  steadyPartner,
  swing,
  throughHoop,
} from '../../../ui/party/games/void-deck-cats/night-court.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { noise } from './reactions.mjs';

function credit(s, ids) {
  for (const c of s.cats) if (ids.includes(c.id)) c.help++;
}

const prompt = (label, key, { x, z }) => ({ act: 'festival', label, key, spot: { x, z } });
const readyFruit = (s, g, c, r) => {
  let choice;
  for (const f of g.fruit) {
    if (!f || f.until > s.t) continue;
    const d = distance(f, c);
    if (d < r) {
      choice = f;
      r = d;
    }
  }
  return choice;
};

// A straight roll covers about two thirds of a lane. Stand behind the
// fruit to send it home, or bank it off the stall. A pounce goes farther.
function send(s, g, c, f, speed, pull = false) {
  const { basket } = fruitBarrow(s);
  const dx = basket.x - f.x,
    dz = basket.z - f.z;
  const range = Math.max(distance(f, basket), 1);
  const gap = Math.max(distance(f, c), 1);
  let x = (f.x - c.x) / gap,
    z = (f.z - c.z) / gap;
  if (pull) {
    if (gap < 33) return;
    x *= -1;
    z *= -1;
  } else if (gap < 29 || (x * dx + z * dz) / range > 0.66) {
    x = dx / range;
    z = dz / range;
  }
  f.vx = x * speed;
  f.vz = z * speed;
  f.until = s.t + 310;
  if (!f.players.includes(c.id)) f.players = [...f.players.slice(-15), c.id];
  noise(s, f, pull ? 'land' : 'swat', '', 450, c.id);
}

// Resolve each axis separately so brushing a crate slides the fruit along
// the planks. All three fruits stay inside this market, including on a
// mirrored map. A helper can meow to draw one out of a tight corner.
function roll(s, f, dt) {
  const world = plan(s);
  const market = world.STREETS[1];
  const onTiles = (x, z) =>
    x > market.x + 68 &&
    x < market.x + BLOCK_W - 68 &&
    z > market.z + 341 &&
    z < market.z + BLOCK_D - 68 &&
    world.onFloor(x, z, 31);
  const startX = f.x,
    startZ = f.z;
  const x = startX + f.vx * dt,
    z = startZ + f.vz * dt;
  if (onTiles(x, f.z)) f.x = x;
  else {
    // A square-on bank spins along the stall apron, back into the
    // open cross aisle. A glancing blow keeps its tangential momentum.
    if (Math.abs(f.vz) < Math.abs(f.vx) * 0.55) {
      f.vz = Math.sign(market.z + 700 - f.z) * Math.abs(f.vx) * 0.91;
      f.vx *= -0.19;
    } else f.vx *= -0.58;
  }
  if (onTiles(f.x, z)) f.z = z;
  else {
    if (Math.abs(f.vx) < Math.abs(f.vz) * 0.55) {
      f.vx = Math.sign(market.x + BLOCK_W / 2 - f.x) * Math.abs(f.vz) * 0.91;
      f.vz *= -0.19;
    } else f.vz *= -0.58;
  }
  const speed = Math.hypot(f.vx, f.vz);
  // Accumulate the actual distance travelled along each axis. On a bank
  // the husk can reverse or slide without spinning through the plank.
  const turn = Math.PI * 2;
  f.angle = (turn + f.angle + (f.x - startX) / 32) % turn;
  f.pitch = (turn + (f.pitch ?? 0) + (f.z - startZ) / 32) % turn;
  // Rolling resistance brings it to a complete stop in under two seconds.
  const friction = Math.max(0, 1 - (360 * dt) / Math.max(1, speed));
  f.vx *= friction;
  f.vz *= friction;
}

export const market = {
  start(s) {
    return {
      score: 0,
      fruit: fruitBarrow(s).starts.map((p, i) => ({
        ...p,
        i,
        angle: 0,
        pitch: 0,
        vx: 0,
        vz: 0,
        until: 0,
        players: [],
      })),
    };
  },
  view(s, g) {
    return {
      score: g.score,
      fruit: g.fruit.map(
        (f) => f && [Math.round(f.x), Math.round(f.z), Math.round(10 * f.angle), Math.round(10 * (f.pitch ?? 0))],
      ),
    };
  },
  prompt(s, g, c) {
    const f = readyFruit(s, g, c, 112);
    return f ? prompt('Roll', 'market' + f.i, f) : null;
  },
  paw(s, g, c, key) {
    const f = readyFruit(s, g, c, 112);
    if (f && key === 'market' + f.i) send(s, g, c, f, 508);
  },
  call(s, g, c) {
    const f = readyFruit(s, g, c, 265);
    if (f) send(s, g, c, f, Math.min(344, Math.sqrt(615 * distance(f, c))), true);
  },
  land(s, g, c) {
    const f = readyFruit(s, g, c, 96);
    if (f) send(s, g, c, f, 677);
  },
  tick(s, g, dt) {
    const { basket } = fruitBarrow(s);
    for (const f of g.fruit) {
      if (!f || (!f.vx && !f.vz)) continue;
      roll(s, f, dt);
      if (distance(f, basket) > 89) continue;
      credit(s, f.players);
      g.fruit[f.i] = null;
      g.score++;
      noise(s, basket, 'bell', '', 850, f.players.at(-1));
    }
  },
};

function kick(s, g, c) {
  if (g.kick) return;
  g.aim = Math.round(swing(s, g));
  g.kick = s.t;
  g.striker = c.id;
  noise(s, c, 'kick', '', 450, c.id);
}

function steady(s, g, c, hoop) {
  g.hold = s.t + 1700;
  g.helper = c.id;
  noise(s, hoop, 'gong', '', 650, c.id);
}

export const school = {
  start: () => ({ score: 0, kick: 0, aim: 0, hold: 0, helper: '', striker: '' }),
  view(s, g) {
    return { score: g.score, ...(g.kick ? { kick: g.kick, aim: g.aim } : {}), ...(g.hold ? { hold: g.hold } : {}) };
  },
  prompt(s, g, c) {
    const lane = court(s, g);
    if (g.kick || distance(c, lane.spot) >= 116) return null;
    if (steadyPartner(s, g, c, lane)) return prompt('Steady', 'school-hold', lane.hoop);
    return prompt('Kick', 'school' + lane.i, lane.spot);
  },
  paw(s, g, c, key) {
    const lane = court(s, g);
    if (distance(c, lane.spot) >= 116) return;
    if (key === 'school-hold' && steadyPartner(s, g, c, lane)) steady(s, g, c, lane.hoop);
    if (key === 'school' + lane.i) kick(s, g, c);
  },
  land(s, g, c) {
    if (distance(c, court(s, g).spot) < 100) kick(s, g, c);
  },
  call(s, g, c) {
    const { hoop } = court(s, g);
    if (canSteady(s, g) && distance(c, hoop) <= 126) steady(s, g, c, hoop);
  },
  tick(s, g) {
    if (!g.kick) return;
    const { hoop } = court(s, g);
    const elapsed = s.t - g.kick;
    if (elapsed < FLIGHT) return;
    // The lit target is narrower than the scoring window, leaving a little
    // room for network latency at either side of the swing.
    if (throughHoop(g)) {
      const ids = [g.striker];
      if (g.kick < g.hold) ids.push(g.helper);
      credit(s, ids);
      noise(s, hoop, 'bell', '', 850, g.striker);
      g.score++;
      g.hold = 0;
      g.helper = '';
    } else {
      if (elapsed === FLIGHT) noise(s, hoop, 'land', '', 450, g.striker);
      if (elapsed < FLIGHT * 2) return;
    }
    g.striker = '';
    g.kick = 0;
  },
};

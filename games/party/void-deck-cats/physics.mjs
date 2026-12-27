import {
  BACK_WALL,
  DEPTH,
  FIXTURES,
  NEST,
  PLAYTHINGS,
  SIDE,
  WIDTH,
  clamp,
  distance,
  inside,
} from '../../../ui/party/games/void-deck-cats/block.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import { noise, say, trick } from './reactions.mjs';

// Mass and damping matter much more than size. Wool comes to a soft stop.
// The oranges bounce and the empty tins ring as they clear the stone ledge.
const materials = {
  tin: { mass: 0.55, drag: 2.34, bounce: 0.34, strike: 553, lift: 203 },
  yarn: { mass: 0.86, drag: 1.91, bounce: 0.17, strike: 415, lift: 95 },
  orange: { mass: 1.22, drag: 1.43, bounce: 0.51, strike: 433, lift: 151 },
};
const ledge = FIXTURES.find((o) => o.kind === 'stone');
export function playthings(s) {
  return PLAYTHINGS.map(({ x, z, h }) => ({
    ...plan(s).shift({ x, z }),
    h,
    vx: 0,
    vz: 0,
    vy: 0,
    roll: 0,
    face: 0,
    owner: '',
    next: 0,
    contact: 0,
    rest: true,
  }));
}

// All dimensions and trials stay in the host simulation. Only motion and
// orientation go out over the wire. Items near the frame edge stay in view.
export function visibleToys(s, visible) {
  const out = [];
  for (const [i, p] of (s.toys ?? playthings(s)).entries()) {
    if (!visible(p)) continue;
    out.push({
      i,
      x: Math.round(p.x),
      z: Math.round(p.z),
      h: Math.round(p.h),
      roll: +p.roll.toFixed(2),
      face: +p.face.toFixed(2),
    });
  }
  return out;
}
function sound(s, p, kind) {
  if (p.next > s.t) return;
  p.next = s.t + (kind === 'tin' ? 155 : 205);
  noise(s, p, kind, '', 350, p.owner);
}

export function swat(s, c, i, force = 1) {
  const p = s.toys[i],
    { kind } = PLAYTHINGS[i],
    mat = materials[kind];
  const gap = distance(c, p);
  const x = gap > 4 ? (p.x - c.x) / gap : c.dx,
    z = gap > 4 ? (p.z - c.z) / gap : c.dz;
  const v = mat.strike * force;
  Object.assign(p, { vx: x * v, vz: z * v, vy: mat.lift * force, owner: c.id, contact: s.t + 270, rest: false });
  sound(s, p, kind);
}

// Four substeps keep even a full swat smaller than a tin radius. A toy can
// leave a low surface in mid-air, land on it or bounce off its solid edge.
function surface(s, x, z, r) {
  if (x < r || z < BACK_WALL + r || x > WIDTH - r || z > DEPTH - r) return Infinity;
  let top = 0;
  for (const f of plan(s).FIXTURES) {
    if (Math.abs(x - f.x) >= f.w / 2 + r || Math.abs(z - f.z) >= f.d / 2 + r) continue;
    if (f.kind === 'water') return Infinity;
    top = Math.max(top, f.h);
  }
  return top;
}
function integrate(s, p, i, dt) {
  const { kind, r } = PLAYTHINGS[i];
  const mat = materials[kind];
  let impact = false;
  const x = p.x + dt * p.vx,
    z = p.z + dt * p.vz;
  if (surface(s, x, p.z, r) <= p.h + 0.01) p.x = x;
  else {
    impact = Math.abs(p.vx) > 135;
    p.vx *= -0.62;
  }
  if (surface(s, p.x, z, r) <= p.h + 0.01) p.z = z;
  else {
    impact ||= Math.abs(p.vz) > 135;
    p.vz *= -0.62;
  }
  const floor = surface(s, p.x, p.z, r);
  p.vy -= 1420 * dt;
  p.h += p.vy * dt;
  if (p.h <= floor) {
    impact ||= p.vy < -98;
    p.h = floor;
    p.vy = p.vy < -69 ? -p.vy * mat.bounce : 0;
  }
  if (impact) sound(s, p, kind);
  const damp = Math.exp(-dt * (p.h > floor ? 0.31 : mat.drag));
  p.vx *= damp;
  p.vz *= damp;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 4) p.face = Math.atan2(p.vx, p.vz);
  p.roll = (p.roll + (speed * dt) / r) % (Math.PI * 2);
  if (!p.vy && p.h === floor && speed < 7) {
    p.vx = p.vz = 0;
    p.rest = true;
  }
}

// Only apply impulse while approaching. A moving toy can pass ownership
// along an entire row of tins without a second press or a second scorer.
function contact(s, a, b, i, j) {
  const p = PLAYTHINGS[i],
    q = PLAYTHINGS[j];
  if (Math.abs(a.h - b.h) > p.r + q.r) return;
  const d = distance(a, b);
  if (d > p.r + q.r || !d) return;
  const nx = (b.x - a.x) / d,
    nz = (b.z - a.z) / d;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return;
  const ma = materials[p.kind].mass,
    mb = materials[q.kind].mass;
  const impulse = (1.81 * closing) / (ma + mb);
  if (Math.abs(a.vx * nx + a.vz * nz) > Math.abs(b.vx * nx + b.vz * nz)) b.owner = a.owner;
  else a.owner = b.owner;
  a.vx -= impulse * mb * nx;
  a.vz -= impulse * mb * nz;
  b.vx += impulse * ma * nx;
  b.vz += impulse * ma * nz;
  a.rest = b.rest = false;
  if (closing > 100) sound(s, b, q.kind);
}
function onLedge(p, i) {
  return PLAYTHINGS[i].kind === 'tin' && inside(p, ledge, PLAYTHINGS[i].r);
}
function prank(s, p, i) {
  const { kind } = PLAYTHINGS[i];
  const owner = s.cats.find((c) => c.id === p.owner);
  if (kind === 'tin' && !(s.tricks & SIDE.tins) && !s.toys.some(onLedge)) {
    trick(s, owner, SIDE.tins, 'Three down!', p);
    if (s.people[0].mode === 'chess') say(s, s.people[0], 'Shhh! I’m thinking.');
  }
  if (kind === 'yarn' && !(s.tricks & SIDE.yarn) && distance(p, NEST) < 97) {
    trick(s, owner, SIDE.yarn, 'A ball for the little one!', p);
    if (distance(s.kaya, NEST) < 125) {
      s.kaya.say = 'Prrrr…';
      s.kaya.yelp = s.t + 1800;
      noise(s, s.kaya, 'reply');
    }
  }
  if (kind === 'orange' && !(s.tricks & SIDE.fruit) && distance(p, plan(s).TUB) < 122) {
    trick(s, owner, SIDE.fruit, 'A squeeze of citrus!', p);
    say(
      s,
      s.people.find((w) => w.id === 'hock'),
      'I said crabs!',
    );
  }
}

export function tumble(s, dt) {
  let awake = false;
  for (const [i, p] of s.toys.entries()) {
    const { r } = PLAYTHINGS[i];
    if (p.contact <= s.t)
      for (const c of s.cats) {
        // A tap-to-walk route can pass a toy to line up a shot. Running
        // into one with the stick or landing on it is itself a physical hit.
        if (c.hide || c.ride || c.leap || c.route.length || Math.abs(c.h - p.h) > 19 || distance(c, p) > r + 28)
          continue;
        const velocity = Math.hypot(c.vx, c.vz);
        const landing = c.lift > s.t;
        if (!landing && (velocity < 38 || (p.x - c.x) * c.vx + (p.z - c.z) * c.vz < 0)) continue;
        swat(s, c, i, landing ? 1.08 : clamp(velocity / 540, 0.22, 0.53));
        break;
      }
    if (!p.rest) awake = true;
  }
  if (!awake) return;
  for (let step = 0; step < 4; step++) {
    for (const [i, p] of s.toys.entries()) {
      if (p.rest) continue;
      // Only the tin crossing the edge can finish the shared trick.
      const wasOnLedge = onLedge(p, i);
      integrate(s, p, i, dt / 4);
      if (p.owner && (PLAYTHINGS[i].kind !== 'tin' || (wasOnLedge && !onLedge(p, i)))) prank(s, p, i);
    }
    for (const [i, p] of s.toys.entries()) {
      for (let j = i + 1; j < s.toys.length; j++) {
        const q = s.toys[j];
        if (!p.rest || !q.rest) contact(s, p, q, i, j);
      }
    }
  }
}

import { noise, removeItem, say, trick } from './reactions.mjs';
import { settled, streetCall, streetLife } from './street-life.mjs';
import { FLAG } from '../../../ui/party/games/void-deck-cats/districts.mjs';
/** The people of 328 follow places and things. No script owns the cats. */
import {
  BASKET,
  BELL,
  MAT,
  NEST,
  NEEDS,
  RACK,
  SEAT,
  SIDE,
  SLIPPER,
  TRAY,
  WISHES,
  distance,
  objectAt,
} from '../../../ui/party/games/void-deck-cats/block.mjs';
import { navigation } from './paths.mjs';

const KLAXON = { x: 377, z: 228 };
const close = (a, b, r) => distance(a, b) < r;
const random = (s) => {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
  return s.seed / 4294967296;
};
export const thing = (s, key) => s.things.find((t) => t.key === key);
const catOf = (s, key) => s.cats.find((c) => c.item === key);
// Reaching the mat protects the gift for as long as the Give action
// is available. Both the resident and the phone use this same rule.
export const giftForKaya = (cat) => distance(cat, NEST) <= 125 && WISHES.find((w) => w.key === cat.item);
const picked = (s, key) => s.done & WISHES.find((w) => w.key === key).bit;
const idle = (p) => {
  p.walk = false;
  p.path = [];
};

export function scatter(s, at, radius) {
  const { landing } = navigation(s);
  let count = 0;
  for (const [i, b] of s.birds.entries()) {
    if (!close(b, at, radius)) continue;
    if (!i && thing(s, 'fish').where === 'bird') {
      removeItem(s, thing(s, 'fish'), landing(b, 14));
      noise(s, b, 'drop');
    }
    const dx = b.x - at.x,
      dz = b.z - at.z;
    const length = Math.max(1, Math.hypot(dx, dz));
    const target = landing(
      {
        x: b.x + (dx / length) * 290 + (random(s) - 0.5) * 180,
        z: b.z + (dz / length) * 225 + (random(s) - 0.5) * 180,
      },
      12,
    );
    Object.assign(b, { target, until: s.t + 3700 + i * 180, flap: s.t + 1300, course: 'flee' });
    count++;
  }
  if (count) noise(s, at, 'wings');
}

function birdLife(s, b, i, dt) {
  const { landing } = navigation(s);
  const fish = thing(s, 'fish');
  const hungry = fish.where === 'ground' || fish.where === 'tray';
  if (b.course === 'flee' && b.until > s.t) {
    // A bird that just got chased away gives even a lone cat time to collect.
  } else if (!i && fish.where === 'bird') {
    b.target = { x: 694, z: 834 };
    b.course = 'steal';
    if (s.t - fish.at > 5300 || close(b, b.target, 18)) {
      removeItem(s, fish, landing(b, 15));
      b.until = s.t + 3600;
      b.course = 'wander';
    }
  } else if (hungry && s.t - fish.at > 1400 + i * 500) {
    b.target = { x: fish.x + i * 31, z: fish.z + 6 + 13 * i };
    b.course = 'steal';
    if (!i && s.t - fish.at > 3200 && close(b, fish, 28)) {
      removeItem(s, fish, b, 'bird');
      noise(s, b, 'wings', 'Mine!');
    }
  } else if (s.t >= b.until || b.course === 'steal') {
    b.target = landing({ x: 190 + random(s) * 530, z: 300 + random(s) * 270 }, 12);
    b.until = s.t + 2800 + random(s) * 3900;
    b.course = 'wander';
  }
  const d = distance(b, b.target),
    flying = s.t < b.flap || b.course === 'steal';
  b.walk = d > 5;
  if (b.walk) {
    const v = Math.min(d, (flying ? 168 : 57) * dt);
    const dx = ((b.target.x - b.x) / d) * v;
    b.x += dx;
    b.z += ((b.target.z - b.z) / d) * v;
    if (Math.abs(dx) > 0.15) b.face = Math.sign(dx);
  }
  b.fly = flying && b.walk;
}

function notice(s, p, target, kind, word = '') {
  p.mode = kind;
  p.sit = false;
  p.path = [];
  p.watch = s.t + 520;
  p.reach = 0;
  if (kind === 'pursuit') {
    p.watch = s.t + 200;
    p.readyAt = s.t + (p.id === 'lim' ? 1100 : 1600);
    p.deadline = s.t + 8400;
  }
  if (target) p.target = { x: target.x, z: target.z };
  if (word) say(s, p, word);
}

export function call(s, cat, radius = 343) {
  scatter(s, cat, radius * 0.85);
  streetCall(s, cat, radius);
  if (s.done === NEEDS && !(s.lights & FLAG.home) && close(cat, s.kaya, 337)) {
    s.kaya.leader = cat.id;
    s.kaya.until = s.t + 7200;
    s.kaya.say = 'Mrrp!';
    s.kaya.yelp = s.t + 1150;
    noise(s, s.kaya, 'reply');
  }
  for (const p of s.people.slice(0, 4)) {
    if (
      p.carry ||
      !close(p, cat, radius) ||
      p.heard > s.t ||
      p.mode === 'order' ||
      p.mode === 'picking' ||
      p.mode === 'tidy' ||
      p.id === 'teh'
    )
      continue;
    if (p.mode === 'pursuit') {
      if (cat.item === p.wants) continue;
      if (catOf(s, p.wants)) cat.help++;
    }
    const words = p.id === 'lim' ? 'Eh, who’s there?' : p.id === 'ravi' ? 'Here, kitty!' : 'Hungry again?';
    p.heard = s.t + 5150;
    p.attention = s.t + 3850;
    // Calling from under the chair gets Lim up, but now he's watching
    // this cat. Call from across the tiles, or let a friend do the taking.
    p.watching = close(p, cat, 145) ? cat.id : '';
    notice(s, p, cat, 'visit', words);
  }
}

export function bell(s, cat) {
  const cook = s.people[2];
  if (s.bell > s.t) return;
  s.bell = s.t + 850;
  noise(s, BELL, 'bell', '', 700, cat.id);
  const fresh = thing(s, 'fish').where === 'off';
  if (fresh && cook.mode !== 'order') {
    notice(s, cook, TRAY, 'order', 'One fish, coming up!');
    cook.timer = s.t + 1250;
    cat.help++;
  } else if (picked(s, 'fish')) {
    say(s, cook, 'One each, please!');
  } else {
    say(s, cook, fresh ? 'Wait a bit!' : 'Oi! The birds!');
    scatter(s, BELL, 190);
  }
}

export function laundry(s, cat) {
  if (s.basket > s.t) return;
  s.basket = s.t + 7900;
  const p = s.people[1];
  if (thing(s, 'sock').where === 'off') removeItem(s, thing(s, 'sock'), { x: BASKET.x - 70, z: BASKET.z + 50 });
  noise(s, BASKET, 'clatter');
  trick(s, cat, SIDE.basket, 'Fresh laundry!');
  if (!p.carry) {
    notice(s, p, BASKET, 'tidy', 'Aiyoh, my washing!');
    p.timer = s.t + 6850;
  }
}

export function alarm(s, c, key) {
  const p = s.people[key === 'tiger' || key === 'sock' ? 1 : 0];
  // A handoff buys a fresh warning for the new runner, but repeatedly
  // dropping and picking up the same thing can't reset the chase.
  if (p.mode === 'pursuit') return;
  const watching = p.mode === 'visit' && p.watching === c.id;
  if (p.carry || p.mode === 'tidy' || (p.mode === 'visit' && !watching) || !close(p, c, 405)) return;
  p.wants = key;
  notice(
    s,
    p,
    c,
    'pursuit',
    key === 'slipper'
      ? 'My slipper!'
      : key === 'tiger'
        ? 'It’s still damp!'
        : key === 'sock'
          ? 'That’s a pair!'
          : 'Oi, that’s mine!',
  );
  if (watching) {
    p.watch = s.t;
    p.readyAt = s.t + 450;
  }
}

function reclaim(s, p, it) {
  const caught = it.by;
  removeItem(s, it, p, 'hand');
  p.carry = it.key;
  p.mode = 'return';
  p.reach = 0;
  // Lim pauses to put the slipper back on. This gives a single cat a
  // readable window to double back for the cushion on a touch screen.
  p.watch = s.t + (it.key === 'slipper' ? 3350 : 385);
  p.path = [];
  say(s, p, it.key === 'slipper' ? 'Found you.' : 'Back you go.');
  if (caught) noise(s, p, 'caught', '', 1450, caught);
  else noise(s, p, 'drop');
}

// Eleven host steps. The landing point is fixed before the warning goes
// out. A turn, a leap or a teammate's call can foil the reaching hand.
const REACH_MS = 550;
const ARM = 50;
const ahead = (cat, seconds) => ({ x: cat.x + cat.vx * seconds, z: cat.z + cat.vz * seconds });
const inReach = (p, cat, range, clear) =>
  !cat.leap &&
  cat.h <= 32 &&
  close(p, cat, range) &&
  // Lim can reach over his own stool if the caller is right beside it.
  (clear(p, cat, 1) || (p.id === 'lim' && close(p, SEAT, 35) && close(cat, SEAT, 75)));

function pursue(s, p, dt) {
  const { clear, walk } = navigation(s);
  const it = thing(s, p.wants);
  const prey = it && objectAt(s, p.wants);
  // Reaching the kitten's mat earns the handoff. Keep the Give button
  // stable while a player lines up the last tap, even mid-swipe.
  if (!prey || it.where === 'nest' || it.where === 'hand' || (it.by && giftForKaya(prey))) {
    p.mode = 'return';
    p.path = [];
    p.wants = '';
    if (p.reach) p.until = 0;
    p.reach = 0;
    return;
  }
  const gap = distance(p, prey);
  if (it.by && (prey.hide || (!p.reach && (s.t > p.deadline || gap > 715)))) {
    notice(s, p, prey, 'look', prey.hide ? 'Where’d you go?' : 'Never mind, lah.');
    if (!prey.hide) p.wants = '';
    p.watch = s.t + (prey.hide ? 1800 : 1000);
    return;
  }
  if (s.t < p.watch) return;
  if (p.reach && (!it.by || it.at > p.reach - REACH_MS)) {
    // A drop or pass cancels a swipe already aimed at the first cat,
    // even if a partner picked the object up on the very same frame.
    p.reach = 0;
    p.until = 0;
  }
  if (!it.by) {
    if (gap < 57 && clear(p, prey, 1)) reclaim(s, p, it);
    else walk(p, prey, 152, dt, 34);
    return;
  }
  if (!p.reach && s.t >= (p.readyAt ?? it.at + 1100) && inReach(p, prey, 87, clear)) {
    p.target = ahead(prey, REACH_MS / 1000);
    p.reach = s.t + REACH_MS;
    p.yaw = Math.atan2(p.target.x - p.x, p.target.z - p.z);
    if (Math.abs(p.target.x - p.x) > 1) p.face = Math.sign(p.target.x - p.x);
    p.path = [];
    say(s, p, '!', REACH_MS);
    return;
  }
  if (p.reach) {
    // Match the last few steps to the wind-up. Stop at arm's length,
    // so the running animation doesn't pass through the cat.
    const seconds = dt + Math.max(0, p.reach - s.t) / 1000;
    const pace = (distance(p, p.target) - ARM) / seconds;
    walk(p, p.target, Math.min(348, pace), dt, ARM);
    if (Math.abs(Math.sin(p.yaw)) > 0.01) p.face = Math.sign(Math.sin(p.yaw));
    if (s.t < p.reach) return;
    p.reach = 0;
    if (inReach(p, prey, 59, clear) && close(p.target, prey, 56)) {
      reclaim(s, p, it);
    } else {
      p.watch = s.t + 1750;
      say(s, p, 'Aiyah!', 1100);
    }
    return;
  }
  // Lim sprints straight after the slipper. Salmah cuts across the
  // runner's path, but only if she can see a clear way to that spot.
  const lim = p.id === 'lim';
  const lead = !lim && gap > 116 && ahead(prey, 0.65);
  const target = lead && clear(p, lead) ? lead : prey;
  const pace = Math.min(lim ? 302 : 322, (distance(p, target) - ARM) / dt);
  walk(p, target, pace, dt, ARM);
}

function visit(s, p, dt) {
  const { walk } = navigation(s);
  if (s.t > p.attention) {
    p.mode = 'return';
    return;
  }
  if (s.t >= p.watch) walk(p, p.target, 107, dt, 62);
}

function retrieve(s, p, it, where) {
  const { clear } = navigation(s);
  if (it.where === 'ground' && s.t - it.at > 500 && (it.key !== 'slipper' || distance(it, where) > 22)) {
    p.wants = it.key;
    notice(s, p, it, 'pursuit', it.key === 'slipper' ? 'Where’s the other one?' : 'Who left this here?');
    return true;
  }
  const held = catOf(s, it.key);
  if (held && giftForKaya(held)) return false;
  if (held && close(held, p, 243) && !held.hide && s.t - it.at < 2600 && clear(p, held, 5)) {
    alarm(s, held, it.key);
    return true;
  }
  return false;
}

function neighbour(s, p, dt) {
  const { walk } = navigation(s);
  p.walk = false;
  if (p.mode === 'visit') return visit(s, p, dt);
  if (p.mode === 'pursuit') return pursue(s, p, dt);
  if (p.mode === 'look') {
    // Check the last place the cat was visible. Jump out too quickly
    // and the neighbour can still see you. Waiting costs no items.
    if (s.t >= p.watch) p.mode = 'return';
    else if (p.wants) {
      const prey = catOf(s, p.wants);
      if (prey && !prey.hide && close(p, prey, 300) && navigation(s).clear(p, prey, 1)) {
        p.mode = 'pursuit';
        p.watch = s.t;
        say(s, p, 'There!');
      } else walk(p, p.target, 162, dt, 96);
    }
    return;
  }
  if (p.mode === 'tidy') {
    walk(p, BASKET, 99, dt, 75);
    if (s.t >= p.timer) {
      p.mode = 'return';
      s.basket = 0;
    }
    return;
  }
  if (p.mode === 'order') {
    p.face = -1;
    if (p.timer <= s.t) {
      p.mode = 'serve';
      removeItem(s, thing(s, 'fish'), TRAY, 'tray');
      noise(s, TRAY, 'plate');
      say(s, p, 'Careful, it’s hot!');
    }
    return;
  }
  if (p.id === 'teh') {
    p.face = s.t % 6300 < 3150 ? -1 : 1;
    return;
  }
  if (p.id === 'ravi') {
    if (p.mode === 'cheer') {
      if (s.t < p.timer) return;
      p.mode = 'play';
    }
    if (close(p, s.ball, 47) && s.ball.kick < s.t && s.t >= p.timer) {
      const target = { x: 1035 + random(s) * 310, z: 749 + random(s) * 355 };
      const range = Math.max(1, distance(target, s.ball));
      s.ball.vx = ((target.x - s.ball.x) / range) * 273;
      s.ball.vz = ((target.z - s.ball.z) / range) * 273;
      s.ball.owner = '';
      s.ball.kick = s.t + 1500;
      noise(s, s.ball, 'kick');
      p.timer = s.t + 5200;
    } else if (s.t >= p.timer) walk(p, s.ball, 72, dt, 39);
    else walk(p, { x: 1498, z: 710 }, 82, dt);
    return;
  }
  if (p.mode === 'return' && p.carry) {
    const t = thing(s, p.carry);
    const spot = { slipper: SLIPPER, cushion: SEAT, tiger: RACK, sock: BASKET }[p.carry];
    if (p.watch < s.t && walk(p, spot, 125, dt, 80)) {
      const place = { cushion: 'seat', tiger: 'line', sock: 'off' }[p.carry];
      removeItem(s, t, spot, place);
      p.mode = 'return';
    }
    return;
  }
  if (p.id === 'lim') {
    if (retrieve(s, p, thing(s, 'slipper'), SLIPPER) || retrieve(s, p, thing(s, 'cushion'), SEAT)) return;
    const visitor = s.cats.find((c) => c.on === 'seat');
    if (visitor && close(visitor, p, 130)) {
      p.sit = false;
      if (s.t > p.until + 3200) say(s, p, 'Make room, can?');
      return;
    }
    if (!p.sit && walk(p, SEAT, 111, dt, 74)) {
      Object.assign(p, SEAT, { sit: true, face: -1, mode: 'chess' });
    }
    if (p.sit) {
      idle(p);
      p.face = -1;
    }
  } else {
    if (retrieve(s, p, thing(s, 'tiger'), RACK)) return;
    if (p.mode !== 'wash' || s.t > p.timer) {
      p.mode = 'wash';
      p.target = p.flip ? { x: 1422, z: 334 } : { x: 1725, z: 387 };
      p.flip = !p.flip;
      p.timer = s.t + 4900;
    }
    walk(p, p.target, 91, dt);
  }
}

export function afternoon(s, dt) {
  const { walk } = navigation(s);
  for (const p of s.people.slice(0, 4)) neighbour(s, p, dt);
  streetLife(s, dt);
  s.birds.forEach((b, i) => birdLife(s, b, i, dt));
  if (s.lights & FLAG.home) return;
  const k = s.kaya;
  k.walk = false;
  if (s.done !== NEEDS) return;
  const leader = s.cats.find((c) => c.id === k.leader);
  if (k.until < s.t || !leader || distance(k, leader) > 462) {
    k.leader = '';
    if (s.t - k.yelp > 4800) {
      k.say = close(k, NEST, 96) ? 'Mew?' : 'Mrr?';
      k.yelp = s.t + 1340;
      noise(s, k, 'reply');
    }
    return;
  }
  const safe = distance(leader, MAT) < 123;
  walk(k, safe ? MAT : leader, 158, dt, safe ? 12 : 67);
  if (distance(k, MAT) < 92 && !s.won) {
    settled(s, leader);
    say(s, s.people[0], 'The small one can stay.', 4500);
  }
}

export function family() {
  return [
    { id: 'lim', ...SEAT, mode: 'chess', sit: true, face: -1 },
    { id: 'salmah', x: 1610, z: 417, mode: 'wash', face: -1, target: { x: 1422, z: 334 } },
    { id: 'teh', x: KLAXON.x - 113, z: 119, mode: 'serve', face: 1 },
    { id: 'ravi', x: 1498, z: 710, mode: 'play', face: -1, timer: 4900 },
  ].map((p) => ({ walk: false, sit: false, timer: 0, heard: 0, until: 0, carry: '', path: [], ...p }));
}

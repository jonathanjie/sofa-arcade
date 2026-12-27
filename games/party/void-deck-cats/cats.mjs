import { isStyle } from '../../../ui/party/games/void-deck-cats/wardrobe.mjs';
import { plan } from '../../../ui/party/games/void-deck-cats/plan.mjs';
import {
  BACK_WALL,
  BALL,
  BASKET,
  BELL,
  BIKE,
  BOX,
  DEPTH,
  GOAL,
  MAT,
  NAMES,
  NEEDS,
  NEST,
  PAYPHONE,
  RACK,
  RADIUS,
  PLAYTHINGS,
  SEAT,
  SIDE,
  SLIDE,
  SLIDE_END,
  WIDTH,
  WISHES,
  clamp,
  distance,
  inside,
} from '../../../ui/party/games/void-deck-cats/block.mjs';
import { alarm, bell, call, giftForKaya, laundry, scatter, thing } from './household.mjs';
import { noise, removeItem, say, trick } from './reactions.mjs';
import {
  commandBoat,
  deliverCrab,
  extraActions,
  paddle,
  streetLanding,
  streetPaw,
  waterByHand,
} from './street-life.mjs';
import { FLAG, PARADE, LOST } from '../../../ui/party/games/void-deck-cats/districts.mjs';
import { navigation } from './paths.mjs';
import { festivalAction } from './festival.mjs';
import { swat } from './physics.mjs';

const JUMP_MS = 485;
const JUMP_RANGE = 158;
const LEASE_MS = 320;
const CARRY_IDLE_MS = 24_000;
const JUMP_HEIGHT = 127;
// Arrive along the paths into the courtyard. Keep Kaya visible even when
// all sixteen phones are ready before the host starts the afternoon.
const entrances = [
  [1005, 824],
  [811, 788],
  [717, 599],
  [1162, 407],
  [613, 866],
  [1353, 726],
  [863, 1024],
  [456, 413],
  [1347, 379],
  [504, 1017],
  [1142, 1039],
  [746, 236],
  [1621, 1089],
  [234, 873],
  [942, 514],
  [1203, 888],
].map(([x, z]) => ({ x, z }));
export function newCat(player, slot, present = []) {
  // A mid-game join should never spawn directly inside another player.
  const clear = (point) => present.every((c) => distance(c, point) >= 104);
  const start = clear(entrances[slot]) ? entrances[slot] : (entrances.find(clear) ?? entrances[slot]);
  return {
    id: player.id,
    name: player.name ?? 'A cat',
    look: player.look,
    ...(isStyle(player.style) ? { style: player.style } : {}),
    ...start,
    vx: 0,
    vz: 0,
    dx: 0.8,
    dz: 0.6,
    ax: 0,
    az: 0,
    h: 0,
    on: '',
    item: '',
    hide: false,
    lease: 0,
    lift: 0,
    leap: null,
    paw: 0,
    meow: 0,
    shake: 0,
    feats: 0,
    pranks: 0,
    help: 0,
    calls: 0,
    route: [],
    last: 0,
  };
}

export function ballStart() {
  return { ...BALL, vx: 0, vz: 0, owner: '', kick: 0, spin: 0, reset: 0 };
}

export function actions(s, c) {
  const { TUB, district } = plan(s);
  const near = (p, d) => distance(c, p) <= d;
  if (c.ride) return { label: 'Wheee!', act: 'riding' };
  if (c.hide) return { label: 'Peek out', act: 'out', spot: BOX };
  if (c.item.startsWith('crab') && near(TUB, 166)) return { act: 'drop', label: 'Into tub', spot: TUB };
  const returnSpot = homeFor(s, c);
  if (returnSpot) return { act: 'drop', label: 'Return it', spot: returnSpot };
  if (c.item === 'shuttle' && district(c).id === 'school') return { act: 'drop', label: 'Return it' };
  if (c.item)
    return giftForKaya(c)
      ? { act: 'drop', label: 'Give Kaya', spot: NEST }
      : { act: 'drop', label: 'Drop', spot: null };
  if (!c.leap && c.on !== 'boat') {
    const festival = festivalAction(s, c, 'prompt');
    if (festival) return festival;
  }
  const picks = [];
  function offer(target, range, label, act, key = '', bias = 0) {
    const gap = distance(c, target);
    if (gap < range) picks.push({ gap: gap + bias, label, act, key, spot: { x: target.x, z: target.z } });
  }
  const special = extraActions(s, c, offer);
  if (special) return special;
  for (const it of s.things) {
    if (it.where === 'seat' && s.people[0].sit) continue;
    if (it.asleep) {
      offer(it, 190, 'Wake', 'wake', it.key);
    } else if (it.where === 'line') {
      offer(RACK, 139, 'Pounce!', 'pounce', 'tiger', -15);
    } else if (['ground', 'tray', 'seat'].includes(it.where)) {
      offer(it, it.where === 'ground' ? 85 : 104, 'Take ' + NAMES[it.key].toLowerCase(), 'take', it.key, -18);
    }
  }
  if (s.people[0].sit) offer(SEAT, 112, 'Distract', 'call', '', 12);
  if (thing(s, 'fish').where === 'bird') offer(s.birds[0], 218, 'Shoo!', 'call');
  offer(BELL, 103, 'Ring bell', 'bell');
  offer(BIKE, 133, 'Ding!', 'bike');
  offer(BASKET, 99, 'Tip over', 'basket');
  offer(SLIDE, 156, 'Ride slide', 'slide');
  offer(BOX, 96, 'Hide', 'box');
  offer(s.ball, 94, 'Kick!', 'kick');
  if (s.done === NEEDS && (!(s.lights & FLAG.home) || s.parade)) offer(s.kaya, 275, 'Call Kaya', 'call');
  if (near(NEST, 121) && s.done !== NEEDS) offer(NEST, 121, 'Greet Kaya', 'hello');
  // Keep the story action when a loose toy rolls up to a task.
  if (!picks.length)
    for (const [i, toy] of (s.toys ?? []).entries()) {
      if (Math.abs(c.h - toy.h) > 67) continue;
      const kind = PLAYTHINGS[i].kind;
      offer(
        toy,
        kind === 'tin' ? 106 : 85,
        kind === 'tin' ? (toy.h ? 'Knock off' : 'Bat tin') : kind === 'yarn' ? 'Bat wool' : 'Roll it',
        'bat',
        i,
      );
    }
  if (picks.length) return picks.sort((a, b) => a.gap - b.gap)[0];
  if (c.on) return { label: 'Hop off', act: 'out' };
  return { label: 'Swat', act: 'swat' };
}

function homeFor(s, c) {
  const lost = LOST[c.item];
  if (!lost) return null;
  const origin = plan(s).STOPS[lost.to];
  return distance(c, origin) <= 184 ? origin : null;
}

export function drop(s, c, forced = false) {
  const { TUB, district } = plan(s);
  const { landing } = navigation(s);
  if (!c.item) return;
  const it = thing(s, c.item);
  const home = !forced && homeFor(s, c);
  if (home) {
    // Leave the returned toy in the world without capturing the next paw.
    const key = c.item;
    const { x, z } = home;
    const gift = key === 'duck' ? { x: x + 185, z: z + 81 } : { x: x + 73, z: z + 24 };
    removeItem(s, it, gift, 'gift');
    trick(s, c, SIDE[key], LOST[key].line, home);
    if (key === 'can') waterByHand(s, c);
    noise(s, home, key === 'duck' ? 'splash' : 'gift');
    return;
  }
  const wish = giftForKaya(c);
  if (!forced && it.key.startsWith('crab') && distance(c, TUB) <= 166) return deliverCrab(s, c, it);
  if (wish && !forced) {
    s.done |= wish.bit;
    c.feats |= wish.bit;
    removeItem(s, it, NEST, 'nest');
    s.kaya.yelp = s.t + 1950;
    s.kaya.say = ['Prrrr…', 'Mrrp!', 'Nom nom'][WISHES.indexOf(wish)];
    noise(s, NEST, 'gift', wish.title + ' for Kaya', 2250, c.id);
    if (s.done === NEEDS) {
      s.rain = s.t;
      s.kaya.say = 'Mew?';
      say(s, s.people[0], 'Rain coming. Bring her in!', 4200);
    }
  } else {
    const where = landing({ x: c.x + c.dx * 47, z: c.z + c.dz * 47 }, 22, c);
    // A successful return shouldn't compete with the gong or a drum on
    // the next paw press. After Mei leaves, the school keeps the shuttle.
    if (!forced && it.key === 'shuttle' && (district(c).id === 'school' || district(where).id === 'school')) {
      const mei = s.people.find((p) => p.id === 'mei');
      if (mei.mode === 'wait' && distance(c, mei) < 480) {
        removeItem(s, it, mei, 'hand');
        mei.carry = it.key;
        if (s.band.phase === 'idle') say(s, mei, 'My shuttlecock! Thanks!');
      } else removeItem(s, it, where, 'off');
      trick(s, c, SIDE.shuttle, 'Back in play!');
      noise(s, c, 'wings');
      return;
    }
    removeItem(s, it, where);
    if (it.key.startsWith('crab')) Object.assign(it, { path: [], target: null, flee: 0, herder: '' });
    if (!forced && it.key === 'slipper' && distance(it, MAT) < 105) trick(s, c, SIDE.slippers, 'Door to door!');
    if (!forced) noise(s, c, 'drop');
  }
}

function grab(s, c, key) {
  if (c.item) return;
  const it = thing(s, key);
  if (it.asleep || !['ground', 'tray', 'seat', 'line'].includes(it.where)) return;
  if (it.where === 'seat' && s.people[0].sit) return;
  if (it.where === 'line' && c.h < 71) return;
  if (distance(c, it) > 128) return;
  Object.assign(it, { by: c.id, where: 'cat', at: s.t });
  c.item = key;
  c.last = s.t;
  if (['tiger', 'slipper', 'sock', 'cushion'].includes(key)) alarm(s, c, key);
  if (key === 'fish') scatter(s, c, 152);
  noise(s, c, 'pick', NAMES[key] + '!', 850);
}

function meow(s, c) {
  if (c.meow > s.t) return;
  c.meow = s.t + 705;
  c.calls++;
  noise(s, c, 'meow', c.item ? 'Mmf!' : c.calls % 3 === 0 ? 'Mrrp!' : 'Meow!', 760);
  call(s, c);
  // One shared reply per call, even if several cats reach the phone at once.
  if (distance(c, PAYPHONE) < 139 && !s.events.some((e) => e.kind === 'receiver')) {
    noise(s, PAYPHONE, 'receiver', '', 1720, c.id);
  }
}

// Pin a place on the pocket map. Other cats decide if and when to visit.
function rally(s, c) {
  const { JETTY, district } = plan(s);
  const { landing } = navigation(s);
  if (s.invites.some((p) => p.id === c.id)) {
    s.invites = s.invites.filter((p) => p.id !== c.id);
    return;
  }
  if (s.cats.length < 2 || c.calledUntil > s.t) return;
  const here = c.on === 'boat' ? JETTY : landing(c);
  const area = district(here);
  // One marker per street, one per caller. Do not displace another cat's
  // request by pressing the same button on a second phone.
  if (s.invites.some((p) => p.area === area.index && p.id !== c.id)) return;
  c.calledUntil = s.t + 6500;
  c.meow = s.t + 705;
  const x = Math.round(here.x),
    z = Math.round(here.z);
  s.invites.push({ id: c.id, name: c.name ?? 'A cat', look: c.look, x, z, area: area.index, until: s.t + 27000 });
  noise(s, c, 'rally', 'Meet at ' + area.name + '!', 2800);
}

function face(c, target) {
  const len = distance(c, target);
  if (len < 0.01) return;
  c.dx = (target.x - c.x) / len;
  c.dz = (target.z - c.z) / len;
}

function jump(s, c, aim) {
  const { FIXTURES } = plan(s);
  const { landing } = navigation(s);
  if (c.leap || c.lift > s.t) return;
  const leaving = c.on;
  c.hide = false;
  c.on = '';
  const tall = FIXTURES.filter((o) => o.h > 117);
  let x = c.x,
    z = c.z;
  const forward = aim || Math.hypot(c.ax, c.az) > 0.08 || leaving;
  if (aim) face(c, aim);
  const travel = aim ? Math.min(155, distance(c, aim)) : forward ? JUMP_RANGE : 0;
  for (let step = 5; step <= travel; step += 5) {
    const p = { x: c.x + c.dx * step, z: c.z + c.dz * step };
    if (tall.some((o) => inside(p, o, RADIUS))) break;
    x = clamp(p.x, RADIUS, WIDTH - RADIUS);
    z = clamp(p.z, BACK_WALL + RADIUS, DEPTH - RADIUS);
  }
  const nearSeat = distance(c, SEAT) <= 110 && leaving !== 'seat' && !s.people[0].sit;
  let perch = !forward && nearSeat ? FIXTURES.find((o) => o.kind === 'seat') : null;
  const mayLand = (o) =>
    (['seat', 'bench', 'crate', 'stone', 'stool', 'chess', 'box', 'ice'].includes(o.kind) ||
      o.kind.startsWith('drum')) &&
    !(o.kind === 'seat' && s.people[0].sit);
  if (!perch && !forward)
    perch = FIXTURES.filter((o) => mayLand(o) && distance(c, o) < 100).sort(
      (a, b) => distance(c, a) - distance(c, b),
    )[0];
  if (aim && aim !== RACK) perch = FIXTURES.find((o) => o.kind.startsWith('drum') && distance(o, aim) < 1);
  if (!perch && !aim) perch = FIXTURES.find((o) => mayLand(o) && inside({ x, z }, o, 9));
  const p = perch
    ? { x: clamp(x, perch.x - perch.w * 0.24, perch.x + perch.w * 0.24), z: perch.z }
    : landing({ x, z }, RADIUS, c);
  if (aim === RACK) {
    p.x = RACK.x;
    p.z = RACK.z + 48;
  }
  c.leap = {
    t: s.t,
    from: { x: c.x, z: c.z, h: c.h },
    to: p,
    h: perch?.h ?? 0,
    perch: perch?.kind ?? '',
    pounce: aim === RACK,
  };
  c.vx = 0;
  c.vz = 0;
  c.lift = s.t + JUMP_MS + 95;
  noise(s, c, 'hop', '', 320);
}

function fall(s, c) {
  const { landing, route } = navigation(s);
  const j = c.leap;
  const t = clamp((s.t - j.t) / JUMP_MS, 0, 1);
  const arc = 4 * t * (1 - t);
  c.h = (1 - t) * j.from.h + t * j.h + arc * JUMP_HEIGHT;
  c.x = j.from.x + (j.to.x - j.from.x) * t;
  c.z = j.from.z + (j.to.z - j.from.z) * t;
  if (!c.item && c.h >= 71 && thing(s, 'tiger').where === 'line' && distance(c, RACK) < (j.pounce ? 118 : 87))
    grab(s, c, 'tiger');
  if (t >= 1) {
    c.leap = null;
    c.on = j.perch;
    if (c.on === 'seat' && s.people[0].sit) {
      Object.assign(c, landing(c), { h: 0, on: '' });
    }
    // A leap can overshoot a path corner or land on a perch. Preserve the
    // destination, including one the player chose while airborne.
    const target = c.route.at(-1);
    if (target) c.route = route(c, target);
    if (c.on === 'seat') trick(s, c, SIDE.seat, 'Seat taken!');
    if (c.on === 'box' && !target) hide(s, c);
    streetLanding(s, c);
    if (c.on === 'chess') {
      s.chess = s.t + 4200;
      say(s, s.people[0], 'That’s not a legal move!');
    }
    if (distance(c, s.ball) < 75) kick(s, c);
    noise(s, c, 'land', '', 300);
    scatter(s, c, 180);
  }
}

// The first hop lands between the rails. The cat gathers speed down the
// chute and runs out along the rubber mat. The chute ends on walkable ground.
function slide(s, c) {
  const t = (s.t - c.ride.t) / 1000;
  const u = clamp(t / 0.48, 0, 1);
  const p = clamp((t - 0.65) / 0.91, 0, 1);
  const progress = p * p * (1.84 - 0.84 * p);
  const along = clamp((progress - 0.12) / 0.64, 0, 1);
  c.x = c.ride.x + (SLIDE.x - c.ride.x) * u + (SLIDE_END.x - SLIDE.x) * progress;
  c.z = c.ride.z + (SLIDE.z - c.ride.z) * u;
  c.h = (1 - along * along * (3 - 2 * along)) * 113 * u + 308 * u * (1 - u);
  c.dx = -1;
  c.dz = 0;
  if (p === 1) {
    c.ride = null;
    noise(s, c, 'land', '', 330);
    trick(s, c, SIDE.slide, 'One more time!');
  }
}

function hide(s, c) {
  Object.assign(c, BOX, { h: 0, on: 'box', hide: true, vx: 0, vz: 0, ax: 0, az: 0, route: [] });
  trick(s, c, SIDE.box, 'Where did you go?');
  noise(s, c, 'box');
}

function kick(s, c) {
  const b = s.ball;
  const aim = distance(c, b) > 6 && !c.ax && !c.az ? Math.atan2(b.z - c.z, b.x - c.x) : Math.atan2(c.dz, c.dx);
  const a = Math.atan2(GOAL.z - b.z, GOAL.x - b.x);
  const direction = Math.cos(aim - a) > 0.76 && distance(b, GOAL) < 530 ? a : aim;
  Object.assign(b, { vx: Math.cos(direction) * 720, vz: Math.sin(direction) * 720, kick: s.t + 780, owner: c.id });
  noise(s, b, 'kick');
}

function paw(s, c) {
  if (c.paw > s.t) return;
  c.paw = s.t + 295;
  const { act, key, spot } = actions(s, c);
  if (spot) face(c, spot);
  if (act === 'festival') return festivalAction(s, c, 'paw', key);
  if (streetPaw(s, c, act, key)) return;
  if (act === 'slide') {
    c.ride = { x: c.x, z: c.z, t: s.t };
    Object.assign(c, { route: [], ax: 0, az: 0, vx: 0, vz: 0, on: '', lease: 0 });
    noise(s, c, 'slide', 'Wheee!', 1350);
  } else if (act === 'take') grab(s, c, key);
  else if (act === 'drop') drop(s, c);
  else if (act === 'call' || act === 'wake') meow(s, c);
  else if (act === 'leap' || act === 'splash') jump(s, c, spot);
  else if (act === 'out') jump(s, c);
  else if (act === 'pounce') jump(s, c, RACK);
  else if (act === 'box') hide(s, c);
  else if (act === 'kick') kick(s, c);
  else if (act === 'bat') swat(s, c, key);
  else if (act === 'bell') bell(s, c);
  else if (act === 'basket') laundry(s, c);
  else if (act === 'bike') {
    noise(s, BIKE, 'ding');
    trick(s, c, SIDE.bell, 'Two wheels, no hands!');
    call(s, c, 442);
  } else if (act === 'hello') {
    s.kaya.say = 'Mrrp!';
    s.kaya.yelp = s.t + 1450;
    noise(s, s.kaya, 'reply');
  } else {
    noise(s, c, 'swat', '', 285);
    scatter(s, c, 190);
  }
}

// Reserve a different approach to shared destinations as each order
// arrives, even if a whole room picks the same stop on one simulation tick.
// Cats remain free to cross paths and never block a doorway or a puzzle.
function meetingPlace(s, c, from, order) {
  const { STOPS, onFloor } = plan(s);
  const { landing } = navigation(s);
  if (s.cats.length < 2) return order;
  const station = STOPS.findIndex((p) => distance(order, p) < 2);
  const parade = s.parade && PARADE[s.parade - 1];
  if (station < 0 && !(parade && distance(order, parade) < 2) && !s.invites?.some((p) => distance(order, p) < 2))
    return order;
  // Leave every cat closer to the gong than the nearest drum (252
  // units away on the tighter courts) when a group taps the school pin.
  const range = [116, 159, 124, 122, 128, 164][station] ?? 140;
  const taken = s.cats
    .filter((p) => p !== c)
    .map((p) => p.route.at(-1) ?? p.leap?.to ?? p)
    .filter((p) => distance(p, order) < range + 92);
  const near = landing(order, 22, from);
  if (!taken.some((p) => distance(p, near) < 64) && station !== 0) return order;
  // The centre of the box stays clear for the kitten and her gifts.
  const first = station === 0 ? 74 : 0;
  const angle = Math.atan2(from.z - order.z, from.x - order.x);
  let best = near,
    score = -Infinity;
  for (let r = range; r >= first; r -= 15) {
    for (let n = 0; n < 32; n++) {
      const theta = angle + (n * Math.PI) / 16;
      const q = { x: order.x + r * Math.cos(theta), z: order.z + r * Math.sin(theta) };
      if (!onFloor(q.x, q.z, 22)) continue;
      const room = taken.reduce((d, p) => Math.min(d, distance(p, q)), 83);
      const value = room - (distance(q, from) - distance(order, from)) * 0.04 - r * 0.018;
      if (value > score) {
        best = q;
        score = value;
      }
    }
  }
  return best;
}

export function command(s, c, input) {
  const { onFloor } = plan(s);
  const { route } = navigation(s);
  if (input.kind === 'rally') return rally(s, c);
  c.last = s.t;
  if (c.ride && input.kind !== 'meow') return;
  if (c.on === 'boat' && commandBoat(s, c, input)) return;
  if (input.kind === 'move') {
    c.route = [];
    c.lease = s.t + LEASE_MS;
    c.ax = input.x;
    c.az = input.z;
  } else if (input.kind === 'go') {
    const from = c.leap?.to ?? c;
    // Stop on the near side of the chosen toy, with enough room for a
    // swat in the direction we approached from.
    const target = s.toys.find((p) => distance(p, input) < 2 && p.h < 0.1);
    const d = target && distance(from, target);
    if (d > 1) {
      const r = clamp(d, 48, 63) / d;
      const aim = { x: target.x + (from.x - target.x) * r, z: target.z + (from.z - target.z) * r };
      c.route = route(from, onFloor(aim.x, aim.z) ? aim : input);
    } else c.route = route(from, meetingPlace(s, c, from, input));
    c.lease = 0;
    c.ax = c.az = 0;
    if (c.on) c.lift = 0;
  } else if (input.kind === 'meow') meow(s, c);
  else if (input.kind === 'jump') jump(s, c);
  else if (input.kind === 'paw' && !c.leap) paw(s, c);
}

export function trot(s, c, dt) {
  const { onFloor } = plan(s);
  // A single map tap can start a walk longer than the idle allowance.
  // A moving cat still owns the parcel. Once parked, leave it for a friend.
  if (c.item) {
    if (c.leap || c.ride || Math.hypot(c.vx, c.vz) > 1) c.last = s.t;
    else if (s.t - c.last > CARRY_IDLE_MS) drop(s, c, true);
  }
  if (c.ride) return slide(s, c);
  if (c.leap) {
    fall(s, c);
    return;
  }
  if (c.lease <= s.t) c.ax = c.az = 0;
  while (c.route.length && distance(c, c.route[0]) < (c.on === 'boat' ? 22 : 0.05)) c.route.shift();
  if (c.route.length) {
    face(c, c.route[0]);
    c.ax = c.dx;
    c.az = c.dz;
  }
  const d = Math.hypot(c.ax, c.az);
  if (c.on === 'boat') return paddle(s, c, dt);
  if (c.on) {
    if (d > 0.1 && s.t >= c.lift) {
      face(c, { x: c.x + c.ax, z: c.z + c.az });
      jump(s, c, c.route[0] ?? { x: c.x + c.dx * 92, z: c.z + c.dz * 92 });
    }
    return;
  }
  const speed = c.item ? 224 : 275;
  // Finish an exact corner before taking the next segment. Blending steering
  // across a turn could leave a cat walking into the side of a planter.
  if (c.route.length) {
    const v = Math.min(speed, distance(c, c.route[0]) / dt);
    c.vx = c.ax * v;
    c.vz = c.az * v;
  }
  const ease = c.route.length ? 0 : d > 0 ? 0.66 : 0.84;
  c.vx += (c.ax * speed - c.vx) * ease;
  c.vz += (c.az * speed - c.vz) * ease;
  if (d > 0.05) {
    c.dx = c.ax / d;
    c.dz = c.az / d;
  }
  const x = clamp(c.x + c.vx * dt, RADIUS, WIDTH - RADIUS);
  const z = clamp(c.z + c.vz * dt, BACK_WALL + RADIUS, DEPTH - RADIUS);
  if (onFloor(x, z)) {
    c.x = x;
    c.z = z;
  } else {
    if (onFloor(x, c.z)) c.x = x;
    else c.vx = 0;
    if (onFloor(c.x, z)) c.z = z;
    else c.vz = 0;
  }
  if (c.route.length && distance(c, c.route[0]) < 0.05) {
    c.route.shift();
    if (!c.route.length) c.ax = c.az = c.vx = c.vz = 0;
  }
  if (d && s.t > s.ball.kick && distance(c, s.ball) < 45) {
    Object.assign(s.ball, { vx: c.dx * 316, vz: c.dz * 316, kick: s.t + 325, owner: c.id });
    noise(s, c, 'kick');
  }
}

export function bounce(s, dt) {
  const { onFloor } = plan(s);
  const b = s.ball;
  if (b.reset) {
    if (s.t > b.reset) s.ball = ballStart();
    return;
  }
  for (let step = 0; step < 3; step++) {
    const x = b.x + (dt * b.vx) / 3,
      z = b.z + (dt * b.vz) / 3;
    if (x < 1815 && onFloor(x, b.z, 15)) b.x = x;
    else b.vx *= -0.69;
    if (z < 1200 && onFloor(b.x, z, 15)) b.z = z;
    else b.vz *= -0.69;
    if (b.owner && b.x > GOAL.x && b.x - GOAL.x < 33 && Math.abs(b.z - GOAL.z) < 76) {
      const scorer = s.cats.find((c) => c.id === b.owner);
      if (scorer) {
        trick(s, scorer, SIDE.goal, 'Goal!');
        const kid = s.people[3];
        Object.assign(kid, { mode: 'cheer', timer: s.t + 2260 });
        say(s, kid, 'Wah, what a shot!');
        b.reset = s.t + 2380;
        noise(s, b, 'goal');
        b.vx = b.vz = 0;
        return;
      }
    }
  }
  b.vx *= 0.949;
  b.vz *= 0.949;
  b.spin = (b.spin + (Math.hypot(b.vx, b.vz) * dt) / 19) % (Math.PI * 2);
}

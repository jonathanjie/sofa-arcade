/** The collector makes his rounds on the public clock. A phone joining
 * halfway across Angsana Close sees the same call as the TV. */
import { WIDTH, clamp } from './block.mjs';
import { BLOCK_D, BLOCK_W } from './districts.mjs';
import { INK, PAPER, alpha, group, oval, path, poly, rect, shadow, stroke } from './paint.mjs';

export const hornTimes = [9000, 33000];
// Double squeezes, a breath, then the unamplified street cry.
export const squeezes = [0, 240, 1100, 1340];
export const callDelay = 2140;
const stepLength = 46;
const cries = ['shout', 'reply', 'last'];
export const collectorCry = (pass, i) => cries[(pass * hornTimes.length + i) % cries.length];

const ease = (f) => f * f * (3 - 2 * f);
const fraction = (n) => clamp(n, 0, 1);
const bend = (x) => fraction((x - 755) / 246);
const turn = BLOCK_D - 11 - 957;
// Slip past Uncle Lim, then round the slide onto the tiled footpath
// common to every layout. Both hedge openings follow this same line.
export const cartLane = (x) => 957 + turn * ease(bend(x));

// Slow down to call out, then pick up the pace again. Integrating the
// ramps keeps the distance independent of frame rate and reconnects.
function pause(t) {
  const ramp = 700;
  function half(u) {
    const f = fraction(u / ramp);
    return (u - ramp * 0.5 * f) * f;
  }
  // Walk through the last vowel. Keep three seconds of lost travel so
  // he still passes the same blocks at the same time on every client.
  return (half(t + 800) - half(t - 4200)) * 0.6;
}

export function karungGuni(s, time = s.t) {
  const since = time - 2400;
  const pass = Math.floor(since / 110000);
  const elapsed = since % 110000;
  if (!Number.isFinite(since) || since < 0 || elapsed > 52000 || s.parade || s.won) return null;
  const face = pass % 2 ? -1 : 1;
  const travel = 0.143 * (elapsed - pause(elapsed - hornTimes[0]) - pause(elapsed - hornTimes[1]));
  // The detour adds 80 units of walking. Ease that distance out of the
  // horizontal stride over the curve so the collector doesn't sprint.
  const along = face === 1 ? travel - 495 : WIDTH + 495 + 80 - travel;
  const x = along - 80 * ease(fraction((along - 677) / 482));
  // Follow the chord between his heels and the front axle so the load
  // stays clear of the school gate on either side of the bend.
  const left = cartLane(x - 78);
  const right = cartLane(x + 78);
  const z = (left + right) / 2;
  const slope = (right - left) / 156;
  const rain = s.rain && x < BLOCK_W ? fraction((time - s.rain) / 1100) * fraction((BLOCK_W - x) / 130) : 0;
  // A meow earns a little tip of his cap even on a silent controller.
  // Only the nearby cats arrive with a meow timer on a phone.
  let nod = 0;
  for (const cat of s.cats ?? []) {
    if (!cat.meow) continue;
    const range = Math.hypot(cat.x - x, cat.z - z);
    const remaining = cat.meow - Math.max(0, time - s.t);
    const bow = Math.sin(Math.PI * fraction(remaining / 650));
    nod = Math.max(nod, fraction((314 - range) / 100) * bow * bow);
  }
  return { x, z, face, slope, pass, elapsed, rain, travel, nod, dusk: (s.dusk || 0) / 1000 };
}

// Mouth openings in ms from the three recordings in angsana.mp3.
// The long notes, breath and final vowels each land a little differently.
const phrases = {
  shout: [
    [82, 374],
    [365, 488],
    [953, 241],
    [1098, 970],
  ],
  reply: [
    [67, 410],
    [345, 883],
    [1280, 274],
    [1486, 1352],
  ],
  last: [
    [93, 427],
    [403, 1342],
    [1764, 285],
    [1930, 1050],
  ],
};
export function collectorPose(p, still) {
  if (still) return { step: 0, lift: 0, roll: 0, bob: 0, honk: 0, call: 0, mouth: 0, nod: 0 };
  const i = p.elapsed < hornTimes[1] - 1000 ? 0 : 1;
  const t = p.elapsed - hornTimes[i];
  const a = t - callDelay;
  const pulse = (age, duration) => (age > 0 && age < duration ? Math.sin(Math.PI * (age / duration)) : 0);
  const honk = Math.max(...squeezes.map((when) => pulse(t - when, 185)));
  const syllables = phrases[collectorCry(p.pass, i)];
  const [start, length] = syllables.at(-1);
  const call = ease(fraction((a + 210) / 310)) * ease(fraction((start + length + 180 - a) / 394));
  let mouth = 0;
  if (call) for (const [on, duration] of syllables) mouth = Math.max(mouth, pulse(a - on, duration));
  const stride = p.travel * (Math.PI / stepLength);
  return {
    nod: p.nod * (1 - call),
    step: Math.sin(stride),
    lift: Math.cos(stride),
    roll: p.travel / 14,
    bob: Math.sin(stride * 2) * 0.95,
    honk,
    call,
    mouth,
  };
}

// While planted, the sole travels backwards at the trolley's speed.
// Swing it slightly faster on the way forward to meet the next step.
export function footfall({ step, lift }, side) {
  const up = Math.max(0, side * lift);
  const forward = side * stepLength * (up ? step * 0.5 : Math.asin(step) / Math.PI);
  return { up, forward };
}

export const collectorColours = {
  shirt: '#148b83',
  trim: '#09505c',
  shorts: '#38455d',
  skin: '#d98953',
  hair: '#666372',
  cap: '#d73e29',
  brass: '#ffb62d',
  rail: '#43717b',
  cord: '#d03a2d',
  fan: '#55c8b6',
};

const { shirt, trim, shorts, skin, hair, cap, brass, rail, cord, fan } = collectorColours;
const highlight = '#fff1b1';
const tan = '#864438';

function portrait(c, pose, rain) {
  const { mouth, call } = pose;
  group(
    c,
    0,
    0,
    () => {
      oval(c, -3, -5, 23, 22, hair, INK, 1.8);
      path(c, 'M-17 -16Q1 -31 18 -13L21 3Q27 20 10 22Q-12 24 -15 5Z', skin, tan);
      path(c, 'M-25 -12Q-23 1 -17 5L-12 6L-10 -6L-5 -10L-9 -17Z', hair);
      stroke(c, '#d8c9af', 2, -21, -6, -17, -1);
      oval(c, -15, 4, 5.5, 6.5, skin, tan, 1.25);
      oval(c, -15, 5, 2.7, 3.1, '#bc5e42');
      for (const x of [0, 15]) {
        stroke(c, INK, 1.8, x - 3, -6, x + 3, -7);
        oval(c, x, 2, 6.7, 6, '#ffe5ab30', INK, 1.7);
        oval(c, x + 1, 2, 1.8, 2.6, INK);
      }
      stroke(c, INK, 1.8, -15, -1, -7, 1);
      oval(c, 9, 7, 3.7, 2.6, '#b85038');
      oval(c, -5, 10, 4, 2.1, '#d75a3f');
      if (mouth > 0.06) oval(c, 10, 14, 4.4, 1.2 + mouth * 3.8, '#662821');
      else path(c, 'M5 12Q10 17 15 12', null, '#662821', 1.9);
      path(c, 'M-25 -10Q-25 -34 1 -32Q19 -34 22 -11L3 -14Z', cap, tan);
      path(c, 'M-18 -23Q-12 -31 2 -29', null, '#ff8256', 2.4);
      path(c, 'M-23 -10Q-10 -16 23 -14Q35 -13 32 -9Q24 -6 8 -10Z', '#a92c25', tan, 1.5);
      stroke(c, highlight, 2.2, 1, -14, 18, -13, 30, -11);
      oval(c, 9, -22, 5.2, 4.2, PAPER);
      stroke(c, cap, 1.5, 7, -21, 9, -24, 11, -21);
    },
    1,
    1,
    -0.18 * call + 0.15 * rain + 0.28 * pose.nod,
  );
}

function collector(c, pose, rain, pitch) {
  const { bob, call, honk } = pose;
  for (const f of [-1, 1]) {
    const { forward, up } = footfall(pose, f);
    const x = f * 5;
    const shoe = x + forward;
    const heel = -5 - up * 9;
    const knee = x + forward * 0.46 + 6;
    stroke(c, tan, 14, x, -49, knee, -28, shoe, heel - 3);
    stroke(c, skin, 11, x, -49, knee, -28, shoe, heel - 3);
    stroke(c, shorts, 19, x, -48, knee, -30);
    stroke(c, '#61748a', 2, knee - 6, -30, knee + 6, -29);
    oval(c, shoe + 4, heel, 11, 4.6, skin, tan, 1.4);
    stroke(c, INK, 4, shoe - 5, heel + 3, shoe + 15, heel + 3);
    stroke(c, trim, 3.4, shoe, heel - 2, shoe + 9, heel - 4, shoe + 13, heel);
  }
  stroke(c, skin, 11, 16, -74, 29, -67, 35, -76 + 35 * pitch);
  path(c, 'M-18 -46Q-17 -66 -11 -78Q-4 -91 16 -86Q30 -82 22 -57L18 -42L-18 -42Z', shirt, trim);
  path(c, 'M-17 -54L-9 -72L4 -57L18 -50L18 -44L-17 -44Z', '#00495455');
  path(c, 'M-8 -86Q5 -95 20 -87L17 -82L5 -79L-1 -53L-12 -57L-2 -81Z', PAPER, '#9d6646', 1.3);
  stroke(c, cord, 2.3, -10, -60, 0, -57);
  group(c, 8, -105 + bob + 3 * pose.nod, () => portrait(c, pose, rain));
  const el = 5 - 5 * call,
    ey = -57 - 14 * call;
  const hx = 33 - 26 * call,
    hy = -73 - 17 * call - 4 * honk + 33 * pitch * (1 - call);
  stroke(c, tan, 14, -6, -75, el, ey, hx, hy);
  stroke(c, skin, 11, -6, -75, el, ey, hx, hy);
  stroke(c, trim, 20, -8, -76, el - 3, ey - 6);
  stroke(c, shirt, 16, -8, -76, el - 3, ey - 6);
  group(
    c,
    hx,
    hy,
    () => {
      path(c, 'M-6 2L-6 -4Q-5 -8 0 -8Q5 -8 5 -5L5 -3Q10 -6 8 -1L5 4Q3 7 -4 5Z', skin, tan, 1.25);
      stroke(c, '#f4b470', 1.3, -4, -4, 0, -5, 2, -4);
      stroke(c, tan, 1.2, 1, -2, 4, -3);
    },
    1,
    1,
    1 - 1.22 * call,
  );
}

function barrow(c, { roll, honk, bob }, p) {
  for (const x of [-27, 27]) {
    oval(c, x, -10, 11, 11, INK);
    oval(c, x, -10, 7, 7, '#87a1a8', INK, 1);
    group(
      c,
      x,
      -10,
      () => {
        stroke(c, PAPER, 2, -5, 0, 5, 0);
        stroke(c, PAPER, 2, 0, -5, 0, 5);
      },
      1,
      1,
      roll,
    );
    oval(c, x, -10, 2.5, 2.5, cap);
  }
  rect(c, -44, -27, 88, 10, '#22828a', INK, 2, 3);
  stroke(c, rail, 6, -56, -73, -40, -23);
  stroke(c, PAPER, 1.4, -56, -73, -40, -23);
  stroke(c, INK, 6, -64, -73, -52, -73);
  group(c, 0, bob * 0.65, () => {
    rect(c, -40, -63, 79, 35, '#cd8048', tan, 2, 2);
    rect(c, -11, -62, 13, 33, '#f4c582');
    rect(c, 14, -58, 17, 12, PAPER);
    stroke(c, tan, 1.5, 17, -54, 27, -54);
    stroke(c, tan, 1.5, 17, -50, 22, -50);
    // Folded broadsheets, bound with red raffia.
    for (let i = 0; i < 5; i++)
      rect(c, -39 - Math.cos(i * 3) * 2, -69 - i * 5, 76, 6, i % 2 ? '#ede1c5' : '#fcf5de', '#837568', 1.3, 1.5);
    for (const x of [-24, 17]) stroke(c, cord, 3.3, x, -88, x, -63);
    // Bakelite radio and an old oscillating desk fan.
    rect(c, -36, -115, 37, 25, cord, tan, 1.5, 4);
    rect(c, -33, -110, 31, 5, highlight);
    for (let i = 0; i < 3; i++) stroke(c, INK, 1.4, -31, -102 + i * 3, -16, -102 + i * 3);
    for (const x of [-11, -5]) oval(c, x, -98, 2.6, 3.2, PAPER, INK, 1);
    path(c, 'M-30 -115V-122H-3V-115', null, INK, 3.5);
    stroke(c, INK, 1.9, -6, -115, 5, -140);
    rect(c, 9, -94, 29, 5, fan, trim, 1.5, 1.8);
    stroke(c, trim, 6, 21, -96, 19, -111);
    oval(c, 21, -117, 18, 18, '#e2efce', trim, 2);
    group(
      c,
      21,
      -117,
      () => {
        for (let i = 0; i < 3; i++)
          group(c, 0, 0, () => oval(c, 1, -8, 5, 8, fan, trim, 0.8, -0.4), 1, 1, (2 * Math.PI * i) / 3);
      },
      1,
      1,
      0.1 * roll,
    );
    oval(c, 21, -117, 12, 12, null, PAPER, 1.6);
    oval(c, 21, -117, 4, 4, trim);
    if (p.rain)
      alpha(c, p.rain, () => path(c, 'M-43 -90L41 -89L39 -68L19 -74L-15 -70L-44 -74Z', '#4389b7', '#184a73', 1.5));
  });
  for (const x of [-38, 38]) stroke(c, rail, 4, x, -24, x, -54);
  stroke(c, rail, 5, -40, -48, 39, -48);
  if (p.dusk > 0.2) oval(c, 42, -25, 8, 7, '#ffdc6690');
  oval(c, 42, -25, 4, 4, highlight, tan, 0.9);
  // The bicycle horn sits on the handle, within reach of his thumb.
  oval(c, -57, -81, 8, 7 - honk * 3.2, INK);
  stroke(c, brass, 5, -52, -82, -48, -90);
  poly(c, [-53, -87, -46, -88, -39, -94, -52, -99], brass, tan, 1.2);
  stroke(c, highlight, 2, -53, -99, -39, -94);
  if (honk > 0)
    alpha(c, honk, () => {
      stroke(c, highlight, 3, -47, -106, -47, -117);
      stroke(c, highlight, 3, -56, -104, -61, -111);
    });
}

export function drawKarungGuni(c, p, still) {
  const pose = collectorPose(p, still);
  if (p.x < -270 || p.x > WIDTH + 270) return;
  group(
    c,
    0,
    0,
    () => {
      // On an unusually wide overview the viewer can see beyond the hedge.
      c.globalAlpha *= ease(fraction((Math.min(p.x, WIDTH - p.x) + 270) / 144));
      // Foreshorten the wheelbase as he turns. Keep his cap and the
      // speaker upright, with the weight of the load directly over the wheels.
      const pitch = 0.32 * p.slope * p.face;
      const w = 1 / Math.hypot(1, pitch);
      group(c, 0, 0, () => shadow(c, 0, 0, 98, 17, 26), 1, 1, Math.atan(pitch));
      group(c, 34 * w, 34 * pitch * w, () => {
        c.transform(w, w * pitch, 0, 1, 0, 0);
        barrow(c, pose, p);
      });
      group(c, -56 * w, -56 * w * pitch, () => collector(c, pose, p.rain, pitch), w, 1);
    },
    p.face,
    1,
  );
}

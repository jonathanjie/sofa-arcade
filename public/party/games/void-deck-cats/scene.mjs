import { courtLens, courtSightlines } from './night-court.mjs';
import { drawStalls, stalls, festival, openStall, stallTarget } from './festival.mjs';
import { seal } from './pictures.mjs';
import { plan } from './plan.mjs';
import { BOX, DEPTH, MAT, NEEDS, NEST, PAYPHONE, PLAYTHINGS, SLOPE, WIDTH, WISHES, clamp, distance } from './block.mjs';
import {
  DARK,
  INK,
  PAPER,
  TAU,
  alpha,
  brush,
  group,
  oval,
  palette,
  path,
  poly,
  rect,
  rng,
  shadow,
  stroke,
  type,
} from './paint.mjs';
import { canopy } from './estate.mjs';
import { ARCH, BLOCK_W, BLOCK_D, COLOURS, festoon, footlights, lit, sprinklers, JOB, LOST } from './districts.mjs';
import { groundPrint, waterways, riverCast, growth, lantern } from './streets.mjs';
import { fixture, loose } from './furniture.mjs';
import { neighbour } from './neighbours.mjs';
import { karungGuni, drawKarungGuni } from './karung-guni.mjs';
import { carton, drawItem, mynah, soccer, stamp, smallProp } from './props.mjs';
import { cat } from './cat.mjs';
import { LOOKS } from '../../looks.mjs';

const BACK = { x: -500, y: -540, w: WIDTH + 1000, h: DEPTH * SLOPE + 1090 };
const groundY = (z) => z * SLOPE;
const catY = (a) => groundY(a.z) - 0.82 * a.h;
const grove = new WeakMap();

function landscape(document, compact, world) {
  let cached = grove.get(document);
  if (cached?.world === world && cached.compact === compact) return cached;
  const { FIXTURES } = world;
  const trees = FIXTURES.filter((f) => f.kind === 'tree');
  const factor = compact ? 0.48 : 0.615;
  const field = palette(document, BACK.w, BACK.h, factor, (c) => {
    c.translate(-BACK.x, -BACK.y);
    c.scale(1, SLOPE);
    groundPrint(c, false, world);
  });
  const leaves = trees.map((o) =>
    palette(document, 640, 443, 0.56, (c) => {
      c.translate(282, 434);
      c.transform(0.86, 0, o.x < 1000 ? 0.45 : -0.33, 1, o.x < 1000 ? 46 : -47, 0);
      canopy(c, rng(o.x), o.x < 1000);
    }),
  );
  const sprites = new Map();
  for (const f of FIXTURES) {
    if (['stall', 'basket', 'line', 'chess', 'water', 'stage', 'column'].includes(f.kind)) continue;
    const w = Math.ceil(f.w * 1.22 + 122);
    const h = Math.ceil(Math.min(f.h, 220) + Math.min(f.d, 100) + 130);
    sprites.set(f, {
      w,
      h,
      image: palette(document, w, h, compact ? 0.84 : 1, (c) => {
        c.translate(w / 2, h - 62);
        fixture(c, f, {}, 0, true);
      }),
    });
  }
  const grit = palette(document, 232, 232, 1, (c) => {
    const rand = rng(42);
    for (let i = 0; i < 15400; i++) {
      rect(c, rand() * 232, rand() * 232, 0.9 + rand() * 1.45, 0.91, i % 2 ? '#652f2826' : '#fffbe533');
    }
  });
  cached = { world, compact, trees, field, leaves, sprites, grit };
  grove.set(document, cached);
  return cached;
}

/** Upright labels never zoom down to ant-size, even on a sixteen-cat TV. */
function chip(c, x, y, words, fontSize, color, bg, border = null, pointer = true) {
  c.font = '750 ' + fontSize + 'px system-ui, sans-serif';
  const w = Math.ceil(c.measureText(words).width + fontSize * 1.26),
    h = fontSize * 1.62;
  rect(c, x - w / 2 + 0.7, y - h / 2 + 2.1, w, h, '#30243236', null, 0, 8);
  rect(c, x - w / 2, y - h / 2, w, h, bg, border, border ? 1.6 : 0, 7);
  if (pointer) poly(c, [x - 5, y + h / 2 - 1, x, y + h / 2 + 5, x + 6, y + h / 2 - 1], bg);
  type(c, words, x, y + 0.3, fontSize, color, 'center', 'system-ui, sans-serif', 750);
  return w;
}

function gift(c, key, x, y, size, checked = false) {
  group(
    c,
    x,
    y,
    () => {
      drawItem(c, key, 0, 0, key === 'cushion' ? 0.61 : 0.78, -0.065);
      if (checked) {
        oval(c, 13, 10, 10, 10, '#257564', PAPER, 1.7);
        stroke(c, '#fff4cc', 3, 8, 10, 12, 14, 18, 6);
      }
    },
    size,
  );
}

function kitten(c, s, t, still) {
  const k = s.kaya;
  const seen = s.done === NEEDS;
  group(c, k.x, groundY(k.z), () => {
    if (seen) shadow(c, 0, 2, 31, 12);
    const person = {
      look: 1,
      walk: k.walk ? 158 : 0,
      face: k.face * 0.72,
      dz: 0.3,
      sit: !k.walk,
      happy: s.won,
      meow: k.say ? 325 : 0,
    };
    group(c, 0, seen ? 0 : -8, () => cat(c, person, t, still, true), 0.84);
  });
}

function kittenBox(c, s) {
  group(c, NEST.x, groundY(NEST.z) + 16, () => {
    carton(c, 0, 0, 97, true, 'KAYA');
    if (s.done & 1) drawItem(c, 'cushion', -52, 4, 1.1, -0.2);
    if (s.done & 2) drawItem(c, 'tiger', 59, -13, 1.04, 0.32);
    if (s.done & 4) {
      oval(c, 6, 16, 30, 12, '#f4dba6', '#553036', 2);
      drawItem(c, 'fish', 6, 11, 0.77, -0.15);
    }
  });
}

function catBody(c, p, s, t, still, tracked, big, faded) {
  const x = p.x,
    y = groundY(p.z);
  const hero = p.id === tracked;
  const mult = big ? 1.24 : 1.07;
  alpha(c, faded ? 0.37 : 1, () => {
    shadow(c, x + 4, y, (p.on ? 30 : 38) * mult, 12, p.jumping ? 28 : 0);
    if (hero || s.cats.length > 1) {
      const fill = LOOKS[p.look].colour;
      oval(c, x, y, 43, 15, null, '#28192bae', 6.3);
      oval(c, x, y, 43, 15, null, fill, 3.5);
    }
    group(
      c,
      x,
      catY(p),
      () => {
        const m = cat(c, { ...p, happy: s.won }, t, still);
        if (p.item && !p.hide) {
          const dy = p.item === 'slipper' ? 18 : 15;
          const offset = m.back ? 22 * m.flip : 0;
          drawItem(c, p.item, m.x + offset, m.y + dy - (m.back ? 16 : 0), 0.83, m.flip * 0.21);
        }
      },
      mult,
      mult,
      !still && p.shake ? Math.sin(t * 0.047) * 0.21 * Math.sin((p.shake * Math.PI) / 1040) : 0,
    );
  });
}

function puddles(c, t, still) {
  const rand = rng(128);
  for (let i = 0; i < 96; i++) {
    const x = rand() * BLOCK_W,
      z = 220 + rand() * 950;
    const n = (i * 97 + (still ? 115 : t)) % 1250;
    if (n < 440) {
      oval(c, x, groundY(z), n / 25, n / 54, null, '#fffed9aa', 1.6);
    }
  }
}
export function falling(c, t, w, h) {
  const rand = rng(1367);
  for (let i = 0; i < w * 0.25; i++) {
    const x = (rand() * w * 1.2 + w - ((t * 0.195) % (w * 1.2)) + w * 1.2) % (w * 1.2);
    const y = ((rand() * h + t * (0.79 + rand() * 0.35)) % (h + 40)) - 40;
    const len = 15 + rand() * 23;
    stroke(c, '#edfffa83', 1.65, x < 0 ? x + 1.2 * w : x, y, (x < 0 ? x + 1.2 * w : x) - len * 0.19, y + len);
  }
}

// Marks belong to their sources. Everyday sounds already have an action
// (cart handle, nod, oar). Only a reply or a playable beat needs a mark.
function soundMarks(c, s, cam, options, point, still) {
  const { w, h } = cam;
  const size = clamp(cam.k, options.compact ? 0.65 : 0.55, 1.44);
  const phone = s.events.find((e) => e.kind === 'receiver');
  if (phone) {
    const age = s.t - phone.t;
    if (age >= 660 && age < 1479) {
      const [x, y] = point(PAYPHONE, options.project ? 124 : 169);
      const pulse = still ? 1 : 0.94 + 0.13 * Math.sin((age - 660) / 56);
      group(c, x - (still ? 9 : 24) * cam.k, y, () => whiskers(c, '#ffe673'), -size * pulse, size * pulse);
    }
  }
  const n = s.band.flash;
  if (n < 0) return;
  const [x, y] = point(plan(s).DRUMS[n], 142);
  if (x < 0 || x > w || y < 0 || y > h) return;
  const event = s.events.findLast((e) => e.kind === 'drum' + n);
  const beat = event && !still ? clamp((s.t - event.t) / 472, 0, 1) : 0;
  // Count the pips as well as reading the colour. This works with the
  // volume down and never previews the next note in Mei's phrase.
  group(c, x, y - 13 * size * Math.sin(beat * Math.PI), () => {
    const shape = 'M-2 0V-23Q15 -18 12 -5Q8 -11 3 -11V3C3 15 -19 16 -16 6Q-14 -1 -2 0Z';
    path(c, shape, PAPER, PAPER, 6.3);
    path(c, shape, COLOURS[n], INK, 2);
    for (let i = 0; i <= n; i++) oval(c, (i - n * 0.5) * 9, 20, 3.6, 3.6, PAPER, INK, 1.7);
  }, size);
}

// Keep the three note positions clear throughout rehearsal. Moving
// badges on every strike makes it hard to follow one cat in a crowd.
function scoreSpace(s, point, size) {
  if (!['show', 'echo', 'again'].includes(s.band.phase)) return [];
  return plan(s).DRUMS.map((drum) => {
    const [x, y] = point(drum, 142);
    return { x, y: y - 6 * size, w: 21 * size, h: 34 * size };
  });
}

function whiskers(c, colour) {
  for (const i of [-1, 0, 1]) {
    const line = [6, 6 * i, i ? 13 : 17, i * 12];
    stroke(c, INK, 5, ...line);
    stroke(c, colour, 2.6, ...line);
  }
}

function markReach(c, s, cam, point, labels, me, factor, still) {
  const { w, h, k } = cam;
  const scale = Math.max(0.52, k);
  // A single mark over the reaching hand. The rim empties before the grab.
  // Reserve the space under it too, so a name or a wish can't hide the pose.
  const reaching = s.people.filter((p) => p.reach && (!me || distance(p, me) < 550));
  for (const p of reaching) {
    const [a, b] = point(p, 163);
    const r = 16 * factor;
    if (a < -r || a > w + r || b < -50 || b > h + r) continue;
    const u = clamp(a, r + 6, w - r - 6);
    const v = clamp(b, r + 8, h - r - 8);
    labels.push({ x: u, y: v, w: r + 6, h: r + 7 });
    const [headX, headY] = point(p, 107);
    labels.push({ x: headX, y: headY, w: 42 * scale, h: 45 * scale });
    group(c, u, v, () => {
      oval(c, 0, 0, 16, 16, '#b32f29', INK, 2.4);
      path(c, 'M-3 -9 Q0 -11 3 -9 L2 2 H-2 Z', PAPER);
      oval(c, 0, 6.5, 2.5, 2.5, PAPER);
      if (!still) {
        c.lineWidth = 3;
        c.strokeStyle = '#ffe480';
        c.beginPath();
        c.arc(0, 0, 14, -TAU / 4, TAU * (p.reach / 550 - 0.25));
        c.stroke();
      }
    }, factor);
  }
  return reaching;
}

export function labels(c, s, cam, options, t, still) {
  const { x, y, k, w, h } = cam;
  const compact = options.compact;
  const factor = compact ? 0.92 : clamp(w / 1350, 0.79, 1.61);
  const size = (compact ? 14.4 : 17) * factor;
  const point = options.project ?? ((p, lift = 0) => [x + p.x * k, y + (groundY(p.z) - lift) * k]);
  const labels = scoreSpace(s, point, clamp(k, compact ? 0.65 : 0.55, 1.44));
  const splay = [];
  const me = s.cats.find((p) => p.id === options.track);
  // Keep speech, nameplates and the wish bubble off the tracked cat, even
  // if a tall neighbour is standing between the camera and the player.
  if (me) {
    const [cx, cy] = point(me, me.h + 32);
    labels.push({ x: cx, y: cy, w: Math.max(24, 53 * k), h: Math.max(15, 35 * k) });
  }
  const other = s.cats.length > 1;
  const collide = (a, b) => Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h;
  const scale = Math.max(0.52, k);
  const ping = (p, label, offset, ink, bg, weight = 1, primary = false) => {
    const [u, v] = point(p, offset);
    if (!(u > -2 && u < w + 2 && v > -40 && v < h)) return;
    const f = size * weight;
    c.font = '750 ' + f + 'px system-ui, sans-serif';
    const hw = c.measureText(label).width * 0.5 + f * 0.78;
    const box = { x: clamp(u, hw + 6, w - hw - 6), y: clamp(v, f + 7, h - f - 12), h: f * 0.9, w: hw };
    for (let tries = 0; tries < (primary ? 5 : 3); tries++) {
      const obstacle = labels.find((b) => collide(b, box));
      if (!obstacle) break;
      box.y = obstacle.y - obstacle.h - box.h - 5;
    }
    if (box.y < 7 + f || labels.some((b) => collide(b, box))) return;
    chip(c, box.x, box.y, label, f, ink, bg);
    labels.push(box);
  };

  const reaching = markReach(c, s, cam, point, labels, me, factor, still);
  for (const p of s.people) {
    if (p.say && !p.reach && (!me || distance(p, me) < 550)) ping(p, p.say, p.id === 'teh' ? 163 : 182, INK, PAPER, 1, true);
  }
  // A little glint belongs to a misplaced object, not to its map pin.
  // If a cat is covering it, lift the object into a small thought bubble.
  for (const it of s.things) {
    if (!LOST[it.key] || it.where !== 'ground') continue;
    const close = me && distance(it, me) < 95 && s.prompt?.key === it.key;
    const [u, v] = point(it, close ? 146 : 53);
    if (u < 0 || u > w || v < 18 || v > h - 16) continue;
    const scale = compact ? 0.8 : factor;
    if (close) {
      const box = { x: u, y: v, w: 24 * scale, h: 24 * scale };
      if (labels.some((label) => collide(box, label))) continue;
      labels.push(box);
      group(
        c,
        u,
        v,
        () => {
          oval(c, 0, 0, 22, 22, PAPER, INK, 2);
          drawItem(c, it.key, 0, 0, 0.65);
          oval(c, 0, 28, 3, 3, PAPER, INK, 1.3);
        },
        scale,
      );
    } else {
      const pulse = still ? 1 : 0.85 + 0.21 * Math.sin(t / 260 + it.x);
      group(
        c,
        u,
        v,
        () => path(c, 'M0 -13L3 -3L11 0L3 3L0 13L-3 3L-11 0L-3 -3Z', '#fff7ba', '#a55424', 1.9),
        scale * pulse,
      );
    }
  }
  if (s.jobs & JOB.sleepy)
    for (const it of s.things) {
      if (it.asleep) ping(it, 'Zzz', 62, '#314578', PAPER, 0.85);
    }
  if (sprinklers(s)) {
    plan(s).BEDS.forEach((bed, i) => {
      if (s.splashed & (1 << i)) ping(bed, '✓', 117, PAPER, '#287366');
    });
  }
  if (s.kaya.say) ping(s.kaya, s.kaya.say, 108, INK, PAPER, 1, true);
  if (
    !s.kaya.say &&
    !reaching.some((p) => distance(p, NEST) < 330) &&
    s.done !== NEEDS &&
    (s.t < 9300 || (me && distance(me, NEST) < 193) || Math.floor(s.t / 5100) % 3 === 2)
  ) {
    const [bx, by] = point(NEST, 135);
    const wishes = WISHES.filter((item) => !(s.done & item.bit));
    const count = wishes.length;
    const size = Math.max(0.8, factor) * (compact ? 0.79 : 1);
    const pad = (24 * count + 8) * size;
    const wishBox = { x: bx, y: by, w: pad, h: 26 * size };
    if (bx >= pad && bx <= w - pad && by > 28 && by < h - 40 && !labels.some((b) => collide(b, wishBox))) {
      group(
        c,
        bx,
        by + (still ? 0 : 2.1 * Math.sin(t / 430)),
        () => {
          rect(c, -24 * count - 4, -24, count * 48 + 8, 48, PAPER, '#573632', 2, 21);
          for (let i = 0; i < count; i++) gift(c, wishes[i].key, (i - (count - 1) / 2) * 48, 0, 1.06);
          oval(c, 2, 29, 5.6, 5, PAPER, INK, 1.5);
          oval(c, 10, 39, 3.4, 3.2, PAPER, INK, 1.3);
        },
        size,
      );
      labels.push(wishBox);
    }
  }
  if (s.rain && !s.won) {
    const [u, v] = point(MAT, 36);
    if (u >= 0 && u <= w && v > 0) {
      const d = Math.max(1, factor);
      group(
        c,
        u,
        v - 28 + (still ? 0 : 3 * Math.sin(t / 313)),
        () => {
          oval(c, 0, 0, 23, 23, PAPER, DARK, 2);
          drawItem(c, 'roof', 0, 0, 0.95);
          poly(c, [-6, 22, 6, 22, 0, 32], DARK);
        },
        d,
      );
    }
  }
  const off = [];
  for (const p of s.cats) {
    if (p.far) continue;
    const [px, py] = point(p, 105 + p.h * 0.82);
    if (reaching.some((person) => distance(person, p) < 153)) continue;
    const coat = LOOKS[p.look].colour;
    const isMe = me === p;
    const event = [...s.events]
      .reverse()
      .find((e) => e.who === p.id && e.word && ['meow', 'pick', 'join', 'reply'].includes(e.kind));
    if (p.meow && (isMe || s.cats.length <= 6)) {
      const side = p.dx < 0 ? -1 : 1;
      const [a, b] = point(p, 67 + p.h * (options.project ? 1 : 0.82));
      const size = clamp(k, 0.56, 1.3);
      group(c, a + side * 35 * k, b - size * 5, () => whiskers(c, PAPER), side * size, size, -side * 0.24);
    }
    if (event && event.kind !== 'meow' && event.kind !== 'join') ping(p, event.word, 126 + p.h * 0.82, INK, coat, 1.07);
    if (s.cats.length > 1 && !compact && !event && options.roster) {
      const name = options.roster.find((c) => c.id === p.id)?.name;
      if (name && (s.t <= 5000 || s.cats.length <= 5 || p.meow || p.item)) {
        ping(p, name, 116 + p.h * 0.82, INK, coat, 0.93);
        continue;
      }
    }
    if (event || (!isMe && (!other || (s.cats.length > 6 && !p.item && !p.meow)))) continue;
    if (px < 10 || px > w - 10 || py < 0 || py > h - 8) continue;
    const box = { x: px, y: py - (k < 0.5 ? 15 : 8), w: 11, h: 11 };
    if (labels.some((b) => collide(box, b))) {
      if (!isMe) continue;
      box.y += 24;
    }
    let tries = 0;
    while (splay.some((b) => collide(box, b)) && tries++ < 4) box.y -= 22;
    if (box.y < 13 || tries > 4) continue;
    splay.push(box);
    off.push(() =>
      group(
        c,
        box.x,
        box.y,
        () => {
          if (isMe) {
            path(c, 'M-10 -3 L0 6 L10 -3', null, '#64332c', 7);
            path(c, 'M-10 -3 L0 6 L10 -3', null, coat, 4);
          } else {
            oval(c, 0, 0, 13, 13, coat, INK, 1.9);
            group(c, 0, 0, () => stamp(c, p.look), 0.8);
          }
        },
        factor * 1.04,
      ),
    );
  }
  off.forEach((draw) => draw());
  for (const e of s.events) {
    if (e.who && ['meow', 'pick', 'join', 'reply'].includes(e.kind)) continue;
    if (!e.word || e.kind.startsWith('drum') || ['home', 'gift', 'trick', 'light', 'parade', 'rally'].includes(e.kind)) continue;
    ping(e, e.word, 104, INK, PAPER);
  }
  if (me && s.prompt?.spot && !s.won && !s.prompt.label.includes('Kaya')) {
    const p = s.prompt.spot;
    const [u, v] = point(p, s.prompt.act === 'pounce' ? 101 : 10);
    if (Math.abs(u - w / 2) < w * 0.5) {
      const size = scale * 17;
      const b = still ? 0 : Math.cos(t / 148);
      for (const sign of [-1, 1]) {
        group(
          c,
          u + sign * (size * 2.2 + b * 2),
          v,
          () => {
            path(c, 'M-2 -6 L4 0 L-2 6', null, '#56312a', 5);
            path(c, 'M-2 -6 L4 0 L-2 6', null, '#fffdbb', 2.7);
          },
          -sign,
          1,
        );
      }
    }
  }
  soundMarks(c, s, cam, options, point, still);
}

function evening(c, s, cam, t) {
  const { x, y, k, w, h } = cam;
  // Let a little afternoon light wash through from the top of the print.
  // Tether the rays to the estate as we pan across it.
  const sun = (1 - s.dusk * 0.001) * (s.rain ? 0.22 : 1);
  if (sun > 0 && k > 0.3) {
    c.save();
    c.globalAlpha = sun;
    c.globalCompositeOperation = 'screen';
    const yellow = c.createLinearGradient(0, 0, w * 0.47, h);
    yellow.addColorStop(0, '#ffbe533c');
    yellow.addColorStop(1, '#ff992700');
    rect(c, 0, 0, w, h, yellow);
    c.globalAlpha *= 0.49;
    const spacing = w * 0.65;
    for (let i = -1; i < 2; i++) {
      const a = spacing * i + ((x - 0.6 * y) % spacing);
      for (const [start, span] of [[0, 0.17], [0.21, 0.04], [0.32, 0.09]]) {
        const u = a + start * spacing, v = u + span * spacing;
        poly(c, [u, 0, v, 0, v + h * 0.89, h, u + h * 0.75, h], yellow);
      }
    }
    c.restore();
  }
  if (!s.dusk) return;
  const level = s.dusk * 0.001;
  alpha(c, level * 0.48, () => rect(c, 0, 0, w, h, '#322450'));
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.globalAlpha = level;
  function glow(x, y, r) {
    const light = c.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, '#ffd169b0');
    light.addColorStop(1, '#ff803500');
    oval(c, x, y, r, r, light);
  }
  c.globalCompositeOperation = 'screen';
  for (const p of plan(s).STREETS) {
    if (!lit(s, p.index) || p.slot > 2) continue;
    for (let i = 0; i < 11; i++) glow(p.x + i * 164 + 73, -120, 139);
  }
  glow(ARCH.x, groundY(1828), 543);
  glow(ARCH.x, groundY(1620) - 119, 194);
  for (const p of footlights) {
    if (p.stage > s.parade) continue;
    glow(p.x, groundY(p.z), 61);
    oval(c, p.x, groundY(p.z), 10, 7, '#fff179');
  }
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < festoon.length; i++) {
    const p = festoon[i],
      prev = festoon[i - 1];
    const here = groundY(p.z) - p.h;
    if (prev) stroke(c, '#3c283e', 5, prev.x, groundY(prev.z) - prev.h - 33, p.x, here - 33);
    lantern(c, p.x, here, true, i % 2 ? 0.83 : 1.1);
  }
  if (s.won)
    for (let i = 0; i < 13; i++) {
      const x = 2115 + i * 109;
      if (Math.abs(x - s.kaya.x) < 210) continue;
      lantern(c, x, groundY(2120) - ((t * 0.071 + i * 221) % 370), true, 0.78);
    }
  c.restore();
}

function compose(c, scene, camera, options, t, still, cache) {
  const { FIXTURES, district } = cache.world;
  const { k, x, y, w, h } = camera;
  const me = scene.cats.find((a) => a.id === options.track);
  const field = cache.field;
  c.fillStyle = '#618661';
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.drawImage(field, BACK.x, BACK.y, BACK.w, BACK.h);
  const items = [];
  const visible = (u, v, pad = 225) =>
    (u + pad) * k + x >= 0 && (u - pad) * k + x < w && (v + 16 + pad) * k + y >= 0 && (v - pad) * k + y < h;
  const behind = (obj, dx, height) =>
    scene.cats.some((p) => Math.abs(obj.x - p.x) < dx && p.z < obj.z && obj.z - p.z < height && (!me || p === me));
  const place = (p, order, draw) => {
    const v = groundY(p.z);
    if (visible(p.x, v, 270)) items.push([p.z + order, () => group(c, p.x, v, draw)]);
  };
  waterways(c, scene, t);
  riverCast(c, scene, t, place);
  drawStalls(c, scene, t, still, place);
  const uncle = karungGuni(scene, still ? scene.t : t);
  if (uncle) place(uncle, 0, () =>
    alpha(c, behind(uncle, 177, 142) ? 0.52 : 1, () => drawKarungGuni(c, uncle, still)),
  );
  if (scene.rain) puddles(c, t, still);
  if (scene.to) {
    const p = scene.to;
    oval(c, p.x, groundY(p.z), 22, 12, '#ffffff33', PAPER, 3);
    oval(c, p.x, groundY(p.z), 6.6, 4, PAPER);
  }
  for (const f of FIXTURES) {
    if (f.kind === 'water') continue;
    place(f, f.kind === 'stall' ? 63 : 0, () => {
      const img = cache.sprites.get(f);
      const veil = f.h >= 70 && behind(f, f.w * 0.5 + 29, Math.min(f.h * 1.2, 210));
      alpha(c, veil ? 0.53 : 1, () => {
        if (img) c.drawImage(img.image, -img.w / 2, -img.h + 62, img.w, img.h);
        else fixture(c, f, scene, t, still);
        if (f.kind.startsWith('bed') && scene.bloom & (1 << Number(f.kind.at(-1)))) growth(c);
      });
    });
  }
  place(BOX, 37, () => carton(c, 0, 11, 96, true));
  for (const item of scene.things) {
    if (!visible(item.x, groundY(item.z))) continue;
    items.push([
      item.z + (item.where === 'ground' ? 5 : 10),
      () => {
        if (item.where === 'seat' && scene.people[0].sit) return;
        loose(c, item, t, still);
      },
    ]);
  }
  place(NEST, -25, () => {
    shadow(c, 5, 2, 72, 21, 57);
    carton(c, 0, 16, 97, false);
  });
  items.push([scene.kaya.z + 3, () => kitten(c, scene, t, still)]);
  items.push([NEST.z + 15, () => kittenBox(c, scene)]);
  if (scene.done === NEEDS) {
    const f = scene.kaya;
    for (const i of [-1, 1]) {
      if (f.leader && !still) oval(c, f.x - 20 * i, groundY(f.z) + 3, 4, 3, '#fff3b4');
    }
  }
  for (const p of scene.toys ?? []) {
    const item = PLAYTHINGS[p.i];
    place(p, 5, () => {
      shadow(c, 1, p.h >= 51 ? -42 : 1, item.r + 4, 6, 7);
      group(c, 0, -p.h * 0.82 - item.r, () => smallProp(c, item, p.roll));
    });
  }
  const b = scene.ball;
  place(b, 1, () => {
    shadow(c, 3, 2, 22, 7, 13);
    group(c, 0, -14, () => soccer(c, b.spin));
  });
  const people = scene.people.concat({ id: 'partner', x: 218, z: 654, sit: true, walk: false, face: 1 });
  for (const p of people) {
    if (p.id === 'teh') continue;
    place(p, p.sit ? 14 : 4, () => {
      if (!p.sit) shadow(c, 6, 0, 30, 11, 43);
      alpha(c, behind(p, 35, 125) ? 0.63 : 1, () => {
        const y = p.sit ? -22 : 0;
        if (p.id === 'lim' && p.sit && scene.things[0].where === 'seat') drawItem(c, 'cushion', 0, -50, 1, 0.05);
        group(c, 0, y, () => neighbour(c, p, t, !still), 1.14);
      });
    });
  }
  for (const [i, bird] of scene.birds.entries()) {
    place(bird, bird.fly ? 220 : 1, () => {
      shadow(c, 0, -1, 19, 6, 11);
      group(c, 0, bird.fly ? -49 : 0, () => mynah(c, bird, t, i === 0 && scene.things[2].where === 'bird'));
    });
  }
  for (const p of scene.cats) {
    if (p.far && !options.map) continue;
    if (!visible(p.x, groundY(p.z))) continue;
    items.push([
      p.z + (p.jumping ? 136 : p.hide ? 18 : p.on ? 37 : 12),
      () => {
        const faded = me && p !== me && distance(me, p) < 51;
        if (!options.map || !p.far) catBody(c, p, scene, t, still, options.track, !options.compact, faded);
      },
    ]);
  }
  const rehearsal = ['show', 'echo', 'again'].includes(scene.band.phase);
  const focus = openStall(scene, 2) ? courtSightlines(scene) : rehearsal ? cache.world.DRUMS : [];
  for (const [i, tree] of cache.trees.entries()) {
    const dim =
      focus.some((p) => Math.abs(tree.x - p.x) < 328 && tree.z - p.z < 536 && p.z < tree.z - 40) ||
      scene.cats.some((p) => Math.abs(tree.x - p.x) < 328 && tree.z - p.z < 536 && p.z < tree.z - 40) ||
      distance(scene.kaya, tree) < 280;
    place(tree, 190, () => {
      const leaves = cache.leaves[i];
      alpha(c, dim ? 0.25 : 1, () => {
        c.drawImage(leaves, -282 + (still ? 0 : 2 * Math.sin(t * 0.0019)), -434, 640, 443);
      });
    });
  }
  items.sort((a, b) => a[0] - b[0]);
  for (const [, draw] of items) draw();
  for (const e of scene.events) {
    const f = (scene.t - e.t) / e.ms;
    if (!visible(e.x, groundY(e.z)) || f > 1 || still) continue;
    const bonus = e.kind === 'trick' || e.kind === 'gift' || e.kind === 'goal' || e.kind === 'home';
    if (
      bonus ||
      ['clatter', 'bell', 'pick', 'kick', 'land', 'ding', 'box', 'swat', 'splash', 'chill'].includes(e.kind)
    ) {
      group(c, e.x, groundY(e.z) - (bonus ? 35 : 19), () =>
        alpha(c, 1 - f, () => {
          const n = bonus ? 17 : 6;
          for (let i = 0; i < n; i++) {
            const a = (i * TAU) / n + 0.42;
            const A = Math.cos(a),
              B = Math.sin(a) * 0.8;
            const speed = (36 + (40 * (i % 3)) / 3) * (bonus ? 1.8 : 1);
            const r = 26 + Math.sqrt(f) * speed;
            const g = bonus ? -Math.sin(Math.PI * f) * 74 : 0;
            stroke(
              c,
              !bonus ? '#fffbda' : ['#fff5a2', '#fa4841', '#ffca40', '#179d93'][i % 4],
              bonus ? 8 : 5,
              A * r,
              g + B * r,
              A * (r + 13),
              g + B * (r + 13),
            );
          }
        }),
      );
    }
  }
  c.restore();
  if (scene.rain && (!me || district(me).index === 0)) {
    c.save();
    if (options.map) {
      c.beginPath();
      c.rect(x, y, BLOCK_W * k, groundY(BLOCK_D) * k);
      c.clip();
    }
    const amount = still ? 1 : clamp((scene.t - scene.rain) / 2200, 0, 1);
    alpha(c, amount * (scene.won ? 0.15 : 0.31), () => rect(c, 0, 0, w, h, '#4b6086'));
    if (!still) alpha(c, amount, () => falling(c, t % 91000, w, h));
    c.restore();
  }
  evening(c, scene, camera, t);
  if (!options.compact) {
    c.save();
    c.globalAlpha = 0.4;
    c.fillStyle = cache.grain;
    c.fillRect(0, 0, w, h);
    c.restore();
  }
  if (options.map) streets(c, scene, camera, { ...options, still }, t);
  else if (!scene.won) labels(c, scene, camera, options, t, still);
}

// At the gong the three drums would otherwise sit behind the thumbs,
// especially on a narrow phone. The whole court fits while Mei is playing,
// and stays put for the reply. Keep ordinary walks elsewhere independent.
export function rehearsalLens(s, me, w, h, compact) {
  if (me && !s.parade && s.night?.at) {
    const i = plan(s).district(me).index;
    const frame = s.night.games[i] && stalls[i].lens?.(s, me, w, h, compact);
    return frame || courtLens(s, me, w, h, compact);
  }
  if (!me || s.won || !['show', 'echo', 'again'].includes(s.band?.phase)) return null;
  const { GONG, district } = plan(s);
  const z = GONG.z + 350;
  if (district(me).index !== 2 || distance(me, { x: GONG.x, z }) > 620) return null;
  const narrow = h > w;
  return {
    x: GONG.x + (narrow ? 0 : compact ? 111 : 37), z,
    k: Math.min(w / (narrow ? 1180 : compact ? 2130 : 1400), h / (compact ? 1050 : 860)),
  };
}

// Work in projected ground coordinates. Give the cats a quiet central
// area, so two cats circling a stool won't shake the whole room. The outer
// envelope also covers a faraway player appearing between two snapshots.
export function groupCamera(s, w, h, prior, dt = 50, lens = null) {
  const rehearsing = s.band?.phase === 'show' && s.cats.some((p) => rehearsalLens(s, p, w, h, false));
  const points = s.parade ? [...s.cats, s.kaya] : rehearsing ? [...s.cats, ...plan(s).DRUMS] : s.cats;
  if (!points.length || !w || !h) return null;
  const xs = points.map((p) => (lens ? p.x * lens.cos - p.z * lens.sin : p.x));
  const ys = points.map((p) =>
    lens ? (p.x * lens.sin + p.z * lens.cos) * lens.up - (p.h || 0) * lens.forward : groundY(p.z),
  );
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const span = right - left,
    rise = bottom - top;
  const minZoom = lens ? 0 : Math.min(w / (WIDTH + 312), h / (groundY(DEPTH) + 575));
  const want = Math.max(
    minZoom,
    Math.min(
      w / Math.max(lens ? 1420 : s.won ? 1280 : 2100, span + (lens ? 840 : 1060)),
      h / Math.max(lens ? 786 : s.won ? 742 : 1278, rise + (lens ? 562 : 778)),
      (w * 0.81) / Math.max(1, span),
      (h * 0.64) / Math.max(1, rise),
    ),
  );
  const smooth = (rate) => (prior ? 1 - Math.exp(-dt / rate) : 1);
  const from = prior?.k ?? want;
  const k = Math.max(
    minZoom,
    Math.min(
      (w * 0.852) / Math.max(1, span),
      (h * 0.704) / Math.max(1, rise),
      from + (want - from) * smooth(want < from ? 180 : 760),
    ),
  );
  function centre(last, low, high, a, b, space, edge, offset = 0) {
    // Intersect the limits of the painting with the room needed by every
    // visible player. On a narrow display the safe area takes precedence.
    const min = high - space * edge,
      max = low + space * edge;
    const target = (low + high) / 2 + offset;
    const clamped = lens ? target : b - a < space ? (a + b) / 2 : clamp(target, a + space / 2, b - space / 2);
    const prev = last ?? clamped;
    const slack = space * 0.036;
    const next = clamp(prev, clamped - slack, clamped + slack);
    return clamp(prev + (next - prev) * smooth(228), min, max);
  }
  const cx = centre(prior?.cx, left, right, -143, WIDTH + 143, w / k, 0.426);
  const cy = centre(prior?.cy, top, bottom, -436, groundY(DEPTH) + 179, h / k, 0.352, lens ? -47 : -102);
  return { cx, cy, k, x: w / 2 - cx * k, y: h / 2 - cy * k };
}

// Find the bounds after projection, so walking diagonally under a tilted
// camera doesn't push the leading cat off the top or side of the display.
export function groupLens(s, w, h, prior, dt) {
  const angle = 0.16,
    pitch = 0.59;
  const cos = Math.cos(angle),
    sin = Math.sin(angle),
    up = Math.sin(pitch),
    forward = Math.cos(pitch);
  const bounds = groupCamera(s, w, h, prior, dt, { cos, sin, up, forward });
  if (!bounds) return null;
  const { cx, cy, k } = bounds;
  const focus = { x: cx * cos + (cy / up) * sin, z: (cy / up) * cos - cx * sin, k };
  return { ...bounds, angle, pitch, focus };
}

export function stage(canvas, { compact = false, view = 'tv', overlay = false } = {}) {
  const doc = canvas.ownerDocument;
  const c = brush(canvas.getContext('2d', { alpha: overlay }));
  let art;
  let camera, ratio;
  let pan;
  function resize(w, h) {
    ratio = Math.min(2, doc.defaultView.devicePixelRatio || 1, (compact ? 1320 : 2240) / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    brush(c);
    camera = { w, h, k: 1, x: 0, y: 0 };
    pan = null;
  }
  function render(scene, options = {}) {
    if (!scene || !camera) return;
    const { track, still = false, roster, overview, zoom = 1 } = options;
    const { w, h } = camera;
    const me = scene.cats.find((p) => p.id === track);
    let k, x, y;
    if (view === 'tv' && options.follow && !still) {
      pan = groupCamera(scene, w, h, pan, options.dt);
      if (!pan) return;
      ({ k, x, y } = pan);
    } else if (view === 'tv' || !me || overview) {
      pan = null;
      k = Math.min(w / (WIDTH + 312), h / (DEPTH * SLOPE + 575));
      x = w * 0.5 - WIDTH * k * 0.5;
      y = h * 0.5 - (groundY(DEPTH) * 0.5 - 97) * k;
    } else if (scene.won) {
      k = Math.min(w / 759, h / 565);
      x = w * 0.5 - (scene.kaya.x + ARCH.x) * k * 0.5;
      y = h * 0.6 - groundY(scene.kaya.z) * k;
    } else {
      const { court } = options;
      const usable = compact && h > w && !court ? h * 0.73 : h;
      k = court?.k ?? (compact ? Math.min(Math.max(w / 731, usable / 793), w / 513) : Math.min(w / 1335, h / 788)) * zoom;
      const lead = still ? 0 : 35;
      // Interpolate in world units, or a zoom on the far side of the
      // estate could fling the picture sideways for a frame.
      const cx = court?.x ?? clamp(me.x + me.dx * lead, w / (2 * k) - 110, WIDTH - w / (2 * k) + 110);
      const cy = court ? groundY(court.z) - 55 : clamp(groundY(me.z) + me.dz * lead - 44, usable / (2 * k) - 235, groundY(DEPTH) - usable / (2 * k) + 108);
      if (!pan || still) pan = { cx, cy, k };
      const ease = 1 - Math.exp(-0.012 * (options.dt || 16));
      pan.cx += (cx - pan.cx) * ease;
      pan.cy += (cy - pan.cy) * ease;
      pan.k += (k - pan.k) * ease;
      k = pan.k;
      x = w * 0.5 - pan.cx * k;
      y = usable * 0.5 - pan.cy * k;
    }
    camera = { w, h, k, x, y };
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (art?.world !== plan(scene)) {
      const cache = landscape(doc, compact, plan(scene));
      art = { ...cache, grain: c.createPattern(cache.grit, 'repeat') };
    }
    compose(
      c,
      scene,
      camera,
      { compact, track, roster, map: view === 'tv' || overview },
      still ? 0 : (options.time ?? scene.t),
      still,
      art,
    );
  }
  return {
    resize,
    render,
    overlay(scene, models, options) {
      const cam = models.coords();
      if (!cam) return;
      const { w, h } = cam;
      const { time: t, still } = options;
      const project = models.project;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, w, h);
      if (scene.rain && !scene.won) {
        c.save();
        c.beginPath();
        for (const [x, z] of [
          [0, 0],
          [BLOCK_W, 0],
          [BLOCK_W, BLOCK_D],
          [0, BLOCK_D],
        ])
          c.lineTo(...project({ x, z }));
        c.clip();
        const amount = still ? 1 : clamp((scene.t - scene.rain) / 2200, 0, 1);
        alpha(c, amount * 0.23, () => rect(c, 0, 0, w, h, '#4b6086'));
        if (!still) alpha(c, amount, () => falling(c, t % 91000, w, h));
        c.restore();
      }
      if (scene.won) return;
      // Player names make the close shot readable. Use badge pins when
      // the camera pulls back far enough that coats are hard to pick out.
      if (scene.cats.length > 6 || cam.k < w / 2740) streets(c, scene, cam, { ...options, project }, t);
      else labels(c, scene, cam, { ...options, project }, t, still);
    },
    point(localX, localY) {
      const { x, y, k } = camera;
      return { x: clamp((localX - x) / k, 0, WIDTH), z: clamp((localY - y) / k / SLOPE, 0, DEPTH) };
    },
    coords() {
      return camera;
    },
  };
}
/** Map symbols are sized in screen space. Splay crowded starts from the
 * nearest point without moving any authoritative actor. */
function streets(c, s, cam, { track, roster, compact, project, still }, t) {
  const { STREETS, district } = plan(s);
  const { x, y, k, w } = cam;
  const point = (p) => {
    if (!project) return { x: x + p.x * k, y: y + groundY(p.z) * k };
    const [u, v] = project(p, (p.h || 0) + 43);
    return { x: u, y: v };
  };
  const source = project ?? ((p, lift) => [x + p.x * k, y + (groundY(p.z) - lift) * k]);
  const block = BLOCK_W * k;
  const scale = compact ? clamp(w / 850, 0.55, 0.94) : clamp(w / 1320, 0.67, 1.58);
  const tiny = compact && w < 630;
  const r = scale * (s.cats.length > 9 ? 11.2 : 13.1);
  const boxes = scoreSpace(s, source, clamp(k, compact ? 0.65 : 0.55, 1.44));
  const me = s.cats.find((p) => p.id === track);
  markReach(c, s, cam, source, boxes, me, Math.max(.68, scale), still);
  const fair = s.night?.at && !s.parade;
  const gathering = fair && !festival(s);
  // Give the wide TV the same stamps as the phones. Use a fixed point
  // above the stall, away from the ball or the nearest player's paws.
  if (project && fair && !gathering) {
    for (const i of s.night.order) {
      const game = s.night.games[i];
      if (game.score === 3) continue;
      const stop = me ? stallTarget(s, i, me) : plan(s).STOPS[i];
      if (!stop) continue;
      const [anchor, v] = source(stop, 260);
      const size = 19 * scale;
      if (v < size || v > cam.h - size) continue;
      // Reserve the space above each head for its pin and leader.
      // At TV scale the sign can sit on either side of a busy stall.
      for (const offset of me ? [0] : [0, -3, 3]) {
        const u = anchor + offset * size;
        if (u < size || u > w - size) continue;
        if (boxes.some((b) => Math.abs(b.x - u) < b.w + size && Math.abs(b.y - v) < b.h + size)) continue;
        if (s.cats.some((cat) => {
          const head = point(cat);
          return Math.abs(head.x - u) < size * 1.8 && v >= head.y - size * 5 && v < head.y + size * 1.5;
        })) continue;
        boxes.push({ x: u, y: v, w: size, h: size });
        group(c, u, v, () => seal(c, i, game.score), size / 31);
        break;
      }
    }
  }
  for (const street of project ? [] : STREETS) {
    const close = k > 1.5 * Math.min(w / (WIDTH + 312), cam.h / (groundY(DEPTH) + 575));
    if (!compact && close && !s.cats.some((p) => district(p).index === street.index)) continue;
    const game = fair && s.night.games[street.index];
    const meet = gathering && street.index === 4;
    const done = fair ? game?.score === 3 : lit(s, street.index);
    const { x: u, y: v } = point(street);
    const cy = Math.max(compact ? 13 : 0, v + (street.z ? -27 : -353) * k);
    const title = meet ? 'Kaya' : tiny ? ['328', 'Market', 'School', 'Garden', 'Square', 'Canal'][street.index] : street.name;
    const quiet = fair && !game && !meet;
    const ink = quiet ? '#f4e1cc' : done ? '#795039' : '#fff7df';
    const bg = quiet ? '#49343bcd' : done ? '#ffd484' : street.colour;
    const font = scale * (tiny ? 18.4 : 19.5);
    const hx = u + block * 0.5;
    if (!compact && (hx < font * 5.4 || hx > w - font * 5.4 || cy < font || cy > cam.h - font * 2.2)) continue;
    if (
      !compact &&
      s.cats.some((p) => Math.abs(point(p).x - hx) < font * 5.4 && Math.abs(point(p).y - cy) < font * 3.2)
    )
      continue;
    const length = chip(c, hx, cy, title, font, ink, bg, quiet ? null : done ? '#af492a' : PAPER, false);
    boxes.push({ x: hx, y: cy, w: length * .5 + (quiet ? 0 : 23 * scale), h: font });
    if (quiet) continue;
    group(
      c,
      u + block * 0.5 - length * 0.5 - 7 * scale,
      cy,
      () => {
        if (game) return group(c, 0, 0, () => seal(c, street.index, game.score), .65);
        lantern(c, 0, 0, meet || done, 0.64);
        if (done) stroke(c, PAPER, 3, -6, 1, -1, 6, 8, -6);
      },
      scale,
    );
  }
  // The call stays where it was made, even if its owner has walked on.
  for (const pin of s.invites ?? []) {
    const { x: u, y: v } = point(pin);
    const radius = Math.max(10, 19 * scale);
    const ring = radius * (1.48 + 0.22 * Math.sin(t * 0.005));
    oval(c, u, v, ring, ring * 0.82, null, INK, 4);
    oval(c, u, v, ring, ring * 0.82, null, PAPER, 2);
    oval(c, u, v, radius, radius, LOOKS[pin.look].colour, INK, 1.8);
    type(c, '!', u, v, radius * 1.52, INK, 'center', 'system-ui, sans-serif', 900);
  }
  const points = [];
  const showNames = roster && (!compact || w > 650);
  const children = s.cats.map((p) => ({ ...point(p), p }));
  // Use a stable priority even while players cross paths.
  const ordered = children.sort((a, b) => a.p.look - b.p.look);
  for (const marker of ordered) {
    const { p } = marker;
    const target = point(p);
    const name = showNames ? roster.find((x) => x.id === p.id)?.name : '';
    const active = p.id === track || p.meow || s.cats.length <= 6 || s.invites?.some((call) => call.id === p.id);
    const raise = Math.max(r * 2.34, (project ? 83 : 98 + (p.h || 0) * 0.82) * k);
    const pin = r * (p.item || p.meow || p.id === track ? 1.42 : 1.1);
    // Search close to the cat. If a name can't fit, keep the smaller
    // coat badge instead of printing one player's name on top of another.
    function place(tag) {
      let hw = pin;
      if (tag) {
        c.font = '750 19.7px system-ui, sans-serif';
        hw = Math.max(pin, ((c.measureText(name).width + 27) * r) / 36);
      }
      const top = tag ? r * 2.75 : pin;
      const hh = (top + pin) / 2;
      for (let i = 0; i < (tag ? 48 : 190); i++) {
        const a = i * 2.39996;
        const d = Math.sqrt(i) * r * 0.96;
        marker.x = clamp(target.x + Math.cos(a) * d, hw + 3, w - hw - 3);
        marker.y = clamp(target.y - raise + Math.sin(a) * d, top + 2, cam.h - pin - 2);
        const y = marker.y + pin - hh;
        if (boxes.some((b) => Math.abs(marker.x - b.x) < hw + b.w && Math.abs(y - b.y) < hh + b.h)) continue;
        boxes.push({ x: marker.x, y, w: hw, h: hh });
        return true;
      }
      return false;
    }
    const tag = name && active && place(true);
    if (!tag) place(false);
    {
      stroke(c, INK, 3, target.x, target.y, marker.x, marker.y);
      stroke(c, LOOKS[p.look].colour, 1.6, target.x, target.y, marker.x, marker.y);
    }
    points.push(() =>
      group(
        c,
        marker.x,
        marker.y,
        () => {
          const col = LOOKS[p.look].colour;
          if (tag) chip(c, 0, -31, name, 19.7, INK, col, INK, false);
          if (p.meow || p.id === track)
            oval(c, 0, 0, 22 + 3 * Math.cos(t * 0.009), 22 + 3 * Math.cos(t * 0.009), null, PAPER, 3);
          oval(c, 0, 1, 18, 18, col, INK, 2.2);
          stamp(c, p.look, INK);
          if (p.item) {
            oval(c, 15, 13, 11.5, 11.5, PAPER, INK, 1.65);
            drawItem(c, p.item, 15, 13, 0.32);
          }
        },
        r / 18,
      ),
    );
  }
  points.forEach((fn) => fn());
  if (s.rain || (s.parade && !s.won)) {
    const p = point(s.kaya);
    if (p.x > 29 * scale && p.x < w - 29 * scale && p.y > 58 * scale && p.y < cam.h)
      chip(c, p.x, p.y - Math.max(42 * scale, 88 * k), 'Kaya', scale * 15.3, INK, PAPER, INK);
  }
  if (!s.won) soundMarks(c, s, cam, { compact, project }, source, still);
}

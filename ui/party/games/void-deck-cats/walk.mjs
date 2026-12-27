import { plan } from './plan.mjs';
import {
  BASKET,
  BELL,
  BIKE,
  BOX,
  FIXTURES,
  MAT,
  NEST,
  RACK,
  SEAT,
  SLIDE,
  SLOPE,
  TRAY,
  clamp,
  distance,
} from './block.mjs';
import { ARCH, LOST, BOARD, DRUMS, GONG, JETTY, PARADE, TAP, TUB, VALVES } from './districts.mjs';
import { stallTarget, stalls } from './festival.mjs';
import { stage, labels, falling, rehearsalLens } from './scene.mjs';
import { diorama } from './diorama.mjs';
import { INK, PAPER, TAU, alpha, brush, group, oval, poly, rect, stroke } from './paint.mjs';
import { LOOKS } from '../../looks.mjs';

const keymap = {
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
};
const instant = { KeyE: 'paw', Space: 'jump', KeyJ: 'jump', KeyM: 'meow', KeyF: 'meow' };

// Camera picking and steering share the controller's axes. In a portrait
// viewport the landscape surface turns a quarter turn clockwise.
export function localPoint(node, e) {
  const bounds = node.getBoundingClientRect();
  return node.closest('.vdc[data-turned]')
    ? { x: e.clientY - bounds.top, y: bounds.right - e.clientX }
    : { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
}

/** Input has its own modest clock. Releasing the last finger, switching tabs
 * or losing capture sends neutral once. The server lease is the final stop. */
export function controls(root, { send, live, shortcut, axis }) {
  const held = new Set();
  const view = root.ownerDocument.defaultView;
  const stick = root.querySelector('[data-steer]');
  const nub = stick.querySelector('i');
  const ac = new AbortController();
  const opts = { signal: ac.signal };
  let pointer = null,
    move,
    next = 0,
    x = 0,
    y = 0;
  function direct(dx, dy) {
    const length = Math.max(1, Math.hypot(dx, dy));
    x = dx / length;
    y = dy / length;
    const normalized = axis(x, y);
    move = { kind: 'move', x: clamp(normalized.x, -1, 1), z: clamp(normalized.z, -1, 1) };
    nub.style.transform = 'translate(' + x * 61 + '%,' + y * 61 + '%)';
    if (!x && !y) {
      if (live()) send(move);
      move = null;
      next = 0;
    } else pump();
  }
  function pump() {
    const t = view.performance.now();
    if (!move || t < next || !live()) return;
    next = t + 94;
    send(move);
  }
  const clock = view.setInterval(pump, 29);
  function keyboard() {
    let u = 0,
      v = 0;
    for (const code of held) {
      u += keymap[code][0];
      v += keymap[code][1];
    }
    direct(u, v);
  }
  function stopWalking() {
    held.clear();
    pointer = null;
    if (move) direct(0, 0);
  }
  function stop() {
    stopWalking();
    for (const button of root.querySelectorAll('[data-pressed]')) button.removeAttribute('data-pressed');
  }
  function steer(e) {
    if (!live() || e.pointerId !== pointer) return;
    const point = localPoint(stick, e);
    const dx = (point.x / stick.offsetWidth - 0.5) / 0.34;
    const dy = (point.y / stick.offsetHeight - 0.5) / 0.34;
    if (Math.hypot(dx, dy) < 0.107) {
      if (move) direct(0, 0);
      return;
    }
    direct(dx, dy);
  }
  stick.addEventListener(
    'pointerdown',
    (e) => {
      if (pointer !== null || !live()) return;
      e.preventDefault();
      stick.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      steer(e);
    },
    opts,
  );
  stick.addEventListener('pointermove', steer, opts);
  for (const type of ['pointercancel', 'pointerup', 'lostpointercapture']) {
    stick.addEventListener(
      type,
      (e) => {
        if (e.pointerId === pointer) stopWalking();
      },
      opts,
    );
  }
  for (const button of root.querySelectorAll('[data-act]')) {
    // A second thumb doesn't reliably produce a click while the first
    // holds the stick. Retain native clicks for mouse, keyboard and AT.
    const press = () => {
      if (live()) send({ kind: button.dataset.act });
      button.blur();
    };
    let fromTouch = false;
    button.addEventListener(
      'pointerdown',
      (e) => {
        fromTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
        if (!fromTouch || e.button !== 0) return;
        e.preventDefault();
        if (!live() || button.hasAttribute('data-pressed')) return;
        // :active follows the primary pointer only on many phones.
        button.setPointerCapture(e.pointerId);
        button.dataset.pressed = String(e.pointerId);
        press();
      },
      opts,
    );
    const release = (e) => {
      if (button.dataset.pressed === String(e.pointerId)) button.removeAttribute('data-pressed');
    };
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(name, release, opts);
    button.addEventListener(
      'click',
      (e) => {
        if (!fromTouch || e.detail === 0) press();
        fromTouch = false;
      },
      opts,
    );
  }
  view.addEventListener(
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target?.matches?.('input,select,textarea,[contenteditable]')) return;
      if (e.code === 'Space' && e.target?.matches?.('button')) return;
      if (shortcut(e)) {
        e.preventDefault();
        return;
      }
      if (!live()) return;
      if (Object.hasOwn(keymap, e.code)) {
        e.preventDefault();
        if (e.repeat) return;
        held.add(e.code);
        keyboard();
      }
      if (Object.hasOwn(instant, e.code)) {
        e.preventDefault();
        if (!e.repeat) send({ kind: instant[e.code] });
      }
    },
    opts,
  );
  view.addEventListener(
    'keyup',
    (e) => {
      if (held.delete(e.code)) keyboard();
    },
    opts,
  );
  view.addEventListener('blur', stop, opts);
  root.ownerDocument.addEventListener('visibilitychange', stop, opts);
  return {
    stop,
    dispose() {
      stop();
      ac.abort();
      view.clearInterval(clock);
    },
  };
}

function mixPoint(p, old, f) {
  if (!old || f >= 1 || distance(p, old) > 233) return p;
  const point = { ...p, x: old.x + (p.x - old.x) * f, z: old.z + (p.z - old.z) * f };
  if (Number.isFinite(p.h) && Number.isFinite(old.h)) point.h = old.h + (p.h - old.h) * f;
  if (p.reach && old.reach > p.reach) point.reach = old.reach + (p.reach - old.reach) * f;
  return point;
}
/** Blend two authoritative snapshots. Never change an interaction target,
 * ownership or event, and cut directly across a reconnect. */
export function blend(s, prior, elapsed) {
  if (!prior || prior.layout !== s.layout || prior.t >= s.t || s.t - prior.t > 210) return s;
  const f = clamp(elapsed / (s.t - prior.t), 0, 1);
  if (f === 1) return s;
  return {
    ...s,
    kaya: mixPoint(s.kaya, prior.kaya, f),
    ball: mixPoint(s.ball, prior.ball, f),
    toys: s.toys?.map((p) =>
      mixPoint(
        p,
        prior.toys?.find((o) => o.i === p.i),
        f,
      ),
    ),
    people: s.people.map((p, i) => mixPoint(p, prior.people[i], f)),
    birds: s.birds.map((p, i) => mixPoint(p, prior.birds[i], f)),
    things: s.things.map((p, i) => (p.where === prior.things[i]?.where ? mixPoint(p, prior.things[i], f) : p)),
    boat: mixPoint(s.boat, prior.boat, f),
    pups: s.pups.map((p, i) => mixPoint(p, prior.pups[i], f)),
    cats: s.cats.map((p) =>
      mixPoint(
        p,
        prior.cats.find((o) => o.id === p.id),
        f,
      ),
    ),
  };
}
const anchors = [
  [NEST, 35, 69],
  [RACK, 87, 55],
  [SEAT, 60, 58],
  [TRAY, 55, 46],
  [BELL, 80, 53],
  [BASKET, 27, 45],
  [SLIDE, 107, 109],
  [BIKE, 36, 62],
  [BOX, 22, 57],
  [MAT, 0, 57],
  [TUB, 37, 76],
  [GONG, 76, 62],
  [TAP, 68, 57],
  [ARCH, 98, 69],
  [JETTY, 0, 63],
  [BOARD, 8, 63],
  ...DRUMS.map((p) => [p, 62, 68]),
  ...VALVES.map((p) => [p, 44, 53]),
  ...FIXTURES.filter((p) => ['bench', 'stool', 'crate', 'stone'].includes(p.kind)).map((p) => [p, p.h, p.w / 2]),
];
function targetAt(s, me, project, x, y, k) {
  const world = plan(s);
  const targets =
    me.on === 'boat'
      ? [...s.pups.map((p) => [p, 17, 51]), [world.BOARD, 0, 70]]
      : [
          ...s.things.filter((o) => o.where === 'ground').map((p) => [p, 9, 37]),
          [s.ball, 16, 43],
          [s.kaya, 39, 44],
          ...anchors.map(([p, h, r]) => [world.shift(p), h, r]),
          ...(s.toys ?? []).map((p) => [p, p.h + 18, 35]),
        ];
  const street = world.district(me).index;
  const activity = stallTarget(s, street, me);
  if (activity) targets.push([activity, 22, 57], ...(stalls[street].taps?.(s, me) ?? []));
  if (s.prompt?.act === 'festival' && s.prompt.spot) targets.push([s.prompt.spot, 30, 56]);
  if (s.parade && !s.won) targets.push([PARADE[s.parade - 1], 85, 86]);
  let found,
    min = Infinity;
  for (const [p, dy, r, destination = p] of targets) {
    if (!p) continue;
    const [px, py] = project(p, dy);
    const d = Math.hypot(px - x, py - y);
    if (d < Math.max(22, k * r) && d < min) {
      min = d;
      found = destination;
    }
  }
  return found;
}

function waypoint(s, me) {
  const { TUB, BOARD } = plan(s);
  if (s.to) return s.to;
  if (s.parade && !s.won && plan(s).district(me).id === 'square') return PARADE[s.parade - 1];
  if (LOST[me.item]) return plan(s).STOPS[LOST[me.item].to];
  if (me.item.startsWith('crab')) return TUB;
  if (['fish', 'tiger', 'cushion'].includes(me.item)) return NEST;
  const activity = stallTarget(s, plan(s).district(me).index, me);
  if (activity && !me.item) return activity;
  if (me.on === 'boat' && s.boat.aboard === 7) return BOARD;
  if (s.rain && plan(s).district(me).index === 0) return s.kaya.leader ? MAT : s.kaya;
  return null;
}

function overlay(c, s, art, me, time, still, compact, three) {
  const { w, h, k } = art.coords(),
    project = art.project;
  if (s.won) {
    // A shared closing shot, including on a phone still out by the canal.
    if (!still) {
      const age = Math.max(0, time - s.paradeAt);
      const col = ['#ffd462', '#ff5a59', '#fff8c3', '#ffb682', '#4cdec5'];
      for (let i = 0; i < 84; i++) {
        const k = ((age + i * 170) % 3920) / 3920;
        const x = ((i * 253.83) % w) + Math.cos(i + age * 0.002) * 25;
        const y = k * (h + 134) - 83;
        if (Math.abs(x - 0.5 * w) < w * 0.16 && Math.abs(y - 0.57 * h) < h * 0.13) continue;
        group(c, x, y, () => rect(c, -2, -5, 4, 10, col[i % 5]), 1, 0.74 + 0.26 * Math.sin(i + age * 0.003), i + k * 8);
      }
    }
    return;
  }
  const tall = compact && h > w;
  const limit = tall ? h * 0.74 : h - (compact ? 102 : 112);
  if (three) {
    if (s.rain && plan(s).district(me).index === 0) {
      alpha(c, 0.175, () => rect(c, 0, 0, w, h, '#40648f'));
      if (!still) falling(c, time, w, h);
    }
    if (s.to) {
      const [x, y] = project(s.to, 0);
      oval(c, x, y, 19 * k, 11 * k, '#ffffff4d', INK, 5);
      oval(c, x, y, 19 * k, 11 * k, '#ffffff42', PAPER, 3);
      oval(c, x, y, 6, 4, PAPER);
    }
    if (s.cats.length > 1) {
      const [x, y] = project(me, 0);
      oval(c, x, y, 36 * k, 17 * k, null, INK, 5);
      oval(c, x, y, 36 * k, 17 * k, null, LOOKS[me.look].colour, 3);
    }
    labels(c, s, art.coords(), { compact, track: s.me, project }, time, still);
    for (const ev of s.events) {
      if (
        !['gift', 'light', 'goal', 'trick', 'home', 'splash', 'bell', 'land', 'swat', 'pick', 'chill'].includes(
          ev.kind,
        ) ||
        still
      )
        continue;
      const f = (s.t - ev.t) / ev.ms;
      if (f < 0 || f >= 1) continue;
      const [u, v] = project(ev, 38);
      const wet = ev.kind === 'splash' || ev.kind === 'chill';
      const small = ['land', 'swat', 'pick'].includes(ev.kind);
      const n = small ? 8 : wet ? 15 : 23;
      alpha(c, 1 - f, () => {
        for (let i = 0; i < n; i++) {
          const a = (i * TAU) / n,
            d = k * Math.sqrt(f) * (small ? 44 : 114) * (1 + (i % 3) * 0.27);
          const x = u + Math.cos(a) * d,
            y = v + Math.sin(a) * d * 0.67 - Math.sin(f * Math.PI) * (small ? 24 : 101);
          if (wet) {
            oval(c, x, y, 3.3 * k, 5.8 * k, i % 2 ? '#77e3ff' : '#e1fcff', PAPER, 1);
            continue;
          }
          stroke(
            c,
            small ? PAPER : ['#ffcf3b', '#f23338', '#25a886', PAPER][i % 4],
            small ? 3 : 5,
            x,
            y,
            x + Math.cos(a) * 7,
            y + Math.sin(a) * 7,
          );
        }
      });
    }
  }
  const wp = waypoint(s, me);
  if (!wp || distance(me, wp) < 127) return;
  const [x, y] = project(wp, 22);
  const far = x < 24 || x > w - 24 || y < 95 || y > limit;
  if (!far) return;
  const cx = w * 0.5,
    cy = (limit + 88) * 0.5;
  const a = Math.atan2(y - cy, x - cx);
  const inset = compact ? 30 : 44;
  const u = clamp(x, inset, w - inset),
    v = clamp(y, 98, limit - 3);
  group(c, u, v, () => {
    const size = still ? 1 : 1 + 0.07 * Math.sin(time * 0.009);
    group(
      c,
      0,
      0,
      () => {
        oval(c, 0, 0, 16, 16, PAPER, INK, 2);
        poly(c, [24, 0, 10, -8, 10, 8], INK);
        stroke(c, '#c43f25', 3.5, -5, -6, 3, 0, -5, 6);
      },
      size,
      size,
      a,
    );
  });
}

/** Swapping art never touches the cat, the simulation or the network. */
export function picture(slot, { compact, onSwitch, prefer = '3d' }) {
  const doc = slot.ownerDocument;
  const overlayCanvas = slot.querySelector('[data-ink]');
  const paint = brush(overlayCanvas.getContext('2d'));
  let box,
    art,
    mode,
    scene,
    me,
    canvas,
    failed = false,
    dpr = 1;
  function resize() {
    if (!art) return;
    const w = slot.clientWidth,
      h = slot.clientHeight;
    if (!(w && h)) return;
    if (box && w === box.w && h === box.h) return;
    box = { w, h };
    dpr = Math.min(doc.defaultView.devicePixelRatio || 1, 2, 1920 / Math.max(w, h));
    overlayCanvas.width = Math.round(w * dpr);
    overlayCanvas.height = Math.round(h * dpr);
    brush(paint);
    paint.setTransform(dpr, 0, 0, dpr, 0, 0);
    art.resize(w, h);
  }
  function select(which) {
    if (mode === which) return;
    art?.dispose?.();
    canvas?.remove();
    box = null;
    canvas = doc.createElement('canvas');
    canvas.setAttribute('data-world', '');
    canvas.setAttribute('aria-label', 'Your cat in Angsana Close');
    slot.prepend(canvas);
    mode = which;
    if (which === '3d') {
      try {
        art = diorama(canvas, { compact });
        const surface = canvas;
        surface.addEventListener(
          'webglcontextlost',
          (e) => {
            e.preventDefault();
            if (canvas === surface) {
              failed = true;
              select('book');
            }
          },
          { once: true },
        );
      } catch {
        failed = true;
        art = null;
        select('book');
        return;
      }
    } else {
      art = stage(canvas, { compact, view: 'follow' });
      art.project = (p, lift = 0) => {
        const { x, y, k } = art.coords();
        return [x + p.x * k, y + (p.z * SLOPE - lift) * k];
      };
    }
    canvas.dataset.world = which;
    resize();
    onSwitch?.(mode, failed);
  }
  function draw(s, opts) {
    if (!art) select(prefer);
    if (!box) resize();
    if (!box || (art.ready && !art.ready())) return;
    scene = s;
    me = s.cats.find((p) => p.id === s.me);
    if (!me) return;
    const portrait = compact && box.h > box.w;
    const court = rehearsalLens(s, me, box.w, box.h, compact);
    art.render(s, { ...opts, portrait, track: s.me, court });
    paint.clearRect(0, 0, box.w, box.h);
    overlay(paint, s, art, me, opts.time, opts.still, compact, mode === '3d');
  }
  function pick(e) {
    if (!art || !scene || !box || !me || !art.coords()) return;
    const { x, y } = localPoint(slot, e);
    const hit = targetAt(scene, me, art.project, x, y, art.coords().k);
    if (hit && scene.prompt?.spot && distance(hit, scene.prompt.spot) < 14) return { kind: 'paw' };
    const target = hit ?? art.point(x, y);
    return { kind: 'go', x: Math.round(target.x), z: Math.round(target.z) };
  }
  const observer = new ResizeObserver(resize);
  observer.observe(slot);
  return {
    draw,
    select,
    pick,
    resize,
    mode: () => mode,
    camera: () => art?.coords(),
    axis: (x, z) => art?.axis?.(x, z) ?? { x, z },
    dispose() {
      observer.disconnect();
      art?.dispose?.();
      canvas?.remove();
      art = null;
      canvas = null;
    },
  };
}

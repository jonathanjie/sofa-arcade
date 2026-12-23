/**
 * The garden's puzzles on a phone: things to drag, tap and swing, drawn on one canvas behind real buttons.
 * Each panel is `(body, send) => ({ update(act, view), dispose })`. The art is in garden-art.mjs and the carving in stonework.mjs.
 */
import { heldButton, onTap } from './panel-kit.mjs';
import { CARVED, HAND, boxIn, buzz, calm, clamp, drawBar, drawBell, drawFlame, drawRing, drawRope, drawWaves, ease, makeDust, makeRope, makeSwing, middle, mix, mountCanvas, moveRope, moveSwing, nearRope, ringSwing } from './garden-art.mjs';
import { BRONZE, STONE, WAX, carve, light, sheet } from './stonework.mjs';

const TAU = Math.PI * 2;
const CORNERS = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];
/** How long a move made here is believed before the host has to agree. */
const TRUST_MS = 800;
const steps = (a, b, rings) => Math.min(Math.abs(a - b), rings - Math.abs(a - b));
const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };

/** The panel becomes a picture on the left and a column on the right, with a canvas behind both. */
function open(body, markup, painter) {
  const panel = body.parentElement;
  panel.classList.add('gp-garden');
  body.innerHTML = `<div class="gp-art"></div>${markup}`;
  const art = body.querySelector('.gp-art');
  const canvas = mountCanvas(body, { ...painter, sized(size) { const box = boxIn(art); painter.sized(size, { ...box, r: Math.min(box.w, box.h) / 2 }); } });
  return { ...canvas, art, dispose() { canvas.dispose(); panel.classList.remove('gp-garden'); } };
}

/** The night behind everything: rock, barely lit. */
function night(size, { tint = [44, 58, 88], stain = [30, 40, 66] } = {}) {
  const back = sheet(size.w, size.h);
  const ctx = back.getContext('2d');
  ctx.drawImage(light(carve(size.w, size.h, 0.5, { shape: c => c.fillRect(0, 0, size.w, size.h), rough: 13, edge: 1, from: 60, stretch: [0.6, 0.8] }), { tint, stain, ambient: 0.1, bright: 0.75 }), 0, 0, size.w, size.h);
  const shade = ctx.createRadialGradient(size.w * 0.25, size.h * 0.3, size.h * 0.3, size.w * 0.4, size.h * 0.5, size.w * 0.8);
  shade.addColorStop(0, '#05080f30');
  shade.addColorStop(1, '#05080fd8');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, size.w, size.h);
  return back;
}

/* ---------- The ropes ---------- */

const ringAt = (ring, rings, { cx, cy, r }, out = 0.81) => { const turn = ring / rings * TAU - Math.PI / 2; return [cx + Math.cos(turn) * r * out, cy + Math.sin(turn) * r * out]; };
/** The great stone, with a worn rim, chisel marks and one old crack. */
function greatStone(r, ratio) {
  const wide = r * 2;
  const block = carve(wide, wide, ratio, {
    shape: ctx => { ctx.beginPath(); for (let n = 0; n <= 60; n++) { const a = n / 60 * TAU; const d = r * (0.975 + 0.014 * Math.sin(n * 2.3) + 0.01 * Math.sin(n * 5.1)); ctx.lineTo(r + Math.cos(a) * d, r + Math.sin(a) * d); } ctx.fill(); },
    cuts: ctx => {
      ctx.lineWidth = r * 0.016;
      ctx.globalAlpha = 0.5;
      for (let n = 0; n < 46; n++) { const a = n * 2.399; const d = r * (0.12 + 0.5 * ((n * 0.618) % 1)); const l = r * (0.05 + 0.06 * ((n * 0.37) % 1)); const [x, y] = [r + Math.cos(a) * d, r + Math.sin(a) * d]; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l * 0.9, y - l); ctx.stroke(); }
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(r, r, r * 0.6, 0, TAU); ctx.lineWidth = r * 0.02; ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = r * 0.014;
      ctx.beginPath(); ctx.moveTo(r * 1.5, r * 0.5); ctx.lineTo(r * 1.36, r * 0.66); ctx.lineTo(r * 1.4, r * 0.78); ctx.lineTo(r * 1.2, r * 0.98); ctx.lineTo(r * 1.24, r * 1.12); ctx.stroke();
    },
    rough: 9, edge: r * 0.05, depth: 5,
  });
  return light(block, { ...STONE, tint: [128, 134, 146], stain: [96, 108, 118], ambient: 0.16, bright: 0.86 });
}

/** The stone, its rings and its ropes. Both the first tying and the slack ropes of the second watch use it. */
function stoneView() {
  let back; let stone; let place;
  const shaken = new Map();
  return {
    dust: makeDust(),
    get place() { return place; },
    sized(size, art) { place = { ...art, r: art.r }; back = night(size); stone = greatStone(art.r, size.ratio); },
    /** Where a rope is tied: the inner lip of the ring. */
    tie: (ring, rings) => ringAt(ring, rings, place, 0.81 - 0.12),
    long: (knots, rings) => 2 * place.r * 0.69 * Math.sin(Math.PI * knots / rings),
    thick: () => clamp(place.r * 0.062, 6, 11),
    refuse(ring) { shaken.set(ring, performance.now()); buzz([30, 40, 30]); },
    ringNear(point, rings, reach = 0.24) { let best = -1; let close = place.r * reach; for (let ring = 0; ring < rings; ring++) { const [x, y] = ringAt(ring, rings, place); const d = Math.hypot(point.x - x, point.y - y); if (d < close) { close = d; best = ring; } } return best; },
    ground(ctx, size, shake = 0) {
      ctx.drawImage(back, 0, 0, size.w, size.h);
      const [x, y] = shake ? [(Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake] : [0, 0];
      ctx.save();
      ctx.shadowColor = '#000'; ctx.shadowBlur = 24 * size.ratio; ctx.shadowOffsetY = 6 * size.ratio;
      ctx.drawImage(stone, place.cx - place.r + x, place.cy - place.r + y, place.r * 2, place.r * 2);
      ctx.restore();
    },
    rings(ctx, { rings, rusted = [], near = () => false, over = -1 }, now) {
      for (let ring = 0; ring < rings; ring++) {
        const [x, y] = ringAt(ring, rings, place);
        const since = now - (shaken.get(ring) ?? -9_999);
        const rust = rusted.includes(ring);
        drawRing(ctx, x, y, clamp(place.r * 0.112, 11, 22), ring + 1, { state: rust ? 'rust' : near(ring) ? 'near' : '', pulse: calm() ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260), over: over === ring, shake: since < 450 ? Math.sin(since / 22) * 6 * (1 - since / 450) : 0 });
      }
    },
  };
}

function ropes(body, send) {
  const view = stoneView();
  const { dust } = view;
  let act; let ends; let made = [];
  let trusted = 0;
  let picked = 0;
  /** Whether this player has picked a rope up yet. Until then nothing glows, and the ropes stir on their pegs. */
  let chosen = false;
  /** The end in somebody's fingers: `{ n, end, x, y, from, moved }`. */
  let held = null;
  let over = -1;
  let tight = 0;
  let oops = ['', 0];
  const pull = heldButton('Pull!', on => { send({ kind: 'hold', on }); if (on) buzz(20); });
  const canvas = open(body, '<p class="gp-line" role="status"></p><div class="gp-pegs"></div><div class="gp-hands" hidden></div>', { sized: (...sizes) => { view.sized(...sizes); made.forEach(rope => { rope.points = null; }); }, draw });
  const [line, pegs, hands] = ['.gp-line', '.gp-pegs', '.gp-hands'].map(name => body.querySelector(name));
  hands.after(pull.node);

  const tied = () => ends.every(pair => !pair.includes(null));
  const openEnd = n => ends[n].indexOf(null);
  /** Why this end cannot go there, or '' when it can. The host checks again. */
  function refusal(n, end, ring) {
    const { rings, rusted, knots } = act;
    const other = ends[n][1 - end];
    if (rusted.includes(ring)) return 'That ring is rusted through.';
    if (ends.some((pair, rope) => pair.some((at, side) => at === ring && !(rope === n && side === end)))) return 'That ring has a rope.';
    if (other === null) return '';
    if (steps(ring, other, rings) !== knots[n]) return `${knots[n]} ${knots[n] === 1 ? 'knot reaches' : 'knots reach'} ${knots[n]} ${knots[n] === 1 ? 'ring' : 'rings'} along.`;
    const inside = at => at > Math.min(ring, other) && at < Math.max(ring, other);
    return ends.some((pair, rope) => rope !== n && !pair.includes(null) && inside(pair[0]) !== inside(pair[1])) ? 'Ropes must not cross.' : '';
  }
  /** Only this phone shows which rings a rope can reach. */
  function reaches(ring) {
    const n = held?.n ?? picked;
    if (!held && !chosen && ends[n].every(at => at === null)) return false;
    const { rings, knots } = act;
    if (tied() && !held) return false;
    const end = held ? held.end : openEnd(n);
    if (end < 0) return false;
    if (ends[n][1 - end] !== null) return !refusal(n, end, ring);
    return !refusal(n, end, ring) && [knots[n], -knots[n]].some(by => { const to = (ring + by + rings) % rings; return !act.rusted.includes(to) && !ends.some((pair, rope) => rope !== n && pair.includes(to)); });
  }
  function set(n, end, ring) {
    ends = ends.map((pair, rope) => (rope === n ? pair.map((at, side) => (side === end ? ring : at)) : pair));
    trusted = performance.now() + TRUST_MS;
    send({ kind: 'tie', n, end, ring: ring ?? -1 });
  }
  function put(n, end, ring) {
    const why = refusal(n, end, ring);
    if (why) { view.refuse(ring); oops = [why, performance.now() + 2_600]; send({ kind: 'tie', n, end, ring }); words(); return; }
    set(n, end, ring);
    buzz(18);
    const [x, y] = ringAt(ring, act.rings, view.place);
    dust.burst(x, y, 12);
    if (!ends[n].includes(null)) picked = Math.max(0, ends.findIndex(pair => pair.includes(null)));
    words();
  }
  /** One end is tied, and no free ring is the right distance away. */
  const deadEnd = () => { const end = openEnd(picked); return end >= 0 && ends[picked][1 - end] !== null && !Array.from({ length: act.rings }, (_, ring) => ring).some(ring => !refusal(picked, end, ring)); };
  function words() {
    const all = tied();
    const short = act.need - act.hands;
    line.toggleAttribute('data-wrong', performance.now() < oops[1]);
    text(line, performance.now() < oops[1] ? oops[0] : all ? (act.hands && short > 0 ? `${short} more to pull!` : act.need > 1 ? `Hold together. ${act.need} people.` : 'Hold it until it is tight.') : ends[picked].includes(null) && ends[picked].some(at => at !== null) ? deadEnd() ? 'It reaches no free ring. Move another rope.' : 'Now tie its other end.' : 'Drag a rope to a ring. Knots are length.');
    pegs.hidden = all;
    pull.node.hidden = hands.hidden = !all;
    hands.innerHTML = Array.from({ length: act.need }, (_, n) => `<i ${n < act.hands ? 'data-on' : ''}></i>`).join('');
  }
  const pegAt = n => { const box = boxIn(pegs); const wide = Math.min(74, box.w / act.knots.length); return { x: box.x + wide * (n + 0.5), y: box.y + 16, wide, h: box.h }; };

  const down = event => {
    if (event.target.closest('button')) return;
    const p = canvas.point(event);
    const grab = (n, end) => { held = { n, end, x: p.x, y: p.y, from: [p.x, p.y], moved: false, was: ends[n][end] }; picked = n; chosen = true; canvas.canvas.setPointerCapture(event.pointerId); words(); };
    if (!pegs.hidden) for (let n = 0; n < act.knots.length; n++) { const peg = pegAt(n); if (ends[n].every(at => at === null) && Math.abs(p.x - peg.x) < peg.wide / 2 && p.y > peg.y - 26) { grab(n, 0); return; } }
    const ring = view.ringNear(p, act.rings);
    const owner = ends.findIndex(pair => pair.includes(ring));
    if (ring >= 0 && owner >= 0) { grab(owner, ends[owner].indexOf(ring)); return; }
    const near = made.map((rope, n) => [nearRope(rope, p.x, p.y), n]).filter(([, n]) => openEnd(n) >= 0 && ends[n].some(at => at !== null)).sort((a, b) => a[0] - b[0])[0];
    // A loose end can lie across a ring it does not fit. Then the thumb means the rope.
    if (near && near[0] < 34 && (ring < 0 || refusal(near[1], openEnd(near[1]), ring))) { grab(near[1], openEnd(near[1])); held.tap = ring; return; }
    if (ring >= 0) {
      const loose = ends[picked].includes(null) ? picked : ends.findIndex(pair => pair.includes(null));
      if (loose >= 0) put(loose, openEnd(loose), ring);
    }
  };
  const move = event => {
    if (!held) return;
    const p = canvas.point(event);
    Object.assign(held, { x: p.x, y: p.y });
    if (!held.moved && Math.hypot(p.x - held.from[0], p.y - held.from[1]) > 9) { held.moved = true; if (held.was !== null) set(held.n, held.end, null); }
    const next = held.moved ? view.ringNear(p, act.rings, 0.3) : -1;
    if (next !== over) { over = next; if (over >= 0 && reaches(over)) buzz(8); }
  };
  const up = () => {
    if (!held) return;
    const { n, end, moved, was, tap = -1 } = held;
    held = null;
    if (moved && over >= 0) put(n, end, over);
    // A tap on a tied end lets it go.
    else if (!moved && was !== null) set(n, end, null);
    else if (!moved && tap >= 0) put(n, end, tap);
    over = -1;
    words();
  };
  body.addEventListener('pointerdown', down);
  canvas.canvas.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel']) canvas.canvas.addEventListener(type, up);

  function draw(ctx, size, seconds, now) {
    if (!act) return;
    if (now > oops[1] && line.hasAttribute('data-wrong')) words();
    const pulling = tied() && act.hands > 0;
    tight = mix(tight, pulling ? 1 : 0, Math.min(1, seconds * 6));
    const strain = calm() ? 0 : act.pull * 3 + (pulling ? 0.6 : 0);
    view.ground(ctx, size, strain);
    if (pulling && !calm() && Math.random() < seconds * (6 + 30 * act.pull)) { const a = Math.random() * TAU; dust.burst(view.place.cx + Math.cos(a) * view.place.r * 0.9, view.place.cy + Math.sin(a) * view.place.r * 0.9, 3, { speed: 40, up: 0 }); }
    const thick = view.thick();
    const order = act.knots.map((_, n) => n).sort((a, b) => Number(a === picked) - Number(b === picked));
    if (!pegs.hidden) for (const n of order) {
      const peg = pegAt(n);
      const empty = ends[n].some(at => at !== null) || (held?.n === n && held.moved);
      ctx.globalAlpha = empty ? 0.35 : 1;
      ctx.fillStyle = '#2a1a0e'; ctx.beginPath(); ctx.arc(peg.x, peg.y + 3, 15, 0, TAU); ctx.fill();
      const on = n === picked && chosen;
      ctx.fillStyle = on ? '#f0b03c' : '#8a6438'; ctx.beginPath(); ctx.arc(peg.x, peg.y, 14, 0, TAU); ctx.fill();
      ctx.fillStyle = on ? '#26120a' : '#ffeccb'; ctx.font = `700 18px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(act.knots[n], peg.x, peg.y);
      ctx.globalAlpha = 1;
    }
    // Rings lie over the ropes' ends, so a rope looks threaded through.
    for (const n of order) {
      const rope = made[n];
      const lift = held?.n === n && held.moved ? held : null;
      let [a, b] = ends[n].map(at => (at === null ? null : view.tie(at, act.rings)));
      let long = view.long(act.knots[n], act.rings) * mix(1.13, 1.0, tight);
      if (!a && !b && !lift) {
        const peg = pegAt(n);
        [a, b] = [[peg.x - 11, peg.y + 6], [peg.x + 11, peg.y + 6]];
        long = Math.min(long, (peg.h - 34) * 2);
      }
      if (lift) {
        const anchor = lift.end ? a : b;
        let at = [lift.x, lift.y];
        // It goes only as far as it is long. A finger beyond that feels the tug.
        if (anchor) { const d = Math.hypot(at[0] - anchor[0], at[1] - anchor[1]); if (d > long) at = [anchor[0] + (at[0] - anchor[0]) / d * long, anchor[1] + (at[1] - anchor[1]) / d * long]; }
        if (over >= 0 && reaches(over)) at = view.tie(over, act.rings);
        if (lift.end) b = at; else a = at;
      }
      const idle = !chosen && !calm() && !ends[n].some(at => at !== null) && Math.sin(now / 1_100 - n * 0.7) > 0.95;
      if (idle && rope.points) for (const point of rope.points) point.px -= 0.25;
      moveRope(rope, a, b, long, seconds, { shake: strain * 0.5, floor: size.h - 12 });
      drawRope(ctx, rope, thick, { lit: n === picked && !tied() && (chosen || ends[n].some(at => at !== null)) ? 1 : 0 });
    }
    view.rings(ctx, { ...act, near: reaches, over }, now);
    dust.draw(ctx, seconds);
  }
  return {
    update(next) {
      act = next;
      if (made.length !== act.knots.length) made = act.knots.map(makeRope);
      if (!ends || performance.now() > trusted || JSON.stringify(ends) === JSON.stringify(act.ends)) ends = act.ends;
      if (!held && !ends[picked]?.includes(null)) picked = Math.max(0, ends.findIndex(pair => pair.includes(null) && pair.some(at => at !== null)), ends.findIndex(pair => pair.includes(null)));
      words();
      pull.node.style.setProperty('--done', act.pull);
    },
    dispose() { body.removeEventListener('pointerdown', down); pull.dispose(); canvas.dispose(); },
  };
}

/* ---------- The seal ---------- */

/** The hook, 2 across and 2.4 down, and its row of dots. `r` is the radius of the whole seal, whose middle is at 0, 0. */
const HOOK = [[1, 1.2], [1, -1], [-1, -1], [-1, 0.1]];
const centre = (corner, r) => [(corner % 2 ? 1 : -1) * r * 0.39, corner > 1 ? r * 0.35 : -r * 0.42];
function glyph(ctx, corner, hook, dots, r, bold = 1) {
  const [x, y] = centre(corner, r);
  if (hook !== undefined) {
    const s = r * 0.155;
    ctx.lineWidth = r * 0.075 * bold;
    ctx.beginPath();
    for (const [dx, dy] of HOOK) ctx.lineTo(x + (hook ? -dx : dx) * s, y - r * 0.07 + dy * s);
    ctx.stroke();
  }
  for (let n = 0; n < (dots ?? 0); n++) { ctx.beginPath(); ctx.arc(x + (n - (dots - 1) / 2) * r * 0.155, y + r * 0.26, r * 0.052 * bold, 0, TAU); ctx.fill(); }
}
function sealFrame(ctx, r) {
  ctx.lineWidth = r * 0.035;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU); ctx.stroke();
  ctx.lineWidth = r * 0.022;
  ctx.beginPath(); ctx.moveTo(-r * 0.86, 0); ctx.lineTo(r * 0.86, 0); ctx.moveTo(0, -r * 0.86); ctx.lineTo(0, r * 0.86); ctx.stroke();
}
const disc = r => ctx => { ctx.beginPath(); ctx.arc(r, r, r * 0.985, 0, TAU); ctx.fill(); };
const blob = r => ctx => { ctx.beginPath(); for (let n = 0; n <= 72; n++) { const a = n / 72 * TAU; const d = r * (0.93 + 0.035 * Math.sin(a * 5 + 1) + 0.025 * Math.sin(a * 3)); ctx.lineTo(r + Math.cos(a) * d, r + Math.sin(a) * d); } ctx.fill(); };
const cutsOf = (cut, r, bold) => ctx => { ctx.translate(r, r); sealFrame(ctx, r); cut.forEach(([hook, dots], corner) => glyph(ctx, corner, hook, dots, r, bold)); };
const stampArt = (cut, r, ratio) => light(carve(r * 2, r * 2, ratio, { shape: disc(r), cuts: cutsOf(cut, r), depth: 9, rough: 2.4, edge: r * 0.05, soft: 1 }), { ...BRONZE, fill: [36, 20, 10], ambient: 0.34, bright: 0.86 });
/** Wax takes the stamp the other way round, and what was cut stands up. */
const mirror = cut => [0, 1, 2, 3].map(corner => { const [hook, dots] = cut[corner ^ 1]; return [1 - hook, dots]; });
const waxArt = (cut, r, ratio) => light(carve(r * 2, r * 2, ratio, { shape: blob(r), cuts: ctx => { if (!cut) return; ctx.translate(r, r); ctx.scale(0.88, 0.88); ctx.translate(-r, -r); cutsOf(mirror(cut), r, 1.1)(ctx); }, depth: 8, rough: 2, edge: r * 0.09, soft: 1.1, raised: true }), { ...WAX, fill: [255, 176, 150], ambient: 0.3, bright: 0.85 });

/** Tap a quarter of the stamp to cut it, then press it into wax. The print comes out the other way round. */
function seal(body, send) {
  const HIT = 0.42; const LONG = 1.05;
  let act; let size; let art; let back; let stamp; let wax; let printed = null;
  let old = null; let fade = 1;
  let pressed = null; let bump = 0; let key;
  const dust = makeDust();
  const spots = CORNERS.flatMap((name, corner) => ['hook', 'dots'].map(what => `<button type="button" class="gp-spot" data-corner="${corner}" data-${what}></button>`)).join('');
  const canvas = open(body, `${spots}<div class="gp-prints"><i data-wax><b>Your print</b></i><i data-rub hidden><b>The posts</b></i></div><div class="gp-foot"><p class="gp-line" role="status"></p><button type="button" class="nc-go" data-print>Test print</button></div>`, {
    sized(next, box) {
      size = next; art = box; back = night(size, { tint: [84, 60, 42], stain: [52, 38, 30] }); stamp = wax = null;
      for (const node of body.querySelectorAll('.gp-spot')) {
        const [x, y] = centre(Number(node.dataset.corner), art.r);
        const hook = node.dataset.hook !== undefined;
        const [wide, tall] = [art.r * 0.76, hook ? art.r * 0.46 : art.r * 0.36];
        Object.assign(node.style, { left: `${art.cx + x - wide / 2}px`, top: `${art.cy + y + (hook ? -art.r * 0.36 : art.r * 0.1)}px`, width: `${wide}px`, height: `${tall}px` });
      }
    }, draw,
  });
  const [line, waxSpot, rubSpot] = ['.gp-line', '[data-wax]', '[data-rub]'].map(name => body.querySelector(name));
  const off = onTap(body, '[data-hook], [data-dots], [data-print]', node => {
    if (node.dataset.print !== undefined) {
      if (pressed !== null && pressed < LONG) return;
      pressed = 0;
      send({ kind: 'print' });
      return;
    }
    const corner = Number(node.dataset.corner);
    const [hook, dots] = act.cut[corner];
    const next = node.dataset.hook !== undefined ? [1 - hook, dots] : [hook, (dots + 1) % 4];
    act = { ...act, said: null, cut: act.cut.map((own, n) => (n === corner ? next : own)) };
    send({ kind: 'cut', corner, hook: next[0], dots: next[1] });
    buzz(14);
    const [x, y] = centre(corner, art.r);
    dust.burst(art.cx + x, art.cy + y + (node.dataset.hook !== undefined ? -art.r * 0.07 : art.r * 0.27), 16, { colours: ['#ffd98a', '#b87321', '#fff0c8'], speed: 150, size: 2 });
    old = stamp; stamp = null; fade = 0; bump = 1;
    words();
  });
  function words() {
    const { said, cut } = act;
    text(line, said === 4 ? '4 of 4! That is the seal!' : said !== null ? `${said} of 4 match.` : pressed !== null ? '' : printed ? 'Print it again.' : 'Tap the hooks and dots.');
    line.toggleAttribute('data-count', said !== null);
    for (const node of body.querySelectorAll('.gp-spot')) { const [hook, dots] = cut[node.dataset.corner]; node.setAttribute('aria-label', `${CORNERS[node.dataset.corner]}: ${node.dataset.hook !== undefined ? `hook ${hook ? 'right' : 'left'}` : `${dots} dots`}`); }
  }
  function draw(ctx, _, seconds) {
    if (!act || !size) return;
    ctx.drawImage(back, 0, 0, size.w, size.h);
    const box = boxIn(waxSpot);
    const r = Math.min(box.w, box.h - 22) / 2;
    const [px, py] = [box.cx, box.y + r];
    stamp ??= stampArt(act.cut, art.r, size.ratio);
    fade = Math.min(1, fade + seconds * 6);
    bump = Math.max(0, bump - seconds * 7);
    if (pressed !== null) { const before = pressed; pressed += seconds; if (before < HIT && pressed >= HIT) { printed = act.cut.map(own => [...own]); wax = null; buzz(35); dust.burst(px, py, 22, { colours: ['#e0574a', '#8c1f1c'], speed: 130 }); bump = 0; words(); } if (pressed > LONG) { pressed = null; words(); } }
    wax ??= waxArt(printed, r, size.ratio);
    const shadow = (blur, drop) => { ctx.shadowColor = '#000c'; ctx.shadowBlur = blur * size.ratio; ctx.shadowOffsetY = drop * size.ratio; };
    // The wax spreads a little when it is struck.
    const squash = pressed !== null && pressed > HIT ? 1 + 0.07 * Math.exp(-(pressed - HIT) * 9) : 1;
    ctx.save();
    shadow(10, 4);
    ctx.globalAlpha = printed && act.said === null && pressed === null ? 0.5 : 1;
    ctx.drawImage(wax, px - r * squash, py - r * squash, r * 2 * squash, r * 2 * squash);
    ctx.restore();
    if (!rubSpot.hidden) rubbing(ctx, boxIn(rubSpot), r);
    const stay = 1 - bump * 0.02;
    if (pressed === null) {
      ctx.save(); shadow(18, 7);
      const s = art.r * stay;
      if (old && fade < 1) ctx.drawImage(old, art.cx - s, art.cy - s, s * 2, s * 2);
      ctx.globalAlpha = fade;
      ctx.drawImage(stamp, art.cx - s, art.cy - s, s * 2, s * 2);
      ctx.restore();
    } else {
      // It turns over on the way, and that is why the print is the other way round.
      const go = pressed < HIT ? ease(pressed / HIT) : 1 - ease(clamp((pressed - HIT - 0.12) / (LONG - HIT - 0.12), 0, 1));
      const [x, y, s] = [mix(art.cx, px, go), mix(art.cy, py, go) - Math.sin(go * Math.PI) * 26, mix(art.r, r * 0.9, go)];
      const turn = Math.cos(go * Math.PI);
      ctx.save(); shadow(26, 16 * Math.sin(go * Math.PI) + 5);
      ctx.translate(x, y);
      ctx.scale(Math.abs(turn) < 0.05 ? 0.05 : turn, 1);
      ctx.drawImage(stamp, -s, -s, s * 2, s * 2);
      ctx.restore();
      if (turn < 0) { ctx.save(); ctx.translate(x, y); ctx.scale(-turn, 1); const top = ctx.createRadialGradient(-s * 0.3, -s * 0.4, s * 0.1, 0, 0, s); top.addColorStop(0, '#e2a24e'); top.addColorStop(1, '#5a3513'); ctx.fillStyle = top; ctx.beginPath(); ctx.arc(0, 0, s * 0.98, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a5a20'; ctx.beginPath(); ctx.arc(0, 0, s * 0.35, 0, TAU); ctx.fill(); ctx.restore(); }
    }
    dust.draw(ctx, seconds);
  }
  /** Alone, the phone keeps a charcoal rubbing of every post that has been read. */
  function rubbing(ctx, box, r) {
    ctx.save();
    ctx.translate(box.cx, box.y + r);
    ctx.shadowColor = '#000a'; ctx.shadowBlur = 8 * size.ratio;
    ctx.fillStyle = '#dcc79c'; ctx.beginPath(); ctx.arc(0, 0, r * 0.97, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = ctx.strokeStyle = '#2b2118'; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.55; sealFrame(ctx, r * 0.98); ctx.globalAlpha = 1;
    const seen = new Set(act.rub.map(([, corner, hook, dots]) => { glyph(ctx, corner, hook, dots, r, 1.15); return corner; }));
    ctx.font = `700 ${r * 0.42}px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.45;
    for (let corner = 0; corner < 4; corner++) if (!seen.has(corner)) ctx.fillText('?', ...centre(corner, r));
    ctx.restore();
  }
  return {
    update(next) {
      const now = JSON.stringify(next);
      if (now === key) return;
      key = now;
      if (act && JSON.stringify(next.cut) !== JSON.stringify(act.cut)) stamp = null;
      act = next;
      if (act.said !== null && !printed && pressed === null) printed = act.cut;
      rubSpot.hidden = !act.rub;
      words();
    },
    dispose() { off(); canvas.dispose(); },
  };
}

/* ---------- The posts ---------- */

const NAMES = { olive: 'Olive', rock: 'Rock', well: 'Well', thorns: 'Thorns', gate: 'Gate' };
/** A standing stone in the dark. A lamp follows the thumb, and shows what is carved. */
function standingStone() {
  let art; let size; let back; let block; let wide; let tall; let left; let top;
  let lamp = null; let next = 0; let face = null; let turn = 1; let wanted = null; let seal;
  function cutStone() {
    const { place, carving } = face;
    wide = Math.min(art.w, art.h * 0.94); tall = art.h;
    [left, top] = [art.cx - wide / 2, art.y];
    const r = Math.min(wide * 0.455, (tall - 34) * 0.49);
    seal = { x: wide / 2, y: 8 + r, r };
    block = carve(wide, tall, Math.min(1.5, size.ratio), {
      shape: ctx => { ctx.beginPath(); ctx.moveTo(wide * 0.03, tall); ctx.bezierCurveTo(wide * 0.01, tall * 0.6, wide * 0.02, tall * 0.3, wide * 0.05, tall * 0.13); ctx.bezierCurveTo(wide * 0.12, tall * 0.005, wide * 0.38, tall * 0.02, wide * 0.55, tall * 0.004); ctx.bezierCurveTo(wide * 0.8, tall * -0.004, wide * 0.94, tall * 0.05, wide * 0.96, tall * 0.2); ctx.bezierCurveTo(wide * 0.995, tall * 0.5, wide * 0.96, tall * 0.8, wide * 0.985, tall); ctx.fill(); },
      cuts: ctx => {
        ctx.save();
        ctx.translate(seal.x, seal.y);
        if (carving) { ctx.globalAlpha = 0.55; sealFrame(ctx, r); ctx.globalAlpha = 1; glyph(ctx, carving.corner, carving.hook, carving.dots, r, 1.25); }
        ctx.restore();
        const big = carving ? 27 : clamp(wide * 0.19, 26, 46);
        ctx.font = `${big}px ${CARVED}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(NAMES[place], wide / 2, carving ? tall - 17 : tall * 0.42);
        ctx.lineWidth = 2;
        if (!carving) { for (const y of [0.3, 0.55]) { ctx.beginPath(); ctx.moveTo(wide * 0.22, tall * y); ctx.lineTo(wide * 0.78, tall * y); ctx.stroke(); } }
      },
      depth: 13, rough: 7, edge: 7, soft: 1.3, from: 20 + NAMES[place].length * 37,
    });
    next = 0;
  }
  return {
    sized(newSize, box) { size = newSize; art = box; back = night(size); if (face) cutStone(); },
    show(value) {
      const same = JSON.stringify(value) === JSON.stringify(wanted);
      if (same) return;
      const round = wanted && value.carving && wanted.carving && value.place === wanted.place;
      wanted = value;
      if (round && !calm()) turn = -1; else { face = value; if (size) cutStone(); }
    },
    /** Carving needs its font, so do it again when that has come. */
    again() { if (face && size) cutStone(); },
    touch(point) { lamp = { ...lamp, x: point.x - left, y: point.y - top, until: performance.now() + 2_500 }; },
    has: point => point.x < art.x + art.w + 6,
    draw(ctx, seconds, now, hit = 0) {
      ctx.drawImage(back, 0, 0, size.w, size.h);
      if (!block) return;
      const from = turn;
      turn = Math.min(1, turn + seconds * 5);
      if (from < 0 && turn >= 0) { face = wanted; cutStone(); }
      const carving = face.carving;
      const [hx, hy] = carving ? centre(carving.corner, seal.r) : [0, 0];
      const home = { x: seal.x + hx * 0.86 + Math.sin(now / 1_300) * 13, y: seal.y + hy * 0.86 + Math.cos(now / 1_700) * 9 };
      lamp ??= { x: wide * 0.1, y: tall * 0.9, sx: wide * 0.1, sy: tall * 0.9, until: 0 };
      const goal = now < lamp.until ? lamp : home;
      lamp.sx = mix(lamp.sx, goal.x, Math.min(1, seconds * 7));
      lamp.sy = mix(lamp.sy, goal.y, Math.min(1, seconds * 7));
      if (now >= next) {
        const flick = calm() ? 1 : 1 + 0.05 * Math.sin(now / 71) + 0.04 * Math.sin(now / 127);
        const start = performance.now();
        light(block, { tint: [134, 134, 134], stain: [98, 108, 98], fill: [214, 196, 160], full: 0.62, ambient: 0.1, bright: 0.34, lamp: [lamp.sx, lamp.sy, 42], reach: wide * 0.42, glow: (1.25 + hit * 0.5) * flick });
        // A slow phone relights it less often.
        next = now + Math.max(50, (performance.now() - start) * 4);
      }
      const shake = hit && !calm() ? Math.sin(now / 16) * hit * 1.6 : 0;
      ctx.save();
      ctx.shadowColor = '#000'; ctx.shadowBlur = 20 * size.ratio;
      ctx.translate(art.cx + shake, top);
      ctx.scale(Math.max(0.04, Math.abs(turn)), 1);
      ctx.drawImage(block.canvas, -wide / 2, 0, wide, tall);
      // A little chalk in the letters, because the lamp is usually elsewhere.
      if (carving) { ctx.font = `27px ${CARVED}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f4e7ce78'; ctx.fillText(NAMES[face.place], 0, tall - 17); }
      ctx.restore();
      // The lamp hangs just under the thumb, off the carving.
      const [x, y] = [left + lamp.sx, Math.min(top + lamp.sy + 24, size.h - 6)];
      if (now < lamp.until) {
        ctx.fillStyle = '#7a4526'; ctx.beginPath(); ctx.ellipse(x, y + 4, 15, 6, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#a8663a'; ctx.beginPath(); ctx.ellipse(x, y + 2, 12, 3.4, 0, 0, TAU); ctx.fill();
        drawFlame(ctx, x + 7, y, 17, now);
      }
      // A right-facing hook is easy to miss in the dark, so its quarter keeps a thin gold edge.
      if (carving && turn > 0.9) {
        ctx.save(); ctx.translate(left + seal.x, top + seal.y);
        ctx.strokeStyle = '#ffc95c70'; ctx.lineWidth = 2;
        const start = [Math.PI, -Math.PI / 2, Math.PI / 2, 0][carving.corner];
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, seal.r * 0.94, start, start + Math.PI / 2); ctx.closePath(); ctx.stroke();
        ctx.restore();
      }
    },
  };
}

const sayCarving = ({ corner, hook, dots }) => [`${CORNERS[corner]}.`, hook === undefined ? '' : `Hook ${hook ? 'right' : 'left'}.`, dots === undefined ? '' : dots ? `${dots} ${dots === 1 ? 'dot' : 'dots'}.` : 'No dots.'].filter(Boolean);

/** The oak arm that everything hangs from, and an iron hook at `x` for each. */
function drawArm(ctx, x0, x1, y, hooks) {
  const wood = ctx.createLinearGradient(0, y - 8, 0, y + 6);
  wood.addColorStop(0, '#9a6d40'); wood.addColorStop(0.5, '#6a4526'); wood.addColorStop(1, '#2c1a0c');
  ctx.fillStyle = '#02040a80'; ctx.fillRect(x0, y - 3, x1 - x0, 12);
  ctx.fillStyle = wood; ctx.beginPath(); ctx.roundRect(x0, y - 8, x1 - x0, 13, 3); ctx.fill();
  ctx.strokeStyle = '#2c1a0c70'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 6, y - 3); ctx.lineTo(x1 - 22, y - 4); ctx.moveTo(x0 + 24, y + 1); ctx.lineTo(x1 - 6, y); ctx.stroke();
  ctx.strokeStyle = '#aab6ca'; ctx.lineWidth = 2.5;
  for (const x of hooks) { ctx.beginPath(); ctx.arc(x, y + 8, 4, -Math.PI / 2, Math.PI); ctx.stroke(); }
}
/** Make a button that can be dragged to swing what hangs behind it. A tap rings it. */
function swings(node, canvas, find) {
  let from = null;
  const down = event => { event.preventDefault(); from = { ...canvas.point(event), moved: false }; node.setPointerCapture(event.pointerId); };
  const move = event => {
    const swing = from && find();
    if (!swing) return;
    const p = canvas.point(event);
    if (Math.abs(p.x - from.x) > 7) from.moved = true;
    if (from.moved) swing.held = clamp((from.x - p.x) / 90, -0.75, 0.75);
  };
  const up = () => { const swing = from && find(); if (swing) { swing.held = null; if (!from.moved) { ringSwing(swing); buzz(12); } } from = null; };
  const key = event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); const swing = find(); if (swing) ringSwing(swing); } };
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('keydown', key);
  for (const type of ['pointerup', 'pointercancel']) node.addEventListener(type, up);
}

/** Read what is carved here. Ring the post's iron and your own bell, and hang the bell if they swing alike. */
function post(body, send) {
  const stone = standingStone();
  const dust = makeDust();
  let act; let view; let key; let bar = null; let bell = null; let drop = 0; let size;
  const canvas = open(body, `<p class="gp-read" hidden></p><p class="gp-line" role="status"></p><div class="gp-hang" hidden><button type="button" class="gp-spot" data-do="tap"><b>The post</b></button><button type="button" class="gp-spot" data-do="bell"><b></b></button></div><div class="gp-row"><button type="button" data-do="round" hidden>Go round</button><button type="button" class="nc-go" data-do="hang" hidden></button></div>`, { sized(next, art) { size = next; stone.sized(next, art); }, draw });
  const [says, line, hang, tapSpot, bellSpot, roundButton, hangButton] = ['.gp-read', '.gp-line', '.gp-hang', '[data-do=tap]', '[data-do=bell]', '[data-do=round]', '[data-do=hang]'].map(name => body.querySelector(name));
  document.fonts.load(`22px ${CARVED}`).then(stone.again, () => {});
  swings(tapSpot, canvas, () => bar);
  swings(bellSpot, canvas, () => bell);
  const off = onTap(body, '[data-do=round], [data-do=hang]', node => { send({ kind: node.dataset.do }); buzz(18); });
  const lampTo = event => { if (event.target === canvas.canvas && (event.buttons || event.type === 'pointerdown')) { const p = canvas.point(event); if (stone.has(p)) stone.touch(p); } };
  canvas.canvas.addEventListener('pointerdown', lampTo);
  canvas.canvas.addEventListener('pointermove', lampTo);
  function draw(ctx, _, seconds, now) {
    if (!act) return;
    if (bar) moveSwing(bar, seconds);
    if (bell) moveSwing(bell, seconds);
    stone.draw(ctx, seconds, now, bar?.hit ?? 0);
    if (!hang.hidden) {
      const [a, b] = [boxIn(tapSpot), boxIn(bellSpot)];
      const y = a.y + 6;
      const tall = Math.min(a.h - 40, 150);
      drawArm(ctx, a.x - 24, Math.min(size.w, b.x + b.w), y, [a.cx, b.cx]);
      drawWaves(ctx, a.cx, y + tall * 0.6, tall * 0.24, bar);
      drawBar(ctx, a.cx, y + 9, tall, bar);
      drop = Math.min(1, drop + seconds * 4);
      const onHook = act.hung !== null;
      // A bell in the hand waits just under its hook. A hung one has dropped onto it.
      const lift = onHook ? 0 : 7 + Math.sin(now / 420) * 1.5;
      drawWaves(ctx, b.cx, y + tall * 0.62, tall * 0.42, bell);
      drawBell(ctx, b.cx, y + 9 + lift - (1 - ease(drop)) * 26, tall, bell, { ghost: !bell, glow: act.tested === 1 ? 1 : 0 });
    }
    dust.draw(ctx, seconds);
  }
  return {
    update(next, whole) {
      act = next; view = whole;
      const now = JSON.stringify([act, view.bell]);
      if (now === key) return;
      key = now;
      const { place, carving, note, hung, sides, tested } = act;
      stone.show({ place, carving });
      const holding = view.bell !== undefined;
      const ringing = note !== undefined;
      hang.hidden = !ringing;
      if (ringing && bar?.note !== note) bar = makeSwing(note);
      const mine = holding ? view.bell : hung ?? null;
      const before = bell?.where;
      if (mine === null) bell = null;
      else if (bell?.note !== mine || before !== holding) {
        bell = Object.assign(makeSwing(mine), { where: holding, speed: before === undefined ? 0 : 3 });
        drop = 0;
        if (before === true && !holding && size) { const box = boxIn(bellSpot); dust.burst(box.cx, box.y + 12, 10, { colours: ['#ffd98a', '#aab6ca'] }); }
      }
      bellSpot.disabled = mine === null;
      text(bellSpot.firstElementChild, mine === null ? 'No bell' : holding ? 'Your bell' : 'Hung here');
      roundButton.hidden = !sides;
      hangButton.hidden = !ringing || (!holding && hung === null);
      text(hangButton, holding ? hung === null ? 'Hang it here' : 'Swap the bells' : 'Take it down');
      hangButton.classList.toggle('nc-go', holding);
      const read = carving ? sayCarving(carving) : [];
      // With no bell to try, the carving has the whole column.
      const large = read.length > 0 && !ringing;
      says.hidden = !large;
      line.hidden = large;
      if (large) says.innerHTML = read.map(part => `<span>${part}</span>`).join('');
      line.toggleAttribute('data-wrong', tested === 0);
      text(line, tested === 0 ? 'Clank! Wrong bell.' : tested === 1 ? 'That is the right bell.' : ringing && !holding && hung !== null ? 'Now walk under the bell to test it.' : ringing && holding ? 'Do they swing the same?' : read.join(' ') || 'Find a bell and try it here.');
    },
    dispose() { off(); canvas.dispose(); },
  };
}

/** Standing guard at a post in the first watch. Something is out there, or it is only an owl. */
function watch(body, send) {
  const stone = standingStone();
  let act; let bell = null; let owl = 0; let was = 0;
  const canvas = open(body, '<p class="gp-line" role="status"></p><div class="gp-hang"><button type="button" class="gp-spot" data-do="tap"><b>Ring yours</b></button><i class="gp-dark"></i></div><button type="button" class="nc-go gp-alarm" data-do="alarm">It’s here!</button>', { sized: stone.sized, draw });
  const [line, tapSpot, dark] = ['.gp-line', '[data-do=tap]', '.gp-dark'].map(name => body.querySelector(name));
  document.fonts.load(`22px ${CARVED}`).then(stone.again, () => {});
  swings(tapSpot, canvas, () => bell);
  const off = onTap(body, '[data-do=alarm]', () => { send({ kind: 'alarm' }); buzz(30); });
  const lampTo = event => { if (event.buttons || event.type === 'pointerdown') { const p = canvas.point(event); if (stone.has(p)) stone.touch(p); } };
  canvas.canvas.addEventListener('pointerdown', lampTo);
  canvas.canvas.addEventListener('pointermove', lampTo);
  function draw(ctx, _, seconds, now) {
    if (!act) return;
    if (bell) moveSwing(bell, seconds);
    stone.draw(ctx, seconds, now, bell?.hit ?? 0);
    const a = boxIn(tapSpot);
    const tall = Math.min(a.h - 34, 150);
    drawArm(ctx, a.x - 24, a.x + a.w, a.y + 6, [a.cx]);
    drawWaves(ctx, a.cx, a.y + 6 + tall * 0.62, tall * 0.42, bell);
    drawBell(ctx, a.cx, a.y + 15, tall, bell);
    owl = mix(owl, act.wrong ? 1 : 0, Math.min(1, seconds * 9));
    drawOwl(ctx, boxIn(dark), owl, now);
  }
  return {
    update(next) {
      act = next;
      stone.show({ place: act.place });
      if (bell?.note !== act.note) bell = Object.assign(makeSwing(act.note), { speed: 3 });
      if (act.wrong && !was) buzz([25, 50, 25]);
      was = act.wrong;
      line.toggleAttribute('data-wrong', Boolean(act.wrong));
      text(line, act.wrong ? 'Only an owl.' : 'Ring yours. Does it match the TV?');
    },
    dispose() { off(); canvas.dispose(); },
  };
}
/** Black leaves that stir, and the owl that lives in them. */
function drawOwl(ctx, box, up, now) {
  const { cx, y, w, h } = box;
  const floor = y + h;
  ctx.save();
  ctx.beginPath(); ctx.rect(box.x - 40, y - 8, w + 60, h + 8); ctx.clip();
  if (up > 0.02) {
    const s = Math.min(w, h) / 100;
    ctx.save();
    ctx.translate(cx, floor + 90 * s * (1 - up) - 54 * s);
    ctx.scale(s, s);
    ctx.fillStyle = '#5b4a3c'; ctx.beginPath(); ctx.moveTo(-26, 40); ctx.bezierCurveTo(-34, 0, -30, -24, -27, -40); ctx.lineTo(-13, -30); ctx.quadraticCurveTo(0, -34, 13, -30); ctx.lineTo(27, -40); ctx.bezierCurveTo(30, -24, 34, 0, 26, 40); ctx.fill();
    ctx.fillStyle = '#8b7560'; ctx.beginPath(); ctx.ellipse(0, 22, 15, 20, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5b4a3c'; ctx.lineWidth = 2; for (const [dx, dy] of [[-6, 12], [6, 12], [0, 20], [-7, 28], [7, 28]]) { ctx.beginPath(); ctx.arc(dx, dy, 4, 0, Math.PI); ctx.stroke(); }
    const shut = now % 1_700 < 130 ? 0.12 : 1;
    for (const side of [-1, 1]) { ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.ellipse(side * 12, -14, 10.5, 10.5 * shut, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.ellipse(side * 12, -14, 5, 5 * shut, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#d9a04a'; ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(4, -6); ctx.lineTo(0, 3); ctx.fill();
    ctx.restore();
  }
  for (let n = 0; n < 34; n++) {
    const t = (n * 0.618) % 1;
    const stir = calm() ? 0 : Math.sin(now / 700 + n) * 0.09 + up * Math.sin(now / 45 + n * 2) * 0.12;
    ctx.save();
    ctx.translate(box.x + t * w, floor - ((n * 0.37) % 1) * h * 0.34);
    ctx.rotate((t - 0.5) * 1.9 + stir);
    ctx.fillStyle = ['#0a1118', '#101b26', '#16242f'][n % 3];
    ctx.beginPath(); ctx.ellipse(0, -h * 0.13, 5.5, h * 0.17, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- Slack ropes in the second watch ---------- */

/** One listens and one hauls. `creak` knows which rope, and `haul` has the hands. */
function loose(body, send) {
  const HAUL_WAIT_MS = 700;
  const view = stoneView();
  const { dust } = view;
  let act; let made = []; let key; let mine = null; let since = 0; let tense = 0; let wrong = 0; let left; let good = 0;
  const canvas = open(body, '<p class="gp-line" role="status"></p><p class="gp-read" hidden></p><div class="gp-names"></div><div class="gp-turns"></div>', { sized: (...sizes) => { view.sized(...sizes); made.forEach(rope => { rope.points = null; }); }, draw });
  const [line, says, names, turns] = ['.gp-line', '.gp-read', '.gp-names', '.gp-turns'].map(name => body.querySelector(name));
  const nameOf = n => act.ends[n].map(ring => ring + 1).sort((a, b) => a - b).join(' to ');
  const take = n => { if (mine === n) return; mine = n; since = performance.now(); send({ kind: 'haul', n: n ?? -1 }); if (n !== null) buzz(20); words(); };
  const down = event => {
    if (act?.kind !== 'haul') return;
    const button = event.target.closest('[data-rope]');
    const p = canvas.point(event);
    const near = made.map((rope, n) => [nearRope(rope, p.x, p.y), n]).sort((a, b) => a[0] - b[0])[0];
    const n = button ? Number(button.dataset.rope) : near[0] < 30 ? near[1] : null;
    if (n === null) return;
    event.preventDefault();
    body.setPointerCapture(event.pointerId);
    take(n);
  };
  const up = () => take(null);
  const keys = event => { const button = event.target.closest('[data-rope]'); if (button && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); if (event.type === 'keyup') take(null); else if (!event.repeat) take(Number(button.dataset.rope)); } };
  body.addEventListener('pointerdown', down);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) body.addEventListener(type, up);
  body.addEventListener('keydown', keys);
  body.addEventListener('keyup', keys);
  function words() {
    const now = performance.now();
    if (act.done > 0) wrong = 0;
    line.toggleAttribute('data-wrong', now < wrong && act.kind === 'haul');
    text(line, act.kind === 'creak' ? 'Shout it out!' : now < good ? 'Tight! Now the next one.' : now < wrong ? 'Not that one.' : mine !== null ? 'Keep pulling!' : act.rope !== undefined ? `It creaks: ${nameOf(act.rope)}. Hold it.` : 'Hold the rope that creaks. Ask the listener.');
    for (const button of names.children) button.toggleAttribute('data-on', Number(button.dataset.rope) === mine);
  }
  function draw(ctx, size, seconds, now) {
    if (!act) return;
    const holding = act.kind === 'haul' && mine !== null;
    const working = holding && act.done > 0;
    if (holding && !working && now - since > HAUL_WAIT_MS && now > wrong) { wrong = now + 1_400; buzz([25, 40, 25]); words(); }
    if (now > wrong && line.hasAttribute('data-wrong')) words();
    tense = mix(tense, holding ? 1 : 0, Math.min(1, seconds * 9));
    view.ground(ctx, size, working && !calm() ? act.done * 3 : 0);
    act.ends.forEach((pair, n) => {
      const creaks = act.rope === n;
      const [a, b] = pair.map(ring => view.tie(ring, act.rings));
      const slack = n === mine ? mix(1.12, working ? 1 : 1.07, tense) : creaks ? 1.2 + Math.sin(now / 240) * 0.04 : 1.05;
      moveRope(made[n], a, b, view.long(act.knots[n], act.rings) * slack, seconds, { shake: calm() ? 0 : n === mine ? (working ? 1.4 : 0.8) : creaks ? 1.6 + 1.6 * Math.max(0, Math.sin(now / 240)) : 0 });
      drawRope(ctx, made[n], view.thick(), { lit: n === mine || (creaks && act.kind === 'creak') ? 1 : 0 });
      if (creaks) { const [x, y] = middle(made[n]); const beat = (now / 700) % 1; ctx.strokeStyle = `rgba(255, 214, 130, ${1 - beat})`; ctx.lineWidth = 3; for (const side of [0, Math.PI]) { ctx.beginPath(); ctx.arc(x, y, 14 + beat * 22, side - 0.6, side + 0.6); ctx.stroke(); } }
    });
    view.rings(ctx, act, now);
    if (working) {
      // The pull fills a gold ring round the stone.
      const { cx, cy, r } = view.place;
      ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#05080f'; ctx.beginPath(); ctx.arc(cx, cy, r - 1, -Math.PI / 2, -Math.PI / 2 + TAU * act.done); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = '#ffc95c'; ctx.stroke();
    }
    dust.draw(ctx, seconds);
  }
  return {
    update(next) {
      act = next;
      if (made.length !== act.knots.length) made = act.knots.map(makeRope);
      if (left !== undefined && act.left < left) {
        good = performance.now() + 1_600; wrong = 0; buzz(60);
        if (view.place) dust.burst(view.place.cx, view.place.cy, 40, { speed: 260, colours: ['#cfd3da', '#ffd98a'] });
        // The host has let go for everyone. A new rope needs a new grip.
        mine = null;
      }
      left = act.left;
      const now = JSON.stringify([act.kind, act.rope, act.left, act.ends]);
      if (now !== key) {
        key = now;
        names.innerHTML = act.kind === 'haul' ? act.knots.map((_, n) => `<button type="button" data-rope="${n}">${nameOf(n)}</button>`).join('') : '';
        says.hidden = act.kind !== 'creak';
        if (act.kind === 'creak') says.innerHTML = `<span>${nameOf(act.rope)}</span>`;
        turns.innerHTML = `<b>${act.left} more to tighten</b>`;
      }
      words();
    },
    dispose() { if (mine !== null) send({ kind: 'haul', n: -1 }); body.removeEventListener('pointerdown', down); for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) body.removeEventListener(type, up); body.removeEventListener('keydown', keys); body.removeEventListener('keyup', keys); canvas.dispose(); },
  };
}

export const GARDEN_PANELS = { ropes, seal, post, watch, creak: loose, haul: loose };

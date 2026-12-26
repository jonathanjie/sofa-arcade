/** The house's puzzles on a phone. Each panel is `(body, send) => ({ update(act, view), dispose })`, a picture on the left and a column on the right. */
import { localPoint } from '../bethlehem-dossier/turn.mjs';
import { boxIn, buzz, calm, clamp, ease, mix, mountCanvas } from './garden-art.mjs';
import { LOCK_NAMES } from './copy.mjs';
import { SIGNS } from './maps.mjs';
import { boards, city, drawFace, drawKnock, drawPatrol, drawPot, drawSign, hook, iron, night, plaster, timber } from './house-art.mjs';
import { chalkPeople } from './house-build.mjs';
import { heldButton, onTap } from './panel-kit.mjs';

const TAU = Math.PI * 2;
const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
const NUMBERS = ['none', 'one', 'two', 'three'];
const spoken = groups => groups.map(count => NUMBERS[count]).join(', ');

/** The canvas lies behind the whole panel. `paint(ctx, box, seconds, now)` draws in the picture's own corner of it. */
function open(body, markup, { sized, paint }) {
  const panel = body.parentElement;
  panel.classList.add('gp-garden', 'gp-house');
  body.innerHTML = `<div class="gp-art"></div>${markup}`;
  const art = body.querySelector('.gp-art');
  let box;
  const canvas = mountCanvas(body, {
    sized(size) { box = { ...boxIn(art), ratio: size.ratio }; sized(box); },
    draw(ctx, size, seconds, now) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12); ctx.clip();
      ctx.translate(box.x, box.y);
      paint(ctx, box, seconds, now);
      ctx.restore();
      Object.assign(ctx, { strokeStyle: '#0a0705', lineWidth: 3 });
      ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 12); ctx.stroke();
    },
  });
  return { art, dispose() { canvas.dispose(); panel.classList.remove('gp-garden', 'gp-house'); } };
}

/* ---------- The wall of knocks ---------- */

function wall(body) {
  let list = [];
  let back;
  const panel = open(body, '<p class="gp-line">We chalked every friend’s knock here.</p><p class="gp-line" data-soft>The patrol listens. We cross off each knock once it’s used.</p>', {
    sized: ({ w, h, ratio }) => { back = plaster(w, h, ratio); },
    paint(ctx, { w, h }) {
      ctx.drawImage(back, 0, 0, w, h);
      const tall = (h - 16) / Math.max(1, list.length);
      list.forEach(([a, b, c, used], n) => {
        if (n) { ctx.fillStyle = '#5a3a2040'; ctx.fillRect(w * 0.08, 8 + n * tall, w * 0.84, 1.5); }
        drawKnock(ctx, 8, 8 + n * tall, w - 16, tall, [a, b, c], { used: Boolean(used), most: 13 });
      });
    },
  });
  return {
    update(act) {
      list = act.wall;
      const words = list.map(([a, b, c, used]) => `${spoken([a, b, c])}${used ? ', used' : ''}`).join('. ');
      if (panel.art.getAttribute('aria-label') !== words) { panel.art.setAttribute('role', 'img'); panel.art.setAttribute('aria-label', words); }
    },
    dispose: panel.dispose,
  };
}

/* ---------- The door ---------- */

const SEEN_MS = 2_000;
/** The taps appear as they are heard. Holding an answer gives the others time to shout. Whoever opens looks through the peephole first. */
function door(body, send) {
  let act = null;
  let wood; let frame; let lid; let slate;
  let shake = 0; let fresh = 0; let count = 0; let lift = 0;
  let seen = null; let seenAt = 0; let tally; let said = null;
  const panel = open(body, '<p class="gp-line" data-says role="status"></p><div class="gp-taps" role="img"></div><div class="gp-answers"></div>', {
    sized({ w, h, ratio }) {
      wood = boards(w, h, ratio, { count: 5, straps: [0.07, 0.93] });
      const [wide, tall] = [w * 0.52, h * 0.3];
      frame = iron(wide + 20, tall + 20, ratio, [0.05, 0.5, 0.95]);
      lid = boards(wide, tall, ratio, { count: 3, straps: [0.5] });
      slate = plaster(w * 0.92, h * 0.46, ratio);
    },
    paint(ctx, { w, h }, seconds, now) {
      shake = Math.max(0, shake - seconds * 5); fresh = Math.max(0, fresh - seconds * 5);
      const showing = seen !== null && now - seenAt < SEEN_MS;
      lift += ((showing ? 1 : 0) - lift) * Math.min(1, seconds * 12);
      ctx.save();
      if (!calm()) ctx.translate(Math.sin(now * 0.09) * shake * 4, Math.cos(now * 0.13) * shake * 2);
      ctx.drawImage(wood, -4, -4, w + 8, h + 8);
      const [wide, tall] = [w * 0.52, h * 0.3];
      const known = act?.wall;
      const [x, y] = [(w - wide) / 2, known ? h * 0.12 : h * 0.3];
      ctx.fillStyle = '#0009'; ctx.beginPath(); ctx.roundRect(x - 8, y - 6, wide + 20, tall + 22, 8); ctx.fill();
      ctx.drawImage(frame, x - 10, y - 10, wide + 20, tall + 20);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, wide, tall); ctx.clip();
      ctx.fillStyle = '#0b1a3a'; ctx.fillRect(x, y, wide, tall);
      if (seen !== null && lift > 0.02) drawFace(ctx, x, y, wide, tall, seen);
      // The lid slides up. While it is down, a line of moonlight shows under it, and a shadow moves there when somebody waits.
      const down = 1 - ease(clamp(lift, 0, 1)) * 0.86;
      ctx.drawImage(lid, 0, 0, lid.width, lid.height, x, y - tall * (1 - down) - tall * 0.06, wide, tall);
      if (down > 0.95) {
        const glow = ctx.createLinearGradient(0, y + tall * 0.86, 0, y + tall);
        glow.addColorStop(0, '#6f9bea00'); glow.addColorStop(1, '#8fb6ff'); ctx.fillStyle = glow; ctx.fillRect(x, y + tall * 0.86, wide, tall * 0.14);
        if (act?.knock) { ctx.fillStyle = '#04070f'; const at = x + wide * (0.5 + (calm() ? 0 : Math.sin(now / 900) * 0.12)); ctx.fillRect(at - wide * 0.2, y + tall * 0.9, wide * 0.4, tall * 0.1); }
      }
      ctx.restore();
      ctx.restore();
      if (!known) return;
      ctx.drawImage(slate, w * 0.04, h * 0.5, w * 0.92, h * 0.46);
      const row = h * 0.46 / known.length;
      known.forEach(([a, b, c, used], n) => drawKnock(ctx, w * 0.06, h * 0.5 + n * row, w * 0.88, row, [a, b, c], { used: Boolean(used), most: 8 }));
    },
  });
  const taps = body.querySelector('.gp-taps');
  const buttons = [['open', 'Open'], ['still', 'Keep still']].map(([say, words]) => { const button = heldButton(words, on => send({ kind: 'answer', say: on ? say : 'none' })); button.say = say; body.querySelector('.gp-answers').append(button.node); return button; });
  let key;
  return {
    update(next, view) {
      const before = act;
      act = next;
      const heard = next.heard.reduce((sum, n) => sum + n, 0);
      if (heard > count) { shake = fresh = 1; buzz(18); }
      count = heard;
      if (before?.knock && next.knock && before.say) said = before.say;
      if (before?.knock && !next.knock) {
        // Only somebody who opened sees who it was.
        if ((before.say ?? said) === 'open') { seen = view.tally > tally; seenAt = performance.now(); buzz(seen ? 30 : [70, 50, 70]); }
        said = null;
      }
      tally = view.tally;
      const showing = seen !== null && performance.now() - seenAt < SEEN_MS;
      const words = showing ? (seen ? 'A friend! Come in, quick.' : 'Not one of us! Keep still.') : next.knock ? next.wall ? 'Is this knock on the wall?' : 'Upstairs! Do we know this knock?' : 'Nobody at the door. Listen.';
      text(body.querySelector('[data-says]'), words);
      const now = String(next.heard);
      if (now !== key) {
        key = now;
        taps.innerHTML = next.heard.map(n => `<span>${'<i></i>'.repeat(n) || '<i data-none></i>'}</span>`).join('');
        taps.setAttribute('aria-label', next.knock ? `Heard: ${spoken(next.heard)}` : 'Nothing heard');
      }
      taps.toggleAttribute('data-quiet', !next.knock);
      for (const { node, say } of buttons) { node.disabled = !next.knock; node.style.setProperty('--done', next.say === say ? next.done : 0); }
    },
    dispose() { for (const button of buttons) button.dispose(); panel.dispose(); },
  };
}

/* ---------- Pulling, sliding and dropping ---------- */

/**
 * How each lock looks and which way it is pulled. `make(w, h, ratio)` cuts the pieces once.
 * `draw(ctx, w, h, p, pieces)` shows it from 0, open, to 1, shut.
 */
const DROP = [0, 1];
const ACROSS = [1, 0];
const piece = (ctx, image, x, y, w, h) => { ctx.fillStyle = '#0007'; ctx.fillRect(x + 3, y + 6, w, h); ctx.drawImage(image, x, y, w, h); };
const LEAF = { x: 0.13, y: 0.14, w: 0.74, h: 0.7 };
const windowIn = (ctx, w, h, { back, sky, leaf }, open) => {
  ctx.drawImage(back, 0, 0, w, h);
  const [x, y, wide, tall] = [w * LEAF.x, h * LEAF.y, w * LEAF.w, h * LEAF.h];
  ctx.fillStyle = '#3a2415'; ctx.fillRect(x - 9, y - 9, wide + 18, tall + 18);
  ctx.drawImage(sky, x, y, wide, tall);
  for (const s of [0, 1]) { const own = Array.isArray(open) ? open[s] : open; const part = mix(1, 0.16, own); const across = wide / 2 * part; ctx.drawImage(leaf, s ? x + wide - across : x, y, across, tall); ctx.fillStyle = `rgba(6,8,20,${own * 0.45})`; ctx.fillRect(s ? x + wide - across : x, y, across, tall); }
};
const WINDOW = (w, h, ratio) => ({ back: plaster(w, h, ratio), sky: night(w * LEAF.w, h * LEAF.h, ratio), leaf: boards(w * LEAF.w / 2, h * LEAF.h, ratio, { count: 3, straps: [0.2, 0.8] }), bar: timber(w * 0.9, h * 0.13, ratio), hook: hook(w * 0.11, h * 0.2, ratio) });
const LOCK_ART = {
  ready: {
    back: { way: ACROSS, words: 'Slide the bar along to its bracket.', make: (w, h, ratio) => ({ door: boards(w, h, ratio), bar: timber(w * 0.8, h * 0.15, ratio), hook: hook(w * 0.13, h * 0.24, ratio) }),
      draw(ctx, w, h, p, { door: back, bar, hook: iron2 }) { ctx.drawImage(back, 0, 0, w, h); piece(ctx, bar, mix(-w * 0.66, w * 0.1, p), h * 0.46, w * 0.8, h * 0.15); for (const x of [0.1, 0.77]) ctx.drawImage(iron2, w * x, h * 0.42, w * 0.13, h * 0.24); } },
    shutters: { way: ACROSS, words: 'Shut one half. Then the other, fast!', slipped: 'The wind blew it open!', make: WINDOW, draw: (ctx, w, h, p, pieces) => windowIn(ctx, w, h, pieces, [1 - clamp(p * 2, 0, 1), 1 - clamp(p * 2 - 1, 0, 1)]) },
    hatch: { way: [0, -1], reach: 0.24, words: 'Hand over hand. Do not stop!', slipped: 'It slipped! Keep pulling.', make: (w, h, ratio) => ({ back: plaster(w, h, ratio), sky: night(w * 0.62, h * 0.3, ratio), side: timber(h * 1.05, w * 0.06, ratio, []), rung: timber(w * 0.34, h * 0.045, ratio, []) }),
      draw(ctx, w, h, p, { back, sky, side, rung }) {
        ctx.drawImage(back, 0, 0, w, h);
        ctx.fillStyle = '#3a2415'; ctx.fillRect(w * 0.16, 0, w * 0.68, h * 0.33); ctx.drawImage(sky, w * 0.19, 0, w * 0.62, h * 0.3);
        const up = -h * 0.84 * p;
        for (const x of [0.33, 0.67]) { ctx.save(); ctx.translate(w * x, h * 0.98 + up); ctx.rotate(-Math.PI / 2); ctx.drawImage(side, 0, -w * 0.03, h * 1.05, w * 0.06); ctx.restore(); }
        for (let k = 0; k < 7; k++) piece(ctx, rung, w * 0.33, h * (0.86 - k * 0.145) + up, w * 0.34, h * 0.045);
      } },
  },
  shut: {
    beam: { way: DROP, words: 'Drop your end of the beam.', make: (w, h, ratio) => ({ door: boards(w, h, ratio, { count: 6, split: 0.5 }), bar: timber(w * 1.06, h * 0.24, ratio), hook: hook(w * 0.17, h * 0.34, ratio) }),
      draw(ctx, w, h, p, { door: back, bar, hook: iron2 }) { ctx.drawImage(back, 0, 0, w, h); piece(ctx, bar, -w * 0.03, mix(h * 0.1, h * 0.54, p), w * 1.06, h * 0.24); for (const x of [0.08, 0.75]) ctx.drawImage(iron2, w * x, h * 0.5, w * 0.17, h * 0.34); } },
    back: { way: DROP, words: 'Drop the bar into its bracket.', make: (w, h, ratio) => ({ door: boards(w, h, ratio), bar: timber(w * 0.8, h * 0.15, ratio), hook: hook(w * 0.13, h * 0.24, ratio) }),
      draw(ctx, w, h, p, { door: back, bar, hook: iron2 }) { ctx.drawImage(back, 0, 0, w, h); ctx.save(); ctx.translate(w * 0.16, h * 0.55); ctx.rotate(-0.52 * (1 - p)); piece(ctx, bar, -w * 0.06, -h * 0.075, w * 0.8, h * 0.15); ctx.restore(); for (const x of [0.1, 0.77]) ctx.drawImage(iron2, w * x, h * 0.42, w * 0.13, h * 0.24); } },
    shutters: { way: ACROSS, words: 'Slide the bar across.', make: WINDOW,
      draw(ctx, w, h, p, pieces) { windowIn(ctx, w, h, pieces, 0); piece(ctx, pieces.bar, mix(-w * 0.76, w * 0.05, p), h * 0.43, w * 0.9, h * 0.13); for (const x of [0.11, 0.78]) ctx.drawImage(pieces.hook, w * x, h * 0.4, w * 0.11, h * 0.2); } },
    hatch: { way: DROP, words: 'Pull the hatch down.', make: (w, h, ratio) => ({ back: plaster(w, h, ratio), sky: night(w * 0.72, h * 0.72, ratio), lid: boards(w * 0.72, h * 0.72, ratio, { count: 5, straps: [0.18, 0.82] }) }),
      draw(ctx, w, h, p, { back, sky, lid }) { ctx.drawImage(back, 0, 0, w, h); ctx.fillStyle = '#3a2415'; ctx.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8); ctx.drawImage(sky, w * 0.14, h * 0.14, w * 0.72, h * 0.72); const tall = h * 0.72 * mix(0.14, 1, p); ctx.drawImage(lid, w * 0.14, h * 0.14, w * 0.72, tall); Object.assign(ctx, { strokeStyle: '#8d94a6', lineWidth: 6 }); ctx.beginPath(); ctx.arc(w * 0.5, h * 0.14 + tall * 0.9, w * 0.055, 0, TAU); ctx.stroke(); } },
    bolt: { way: ACROSS, words: 'Slide the bolt.', make: (w, h, ratio) => ({ door: boards(w, h, ratio, { count: 6, split: 0.5 }), bar: iron(w * 0.66, h * 0.13, ratio), knob: iron(w * 0.09, h * 0.2, ratio), loop: iron(w * 0.07, h * 0.24, ratio, [0.5]) }),
      draw(ctx, w, h, p, { door: back, bar, knob, loop }) { ctx.drawImage(back, 0, 0, w, h); const x = mix(-w * 0.2, w * 0.22, p); piece(ctx, bar, x, h * 0.43, w * 0.66, h * 0.13); piece(ctx, knob, x + w * 0.3, h * 0.47, w * 0.09, h * 0.2); for (const at of [0.08, 0.36, 0.57, 0.8]) piece(ctx, loop, w * at, h * 0.375, w * 0.07, h * 0.24); } },
  },
};
/** How far the thumb goes for one pull, as a part of the picture's shorter side. */
const REACH = 0.42;
/** How long a pull made here is believed before the host has to agree. */
const TRUST_MS = 900;

/** The whole picture is the handle, so nobody has to aim. */
function pulling(kind) {
  return (body, send) => {
    let act = null; let art; let pieces; let made; let box;
    let from = null; let pull = 0; let shown = null; let ahead = 0; let aheadAt = -9_999; let bump = 0; let ready = 0; let slipped = 0;
    const cut = () => { const key = act && box && `${act.lock} ${box.w} ${box.h}`; if (!key || made === key) return; made = key; art = LOCK_ART[kind][act.lock]; pieces = art.make(box.w, box.h, box.ratio); };
    const goes = () => (act.open ? art.way.map(value => -value) : art.way);
    /** Where the piece stands: every pull that counted, and the one in the hand. */
    const target = () => {
      const [done, need] = act.open ? [0, 1] : [act.jolt ? 0 : act.done, act.jolt ? 1 : act.need];
      // The rest of a lock's people have their own piece to pull.
      const part = kind === 'shut' ? pull + ahead : (Math.min(need, done + ahead) + (ahead ? 0 : pull)) / need;
      const at = clamp(part, 0, 1);
      return act.open ? 1 - at : at;
    };
    const panel = open(body, `<p class="gp-line" data-name></p><p class="gp-line" role="status"></p><p class="gp-line" data-count></p><div class="gp-hands" aria-hidden="true"></div><button type="button" class="gp-spot"></button>`, {
      sized(next) { box = next; made = null; cut(); },
      paint(ctx, { w, h }, seconds, now) {
        if (!act) return;
        cut();
        if (ahead && now - aheadAt > TRUST_MS) ahead = 0;
        const to = target();
        shown = shown === null ? to : from !== null || calm() ? to : shown + (to - shown) * Math.min(1, seconds * 14);
        bump = Math.max(0, bump - seconds * 6);
        ctx.save();
        const loose = act.jolt && !calm() ? Math.sin(now / 45) * 1.6 : 0;
        ctx.translate(loose + Math.sin(now * 0.1) * bump * 4, bump * 5);
        art.draw(ctx, w, h, shown, pieces);
        ctx.restore();
        if (act.wait) { ctx.fillStyle = '#05080f8c'; ctx.fillRect(0, 0, w, h); return; }
        if (from !== null || ahead) return;
        // Gold arrows run the way it has to be pulled.
        const [x, y] = goes();
        for (let n = 0; n < 3; n++) {
          const t = calm() ? 0.5 : (now / 1_100 + n / 3) % 1;
          const along = (n - 1) * 0.13;
          ctx.save();
          ctx.translate(w * (0.5 + x * along), h * (0.5 + y * along));
          ctx.rotate(Math.atan2(y, x));
          ctx.globalAlpha = 0.35 + 0.65 * Math.sin(t * Math.PI) ** 2;
          for (const [colour, wide] of [['#1a0d05', 15], ['#ffd36b', 8]]) { Object.assign(ctx, { strokeStyle: colour, lineWidth: wide, lineCap: 'round', lineJoin: 'round' }); ctx.beginPath(); ctx.moveTo(-9, -15); ctx.lineTo(8, 0); ctx.lineTo(-9, 15); ctx.stroke(); }
          ctx.restore();
        }
      },
    });
    const handle = body.querySelector('.gp-spot');
    const place = () => { const at = boxIn(panel.art); Object.assign(handle.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px` }); };
    const watch = new ResizeObserver(place);
    watch.observe(panel.art);
    function finish() {
      from = null; pull = 0;
      if (act.wait) { send({ kind: 'drag' }); buzz(20); bump = 0.4; return; }
      ahead = 1; aheadAt = performance.now(); bump = 1; buzz([25, 30, 45]);
      send({ kind: 'drag' });
    }
    handle.addEventListener('pointerdown', event => { event.preventDefault(); if (!act || ahead) return; handle.setPointerCapture(event.pointerId); from = localPoint(event, handle); });
    handle.addEventListener('pointermove', event => {
      if (from === null) return;
      const at = localPoint(event, handle);
      const [x, y] = goes();
      const part = ((at.x - from.x) * x + (at.y - from.y) * y) / Math.min(at.width, at.height) / (art?.reach ?? REACH);
      pull = clamp(part, 0, act.wait ? 0.12 : 1);
      if (part >= 1) finish();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, () => { from = null; pull = 0; });
    handle.addEventListener('keydown', event => { if (!event.repeat && [' ', 'Enter'].includes(event.key)) { event.preventDefault(); finish(); } });
    const [title, line, count] = body.querySelectorAll('.gp-line');
    const dots = body.querySelector('.gp-hands');
    return {
      update(next) {
        if (act && (act.done !== next.done || act.jolt !== next.jolt || act.lock !== next.lock)) { ahead = 0; if (act.lock !== next.lock) shown = null; }
        if (act && act.lock === next.lock && next.done < act.done && !next.jolt) { slipped = performance.now() + 1_800; bump = 1; buzz([40, 40, 40]); }
        if (act?.wait && !next.wait) { ready = performance.now(); buzz([30, 60, 30]); }
        act = next;
        cut();
        const words = next.wait ? 'Hold the door.' : next.jolt ? 'It shook loose. Pull it tight.' : next.open ? { beam: 'Lift the beam.', back: 'Lift the bar.', shutters: 'Slide the bar back.', hatch: 'Push the hatch up.', bolt: 'Slide the bolt back.' }[next.lock] : ready ? 'Now! Slide the bolt.' : performance.now() < slipped && art?.slipped ? art.slipped : art?.words ?? LOCK_ART[kind][next.lock].words;
        text(title, LOCK_NAMES[next.lock]);
        text(line, words);
        line.toggleAttribute('data-wrong', Boolean(next.jolt) || performance.now() < slipped);
        handle.setAttribute('aria-label', words);
        text(count, next.wait ? `${next.wait} still to come.` : '');
        count.hidden = !next.wait;
        const many = !next.wait && !next.open && !next.jolt && next.need > 1;
        dots.hidden = !many;
        if (many && dots.dataset.key !== `${next.done} ${next.need}`) { dots.dataset.key = `${next.done} ${next.need}`; dots.innerHTML = Array.from({ length: next.need }, (_, n) => `<i ${n < next.done ? 'data-on' : ''}></i>`).join(''); }
      },
      dispose() { watch.disconnect(); panel.dispose(); },
    };
  };
}

/* ---------- The doorpost ---------- */

/** Everyone says how many came in while a cloth covers the chalk. Then it comes off, and the people are counted one by one. */
function tally(body, send) {
  let n = 0; let shown = null; let act; let wood; let chalk; let box; let bare = 0; let key;
  const draw = () => { chalk = document.createElement('canvas'); chalk.width = box.w * box.ratio; chalk.height = box.h * 0.6 * box.ratio; chalkPeople(chalk.getContext('2d'), chalk.width, chalk.height, shown ?? 0); };
  const panel = open(body, '<p class="gp-line" role="status"></p><div class="gp-row"><button type="button" data-by="-1" aria-label="One less">−</button><output>0</output><button type="button" data-by="1" aria-label="One more">+</button></div><button type="button" class="nc-go" data-say>That many</button>', {
    sized(next) { box = next; wood = boards(next.w, next.h, next.ratio, { count: 3, straps: [] }); draw(); },
    paint(ctx, { w, h }, seconds, now) {
      ctx.drawImage(wood, 0, 0, w, h);
      ctx.drawImage(chalk, 0, h * 0.18, w, h * 0.6);
      bare = calm() ? Number(shown !== null) : clamp(bare + (shown === null ? -seconds : seconds) * 1.6, 0, 1);
      if (bare >= 1) return;
      // The cloth hangs in folds over the doorpost, and slides off to the floor.
      ctx.save();
      ctx.translate(0, ease(bare) * h * 1.05);
      const cloth = ctx.createLinearGradient(0, 0, w, 0);
      for (let k = 0; k <= 12; k++) cloth.addColorStop(k / 12, ['#5d3b2a', '#9a6a48', '#744a33', '#3f271c'][k % 4]);
      ctx.fillStyle = '#0007'; ctx.beginPath(); ctx.rect(w * 0.05, h * 0.12, w * 0.92, h * 0.74); ctx.fill();
      ctx.fillStyle = cloth; ctx.beginPath(); ctx.moveTo(w * 0.04, h * 0.1);
      for (let k = 0; k <= 12; k++) ctx.lineTo(w * (0.04 + 0.92 * k / 12), h * (0.1 + 0.012 * Math.sin(k * 1.7)));
      for (let k = 12; k >= 0; k--) ctx.lineTo(w * (0.04 + 0.92 * k / 12), h * (0.84 + 0.022 * Math.sin(k * 2.1 + (calm() ? 0 : now / 900))));
      ctx.fill();
      ctx.fillStyle = '#ffe9c4'; ctx.font = `700 ${Math.min(h * 0.4, 120)}px "NC Hand", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.85;
      ctx.fillText('?', w / 2, h * 0.47);
      ctx.restore();
    },
  });
  panel.art.parentElement.parentElement.classList.add('gp-post');
  const [line, row, say] = ['.gp-line', '.gp-row', '[data-say]'].map(name => body.querySelector(name));
  const off = onTap(body, '[data-by], [data-say]', node => {
    if (node.dataset.say !== undefined) { send({ kind: 'count', n }); buzz(25); return; }
    n = clamp(n + Number(node.dataset.by), 0, 30);
    text(body.querySelector('output'), String(n));
    if (act && act.mine !== null) text(say, act.mine === n ? `You said ${n}` : `Change ${act.mine} to ${n}`);
    buzz(8);
  });
  return {
    update(next, view) {
      act = next;
      const over = Boolean(view.poll?.done);
      const now = JSON.stringify([act, over]);
      if (now === key) return;
      key = now;
      if (shown !== act.shown) { shown = act.shown; if (box) draw(); if (shown) buzz(12); }
      if (over && act.mine === shown) buzz([30, 40, 60]);
      panel.art.setAttribute('role', 'img');
      panel.art.setAttribute('aria-label', shown === null ? 'A cloth covers the doorpost' : `Chalk people on the doorpost: ${shown}`);
      row.hidden = say.hidden = shown !== null;
      text(say, act.mine === null ? 'That many' : act.mine === n ? `You said ${act.mine}` : `Change ${act.mine} to ${n}`);
      line.toggleAttribute('data-large', shown !== null);
      text(line, over ? (act.mine === shown ? `${shown}. You were right!` : act.mine === null ? `${shown} came in.` : `${shown} came in. You said ${act.mine}.`) : shown !== null ? String(shown) : act.mine === null ? 'Think back. Count only those who came in.' : 'Now wait for the others.');
    },
    dispose() { off(); body.parentElement.classList.remove('gp-post'); panel.dispose(); },
  };
}

/* ---------- The back door ---------- */

/** Two taps, or a single drag. Only the top pot moves, and the mark travels with the input. */
function jar(body, send) {
  let jars; let back; let bar; let pick; let pointer; let bad = -1; let until = 0;
  const panel = open(body, `<p class="gp-line" data-name>Back door</p><p class="gp-line" role="status"></p>
    <div class="gp-pot-shelves">${'<button class="gp-spot" type="button"></button>'.repeat(4)}</div>`, {
    sized({ w, h, ratio }) {
      back = boards(w, h, ratio, { count: 8, straps: [.08, .83] });
      bar = timber(w, h * .108, ratio);
    },
    paint(ctx, { w, h }, seconds, now) {
      if (!jars) return;
      ctx.drawImage(back, 0, 0, w, h);
      const span = w * .24;
      const r = Math.min(span * .46, h * .133);
      for (const [i, rack] of jars.entries()) {
        const cx = w * .02 + span * (i + .5);
        const high = h * .69;
        const lit = pick?.from === i || pointer?.to === i;
        ctx.fillStyle = '#100906cb';
        ctx.strokeStyle = until > now && i === bad ? '#ff8168' : lit ? '#ffce69' : '#946136';
        ctx.lineWidth = lit ? 3 : 2;
        ctx.beginPath(); ctx.roundRect(cx - span * .47, h * .116, span * .94, high, [r, r, 4, 4]); ctx.fill(); ctx.stroke();
        if (i === 3) {
          // The bar is caught behind the jars on the right.
          ctx.drawImage(bar, cx - span * .39, h * .54, span * 1.5, h * .108);
          ctx.drawImage(bar, cx - span * .37, h * .893, span * .74, h * .069);
        } else drawSign(ctx, i, cx, h * .926, Math.min(h * .061, span * .31));
        for (const [level, mark] of rack.entries()) {
          const raised = pick?.from === i && level === rack.length - 1;
          if (!raised || !pointer?.moving) drawPot(ctx, mark, cx, h * .79 - r * (level * 2.08 + (raised ? .43 : 0)), r, raised);
        }
      }
      if (pointer?.moving && pick) drawPot(ctx, pick.mark, pointer.x, pointer.y, r, true);
    },
  });
  const line = body.querySelector('[role=status]');
  const shelves = body.querySelector('.gp-pot-shelves');
  const buttons = Array.from(shelves.children);
  const describe = () => {
    const words = pick ? 'Set it on another shelf.' : 'Two jars to each sign. Leave the bar clear.';
    text(line, words);
    buttons.forEach((node, n) => {
      node.setAttribute('aria-pressed', String(pick?.from === n));
      const contents = jars[n].map(mark => SIGNS[mark]).join(' then ') || 'empty';
      node.setAttribute('aria-label', `${n !== 3 ? SIGNS[n] : 'Bar'} shelf, ${contents}`);
    });
  };
  const select = from => {
    if (!jars?.[from].length) return;
    pick = { from, mark: jars[from].at(-1), height: jars[from].length };
    buzz(12);
    describe();
  };
  const put = to => {
    if (!pick) return;
    if (pick.from !== to) {
      send({ kind: 'jar', ...pick, to });
      if (jars[to].length >= 2) {
        bad = to; until = performance.now() + 700; buzz([32, 30, 32]);
        text(line, 'No room there.');
        return;
      }
    }
    pick = null;
    describe();
  };
  const column = point => clamp(Math.floor((point.x / point.width - .02) / .24), 0, 3);
  shelves.addEventListener('pointerdown', event => {
    if (pointer || !jars) return;
    event.preventDefault();
    const point = localPoint(event, shelves), n = column(point);
    if (pick) { put(n); return; }
    select(n);
    if (!pick) return;
    shelves.setPointerCapture(event.pointerId);
    pointer = { id: event.pointerId, start: point.x, moving: false };
  });
  shelves.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const { x, y, width } = localPoint(event, shelves);
    if (Math.abs(x - pointer.start) > 6) pointer.moving = true;
    Object.assign(pointer, { x, y, to: column({ x, width }) });
  });
  shelves.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    if (pointer.moving) put(column(localPoint(event, shelves)));
    pointer = null;
  });
  for (const type of ['pointercancel', 'lostpointercapture']) shelves.addEventListener(type, event => {
    if (pointer?.id === event.pointerId) { pointer = pick = null; describe(); }
  });
  buttons.forEach((node, n) => node.addEventListener('click', event => {
    if (!event.detail) { if (pick) put(n); else select(n); }
  }));
  let key;
  return {
    update(next) {
      const current = JSON.stringify(next.jars);
      if (key === current) return;
      if (key) buzz(18);
      key = current;
      if (pick && String(jars[pick.from]) !== String(next.jars[pick.from])) pointer = pick = null;
      jars = next.jars;
      describe();
    },
    dispose: panel.dispose,
  };
}

/* ---------- The roof and the shutter pins ---------- */

function lookout(body) {
  let act; let back; let shown; let alone;
  const panel = open(body, '<p class="gp-line" data-signal role="status"></p><p class="gp-line" data-call></p><p class="gp-line" data-soft></p>', {
    sized: ({ w, h, ratio }) => { back = city(w, h, ratio); },
    paint(ctx, { w, h }, seconds, now) {
      if (!act) return;
      ctx.drawImage(back, 0, 0, w, h);
      shown = calm() ? act.done : mix(shown, act.done, Math.min(1, seconds * 7));
      drawPatrol(ctx, w, h, act.lane, shown, calm() ? 0 : now);
    },
  });
  panel.art.setAttribute('role', 'img');
  return {
    update(next, view) {
      if (act?.done === next.done && alone === view.you.solo) return;
      alone = view.you.solo;
      if (act) buzz(30);
      act = next;
      shown ??= act.done;
      const order = next.lane.slice(next.done).map(n => SIGNS[n]);
      panel.art.setAttribute('aria-label', `The patrol passes ${order.join(', then ')}.`);
      text(body.querySelector('[data-signal]'), order[0]);
      text(body.querySelector('[data-call]'), view.you.solo ? 'I’ll remember their path.' : 'Call it out. Let the boots hide the click.');
      text(body.querySelector('[data-soft]'), order.length > 1 ? `Then ${order.slice(1).join(' · ')}` : 'Last window.');
    },
    dispose: panel.dispose,
  };
}

/** A captive bronze pin, with the sign burned above. It moves with the thumb. */
function pin(body, send) {
  let act; let wood; let shaft; let loop; let pos = 0; let finger;
  const panel = open(body, '<p class="gp-line" data-signal></p><p class="gp-line" role="status"></p><div class="gp-hands" aria-hidden="true"><i></i><i></i><i></i><i></i></div><button class="gp-spot" type="button"></button>', {
    sized({ w, h, ratio }) {
      wood = boards(w, h, ratio, { count: 6, split: .5, straps: [.12, .89] });
      shaft = iron(w * .6, h * .086, ratio, [.1, .22]);
      loop = iron(w * .11, h * .233, ratio, [.5]);
    },
    paint(ctx, { w, h }, seconds, now) {
      if (!act) return;
      if (!finger) pos = calm() ? 0 : Math.max(0, pos - seconds * 3);
      ctx.drawImage(wood, 0, 0, w, h);
      const size = Math.min(w, h) * .15;
      drawSign(ctx, act.n, w * .5, h * .36, size, '#1a1009');
      drawSign(ctx, act.n, w * .5, h * .35, size);
      const x = w * (mix(-.14, .27, pos) + (act.wrong && !calm() ? Math.sin(now / 33) * .018 : 0));
      piece(ctx, shaft, x, h * .63, w * .6, h * .086);
      for (const n of [.26, .67]) piece(ctx, loop, n * w, h * .557, w * .11, h * .233);
      ctx.beginPath(); ctx.arc(x + w * .245, h * .67, size * .47, 0, TAU);
      ctx.fillStyle = '#97734b'; ctx.strokeStyle = '#ffdb89'; ctx.lineWidth = 3; ctx.fill(); ctx.stroke();
      if (!finger && !act.wrong && act.roof >= 2 && (!act.lane || act.lane[act.done] === act.n)) {
        const pulse = calm() ? 1 : .78 + .22 * Math.sin(now / 210);
        ctx.globalAlpha = pulse;
        for (const t of [.48, .555]) {
          ctx.beginPath(); ctx.moveTo(w * t, h * .61); ctx.lineTo(w * (t + .044), h * .675); ctx.lineTo(w * t, h * .74);
          ctx.lineWidth = 5; ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = '#ffdf91'; ctx.stroke();
        }
      }
    },
  });
  const handle = body.querySelector('.gp-spot');
  const status = body.querySelector('[role=status]');
  const done = () => { if (act && !handle.disabled) { send({ kind: 'pin', n: act.n }); buzz(30); } };
  handle.addEventListener('pointerdown', event => {
    if (finger) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    finger = { id: event.pointerId, x: localPoint(event, handle).x };
  });
  handle.addEventListener('pointermove', event => {
    if (finger?.id !== event.pointerId) return;
    const { x, width } = localPoint(event, handle);
    pos = clamp((x - finger.x) / (width * .36), 0, 1);
    if (pos >= 1) { finger = null; done(); }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, event => { if (finger?.id === event.pointerId) finger = null; });
  handle.addEventListener('click', event => { if (!event.detail) done(); });
  return {
    update(next) {
      if (act?.n === next.n && act.done === next.done && act.wrong === next.wrong && act.roof === next.roof && Boolean(act.lane) === Boolean(next.lane)) return;
      if (next.wrong && !act?.wrong) buzz([35, 36, 35]);
      act = next;
      handle.disabled = next.roof < 2 || Boolean(next.wrong);
      handle.setAttribute('aria-label', `Slide the ${SIGNS[act.n]} pin to the right`);
      text(body.querySelector('[data-signal]'), SIGNS[act.n]);
      const words = act.wrong ? 'Clatter! Not this window yet.'
        : !act.roof ? 'Who can pull up the ladder?'
          : act.roof === 1 ? 'Someone must look from the roof.'
            : act.lane ? `Boots at ${SIGNS[act.lane[act.done]]}. Slide that pin.`
              : act.roof === 3 ? 'Who saw the patrol? Check the roof again.' : 'Slide right when the roof calls your sign.';
      text(status, words);
      status.toggleAttribute('data-wrong', Boolean(next.wrong));
      body.querySelectorAll('.gp-hands i').forEach((node, n) => node.toggleAttribute('data-on', n < act.done));
    },
    dispose: panel.dispose,
  };
}

export const HOUSE_PANELS = { wall, door, ready: pulling('ready'), shut: pulling('shut'), tally, jar, lookout, pin };

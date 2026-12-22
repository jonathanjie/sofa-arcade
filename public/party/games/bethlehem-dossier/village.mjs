/**
 * What a clerk can do in Bethlehem without walking: watch the shepherds' fires, knock like a friend, and ring for a patrol.
 * The fires, the door and the bell explain themselves. At most, a riddle is carved nearby.
 */
import { animator, calm, cobweb, flameArt, gloom, glow, grain, masonry, oneFinger, seeded, setAttr, still, strikeCoin, trust } from './instruments.mjs';
import { PLATE, ramp, screw, stud, timber } from './together.mjs';
import { markPath } from './icons.mjs';
import { localPoint } from './turn.mjs';

const html = String.raw;
const TAU = Math.PI * 2;
const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
const buzz = pattern => { navigator.vibrate?.(pattern); };

function panel(body, name, inside) {
  const root = document.createElement('div');
  root.className = `nc-i nv-${name}`;
  root.innerHTML = inside;
  body.append(root);
  return { root, find: selector => root.querySelector(selector), all: selector => [...root.querySelectorAll(selector)] };
}

/** A sign cut into stone: the dark groove, and the light along its lower edge. */
function carve(ctx, name, x, y, size, { groove = '#120d0c', lit = '#e6d3aa' } = {}) {
  const path = new Path2D(markPath(name));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 42, size / 42);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [shift, colour, width] of [[1.3, lit, 4.4], [0, groove, 4.4]]) {
    ctx.save();
    ctx.translate(shift * 0.6, shift);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke(path);
    ctx.restore();
  }
  ctx.restore();
}

/* ---------- The hills ---------- */

const BEATS = 5;
const [SHORT, LONG, GAP, DARK] = [250, 750, 300, 1600];
const beatsOf = pattern => Array.from({ length: BEATS }, (_, n) => (pattern >> (BEATS - 1 - n)) & 1);
/** Whether a fire is up at a moment on the hills' shared clock. Every phone on a ladder sees the same. */
export function burning(pattern, t) {
  const beats = beatsOf(pattern).map(long => (long ? LONG : SHORT));
  const round = beats.reduce((sum, beat) => sum + beat + GAP, DARK - GAP);
  let left = ((t % round) + round) % round;
  for (const beat of beats) {
    if (left < beat) return true;
    left -= beat + GAP;
    if (left < 0) return false;
  }
  return false;
}

/** Where each fire burns, as shares of the picture, and how large it looks. The middle one is furthest away. */
const FIRES = [[0.2, 0.655, 1], [0.505, 0.5, 0.86], [0.81, 0.64, 1]];

function paintHills(ctx, w, h) {
  const random = seeded(61);
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, '#040914');
  sky.addColorStop(0.6, '#0b1c35');
  sky.addColorStop(1, '#27435f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#dfeaf6';
  for (let n = 0; n < 110; n++) { ctx.globalAlpha = 0.12 + random() * 0.6; const size = 0.8 + random() * 1.1; ctx.fillRect(random() * w, random() ** 1.3 * h * 0.5, size, size); }
  ctx.globalAlpha = 1;
  const ridge = (points, fill, line) => {
    ctx.beginPath();
    ctx.moveTo(-5, h);
    ctx.lineTo(-5, points[0][1] * h);
    for (let n = 1; n < points.length; n++) {
      const [[ax, ay], [bx, by]] = [points[n - 1], points[n]];
      const middle = (ax + bx) / 2 * w;
      ctx.bezierCurveTo(middle, ay * h, middle, by * h, bx * w, by * h);
    }
    ctx.lineTo(w + 5, h);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  };
  const grass = (from, to, count, colour) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.1;
    for (let n = 0; n < count; n++) {
      const [x, y, tall] = [random() * w, h * (from + random() * (to - from)), 3 + random() * 5];
      ctx.beginPath();
      ctx.moveTo(x - 2, y);
      ctx.lineTo(x - 4, y - tall * 0.7);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 1, y - tall);
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 5, y - tall * 0.6);
      ctx.stroke();
    }
  };
  ridge([[0, 0.44], [0.16, 0.36], [0.36, 0.46], [0.6, 0.34], [0.84, 0.42], [1, 0.36]], '#142b46', '#5f82a055');
  // The furthest shepherd's hill, then the two nearer ones with their terraces.
  ridge([[0, 0.62], [0.24, 0.6], [0.5, 0.475], [0.74, 0.6], [1, 0.62]], '#10233b', '#6c8eac70');
  grass(0.56, 0.66, 46, '#34536f70');
  ridge([[0, 0.6], [0.2, 0.625], [0.42, 0.75], [0.62, 0.76], [0.8, 0.61], [1, 0.57]], '#0c1b2f', '#7fa0bc80');
  for (let n = 1; n < 6; n++) ridge([[0, 0.6 + n * 0.05], [0.2, 0.625 + n * 0.052], [0.42, 0.75 + n * 0.036], [0.62, 0.76 + n * 0.036], [0.8, 0.61 + n * 0.052], [1, 0.57 + n * 0.055]], n % 2 ? '#0a1829' : '#0d1e33', '#4a6a8838');
  grass(0.72, 0.92, 90, '#3c5c7860');
  // Olive trees, crouched over as though they listen.
  for (const [x, y, s, flip] of [[0.045, 0.61, 0.23, 1], [0.375, 0.735, 0.15, -1], [0.66, 0.735, 0.2, 1], [0.955, 0.585, 0.26, -1]]) {
    ctx.save();
    ctx.translate(x * w, y * h);
    ctx.scale(s * h / 100 * flip, s * h / 100);
    ctx.fillStyle = '#050b15';
    ctx.fill(new Path2D('M-10 6C-4-12-16-24-8-40L-26-58-22-62-4-48 2-70H8L6-44 26-58 30-54 10-34C4-20 10-8 16 6ZM-44-58C-50-76-30-86-18-82-12-98 14-100 22-86 40-90 54-74 42-60 36-48 18-52 10-58-2-48-16-50-20-54-30-46-42-48-44-58Z'));
    ctx.strokeStyle = '#4e708d80';
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D('M22-86C40-90 54-74 42-60M-18-82C-12-98 14-100 22-86'));
    ctx.restore();
  }
  // Sheep lie folded on the grass.
  for (const [x, y, s] of [[0.29, 0.79, 1], [0.325, 0.815, 0.9], [0.115, 0.76, 1], [0.6, 0.84, 1.1], [0.7, 0.78, 0.9], [0.9, 0.76, 1]]) {
    ctx.save();
    ctx.translate(x * w, y * h);
    ctx.scale(s * h / 330, s * h / 330);
    ctx.fillStyle = '#5d7891';
    ctx.fill(new Path2D('M-11 0C-15-6-9-12-4-10 0-14 8-13 9-8 14-6 12 0 8 0Z'));
    ctx.fillStyle = '#0a1424';
    ctx.fill(new Path2D('M8-8C12-11 17-8 16-4 13-1 9-2 8-4Z'));
    ctx.restore();
  }
  grain(ctx, w, h, 0.8);
}

/** The edge of the roof, close to the eye. */
function paintRoof(ctx, w, h) {
  const top = h * 0.9;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-2, h);
  ctx.lineTo(-2, top - 8);
  for (let n = 0; n <= 14; n++) ctx.lineTo(w * n / 14, top - 8 + ((n * 7) % 5) * 1.4);
  ctx.lineTo(w + 2, h);
  ctx.closePath();
  ctx.clip();
  masonry(ctx, 0, top - 14, w, h - top + 20, { tones: ['#3b4350', '#323a48', '#2b323f'], seam: '#080a10', shine: '#b9cbe050', course: 26, seed: 12 });
  ctx.fillStyle = ramp(ctx, 0, top - 10, 0, h, [[0, '#04060b00'], [1, '#04060be0']]);
  ctx.fillRect(0, top - 14, w, h);
  ctx.restore();
  // The ladder's two horns stand up over it.
  for (const x of [w * 0.43, w * 0.57]) timber(ctx, x - 7, h * 0.83, 14, h * 0.2, 90 + Math.round(x), [[0, '#6b4a2f'], [0.4, '#3f2817'], [1, '#1c100a']]);
}

/** A shepherd by a fire, with the sign of his friends on a standing stone. What faces the fire is drawn again in its light. */
const fireArt = html`<svg viewBox="-70 -128 140 140" aria-hidden="true"><path class="nv-ground" d="M-66 8C-40-2 40-2 66 8 40 14-40 14-66 8Z"/>
  <g class="nv-man"><path class="nv-dark" d="M28 6C26-22 30-48 42-52 40-62 48-68 55-64 62-60 61-52 57-48 66-40 68-14 68 6Z"/><path class="nv-lit" d="M28 6C26-22 30-48 42-52 40-62 46-66 50-65 45-58 48-52 46-47 38-36 37-14 38 6Z"/><path class="nv-crook" d="M31 6 24-60C22-74 36-78 38-66"/></g>
  <g class="nv-logs"><path d="M-16 5 14-1M-14-1 16 5" stroke-linecap="round"/></g><g class="nv-fire" transform="scale(.92)">${flameArt}</g><g class="nv-embers"><circle cx="-6" cy="1" r="2"/><circle cx="3" cy="2" r="2.400"/><circle cx="9" cy="0" r="1.600"/></g></svg>`;

function hills(body) {
  const { root, find, all } = panel(body, 'hills', html`<canvas class="nc-scene"></canvas><div class="nv-fires">${FIRES.map(([x, y, size]) => `<div class="nv-post" role="img" style="left:${x * 100}%;top:${y * 100}%;--size:${size}"><i class="nv-wash"></i><canvas class="nv-stone"></canvas>${fireArt}</div>`).join('')}</div>
    <canvas class="nc-frame"></canvas><p class="nc-riddle">Three friends are awake.</p>`);
  const posts = all('.nv-post');
  let act;
  let zero = null;
  let carved = '';
  let stops = [];
  const undraw = [still(find('.nc-scene'), paintHills), still(find('.nc-frame'), paintRoof)];
  const motion = animator(() => {
    if (!act) return false;
    const now = performance.now() - zero;
    act.fires.forEach(([, pattern], n) => posts[n].toggleAttribute('data-lit', burning(pattern, now)));
    return true;
  });
  return {
    update(next) {
      act = next;
      // Follow the host's clock, and take up small differences gently so that no flash is cut short.
      const told = performance.now() - act.t;
      zero = zero === null || Math.abs(told - zero) > 250 ? told : zero + (told - zero) * 0.1;
      const key = act.fires.map(([name]) => name).join();
      if (carved !== key) {
        carved = key;
        stops.forEach(stop => stop());
        stops = act.fires.map(([name], n) => still(posts[n].querySelector('.nv-stone'), (ctx, w, h) => paintStone(ctx, w, h, name, n)));
      }
      act.fires.forEach(([name, pattern], n) => setAttr(posts[n], 'aria-label', `The fire by the ${name} stone flashes ${beatsOf(pattern).map(long => (long ? 'long' : 'short')).join(', ')}.`));
      motion.run();
    },
    dispose() {
      motion.stop();
      [...undraw, ...stops].forEach(stop => stop());
      root.remove();
    },
  };
}

/** A standing stone, pale enough to read while its fire is down. */
function paintStone(ctx, w, h, name, n) {
  const random = seeded(130 + n);
  ctx.scale(w / 100, h / 130);
  const slab = new Path2D(['M12 130C10 84 8 40 20 18 34 2 66 0 80 14 94 34 90 84 88 130Z', 'M16 130C8 90 14 50 14 26 26 6 58 4 84 20 92 48 88 96 90 130Z', 'M10 130C14 86 6 48 16 22 36 6 70 0 86 24 94 52 86 90 92 130Z'][n % 3]);
  ctx.fillStyle = ramp(ctx, 0, 0, 100, 120, [[0, '#a9bccb'], [0.45, '#71899f'], [1, '#2b3f55']]);
  ctx.fill(slab);
  ctx.save();
  ctx.clip(slab);
  for (let i = 0; i < 60; i++) { ctx.fillStyle = random() > 0.5 ? '#1c2d4060' : '#dce8f040'; ctx.beginPath(); ctx.ellipse(random() * 100, random() * 130, 1 + random() * 7, 0.8 + random() * 3, random() * 3, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#17263870';
  ctx.lineWidth = 2;
  for (const d of ['M20 100 40 92 52 104 90 88', 'M70 8 66 24 74 32']) ctx.stroke(new Path2D(d));
  ctx.strokeStyle = '#e8f2fa';
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.5;
  ctx.translate(2, 3);
  ctx.stroke(slab);
  ctx.restore();
  ctx.strokeStyle = '#0a1422';
  ctx.lineWidth = 2.6;
  ctx.stroke(slab);
  carve(ctx, name, 50, 58, 66, { groove: '#0b1523', lit: '#eaf3fa' });
}

/* ---------- The door ---------- */

/** Holding this long makes a beat long. */
const HOLD = 350;
/** An unfinished knock is forgotten after this. */
const FORGET = 2000;

function paintDoor(ctx, w, h, { door, sign }) {
  const random = seeded(34);
  masonry(ctx, 0, 0, w, h, { tones: ['#5b6673', '#4d5866', '#67717c', '#48525f'], seam: '#11161f', shine: '#dce8f240', course: 46, seed: 71 });
  grain(ctx, w, h, 0.8);
  gloom(ctx, w, h, '#050a14d0', [[door.x + door.w / 2, h * 0.5, h * 1.05, 0.9], [w * 0.05, 0, h * 0.9, 0.5]]);
  const { x, y, w: wide, h: tall } = door;
  // Stone jambs and a heavy lintel.
  ctx.fillStyle = '#090b11';
  ctx.fillRect(x - 18, y - 4, wide + 36, tall + 10);
  for (const side of [x - 17, x + wide + 3]) masonry(ctx, side, y - 3, 14, tall + 8, { tones: ['#8a8f92', '#777d83', '#989a98'], seam: '#161a21', shine: '#ffffff40', course: 38, seed: Math.round(side) });
  ctx.fillStyle = '#04060a';
  ctx.fillRect(x, y, wide, tall + 8);
  const planks = 5;
  for (let n = 0; n < planks; n++) {
    const each = wide / planks;
    timber(ctx, x + n * each + 1, y + 3, each - 2, tall + 4, 140 + n * 7, [[0, '#7c5335'], [0.3, '#5e3b22'], [1, '#2d190e']]);
    ctx.fillStyle = '#0a0503';
    ctx.fillRect(x + n * each - 1, y, 2.4, tall + 8);
  }
  ctx.fillStyle = ramp(ctx, 0, y, 0, y + 26, [[0, '#000000b0'], [1, '#00000000']]);
  ctx.fillRect(x, y, wide, 26);
  // Iron straps, forged to a point.
  for (const at of [y + tall * 0.2, y + tall * 0.8]) {
    const [thick, reach] = [Math.max(15, tall * 0.075), wide * 0.98];
    ctx.beginPath();
    ctx.moveTo(x - 2, at - thick / 2);
    ctx.lineTo(x + reach - thick, at - thick / 2);
    ctx.lineTo(x + reach, at);
    ctx.lineTo(x + reach - thick, at + thick / 2);
    ctx.lineTo(x - 2, at + thick / 2);
    ctx.fillStyle = ramp(ctx, 0, at - thick / 2, 0, at + thick / 2, [[0, '#6d7583'], [0.25, '#3c424d'], [1, '#14161b']]);
    ctx.fill();
    ctx.strokeStyle = '#08090c';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let n = 0; n < 7; n++) stud(ctx, x + 14 + n * (reach - thick - 20) / 6, at, 3.6);
  }
  for (let n = 0; n < 12; n++) { ctx.strokeStyle = '#0b050370'; ctx.lineWidth = 1.2; const [sx, sy] = [x + random() * wide, y + tall * (0.3 + random() * 0.6)]; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + random() * 5 - 2, sy + 8 + random() * 18); ctx.stroke(); }
  // A stone tablet set in the door carries the sign.
  const [mx, my, r] = sign;
  ctx.beginPath();
  ctx.arc(mx, my + 4, r + 5, 0, TAU);
  ctx.fillStyle = '#000000a0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx, my, r + 3, 0, TAU);
  ctx.fillStyle = ramp(ctx, mx - r, my - r, mx + r, my + r, PLATE);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx, my, r - 3, 0, TAU);
  ctx.fillStyle = ramp(ctx, mx - r, my - r, mx + r * 0.6, my + r, [[0, '#d6cbb2'], [0.5, '#a99b80'], [1, '#6b604f']]);
  ctx.fill();
  ctx.strokeStyle = '#2a1a0d';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let n = 0; n < 4; n++) screw(ctx, mx + Math.cos(n * TAU / 4 + 0.78) * r, my + Math.sin(n * TAU / 4 + 0.78) * r, 2.8, n);
}

/** A clay lamp. A short knock leaves a spark, and a long one a tall flame. */
const lampArt = html`<svg viewBox="-24 -64 48 84" aria-hidden="true"><circle class="nv-halo" cx="0" cy="-16" r="26"/><path d="M-1-2C-3-7 2-9 0-15" fill="none" stroke="#1b0d07" stroke-width="6" stroke-linecap="round"/><path d="M-1-2C-3-7 2-9 0-15" fill="none" stroke="#d8c39a" stroke-width="3.200" stroke-linecap="round"/><circle class="nv-wick" cx="0" cy="-15" r="2.800"/><g class="nv-short"><g transform="translate(0 -4) scale(.4)">${flameArt}</g></g><g class="nv-long"><g transform="translate(0 -4) scale(.86 1.120)">${flameArt}</g></g>
  <path d="M-19-3C-8 1 8 1 19-3 18 9 10 14 0 14S-18 9-19-3Z" fill="#a5642f" stroke="#1b0d07" stroke-width="2"/><ellipse cx="0" cy="-3" rx="19" ry="4.500" fill="#2a130a" stroke="#c98a4e" stroke-width="1.400"/><path d="M-13 4Q-8 10 0 10.500" fill="none" stroke="#e0a266" stroke-width="2" stroke-linecap="round"/><path d="M-8 14H8L11 18H-11Z" fill="#6d3f20" stroke="#1b0d07" stroke-width="1.600"/></svg>`;

/** An iron ring to knock with. It lifts and falls by itself until someone takes it. */
const ironArt = html`<svg class="nv-iron" viewBox="0 0 80 100" aria-hidden="true"><ellipse class="nv-lure" cx="40" cy="56" rx="40" ry="44"/>
  <path d="M27 82H53V96H27Z" fill="#20242c" stroke="#08090c" stroke-width="2"/><path d="M29 84H51" stroke="#8d97a8" stroke-width="1.600"/>
  <g class="nv-hoop" fill="none"><circle cx="40" cy="55" r="27" stroke="#08090c" stroke-width="14"/><circle cx="40" cy="55" r="27" stroke="#4a515e" stroke-width="10"/><path d="M15 47A27 27 0 0 1 32 29M20 72A27 27 0 0 0 58 74" stroke="#b9c4d2" stroke-width="3" stroke-linecap="round"/><path d="M29 81A27 27 0 0 0 51 81" stroke="#d6a55c" stroke-width="10"/></g>
  <path d="M40 3 57 12V29L40 40 23 29V12Z" fill="#3c424d" stroke="#08090c" stroke-width="2.500"/><path d="M26 13 40 6 54 13" fill="none" stroke="#a5afbf" stroke-width="2"/><circle cx="40" cy="21" r="7" fill="#c9985c" stroke="#1b0d07" stroke-width="2"/><circle cx="38" cy="19" r="2" fill="#fff0c0"/></svg>`;

const SAID = { knock: 'Nobody trusts that knock.', house: 'A stranger answers.' };

function knock(body, send) {
  const { root, find } = panel(body, 'knock', html`<canvas class="nc-stone"></canvas><div class="nv-door" role="button" tabindex="0"><i class="nv-glow"></i>${ironArt}<i class="nv-dent"></i>
      <div class="nv-hatch" aria-hidden="true"><svg viewBox="0 0 100 40"><path d="M0 0H100V40H0Z" fill="#070304"/><g class="nv-eyes"><path d="M20 21Q32 8 45 21 32 31 20 21ZM55 21Q68 8 80 21 68 31 55 21Z" fill="#f1dfb4"/><circle cx="33" cy="20" r="5" fill="#241008"/><circle cx="67" cy="20" r="5" fill="#241008"/><path d="M16 14 46 11M84 14 54 11" stroke="#1d0d08" stroke-width="7" stroke-linecap="round"/></g></svg><i></i></div></div>
    <div class="nv-lamps" role="img">${lampArt.repeat(BEATS)}</div><p class="nc-riddle">Friends don’t shout.</p><p class="nv-said" role="status"></p>`);
  const door = find('.nv-door');
  const lamps = [...find('.nv-lamps').children];
  let act;
  let beats = [];
  let downAt = null;
  let thumb = null;
  let grew;
  let forget;
  let resting;
  let sign;
  let unpaint;
  const opened = performance.now();

  function show() {
    lamps.forEach((lamp, n) => setAttr(lamp, 'data-beat', n < beats.length ? (beats[n] ? 'long' : 'short') : n > beats.length || act.jam ? '' : downAt === null ? 'next' : 'held'));
    setAttr(find('.nv-lamps'), 'aria-label', beats.length ? `Knocked: ${beats.map(long => (long ? 'long' : 'short')).join(', ')}` : 'Five small lamps, unlit');
  }
  function clear() { clearTimeout(forget); beats = []; show(); }
  function strike(x, y) {
    if (act.jam || resting || downAt !== null || performance.now() - opened < 200) return false;
    clearTimeout(forget);
    downAt = performance.now();
    door.style.setProperty('--x', `${x}px`);
    door.style.setProperty('--y', `${y}px`);
    door.toggleAttribute('data-held', true);
    root.toggleAttribute('data-tried', true);
    buzz(14);
    if (!calm()) find('.nv-hoop').animate([{ transform: 'scaleY(.7)' }, { transform: 'scaleY(1)' }], 90);
    if (!calm()) door.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(2.500px) scale(.997)' }, { transform: 'translateY(0)' }], 130);
    // Feel the moment when the beat turns long.
    grew = setTimeout(() => { buzz(26); const lamp = lamps[beats.length]; if (lamp) setAttr(lamp, 'data-beat', 'long'); }, HOLD);
    show();
    return true;
  }
  function lift(counted) {
    if (downAt === null) return;
    clearTimeout(grew);
    const long = performance.now() - downAt >= HOLD;
    downAt = null;
    door.removeAttribute('data-held');
    if (counted) beats.push(Number(long));
    show();
    forget = setTimeout(clear, FORGET);
    if (beats.length < BEATS) return;
    clearTimeout(forget);
    const n = beats.reduce((sum, beat) => sum * 2 + beat, 0);
    // Leave the lamps up for a moment, so the knocker sees what they did.
    resting = setTimeout(() => { resting = undefined; clear(); }, 900);
    send({ kind: 'knock', n });
  }
  // Two thumbs may drum: a new touch ends the beat before it, even if the other thumb is still down.
  door.addEventListener('pointerdown', event => {
    if (!act || event.button) return;
    if (thumb !== null) lift(true);
    thumb = null;
    const { x, y } = localPoint(event, door);
    if (!strike(x, y)) return;
    thumb = event.pointerId;
    door.setPointerCapture(thumb);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) door.addEventListener(type, event => {
    if (event.pointerId !== thumb) return;
    thumb = null;
    lift(type === 'pointerup');
  });
  const isKnock = event => event.key === ' ' || event.key === 'Enter';
  door.addEventListener('keydown', event => { if (isKnock(event)) { event.preventDefault(); if (!event.repeat && act) strike(door.clientWidth / 2, door.clientHeight * 0.62); } });
  door.addEventListener('keyup', event => { if (isKnock(event)) { event.preventDefault(); lift(true); } });
  door.addEventListener('blur', () => lift(false));

  return {
    update(next) {
      const before = act;
      act = next;
      if (sign !== act.sign) {
        sign = act.sign;
        unpaint?.();
        unpaint = still(find('.nc-stone'), (ctx, w, h) => {
          const box = { x: door.offsetLeft, y: door.offsetTop, w: door.offsetWidth, h: door.offsetHeight };
          const r = Math.min(box.h * 0.21, 74);
          const middle = [box.x + box.w / 2, box.y + box.h * 0.31, r];
          paintDoor(ctx, w, h, { door: box, sign: middle });
          carve(ctx, sign, middle[0], middle[1], r * 1.36, { groove: '#3a1410', lit: '#fff4d6' });
        });
      }
      const shut = act.jam > 0;
      const wrong = shut && act.said;
      root.toggleAttribute('data-shut', shut);
      setAttr(root, 'data-said', wrong ? act.said : '');
      setAttr(door, 'aria-label', `A door under the sign of the ${act.sign}. ${shut ? 'It is barred.' : 'Tap for a short knock and hold for a long one.'}`);
      setAttr(door, 'aria-disabled', shut);
      if (shut && !(before?.jam > 0)) {
        lift(false);
        clearTimeout(resting);
        resting = undefined;
        clear();
        buzz([30, 60, 80]);
      }
      const said = find('.nv-said');
      const words = shut ? `${SAID[act.said] ?? 'Every door is barred.'} ${act.jam}` : '';
      if (said.dataset.key !== words) {
        said.dataset.key = words;
        said.replaceChildren(...(shut ? [SAID[act.said] ?? 'Every door is barred.', String(act.jam)] : []).map((text, n) => { const node = document.createElement(n ? 'b' : 'span'); node.textContent = text; return node; }));
      }
      if (!before) door.focus({ preventScroll: true });
      show();
    },
    dispose() {
      for (const timer of [grew, forget, resting]) clearTimeout(timer);
      unpaint?.();
      root.remove();
    },
  };
}

/* ---------- The bell ---------- */

/** In the order of the coins. */
const SOLDIERS = ['spears', 'torches', 'horses'];

/** The host takes one ring every 250 ms, and no more than twelve. */
const RING_MS = 260;
const MOST = 12;
/** How far the rope comes down for a ring, and how far it must go back up before the next. */
const PULL = 46;

function paintTower(ctx, w, h, arch) {
  const random = seeded(19);
  ctx.fillStyle = ramp(ctx, 0, 0, 0, h, [[0, '#050a16'], [0.7, '#12294a'], [1, '#34566f']]);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e6eefa';
  for (let n = 0; n < 60; n++) { ctx.globalAlpha = 0.2 + random() * 0.6; ctx.fillRect(arch.x + random() * arch.w, arch.y + random() * arch.h * 0.7, 1.3, 1.3); }
  ctx.globalAlpha = 1;
  glow(ctx, arch.x + arch.w * 0.8, arch.y + arch.h * 0.3, arch.h * 0.7, '#bcd4e640');
  // The roofs of the sleeping town: low, flat and crowded, with a dome here and there.
  const roofs = arch.y + arch.h;
  for (const [row, light, dark] of [[0, '#3f5c76', '#213a55'], [1, '#5f7c93', '#1b3049']]) {
    for (let x = arch.x - 14 - row * 9; x < arch.x + arch.w;) {
      const [wide, tall] = [arch.w * (0.17 + random() * 0.12), arch.h * (0.1 + random() * 0.07 + (row ? 0 : 0.11))];
      const y = roofs - tall;
      ctx.fillStyle = light;
      if (random() < 0.35) { ctx.beginPath(); ctx.arc(x + wide / 2, y + 1, wide * 0.32, Math.PI, TAU); ctx.fill(); }
      ctx.fillRect(x, y, wide, tall + 2);
      ctx.fillRect(x - 2, y, wide + 4, 3.5);
      ctx.fillStyle = dark;
      ctx.fillRect(x, y + 3.5, wide * 0.62, tall);
      ctx.fillStyle = '#081222';
      ctx.fillRect(x + wide - 1, y + 3.5, 1.5, tall);
      if (random() < 0.45) { glow(ctx, x + wide * 0.32, y + tall * 0.45, 13, '#ffb54570'); ctx.fillStyle = '#ffc76a'; ctx.fillRect(x + wide * 0.32 - 2, y + tall * 0.45 - 3, 4, 7); }
      x += wide + random() * 5;
    }
  }
  // The arch the bell hangs in is cut from the wall in front.
  const wall = document.createElement('canvas');
  wall.width = ctx.canvas.width;
  wall.height = ctx.canvas.height;
  const pen = wall.getContext('2d');
  pen.scale(wall.width / w, wall.height / h);
  masonry(pen, 0, 0, w, h, { tones: ['#59606b', '#4a525e', '#666b72', '#424a57'], seam: '#10141c', shine: '#e6edf438', course: 50, seed: 44 });
  grain(pen, w, h, 0.8);
  gloom(pen, w, h, '#050912d0', [[arch.x + arch.w / 2, arch.y + arch.h * 0.6, h * 0.95, 0.85], [w * 0.85, h * 0.55, h * 0.7, 0.8]]);
  const curve = grow => { const r = arch.w / 2 + grow; const spring = arch.y + arch.w / 2; pen.beginPath(); pen.moveTo(arch.x - grow, arch.y + arch.h + grow * 0.4); pen.lineTo(arch.x - grow, spring); pen.arc(arch.x + arch.w / 2, spring, r, Math.PI, TAU); pen.lineTo(arch.x + arch.w + grow, arch.y + arch.h + grow * 0.4); pen.closePath(); };
  curve(17);
  pen.fillStyle = '#0b0e14';
  pen.fill();
  curve(15);
  pen.fillStyle = ramp(pen, arch.x, arch.y, arch.x + arch.w, arch.y + arch.h, [[0, '#a7a596'], [0.5, '#7f8078'], [1, '#4c4f50']]);
  pen.fill();
  pen.strokeStyle = '#20242b';
  pen.lineWidth = 1.6;
  const [mx, my] = [arch.x + arch.w / 2, arch.y + arch.w / 2];
  for (let n = 0; n <= 10; n++) { const turn = Math.PI + n * Math.PI / 10; pen.beginPath(); pen.moveTo(mx + Math.cos(turn) * arch.w / 2, my + Math.sin(turn) * arch.w / 2); pen.lineTo(mx + Math.cos(turn) * (arch.w / 2 + 15), my + Math.sin(turn) * (arch.w / 2 + 15)); pen.stroke(); }
  for (let y = my + 26; y < arch.y + arch.h; y += 30) for (const x of [arch.x - 15, arch.x + arch.w]) { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 15, y); pen.stroke(); }
  pen.globalCompositeOperation = 'destination-out';
  curve(0);
  pen.fill();
  pen.globalCompositeOperation = 'source-over';
  curve(0);
  pen.strokeStyle = '#06080c';
  pen.lineWidth = 4;
  pen.stroke();
  ctx.drawImage(wall, 0, 0, w, h);
  cobweb(ctx, 0, 0, h * 0.24);
}

const bellArt = html`<svg viewBox="-80 -20 160 190" aria-hidden="true"><defs><linearGradient id="nv-bronze"><stop stop-color="#3c220f"/><stop offset=".22" stop-color="#b07a3a"/><stop offset=".36" stop-color="#ffe3a0"/><stop offset=".55" stop-color="#b98442"/><stop offset="1" stop-color="#2d180b"/></linearGradient></defs>
  <g class="nv-clapper"><path d="M0 60V140" stroke="#15100d" stroke-width="7"/><circle cy="146" r="13" fill="#3a3f49" stroke="#0a0b0e" stroke-width="2.500"/><path d="M-6 141A9 9 0 0 1 3 137" stroke="#b9c4d2" stroke-width="2.500" fill="none" stroke-linecap="round"/></g>
  <path d="M-12-8H12V12H-12Z" fill="#4a2c17" stroke="#100805" stroke-width="2.500"/><path d="M-9 10C-9 22 9 22 9 10" fill="none" stroke="#caa05c" stroke-width="6"/>
  <path d="M0 14C28 14 38 28 41 60 44 92 48 108 66 124L64 136H-64L-66 124C-48 108-44 92-41 60-38 28-28 14 0 14Z" fill="url(#nv-bronze)" stroke="#140a05" stroke-width="3"/>
  <path d="M-64 128H64" stroke="#2a150a" stroke-width="3"/><path d="M-55 112Q0 120 55 112M-42 62Q0 69 42 62M-41 54Q0 61 41 54" fill="none" stroke="#2f1a0c" stroke-width="2.400"/><path d="M-41 57Q0 64 41 57" fill="none" stroke="#ffe7ac" stroke-opacity=".6" stroke-width="1.200"/>
  <g transform="translate(0 88) scale(.82)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-19 0C-10-14 10-14 19 0 10 12-10 12-19 0ZM-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0" stroke="#ffe3a0" stroke-width="3" transform="translate(.8 1.200)"/><path d="M-19 0C-10-14 10-14 19 0 10 12-10 12-19 0ZM-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0" stroke="#2f1a0c" stroke-width="3"/></g>
  <path d="M-22 26C-32 40-31 76-37 96" fill="none" stroke="#fff3cf" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/></svg>`;
/** The rope runs off the top of the picture, and ends in a knot with a red grip. */
const ropeArt = html`<svg viewBox="0 130 90 290" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs><pattern id="nv-twist" width="18" height="16" patternUnits="userSpaceOnUse"><path d="M0 0H18V16H0Z" fill="#c79a5e"/><path d="M-2 14C4 13 12 3 20 2M-2 30C4 29 12 19 20 18M-2-2C4-3 12-13 20-14" stroke="#4a2c14" stroke-width="3.400" fill="none"/><path d="M-2 17C4 16 12 6 20 5" stroke="#f4d9a2" stroke-width="1.400" fill="none"/></pattern><linearGradient id="nv-round"><stop stop-color="#150a04" stop-opacity=".75"/><stop offset=".4" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#150a04" stop-opacity=".8"/></linearGradient></defs>
  <g transform="translate(36 0)"><path d="M0-900H18V340H0Z" fill="url(#nv-twist)" stroke="#160b05" stroke-width="2"/><path d="M0-900H18V340H0Z" fill="url(#nv-round)"/></g>
  <path d="M28 246C24 246 24 330 28 330H62C66 330 66 246 62 246Z" fill="#a32a2a" stroke="#1c0706" stroke-width="2.500"/><path d="M25 268H65M25 284H65M25 300H65M26 316H64" stroke="#5f1213" stroke-width="3"/><path d="M33 250C31 268 31 308 33 326" stroke="#f08a74" stroke-width="3.400" fill="none" stroke-linecap="round" opacity=".8"/>
  <path d="M26 334C20 350 30 362 45 362S70 350 64 334Z" fill="#c79a5e" stroke="#160b05" stroke-width="2.500"/><path d="M28 344Q45 336 62 344M29 354Q45 346 61 354" stroke="#4a2c14" stroke-width="3" fill="none"/>
  <path d="M33 360 28 398M39 362 36 404M45 362V406M51 362 54 404M57 360 62 398" stroke="#b98a50" stroke-width="4" stroke-linecap="round"/><path d="M32 364H58" stroke="#5f1213" stroke-width="5"/></svg>`;

function bell(body, send) {
  const { root, find } = panel(body, 'bell', html`<canvas class="nc-stone"></canvas><div class="nv-arch"><i class="nv-ring"></i><div class="nv-swing">${bellArt}</div></div>
    <p class="nc-riddle">Each answers to its own number.</p><p class="nv-numbers">${SOLDIERS.map(() => '<span role="img"><canvas width="150" height="150"></canvas><b></b></span>').join('')}</p><div class="nv-count" role="status"><b></b><span></span></div>
    <button type="button" class="nv-rope" aria-label="Pull the rope to ring the bell"><span>${ropeArt}</span></button>`);
  const rope = find('.nv-rope');
  const swinging = find('.nv-swing');
  const numbers = [...find('.nv-numbers').children];
  numbers.forEach((node, n) => strikeCoin(node.firstElementChild.getContext('2d'), n));
  const opened = performance.now();
  const hope = trust(() => paint());
  let act;
  let grip = null;
  let rung = -Infinity;
  /** A pendulum. The bell and its clapper each have their own weight. */
  let [turn, speed, tongue, lash] = [0, 0, 0, 0];
  const motion = animator(seconds => {
    for (let left = seconds; left > 0; left -= 1 / 120) {
      const slice = Math.min(left, 1 / 120);
      speed += (-turn * 46 - speed * 0.9) * slice;
      turn += speed * slice;
      lash += ((turn * -1.4 - tongue) * 90 - lash * 2.2) * slice;
      tongue += lash * slice;
    }
    swinging.style.rotate = `${turn.toFixed(2)}deg`;
    swinging.style.setProperty('--tongue', `${tongue.toFixed(2)}deg`);
    return Math.abs(turn) > 0.15 || Math.abs(speed) > 0.4 || Math.abs(tongue) > 0.2;
  });
  const hang = by => { rope.style.setProperty('--down', `${by.toFixed(1)}px`); };
  const count = () => hope.over(act.count);

  function ring() {
    const now = performance.now();
    if (act.rest || count() >= MOST || now - rung < RING_MS || now - opened < 300) return false;
    if (send({ kind: 'ring' }) === false) return false;
    rung = now;
    hope.set(count() + 1);
    buzz([24, 30, 12]);
    if (!calm()) {
      speed += (turn > 0 ? -1 : 1) * 95;
      motion.run();
      find('.nv-ring').animate([{ scale: 0.3, opacity: 0.9 }, { scale: 1.5, opacity: 0 }], { duration: 620, easing: 'ease-out' });
      find('.nv-count b').animate([{ scale: 1.5 }, { scale: 1 }], 220);
    }
    paint();
    return true;
  }
  oneFinger(rope, {
    start(event) {
      if (!act || act.rest) return false;
      grip = { top: localPoint(event, root).y, low: 0, armed: true };
      rope.toggleAttribute('data-held', true);
      return true;
    },
    move(event) {
      const { y } = localPoint(event, root);
      // The rope takes the hand's own height as its start, so a long arm can ring again without letting go.
      grip.top = Math.min(grip.top, y);
      const down = y - grip.top;
      hang(Math.min(down, PULL) + Math.max(0, down - PULL) * 0.25);
      if (grip.armed && down >= PULL) { if (ring()) grip.armed = false; }
      if (grip.armed) return;
      grip.low = Math.max(grip.low, y);
      if (grip.low - y > PULL * 0.6) grip = { top: y, low: 0, armed: true };
    },
    end() {
      grip = null;
      rope.removeAttribute('data-held');
      hang(0);
    },
  });
  // A tap only shakes the rope. Keys and screen readers ring outright.
  rope.addEventListener('click', event => {
    if (event.detail !== 0 || !act) return;
    if (ring() && !calm()) rope.firstElementChild.animate([{ translate: '0 0' }, { translate: `0 ${PULL}px`, offset: 0.4 }, { translate: '0 0' }], 320);
  });

  function paint() {
    if (!act) return;
    const n = act.rest ? 0 : count();
    const resting = act.rest > 0;
    root.toggleAttribute('data-rest', resting);
    rope.disabled = resting;
    const [number, words] = find('.nv-count').children;
    setText(number, resting ? String(act.rest) : n ? String(n) : '');
    setText(words, resting ? 'Let it rest' : '');
    // A tally for eyes that would rather count strokes.
    root.style.setProperty('--n', n);
  }
  const unpaint = still(find('.nc-stone'), (ctx, w, h) => {
    const arch = find('.nv-arch');
    paintTower(ctx, w, h, { x: arch.offsetLeft, y: arch.offsetTop, w: arch.offsetWidth, h: arch.offsetHeight });
  });
  return {
    update(next, { order }) {
      const before = act;
      act = next;
      // The three counts from Herod's order.
      numbers.forEach((node, n) => { setText(node.lastElementChild, String(order[n + 2])); setAttr(node, 'aria-label', `${order[n + 2]} for the ${SOLDIERS[n]}`); });
      if (act.rest && !before?.rest) { hope.clear(); hang(0); }
      paint();
      if (!before) rope.focus({ preventScroll: true });
    },
    dispose() {
      hope.clear();
      motion.stop();
      unpaint();
      root.remove();
    },
  };
}

export const VILLAGE = { hills, knock, bell };

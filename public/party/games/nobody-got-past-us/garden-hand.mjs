/** What a player has in their hands, drawn between the stick and the button in the garden: a torch, a rock, a bell or the seal, or the job they are standing at. And the slam when a lock they worked on is shut. */
import { LOCKS } from './maps.mjs';
import { LOCK_NAMES } from './copy.mjs';
import { markFor } from './marks.mjs';
import { HAND, buzz, calm, clamp, drawBell, drawFlame, makeDust, makeSwing, mix, moveSwing } from './garden-art.mjs';
import { BRONZE, STONE, carve, light } from './stonework.mjs';

const TAU = Math.PI * 2;
const SLAM_MS = 1_700;
/** How long after touching a job its lock still counts as this player's work. */
const MINE_MS = 25_000;
const WORK = { ropes: 'ropes', seal: 'seal', stamp: 'seal', bell: 'bells', torch: 'fires', rock: 'gaps' };
const SEATS = ['block', 'lamp', 'open', 'feed', 'shield', 'hand'];
/** Some jobs do nothing until a second person comes. Say whom to shout for. */
const NEEDS = { lamp: 'Shout: open the gap!', open: 'Shout: bring a lamp!' };
const kindOf = item => item?.match(/^[a-z]+/)[0];

export function mountHand(phone) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gp-hand';
  canvas.setAttribute('aria-hidden', 'true');
  const words = document.createElement('p');
  words.className = 'gp-hand-words';
  words.hidden = true;
  const slam = document.createElement('div');
  slam.className = 'gp-slam';
  slam.hidden = true;
  slam.setAttribute('role', 'status');
  phone.querySelector('footer').before(canvas, words);
  phone.append(slam);
  const ctx = canvas.getContext('2d');
  const dust = makeDust();
  const blocks = new Map();
  const touched = {};
  let state; let shown = null; let locks; let part; let rise = 0; let blown = 0; let bell = null; let lean = 0; let ember = 0; let slamming; let frame;
  let puffed = 0; let beamAt = 0; let foxAt = 0; let burnt = 0;
  let last = performance.now();
  let walked = [0, 0];

  function doing() {
    if (!state || state.stage !== 'play' || state.part !== 1 || state.you.out) return null;
    const { you } = state;
    if (SEATS.includes(you.b)) return { kind: you.b, trouble: state.trouble?.find(({ id }) => you.at?.endsWith(`-${id}`)) };
    if (you.at) return null;
    const kind = kindOf(you.item);
    return ['torch', 'rock', 'bell', 'stamp'].includes(kind) ? { kind, item: you.item } : null;
  }
  /** One course of a rock, `wide` by `tall` pixels, cut once and kept. */
  function course(wide, tall, dull, n) {
    const key = `${wide}/${tall}/${dull}/${n % 3}`;
    if (!blocks.has(key)) blocks.set(key, light(carve(wide, tall, 2, { shape: c => { c.beginPath(); c.roundRect(0.5, 0.5, wide - 1, tall - 1, Math.min(5, tall * 0.3)); c.fill(); }, rough: 3.5, edge: 2.5, from: 11 + (n % 3) * 70 }), { ...STONE, tint: dull ? [92, 98, 112] : [186, 176, 156], stain: dull ? [74, 82, 96] : [150, 146, 132], ambient: 0.26, bright: 0.9 }));
    return blocks.get(key);
  }
  function drawRock(w, h, size, now) {
    // The rock may be too tall here. Preview the actual drop even when
    // the arrow is pointing to a different gap that still has room.
    const target = state.prompt?.id?.startsWith('gap-') ? state.prompt.id : state.aim;
    const place = typeof target === 'string' && target.startsWith('gap-') ? target.slice(4) : null;
    const gap = state.gaps?.find(([name]) => name === place);
    const need = gap?.[1] ?? 0;
    const full = gap?.[2].reduce((sum, own) => sum + own, 0) ?? 0;
    const tall = Math.floor(clamp((h - 16) / Math.max(5, need), 9, 18));
    const wide = Math.min(46, w * 0.36);
    const floor = h - 6;
    const x = gap ? w * 0.27 : w / 2;
    for (let n = 0; n < size; n++) ctx.drawImage(course(wide, tall, false, n), x - wide / 2, floor - (n + 1) * tall + Math.sin(now / 500) * 1.5, wide, tall);
    if (!gap) return;
    // The gap it could go in: what lies there already, and how this rock would stand on it.
    const g = w * 0.75;
    ctx.fillStyle = '#05080fc0'; ctx.fillRect(g - wide / 2 - 3, floor - need * tall - 2, wide + 6, need * tall + 2);
    for (let n = 0; n < full; n++) ctx.drawImage(course(wide, tall, true, n), g - wide / 2, floor - (n + 1) * tall, wide, tall);
    const fits = full + size <= need;
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(now / 260);
    ctx.fillStyle = '#ffc95c';
    if (fits) for (let n = 0; n < size; n++) { ctx.beginPath(); ctx.roundRect(g - wide / 2 + 1, floor - (full + n + 1) * tall + 1, wide - 2, tall - 2, 3); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(g - wide / 2 - 4, floor - need * tall - 2); ctx.lineTo(g - wide / 2 - 4, floor + 1); ctx.lineTo(g + wide / 2 + 4, floor + 1); ctx.lineTo(g + wide / 2 + 4, floor - need * tall - 2); ctx.stroke();
    ctx.fillStyle = '#f4e7ce'; ctx.font = `700 22px ${HAND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('›', w * 0.51, floor - tall * 1.6);
  }
  function drawTorch(w, h, now, seconds) {
    const wind = state.wind ?? 0;
    const moving = Math.hypot(state.you.x - walked[0], state.you.z - walked[1]) > 0.002;
    lean = mix(lean, wind === 2 ? 1.15 : wind === 1 ? 0.5 : moving ? -0.18 : 0, Math.min(1, seconds * 6));
    const [x, y] = [w * 0.45, h * 0.52];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.1);
    const wood = ctx.createLinearGradient(-7, 0, 7, 0);
    wood.addColorStop(0, '#3a2413'); wood.addColorStop(0.4, '#9a6d40'); wood.addColorStop(1, '#2c1a0c');
    ctx.fillStyle = wood; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(6, -2); ctx.lineTo(4, h); ctx.lineTo(-4, h); ctx.fill();
    ctx.fillStyle = '#5c4630'; ctx.beginPath(); ctx.roundRect(-9, -8, 18, 20, 5); ctx.fill();
    ctx.strokeStyle = '#2c1a0c'; ctx.lineWidth = 2; for (const at of [-3, 3, 8]) { ctx.beginPath(); ctx.moveTo(-9, at + 2); ctx.lineTo(9, at - 2); ctx.stroke(); }
    ctx.restore();
    const strength = wind === 2 ? 0.55 + 0.12 * Math.sin(now / 43) : 1;
    drawFlame(ctx, x, y + 3, h * 0.5, now, { lean, strength });
    if (Math.random() < seconds * (wind === 2 ? 40 : 6)) dust.burst(x + lean * 14, y - h * 0.25, 1, { colours: ['#ffcf6a', '#ff8a2e'], speed: wind === 2 ? 160 : 30, up: 60, size: 2, life: 0.6 });
    if (wind) { ctx.strokeStyle = `rgba(214, 228, 255, ${wind === 2 ? 0.6 : 0.3})`; ctx.lineWidth = 2; ctx.lineCap = 'round'; for (let n = 0; n < 4; n++) { const t = (now / (wind === 2 ? 420 : 900) + n * 0.27) % 1; const at = t * (w + 50) - 40; const line = h * (0.14 + n * 0.17); ctx.beginPath(); ctx.moveTo(at, line); ctx.quadraticCurveTo(at + 16, line - 5, at + 32, line); ctx.stroke(); } }
  }
  /** The dark by the wall, as wide as there is room for: two eyes that dart about, and the lamp's round patch of light. */
  function drawFox(trouble, w, h, now) {
    const done = trouble?.done ?? 0;
    const lit = Boolean(trouble?.lit);
    beamAt = mix(beamAt, trouble?.lamp ?? 0, 0.3); foxAt = mix(foxAt, trouble?.fox ?? 0, 0.3);
    const [x, y, reach, size] = [w / 2, h * 0.47, w * 0.34, Math.min(h * 0.3, w * 0.2) * (1 - done * 0.25)];
    ctx.save();
    ctx.beginPath(); ctx.roundRect(3, 3, w - 6, h - 6, 16);
    ctx.fillStyle = '#05080fe8'; ctx.fill(); ctx.clip();
    const patch = ctx.createRadialGradient(x + beamAt * reach, y, 4, x + beamAt * reach, y, h * 0.5);
    patch.addColorStop(0, lit ? '#ffe2a0' : '#b98a4c'); patch.addColorStop(0.62, lit ? '#d9822ec0' : '#7a4a2080'); patch.addColorStop(1, '#7a4a2000');
    ctx.fillStyle = patch; ctx.fillRect(0, 0, w, h);
    // Its ears and brow show only in the light.
    ctx.translate(x + foxAt * reach, y);
    ctx.scale(size / 34, size / 34);
    if (lit) { ctx.fillStyle = '#b4521f'; ctx.beginPath(); ctx.moveTo(-32, -34); ctx.lineTo(-14, -20); ctx.lineTo(14, -20); ctx.lineTo(32, -34); ctx.lineTo(30, 2); ctx.lineTo(0, 34); ctx.lineTo(-30, 2); ctx.fill(); ctx.fillStyle = '#f6e6cf'; ctx.beginPath(); ctx.moveTo(-27, 8); ctx.lineTo(0, 34); ctx.lineTo(27, 8); ctx.lineTo(0, 16); ctx.fill(); }
    const shut = now % 2_300 < 120 ? 0.1 : 1;
    for (const side of [-1, 1]) { ctx.fillStyle = '#ffd45e'; ctx.beginPath(); ctx.ellipse(side * 13, -3, 7.5, 5.5 * shut, side * 0.35, 0, TAU); ctx.fill(); ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.ellipse(side * 13, -3, 1.9, 5 * shut, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = lit ? '#1c0f08' : '#c2703a'; ctx.beginPath(); ctx.arc(0, 30, 4, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#2a3346'; ctx.beginPath(); ctx.roundRect(14, h - 15, w - 28, 7, 4); ctx.fill();
    if (done) { ctx.fillStyle = '#ffc95c'; ctx.beginPath(); ctx.roundRect(14, h - 15, (w - 28) * Math.min(1, done), 7, 4); ctx.fill(); }
    ctx.lineWidth = 4; ctx.strokeStyle = lit ? '#ffc95c' : '#2a3346'; ctx.beginPath(); ctx.roundRect(3, 3, w - 6, h - 6, 16); ctx.stroke();
  }
  function drawSeat({ kind, trouble }, w, h, now) {
    const done = kind === 'hand' || kind === 'block' ? 0 : trouble?.done ?? 0;
    const [x, y, r] = [w / 2, h / 2, Math.min(w, h) * 0.44];
    ctx.fillStyle = '#05080fc8'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r - 3, 0, TAU); ctx.clip();
    if (kind === 'feed' || kind === 'shield') {
      ctx.fillStyle = '#3a2413'; for (const turn of [-0.5, 0.5, 0.1]) { ctx.save(); ctx.translate(x, y + r * 0.52); ctx.rotate(turn); ctx.beginPath(); ctx.roundRect(-r * 0.5, -4, r, 8, 3); ctx.fill(); ctx.restore(); }
      // Each breath makes it leap and throws sparks. Between breaths it leans in the wind.
      const breath = puffed ? Math.exp((puffed - now) / 260) : 0;
      drawFlame(ctx, x, y + r * 0.5, r * (0.45 + done * 0.95 + breath * 0.4), now, { lean: breath ? -0.35 * breath : 0.45 * (1 - done), strength: 0.75 + done * 0.25 });
      if (breath > 0.05 && !calm()) { ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = `rgba(222, 234, 255, ${breath * 0.8})`; for (const lift of [-0.12, 0.08, 0.28]) { ctx.beginPath(); ctx.moveTo(x - r * 0.85, y + r * lift); ctx.quadraticCurveTo(x - r * 0.5, y + r * (lift - 0.1), x - r * (0.6 - (1 - breath) * 0.5), y + r * lift); ctx.stroke(); } }
    }
    ctx.restore();
    if (kind === 'block' || kind === 'hand') {
      // A hand laid flat, breathing slowly.
      const beat = calm() ? 1 : 1 + 0.04 * Math.sin(now / 600);
      ctx.save(); ctx.translate(x, y + r * 0.16); ctx.scale(r / 46 * beat, r / 46 * beat);
      ctx.shadowColor = '#ffc95c'; ctx.shadowBlur = 16; ctx.strokeStyle = ctx.fillStyle = '#ffd98a'; ctx.lineCap = 'round'; ctx.lineWidth = 7.5;
      ctx.beginPath(); ctx.roundRect(-14, -8, 28, 27, 10); ctx.fill();
      for (const [x0, x1, y1] of [[-10, -13, -27], [-3.5, -4, -32], [3.5, 5, -31], [10, 13, -24]]) { ctx.beginPath(); ctx.moveTo(x0, -3); ctx.lineTo(x1, y1); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-11, 11); ctx.lineTo(-24, -4); ctx.stroke();
      ctx.restore();
    }
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a3346'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    if (done) { ctx.lineCap = 'round'; ctx.strokeStyle = '#ffc95c'; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, done)); ctx.stroke(); }
  }
  let seal;
  function draw(now) {
    frame = requestAnimationFrame(draw);
    const seconds = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const next = doing();
    if (next) shown = next;
    rise = mix(rise, next ? 1 : 0, Math.min(1, seconds * 11));
    canvas.hidden = rise < 0.02 && blown <= 0;
    if (canvas.hidden || !shown) return;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(0, (1 - rise) * h);
    const { kind, item } = shown;
    if (kind === 'torch') drawTorch(w, h, now, seconds);
    if (kind === 'rock') drawRock(w, h, Number(item.at(-1)), now);
    if (kind === 'bell') {
      if (bell?.note !== state.bell && state.bell !== undefined) bell = makeSwing(state.bell);
      if (bell) {
        // It nods along as its bearer walks, at its own speed.
        if (Math.hypot(state.you.x - walked[0], state.you.z - walked[1]) > 0.002 && Math.abs(bell.angle) < 0.12) bell.speed += (bell.speed < 0 ? -1 : 1) * seconds * 9;
        moveSwing(bell, seconds);
        drawBell(ctx, w / 2, 4, h - 10, bell);
      }
    }
    if (kind === 'stamp') {
      seal ??= light(carve(80, 80, 2, { shape: c => { c.beginPath(); c.arc(40, 40, 39, 0, TAU); c.fill(); }, cuts: c => { c.lineWidth = 3; c.beginPath(); c.arc(40, 40, 32, 0, TAU); c.moveTo(8, 40); c.lineTo(72, 40); c.moveTo(40, 8); c.lineTo(40, 72); c.stroke(); }, depth: 8, rough: 2.4, edge: 3 }), { ...BRONZE, fill: [36, 20, 10] });
      const s = Math.min(w, h) - 14;
      ctx.drawImage(seal, (w - s) / 2, 7 + Math.sin(now / 500) * 2, s, s);
    }
    if (kind === 'lamp' || kind === 'open') drawFox(shown.trouble, w, h, now); else if (SEATS.includes(kind)) drawSeat(shown, w, h, now);
    ctx.restore();
    // Smoke, where a torch has just gone out.
    if (blown > 0) { blown -= seconds; ember += seconds; for (let n = 0; n < 5; n++) { const t = (ember * 0.7 + n * 0.2) % 1; ctx.fillStyle = `rgba(190, 198, 214, ${0.3 * (1 - t) * clamp(blown, 0, 1)})`; ctx.beginPath(); ctx.arc(w * 0.45 + t * 34 + Math.sin(t * 7 + n) * 5, h * 0.5 - t * h * 0.45, 5 + t * 12, 0, TAU); ctx.fill(); } }
    dust.draw(ctx, seconds);
  }
  frame = requestAnimationFrame(draw);

  /** SHUT: the same red stamp every time. It covers nothing that can be pressed, and goes by itself. */
  function shut(lock) {
    clearTimeout(slamming);
    slam.innerHTML = `<div><i>${markFor(lock)}</i><b>Shut</b><span>${LOCK_NAMES[lock]}</span></div>`;
    slam.hidden = false;
    buzz([18, 60, 90]);
    slamming = setTimeout(() => { slam.hidden = true; }, SLAM_MS);
  }
  return {
    update(next) {
      const before = state;
      state = next;
      const { you } = next;
      walked = before ? [before.you.x, before.you.z] : [you.x, you.z];
      const now = performance.now();
      const lock = WORK[kindOf(you.item)] ?? WORK[next.act?.kind] ?? (next.act?.kind === 'shut' && !next.act.open ? next.act.lock : null);
      if (lock) touched[lock] = now;
      if (part === next.part && next.stage === 'play' && locks) {
        const fresh = LOCKS[part].find((name, n) => locks[n] !== '1' && next.locks[n] === '1' && now - (touched[name] ?? -MINE_MS) < MINE_MS);
        if (fresh) shut(fresh);
      }
      ({ part, locks } = next);
      if (before?.you.item === 'torch' && !you.item && next.wind === 2 && next.stage === 'play') { blown = 1.6; ember = 0; buzz(60); }
      const at = doing();
      const fire = at?.kind === 'feed' ? at.trouble?.done ?? 0 : 0;
      if (fire > burnt) { puffed = now; dust.burst(canvas.clientWidth / 2, canvas.clientHeight * 0.55, 10, { colours: ['#ffcf6a', '#ff8a2e'], speed: 120, up: 80, size: 2 }); buzz(14); }
      burnt = fire;
      const line = at?.kind === 'torch' && next.wind === 2 ? 'Stand still!' : at?.kind === 'lamp' && !at.trouble?.lit ? 'Push the stick to the eyes!' : at && !you.solo && NEEDS[at.kind] && !(at.trouble?.done > 0) ? NEEDS[at.kind] : '';
      words.hidden = !line;
      words.toggleAttribute('data-now', at?.kind === 'torch');
      if (words.textContent !== line) words.textContent = line;
    },
    dispose() { cancelAnimationFrame(frame); clearTimeout(slamming); },
  };
}

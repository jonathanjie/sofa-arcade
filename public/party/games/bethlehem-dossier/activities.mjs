/**
 * What opens on a phone at each station. Each returns { update(act, state), dispose() }.
 * The controls here are ordinary HTML laid over a 3D close-up from bench.mjs. When a phone can't draw one, the same controls lay
 * themselves out as plain panels (`data-flat`), so everything still works.
 */
import { balanceScene, lampScene, openBench, rectOf, shelfScene } from './bench.mjs';
import { icon, markPath, sign } from './icons.mjs';
import { INSTRUMENTS } from './instruments.mjs';
import { TOGETHER } from './together.mjs';
import { ESCAPE } from './escape.mjs';
import { VILLAGE } from './village.mjs';
import { ORDER } from './order.mjs';
import { localPoint } from './turn.mjs';

const RIBBONS = ['red', 'blue', 'gold'];
const SEALS = ['star', 'moon', 'fish'];
const ENDS = ['wooden', 'silver'];
const SIDES = ['', 'left', 'right'];
/** How long to trust a move made here before going back to what the host says. */
const TRUST_MS = 1200;
/** People arrive here tapping. Buttons that spend something wait a moment. */
const ARRIVE_MS = 450;
const html = String.raw;
const list = numbers => numbers.map(n => n + 1).join(' ');
const capital = text => text[0].toUpperCase() + text.slice(1);
const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };

/** Run an activity over its 3D scene, or flat when 3D won't start or the phone takes it away. */
function activity(start) {
  return (body, send) => {
    let latest;
    let live;
    let bench;
    /** A close-up that fails part way is opened again without 3D. */
    function open(flat) {
      try { build(flat); } catch (error) {
        if (flat) throw error;
        console.warn('A close-up failed, so its plain version opened.', error);
        close();
        build(true);
      }
    }
    function build(flat) {
      live = null;
      body.replaceChildren();
      const opened = performance.now();
      const work = document.createElement('div');
      work.className = 'nc-work';
      body.append(work);
      bench = flat ? null : openBench(body, { lost() { close(); open(true); if (latest) live.update(...latest); } });
      body.toggleAttribute('data-flat', !bench);
      live = start({
        bench, work, send, find: selector => work.querySelector(selector), rect: node => rectOf(node, body),
        point: event => localPoint(event, body), early: () => performance.now() - opened < ARRIVE_MS,
      });
    }
    function close() {
      const [scene, gear] = [live, bench];
      live = bench = null;
      try { scene?.dispose?.(); } finally { gear?.dispose(); }
      body.replaceChildren();
      body.removeAttribute('data-flat');
    }
    open(false);
    return {
      update(act, state) {
        latest = [act, state];
        try { live.update(act, state); } catch (error) {
          if (!bench) throw error;
          console.warn('A close-up failed, so its plain version opened.', error);
          try { close(); } catch { body.replaceChildren(); }
          open(true);
          live.update(act, state);
        }
      },
      dispose: close,
    };
  };
}

/** A move shown at once and kept until the host agrees, or taken back when it doesn't. */
function hopes(repaint) {
  let hope = null;
  let timer;
  const clear = () => { clearTimeout(timer); hope = null; };
  return {
    set(value) { clear(); hope = value; timer = setTimeout(() => { hope = null; repaint(); }, TRUST_MS); },
    /** The value to show, given the host's. */
    over(truth) {
      if (hope && JSON.stringify(hope) === JSON.stringify(truth)) clear();
      return hope ?? truth;
    },
    clear,
  };
}

/** One finger drags a control. A touch that hardly moves is still a tap. */
function draggable(node, point, { move, end }) {
  let pointer = null;
  let from;
  let dragging = false;
  let swallow = false;
  node.addEventListener('pointerdown', event => {
    swallow = false;
    if (pointer !== null || node.disabled || event.button) return;
    pointer = event.pointerId;
    from = point(event);
    node.setPointerCapture(pointer);
  });
  node.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const at = point(event);
    dragging ||= Math.hypot(at.x - from.x, at.y - from.y) > 9;
    if (dragging) move(at);
  });
  const stop = event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    if (!dragging) return;
    dragging = false;
    swallow = event.type === 'pointerup';
    end(swallow ? point(event) : null);
  };
  node.addEventListener('pointerup', stop);
  node.addEventListener('pointercancel', stop);
  node.addEventListener('lostpointercapture', stop);
  // Runs before the control's own click handler, so a drag never also counts as a tap.
  node.addEventListener('click', event => { if (swallow) { swallow = false; event.stopImmediatePropagation(); } });
}

/* ---------- Scales ---------- */

function difference(tilt) {
  const size = Math.abs(tilt);
  return size < .35 ? 'slightly ' : size > .7 ? 'much ' : '';
}

const scales = activity(({ bench, work, send, find, rect, point, early }) => {
  work.innerHTML = html`<div class="nc-room" data-room></div>
    <p class="nc-say">Eight are lead. One keeps a secret.</p>
    <div class="nc-bags"></div>
    <aside class="nc-side"><div class="nc-tablet"><ol class="nc-log"></ol></div>
      <button type="button" class="nc-go" data-weigh>Weigh</button><button type="button" data-take>Cut one open</button></aside>`;
  const scene = bench && balanceScene(bench);
  const weigh = find('[data-weigh]');
  const take = find('[data-take]');
  const hope = hopes(() => paint());
  let act;
  let taking = false;
  let pick = null;
  let busy;
  let logged;

  function place(n, pan) {
    const put = hope.over(act.put);
    if (put[n] === pan) return;
    if (send({ kind: 'put', n, pan }) !== false) hope.set(put.map((value, i) => (i === n ? pan : value)));
    paint();
  }
  const bags = Array.from({ length: 9 }, (_, n) => {
    const bag = document.createElement('button');
    bag.type = 'button';
    bag.innerHTML = `<span class="nc-flat">${icon('bag')}<b>${n + 1}</b><small></small></span>`;
    if (scene) draggable(bag, point, {
      move(at) { if (!taking) scene.drag(n, at.x, at.y); },
      end(at) {
        if (taking) return;
        scene.drop(n);
        if (at) place(n, scene.zone(at.x, at.y));
      },
    });
    bag.addEventListener('click', () => {
      if (taking) { pick = pick === n ? null : n; paint(); } else place(n, (hope.over(act.put)[n] + 1) % 3);
    });
    find('.nc-bags').append(bag);
    return bag;
  });
  weigh.addEventListener('click', () => {
    if (early()) return;
    if (taking) {
      if (pick !== null) send({ kind: 'take', n: pick });
      return;
    }
    if (send({ kind: 'weigh' }) === false) return;
    clearTimeout(busy);
    busy = setTimeout(() => { busy = undefined; paint(); }, TRUST_MS);
    paint();
  });
  take.addEventListener('click', () => { taking = !taking; pick = null; paint(); });

  function paint() {
    const { log, gone, light, jam } = act;
    const put = hope.over(act.put);
    const pans = [1, 2].map(pan => put.flatMap((value, n) => (value === pan && !gone.includes(n) ? [n] : [])));
    const last = log.at(-1);
    const same = Boolean(last) && list(last.left) === list(pans[0]) && list(last.right) === list(pans[1]);
    const tilt = same ? last.tilt : 0;
    const key = JSON.stringify(log);
    if (key !== logged) {
      if (logged !== undefined) { clearTimeout(busy); busy = undefined; }
      find('.nc-log').replaceChildren(...log.map(entry => {
        const line = document.createElement('li');
        const relation = entry.tilt ? difference(entry.tilt) + (entry.tilt < 0 ? 'heavier than' : 'lighter than') : 'the same as';
        line.setAttribute('aria-label', `${list(entry.left)} ${relation} ${list(entry.right)}`);
        line.innerHTML = `<b${entry.tilt < 0 ? ' data-heavy' : ''}>${list(entry.left)}</b><i style="rotate: ${entry.tilt * 24}deg"></i><b${entry.tilt > 0 ? ' data-heavy' : ''}>${list(entry.right)}</b>`;
        return line;
      }));
    }
    bags.forEach((bag, n) => {
      const where = gone.includes(n) ? 'missing' : SIDES[put[n]];
      bag.toggleAttribute('data-light', light.includes(n));
      bag.dataset.pan = put[n];
      bag.disabled = gone.includes(n);
      bag.toggleAttribute('data-pick', taking && pick === n);
      setText(bag.querySelector('small'), where);
      bag.setAttribute('aria-label', `Bag ${n + 1}, ${where === 'missing' ? 'not here' : where ? `on the ${where} pan` : 'on the table'}${light.includes(n) ? ', only lead' : ''}`);
    });
    scene?.pose(put, { tilt, gone, taking, pick });
    if (key !== logged && logged !== undefined) scene?.swing(false);
    logged = key;

    weigh.disabled = taking ? jam > 0 || pick === null || gone.includes(pick) : Boolean(busy) || same || !pans[0].length || !pans[1].length;
    setText(weigh, taking ? (jam ? `Knife stuck: ${jam}` : pick === null ? 'Which one?' : `Cut bag ${pick + 1}`) : 'Weigh');
    setText(take, taking ? 'Not yet' : 'Cut one open');
  }
  if (scene) {
    scene.covers = bags;
    bench.start({ draw: scene.draw, layout: () => scene.layout(rect(find('[data-room]')), rect(find('.nc-tablet'))) }, [find('.nc-tablet')]);
  }
  return {
    update(next) { act = next; paint(); },
    dispose() { hope.clear(); clearTimeout(busy); },
  };
});

/* ---------- The sealed box ---------- */

const stones = activity(({ bench, work, send, find, rect, point }) => {
  work.innerHTML = html`<div class="nc-room" data-room></div><p class="nc-say">What is as heavy as a secret?</p><div class="nc-bags"></div><p class="nc-hidden" role="status"></p>
    <svg class="nc-flat nc-beam" aria-hidden="true" viewBox="0 0 112 92" fill="currentColor">
      <path d="M53 34h6l2 47h10l4 5H37l4-5h10Z"/>
      <g data-arm><path d="M13 32h86v4H13z"/><circle cx="56" cy="34" r="6"/></g>
      <g data-dish="-1"><path d="M-14 28h28q-14 17-28 0Z"/><path d="M-13 28 0 0 13 28" fill="none" stroke="currentColor" stroke-width="2"/></g>
      <g data-dish="1"><path d="M-14 28h28q-14 17-28 0Z"/><path d="M-13 28 0 0 13 28" fill="none" stroke="currentColor" stroke-width="2"/></g>
    </svg>`;
  const hope = hopes(() => paint());
  let scene;
  let act;
  let nodes;
  function place(n, on) {
    const put = hope.over(act.put);
    if (put[n] === on) return;
    if (send({ kind: 'put', n, pan: on * 2 }) !== false) hope.set(put.map((value, i) => (i === n ? on : value)));
    paint();
  }
  function build() {
    scene = bench && balanceScene(bench, act.stones);
    nodes = act.stones.map((name, n) => {
      const stone = document.createElement('button');
      stone.type = 'button';
      stone.innerHTML = `<span class="nc-flat">${sign(name)}</span>`;
      if (scene) draggable(stone, point, {
        move(at) { scene.drag(n, at.x, at.y); },
        end(at) {
          scene.drop(n);
          if (at) place(n, Number(scene.zone(at.x, at.y) === 2));
        },
      });
      stone.addEventListener('click', () => place(n, 1 - hope.over(act.put)[n]));
      find('.nc-bags').append(stone);
      return stone;
    });
    if (!scene) return;
    scene.covers = nodes;
    bench.start({ draw: scene.draw, layout: () => scene.layout(rect(find('[data-room]'))) });
  }
  function paint() {
    const put = hope.over(act.put);
    nodes.forEach((stone, n) => {
      stone.dataset.pan = put[n] * 2;
      stone.setAttribute('aria-label', `${capital(act.stones[n])} stone, ${put[n] ? 'on the right pan' : 'on the table'}`);
    });
    scene?.pose(put.map(on => on * 2), { tilt: act.tilt, gone: [], taking: false, pick: null });
    if (!scene) {
      const angle = act.tilt * .42;
      find('[data-arm]').setAttribute('transform', `rotate(${angle * 180 / Math.PI} 56 34)`);
      for (const side of [-1, 1]) {
        const x = 56 + side * 40 * Math.cos(angle);
        const y = 34 + side * 40 * Math.sin(angle);
        find(`[data-dish="${side}"]`).setAttribute('transform', `translate(${x} ${y})`);
      }
    }
    const heavier = act.tilt > 0 ? 'The stones are' : 'The box is';
    setText(find('.nc-hidden'), act.tilt ? `${heavier} ${difference(act.tilt)}heavier.` : 'Balanced.');
  }
  return {
    update(next) { act = next; if (!nodes) build(); paint(); },
    dispose() { hope.clear(); },
  };
});

/* ---------- Archive ---------- */

/** Crossed-out scrolls are a private pencil mark and last while the phone stays open. */
const crossed = new Set();

const archive = activity(({ bench, work, send, find, rect, early }) => {
  work.innerHTML = html`<div class="nc-room" data-room></div><div class="nc-shelf"></div>
    <aside class="nc-side"><div class="nc-look"><div data-look></div><p class="nc-facts" role="status"></p></div>
      <div class="nc-clues"></div>
      <div class="nc-row"><button type="button" data-cross disabled>Cross out</button><button type="button" class="nc-go" data-take disabled>Pull it out</button></div></aside>`;
  const scene = bench && shelfScene(bench);
  let chosen = null;
  let act;
  let state;
  let drawn;
  find('[data-cross]').addEventListener('click', () => { if (!crossed.delete(chosen)) crossed.add(chosen); paint(); });
  find('[data-take]').addEventListener('click', () => { if (!early()) send({ kind: 'take', n: chosen }); });
  function paint() {
    const key = JSON.stringify(act.scrolls);
    const shelf = find('.nc-shelf');
    if (drawn !== key) {
      if (drawn === undefined && crossed.key !== key) { crossed.clear(); crossed.key = key; }
      drawn = key;
      shelf.replaceChildren(...act.scrolls.map(([ribbon, seal, end], n) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = `<span class="nc-flat" data-ribbon="${RIBBONS[ribbon]}">${icon(SEALS[seal])}<em>${ENDS[end]}</em></span><small></small>`;
        button.addEventListener('click', () => { chosen = chosen === n ? null : n; paint(); });
        return button;
      }));
      if (scene) { scene.covers = [...shelf.children]; scene.fill(act.scrolls); }
    }
    [...shelf.children].forEach((button, n) => {
      const [ribbon, seal, end] = act.scrolls[n];
      button.setAttribute('aria-pressed', String(n === chosen));
      button.toggleAttribute('data-crossed', crossed.has(n));
      button.setAttribute('aria-label', `${RIBBONS[ribbon]} ribbon, ${SEALS[seal]} seal, ${ENDS[end]} ends${crossed.has(n) ? ', crossed out' : ''}`);
      setText(button.querySelector('small'), RIBBONS[ribbon]);
    });
    const scroll = act.scrolls[chosen];
    const words = !scroll ? []
      : [`${RIBBONS[scroll[0]]} ribbon`, `${SEALS[scroll[1]]} seal`, `${ENDS[scroll[2]]} ends`].map(capital);
    const facts = find('.nc-facts');
    if (facts.dataset.key !== words.join('|')) {
      facts.dataset.key = words.join('|');
      facts.replaceChildren(...words.map(word => { const line = document.createElement('span'); line.textContent = word; return line; }));
    }
    find('.nc-look').toggleAttribute('data-held', Boolean(scroll));
    find('[data-cross]').disabled = !scroll;
    setText(find('[data-cross]'), crossed.has(chosen) ? 'Uncross' : 'Cross out');
    find('[data-take]').disabled = !scroll || act.jam > 0;
    setText(find('[data-take]'), act.jam ? `Shelf stuck: ${act.jam}` : 'Pull it out');
    paintClues(find('.nc-clues'), state.clues);
    scene?.pose({ chosen, crossed, gone: [] });
  }
  // The clue sheet grows when someone reads another letter.
  if (scene) bench.start({ draw: scene.draw, layout: () => scene.layout(rect(find('[data-room]')), rect(find('[data-look]')), rect(find('.nc-clues'))) }, [find('.nc-clues'), find('[data-look]')]);
  return { update(next, view) { act = next; state = view; paint(); } };
});

export function paintClues(node, clues) {
  const key = clues.join('|');
  if (node.dataset.key === key) return;
  node.dataset.key = key;
  const found = clues.filter(Boolean);
  const left = clues.length - found.length;
  const lines = found.map(clue => ({ text: clue }));
  if (left) {
    lines.push({
      text: ['One sealed letter still keeps its secret.', 'Two sealed letters still keep their secrets.', 'Three sealed letters know which one.'][left - 1],
      missing: true,
    });
  }
  node.replaceChildren(...lines.map(({ text, missing }) => {
    const line = document.createElement('p');
    line.toggleAttribute('data-missing', Boolean(missing));
    line.textContent = text;
    return line;
  }));
}

/* ---------- Lamp ---------- */

/** The hidden writing, uncovered by rubbing. An array of signs is drawn as a row that grows from least to greatest. */
function mountLetter(canvas, text, { point, warm, found }) {
  const context = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  const words = document.createElement('canvas');
  const COLUMNS = 9;
  const cells = new Set();
  let width = 0;
  let height = 0;
  let last = null;
  let open = false;
  let writing;

  function write() {
    const ctx = words.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    if (Array.isArray(text)) { writeSigns(ctx); return; }
    const wrap = across => text.split(' ').reduce((made, word) => {
      const longer = `${made.at(-1)} ${word}`.trim();
      if (made.at(-1) && ctx.measureText(longer).width > across) made.push(word); else made[made.length - 1] = longer;
      return made;
    }, ['']);
    let size = height * 0.22;
    let across = width * 0.82;
    const font = () => { ctx.font = `400 ${size}px "NC Hand", Georgia, serif`; };
    for (font(); wrap(across).length > 2 && size > 20; font()) size -= 1;
    // Narrow the lines until they are about as long as each other.
    const rows = wrap(across).length;
    while (rows > 1 && wrap(across * 0.96).length === rows) across *= 0.96;
    const lines = wrap(across);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // The heat lights the page around the ink.
    ctx.save();
    ctx.scale(width / 2, height / 2);
    const light = ctx.createRadialGradient(1, 1, 0.3, 1, 1, 0.98);
    light.addColorStop(0, 'rgba(255, 216, 136, .62)');
    light.addColorStop(1, 'rgba(255, 216, 136, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 2, 2);
    ctx.restore();
    ctx.fillStyle = '#430c08';
    lines.forEach((line, n) => ctx.fillText(line, width / 2, height / 2 + (n - (lines.length - 1) / 2) * size * 1.15));
    const wide = Math.max(...lines.map(line => ctx.measureText(line).width));
    const tall = lines.length * size * 1.15;
    writing = { x: (width - wide) / 2, y: (height - tall) / 2, w: wide, h: tall };
  }
  function writeSigns(ctx) {
    const least = Math.min(width * 0.082, height * 0.24);
    const sizes = text.map((_, n) => least * (1 + n * 0.2));
    const gap = (width * 0.88 - sizes.reduce((sum, size) => sum + size, 0)) / (text.length - 1);
    let x = width * 0.06;
    ctx.save();
    Object.assign(ctx, { strokeStyle: '#8f1408', lineCap: 'round', lineJoin: 'round', lineWidth: 3.6 });
    sizes.forEach((size, n) => {
      ctx.save();
      ctx.translate(x + size / 2, height / 2);
      ctx.scale(size / 40, size / 40);
      ctx.stroke(new Path2D(markPath(text[n])));
      ctx.restore();
      x += size + gap;
    });
    ctx.restore();
    writing = { x: width * 0.06, y: height * 0.32, w: width * 0.88, h: height * 0.36 };
  }
  function show() {
    context.clearRect(0, 0, width, height);
    if (!open) context.drawImage(mask, 0, 0);
    context.globalCompositeOperation = open ? 'source-over' : 'source-in';
    context.drawImage(words, 0, 0);
    context.globalCompositeOperation = 'source-over';
  }
  function size() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
    if (!w || (w === width && h === height)) return;
    const before = document.createElement('canvas');
    before.width = Math.max(1, width);
    before.height = Math.max(1, height);
    if (width) before.getContext('2d').drawImage(mask, 0, 0);
    [width, height] = [w, h];
    for (const each of [canvas, mask, words]) { each.width = w; each.height = h; }
    mask.getContext('2d').drawImage(before, 0, 0, w, h);
    write();
    show();
  }
  function reveal() {
    if (open) return;
    open = true;
    show();
    canvas.toggleAttribute('data-open', true);
    found();
  }
  function dab(x, y) {
    const ctx = mask.getContext('2d');
    const r = height * 0.2;
    const pool = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    pool.addColorStop(0, '#000');
    pool.addColorStop(1, '#0000');
    ctx.fillStyle = pool;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    for (let c = 0; c < COLUMNS; c++) for (let row = 0; row < 2; row++) {
      const cx = writing.x + (c + 0.5) / COLUMNS * writing.w;
      const cy = writing.y + (row + 0.5) / 2 * writing.h;
      if (Math.hypot(cx - x, cy - y) < r * 0.8) cells.add(c * 2 + row);
    }
  }
  function rub(event) {
    if (!event.buttons && event.type === 'pointermove') return;
    const at = point(event);
    const [x, y] = [at.x / at.width * width, at.y / at.height * height];
    warm(at.x / at.width, 1 - at.y / at.height);
    if (open) return;
    // Quick strokes arrive as points far apart, so fill the way between them.
    const from = event.type === 'pointerdown' || !last ? { x, y } : last;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (height * 0.06)));
    for (let i = 1; i <= steps; i++) dab(from.x + (x - from.x) * i / steps, from.y + (y - from.y) * i / steps);
    last = { x, y };
    if (cells.size >= COLUMNS * 2 * 0.7) reveal(); else show();
  }
  canvas.addEventListener('pointerdown', event => { canvas.setPointerCapture(event.pointerId); rub(event); });
  canvas.addEventListener('pointermove', rub);
  canvas.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); reveal(); } });
  size();
  document.fonts.load('400 40px "NC Hand"').then(() => { if (width) { write(); show(); } }, () => {});
  const watcher = new ResizeObserver(size);
  watcher.observe(canvas);
  return () => watcher.disconnect();
}

const lamp = activity(({ bench, work, send, find, rect, early }) => {
  const scene = bench && lampScene(bench);
  let shown;
  let stop;
  if (scene) bench.start({ draw: scene.draw, layout: () => scene.layout(rect(work), find('.nc-letter') ? rect(find('.nc-letter')) : null) });
  return {
    update({ text: words, signs }) {
      const text = signs ?? words;
      const key = String(text);
      if (shown === key) return;
      shown = key;
      stop?.();
      stop = undefined;
      if (text === null) {
        work.innerHTML = html`<div class="nc-lamp-empty"><p class="nc-say">Bring me what is sealed.</p></div>`;
        bench?.layout();
        return;
      }
      work.innerHTML = html`<div class="nc-letter"><canvas role="button" tabindex="0" aria-label="Rub to show the hidden writing, or press Enter"></canvas></div>
        <p class="nc-hidden" role="status"></p>
        <div class="nc-lamp-foot"><p></p><button type="button" class="nc-go" disabled>Tell everyone</button></div>`;
      const done = find('.nc-go');
      const canvas = find('canvas');
      stop = mountLetter(canvas, text, {
        point: event => localPoint(event, canvas),
        warm: (x, y) => scene?.warm(x, y),
        found() {
          done.disabled = false;
          setText(find('.nc-hidden'), signs ? text.join(', ') : text);
          setText(find('.nc-lamp-foot p'), 'Only you can see this.');
        },
      });
      done.addEventListener('click', () => { if (!early()) send({ kind: 'read' }); });
      bench?.layout();
    },
    dispose() { stop?.(); },
  };
});

export const ACTIVITIES = { scales, stones, archive, lamp, ...INSTRUMENTS, ...TOGETHER, ...ESCAPE, ...VILLAGE, ...ORDER };

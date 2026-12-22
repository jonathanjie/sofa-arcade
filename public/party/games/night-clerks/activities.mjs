/**
 * What opens on a phone at each station. Each returns { update(act, state), dispose() }.
 * The controls here are ordinary HTML laid over a 3D close-up from bench.mjs. When a phone can't draw one, the same controls lay
 * themselves out as plain panels (`data-flat`), so everything still works.
 */
import { balanceScene, doorScene, lampScene, openBench, rackScene, rectOf, shelfScene } from './bench.mjs';
import { LOCKS } from './copy.mjs';
import { icon } from './icons.mjs';
import { localPoint } from './turn.mjs';

const RIBBONS = ['red', 'blue', 'gold'];
const SEALS = ['star', 'moon', 'fish'];
const ENDS = ['wooden', 'silver'];
const TILES = ['sun', 'moon', 'fish', 'jar'];
const RACKS = ['hall rack', 'storeroom rack'];
const SIDES = ['', 'left', 'right'];
const FULL = 'Your hands are full. Put down what you’re carrying first.';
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
    function open(flat) {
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
      live?.dispose?.();
      bench?.dispose();
      body.replaceChildren();
      body.removeAttribute('data-flat');
    }
    open(false);
    return { update(act, state) { latest = [act, state]; live.update(act, state); }, dispose: close };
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

/** A noisy action asks once more, so a stray tap costs nothing. */
function asksTwice(button, { ask, risky, act, calmed }) {
  let timer;
  const calm = () => { clearTimeout(timer); timer = undefined; button.removeAttribute('data-sure'); };
  button.addEventListener('click', () => {
    if (!risky() || timer) { calm(); act(); return; }
    button.toggleAttribute('data-sure', true);
    setText(button, ask);
    timer = setTimeout(() => { calm(); calmed(); }, 2600);
  });
  return { calm, asking: () => Boolean(timer) };
}

/* ---------- Scales ---------- */

const TILTS = ['heavier than', 'the same as', 'lighter than'];

const scales = activity(({ bench, work, send, find, rect, point, early }) => {
  work.innerHTML = html`<div class="nc-room" data-room></div>
    <p class="nc-say" role="status"></p>
    <div class="nc-bags"></div>
    <aside class="nc-side"><div class="nc-tablet"><ol class="nc-log"></ol><p class="nc-quiet"></p></div>
      <button type="button" class="nc-go" data-weigh>Weigh</button><button type="button" data-take>Take a bag</button></aside>`;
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
  const loud = asksTwice(weigh, {
    ask: 'Really? It’s loud!', risky: () => !taking && !act.quiet, calmed: () => paint(),
    act() {
      if (early()) return;
      if (taking) {
        if (pick !== null) send({ kind: 'take', n: pick });
        return;
      }
      if (send({ kind: 'weigh' }) === false) return;
      clearTimeout(busy);
      busy = setTimeout(() => { busy = undefined; paint(); }, TRUST_MS);
      paint();
    },
  });
  take.addEventListener('click', () => { taking = !taking; pick = null; loud.calm(); paint(); });

  function paint() {
    const { log, quiet, gone, full } = act;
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
        line.setAttribute('aria-label', `${list(entry.left)} ${TILTS[entry.tilt + 1]} ${list(entry.right)}`);
        line.innerHTML = `<b${entry.tilt < 0 ? ' data-heavy' : ''}>${list(entry.left)}</b><i data-tilt="${entry.tilt}"></i><b${entry.tilt > 0 ? ' data-heavy' : ''}>${list(entry.right)}</b>`;
        return line;
      }));
      if (!log.length) find('.nc-log').innerHTML = '<li class="nc-empty">Each weighing is noted here</li>';
    }
    bags.forEach((bag, n) => {
      const where = gone.includes(n) ? 'taken' : SIDES[put[n]];
      bag.dataset.pan = put[n];
      bag.disabled = gone.includes(n);
      bag.toggleAttribute('data-pick', taking && pick === n);
      setText(bag.querySelector('small'), where);
      bag.setAttribute('aria-label', `Bag ${n + 1}, ${where === 'taken' ? 'taken' : where ? `on the ${where} pan` : 'on the table'}`);
    });
    scene?.pose(put, { tilt, gone, taking, pick });
    if (key !== logged && logged !== undefined) scene?.swing(!quiet);
    logged = key;

    const say = find('.nc-say');
    setText(say, taking ? (full ? FULL : 'Tap the bag you want to take to the great door.')
      : same ? (tilt ? `The ${SIDES[tilt > 0 ? 2 : 1]} side is heavier!` : 'Both sides are the same.')
        : pans[0].length || pans[1].length ? 'Put bags on both sides, then weigh.' : 'One bag is heavier: the real gold. Drag bags onto the pans.');
    say.toggleAttribute('data-news', Boolean(!taking && same));

    weigh.disabled = taking ? full || pick === null || gone.includes(pick) : Boolean(busy) || same || !pans[0].length || !pans[1].length;
    if (weigh.disabled) loud.calm();
    if (!loud.asking()) setText(weigh, taking ? (pick === null ? 'Take which bag?' : `Take bag ${pick + 1}`) : quiet ? 'Weigh' : 'Weigh (loud!)');
    weigh.toggleAttribute('data-danger', !taking && !quiet);
    setText(take, taking ? 'Back to weighing' : 'Take a bag');

    const note = find('.nc-quiet');
    setText(note, quiet ? `${quiet} quiet ${quiet === 1 ? 'weighing' : 'weighings'} left` : 'The next one will SCREECH and bring the captain!');
    note.toggleAttribute('data-warn', !quiet);
  }
  if (scene) {
    scene.covers = bags;
    bench.start({ draw: scene.draw, layout: () => scene.layout(rect(find('[data-room]')), rect(find('.nc-tablet'))) }, [find('.nc-tablet')]);
  }
  return {
    update(next) { act = next; paint(); },
    dispose() { hope.clear(); clearTimeout(busy); loud.calm(); },
  };
});

/* ---------- Archive ---------- */

/** Crossed-out scrolls are a private pencil mark and last while the phone stays open. */
const crossed = new Set();

const archive = activity(({ bench, work, send, find, rect, early }) => {
  work.innerHTML = html`<div class="nc-room" data-room></div><div class="nc-shelf"></div>
    <aside class="nc-side"><div class="nc-look"><div data-look></div><p class="nc-facts" role="status"></p></div>
      <div class="nc-clues"></div>
      <div class="nc-row"><button type="button" data-cross disabled>Cross out</button><button type="button" class="nc-go" data-take disabled>Take it</button></div></aside>`;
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
      const gone = act.gone.includes(n);
      button.setAttribute('aria-pressed', String(n === chosen));
      button.toggleAttribute('data-crossed', crossed.has(n));
      button.toggleAttribute('data-gone', gone);
      button.setAttribute('aria-label', `${RIBBONS[ribbon]} ribbon, ${SEALS[seal]} seal, ${ENDS[end]} ends${gone ? ', taken' : ''}${crossed.has(n) ? ', crossed out' : ''}`);
      setText(button.querySelector('small'), gone ? 'taken' : RIBBONS[ribbon]);
    });
    const scroll = act.scrolls[chosen];
    const gone = act.gone.includes(chosen);
    const words = !scroll ? ['Tap a scroll to look closer.'] : act.full ? [FULL]
      : [`${RIBBONS[scroll[0]]} ribbon`, `${SEALS[scroll[1]]} seal`, `${ENDS[scroll[2]]} ends`].map(capital);
    const facts = find('.nc-facts');
    if (facts.dataset.key !== words.join('|')) {
      facts.dataset.key = words.join('|');
      facts.replaceChildren(...words.map(word => { const line = document.createElement('span'); line.textContent = word; return line; }));
    }
    find('.nc-look').toggleAttribute('data-held', Boolean(scroll));
    find('[data-cross]').disabled = !scroll;
    setText(find('[data-cross]'), crossed.has(chosen) ? 'Uncross' : 'Cross out');
    find('[data-take]').disabled = !scroll || act.full || gone;
    setText(find('[data-take]'), gone ? 'Taken' : 'Take it');
    paintClues(find('.nc-clues'), state.clues);
    scene?.pose({ chosen, crossed, gone: act.gone });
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
      text: found.length ? `${left} more ${left === 1 ? 'clue' : 'clues'} to find. Bring sealed letters to the lamp.`
        : 'Which scroll? Three sealed letters hide the clues. Find them and read them at the lamp.',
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

/** The hidden writing, uncovered by rubbing. */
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
    const wrap = across => text.split(' ').reduce((made, word) => {
      const longer = `${made.at(-1)} ${word}`.trim();
      if (made.at(-1) && ctx.measureText(longer).width > across) made.push(word); else made[made.length - 1] = longer;
      return made;
    }, ['']);
    let size = height * 0.22;
    let across = width * 0.82;
    const font = () => { ctx.font = `700 ${size}px "NC Text", Georgia, serif`; };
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
  document.fonts.load('700 40px "NC Text"').then(() => { if (width) { write(); show(); } }, () => {});
  const watcher = new ResizeObserver(size);
  watcher.observe(canvas);
  return () => watcher.disconnect();
}

const lamp = activity(({ bench, work, send, find, rect, early }) => {
  const scene = bench && lampScene(bench);
  let shown;
  let stop;
  if (scene) bench.start({ draw: scene.draw, layout: () => scene.layout(rect(work), shown ? rect(find('.nc-letter')) : null) });
  return {
    update({ text }) {
      if (shown === text) return;
      shown = text;
      stop?.();
      stop = undefined;
      if (text === null) {
        work.innerHTML = html`<div class="nc-lamp-empty"><p class="nc-say">This lamp shows hidden ink.</p><p>Find a sealed letter in the palace and bring it here.</p></div>`;
        bench?.layout();
        return;
      }
      work.innerHTML = html`<p class="nc-say">Rub the letter with your finger</p>
        <div class="nc-letter"><canvas role="button" tabindex="0" aria-label="Rub to show the hidden writing, or press Enter"></canvas></div>
        <p class="nc-hidden" role="status"></p>
        <div class="nc-lamp-foot"><p>Something is written here…</p><button type="button" class="nc-go" disabled>Tell everyone</button></div>`;
      const done = find('.nc-go');
      const canvas = find('canvas');
      stop = mountLetter(canvas, text, {
        point: event => localPoint(event, canvas),
        warm: (x, y) => scene?.warm(x, y),
        found() {
          done.disabled = false;
          setText(find('.nc-say'), 'Hidden writing!');
          setText(find('.nc-hidden'), text);
          setText(find('.nc-lamp-foot p'), 'Only you can see it. Pass it on!');
        },
      });
      done.addEventListener('click', () => { if (!early()) send({ kind: 'read' }); });
      bench?.layout();
    },
    dispose() { stop?.(); },
  };
});

/* ---------- Rack ---------- */

const rack = activity(({ bench, work, send, find, rect, point, early }) => {
  work.innerHTML = html`<div class="nc-room" data-room></div>
    <div class="nc-tiles"></div><button type="button" class="nc-handle" tabindex="-1" aria-hidden="true"></button>
    <div class="nc-foot"><p class="nc-lead"></p><p class="nc-result" role="status"></p></div>
    <aside class="nc-side"><div class="nc-carved"><h3></h3></div><button type="button" class="nc-go" data-pull>Pull the handle</button></aside>`;
  const scene = bench && rackScene(bench);
  const pull = find('[data-pull]');
  const handle = find('.nc-handle');
  const hope = hopes(() => paint());
  let chosen = null;
  let act;
  let answered;
  let resting;

  function swap(a, b) {
    chosen = null;
    const tiles = [...hope.over(act.tiles)];
    if (a !== b && send({ kind: 'swap', a, b }) !== false) {
      [tiles[a], tiles[b]] = [tiles[b], tiles[a]];
      hope.set(tiles);
    }
    sure.calm();
    paint();
  }
  function pullNow() {
    if (early() || resting || send({ kind: 'pull' }) === false) return;
    scene?.pull();
    resting = setTimeout(() => { resting = undefined; paint(); }, TRUST_MS);
    paint();
  }
  const sure = asksTwice(pull, { ask: 'Are both racks right?', risky: () => true, act: pullNow, calmed: () => paint() });
  const tiles = [0, 1, 2, 3].map(place => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.innerHTML = '<span class="nc-flat"></span><small></small>';
    let over = place;
    if (scene) draggable(tile, point, {
      move(at) { chosen = null; tile.toggleAttribute('data-held', true); over = scene.drag(place, at.x, at.y); },
      end(at) { tile.removeAttribute('data-held'); scene.drop(); swap(place, at ? over : place); },
    });
    tile.addEventListener('click', () => {
      if (chosen === null) { chosen = place; paint(); } else swap(chosen, place);
    });
    find('.nc-tiles').append(tile);
    return tile;
  });
  if (scene) draggable(handle, point, {
    move(at) { scene.hold(at.x, at.y); },
    end(at) { const far = at ? scene.hold(at.x, at.y) : 0; scene.release(); if (far > 0.75) pullNow(); },
  });

  function paint() {
    const other = 1 - act.mine;
    const order = hope.over(act.tiles);
    const lead = find('.nc-lead');
    if (!lead.childElementCount) lead.innerHTML = `This is the <b>${RACKS[act.mine]}</b>. Its clues are carved at the <b>${RACKS[other]}</b>. Drag tiles to swap them.`;
    tiles.forEach((tile, place) => {
      const name = TILES[order[place]];
      if (tile.dataset.name !== name) {
        tile.dataset.name = name;
        tile.querySelector('.nc-flat').innerHTML = icon(name);
        tile.querySelector('small').textContent = name;
        tile.setAttribute('aria-label', `${capital(name)}, place ${place + 1}`);
      }
      tile.setAttribute('aria-pressed', String(chosen === place));
    });
    scene?.pose(order, chosen);
    const carved = find('.nc-carved');
    if (carved.childElementCount === 1) {
      carved.querySelector('h3').textContent = `Clues for the ${RACKS[other]}. Read them out!`;
      carved.append(...act.clues.map(clue => { const line = document.createElement('p'); line.textContent = clue; return line; }));
    }
    const key = JSON.stringify(act.pulled);
    if (key !== answered) {
      if (answered !== undefined && act.pulled) { clearTimeout(resting); resting = undefined; if (!act.pulled.every(Boolean)) scene?.knock(); }
      answered = key;
      find('.nc-result').replaceChildren(...(act.pulled ?? []).map((right, n) => {
        const word = document.createElement('span');
        word.toggleAttribute('data-right', right);
        word.textContent = `${capital(RACKS[n])}: ${right ? 'right' : 'wrong'}`;
        return word;
      }));
      find('.nc-foot').toggleAttribute('data-pulled', Boolean(act.pulled));
    }
    if (!sure.asking()) setText(pull, 'Pull the handle');
    pull.disabled = Boolean(resting);
  }
  if (scene) {
    scene.covers(tiles, handle);
    bench.start({ draw: scene.draw, layout: () => scene.layout(rect(find('[data-room]')), rect(find('.nc-carved'))) }, [find('.nc-carved')]);
  }
  return { update(next) { act = next; paint(); }, dispose() { hope.clear(); clearTimeout(resting); sure.calm(); } };
});

/* ---------- Door ---------- */

const door = activity(({ bench, work, rect }) => {
  work.innerHTML = `<h2 class="nc-say">Three locks hold this door</h2><ul class="nc-locks">${LOCKS.map(lock =>
    `<li><div class="nc-lock"><span class="nc-flat">${icon(lock.icon)}</span></div><div class="nc-lock-note"><strong>${lock.name}: <b></b></strong><p>${lock.how}</p></div></li>`).join('')}</ul>`;
  const scene = bench && doorScene(bench);
  const all = selector => [...work.querySelectorAll(selector)];
  if (scene) bench.start({ draw: scene.draw, layout: () => scene.layout(rect(work), all('.nc-lock').map(rect), all('.nc-lock-note').map(rect)) }, all('.nc-lock-note'));
  return {
    update(_, { locks }) {
      const open = locks.map(Number);
      all('li').forEach((item, n) => {
        item.toggleAttribute('data-done', Boolean(open[n]));
        setText(item.querySelector('b'), open[n] ? 'open' : 'shut');
      });
      scene?.pose(open);
    },
  };
});

export const ACTIVITIES = { scales, archive, lamp, rack, door };

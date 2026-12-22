/** What opens on a phone at each station. Each returns { update(act, state) }. */
import { LOCKS } from './copy.mjs';
import { icon } from './icons.mjs';

const RIBBONS = [['red', '#b8282e'], ['blue', '#3f6fa8'], ['gold', '#d8921c']];
const SEALS = ['star', 'moon', 'fish'];
const ENDS = ['wooden', 'silver'];
const TILES = ['sun', 'moon', 'fish', 'jar'];
const RACKS = ['hall rack', 'storeroom rack'];
const html = String.raw;

function scales(body, send) {
  body.innerHTML = html`<p class="nc-lead">Nine bags. One is real gold, and it’s <b>heavier</b>. Which one?</p>
    <div class="nc-balance"><div class="nc-beam"><div data-pan="1"></div><div data-pan="2"></div></div><i></i></div>
    <p class="nc-result" role="status"></p>
    <div class="nc-bags"></div>
    <p class="nc-note"></p>
    <div class="nc-row"><button type="button" class="nc-go" data-weigh>Weigh</button><button type="button" data-take>Take a bag</button></div>
    <ol class="nc-log"></ol>`;
  const find = selector => body.querySelector(selector);
  let taking = false;
  let act;
  const bags = Array.from({ length: 9 }, (_, n) => {
    const bag = document.createElement('button');
    bag.type = 'button';
    bag.innerHTML = `${icon('bag')}<b>${n + 1}</b><small></small>`;
    bag.addEventListener('click', () => send(taking ? { kind: 'take', n } : { kind: 'put', n, pan: (act.put[n] + 1) % 3 }));
    find('.nc-bags').append(bag);
    return bag;
  });
  find('[data-weigh]').addEventListener('click', () => send({ kind: 'weigh' }));
  find('[data-take]').addEventListener('click', () => { taking = !taking; paint(); });
  const list = numbers => numbers.map(n => n + 1).join(', ');
  function paint() {
    const { put, log, quiet, gone, full } = act;
    bags.forEach((bag, n) => {
      bag.dataset.pan = put[n];
      bag.disabled = gone.includes(n);
      bag.querySelector('small').textContent = gone.includes(n) ? 'taken' : ['', 'left', 'right'][put[n]];
      bag.setAttribute('aria-label', `Bag ${n + 1}${put[n] ? `, on the ${['', 'left', 'right'][put[n]]} pan` : ''}`);
    });
    const pans = [1, 2].map(pan => put.flatMap((value, n) => (value === pan ? [n] : [])));
    body.querySelectorAll('[data-pan].nc-pan, .nc-beam > div').forEach((pan, n) => { pan.textContent = list(pans[n]) || (n ? 'right' : 'left'); });
    const last = log.at(-1);
    const same = last && list(last.left) === list(pans[0]) && list(last.right) === list(pans[1]);
    find('.nc-beam').style.rotate = `${same ? last.tilt * 9 : 0}deg`;
    find('.nc-result').textContent = same ? (last.tilt ? `The ${last.tilt > 0 ? 'right' : 'left'} side is heavier` : 'Both sides are the same') : 'Tap a bag to move it: left, right, off';
    find('.nc-note').textContent = taking ? (full ? 'Your hands are full. Put down what you’re carrying first.' : 'Tap the bag you want to carry to the great door.')
      : quiet ? `${quiet} quiet ${quiet === 1 ? 'weighing' : 'weighings'} left` : 'The next weighing will screech and bring the captain!';
    find('.nc-note').toggleAttribute('data-warn', !taking && !quiet);
    find('.nc-bags').toggleAttribute('data-taking', taking);
    find('[data-weigh]').disabled = taking || !pans[0].length || !pans[1].length;
    find('[data-take]').textContent = taking ? 'Back to weighing' : 'Take a bag';
    find('.nc-log').replaceChildren(...log.map(entry => {
      const item = document.createElement('li');
      item.textContent = `${list(entry.left)}  ${entry.tilt > 0 ? 'lighter than' : entry.tilt < 0 ? 'heavier than' : 'same as'}  ${list(entry.right)}`;
      return item;
    }));
  }
  return { update(next) { act = next; paint(); } };
}

const scrollPicture = ([ribbon, seal, end]) => `<svg viewBox="0 0 70 84" aria-hidden="true">
  <rect x="14" y="12" width="42" height="60" fill="#f4e7ce" stroke="#5d3b26" stroke-width="2"/>
  ${[5, 69].map(y => `<rect x="7" y="${y}" width="56" height="10" rx="5" fill="${end ? '#dfe6f0' : '#7a4b2b'}" stroke="#1b1a24" stroke-width="2"/>`).join('')}
  <rect x="14" y="34" width="42" height="15" fill="${RIBBONS[ribbon][1]}"/>
  <g transform="translate(20 26) scale(1.28)"><circle cx="12" cy="12" r="12" fill="#1b1a24"/><g transform="translate(4.500 4.500) scale(.62)" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${icon(SEALS[seal]).replace(/<\/?svg[^>]*>/g, '')}</g></g></svg>`;

/** Crossed-out scrolls are a private pencil mark and last while the phone stays open. */
const crossed = new Set();
function archive(body, send) {
  body.innerHTML = html`<p class="nc-lead">Which scroll opens the lock?</p><div class="nc-shelf"></div>
    <div class="nc-clues"></div><p class="nc-note"></p>
    <div class="nc-row"><button type="button" data-cross disabled>Cross out</button><button type="button" class="nc-go" data-take disabled>Take this scroll</button></div>`;
  const find = selector => body.querySelector(selector);
  let chosen = null;
  let act;
  let state;
  let drawn;
  find('[data-cross]').addEventListener('click', () => { if (!crossed.delete(chosen)) crossed.add(chosen); paint(); });
  find('[data-take]').addEventListener('click', () => send({ kind: 'take', n: chosen }));
  function paint() {
    const key = JSON.stringify(act.scrolls);
    if (drawn !== key) {
      if (drawn === undefined && crossed.key !== key) { crossed.clear(); crossed.key = key; }
      drawn = key;
      find('.nc-shelf').replaceChildren(...act.scrolls.map((scroll, n) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = scrollPicture(scroll) + `<small>${RIBBONS[scroll[0]][0]}</small>`;
        button.setAttribute('aria-label', `${RIBBONS[scroll[0]][0]} ribbon, ${SEALS[scroll[1]]} seal, ${ENDS[scroll[2]]} ends`);
        button.addEventListener('click', () => { chosen = n; paint(); });
        return button;
      }));
    }
    [...find('.nc-shelf').children].forEach((button, n) => {
      button.toggleAttribute('data-chosen', n === chosen);
      button.toggleAttribute('data-crossed', crossed.has(n));
      button.disabled = act.gone.includes(n);
    });
    const scroll = act.scrolls[chosen];
    find('.nc-note').textContent = act.full ? 'Your hands are full. Put down what you’re carrying first.'
      : scroll ? `${RIBBONS[scroll[0]][0]} ribbon, ${SEALS[scroll[1]]} seal, ${ENDS[scroll[2]]} ends` : 'Tap a scroll to look closer';
    find('[data-cross]').disabled = !scroll;
    find('[data-cross]').textContent = crossed.has(chosen) ? 'Uncross' : 'Cross out';
    find('[data-take]').disabled = !scroll || act.full;
    paintClues(find('.nc-clues'), state.clues);
  }
  return { update(next, view) { act = next; state = view; paint(); } };
}

export function paintClues(node, clues) {
  const key = clues.join('|');
  if (node.dataset.key === key) return;
  node.dataset.key = key;
  node.replaceChildren(...clues.map(clue => {
    const line = document.createElement('p');
    line.toggleAttribute('data-missing', !clue);
    line.textContent = clue ?? 'A letter still to find and read';
    return line;
  }));
}

function lamp(body, send) {
  let shown;
  return {
    update({ text }) {
      if (shown === text) return;
      shown = text;
      if (text === null) {
        body.innerHTML = html`<p class="nc-lead">The lamp shows hidden ink.</p><p class="nc-note">Find a sealed letter somewhere in the palace and bring it here.</p>`;
        return;
      }
      body.innerHTML = html`<p class="nc-lead">Hold the letter to the light. <b>Rub it with your finger.</b></p>
        <div class="nc-letter"><p></p><canvas aria-label="Rub to show the hidden writing"></canvas></div>
        <button type="button" class="nc-go" disabled>Tell everyone</button>`;
      body.querySelector('.nc-letter p').textContent = text;
      const canvas = body.querySelector('canvas');
      const done = body.querySelector('button');
      const context = canvas.getContext('2d');
      const width = canvas.width = canvas.clientWidth || 320;
      const height = canvas.height = canvas.clientHeight || 220;
      context.fillStyle = '#ead8b4';
      context.fillRect(0, 0, width, height);
      context.strokeStyle = '#d6bf94';
      for (let y = 26; y < height; y += 22) { context.beginPath(); context.moveTo(22, y); context.lineTo(width - 22, y); context.stroke(); }
      context.globalCompositeOperation = 'destination-out';
      // The writing sits in the middle band. Uncovering most of it is enough.
      const cells = new Set();
      const rub = event => {
        if (event.type === 'pointermove' && !event.buttons) return;
        const box = canvas.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width * width;
        const y = (event.clientY - box.top) / box.height * height;
        const glow = context.createRadialGradient(x, y, 8, x, y, 40);
        glow.addColorStop(0, '#000');
        glow.addColorStop(1, '#0000');
        context.fillStyle = glow;
        context.fillRect(x - 40, y - 40, 80, 80);
        const column = Math.floor(x / width * 8);
        const row = Math.floor((y / height - 0.25) * 6);
        for (const [c, r] of [[column, row], [column - 1, row], [column + 1, row]]) if (c > 0 && c < 7 && r >= 0 && r < 3) cells.add(c * 3 + r);
        if (cells.size >= 11) { done.disabled = false; canvas.style.opacity = 0; }
      };
      canvas.addEventListener('pointerdown', event => { canvas.setPointerCapture(event.pointerId); rub(event); });
      canvas.addEventListener('pointermove', rub);
      done.addEventListener('click', () => send({ kind: 'read' }));
    },
  };
}

function rack(body, send) {
  body.innerHTML = html`<p class="nc-lead"></p><div class="nc-tiles"></div><p class="nc-note">Tap two tiles to swap them</p>
    <div class="nc-carved"><h3></h3></div>
    <p class="nc-result" role="status"></p><button type="button" class="nc-go">Pull the handle</button>
    <p class="nc-note" data-warn>The handle checks both racks. If either is wrong, the captain will hear it.</p>`;
  const find = selector => body.querySelector(selector);
  let chosen = null;
  let act;
  const tiles = [0, 1, 2, 3].map(place => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.addEventListener('click', () => {
      if (chosen === null) chosen = place;
      else { if (chosen !== place) send({ kind: 'swap', a: chosen, b: place }); chosen = null; }
      paint();
    });
    find('.nc-tiles').append(tile);
    return tile;
  });
  find('.nc-go').addEventListener('click', () => send({ kind: 'pull' }));
  function paint() {
    const other = 1 - act.mine;
    find('.nc-lead').innerHTML = `This is the <b>${RACKS[act.mine]}</b>. The clues for it are carved on the ${RACKS[other]}.`;
    tiles.forEach((tile, place) => {
      const name = TILES[act.tiles[place]];
      if (tile.dataset.name !== name) { tile.dataset.name = name; tile.innerHTML = `${icon(name)}<b>${name}</b>`; }
      tile.setAttribute('aria-pressed', String(chosen === place));
    });
    const carved = find('.nc-carved');
    if (carved.childElementCount === 1) {
      carved.querySelector('h3').textContent = `Carved here, about the ${RACKS[other]}:`;
      carved.append(...act.clues.map(clue => { const line = document.createElement('p'); line.textContent = clue; return line; }));
    }
    find('.nc-result').textContent = act.pulled ? `${act.pulled.map((right, n) => `The ${RACKS[n]} is ${right ? 'right' : 'wrong'}.`).join(' ')}` : '';
  }
  return { update(next) { act = next; paint(); } };
}

function door(body) {
  body.innerHTML = `<p class="nc-lead">Three locks hold this door.</p><ul class="nc-locks">${LOCKS.map(lock =>
    `<li>${icon(lock.icon)}<div><strong>${lock.name}</strong><span>${lock.how}</span></div></li>`).join('')}</ul>`;
  return { update(_, { locks }) { body.querySelectorAll('li').forEach((item, n) => item.toggleAttribute('data-done', Boolean(locks[n]))); } };
}

export const ACTIVITIES = { scales, archive, lamp, rack, door };
export const TITLES = { scales: 'The scales', archive: 'The scrolls', lamp: 'The lamp', rack: 'The tile racks', door: 'The great door' };

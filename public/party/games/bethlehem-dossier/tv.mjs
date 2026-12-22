import { LOOKS } from '../../looks.mjs';
import { LOST, PAGES, PARTS, STATION_NAMES, STORY, WON, alarmLine, clockText, goalLine } from './copy.mjs';
import { icon, sign } from './icons.mjs';
import { mountTvDial } from './instruments.mjs';
import { bindAudio, setCue } from './music.mjs';
import { createStage } from './stage.mjs';
import { createTags } from './tags.mjs';
import { mountTvHeave, mountTvPress } from './together.mjs';
import { mapOf } from './town-map.mjs';

/** Where a name hangs when its place is not against the back wall. */
const HANGERS = { dial: [0.6, 2.9], abacus: [23.3, 4.4], scales: [5, 10.5], gate: [7.9, 8.1], road: [2.1, 13.2], press: [14.9, 8.5], pull: [14.9, 8.5], mosaic: [8.5, 4.6], rim: [11.4, 15], kiln: [19.35, 10.7] };
/** Which of the Dossier's own sounds plays for each piece of news. */
const EFFECTS = {
  take: 'slide', drop: 'detent', weigh: 'balance', clue: 'pin', lock: 'beacon', noise: 'error', boots: 'twist',
  caught: 'stamp', open: 'victory', out: 'pin', hammer: 'stamp', fit: 'stamp', turn: 'detent', print: 'victory', wrong: 'error', wake: 'twist', beat: 'stamp',
  ring: 'beacon', douse: 'slide', relight: 'error', light: 'error',
};

/** The music for this moment. */
function cueOf({ stage, part, won, open, boots, captain, herod }, ending) {
  if (stage === 'intro') return 'lobby';
  // The family is safe before everyone has run after them.
  if (won && stage !== 'play') return 'dawn';
  if (ending) return 'twist';
  if (stage === 'print') return 'silent';
  if (open) return 'escape';
  if (boots || captain || ['stir', 'awake'].includes(herod)) return 'twist';
  return [null, 'ledgers', 'warroom', 'crossing'][part];
}

export function mountTv(canvas, { sound }) {
  const document = canvas.ownerDocument;
  const root = document.createElement('div');
  root.className = 'nc-tv';
  root.innerHTML = `${['dossier', 'instruments', 'together', 'order'].map(name => `<link rel="stylesheet" href="${new URL(`./${name}.css`, import.meta.url).href}">`).join('')}
    <div class="nc-tags"></div>
    <section class="nc-goal"><h2></h2><p></p><ul></ul><div class="nc-signs" role="img" hidden></div></section>
    <section class="nc-dawn"><div>${icon('moon')}<div class="nc-track"><i></i></div>${icon('sun')}</div><strong></strong></section>
    <section class="nc-found"><h3>One scroll holds a key</h3><ol></ol></section>
    <div class="nc-overlay"></div>
    <p class="nc-boots" role="status" hidden>${icon('boots')}<span></span></p>
    <p class="nc-news" role="status" hidden></p>
    <p class="nc-title" role="status" hidden></p>
    <section class="nc-comic" hidden><img alt=""><div><h2></h2><p></p><small></small></div></section>`;
  canvas.after(root);
  canvas.classList.add('nc-canvas');
  const find = selector => root.querySelector(selector);
  const tags = createTags(find('.nc-tags'));
  const stage = createStage(canvas);
  const over = find('.nc-overlay');
  const dial = mountTvDial(over);
  const printer = mountTvPress(over);
  const heave = mountTvHeave(over);
  const releaseAudio = bindAudio(sound, 'host');
  const comic = find('.nc-comic');
  const media = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  // Load every page up front so the story never opens on a blank picture.
  for (const { image } of [...STORY, ...Object.values(PAGES), WON, LOST]) if (image) new Image().src = image;
  let scene = null;
  let ending = false;
  let news = 0;
  let newsUntil = 0;
  let cue;
  let last = performance.now();
  let frame;
  let reduced = false;

  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  function show(page, title, hint) {
    comic.hidden = !page;
    if (!page) return;
    const image = comic.querySelector('img');
    image.hidden = !page.image;
    if (page.image && image.getAttribute('src') !== page.image) image.src = page.image;
    text(comic.querySelector('h2'), title ?? '');
    comic.querySelector('h2').hidden = !title;
    text(comic.querySelector('p'), page.text);
    text(comic.querySelector('small'), hint);
  }

  function push(view) {
    const next = view.scene;
    if (!next) return;
    scene = next;
    ending = next.stage === 'end' || view.phase === 'results';
    show(next.stage === 'intro' ? STORY[next.card] : next.stage === 'story' ? PAGES[next.page] : ending ? (next.won ? { ...WON, text: next.quiet ? '' : WON.text } : LOST) : null,
      ending ? (next.won ? WON : LOST).title : null, ['intro', 'story'].includes(next.stage) ? 'Press the button on any phone to turn the page' : '');
    const nextCue = cueOf(next, ending);
    if (nextCue !== cue) { cue = nextCue; setCue(cue, 0, 'well'); }
    root.toggleAttribute('data-open', Boolean(next.open));
    text(find('.nc-goal h2'), PARTS[next.part].goal);
    text(find('.nc-goal p'), goalLine(next));
    text(find('.nc-title'), PARTS[next.part].title);
    find('.nc-title').hidden = !next.title || next.stage !== 'play';
    const [got, need] = next.phase === 'keys' ? next.keys : next.phase === 'study' ? next.great : [0, 0];
    const holes = find('.nc-goal ul');
    if (holes.dataset.key !== `${got}/${need}`) {
      holes.dataset.key = `${got}/${need}`;
      holes.setAttribute('aria-label', `${got} of ${need} keys`);
      holes.innerHTML = Array.from({ length: need }, (_, n) => `<li${n < got ? ' data-done' : ''}>${icon('key')}</li>`).join('');
    }
    const signs = next.box?.signs;
    const row = find('.nc-signs');
    row.hidden = !signs;
    if (signs && row.dataset.key !== String(signs)) {
      row.dataset.key = signs;
      row.setAttribute('aria-label', `Signs on the box, small to large: ${signs.join(', ')}`);
      row.innerHTML = signs.map((name, n) => `<span style="--n:${n}">${sign(name)}</span>`).join('');
    }
    find('.nc-track i').style.left = `${100 * (1 - next.left / next.night)}%`;
    text(find('.nc-dawn strong'), next.open ? `${next.escape} seconds to get out` : `${clockText(next.left)} until dawn`);
    find('.nc-dawn').toggleAttribute('data-late', next.open || next.left <= 90);
    const clues = (next.clues ?? []).filter(Boolean);
    const list = find('.nc-found ol');
    if (list.childElementCount !== clues.length) {
      list.replaceChildren(...clues.map(clue => { const item = document.createElement('li'); item.textContent = clue; return item; }));
    }
    find('.nc-found').hidden = !clues.length || next.phase !== 'keys' || next.jobs.scroll;
    const alarm = find('.nc-boots');
    alarm.hidden = next.stage !== 'play' || !(next.boots || next.captain);
    alarm.toggleAttribute('data-near', next.boots);
    text(alarm.querySelector('span'), alarmLine(next));
    if (next.news.n !== news) {
      news = next.news.n;
      if (EFFECTS[next.news.kind]) sound.effect(EFFECTS[next.news.kind]);
      if (next.news.text) {
        text(find('.nc-news'), next.news.text);
        find('.nc-news').dataset.kind = next.news.kind;
        newsUntil = performance.now() + 4200;
      }
    }
  }

  function drawFrame(now) {
    frame = requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!scene || ending || scene.stage !== 'play') return;
    stage.draw({ ...scene, clerks: scene.players, wake: Number(scene.herod === 'awake') }, seconds);
    dial.update(scene.printing || scene.heave ? null : scene.star, seconds);
    printer.update(scene.printing, seconds);
    heave.update(scene.heave, seconds);
    find('.nc-news').hidden = now > newsUntil;
    tags.begin();
    for (const { id, x, z } of mapOf(scene.part).stations) {
      if (!STATION_NAMES[id] || !scene.places.includes(id)) continue;
      // Whoever is using it wears its badge instead.
      if (scene.players.some(player => player.b && Math.hypot(player.x - x, player.z - z) < 0.6)) continue;
      const [left, back] = HANGERS[id] ?? [x, 0.4];
      tags.place(id, stage.project(left, back, id === 'archive' ? 2.9 : 2.1), id, 'nc-place', node => { node.textContent = STATION_NAMES[id]; });
    }
    for (const player of scene.players) {
      const shown = stage.clerkAt(player.look);
      if (!shown) continue;
      tags.place(player.id, stage.project(shown.x, shown.z, 1.95), `${player.b}${player.i}`, 'nc-clerk', node => {
        node.style.setProperty('--look', LOOKS[player.look].colour);
        node.innerHTML = player.b ? `<i data-badge="${player.b}">${icon(player.b)}</i>` : '';
        const name = document.createElement('b');
        name.textContent = player.name;
        node.append(name);
      });
    }
    tags.end();
  }
  frame = requestAnimationFrame(drawFrame);

  return {
    push,
    resize({ width, height, safe }) {
      stage.resize(width, height, Math.min(2, document.defaultView.devicePixelRatio || 1));
      root.style.setProperty('--nc-side', `${safe.x}px`);
      root.style.setProperty('--nc-bottom', `${height - safe.height}px`);
    },
    setReducedMotion(value) { reduced = value || media.matches; stage.setStill(reduced); root.toggleAttribute('data-still', reduced); },
    dispose() {
      cancelAnimationFrame(frame);
      releaseAudio();
      for (const part of [dial, printer, heave]) part.dispose();
      sound.setScore('sofa-kingdoms');
      sound.setContext({ role: 'host', view: 'lobby' });
      stage.dispose();
      root.remove();
    },
  };
}

/** Everyone wins or loses together, so each clerk gets a line instead of a rank. */
export function describeClerk(playerId, view) {
  const deeds = view.scene?.deeds.find(({ id }) => id === playerId);
  if (!deeds) return '';
  const { clues, keys, caught, lambs, torches, rings, led } = deeds;
  if (led) return 'Led the family out';
  if (lambs) return lambs > 1 ? `Carried ${lambs} lambs` : 'Carried a lamb';
  if (torches) return torches > 1 ? `Put out ${torches} torches` : 'Put out a torch';
  if (rings) return rings > 1 ? `Rang the bell ${rings} times` : 'Rang the bell';
  if (keys) return keys > 1 ? `Won ${keys} keys` : 'Won a key';
  if (clues) return clues > 1 ? `Read ${clues} hidden letters` : 'Read a hidden letter';
  if (!caught) return 'Never caught';
  return caught > 2 ? `Caught ${caught} times. The captain’s favourite` : `Caught ${caught === 1 ? 'once' : 'twice'}`;
}

export const resultSummary = view => (view.scene?.won
  ? { label: `They got away with ${clockText(view.scene.left)} to spare.`, colour: '#ffd477' }
  : { label: 'Dawn came too soon.', colour: '#ff9b80' });
export const playHint = 'You’re Herod’s best clerks, and he wants a report tonight. Search the palace together. When the captain comes, look busy at a desk.';

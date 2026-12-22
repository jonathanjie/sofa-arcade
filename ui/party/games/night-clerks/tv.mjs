import { LOOKS } from '../../looks.mjs';
import { ESCAPE_GOAL, GOAL, LOCKS, LOST, STATION_NAMES, STORY, WON, clockText } from './copy.mjs';
import { icon } from './icons.mjs';
import { bindAudio, setCue } from './music.mjs';
import { createStage } from './stage.mjs';
import { createTags } from './tags.mjs';
import { STATIONS } from './world.mjs';

const named = STATIONS.filter(({ id }) => STATION_NAMES[id]);
/** Which of the Dossier's own sounds plays for each piece of news. */
const EFFECTS = {
  take: 'slide', drop: 'detent', weigh: 'balance', clue: 'pin', lock: 'beacon', noise: 'error', boots: 'twist',
  caught: 'stamp', open: 'victory', out: 'pin', won: 'victory',
};

export function mountTv(canvas, { sound }) {
  const document = canvas.ownerDocument;
  const root = document.createElement('div');
  root.className = 'nc-tv';
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./night-clerks.css', import.meta.url).href}">
    <div class="nc-tags"></div>
    <section class="nc-goal"><h2></h2><ul>${LOCKS.map(lock => `<li>${icon(lock.icon)}<div><strong>${lock.name}</strong><span>${lock.need}</span></div></li>`).join('')}</ul></section>
    <section class="nc-dawn"><div>${icon('moon')}<div class="nc-track"><i></i></div>${icon('sun')}</div><strong></strong></section>
    <section class="nc-found"><h3>What the letters say about the scroll</h3><ol></ol></section>
    <p class="nc-boots" role="status" hidden>${icon('boots')}<span></span></p>
    <p class="nc-news" role="status" hidden></p>
    <section class="nc-comic" hidden><img alt=""><div><h2></h2><p></p><small></small></div></section>`;
  canvas.after(root);
  canvas.classList.add('nc-canvas');
  const find = selector => root.querySelector(selector);
  const tags = createTags(find('.nc-tags'));
  const stage = createStage(canvas);
  const releaseAudio = bindAudio(sound, 'host');
  const comic = find('.nc-comic');
  const media = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  // Load every page up front so the story never opens on a blank picture.
  for (const { image } of [...STORY, WON, LOST]) new Image().src = image;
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
    if (image.getAttribute('src') !== page.image) image.src = page.image;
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
    show(next.stage === 'intro' ? STORY[next.card] : ending ? (next.won ? WON : LOST) : null,
      ending ? (next.won ? WON : LOST).title : null, next.stage === 'intro' ? 'Press the button on any phone to turn the page' : '');
    const nextCue = next.stage === 'intro' ? 'lobby' : ending ? (next.won ? 'dawn' : 'twist') : next.open ? 'escape' : next.boots || next.captain ? 'twist' : 'warroom';
    if (nextCue !== cue) { cue = nextCue; setCue(cue); }
    root.toggleAttribute('data-open', Boolean(next.open));
    text(find('.nc-goal h2'), next.open ? ESCAPE_GOAL : GOAL);
    find('.nc-goal ul').querySelectorAll('li').forEach((item, n) => item.toggleAttribute('data-done', Boolean(next.locks[n])));
    find('.nc-track i').style.left = `${100 * (1 - next.left / next.night)}%`;
    text(find('.nc-dawn strong'), next.open ? `${next.escape} seconds to get out` : `${clockText(next.left)} until dawn`);
    find('.nc-dawn').toggleAttribute('data-late', next.open || next.left <= 90);
    const clues = next.clues.filter(Boolean);
    const list = find('.nc-found ol');
    if (list.childElementCount !== clues.length) {
      list.replaceChildren(...clues.map(clue => { const item = document.createElement('li'); item.textContent = clue; return item; }));
    }
    find('.nc-found').hidden = !clues.length || Boolean(next.locks[1]);
    const alarm = find('.nc-boots');
    alarm.hidden = next.stage !== 'play' || !(next.boots || next.captain);
    alarm.toggleAttribute('data-near', next.boots);
    text(alarm.querySelector('span'), next.open ? 'The captain is coming. Run!' : next.boots ? 'Boots! The captain is coming. Get to a desk!' : 'If he sees you away from a desk, you’re caught');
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
    if (!scene || ending || scene.stage === 'intro') return;
    stage.draw({ clerks: scene.players, items: scene.items, captain: scene.captain, locks: scene.locks, open: scene.open, lit: scene.lit }, seconds);
    find('.nc-news').hidden = now > newsUntil;
    tags.begin();
    for (const { id, kind, x, z } of named) {
      const inUse = scene.players.some(player => player.b && Math.hypot(player.x - x, player.z - z) < 0.6);
      if (inUse || scene.open || (kind === 'scales' && scene.locks[0]) || (kind === 'archive' && scene.locks[1]) || (kind === 'rack' && scene.locks[2]) || (kind === 'lamp' && scene.clues.every(Boolean))) continue;
      const wall = { rackA: [23.3, 4.4], scales: [5, 10.5], rackB: [17.5, 8.5] }[id] ?? [x, 0.4];
      tags.place(id, stage.project(wall[0], wall[1], id === 'archive' ? 2.9 : 2.1), id, 'nc-place', node => { node.textContent = STATION_NAMES[id]; });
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
  const { clues, locks, caught } = deeds;
  if (locks) return locks > 1 ? `Opened ${locks} locks` : 'Opened a lock';
  if (clues) return clues > 1 ? `Read ${clues} hidden letters` : 'Read a hidden letter';
  if (!caught) return 'Never caught';
  return caught > 2 ? `Caught ${caught} times. The captain’s favourite` : `Caught ${caught === 1 ? 'once' : 'twice'}`;
}

export const resultSummary = view => (view.scene?.won
  ? { label: `You got out with ${clockText(view.scene.left)} to spare.`, colour: '#ffd477' }
  : { label: 'Dawn came before the great door opened.', colour: '#ff9b80' });
export const playHint = 'You’re Herod’s clerks, and you’re helping the family escape. Walk around the palace on your phone. Work together to open three locks. When the captain comes, look busy at a desk.';

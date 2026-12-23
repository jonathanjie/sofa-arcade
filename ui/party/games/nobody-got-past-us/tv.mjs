/** The TV: the whole place, everyone's name, one goal, and the story. It never shows a clue, because the host never sends it one. */
import { LOOKS } from '../../looks.mjs';
import { icon, paintMarks } from '../bethlehem-dossier/icons.mjs';
import { bindAudio, setCue } from '../bethlehem-dossier/music.mjs';
import { mountPages } from '../bethlehem-dossier/pages.mjs';
import { createTags } from '../bethlehem-dossier/tags.mjs';
import { AFTER_PEACE, LAST_PAGES, LOCK_NAMES, PAGES, PARTS, TALK, clockText, goalLine, lockShown, momentLines, placeName } from './copy.mjs';
import { createHouseSound } from './house-sound.mjs';
import { mapOf } from './maps.mjs';
import { lockMarks, markFor } from './marks.mjs';
import { createScenes } from './scenes.mjs';
import { SWING_MS, chime, knock } from './sounds.mjs';
import { ENDING_AT, QUAKE_AT } from './timeline.mjs';

/** Which of the arcade's sounds plays for each piece of news. */
const EFFECTS = {
  silver: 'detent', spill: 'balance', take: 'slide', drop: 'detent', print: 'stamp', wrong: 'error', fit: 'stamp', light: 'slide', wind: 'slide', blown: 'error', ring: 'beacon', clank: 'error', help: 'pin', shut: 'beacon',
  watch: 'twist', alarm: 'error', found: 'twist', low: 'twist', creak: 'twist', done: 'pin', slip: 'error', last: 'twist', clink: 'detent', allbells: 'beacon', quake: 'stamp', friend: 'pin', patrol: 'error', clear: 'pin',
  ready: 'stamp', counted: 'pin', bolted: 'stamp', unlock: 'slide', out: 'pin', call: 'twist',
};
const NEWS_MS = 4_200;
const BELL_MS = 2_600;

/** The music for this moment. */
function cueOf({ stage, page, part, phase, t }) {
  if (stage === 'quake') return t < QUAKE_AT.shake ? 'twist' : 'silent';
  // The house and the ending make their own sound, without a tune.
  if (stage === 'ending' || (stage === 'play' && part === 3 && phase !== 'home')) return 'silent';
  if (stage === 'past' || AFTER_PEACE.includes(page) || LAST_PAGES.includes(page) || phase === 'home') return 'dawn';
  if (stage === 'story' || stage === 'job') return page === 'seal' ? 'silent' : 'lobby';
  if (phase === 'last') return 'silent';
  return 'warroom';
}

export function mountTv(canvas, { sound, input }) {
  const document = canvas.ownerDocument;
  const root = document.createElement('div');
  root.className = 'nc-tv gp-tv';
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./past.css', import.meta.url).href}">
    <div class="gp-scene"></div><div class="nc-tags"></div>
    <section class="nc-goal"><h2></h2><ul></ul></section>
    <section class="nc-clock">${icon('moon')}<strong></strong></section>
    <p class="gp-ringing" role="status" hidden><b>${icon('bell')}</b><span>A bell is ringing. Whose?</span></p>
    <p class="nc-news" role="status" hidden></p>
    <p class="gp-talk" role="status" hidden><b></b><span></span><cite></cite></p>
    <p class="nc-title" role="status" hidden></p>
    <section class="gp-moment" role="status" hidden></section>
    <section class="nc-comic" hidden><img alt=""><div><p data-text></p><div data-lines></div><blockquote><q></q><q data-also></q><cite></cite></blockquote><div data-columns></div><small></small></div></section>`;
  canvas.after(root);
  const find = selector => root.querySelector(selector);
  const tags = createTags(find('.nc-tags'));
  const scenes = createScenes(find('.gp-scene'), {});
  const pages = mountPages(root, { input });
  const releaseAudio = bindAudio(sound, 'host');
  const house = createHouseSound(sound);
  const comic = find('.nc-comic');
  const media = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  // Load every page up front, so the story never opens on a blank picture.
  for (const { image } of Object.values(PAGES)) if (image) new Image().src = image;
  let scene = null;
  let news = 0;
  let newsUntil = 0;
  let knocked = null;
  let bellAt = 0;
  let cue;
  let last = performance.now();
  let frame;
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const node = (name, words) => Object.assign(document.createElement(name), { textContent: words });

  function show(id) {
    const page = PAGES[id];
    comic.hidden = !page;
    if (!page || comic.dataset.shown === id) return;
    comic.dataset.shown = id;
    const image = comic.querySelector('img');
    image.hidden = !page.image;
    if (page.image) image.src = page.image;
    comic.toggleAttribute('data-verse', Boolean(page.verse));
    comic.toggleAttribute('data-plain', !page.image);
    const put = (selector, words = '') => { const at = comic.querySelector(selector); text(at, words); at.hidden = !words; };
    put('[data-text]', page.text);
    put('q', page.verse);
    put('[data-also]', page.also);
    put('cite', page.from);
    put('small', page.small);
    comic.querySelector('blockquote').hidden = !page.verse && !page.from;
    comic.querySelector('[data-lines]').replaceChildren(...(page.lines ?? []).map(([who, words]) => { const line = node('p', words); line.prepend(node('b', who)); return line; }));
    comic.querySelector('[data-columns]').replaceChildren(...(page.columns ?? []).map(([title, lines]) => { const column = document.createElement('section'); const list = document.createElement('ul'); list.append(...lines.map(line => node('li', line))); column.append(node('h3', title), list); return column; }));
  }

  /** Each tap once, on time, as the host's clock passes it. */
  function playKnock(next) {
    const key = next && `${next.round}`;
    if (key === knocked) return;
    knocked = key;
    if (next) for (const at of next.taps.flat()) if (at >= next.t) knock((at - next.t) / 1000);
  }

  function push(view) {
    const next = view.scene;
    if (!next) return;
    scene = next;
    const playing = next.stage === 'play';
    root.dataset.stage = next.stage;
    root.dataset.part = next.part;
    root.toggleAttribute('data-last', Boolean(next.last));
    const results = view.phase === 'results';
    show(next.stage === 'story' ? next.page : null);
    pages.update((next.stage === 'story' || next.job?.t === null) && !results ? next.turn : null, next.last);
    // The host ignores a skip on these pages, so there is no button for it.
    if (next.fixed || next.stage === 'job') find('[data-skip]').hidden = true;
    if (next.stage === 'job') text(find('.nc-pages [data-next]'), 'Everyone takes it');
    const nextCue = cueOf(next);
    if (nextCue !== cue) { cue = nextCue; setCue(cue, 0, 'well'); }
    text(find('.nc-goal h2'), goalLine(next));
    find('.nc-goal').hidden = !playing && next.stage !== 'job';
    find('.nc-goal ul').hidden = !playing;
    paintMarks(find('.nc-goal ul'), lockMarks(next));
    text(find('.nc-clock strong'), clockText(next.time));
    find('.nc-clock').hidden = !playing;
    text(find('.nc-title'), PARTS[next.part].title);
    find('.nc-title').hidden = !next.title;
    const talk = playing && TALK[next.talk];
    find('.gp-talk').hidden = !talk;
    if (talk) { text(find('.gp-talk b'), talk[0]); text(find('.gp-talk span'), talk[1]); text(find('.gp-talk cite'), talk[2] ?? ''); }
    const shut = lockShown(next);
    const lines = next.stage === 'job' ? [next.job.t === null ? `${next.job.taken} of ${next.job.of} took the job.` : 'Thirty pieces of silver each.'] : shut ? [`${LOCK_NAMES[shut]}. Shut.`, next.names[shut].map(({ name }) => name).join(', ')] : momentLines(next);
    const moment = find('.gp-moment');
    moment.hidden = !lines.length;
    moment.toggleAttribute('data-low', Boolean(shut));
    if (moment.dataset.key !== lines.join()) { moment.dataset.key = lines.join(); moment.replaceChildren(...lines.map(line => node('p', line))); }
    const housed = house.update(next);
    playKnock(playing ? next.knock : null);
    find('.gp-ringing').hidden = !next.rings?.length || !playing;
    if (next.rings?.length && playing && performance.now() - bellAt > BELL_MS) {
      bellAt = performance.now();
      next.rings.forEach((note, n) => document.defaultView.setTimeout(() => chime(note), n * 900));
      // One bell for each trouble, swinging at the speed of its note.
      const bells = find('.gp-ringing b');
      if (bells.dataset.rings !== next.rings.join()) { bells.dataset.rings = next.rings.join(); bells.innerHTML = next.rings.map(note => `<i style="--swing:${SWING_MS[note]}ms">${icon('bell')}</i>`).join(''); }
    }
    if (next.news.n !== news) {
      news = next.news.n;
      if (EFFECTS[next.news.kind] && !housed) sound.effect(EFFECTS[next.news.kind]);
      if (next.news.text) { text(find('.nc-news'), next.news.text); newsUntil = performance.now() + NEWS_MS; }
    }
  }

  function drawFrame(now) {
    frame = requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!scene) return;
    const { stage } = scene;
    find('.nc-news').hidden = now > newsUntil || stage !== 'play';
    if (stage === 'story') { tags.begin(); tags.end(); return; }
    const people = scene.players.filter(({ out }) => !out);
    if (!scenes.draw({ ...scene, people }, seconds)) return;
    tags.begin();
    if (stage === 'play') for (const { id, x, z } of mapOf(scene.part, scene.room).stations) {
      if (!scene.places.includes(id) || !placeName(id) || people.some(({ b, x: px, z: pz }) => b && Math.hypot(px - x, pz - z) < 0.8)) continue;
      tags.place(id, scenes.project(x, z, 2.1), placeName(id), 'nc-place', at => { at.textContent = placeName(id); }, true);
    }
    // Names step back for the last seconds, so the room is one crowd.
    if (stage !== 'ending' || scene.t < ENDING_AT.here) for (const player of people) {
      const shown = scenes.clerkAt(player.look);
      if (!shown) continue;
      tags.place(player.id, scenes.project(shown.x, shown.z, 1.95), `${player.b}${player.i}${player.idle}`, 'nc-clerk', at => {
        at.style.setProperty('--look', LOOKS[player.look].colour);
        at.toggleAttribute('data-idle', Boolean(player.idle));
        at.innerHTML = player.b ? `<i>${markFor(player.b)}</i>` : '';
        const name = document.createElement('b');
        if (player.i) name.innerHTML = markFor(player.i);
        name.append(player.name);
        at.append(name);
      });
    }
    tags.end();
  }
  frame = requestAnimationFrame(drawFrame);

  return {
    push,
    resize({ width, height, safe }) {
      scenes.resize(width, height, Math.min(2, document.defaultView.devicePixelRatio || 1));
      root.style.setProperty('--nc-side', `${safe.x}px`);
      root.style.setProperty('--nc-bottom', `${height - safe.height}px`);
    },
    setReducedMotion(value) { const still = value || media.matches; scenes.setStill(still); root.toggleAttribute('data-still', still); },
    dispose() {
      cancelAnimationFrame(frame);
      releaseAudio();
      house.dispose();
      pages.dispose();
      sound.setScore('sofa-kingdoms');
      sound.setContext({ role: 'host', view: 'lobby' });
      scenes.dispose();
      root.remove();
    },
  };
}

export const resultSummary = view => {
  const { won, times } = view.scene ?? {};
  return { label: won ? `Garden ${clockText(times[0])} · House ${clockText(times[1])}` : 'That is all for tonight. Finish the story another time.', colour: '#ffd477' };
};
/** Everyone plays together, so nobody gets a rank. */
export const describeResult = (playerId, view) => {
  const shut = Object.entries(view.scene?.names ?? {}).filter(([, by]) => by.some(({ look }) => look === view.scene.players.find(({ id }) => id === playerId)?.look)).map(([lock]) => LOCK_NAMES[lock]);
  return shut.length ? `Shut: ${shut.join(', ')}` : '';
};
export const playHint = 'Jesus is dead and buried. You are hired to guard his tomb. Shut every way in.';

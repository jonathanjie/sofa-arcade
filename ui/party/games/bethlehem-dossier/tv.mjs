import { LOOKS } from '../../looks.mjs';
import { LOST, PAGES, PARTS, PRINT_AT, STATION_NAMES, STORY, alarmLine, awaited, clockText, goalLine, marksOf, storyPage, timesText } from './copy.mjs';
import { mountStoryAir } from '../../kit/story-air.mjs';
import { mountFoley } from './foley.mjs';
import { icon, paintMarks, sign } from './icons.mjs';
import { mountTvDial } from './instruments.mjs';
import { bindAudio, setCue } from './music.mjs';
import { factCards, mountTvOrder, orderView, paintOrder } from './order.mjs';
import { mountPages } from './pages.mjs';
import { createStage } from './stage.mjs';
import { createTags } from './tags.mjs';
import { mountTvHeave, mountTvPress } from './together.mjs';
import { EGYPT_ROAD, STREETS, mapOf } from './town-map.mjs';

/** Where a name hangs when its place is not against the back wall, and how high. */
const HANGERS = { dial: [0.6, 2.9], abacus: [23.3, 4.4], scales: [5, 10.5], gate: [7.9, 8.1], road: [2.1, 13.2, 1.5], press: [14.9, 8.5], pull: [14.9, 8.5], mosaic: [13.1, 6.2, -0.5], archive: [5.5, 0.4, 2.9], rim: [11.4, 15], kiln: [19.35, 10.7] };
/** The room has to be drawing again before Herod's order slides off the press. */
const PRINTED = PRINT_AT.gone - 1_000;
/** A page is on the screen after this many frames. */
const READY_FRAMES = 3;
/** Which of the Dossier's own sounds plays for each piece of news. */
const EFFECTS = {
  take: 'slide', drop: 'detent', weigh: 'balance', clue: 'pin', lock: 'beacon', noise: 'error', boots: 'twist',
  caught: 'stamp', open: 'victory', out: 'pin', fit: 'stamp', turn: 'detent', print: 'victory', wrong: 'error', wake: 'twist', beat: 'stamp',
  ring: 'beacon', bell: 'twist', douse: 'slide', relight: 'error', light: 'error',
};

/** The music for this moment. */
function cueOf({ stage, page, part, won, title, open, boots, captain, herod }, ending) {
  if (stage === 'intro') return 'lobby';
  if (stage === 'end' && (page === 'safe' || page === 'king')) return 'silent';
  // The family is safe before everyone has run after them.
  if ((won && stage !== 'play') || ending) return 'dawn';
  if (stage === 'print') return 'silent';
  if (stage === 'story' && PAGES[page].cue) return PAGES[page].cue;
  if (stage === 'play' && part === 3 && title) return 'silent';
  if (open) return 'escape';
  if (boots || captain || ['stir', 'awake'].includes(herod)) return 'twist';
  return [null, 'ledgers', 'warroom', 'crossing'][part];
}

// The single messenger is a distant glint of the sound of the whole host.
// Reserve footsteps for the story so they cannot signal a live patrol.
const air = {
  turn: ['watch', .37, .88], study: ['watch', .25, .78], awake: ['watch', .44, 1.08],
  road: ['dawn', .065, .72], angel: ['hosts', .09, .75], army: ['hosts', .34, 1],
  dream: ['hosts', .12, .75], egypt: ['dawn', .10, .90], risen: ['dawn', .16, 1],
};

export function mountTv(canvas, { sound, input }) {
  const document = canvas.ownerDocument;
  const root = document.createElement('div');
  root.className = 'nc-tv';
  root.innerHTML = `${['dossier', 'instruments', 'together', 'order'].map(name => `<link rel="stylesheet" href="${new URL(`./${name}.css`, import.meta.url).href}">`).join('')}
    <div class="nc-tags"></div>
    <section class="nc-goal"><h2></h2><p></p><ul></ul><div class="nc-signs" role="img" hidden></div></section>
    <section class="nc-clock">${icon('moon')}<strong></strong></section>
    <section class="nc-found"><h3>One scroll holds a key</h3><ol></ol></section>
    <section class="nc-found nc-orders no-facts" aria-label="Herod’s order" hidden></section>
    <section class="nc-found nc-facts no-facts" aria-label="What the shepherds saw" hidden></section>
    <div class="nc-overlay"></div>
    <p class="nc-boots" role="status" hidden>${icon('boots')}<span></span></p>
    <p class="nc-news" role="status" hidden></p>
    <p class="nc-title" role="status" hidden></p>
    <section class="nc-comic" hidden><img alt=""><div><h2></h2><p></p><blockquote><q></q><cite></cite></blockquote><small></small></div></section>`;
  canvas.after(root);
  canvas.classList.add('nc-canvas');
  const find = selector => root.querySelector(selector);
  const tags = createTags(find('.nc-tags'));
  const goal = find('.nc-goal');
  const stage = createStage(canvas);
  const over = find('.nc-overlay');
  const dial = mountTvDial(over);
  const printer = mountTvPress(over);
  const heave = mountTvHeave(over);
  const foley = mountFoley(sound);
  const atmosphere = mountStoryAir(sound);
  const order = mountTvOrder(over, { sound: foley, still: () => reduced });
  const pages = mountPages(root, { input });
  const releaseAudio = bindAudio(sound, 'host');
  const comic = find('.nc-comic');
  const media = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  // Load every page up front so the story never opens on a blank picture.
  for (const { image } of [...STORY, ...Object.values(PAGES), LOST]) if (image) new Image().src = image;
  let scene = null;
  let ending = false;
  let news = 0;
  let newsUntil = 0;
  let newsPart = 0;
  let cue;
  let last = performance.now();
  let frame;
  let reduced = false;
  let covered = 0;

  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  function show(page, { title = '', silent = false } = {}) {
    comic.hidden = !page;
    if (!page) return;
    const image = comic.querySelector('img');
    image.hidden = !page.image;
    if (page.image && image.getAttribute('src') !== page.image) image.src = page.image;
    const [x, y, close] = page.look ?? [50, 50, 1];
    Object.assign(image.style, { transformOrigin: `${x}% ${y}%`, transform: `scale(${close})` });
    comic.toggleAttribute('data-ember', Boolean(page.ember));
    comic.toggleAttribute('data-verse', Boolean(page.verse));
    text(comic.querySelector('h2'), title);
    comic.querySelector('h2').hidden = !title;
    text(comic.querySelector('p'), silent ? '' : page.text);
    comic.querySelector('blockquote').hidden = !page.verse;
    text(comic.querySelector('q'), page.verse ?? '');
    text(comic.querySelector('cite'), page.from ?? '');
    comic.querySelector('small').hidden = !page.note;
    text(comic.querySelector('small'), page.note ?? '');
  }

  function push(view) {
    const next = view.scene;
    if (!next) return;
    const reading = next.stage === 'story' || next.stage === 'end';
    atmosphere.update(!view.paused && reading ? air[next.page] : null);
    foley.update(next, scene, view.paused);
    scene = next;
    ending = next.stage === 'end' || view.phase === 'results';
    root.dataset.stage = next.stage;
    root.dataset.page = next.page ?? '';
    root.toggleAttribute('data-last', Boolean(next.last));
    const lost = ending && !next.won;
    show(orderView(next) ? null : lost ? LOST : next.stage === 'intro' ? STORY[next.card] : ['story', 'end'].includes(next.stage) ? storyPage(next.page, next) : null,
      { title: lost ? LOST.title : '', silent: Boolean(next.quiet) });
    pages.update(['intro', 'story', 'end'].includes(next.stage) && view.phase !== 'results' ? next.turn : null, next.last);
    const nextCue = cueOf(next, ending);
    if (nextCue !== cue) { cue = nextCue; setCue(cue, 0, 'well'); }
    root.toggleAttribute('data-open', Boolean(next.open));
    text(find('.nc-goal h2'), PARTS[next.part].goal);
    text(find('.nc-goal p'), goalLine(next));
    text(find('.nc-title'), PARTS[next.part].title);
    find('.nc-title').hidden = !next.title || next.stage !== 'play';
    paintMarks(find('.nc-goal ul'), marksOf(next));
    const signs = next.box?.signs;
    const row = find('.nc-signs');
    row.hidden = !signs;
    if (signs && row.dataset.key !== String(signs)) {
      row.dataset.key = signs;
      row.setAttribute('aria-label', `Signs on the box, small to large: ${signs.join(', ')}`);
      row.innerHTML = signs.map((name, n) => `<span style="--n:${n}">${sign(name)}</span>`).join('');
    }
    // How long they have played. Only the last run counts down.
    text(find('.nc-clock strong'), next.open ? `${next.escape} seconds to get out` : clockText(next.time));
    find('.nc-clock').toggleAttribute('data-run', Boolean(next.open));
    const clues = (next.clues ?? []).filter(Boolean);
    const list = find('.nc-found ol');
    if (list.childElementCount !== clues.length) {
      list.replaceChildren(...clues.map(clue => { const item = document.createElement('li'); item.textContent = clue; return item; }));
    }
    find('.nc-found').hidden = !clues.length || next.phase !== 'keys' || next.jobs.scroll;
    // In Bethlehem the room reads the order together, with what each shepherd adds.
    const [orders, facts] = [find('.nc-orders'), find('.nc-facts')];
    orders.hidden = next.part !== 3 || next.phase === 'away' || next.stage !== 'play';
    orders.toggleAttribute('data-found', next.phase === 'lead');
    if (!orders.hidden) paintOrder(orders, { order: next.order, marks: [] });
    facts.hidden = orders.hidden || next.phase === 'lead' || !next.marks.length;
    if (!facts.hidden && facts.dataset.key !== next.marks.join()) { facts.dataset.key = next.marks.join(); facts.innerHTML = factCards(next.marks); }
    const alarm = find('.nc-boots');
    const stirred = ['stir', 'awake'].includes(next.herod);
    alarm.hidden = next.stage !== 'play' || !(next.boots || next.captain || stirred);
    alarm.toggleAttribute('data-near', Boolean(next.boots || stirred));
    alarm.toggleAttribute('data-herod', stirred);
    root.toggleAttribute('data-guarded', Boolean(next.boots || next.captain));
    root.toggleAttribute('data-panel', Boolean(next.printing || next.heave));
    root.toggleAttribute('data-town', next.part === 3);
    text(alarm.querySelector('span'), alarmLine(next));
    if (next.news.n !== news) {
      news = next.news.n;
      if (EFFECTS[next.news.kind]) sound.effect(EFFECTS[next.news.kind]);
      if (next.news.text) {
        text(find('.nc-news'), next.news.text);
        find('.nc-news').dataset.kind = next.news.kind;
        newsUntil = performance.now() + 4200;
        newsPart = next.part;
      }
    } else if (next.stage === 'story' && next.part === newsPart && performance.now() < newsUntil) newsUntil = performance.now() + 4200; // It waits behind the page.
  }

  function drawFrame(now) {
    frame = requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!scene) return;
    order.update(orderView(scene), seconds);
    // Bethlehem takes a moment to build, so it is built behind the page before it.
    if (scene.part === 3 && scene.stage !== 'play' && covered < READY_FRAMES && ++covered === READY_FRAMES) stage.prepare();
    const playing = scene.stage === 'play';
    if (ending || !(playing || scene.print?.t > PRINTED)) return;
    // Wherever something in a clerk's hands belongs is marked for the whole room.
    const waiting = playing ? awaited(scene) : {};
    const leading = scene.players.some(({ i }) => i === 'lantern');
    const bring = [...Object.keys(waiting), ...(leading ? [EGYPT_ROAD] : [])];
    // The warmth has left the room by the time the page is gone.
    stage.draw({ ...scene, clerks: scene.players, wake: Number(scene.herod === 'awake'), ...(playing ? { bring } : { part: 2, places: [] }) }, seconds);
    dial.update(scene.printing || scene.heave ? null : scene.star, seconds);
    printer.update(scene.printing, seconds);
    heave.update(scene.heave, seconds);
    find('.nc-news').hidden = now > newsUntil;
    tags.begin();
    const label = (id, at, name, className = 'nc-place') => tags.place(id, at, name, className, node => { node.textContent = name; }, true);
    const awaiting = (id, at, name, things) => tags.place(id, at, `${name} ${things}`, 'nc-place nc-bring', node => { node.innerHTML = things.slice(0, 4).map(icon).join(''); node.append(name); }, true);
    const outside = scene.part === 3;
    // Of the torches, only the one in the family's way has its name up.
    const blocker = scene.wait === 'light' ? `torch${scene.torch}` : null;
    for (const { id, x, z } of mapOf(scene.part).stations) {
      if (!playing || !STATION_NAMES[id] || !(scene.places.includes(id) || waiting[id]) || (id.startsWith('torch') && id !== blocker)) continue;
      // Everyone counts the strokes of a bell aloud.
      const strokes = scene.bells?.[Number(id.slice(4))];
      if (id.startsWith('bell') && strokes) { label(id, stage.project(x, z, 2.6), String(strokes), 'nc-strokes'); continue; }
      const crew = id === 'pull' && scene.pull ? ` ${scene.pull.crew} of ${scene.pull.need}` : '';
      // Name a station as someone comes within a few steps. Deliveries and group calls stay visible.
      if (!crew && !waiting[id] && id !== blocker && id !== 'door' && !scene.players.some(player => Math.hypot(player.x - x, player.z - z) < 3.4)) continue;
      // Whoever is using it wears its badge instead.
      if (!crew && !waiting[id] && scene.players.some(player => player.b && Math.hypot(player.x - x, player.z - z) < 0.6)) continue;
      const [left, back, lift = 2.1] = HANGERS[id] ?? [x, outside ? z : 0.4];
      const hook = stage.project(left, back, id.startsWith('torch') ? 0.1 : lift);
      if (waiting[id]) awaiting(id, hook, STATION_NAMES[id], waiting[id]); else label(id, hook, STATION_NAMES[id] + crew);
    }
    const arch = outside && scene.phase !== 'find' && stage.project(0.3, 14.6, 3.4);
    if (arch && leading) awaiting('egypt', arch, 'Egypt road', ['lantern']); else if (arch) label('egypt', arch, 'Egypt road');
    if (outside) for (const { name, z } of STREETS) label(name, stage.project(26, z, 0), name, 'nc-street');
    if (scene.family) label('family', stage.project(scene.family[0], scene.family[1], 2.6), 'The family');
    for (const player of scene.players) {
      const shown = stage.clerkAt(player.look);
      if (!shown) continue;
      tags.place(player.id, stage.project(shown.x, shown.z, 1.95), `${player.b}${player.i}`, 'nc-clerk', node => {
        node.style.setProperty('--look', LOOKS[player.look].colour);
        node.innerHTML = player.b ? `<i data-badge="${player.b}">${icon(player.b)}</i>` : '';
        const name = document.createElement('b');
        if (player.i) name.innerHTML = icon(player.i);
        name.append(player.name);
        node.append(name);
      });
    }
    tags.end(goal);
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
      atmosphere.dispose();
      foley.dispose();
      releaseAudio();
      for (const part of [dial, printer, heave, order, pages]) part.dispose();
      sound.setScore('sofa-kingdoms');
      sound.setContext({ role: 'host', view: 'lobby' });
      stage.dispose();
      root.remove();
    },
  };
}

/** Everyone plays together, so each clerk gets a line instead of a rank. */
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
  ? { label: timesText(view.scene), colour: '#ffd477' }
  : { label: 'That’s all for tonight. Finish the story another time.', colour: '#ffd477' });
export const playHint = 'You’re Herod’s best clerks, and he wants a report tonight. Search the palace together and bring all three reports to the press.';

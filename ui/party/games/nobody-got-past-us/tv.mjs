/** The TV: the whole place, everyone's name, one goal, and the story. It never shows a clue, because the host never sends it one. */
import { LOOKS } from '../../looks.mjs';
import { icon } from '../bethlehem-dossier/icons.mjs';
import { conduct, cueOf } from './music.mjs';
import { mountStoryAir } from '../../kit/story-air.mjs';
import { mountFoley } from './foley.mjs';
import { mountPages } from '../bethlehem-dossier/pages.mjs';
import { storyPictures } from './book.mjs';
import { createLog, groupCrew, paintBoard, paintBroken, paintCrew, paintFinal, signature, stamp } from './board.mjs';
import { LATER, LOCK_NAMES, PAGES, PARTS, TALK, clockText, goalLine, lockShown, momentLines, nextPart, placeName } from './copy.mjs';
import { mountGuardTv } from './guardroom.mjs';
import { createHouseSound, housePan } from './house-sound.mjs';
import { stereo, roomPan } from '../../kit/spatial.mjs';
import { mapOf, BELL_SPOTS, GARDEN } from './maps.mjs';
import { markFor } from './marks.mjs';
import { createScenes, sceneTags } from './scenes.mjs';
import { SWING_MS, chime, clinks, knock, whistle } from './sounds.mjs';
import { drawFace } from './house-art.mjs';
import { ENDING_AT, PAST_AT, QUAKE_AT, READY_FRAMES } from './timeline.mjs';

/** Which of the arcade's sounds plays for each piece of news. */
const EFFECTS = {
  tear: 'slide', match: 'stamp', ink: 'detent', truth: 'truth',
  silver: 'detent', spill: 'balance', take: 'slide', drop: 'detent', print: 'stamp', wrong: 'error', fit: 'stamp', light: 'slide', wind: 'slide', blown: 'error', ring: 'beacon', clank: 'error', help: 'pin', shut: 'beacon',
  watch: 'twist', alarm: 'error', found: 'twist', low: 'twist', creak: 'twist', done: 'pin', slip: 'error', last: 'twist', clink: 'detent', allbells: 'beacon', quake: 'stamp', friend: 'pin', patrol: 'error', clear: 'pin',
  ready: 'stamp', counted: 'pin', bolted: 'stamp', unlock: 'slide', out: 'pin', call: 'twist', puff: 'slide', cloth: 'slide', chalk: 'detent',
};
/** How long a helmet looks in, after somebody opened to the wrong knock. */
const FACE_MS = 1_600;
const SHAKE_MS = 420;
const NEWS_MS = 4_200;
const BELL_GAP = .9;
/** How long a fresh SHUT stamp stands large in the middle. */
const SLAM_MS = 1_900;
const LATER_MS = 4_500;

// Leave the quake, the cross and the held silence before peace clear.
const air = {
  judas: ['watch', .29, .78], tomb: ['watch', .24, .86], dawn: ['hosts', .22, 1],
  bargain: ['watch', .30, 1], witness: ['dawn', .13, .93], evening: ['watch', .23, .81],
  fish: ['dawn', .062, .83],
};

export function mountTv(canvas, { sound, input }) {
  const document = canvas.ownerDocument;
  const root = document.createElement('div');
  root.className = 'nc-tv gp-tv';
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./past.css', import.meta.url).href}"><link rel="stylesheet" href="${new URL('./story.css', import.meta.url).href}">
    <div class="gp-scene"></div><div class="gp-guard" hidden></div><div class="nc-tags"></div>
    <section class="nc-goal"><h2></h2><ul class="gp-board" aria-label="The five locks"></ul></section>
    <section class="nc-clock">${icon('moon')}<strong></strong></section>
    <section class="gp-log" hidden></section>
    <p class="gp-ringing" role="status" hidden><b>${icon('bell')}</b><span>A bell is ringing. Whose?</span></p>
    <p class="nc-news" role="status" hidden></p>
    <p class="gp-talk" role="status" hidden><b></b><span></span><cite></cite></p>
    <section class="gp-votes" hidden><b></b><ul></ul></section>
    <section class="gp-face" hidden><canvas width="600" height="260"></canvas></section>
    <p class="nc-title" role="status" hidden></p>
    <section class="gp-slam" role="status" hidden></section>
    <section class="gp-final" role="status" hidden></section>
    <div class="gp-echo" aria-hidden="true" hidden></div>
    <section class="gp-moment" role="status" hidden></section>
    <section class="nc-comic" hidden><ul class="gp-crew" hidden></ul><div><h2 data-name></h2><p data-text></p><div data-lines></div><blockquote><q></q><q data-also></q><cite></cite></blockquote><p data-then></p><div data-columns></div><small></small></div></section>`;
  canvas.after(root);
  const find = selector => root.querySelector(selector);
  const tags = sceneTags(root);
  const scenes = createScenes(find('.gp-scene'), {});
  const pages = mountPages(root, { input });
  const score = conduct(sound);
  const foley = mountFoley(sound);
  const atmosphere = mountStoryAir(sound);
  // An answered knock may still have several seconds of future taps.
  // Discard their route on pause, mute or exit, even between TV packets.
  let host, puzzleBus, doorBus, bellBus;
  const house = createHouseSound({ hostEffects: () => puzzleBus });
  function disconnect() {
    doorBus?.disconnect();
    bellBus?.disconnect();
    puzzleBus?.disconnect();
    host = doorBus = bellBus = puzzleBus = null;
    house.dispose();
  }
  function checkOutput() {
    if (host && host !== sound.hostEffects?.()) disconnect();
  }
  const off = sound.subscribe(checkOutput);
  document.addEventListener('visibilitychange', checkOutput);
  function output(paused) {
    const bus = paused ? null : sound.hostEffects?.();
    if (host && host !== bus) disconnect();
    if (!bus) return null;
    if (!puzzleBus) {
      host = bus;
      puzzleBus = bus.context.createGain();
      puzzleBus.connect(bus);
    }
    return puzzleBus;
  }
  const comic = find('.nc-comic');
  const table = find('.gp-guard');
  let guard;
  const log = createLog(find('.gp-log'));
  const media = document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  // Load every page up front, so the story never opens on a blank picture.
  const illustration = storyPictures(document);
  for (const { image } of Object.values(PAGES)) if (image) illustration(image);
  // At the end of the lane, bring the three witnesses back into one frame.
  // The host clock also restores the right panels if the TV reconnects.
  const echo = find('.gp-echo');
  function recall({ stage, t }) {
    echo.hidden = stage !== 'past';
    if (echo.hidden) return;
    if (!echo.childElementCount) {
      for (const src of [PAGES.cross.image, '/assets/party/nobody-got-past-us/set-tomb.webp', PAGES.hands.image]) {
        const frame = document.createElement('div');
        frame.append(illustration(src).cloneNode());
        echo.append(frame);
      }
    }
    [PAST_AT.who + 500, PAST_AT.jesus - 1_700, PAST_AT.jesus].forEach((at, n) => {
      echo.children[n].toggleAttribute('data-lit', t >= at);
    });
  }
  let scene = null;
  let news = 0;
  let newsUntil = 0;
  let slamUntil = 0;
  let stamped = 0;
  let laterUntil = 0;
  let phase;
  let knocked, bellAt;
  let faceUntil = 0;
  let shakeUntil = 0;
  let windy = 0;
  /** Frames drawn behind a story page, and the part already built there. */
  let covered = 0;
  let built;
  let last = performance.now();
  let frame;
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const node = (name, words) => Object.assign(document.createElement(name), { textContent: words });

  function show(id) {
    const page = PAGES[id];
    const opening = comic.hidden;
    comic.hidden = !page;
    if (!page || comic.dataset.shown === id) return;
    comic.dataset.shown = id;
    comic.toggleAttribute('data-opening', opening || id === 'credits');
    comic.querySelector('img')?.remove();
    if (page.image) comic.prepend(illustration(page.image));
    comic.toggleAttribute('data-verse', Boolean(page.verse));
    comic.toggleAttribute('data-plain', !page.image);
    const put = (selector, words = '') => { const at = comic.querySelector(selector); text(at, words); at.hidden = !words; };
    put('[data-name]', page.title);
    put('[data-text]', page.text);
    put('[data-then]', page.then);
    put('q', page.verse);
    put('[data-also]', page.also);
    put('cite', page.from);
    put('small', page.small);
    comic.querySelector('blockquote').hidden = !page.verse && !page.from;
    comic.querySelector('[data-lines]').replaceChildren(...(page.lines ?? []).map(([who, words]) => { const line = node('p', words); line.prepend(node('b', who)); return line; }));
    comic.querySelector('[data-columns]').replaceChildren(...(page.columns ?? []).map(([title, lines]) => { const column = document.createElement('section'); const list = document.createElement('ul'); list.append(...lines.map(line => node('li', line))); column.append(node('h3', title), list); return column; }));
  }

  /** The stamp comes down in the middle of the picture, then waits on the board. */
  function slam({ stamp: { n, lock }, names }) {
    if (n === stamped) return;
    stamped = n;
    // A TV that joins late does not slam an old one.
    if (!lock || !scene) return;
    const by = node('p', '');
    by.append(...names[lock].map(name => signature(document, name)));
    find('.gp-slam').replaceChildren(node('b', LOCK_NAMES[lock]), stamp(document), by);
    slamUntil = performance.now() + SLAM_MS;
  }

  /** Who the room is waiting for: their numbers in the count, or the names with a lock still to shut. */
  function paintVotes({ poll, late = [], players, stage }) {
    const box = find('.gp-votes');
    const list = stage !== 'play' ? [] : poll ? players.map(({ name, look }, n) => ({ name, look, mark: poll.said[n] === null ? '…' : poll.shown === null ? '✓' : String(poll.said[n]), right: poll.done && poll.said[n] === poll.shown })) : late.map(one => ({ ...one, mark: '' }));
    box.hidden = !list.length;
    text(box.firstElementChild, poll ? 'You said' : 'Still to come');
    const key = JSON.stringify(list);
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.lastElementChild.replaceChildren(...list.map(({ name, look, mark, right }) => { const item = node('li', name); item.style.setProperty('--look', LOOKS[look].colour); item.toggleAttribute('data-right', Boolean(right)); if (mark) item.append(node('em', mark)); return item; }));
  }

  /** Each tap once, on time, as the host's clock passes it. */
  function playKnock(next, bus) {
    if (next && doorBus && next.round === knocked) return;
    doorBus?.disconnect();
    doorBus = null;
    if (!next || !bus) return;
    knocked = next.round;
    doorBus = stereo(bus, housePan('door'));
    for (const at of next.taps.flat()) if (at >= next.t) knock((at - next.t) / 1000, doorBus);
  }

  function playBells(rings, bus) {
    const row = find('.gp-ringing');
    const bells = row.querySelector('b');
    const key = rings?.join() ?? '';
    row.hidden = !key;
    if (bells.dataset.rings !== key) {
      bellBus?.disconnect();
      bellBus = null;
      bells.dataset.rings = key;
      bells.innerHTML = (rings ?? []).map(note => `<i style="--swing:${SWING_MS[note]}ms">${icon('bell')}</i>`).join('');
    }
    if (!key || !bus) return;
    const now = bus.context.currentTime;
    if (bellBus && now < bellAt) return;
    // The pitch is the clue. Keep the whole rack in one position so the
    // stereo direction can never give away the corresponding post.
    const [x, z] = BELL_SPOTS[1];
    bellBus ??= stereo(bus, roomPan({ x, z }, GARDEN.centre, GARDEN.size[0] + GARDEN.size[1]));
    rings.forEach((note, n) => chime(note, bellBus, n * BELL_GAP));
    bellAt = now + Math.max(2.6, rings.length * BELL_GAP);
  }

  function push(view) {
    const next = view.scene;
    if (!next) return;
    if (scene) slam(next); else stamped = next.stamp.n;
    scene = next;
    const playing = next.stage === 'play';
    table.hidden = !playing || next.part !== 2;
    if (!table.hidden) {
      guard ??= mountGuardTv(table);
      guard.update(next);
    } else if (guard) {
      guard.dispose();
      guard = null;
    }
    root.dataset.stage = next.stage;
    recall(next);
    root.dataset.part = next.part;
    root.toggleAttribute('data-last', Boolean(next.last));
    const results = view.phase === 'results';
    const silver = next.stage === 'job';
    root.dataset.phase = next.stage === 'play' ? next.phase : '';
    show(silver ? 'bench' : next.stage === 'story' ? next.page : null);
    const crew = silver ? 'silver' : PAGES[next.stage === 'story' ? next.page : null]?.crew;
    const row = find('.gp-crew');
    row.hidden = !crew;
    if (crew === 'silver') paintCrew(row, next); else if (crew) paintBroken(row, next.kept);
    row.dataset.crew = crew ?? '';
    if (next.phase === 'home' && phase && phase !== 'home') laterUntil = performance.now() + LATER_MS;
    if (playing) phase = next.phase;
    pages.update((next.stage === 'story' || next.job?.t === null) && !results ? next.turn : null, next.last || silver);
    // The host ignores a skip on these pages, so there is no button for it.
    if (next.fixed || next.stage === 'job') find('[data-skip]').hidden = true;
    // The host sets the minimum reading time on key pages.
    find('.nc-pages [data-next]').hidden = Boolean(next.hold);
    paintVotes(next);
    const bus = output(view.paused);
    if (bus && next.wind === 1 && !windy && playing) whistle(bus);
    windy = next.wind ?? 0;
    if (next.stage === 'job') text(find('.nc-pages [data-next]'), 'Everyone takes it');
    score(cueOf(next));
    const reading = next.stage === 'story' || next.stage === 'end';
    atmosphere.update(!view.paused && reading ? air[next.page] : null);
    foley.update(next, view.paused);
    text(find('.nc-goal h2'), goalLine(next));
    find('.nc-goal').hidden = (!playing && next.stage !== 'job') || next.part === 2;
    find('.nc-goal ul').hidden = !playing;
    if (playing && next.part !== 2) paintBoard(find('.gp-board'), next);
    log.update(next, next.news.n !== news);
    text(find('.nc-clock strong'), clockText(next.time));
    find('.nc-clock').hidden = !playing || next.part === 2;
    const later = playing && performance.now() < laterUntil;
    text(find('.nc-title'), later ? LATER : PARTS[next.part].title);
    find('.nc-title').hidden = !next.title && !later;
    const talk = playing && TALK[next.talk];
    find('.gp-talk').hidden = !talk;
    if (talk) { text(find('.gp-talk b'), talk[0]); text(find('.gp-talk span'), talk[1]); text(find('.gp-talk cite'), talk[2] ?? ''); }
    const shut = lockShown(next);
    const lines = next.stage === 'job' ? [next.job.t === null ? `${next.job.taken} of ${next.job.of} took the job.` : 'A pouch of silver for each of you.'] : shut ? [] : momentLines(next);
    // The same screen both times, so the room knows it again.
    const final = find('.gp-final');
    const five = !shut && lines.length === 2 && next.stage !== 'past';
    const cracked = next.stage === 'quake' && next.t >= QUAKE_AT.shake && next.t < QUAKE_AT.still;
    final.hidden = !five && !cracked && !shut;
    final.toggleAttribute('data-cracked', cracked);
    final.dataset.part = next.part;
    final.dataset.look = shut ?? '';
    if (!final.hidden) paintFinal(final, next, ['5 of 5 shut.', PARTS[next.part].stamp]);
    for (const item of final.querySelectorAll('li')) item.toggleAttribute('data-on', item.dataset.lock === shut);
    const moment = find('.gp-moment');
    moment.hidden = !lines.length || five;
    moment.dataset.kind = next.stage !== 'ending' ? next.stage : next.t >= ENDING_AT.peace ? 'peace' : next.t >= ENDING_AT.here ? 'here' : 'count';
    if (moment.dataset.key !== lines.join()) { moment.dataset.key = lines.join(); moment.replaceChildren(...lines.map(line => node('p', line))); }
    const housed = house.update(next);
    playKnock(playing ? next.knock : null, bus);
    playBells(playing ? next.rings : null, bus);
    if (next.news.n !== news) {
      news = next.news.n;
      if (bus && next.news.kind === 'spill') clinks(next.players.length, bus);
      if (next.news.kind === 'patrol') { faceUntil = performance.now() + FACE_MS; const pen = find('.gp-face canvas').getContext('2d'); pen.clearRect(0, 0, 600, 260); drawFace(pen, 0, 0, 600, 260, false); }
      if (['thud', 'bang'].includes(next.news.kind)) shakeUntil = performance.now() + SHAKE_MS;
      if (!view.paused && EFFECTS[next.news.kind] && !housed) sound.effect(EFFECTS[next.news.kind]);
      // The night log says these.
      if (next.news.text && !(next.news.kind === 'done' && !find('.gp-log').hidden)) { text(find('.nc-news'), next.news.text); newsUntil = performance.now() + NEWS_MS; }
    }
  }

  function drawFrame(now) {
    frame = requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!scene) return;
    const { stage } = scene;
    find('.gp-face').hidden = now > faceUntil || stage !== 'play';
    root.toggleAttribute('data-shake', now < shakeUntil);
    find('.nc-news').hidden = now > newsUntil || now < slamUntil || stage !== 'play';
    find('.gp-slam').hidden = now > slamUntil || stage !== 'play';
    if (stage === 'story' || stage === 'job' || scene.part === 2) {
      tags.begin();
      tags.end();
      const next = nextPart(scene);
      if (built !== next && ++covered >= READY_FRAMES) { built = next; covered = 0; scenes.prepare(next); }
      return;
    }
    built = scene.part;
    const people = scene.players.filter(({ out }) => !out);
    if (!scenes.draw({ ...scene, people }, seconds)) return;
    tags.begin();
    // A place's name fades while a person or an animal is behind it.
    const tall = root.clientHeight;
    const heads = stage === 'play' ? [...people, ...(scene.trouble ?? [])].map(({ x, z }) => scenes.project(x, z, 0.8)) : [];
    const hides = ({ x, y }) => heads.some(head => Math.abs(head.x - x) < tall * 0.1 && head.y > y - tall * 0.085 && head.y < y + tall * 0.04);
    // The chalk is counted in close-up, where names would only be in the way.
    const close = scene.poll && scene.poll.shown !== null;
    const anchors = [];
    if (!close && (stage !== 'ending' || scene.t < ENDING_AT.here)) for (const player of people) {
      const shown = scenes.clerkAt(player.look);
      if (shown) anchors.push({ ...scenes.project(shown.x, shown.z, 1.95), player });
    }
    const groups = groupCrew(anchors, tall);
    if (stage === 'play' && !close) for (const { id, x, z } of mapOf(scene.part, scene.room).stations) {
      // Leave room for the fire rings and the brass signs above the windows.
      if ((scene.part === 1 && /^fire\d+$/.test(id)) || (scene.part === 3 && /^win[0-3]$/.test(id))) continue;
      if (!scene.places.includes(id)) continue;
      const label = placeName(id, scene);
      if (!label || people.some(({ b, x: px, z: pz }) => b && Math.hypot(px - x, pz - z) < 0.8)) continue;
      const at = scenes.project(x, z, 2.1);
      // Let a nearby guard take the place of the sign, instead of piling
      // their name high above the spot they are standing on.
      if (hides(at) || groups.some(group => Math.abs(group.x - at.x) < tall * .15 && Math.abs(group.y - at.y) < tall * .065)) continue;
      tags.place(id, at, label, 'nc-place', tag => { tag.textContent = label; }, true);
    }
    for (const group of groups) {
      const { players } = group;
      const [player] = players;
      if (players.length > 1) {
        tags.place('crew-' + player.id, group, players.map(p => p.id).join(','), 'gp-crowd', at => {
          at.setAttribute('aria-label', players.map(p => p.name).join(', '));
          const flags = node('span', '');
          for (const { look } of players) {
            const mark = node('i', '');
            mark.style.background = LOOKS[look].colour;
            flags.append(mark);
          }
          at.replaceChildren(flags, node('b', players.length));
        });
        continue;
      }
      tags.place(player.id, group, `${player.b}${player.i}${player.idle}`, 'nc-clerk', at => {
        at.style.setProperty('--look', LOOKS[player.look].colour);
        at.toggleAttribute('data-idle', Boolean(player.idle));
        at.innerHTML = player.b ? `<i>${markFor(player.b)}</i>` : '';
        const name = document.createElement('b');
        if (player.i) name.innerHTML = markFor(player.i);
        name.append(node('span', player.name));
        at.append(name);
      });
    }
    const goal = find('.nc-goal');
    tags.end(goal.hidden ? null : goal);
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
      guard?.dispose();
      atmosphere.dispose();
      foley.dispose();
      off();
      document.removeEventListener('visibilitychange', checkOutput);
      disconnect();
      pages.dispose();
      scenes.dispose();
      root.remove();
    },
  };
}

export const resultSummary = view => {
  const { won, times } = view.scene ?? {};
  return { label: won ? `Garden ${clockText(times[0])} · Guardroom ${clockText(times[1])} · House ${clockText(times[2])}` : 'That is all for tonight. Finish the story another time.', colour: '#ffd477' };
};
/** Everyone plays together, so nobody gets a rank. */
export const describeResult = (playerId, view) => {
  const shut = Object.entries(view.scene?.names ?? {}).filter(([, by]) => by.some(({ look }) => look === view.scene.players.find(({ id }) => id === playerId)?.look)).map(([lock]) => LOCK_NAMES[lock]);
  return shut.length ? `Shut ${shut.slice(0, 2).join(', ')}${shut.length > 2 ? ` +${shut.length - 2}` : ''}` : '';
};
export const playHint = 'Jesus is dead and buried. You are hired to guard his tomb. Shut every way in.';

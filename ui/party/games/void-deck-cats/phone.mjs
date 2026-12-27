import { plan } from './plan.mjs';
import { albumStreets, collectStamps, festival, keepsakes, openStall, stalls, stallTarget } from './festival.mjs';
import { NAMES, NEEDS, SIDE, SLOPE, TRICKS, WISHES, clamp, nearestWish, destination, zone } from './block.mjs';
import {
  COLOURS,
  JOB,
  LOST,
  sprinklers,
  sleeping,
  LIT,
  NOTES,
  PARADE,
  STREETS,
  count,
  lit,
  localTask,
  whisper,
} from './districts.mjs';
import { portrait } from './cat.mjs';
import { LOOKS } from '../../looks.mjs';
import { stage } from './scene.mjs';
import {
  actionArt,
  verb,
  sketch,
  stamp,
  strip,
  drawStamps,
  collarBadge,
  drawGrip,
  illustrate,
  symbols,
  shortPlaces,
  taskPictures,
  progress,
  sealKey,
  trickPictures,
} from './pictures.mjs';
import { controls, blend, picture, localPoint } from './walk.mjs';

const icons = {
  turn: '<rect x="4" y="10" width="24" height="13" rx="3" fill="#ffe3a0"/><path d="M23 15v3M6 6q10-8 20 1m-5 0h5V2M26 27q-10 7-20-1m5 0H6v5" stroke-width="2.2"/>',
  next: '<path d="M4 16H27M17 6L27 16L17 26" stroke-width="3.2"/>',
  paw: '<path fill="currentColor" stroke="none" d="M7 24Q5 21 9 17L13 12Q16 9 19 12L24 18Q30 26 22 27Q17 25 12 27Q7 28 7 24Z"/><g fill="currentColor" stroke="none"><ellipse cx="5" cy="13" rx="3.2" ry="4.4"/><ellipse cx="12" cy="6" rx="3.2" ry="4.3"/><ellipse cx="20" cy="6" rx="3.2" ry="4.3"/><ellipse cx="27" cy="13" rx="3.2" ry="4.4"/></g>',
  meow: '<path d="M5 6L12 11Q16 9 20 11L27 6L26 17Q31 28 16 28Q1 28 6 17Z" fill="#fff0c1"/><path d="M10 18l2 1M22 18l-2 1M1 18l4 2M31 18l-4 2M11 3l1 2M21 3l-1 2"/><circle cx="16" cy="22" r="2" fill="currentColor"/>',
  jump: '<path d="M6 17L16 6L26 17M16 7V23M7 29Q16 25 25 29" stroke-width="3.7"/>',
  map: '<path d="M3 7L12 4L20 8L29 5V25L20 28L12 24L3 27Z" fill="#fff1c4"/><path d="M12 4V24M20 8V28M5 20L11 15L19 18L26 11" fill="none"/><circle cx="20" cy="17" r="3.8" fill="#ee5136"/>',
  menu: '<path d="M7 9H25M7 16H25M7 23H25" stroke-width="3.1"/>',
  close: '<path d="M8 8L24 24M8 24L24 8" stroke-width="3"/>',
  play: '<path d="M10 5L26 16L10 27Z" fill="currentColor"/>',
  help: '<path d="M9 10Q10 4 16 4Q24 4 23 12Q22 15 18 17Q16 18 16 21M16 26V27" stroke-width="3.8"/>',
  plus: '<path d="M16 7V25M7 16H25" stroke-width="3"/>',
  minus: '<path d="M7 16H25" stroke-width="3"/>',
};
export const icon = (key) =>
  '<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round">' +
  icons[key] +
  '</svg>';
const set = (node, value) => {
  if (node.textContent !== value) node.textContent = value;
};
function notation(band) {
  if (!['show', 'echo', 'again'].includes(band.phase)) return '';
  const demo = band.phase === 'show';
  const beats = band.tune.map((n, i) => {
    if (n == null || band.phase === 'again' || i >= band.beat) return '<span aria-hidden="true"></span>';
    return (
      '<span role="img" aria-label="' + NOTES[n] + ', ' + (n + 1) + (n ? ' dots' : ' dot') +
      '" style="--beat:' + COLOURS[n] + '" data-on="' + (demo && i === band.beat - 1) + '">' +
      '<i></i>'.repeat(n + 1) + '</span>'
    );
  });
  return '<b>' + (demo ? 'Mei' : band.phase === 'again' ? 'Again' : 'You') + '</b>' + beats.join('');
}
function prompt(s, me) {
  if (s.won) return 'Kaya’s leading the lantern walk!';
  if (me.item) {
    if (LOST[me.item]) return 'Bring the ' + NAMES[me.item].toLowerCase() + ' to ' + STREETS[LOST[me.item].to].name;
    if (me.item.startsWith('crab')) return 'Back to the blue tub';
    if (WISHES.some((w) => w.key === me.item)) return 'Take the ' + NAMES[me.item].toLowerCase() + ' to Kaya';
    return NAMES[me.item] + ' in your teeth';
  }
  if (me.hide) return 'Shhh…';
  if (s.parade) return 'Lantern walk · ' + clamp(s.parade - 1, 0, 5) + '/5';
  if (festival(s)) {
    const i = plan(s).district(me).index;
    return openStall(s, i)
      ? stalls[i].title + ' · ' + s.night.games[i].score + '/3'
      : 'Kaya’s stamps · ' + s.night.stamps.length + '/3';
  }
  if (s.night?.at && me.on === 'boat') return 'Dock for the lantern walk';
  if (me.on === 'boat') return s.boat.aboard === 7 ? 'Home to the jetty' : count(s.boat.aboard) + ' of 3 pups aboard';
  const area = plan(s).district(me);
  if (s.lights === LIT) return 'Meet in Lantern square';
  if (area.index === 0 && s.rain) return s.kaya.leader ? 'Lead Kaya to the lift' : 'Meow to call Kaya';
  if (lit(s, area.index)) return 'One more light · ' + count(s.lights) + '/5';
  if (area.index === 0) return 'For Kaya';
  if (area.index === 1 && sleeping(s)) return 'Wake the crabs';
  if (area.index === 1) return 'Crabs · ' + count(s.catch) + '/3';
  if (area.index === 3 && sprinklers(s)) return 'Splash · ' + count(s.splashed) + '/3';
  if (area.index === 3) return 'Flowers · ' + count(s.bloom) + '/3';
  if (area.index === 4) return 'Lanterns · ' + count(s.lights) + '/5';
  if (area.index === 2 && s.band.phase === 'echo') return s.jobs & JOB.dance ? 'Jump to the beat' : 'Play it back';
  if (area.index === 2 && s.band.phase === 'show') return 'Watch Mei';
  return area.task;
}

// Demonstrate the gesture with the same artwork as the actual controls.
function primer(compact) {
  const diagrams = [
    ['Walk', compact ? 'Tap' : 'WASD', ['tap', 'arrow', 'walk']],
    ['Paw', 'E', ['swat', 'arrow', 'slipper']],
    ['Meow', 'M', ['meow', 'arrow', 'bird']],
    ['Jump', 'Space', ['jump', 'arrow', 'seat']],
    ['Map', 'Tab', ['map', 'arrow', 'pin']],
    ['Notebook', 'H', ['book', 'arrow', 'kaya']],
  ];
  return (
    '<div class="vdc-primer">' +
    diagrams
      .map(
        ([verb, key, pics]) =>
          '<figure><div>' +
          strip(pics) +
          '</div><figcaption>' +
          (compact ? '' : '<kbd>' + key + '</kbd> ') +
          verb +
          '</figcaption></figure>',
      )
      .join('') +
    '</div>'
  );
}
function signs() {
  return STREETS.map(
    ({ index, colour }) =>
      '<button type="button" data-stop="' +
      index +
      '" style="--place:' +
      colour +
      '">' +
      '<canvas data-site aria-hidden="true"></canvas><span><b>' +
      shortPlaces[index] +
      '</b><small hidden></small></span></button>',
  ).join('');
}

/** A phone only owns a camera, a control surface and a pocket map. */
export function mountPhone(root, { input, solo, initialStyle = '3d' }) {
  const doc = root.ownerDocument,
    win = doc.defaultView;
  const compact = !solo || win.matchMedia('(pointer:coarse)').matches || win.innerWidth < 800;
  const media = win.matchMedia('(prefers-reduced-motion: reduce)');
  const panel = doc.createElement('section');
  panel.className = 'vdc' + (compact ? ' vdc-touch' : ' vdc-keys');
  panel.innerHTML = `
    <div class="vdc-land"><canvas data-ink aria-hidden="true"></canvas></div>
    <header>
      <button type="button" class="vdc-note" data-open="job" aria-label="Kaya’s notebook"><span class="vdc-avatar"><canvas data-face></canvas><canvas width="56" height="56" data-badge aria-hidden="true"></canvas></span>
        <span class="vdc-area"><small data-area></small><strong data-aim class="vdc-sr"></strong>
          <span class="vdc-wishes" role="img"></span></span>
      </button>
      <div class="vdc-nav">
        <button type="button" data-turn-phone hidden aria-label="Use portrait controls">${icon('turn')}</button>
        <button type="button" data-open="map" aria-label="Estate map" title="Estate map (Tab)">${stamp('map')}<canvas data-caller hidden aria-hidden="true"></canvas></button>
        <button type="button" data-open="menu" aria-label="Settings" title="Settings (Esc)">${icon('menu')}</button>
      </div>
    </header>
    <div class="vdc-info" data-sign hidden></div>
    <div class="vdc-news" role="status" hidden></div>
    <div class="vdc-hands">
      <div data-steer role="group" aria-label="Drag to walk"><i></i></div>
      <div class="vdc-ways" aria-label="Walk with WASD or click">${stamp('walk')}<kbd>WASD</kbd></div>
      <div class="vdc-acts">${[
        ['meow', 'Meow', 'M'],
        ['jump', 'Jump', 'Space'],
        ['paw', 'Swat', 'E'],
      ]
        .map(
          ([act, title, key]) =>
            '<button type="button" data-act="' +
            act +
            '" aria-label="' +
            title +
            '" title="' +
            title +
            ' (' +
            key +
            ')">' +
            '<canvas data-motion="' +
            act +
            '" aria-hidden="true"></canvas>' +
            (act === 'paw' ? '<strong></strong><i>' + icon('paw') + '</i>' : '') +
            '<kbd aria-hidden="true">' +
            key +
            '</kbd></button>',
        )
        .join('')}</div>
    </div>
    <div class="vdc-shade" hidden>
      <section class="vdc-paper" aria-labelledby="vdc-heading" role="dialog" aria-modal="true">
        <div class="vdc-heading"><h2 id="vdc-heading"></h2><button type="button" data-rally hidden>${stamp('call')}<span>Call</span></button><button type="button" data-close aria-label="Back to play">${icon('close')}</button></div>
        <section data-page="job" hidden>
          <div class="vdc-stampbook" hidden>
            <div data-stamps>${[0, 1, 2]
              .map(
                (n) =>
                  '<button type="button" data-stall="' +
                  n +
                  '"><canvas aria-hidden="true"></canvas><span></span></button>',
              )
              .join('')}</div>
            <div data-favour><b></b><span></span></div>
          </div>
          <div data-body role="img"></div>
          <div data-pictures>${WISHES.map((w) => '<button type="button" data-pick="' + w.key + '">' + stamp(w.key) + '</button>').join('')}</div>
          <div data-lead></div><div data-guide role="img"></div>
          <div class="vdc-help" hidden><span data-tip></span><button type="button" data-seek>${stamp('walk')}<span>Go</span></button></div>
          <div class="vdc-row">
            <button type="button" data-hint aria-expanded="false">${icon('help')}<span>Hint</span></button>
            <button type="button" data-visit hidden>${stamp('walk')}<span>Go</span></button>
            <button type="button" data-open="tricks">${stamp('tricks')}<span>Mischief</span></button>
          </div>
        </section>
        <section data-page="tricks" hidden><ul>${TRICKS.map(
          ([key, words]) =>
            '<li data-trick="' +
            key +
            '"><button type="button" data-trick-key="' +
            key +
            '" aria-label="' +
            words +
            '">' +
            strip(trickPictures[key]) +
            '</button></li>',
        ).join('')}${albumStreets.map((i) =>
          '<li data-keepsake="' + i + '" hidden><button type="button" data-trick-key="album"><canvas aria-hidden="true"></canvas></button></li>',
        ).join('')}<li data-album-kaya hidden><button type="button" data-trick-key="album"><canvas aria-hidden="true"></canvas></button></li></ul>
          <p data-trick-name aria-live="polite"></p>
          <div class="vdc-row"><button type="button" data-back aria-label="Notebook" title="Notebook">${stamp('book')}</button><span data-leaf></span><button type="button" data-turn aria-label="Next page">${icon('next')}</button></div>
        </section>
        <section data-page="map" hidden>
          <div class="vdc-fold"><canvas data-fold aria-label="Tap a spot to walk there"></canvas></div>
          <div class="vdc-stops">${signs()}</div>
        </section>
        <section data-page="menu" hidden>
          <div class="vdc-row vdc-choice"><button type="button" data-style="3d">3D</button><button type="button" data-style="book">Picture book</button></div>
          <div class="vdc-row"><span>Camera</span><div><button type="button" data-zoom="-1" aria-label="Zoom out">${icon('minus')}</button><button type="button" data-zoom="1" aria-label="Zoom in">${icon('plus')}</button></div></div>
          <label><input type="checkbox" data-motion-local>Reduce motion</label>
          ${solo ? '<label><input type="checkbox" data-score checked>Music</label><label><input type="checkbox" data-fx checked>Sound effects</label>' : ''}
          <div class="vdc-row"><button type="button" data-open="how">Controls</button>${solo ? '<button type="button" data-open="reset">New game</button>' : ''}</div>
        </section>
        <section data-page="how" hidden>${primer(compact)}</section>
        <section data-page="reset" hidden><p>Start over with a new afternoon? Your current game will end.</p>
          <div class="vdc-row"><button type="button" data-close>Keep playing</button><button type="button" data-new>Start over</button></div></section>
      </section>
    </div>`;
  root.append(panel);
  const $ = (q) => panel.querySelector(q);
  const $$ = (q) => panel.querySelectorAll(q);
  const land = $('.vdc-land'),
    shade = $('.vdc-shade'),
    paper = $('.vdc-paper'),
    news = $('.vdc-news');
  const face = $('[data-face]');
  face.width = face.height = 112;
  const actionButton = $('[data-act=paw]');
  const actionDrawing = $('[data-motion=paw]');
  const jumpButton = $('[data-act=jump]');
  const jumpDrawing = $('[data-motion=jump]');
  const locationBadge = $('[data-open=job]');
  const callBadge = $('[data-caller]');
  const trickName = $('[data-trick-name]');
  const pause = (v) => solo?.pause(v);
  const motion = $('[data-motion-local]');
  motion.checked = media.matches;
  const cStyle = (mode, failed) => {
    for (const b of $$('[data-style]')) {
      b.setAttribute('aria-pressed', String(mode === b.dataset.style));
      b.disabled = b.dataset.style === '3d' && failed;
    }
    if (failed) message('Picture book view · 3D unavailable', 3300);
  };
  const view = picture(land, { compact, onSwitch: cStyle, prefer: initialStyle });
  const gameButtons = $$('[data-act], [data-stop], [data-seek], [data-rally], [data-visit]');
  const paw = $('[data-act=paw] strong');
  const label = $('[data-aim]'),
    areaName = $('[data-area]'),
    wishes = $('.vdc-wishes'),
    sign = $('[data-sign]');
  const book = $('[data-body]'),
    pageTitle = $('#vdc-heading'),
    clue = $('.vdc-help');
  let s,
    prev,
    me,
    enabled = false,
    paused = false,
    received = 0,
    zoom = 1,
    map,
    raf,
    last = 0,
    mode = '',
    look,
    style,
    event = 0,
    until = 0,
    round,
    beat = '',
    till = 0,
    arrived = '';
  let origin,
    selected = '',
    visiting,
    leaf = 0,
    memo = '';
  const hint = $('[data-hint]'),
    seek = $('[data-seek]'),
    visit = $('[data-visit]'),
    stampbook = $('.vdc-stampbook'),
    favour = $('[data-favour]'),
    lead = $('[data-lead]'),
    tip = $('[data-tip]');
  const canAct = () => enabled && !paused && s && !s.won && !root.hidden && !doc.hidden;
  const live = () => !mode && canAct();
  const move = controls(panel, { send: input, live, axis: (x, y) => view.axis(x, y), shortcut });
  // iOS and many in-app browsers cannot lock screen orientation. Turn
  // only the controller, leaving the join page and other games alone.
  const rotate = $('[data-turn-phone]');
  const upright = win.matchMedia('(orientation: portrait) and (max-width: 540px) and (max-aspect-ratio: 4/5)');
  const handheld = compact && (win.matchMedia('(pointer:coarse)').matches || win.navigator.maxTouchPoints > 0);
  const handset = !solo && handheld && root.closest('.party-handset');
  const grip = handset ? doc.createElement('canvas') : null;
  let gripLook = 0, gripStyle;
  if (grip) {
    grip.className = 'vdc-grip';
    grip.setAttribute('role', 'img');
    grip.setAttribute(
      'aria-label',
      'Hold your phone sideways, top to the left. Steer with your left thumb. Jump, meow or use the paw with your right.',
    );
    drawGrip(grip);
    handset.append(grip);
  }
  const orientationKey = 'vdc-phone-orientation';
  let preferPortrait = false;
  try {
    preferPortrait = win.sessionStorage.getItem(orientationKey) === 'portrait';
  } catch {
    /* Private, offline browser. */
  }
  function layout() {
    move.stop();
    rotate.hidden = !(handheld && upright.matches);
    const turned = !rotate.hidden && !preferPortrait;
    panel.toggleAttribute('data-turned', turned);
    if (grip) grip.hidden = !turned;
    rotate.title = turned ? 'Use portrait controls' : 'Use landscape controls';
    rotate.setAttribute('aria-label', rotate.title);
    last = 0;
  }
  rotate.addEventListener('click', () => {
    preferPortrait = !preferPortrait;
    try {
      win.sessionStorage.setItem(orientationKey, preferPortrait ? 'portrait' : 'landscape');
    } catch {
      /* Optional. */
    }
    layout();
    rotate.blur();
  });
  upright.addEventListener('change', layout);
  layout();
  function shortcut(e) {
    if (!s || root.hidden || s.won || e.repeat) return false;
    if (mode && e.code === 'Tab') {
      const targets = [...paper.querySelectorAll('button:not(:disabled),input')].filter((b) => b.offsetWidth > 0);
      const i = targets.indexOf(doc.activeElement);
      targets[(i + (e.shiftKey ? -1 : 1) + targets.length) % targets.length]?.focus();
      return true;
    }
    const key = { Escape: 'menu', KeyH: 'job', Tab: 'map', KeyN: 'map', KeyQ: 'tricks' }[e.code];
    if (key) {
      show(mode ? '' : key);
      return true;
    }
    return false;
  }
  function message(words, ms = 2160) {
    set(news, words);
    news.hidden = false;
    until = win.performance.now() + ms;
  }
  function hintState(expanded) {
    clue.hidden = !expanded;
    hint.setAttribute('aria-expanded', String(expanded));
    set(hint.querySelector('span'), expanded ? 'Hide' : 'Hint');
  }
  function stallLabel(i) {
    const { stamps, games } = s.night;
    const status = stamps.includes(i) ? 'stamped' : games[i].score + ' of 3';
    return STREETS[i].name + ', ' + stalls[i].title + ', ' + status;
  }
  function nightBook(here) {
    const { order, stamps, games } = s.night;
    const ready = !festival(s);
    if (!order.includes(visiting)) visiting = openStall(s, here) ? here : order.find((i) => openStall(s, i));
    const i = ready ? 4 : visiting;
    const task = stalls[i];
    const open = openStall(s, i);
    const next = !open && !ready;
    const dock = !next && me.on === 'boat' && i !== 5;
    const story = ready ? 'Kaya can lead the lantern walk.' : open ? task.story : task.win;
    const advice = open ? task.hint(s, games[i], me) : '';
    const key = 'night-' + i + '|';
    const mark = key + [advice, me.on, look, style, ...order.map((j) => sealKey(s, j))].join('|');
    if (memo === mark) return;
    if (!memo.startsWith(key) || !open) hintState(false);
    memo = mark;
    set(pageTitle, 'Kaya’s stamps · ' + stamps.length + '/3');
    $('[data-pictures]').hidden = lead.hidden = seek.hidden = true;
    for (const b of $$('[data-stall]')) {
      const j = order[Number(b.dataset.stall)];
      b.hidden = j === undefined;
      if (b.hidden) continue;
      b.disabled = ready;
      b.setAttribute('aria-pressed', String(i === j));
      b.setAttribute('aria-label', stallLabel(j));
      b.toggleAttribute('data-stamped', stamps.includes(j));
      sketch(b.querySelector('canvas'), sealKey(s, j));
      set(b.querySelector('span'), shortPlaces[j]);
    }
    set(favour.querySelector('b'), ready ? 'Lantern square' : task.title);
    set(favour.querySelector('span'), story);
    set(tip, advice);
    hint.hidden = !open;
    visit.hidden = false;
    set(visit.querySelector('span'), next ? 'Next' : dock ? 'Dock' : 'Go');
    sketch(visit.querySelector('canvas'), next ? 'arrow' : dock ? 'jetty' : 'walk', look, style);
    visit.setAttribute('aria-label', next ? 'Next stamp' : dock ? 'Dock the boat' : 'Go to ' + STREETS[i].name);
    book.hidden = false;
    illustrate(
      book,
      next ? [stalls[i].icon, 'arrow', sealKey(s, i)] : taskPictures(s, i, me),
      advice || story,
      look,
      style,
    );
  }
  // Other phones can deliver a gift, start the parade or move a target
  // while this booklet is open. Reflect that without a jump in focus.
  function notebook() {
    const switcher = $('[data-open=tricks]');
    const tonight = album && s.night?.stamps.length;
    set(switcher.querySelector('span'), tonight ? 'Album' : 'Mischief');
    sketch(switcher.querySelector('canvas'), tonight ? 'seal-' + s.night.stamps.at(-1) + '-3' : 'tricks');
    const d = plan(s).district(me);
    stampbook.hidden = !s.night?.at || !!s.parade;
    if (!stampbook.hidden) return nightBook(d.index);
    visit.hidden = true;
    const home = d.index === 0 && s.done !== NEEDS;
    const active = home && WISHES.filter((w) => !(s.done & w.bit));
    const chosen =
      home && (active.find((w) => w.key === selected) ?? active.find((w) => w.key === nearestWish(s, me)) ?? active[0]);
    const key = chosen?.key;
    const item = chosen && s.things.find((t) => t.key === key);
    const carried = item?.where === 'cat';
    const mine = carried && me.item === key;
    const story = localTask(s, d.index);
    const mark = [d.id, s.done, story, key, carried, mine, item?.where, s.kaya.leader].join('|');
    if (mark === memo) return;
    if (memo) hintState(false);
    memo = mark;
    selected = key ?? '';
    set(pageTitle, home ? 'Kaya' : d.name);
    book.hidden = home;
    if (!home) illustrate(book, taskPictures(s, d.index, me), story, look, style);
    $('[data-pictures]').hidden = lead.hidden = !home;
    if (home) {
      const trail =
        mine || item.where === 'ground'
          ? [key, 'arrow', 'kaya']
          : item.where === 'bird'
            ? ['meow', 'arrow', 'bird']
            : key === 'cushion'
              ? ['meow', 'arrow', 'cushion']
              : key === 'tiger'
                ? ['basket', 'arrow', 'jump', 'tiger']
                : ['bell', 'arrow', 'fish'];
      illustrate($('[data-guide]'), trail, chosen.hint, look, style);
      for (const w of WISHES) {
        const b = $('[data-pick=' + w.key + ']');
        b.disabled = Boolean(s.done & w.bit);
        b.setAttribute('aria-pressed', String(w.key === key));
        b.setAttribute('aria-label', w.short + (b.disabled ? ', delivered' : ''));
      }
      set(
        lead,
        mine
          ? 'Back to Kaya!'
          : carried
            ? 'Another cat has the ' + chosen.short.toLowerCase() + '.'
            : item.where === 'bird'
              ? 'Thieving mynah!'
              : item.where === 'ground'
                ? 'By the ' + zone(item, plan(s).district(item)).toLowerCase() + '.'
                : chosen.clue,
      );
    }
    hint.hidden = lit(s, d.index) || (carried && !mine);
    set(
      tip,
      mine
        ? 'Use the paw by Kaya’s box.'
        : item?.where === 'bird'
          ? 'Meow at the mynah.'
          : item?.where === 'ground'
            ? 'Take it back to Kaya.'
            : chosen
              ? chosen.hint
              : whisper(s, d.index),
    );
    seek.hidden = d.index !== 0 || hint.hidden;
    seek.setAttribute('aria-label', mine ? 'Back to Kaya' : 'Walk over');
  }
  const trickLeaves = Math.ceil(TRICKS.length / 6);
  let album = collectStamps();
  const leaves = () => trickLeaves + Number(!!album);
  function mischief() {
    let i = 0;
    for (const li of $$('[data-trick]')) {
      li.hidden = Math.floor(i++ / 6) !== leaf;
      li.dataset.done = Boolean(s.tricks & SIDE[li.dataset.trick]);
    }
    const showing = leaf === trickLeaves;
    const seals = keepsakes(album);
    for (const [n, li] of $$('[data-keepsake]').entries()) {
      li.hidden = !showing;
      if (!showing) continue;
      const j = Number(li.dataset.keepsake);
      const got = Boolean(album & (1 << j));
      li.toggleAttribute('data-empty', !got);
      li.querySelector('button').setAttribute('aria-label', stalls[j].title + (got ? ' ✓' : ' · ' + shortPlaces[j]));
      sketch(li.querySelector('canvas'), seals[n]);
    }
    const kaya = $('[data-album-kaya]');
    kaya.hidden = !showing;
    const full = count(album) === seals.length;
    kaya.toggleAttribute('data-empty', !full);
    kaya.querySelector('button').setAttribute('aria-label', full ? 'All five! A kiss from Kaya.' : 'More stalls next afternoon');
    sketch(kaya.querySelector('canvas'), full ? 'hi' : 'again');
    set(pageTitle, showing ? 'Night stamps · ' + count(album) + '/' + seals.length
      : 'Mischief · ' + count(s.tricks) + '/' + TRICKS.length);
    set($('[data-leaf]'), leaf + 1 + ' / ' + leaves());
    $('[data-turn]').setAttribute('aria-label', leaf === leaves() - 1 ? 'First page' : 'Next page');
  }
  function show(next, source) {
    if (!s || !me || (s.won && next)) return;
    move.stop();
    if (!mode && next) origin = source ?? doc.activeElement;
    const prior = mode;
    mode = next;
    shade.hidden = !mode;
    pause(Boolean(next));
    panel.dataset.sheet = next;
    inviteButton.hidden = true;
    for (const node of $$('[data-page]')) node.hidden = node.dataset.page !== mode;
    if (!next) {
      if (prior) origin?.focus?.({ preventScroll: true });
      if (!compact && doc.activeElement?.matches('button')) doc.activeElement.blur();
      return;
    }
    const title = {
      job: plan(s).district(me).task,
      how: 'How to play',
      menu: 'Settings',
      reset: 'New afternoon',
      tricks: 'Mischief',
      map: mapTitle(),
    };
    set(pageTitle, title[mode]);
    hintState(false);
    if (mode === 'job') {
      memo = '';
      visiting = undefined;
      notebook();
    }
    if (mode === 'tricks') {
      set(trickName, '');
      leaf = album && s.night?.stamps.length ? trickLeaves : 0;
      mischief();
    }
    if (mode === 'map') {
      // Match reading and keyboard focus order to the diagram. Don't
      // reshuffle buttons on every tick while a player has one focused.
      const stops = $('.vdc-stops');
      if (stops.dataset.layout !== String(plan(s).layout)) {
        for (const index of plan(s).tiles) stops.append($('[data-stop="' + index + '"]'));
        stops.dataset.layout = String(plan(s).layout);
      }
      if (!map) map = stage($('[data-fold]'), { compact: true });
      map.resize($('.vdc-fold').clientWidth, $('.vdc-fold').clientHeight);
      drawMap();
      till = win.performance.now();
    }
    paper.scrollTop = 0;
    $('[data-close]').focus({ preventScroll: true });
  }
  function mapTitle() {
    if (paused) return 'Waiting…';
    if (!enabled) return 'Get ready…';
    return s?.night?.at && !s.parade ? 'Stamps · ' + s.night.stamps.length + '/3' : 'Angsana';
  }
  const inviteButton = $('[data-rally]');
  const mapButton = $('[data-open=map]');
  function drawMap() {
    set(pageTitle, mapTitle());
    const available = s.cats.length > 1 && !s.won;
    const myCall = s.invites?.find((p) => p.id === s.me);
    // While a nearby call exists its portrait is the only invitation.
    // Don't show a disabled duplicate or move anyone without a tap.
    const occupied = s.invites?.some((p) => p.area === plan(s).district(me).index);
    inviteButton.hidden = !available || (!myCall && (s.resting || !!occupied));
    const words = myCall ? 'Clear call' : 'Call the cats';
    inviteButton.setAttribute('aria-label', words);
    inviteButton.title = words;
    set(inviteButton.querySelector('span'), myCall ? 'Cancel' : 'Call');
    sketch(inviteButton.querySelector('canvas'), myCall ? 'pin' : 'call', look, style);
    map.render(s, { time: s.t, track: s.me, still: motion.checked });
    const fair = !!s.night?.at && !s.parade;
    const ready = fair && !festival(s);
    for (const b of $$('[data-stop]')) {
      const i = Number(b.dataset.stop);
      const returning = LOST[me.item]?.to === i;
      b.classList.toggle('vdc-here', plan(s).district(me).index === i);
      const stall = fair && s.night.order.includes(i);
      const gather = ready && i === 4;
      const done = fair ? s.night.stamps.includes(i) : lit(s, i);
      b.classList.toggle('vdc-lit', done);
      b.toggleAttribute('data-stamp', stall || gather);
      b.toggleAttribute('data-quiet', fair && !stall && !gather && !returning);
      const call = s.invites?.find((p) => p.area === i && p.id !== s.me);
      b.toggleAttribute('data-called', Boolean(call));
      const name = call ? 'Join ' + call.name : '';
      if (call) b.style.setProperty('--caller', LOOKS[call.look].colour);
      const line = b.querySelector('small');
      let label = '';
      let art = done ? 'lantern' : symbols[i];
      let detail = STREETS[i].name + ', ' + (fair ? 'Walk here' : localTask(s, i));
      if (call) {
        label = name;
        art = 'cat-' + call.look;
        detail = name + ' at ' + STREETS[i].name;
      } else if (returning) {
        art = me.item;
        detail = prompt(s, me);
      } else if (gather) {
        label = 'Meet Kaya';
        art = 'kaya';
        detail = STREETS[i].name + ', ' + label;
      } else if (stall) {
        label = i === 0 ? 'Tin phone' : stalls[i].title;
        art = sealKey(s, i);
        detail = stallLabel(i);
      }
      line.hidden = !label;
      set(line, label);
      sketch(b.querySelector('canvas'), art, call?.look, call && s.cats.find((cat) => cat.id === call.id)?.style);
      b.setAttribute('aria-label', detail);
      b.title = name || detail;
    }
  }
  function orderFromSheet(command) {
    // If the host goes away, preserve the player's place on the map.
    // Never replay a stale tap on reconnect. Solo resumes on dismissal.
    if (!canAct()) return;
    if (solo) {
      show('');
      input(command);
    } else if (input(command) !== false) show('');
  }
  function walkTo(p) {
    if (!canAct()) return;
    if (me.on === 'boat' && (p.id || plan(s).district(p).index !== 5)) {
      show('');
      message('Dock the boat first.');
      return;
    }
    orderFromSheet({ kind: 'go', x: Math.round(p.x), z: Math.round(p.z) });
  }
  inviteButton.addEventListener('click', () => {
    if (s?.cats.length > 1) orderFromSheet({ kind: 'rally' });
  });
  const fold = $('[data-fold]');
  fold.addEventListener('click', (e) => {
    const { x, y } = localPoint(fold, e);
    const target = map.point(x, y);
    const gap = (pin) => Math.hypot(target.x - pin.x, (target.z - pin.z) * SLOPE) * map.coords().k;
    const nearby = (s.invites ?? []).filter((pin) => pin.id !== s.me && gap(pin) < 21).sort((a, b) => gap(a) - gap(b));
    const i = plan(s).district(target).index;
    const meet = i === 4 && s.night?.at && !s.parade && !festival(s);
    const deliver = openStall(s, i) && LOST[me.item]?.to === i;
    const stop = meet || deliver ? plan(s).STOPS[i] : stallTarget(s, i, me);
    walkTo(nearby[0] ?? stop ?? target);
  });
  const mapSize = new win.ResizeObserver(() => {
    if (!map || mode !== 'map' || !s) return;
    const { w, h } = map.coords(),
      box = fold.parentElement;
    if (w === box.clientWidth && h === box.clientHeight) return;
    map.resize(box.clientWidth, box.clientHeight);
    drawMap();
  });
  mapSize.observe(fold);
  for (const node of $$('[data-stop]'))
    node.addEventListener('click', () => {
      const i = Number(node.dataset.stop);
      const call = s.invites?.find((p) => p.area === i && p.id !== s.me);
      if (call) walkTo(call);
      else if (i === 4 && s.parade && !s.won) walkTo(PARADE[s.parade - 1]);
      else if (LOST[me.item]?.to === i) walkTo(plan(s).STOPS[i]);
      else walkTo(stallTarget(s, i, me) ?? (i === 0 && s.rain ? s.kaya : plan(s).STOPS[i]));
    });
  for (const b of $$('[data-open]')) b.addEventListener('click', () => show(b.dataset.open, b));
  $('[data-back]').addEventListener('click', () => show('job'));
  for (const b of $$('[data-close]')) b.addEventListener('click', () => show(''));
  for (const b of $$('[data-style]'))
    b.addEventListener('click', () => {
      view.select(b.dataset.style);
      show('');
    });
  for (const b of $$('[data-zoom]'))
    b.addEventListener('click', () => {
      zoom = clamp(zoom + Number(b.dataset.zoom) * 0.145, 0.72, 1.62);
      show('');
    });
  for (const b of $$('[data-pick]'))
    b.addEventListener('click', () => {
      selected = b.dataset.pick;
      notebook();
    });
  for (const b of $$('[data-trick-key]'))
    b.addEventListener('click', () => {
      const label = b.getAttribute('aria-label');
      set(trickName, trickName.textContent === label ? '' : label);
    });
  $('[data-turn]').addEventListener('click', () => {
    set(trickName, '');
    leaf = (leaf + 1) % leaves();
    mischief();
  });
  seek.addEventListener('click', () => walkTo(destination(s, me, selected)));
  hint.addEventListener('click', () => hintState(clue.hidden));
  for (const b of $$('[data-stall]'))
    b.addEventListener('click', () => {
      visiting = s.night.order[Number(b.dataset.stall)];
      notebook();
    });
  visit.addEventListener('click', () => {
    const i = festival(s) ? visiting : 4;
    if (i !== 4 && !openStall(s, i)) {
      visiting = undefined;
      notebook();
      return;
    }
    if (me.on === 'boat' && i !== 5) return orderFromSheet({ kind: 'paw' });
    const point = i === 4 ? plan(s).STOPS[4] : stallTarget(s, i, me);
    if (point) walkTo(point);
  });
  shade.addEventListener('click', (e) => {
    if (e.target === shade) show('');
  });
  $('[data-new]').addEventListener('click', () => {
    if (solo) {
      show('');
      solo.reset();
    }
  });
  if (solo) {
    $('[data-score]').checked = solo.settings.music;
    $('[data-fx]').checked = solo.settings.effects;
    for (const k of ['[data-score]', '[data-fx]'])
      $(k).addEventListener('change', () => solo.volume($('[data-score]').checked, $('[data-fx]').checked));
  }
  land.addEventListener('click', (e) => {
    if (!live()) return;
    const msg = view.pick(e);
    if (msg) input(msg);
  });
  panel.addEventListener('contextmenu', (e) => e.preventDefault());

  function render(now) {
    raf = 0;
    if (!s || root.hidden || doc.hidden || !panel.isConnected) return;
    raf = win.requestAnimationFrame(render);
    if (now > until) news.hidden = true;
    if (mode === 'map' && now - till > 130) {
      drawMap();
      till = now;
    }
    if (mode && last) return;
    if (now - last < (motion.checked ? 46 : compact ? 21 : 14)) return;
    const frame = motion.checked ? s : blend(s, prev, now - received);
    view.draw(frame, {
      dt: clamp(now - last, 1, 95),
      time: paused ? s.t : s.t + clamp(now - received, 0, 50),
      still: motion.checked || paused,
      zoom,
    });
    last = now;
  }
  function wake() {
    if (!raf && !doc.hidden && s && !root.hidden) raf = win.requestAnimationFrame(render);
  }
  function visibility() {
    if (doc.hidden) {
      move.stop();
      if (solo && liveWhenVisible() && !mode) show('menu');
    } else wake();
  }
  const liveWhenVisible = () => s && enabled && !s.won && !root.hidden;
  doc.addEventListener('visibilitychange', visibility);
  function update(state, active, opts = {}) {
    const self = opts.self;
    if (grip && root.hidden && self && (gripLook !== self.look || gripStyle !== self.style)) {
      gripLook = self.look;
      gripStyle = self.style;
      drawGrip(grip, gripLook, gripStyle);
    }
    if (!state || root.hidden) {
      if (enabled) move.stop();
      enabled = false;
      s = null;
      prev = null;
      return;
    }
    if (round !== opts.round || state.t < (s?.t ?? 0)) {
      round = opts.round;
      selected = '';
      prev = null;
      s = null;
      event = 0;
      beat = '';
      arrived = '';
      last = 0;
      until = 0;
      mode = '';
      shade.hidden = true;
      panel.dataset.sheet = '';
      sign.hidden = true;
    }
    if (!s || active !== enabled || paused !== !!opts.paused) {
      const disabled = !active || !!opts.paused;
      if (disabled) move.stop();
      enabled = active;
      paused = !!opts.paused;
      for (const b of gameButtons) b.disabled = disabled;
      fold.setAttribute('aria-disabled', String(disabled));
      if (mode === 'map') set(pageTitle, mapTitle());
    }
    received = win.performance.now();
    prev = s;
    s = state;
    me = s.cats.find((p) => p.id === s.me);
    if (!me) return;
    if (s.night?.stamps.length && s.night.stamps.length !== prev?.night?.stamps.length) {
      album = collectStamps(s.night);
      if (mode === 'tricks') mischief();
    }
    if (me.look !== look || me.style !== style) {
      look = me.look;
      style = me.style;
      portrait(face, look, style);
      const badge = $('[data-badge]').getContext('2d');
      badge.clearRect(0, 0, 56, 56);
      collarBadge(badge, look, 28, 28, 56);
      locationBadge.setAttribute('aria-description', LOOKS[look].name + ' badge');
      drawStamps(panel, look, style);
      sketch($('[data-motion=meow]'), 'meow', look, style);
      panel.style.setProperty('--coat', LOOKS[look].colour);
    }
    const area = plan(s).district(me);
    set(
      areaName,
      festival(s) && !me.item ? (openStall(s, area.index) ? stalls[area.index].title : 'Kaya’s stamps') : area.name,
    );
    const goal = prompt(s, me);
    set(label, goal);
    const description = 'Kaya’s notebook. ' + area.name + '. ' + goal;
    if (locationBadge.getAttribute('aria-label') !== description) {
      locationBadge.title = goal;
      locationBadge.setAttribute('aria-label', description);
    }
    const art = actionArt(s.prompt, me);
    const splashing = me.on === 'boat' && openStall(s, 5);
    const jumpName = splashing ? 'Splash' : 'Jump';
    if (jumpButton.getAttribute('aria-label') !== jumpName) {
      jumpButton.setAttribute('aria-label', jumpName);
      jumpButton.title = jumpName + ' (Space)';
    }
    sketch(jumpDrawing, splashing ? 'splash' : 'jump', look, style);
    sketch(actionDrawing, art, look, style);
    set(paw, verb(s.prompt));
    if (actionButton.title !== s.prompt.label) {
      actionButton.title = s.prompt.label;
      actionButton.setAttribute('aria-label', s.prompt.label);
    }
    actionButton.dataset.symbol = art;
    panel.dataset.action = s.prompt.act;
    panel.toggleAttribute('data-won', s.won);
    illustrate(wishes, progress(s, area.index, me), goal, look, style);
    if (area.id !== arrived) {
      arrived = area.id;
      selected = '';
    }
    const calls = (s.invites ?? []).filter((p) => p.id !== s.me);
    mapButton.toggleAttribute('data-called', calls.length > 0);
    mapButton.setAttribute('aria-label', calls.length ? 'Estate map, ' + calls.length + ' calls' : 'Estate map');
    const lastCall = calls.at(-1);
    callBadge.hidden = !lastCall;
    if (lastCall)
      sketch(callBadge, 'cat-' + lastCall.look, lastCall.look, s.cats.find((cat) => cat.id === lastCall.id)?.style);
    if (lastCall && !prev?.invites?.some((p) => p.id === lastCall.id && p.until === lastCall.until)) {
      message(lastCall.name + ' · ' + shortPlaces[lastCall.area], 2400);
    }
    if (mode === 'job') notebook();
    if (mode === 'tricks' && s.tricks !== prev?.tricks) mischief();
    const sheet = area.id === 'school' ? notation(s.band) : '';
    if (beat !== sheet) {
      sign.innerHTML = sheet;
      sign.hidden = !sheet;
      beat = sheet;
    }
    for (const e of s.events) {
      if (e.n <= event) continue;
      event = e.n;
      if (e.word && ['gift', 'light', 'trick', 'home', 'parade'].includes(e.kind)) message(e.word, e.ms);
      if (e.kind === 'caught' && e.who === s.me) message('Caught!');
    }
    if (!enabled || paused) message(paused ? 'Waiting for the room…' : 'Get ready…', 450);
    if (s.won) {
      if (mode) show('');
      message('Kaya’s home!', 850);
    }
    wake();
  }
  return {
    update,
    camera: view.camera,
    dispose() {
      upright.removeEventListener('change', layout);
      grip?.remove();
      move.dispose();
      mapSize.disconnect();
      win.cancelAnimationFrame(raf);
      view.dispose();
      doc.removeEventListener('visibilitychange', visibility);
      panel.remove();
    },
  };
}

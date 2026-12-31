/** The phone: a stick, one button and a picture that follows you, with a panel for each puzzle. */
import { LOOKS } from '../../looks.mjs';
import { icon } from '../bethlehem-dossier/icons.mjs';
import { mountThumbstick } from '../bethlehem-dossier/phone.mjs';
import { arrowTo } from '../bethlehem-dossier/view.mjs';
import { LAST_PAGES, PARTS, TAKE_JOB, coverText, nextPart, phoneLine, placeName } from './copy.mjs';
import { mountGuardPhone } from './guardroom.mjs';
import { mountHand } from './garden-hand.mjs';
import { mountBook } from './book.mjs';
import { paintLocks } from './board.mjs';
import { makerOf, purse, waxMark } from './crew-marks.mjs';
import { GARDEN_PANELS } from './garden-panels.mjs';
import { HOUSE_PANELS } from './house-panels.mjs';
import { SEATED, mapOf, walk } from './maps.mjs';
import { markFor } from './marks.mjs';
import { createScenes, sceneTags } from './scenes.mjs';
import { READY_FRAMES } from './timeline.mjs';

const SEND_MS = 60;
const KEEP_MS = 220;
/** A tap meant for the story must not land on the game behind it. */
const SETTLE_MS = 600;
/** How long something said to this player stays up. */
const SAY_MS = 4_000;
const POUCH = ['No silver yet', 'Your silver', 'Your pouch is empty'];
const PANELS = { ...GARDEN_PANELS, ...HOUSE_PANELS };

export function mountPhone(root, { input }) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./past.css', import.meta.url).href}"><link rel="stylesheet" href="${new URL('./story.css', import.meta.url).href}">
  <div class="nc-phone gp-phone" data-stage="story">
    <div class="gp-scene" aria-hidden="true"></div>
    <p class="nc-nopicture">Find yourself on the TV. Follow the arrow.</p><div class="nc-tags"></div><span class="nc-aim" aria-hidden="true" hidden><i>${icon('aim')}</i><b></b></span>
    <header><ul></ul><p class="nc-goal-line"></p><div><i class="gp-pouch" role="img"></i><button type="button" data-book aria-label="Story so far" hidden>${icon('archive')} Story</button></div></header>
    <p class="gp-say" role="status" hidden></p>
    <footer><div class="nc-stick" role="application" aria-label="Walk. You can also use the arrow keys."><i></i></div>
      <button type="button" class="gp-tirzah" hidden></button>
      <button type="button" class="nc-act-button"><span data-icon></span><b></b></button></footer>
    <section class="nc-panel" hidden><h2></h2><div class="gp-body"></div><button type="button" data-leave>Step away</button></section>
    <button type="button" class="nc-hint" data-at="walk" aria-label="Hint" aria-expanded="false" hidden>?</button><p class="nc-scrap" data-at="walk" role="status" hidden></p>
    <div class="gp-guard" hidden></div>
    <section class="nc-cover"><div class="gp-mine" hidden></div>${purse(1).replace('<i ', '<i hidden ')}<h2></h2><p></p><button type="button" class="nc-go" data-take hidden>${TAKE_JOB.button}</button><div class="gp-coins" aria-hidden="true" hidden>${'<i></i>'.repeat(10)}</div></section>
  </div>`;
  const find = selector => root.querySelector(selector);
  const phone = find('.nc-phone');
  const holder = find('.gp-scene');
  const actButton = find('.nc-act-button');
  const tirzah = find('.gp-tirzah');
  const panel = find('.nc-panel');
  const cover = find('.nc-cover');
  const table = find('.gp-guard');
  let guard;
  const tags = sceneTags(root);
  const still = view.matchMedia('(prefers-reduced-motion: reduce)');
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  let state;
  let enabled = false;
  let paused = false;
  let stick = { x: 0, y: 0 };
  let sent = { x: 0, y: 0 };
  let sentAt = 0;
  let me = null;
  let part;
  let size = { width: 1, height: 1 };
  // What covers the picture: the foot of the header, and the boxes of the stick and the buttons.
  let headerFoot = 0;
  let blocks = [];
  let activity;
  let activityKey;
  let said = 0;
  let sayUntil = 0;
  let last = performance.now();
  let frame;
  /** Frames spent behind a story page, and the part already built there. */
  let covered = 0;
  let built;
  const send = value => (enabled ? input(value) : false);

  const hand = mountHand(phone);
  const book = mountBook(phone, () => { thumb.lose(); showScrap(false); });
  const thumb = mountThumbstick(find('.nc-stick'), next => { stick = next; }, () => book.reading() || state?.part === 2);
  /** Send changes promptly, repeat while held, and always deliver the stop. */
  function flush(now) {
    const changed = stick.x !== sent.x || stick.y !== sent.y;
    const moving = stick.x || stick.y;
    if (!enabled || (!changed && !moving) || now - sentAt < (changed ? SEND_MS : KEEP_MS)) return;
    if (send({ kind: 'move', ...stick }) !== false) sent = stick;
    sentAt = now;
  }
  let settled = 0;
  /** Act on touch rather than release. The button is used while walking. */
  function onPress(button, run) {
    const press = event => { event.preventDefault(); if (performance.now() >= settled) run(); };
    button.addEventListener('pointerdown', press);
    button.addEventListener('keydown', event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) press(event); });
  }
  onPress(actButton, () => send({ kind: 'act' }));
  onPress(tirzah, () => send({ kind: 'tirzah', still: !state?.act?.still }));
  find('[data-leave]').addEventListener('click', () => send({ kind: 'leave' }));
  find('[data-take]').addEventListener('click', () => send({ kind: 'take' }));
  const hint = find('.nc-hint');
  const scrap = find('.nc-scrap');
  const arrow = find('.nc-aim');
  let read;
  function showScrap(shown) { scrap.hidden = !shown; hint.setAttribute('aria-expanded', String(shown)); text(hint, shown ? '×' : '?'); countHint(); }
  /** The host counts the hints that somebody has read. */
  function countHint() {
    const words = scrap.hidden ? '' : scrap.textContent;
    if (words && words !== read && send({ kind: 'hint' }) !== false) read = words;
  }
  hint.addEventListener('click', () => showScrap(scrap.hidden));
  scrap.addEventListener('click', () => showScrap(false));
  phone.addEventListener('contextmenu', event => event.preventDefault());

  const scenes = createScenes(holder, { follow: true }, drawing => phone.toggleAttribute('data-flat', !drawing));
  scenes.setStill(still.matches);
  function resize() {
    if (!holder.clientWidth) return;
    size = { width: holder.clientWidth, height: holder.clientHeight };
    scenes.resize(size.width, size.height, Math.min(2, view.devicePixelRatio || 1));
  }
  /** An iPhone cannot be asked to rotate, so an upright page lays itself on its side. */
  function turn() { phone.toggleAttribute('data-turned', view.innerHeight > view.innerWidth); }
  view.addEventListener('resize', turn);
  turn();
  const observer = new view.ResizeObserver(resize);
  observer.observe(holder);

  function paintCover() {
    const { stage, you, job, dark, page } = state;
    const shown = stage !== 'play' || you.out;
    if (shown && cover.hidden) thumb.lose();
    if (!shown && !cover.hidden) settled = performance.now() + SETTLE_MS;
    cover.hidden = !shown;
    if (!shown) return;
    cover.toggleAttribute('data-dark', Boolean(dark));
    const paid = job && job.t !== null;
    cover.toggleAttribute('data-job', Boolean(job && !paid));
    text(cover.querySelector('h2'), stage === 'play' ? 'You are home.' : job ? (paid ? TAKE_JOB.done : TAKE_JOB.goal) : coverText(state));
    text(cover.querySelector('p'), dark ? '' : stage === 'play' ? 'Wait for the others.' : job ? (job.mine && !paid ? 'Waiting for the others…' : '') : page === 'judas' ? 'Then hold your phone sideways, like this.' : LAST_PAGES.includes(page) && page !== 'notes' ? 'You can read Luke 24 tonight.' : '');
    // The first button anyone presses: it presses their own mark into the wax.
    const mine = find('.gp-mine');
    const cracked = page === 'seal' && state.memory;
    mine.hidden = !cracked && (!job || paid);
    if (cracked && mine.dataset.key !== 'seal' + you.look) {
      mine.dataset.key = 'seal' + you.look;
      mine.innerHTML = waxMark(you.look, 'cracked');
    } else if (job && !paid) {
      const key = `${you.look}${job.mine}`;
      if (mine.dataset.key !== key) { mine.dataset.key = key; mine.innerHTML = `${waxMark(you.look, job.mine ? '' : 'empty')}<span>Your mark: ${makerOf(you.look)[0]}</span>`; }
    }
    // The silver goes here at the same moment as on the TV. No words: the TV has them.
    const silver = cover.querySelector('.gp-purse');
    silver.hidden = page !== 'paid' && page !== 'pouch';
    silver.dataset.pouch = page === 'paid' ? 'gone' : '1';
    find('[data-take]').hidden = !job || Boolean(job.mine) || paid;
    find('.gp-coins').hidden = !paid;
  }

  /** Read once a packet, because asking makes the browser lay out the page. Offsets ignore the turn of an upright page. */
  function measure() {
    if (!phone.clientWidth) return;
    const boxOf = ({ offsetParent, offsetLeft, offsetTop, offsetWidth, offsetHeight }) => {
      const [x, y] = offsetParent === phone ? [offsetLeft, offsetTop] : [offsetLeft + offsetParent.offsetLeft, offsetTop + offsetParent.offsetTop];
      return [x, y, x + offsetWidth, y + offsetHeight];
    };
    headerFoot = boxOf(find('header'))[3];
    blocks = [find('.nc-stick'), ...(state.prompt ? [actButton] : []), tirzah, hint, scrap].filter(node => !node.hidden).map(boxOf);
  }
  function closeActivity() {
    const old = activity;
    activity = activityKey = undefined;
    try { old?.dispose?.(); } catch (error) { console.error('A close-up did not close cleanly.', error); }
  }

  function paint() {
    const { you, prompt, act } = state;
    phone.style.setProperty('--look', LOOKS[you.look].colour);
    phone.dataset.stage = state.stage;
    phone.dataset.part = state.part;
    paintCover();
    table.hidden = state.part !== 2 || state.stage !== 'play';
    if (table.hidden && guard) {
      guard.dispose();
      guard = null;
    }
    if (state.part === 2) {
      if (table.hidden) return;
      if (!guard) {
        thumb.lose();
        closeActivity();
        guard = mountGuardPhone(table, send, book.open);
      }
      guard.update(state);
      return;
    }
    paintLocks(find('header ul'), state);
    const pouch = find('.gp-pouch');
    pouch.dataset.pouch = you.pouch;
    pouch.setAttribute('aria-label', POUCH[you.pouch]);
    const line = find('.nc-goal-line');
    line.toggleAttribute('data-title', Boolean(state.title));
    text(line, state.title ? PARTS[state.part].title : paused ? 'Waiting for the TV and the others…' : phoneLine(state));
    if (you.say && you.say[0] !== said) { [said] = you.say; text(find('.gp-say'), you.say[1]); sayUntil = performance.now() + SAY_MS; }
    find('.gp-say').hidden = performance.now() > sayUntil || state.stage !== 'play';
    const label = prompt?.label ?? '';
    actButton.disabled = !prompt || Boolean(prompt.busy);
    if (actButton.dataset.label !== label) {
      actButton.dataset.label = label;
      text(actButton.querySelector('b'), label);
      actButton.querySelector('[data-icon]').innerHTML = prompt ? markFor(prompt.id ?? 'put') : '';
    }
    tirzah.hidden = !(act?.kind === 'beam' && act.alone);
    text(tirzah, act?.still ? 'Tirzah stands still' : 'Tirzah walks with you');
    const open = state.stage === 'play' && !SEATED.includes(act?.kind) && PANELS[act?.kind] ? act : null;
    // Another puzzle has another hint, so close the last one.
    const nudge = state.stage === 'play' ? state.hint : null;
    if (hint.dataset.open !== String(open?.kind)) { hint.dataset.open = String(open?.kind); showScrap(false); }
    hint.hidden = !nudge;
    hint.dataset.at = scrap.dataset.at = open ? 'panel' : 'walk';
    if (!nudge) showScrap(false);
    text(scrap, nudge ?? '');
    countHint();
    measure();
    if (!open) { panel.hidden = true; closeActivity(); return; }
    text(panel.querySelector('h2'), phoneLine(state));
    // Everyone counts from where they stand, so there is nowhere to step away from.
    find('[data-leave]').hidden = !you.at;
    if (activityKey !== open.kind) {
      closeActivity();
      activityKey = open.kind;
      const body = find('.gp-body');
      body.replaceChildren();
      body.dataset.kind = open.kind;
      panel.hidden = false;
      thumb.lose();
      try { activity = PANELS[open.kind](body, send); } catch (error) { activityKey = undefined; throw error; }
    }
    // One that broke is opened again with the next packet.
    try { activity?.update(open, state); } catch (error) { closeActivity(); throw error; }
  }

  /** A gold arrow leads to the next job until its gold ring can be seen. */
  function pointFlat(self, map) {
    const { aim, aimAt = aim } = state;
    const spot = Array.isArray(aimAt) ? { x: aimAt[0], z: aimAt[1] } : map.stations.find(({ id }) => id === aim);
    const [dx, dz] = spot ? [spot.x - self.x, spot.z - self.z] : [0, 0];
    arrow.hidden = !spot || Math.hypot(dx, dz) < 0.8;
    if (arrow.hidden) return;
    // The way to push the stick, in the middle of the screen, with how far it is.
    const angle = Math.atan2(dx + dz, dx - dz);
    arrow.style.transform = `translate(${size.width / 2}px, ${headerFoot + (size.height - headerFoot) * 0.34}px) translate(-50%, -50%)`;
    arrow.firstElementChild.style.transform = `rotate(${angle}rad)`;
    arrow.dataset.side = 'below';
    text(arrow.lastElementChild, `${placeName(aim, state)} ${Math.round(Math.hypot(dx, dz))} steps`.trim());
  }
  function pointTheWay(self, map) {
    const { aim, aimAt = aim } = state;
    const spot = Array.isArray(aimAt) ? { x: aimAt[0], z: aimAt[1] } : map.stations.find(({ id }) => id === aim);
    const at = spot && arrowTo(scenes.project(self.x, self.z, 0.9), scenes.project(spot.x, spot.z, 0.3), [30, headerFoot + 20, size.width - 30, size.height - 30], blocks);
    arrow.hidden = !at;
    if (!at) return spot ? { ...scenes.project(spot.x, spot.z, 1.9), name: placeName(aim, state) } : null;
    arrow.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
    arrow.firstElementChild.style.transform = `rotate(${at.angle}rad)`;
    arrow.dataset.side = at.x > size.width - 130 ? 'left' : at.x < 130 ? 'right' : at.y > size.height / 2 ? 'above' : 'below';
    text(arrow.lastElementChild, placeName(aim, state));
    return null;
  }

  function drawFrame(now) {
    frame = view.requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!state) return;
    if (state.stage === 'story' || state.stage === 'job' || state.part === 2) {
      const next = nextPart(state);
      if (built !== next && ++covered >= READY_FRAMES) { built = next; covered = 0; scenes.prepare(next); }
    }
    if (state.stage !== 'play' || state.part === 2 || state.you.out || !panel.hidden || book.reading()) return;
    built = state.part;
    const { you, act } = state;
    const map = mapOf(state.part, state.room);
    // Walk at once on this phone, then settle onto the host's position.
    const walking = enabled && !you.at && !you.auto && (stick.x || stick.y);
    if (!me || part !== state.part || Math.hypot(me.x - you.x, me.z - you.z) > 1.6 || you.at) me = { x: you.x, z: you.z, d: you.d };
    part = state.part;
    if (walking) {
      const next = walk(me, stick, seconds, map, you.item);
      if (Math.hypot(next.x - me.x, next.z - me.z) > 0.002) me.d = Math.atan2(next.x - me.x, next.z - me.z);
      me.x = next.x;
      me.z = next.z;
    }
    const pull = 1 - Math.exp(-(walking ? 1.5 : 7) * seconds);
    me.x += (you.x - me.x) * pull;
    me.z += (you.z - me.z) * pull;
    const self = { ...you, x: me.x, z: me.z, d: me.d, w: Number(Boolean(walking)) };
    // Whoever carries the beam sees all of it.
    const drawn = scenes.draw({ ...state, people: [self, ...state.others] }, seconds, { self, prompt: state.prompt?.id, zoom: act?.kind === 'beam' ? 0.72 : 1 });
    tags.begin();
    const goal = drawn && pointTheWay(self, map);
    if (!drawn) pointFlat(self, map);
    if (goal?.name) tags.place('goal', { x: goal.x, y: Math.max(goal.y, headerFoot + 34) }, goal.name, 'nc-place nc-bring', node => { node.textContent = goal.name; }, true);
    for (const person of drawn ? [self, ...state.others] : []) {
      const shown = person.b && scenes.clerkAt(person.look);
      if (shown) tags.place(person.look, scenes.project(shown.x, shown.z, 1.75), person.b, 'nc-clerk', node => { node.style.setProperty('--look', LOOKS[person.look].colour); node.innerHTML = `<i>${markFor(person.b)}</i>`; });
    }
    tags.end();
  }
  frame = view.requestAnimationFrame(drawFrame);
  // Steering has its own timer, so a phone that draws slowly still walks smoothly on the TV.
  const steering = view.setInterval(() => flush(performance.now()), 30);

  return {
    update(next, active, { paused: waiting = false } = {}) {
      paused = waiting;
      // A thumb that is still down when a dropped connection returns goes on walking.
      if (!active && !waiting) thumb.lose();
      if (enabled && !active) sent = { x: 0, y: 0 };
      enabled = active;
      if (!next) return;
      state = next;
      book.update(next);
      hand.update(next);
      paint();
    },
    dispose() {
      view.cancelAnimationFrame(frame);
      view.clearInterval(steering);
      observer.disconnect();
      view.removeEventListener('resize', turn);
      thumb.dispose();
      closeActivity();
      guard?.dispose();
      hand.dispose();
      scenes.dispose();
      root.replaceChildren();
    },
  };
}

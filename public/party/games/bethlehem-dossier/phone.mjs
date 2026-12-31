import { LOOKS } from '../../looks.mjs';
import { ACTIVITIES, paintClues } from './activities.mjs';
import { ENDING, LOST, PARTS, READ_MORE, ROAD_MEMORY, STATION_NAMES, STORY, boundFor, carryCard, clerkLine, clockText, marksOf, pressMemory, storyPage } from './copy.mjs';
import { icon, paintMarks } from './icons.mjs';
import { handprint, orderAct, paintOrder } from './order.mjs';
import { createSteadyStage } from './steady-stage.mjs';
import { createTags } from './tags.mjs';
import { localPoint } from './turn.mjs';
import { mapOf } from './town-map.mjs';
import { arrowTo, frameAll, guide } from './view.mjs';
import { SEATED, cellSpot, inStudy, sameFloor, walk } from './world.mjs';

const SEND_MS = 60;
const KEEP_MS = 220;
/** A tap meant for the story must not land on the game behind it. */
const SETTLE_MS = 600;
/** How long a phone says what its clerk has just picked up. */
const CARD_MS = 4_000;
/** Beyond this push a lamb bleats. */
const LOUD = 0.6;
/** A page is on the screen after this many frames. */
const READY_FRAMES = 3;
/** Space for the badge over someone's head, in pixels. */
const TAG = 36;
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const round3 = value => Math.round(value * 1000) / 1000;

export function mountThumbstick(pad, onChange, reading = () => false) {
  const knob = pad.querySelector('i');
  let pointer = null;
  const held = new Set();
  function set(x, y) {
    const length = Math.hypot(x, y);
    const scale = length > 1 ? 1 / length : 1;
    const next = length < 0.14 ? { x: 0, y: 0 } : { x: round3(x * scale), y: round3(y * scale) };
    // With a lamb in hand the knob follows the thumb exactly, so its red band tells the truth.
    const travel = pad.hasAttribute('data-soft') ? pad.clientWidth * 0.36 : 34;
    knob.style.transform = `translate(${next.x * travel}px, ${next.y * travel}px)`;
    pad.toggleAttribute('data-loud', Math.hypot(next.x, next.y) > LOUD);
    onChange(next);
  }
  const steer = event => {
    if (event.pointerId !== pointer) return;
    const at = localPoint(event, pad);
    const reach = at.width * 0.36;
    set((at.x - at.width / 2) / reach, (at.y - at.height / 2) / reach);
  };
  const release = event => { if (event.pointerId === pointer) { pointer = null; set(0, 0); } };
  pad.addEventListener('pointerdown', event => { if (pointer === null) { pointer = event.pointerId; pad.setPointerCapture(pointer); steer(event); } });
  pad.addEventListener('pointermove', steer);
  pad.addEventListener('lostpointercapture', release);
  pad.addEventListener('pointercancel', release);
  const keys = event => {
    if (reading() || !KEYS[event.key]) return;
    event.preventDefault();
    if (event.type === 'keydown') held.add(event.key); else held.delete(event.key);
    let x = 0;
    let y = 0;
    for (const key of held) { x += KEYS[key][0]; y += KEYS[key][1]; }
    set(x, y);
  };
  const lose = () => { held.clear(); pointer = null; set(0, 0); };
  const view = pad.ownerDocument.defaultView;
  view.addEventListener('keydown', keys);
  view.addEventListener('keyup', keys);
  view.addEventListener('blur', lose);
  return { lose, dispose() { view.removeEventListener('keydown', keys); view.removeEventListener('keyup', keys); view.removeEventListener('blur', lose); } };
}

export function mountPhone(root, { input }) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./dossier.css', import.meta.url).href}">${['activities', 'instruments', 'together', 'escape', 'village', 'order'].map(name => `<link rel="stylesheet" href="${new URL(`./${name}.css`, import.meta.url).href}">`).join('')}
  <div class="nc-phone" data-stage="intro">
    <canvas class="nc-canvas" aria-label="The room around your clerk"></canvas>
    <p class="nc-nopicture">Your clerk is on the TV. The stick and the button still work here.</p><div class="nc-tags"></div><div class="nc-edge" aria-hidden="true"></div><span class="nc-aim" aria-hidden="true" hidden><i>${icon('aim')}</i><b></b></span>
    <header><ul></ul><p class="nc-goal-line"></p><div><strong data-left></strong><button type="button" data-notes aria-haspopup="dialog" hidden></button></div></header>
    <div class="nc-card" role="status" hidden><i></i><p><strong></strong><span></span></p></div>
    <footer><div class="nc-stick" role="application" aria-label="Walk. You can also use the arrow keys."><i></i></div>
      <button type="button" class="nc-act-button"><span data-icon></span><b></b></button></footer>
    <section class="nc-panel" hidden><div class="nc-body"></div><button type="button" data-leave>Step away</button></section>
    <button type="button" class="nc-hint" aria-label="Hint" aria-expanded="false" hidden>?</button><p class="nc-scrap" role="status" hidden></p>
    <section class="nc-panel nc-note-sheet" role="dialog" aria-modal="true" aria-label="Clerk’s journal" data-clues hidden>
      <nav><button type="button" data-record></button><button type="button" data-story>Journal</button><button type="button" data-close>Close</button></nav>
      <div class="nc-record"><h2></h2><div class="nc-clues"></div><div class="nc-order-sheet"></div></div>
      <article class="nc-journal" hidden>
        <img alt="">
        <div aria-live="polite" aria-atomic="true" tabindex="0"><h2></h2><blockquote></blockquote><cite></cite></div>
        <nav aria-label="Journal pages"><button type="button" data-back aria-label="Previous scene">←</button><span></span><button type="button" data-forward aria-label="Next scene">→</button></nav>
      </article>
    </section>
    <section class="nc-cover"><div data-icon></div><h2></h2><p></p></section>
  </div>`;
  const find = selector => root.querySelector(selector);
  const phone = find('.nc-phone');
  let canvas = find('canvas');
  const actButton = find('.nc-act-button');
  const panel = find('.nc-panel');
  const notes = find('[data-clues]');
  const cover = find('.nc-cover');
  const tags = createTags(find('.nc-tags'));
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
  let blocks = [[0, 0, 0, 0]];
  let cardBox = null;
  let hintAt;
  // What this clerk had in hand, and until when the phone explains it.
  let carried;
  let cardUntil = 0;
  let activity;
  let activityKey;
  let covered = 0;
  let last = performance.now();
  let frame;
  const send = value => (enabled ? input(value) : false);

  const thumb = mountThumbstick(find('.nc-stick'), next => { stick = next; }, () => !notes.hidden);
  /** Send changes promptly, repeat while held, and always deliver the stop. */
  function flush(now) {
    const changed = stick.x !== sent.x || stick.y !== sent.y;
    const moving = stick.x || stick.y;
    if (!enabled || (!changed && !moving) || now - sentAt < (changed ? SEND_MS : KEEP_MS)) return;
    if (send({ kind: 'move', ...stick }) !== false) sent = stick;
    sentAt = now;
  }
  let settled = 0;
  const settle = () => { settled = performance.now() + SETTLE_MS; };
  const press = () => { if (performance.now() >= settled) send({ kind: 'act' }); };
  // Act on touch rather than release. The button is used while running.
  actButton.addEventListener('pointerdown', event => { event.preventDefault(); press(); });
  actButton.addEventListener('keydown', event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); press(); } });
  find('[data-leave]').addEventListener('click', () => send({ kind: 'leave' }));
  // The journal keeps its place on this phone alone. A new scene opens at the newest page.
  const book = find('.nc-journal');
  const record = find('[data-record]');
  const story = find('[data-story]');
  const notebook = find('[data-notes]');
  let pages = [];
  let page;
  function turnTo(index) {
    if (!pages[index]) return;
    page = index;
    const { image, text: line, verse, from } = pages[page];
    book.querySelector('img').src = image ?? '/assets/party/bethlehem-dossier/comic-04-twist-red-seal.webp';
    text(book.querySelector('h2'), line);
    text(book.querySelector('blockquote'), verse ?? '');
    text(book.querySelector('cite'), from ?? '');
    book.querySelector('div').scrollTop = 0;
    text(book.querySelector('span'), `${page + 1} / ${pages.length}`);
    const back = book.querySelector('[data-back]');
    const forward = book.querySelector('[data-forward]');
    const focus = document.activeElement;
    back.disabled = page === 0;
    forward.disabled = page === pages.length - 1;
    if (focus === back && back.disabled) forward.focus({ preventScroll: true });
    if (focus === forward && forward.disabled) back.focus({ preventScroll: true });
  }
  function showStory(reading) {
    book.hidden = !reading;
    find('.nc-record').hidden = reading;
    record.setAttribute('aria-pressed', String(!reading));
    story.setAttribute('aria-pressed', String(reading));
    if (reading) turnTo(page);
  }
  function toggleNotes(shown) {
    if (notes.hidden !== shown) return;
    notes.hidden = !shown;
    for (const node of phone.children) if (node !== notes) node.inert = shown;
    if (!shown) { settle(); notebook.focus({ preventScroll: true }); return; }
    thumb.lose();
    showScrap(false);
    const past = [...STORY, ...(state.journal ?? []).map(key => storyPage(key, state))];
    if (pages.length !== past.length) page = past.length - 1;
    pages = past;
    showStory(record.hidden);
    find('[data-close]').focus({ preventScroll: true });
  }
  notebook.addEventListener('click', () => toggleNotes(true));
  find('[data-close]').addEventListener('click', () => toggleNotes(false));
  record.addEventListener('click', () => showStory(false));
  story.addEventListener('click', () => showStory(true));
  find('[data-back]').addEventListener('click', () => turnTo(page - 1));
  find('[data-forward]').addEventListener('click', () => turnTo(page + 1));
  phone.addEventListener('keydown', event => {
    if (notes.hidden) return;
    if (event.key === 'Escape') toggleNotes(false);
    else if (!book.hidden && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      turnTo(page + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  const hint = find('.nc-hint');
  const scrap = find('.nc-scrap');
  const arrow = find('.nc-aim');
  let read;
  function showScrap(shown) { scrap.hidden = !shown; hint.setAttribute('aria-expanded', String(shown)); text(hint, shown ? '×' : '?'); countHint(); }
  /** The host counts the hints that somebody has read. */
  function countHint() {
    const said = scrap.hidden ? '' : scrap.textContent;
    if (said && said !== read && send({ kind: 'hint' }) !== false) read = said;
  }
  hint.addEventListener('click', () => showScrap(scrap.hidden));
  scrap.addEventListener('click', () => showScrap(false));
  const wake = event => { if (event.type === 'contextmenu') event.preventDefault(); };
  phone.addEventListener('contextmenu', wake);

  function resize() {
    if (!canvas.clientWidth) return;
    size = { width: canvas.clientWidth, height: canvas.clientHeight };
    stage.resize(size.width, size.height, Math.min(2, view.devicePixelRatio || 1));
  }
  /** An iPhone cannot be asked to rotate, so an upright page lays itself on its side. */
  function turn() { phone.toggleAttribute('data-turned', view.innerHeight > view.innerWidth); }
  view.addEventListener('resize', turn);
  turn();
  const observer = new view.ResizeObserver(resize);
  observer.observe(canvas);
  // The stick and the buttons work with or without a picture.
  const stage = createSteadyStage(canvas, { follow: true }, (next, drawing) => {
    observer.unobserve(canvas);
    canvas = next;
    observer.observe(canvas);
    phone.toggleAttribute('data-flat', !drawing);
  });
  stage.setStill(still.matches);

  function paintCover() {
    const { stage: page, you, won } = state;
    const shown = page === 'play' ? you.out : !orderAct(state);
    // Lift the thumb for the story, so nobody walks blindly out of it.
    if (shown && cover.hidden) thumb.lose();
    if (!shown && !cover.hidden) settle();
    cover.hidden = !shown;
    if (!shown) return;
    const done = page === 'end';
    const watching = page !== 'play';
    const recall = page === 'story' && state.page === 'turn';
    const memory = recall ? pressMemory(state) : ROAD_MEMORY[state.road];
    const print = recall && state.ink;
    const mark = print ? `hand${you.look}` : state.road ?? (watching ? 'letter' : 'open');
    if (cover.dataset.mark !== mark) {
      cover.dataset.mark = mark;
      const seal = cover.querySelector('[data-icon]');
      if (print) seal.replaceChildren(handprint(you.look));
      else seal.innerHTML = icon(mark);
    }
    text(cover.querySelector('h2'), memory || (done && !won ? LOST.title : watching ? 'Look at the TV' : 'You’re out!'));
    text(cover.querySelector('p'), page === 'intro' ? 'Then hold your phone sideways, like this.' : page === 'end' && state.page === ENDING.at(-1) ? READ_MORE : watching ? '' : state.part === 3 ? 'Cheer the others along the road!' : 'Cheer the others through the door!');
  }

  /** Read once a packet, because asking makes the browser lay out the page. Offsets ignore the turn of an upright page. */
  function measure() {
    if (!phone.clientWidth) return;
    const boxOf = ({ offsetParent, offsetLeft, offsetTop, offsetWidth, offsetHeight }) => {
      const [x, y] = offsetParent === phone ? [offsetLeft, offsetTop] : [offsetLeft + offsetParent.offsetLeft, offsetTop + offsetParent.offsetTop];
      return [x, y, x + offsetWidth, y + offsetHeight];
    };
    headerFoot = boxOf(find('header'))[3];
    blocks = [find('.nc-stick'), ...(state.prompt ? [actButton] : []), hint, scrap].filter(node => !node.hidden).map(boxOf);
    const card = find('.nc-card');
    // The card stands in the middle of its own left edge.
    cardBox = card.hidden ? null : boxOf(card).map((at, n) => (n % 2 ? at : at - card.offsetWidth / 2));
  }

  function closeActivity() {
    const old = activity;
    activity = activityKey = undefined;
    try { old?.dispose?.(); } catch (error) { console.error('A close-up did not close cleanly.', error); }
  }

  function paint() {
    const { you, prompt, act, boots, order, clues = [] } = state;
    phone.style.setProperty('--look', LOOKS[you.look].colour);
    phone.dataset.stage = state.stage;
    paintCover();
    // Every phone shows how long they have played.
    paintMarks(find('header ul'), marksOf(state));
    text(find('[data-left]'), state.open ? 'Run!' : clockText(state.time));
    const titled = state.title && state.stage === 'play';
    const line = find('.nc-goal-line');
    line.toggleAttribute('data-title', Boolean(titled));
    line.style.setProperty('--done', act?.kind === 'torch' ? act.out : act?.kind === 'pull' ? state.pull?.done ?? 0 : 0);
    text(line, titled ? PARTS[state.part].title : paused ? 'Waiting for the TV and the other clerks…' : clerkLine(state));
    find('.nc-stick').toggleAttribute('data-soft', you.i === 'lamb');
    // Boots turn the line at the top and the way out of a panel red, so the warning never covers anything.
    phone.toggleAttribute('data-boots', Boolean(boots) && !you.stun && state.stage === 'play' && !(state.phase === 'study' && inStudy(you)));
    phone.style.setProperty('--seen', Math.min(1, you.seen));
    const kind = mapOf(state.part).stations.find(({ id }) => id === prompt?.id)?.kind ?? prompt?.id?.replace(/\d+$/, '') ?? 'put';
    const label = prompt?.label ?? '';
    actButton.disabled = !prompt || Boolean(prompt.busy);
    if (actButton.dataset.label !== label) {
      actButton.dataset.label = label;
      text(actButton.querySelector('b'), label);
      actButton.querySelector('[data-icon]').innerHTML = prompt ? icon(kind) : '';
    }
    // One button for what the clerks have read: the letters while there are keys to find, and otherwise Herod's order.
    const letters = state.phase === 'keys';
    notebook.hidden = state.stage !== 'play' || you.out;
    record.hidden = !letters && !order;
    text(record, letters ? `Clues ${clues.filter(Boolean).length}` : 'Order');
    text(notebook, record.hidden ? 'Journal' : record.textContent);
    notebook.disabled = Boolean(you.seen || (boots && !you.stun && !act));
    if (notebook.hidden || notebook.disabled) toggleNotes(false);
    text(notes.querySelector('h2'), letters ? 'One scroll holds a key' : 'Herod’s order');
    find('.nc-clues').hidden = !letters;
    find('.nc-order-sheet').hidden = letters;
    paintClues(find('.nc-clues'), clues);
    if (order) paintOrder(find('.nc-order-sheet'), state);
    // The moment something is picked up, say what it is and where it goes. An open hint is being read, so it is not covered.
    if (carried !== undefined && you.item && you.item !== carried) cardUntil = performance.now() + CARD_MS;
    carried = you.item;
    const card = find('.nc-card');
    card.hidden = !you.item || !scrap.hidden || performance.now() > cardUntil || state.stage !== 'play' || Boolean(boots) || Boolean(you.stun);
    if (!card.hidden) {
      const { title, text: told } = carryCard(you.i, boundFor(state));
      if (card.dataset.item !== you.i) { card.dataset.item = you.i; card.querySelector('i').innerHTML = icon(you.i); }
      text(card.querySelector('strong'), title);
      text(card.querySelector('span'), told);
    }
    const open = state.stage === 'play' ? !SEATED.includes(act?.kind) && act : orderAct(state);
    // Someone frozen needs the whole picture.
    const nudge = state.stage !== 'play' || you.out || you.stun ? null : open ? act.hint : state.hint;
    // Another puzzle has another hint, so close the last one.
    if (hintAt !== (open ? open.kind : 'walk')) { hintAt = open ? open.kind : 'walk'; hint.dataset.at = scrap.dataset.at = hintAt; showScrap(false); }
    hint.hidden = !nudge;
    if (!nudge) showScrap(false);
    text(scrap, nudge ?? '');
    countHint();
    measure();
    if (!open) { panel.hidden = true; closeActivity(); return; }
    if (activityKey !== open.kind) {
      closeActivity();
      activityKey = open.kind;
      const body = find('.nc-body');
      body.replaceChildren();
      body.dataset.kind = open.kind;
      // Nobody steps away from the press or the fire, and only the TV turns a page.
      find('[data-leave]').hidden = ['print', 'burn', 'reread'].includes(open.kind);
      panel.hidden = false;
      toggleNotes(false);
      thumb.lose();
      try { activity = ACTIVITIES[open.kind]?.(body, send); } catch (error) { activityKey = undefined; throw error; }
    }
    // One that broke is opened again with the next packet.
    try { activity?.update(open, state); } catch (error) { closeActivity(); throw error; }
  }

  /** With a thread in hand, the whole mosaic stands clear of both thumbs: between them, or above the button, whichever is larger. */
  function wholeFloor(map) {
    const [[, , stick], [button, top]] = blocks;
    const corners = [0, 4, 20, 24].map(cellSpot);
    return [[button - 6, size.height - 10], [size.width - 10, top - 4]]
      .map(([right, bottom]) => frameAll(corners, map, size, [stick + 6, headerFoot + 4, right, bottom], 1.3, 0.2)).sort((a, b) => b.zoom - a.zoom)[0];
  }

  /** A requested route lasts for as long as the hint is open. */
  function pointTheWay(self, map) {
    if (!guide(state, !scrap.hidden)) { arrow.hidden = true; return null; }
    const { aim, you } = state;
    const spot = Array.isArray(aim) ? { x: aim[0], z: aim[1] } : map.stations.find(({ id }) => id === aim);
    const at = spot && arrowTo(stage.project(self.x, self.z, 0.9), stage.project(spot.x, spot.z, 0.3), [30, headerFoot + 20, size.width - 30, size.height - 30], blocks);
    arrow.hidden = !at;
    // The place has a name, beside the arrow until its ring can be seen and then above the ring.
    const name = STATION_NAMES[aim] ?? (you.i !== 'lantern' ? '' : state.wait ? 'The family' : 'Egypt road');
    if (at) {
      arrow.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
      arrow.firstElementChild.style.transform = `rotate(${at.angle}rad)`;
      const side = at.x > size.width - 130 ? 'left' : at.x < 130 ? 'right' : at.y > size.height / 2 ? 'above' : 'below';
      // About how wide the name is, because asking would make the browser lay out the page. With no room clear of the stick, the buttons and the card it stays away, since the line at the top says it too.
      const wide = name.length * 8.5 + 18;
      const covers = way => {
        const [x, y] = { left: [at.x - 19 - wide / 2, at.y], right: [at.x + 19 + wide / 2, at.y], above: [at.x, at.y - 31], below: [at.x, at.y + 31] }[way];
        return x - wide / 2 < 4 || x + wide / 2 > size.width - 4 || y > size.height - 14 || [...blocks, ...(cardBox ? [cardBox] : [])].some(([l, t, r, b]) => x + wide / 2 > l && x - wide / 2 < r && y + 14 > t && y - 14 < b);
      };
      const free = [side, 'left', 'right', 'above', 'below'].find(way => !covers(way));
      text(arrow.lastElementChild, free ? name : '');
      arrow.dataset.side = free ?? side;
    }
    return spot && !at && name && you.i && !state.wait ? { ...stage.project(spot.x, spot.z, 1.9), name } : null;
  }

  function drawFrame(now) {
    frame = view.requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!state) return;
    // Bethlehem takes a moment to build, so it is built behind the page before it.
    if (state.part === 3 && state.stage !== 'play' && covered < READY_FRAMES && ++covered === READY_FRAMES) stage.prepare();
    if (state.stage !== 'play' || state.you.out) return;
    const { you } = state;
    const map = mapOf(state.part);
    // Walk at once on this phone, then settle onto the host's position.
    const walking = enabled && !state.act && !you.stun && (stick.x || stick.y);
    if (!me || part !== state.part || Math.hypot(me.x - you.x, me.z - you.z) > 1.6 || !sameFloor(me, you, map) || state.act || you.stun) me = { x: you.x, z: you.z, d: you.d };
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
    if (!panel.hidden || !notes.hidden) return; // Save the battery behind a full-screen activity.
    const self = { ...you, x: me.x, z: me.z, d: me.d, w: Number(Boolean(walking)), exact: true };
    // Someone frozen sees further, with every guard always in the picture, and can warn the others.
    const guards = you.stun ? [...(state.captain ? [['boots', state.captain.x, state.captain.z]] : []), ...(state.patrols ?? [])] : [];
    const wide = you.stun ? frameAll([self, ...guards.map(([, x, z]) => ({ x, z }))], map, size, [blocks[0][2] + 10, headerFoot + TAG, size.width - 10, size.height - 10])
      : you.i === 'thread' ? wholeFloor(map) : {};
    if (!stage.draw({ ...state, wake: state.herod === 'stir' ? .38 : Number(state.herod === 'awake'), clerks: [self, ...state.others], bring: you.i && state.aim ? [state.aim] : [] }, seconds, { self, prompt: state.prompt?.id, ...wide })) {
      arrow.hidden = true;
      tags.begin();
      tags.end();
      return;
    }
    const goal = pointTheWay(self, map);
    tags.begin();
    if (goal) tags.place('goal', { x: goal.x, y: Math.max(goal.y, headerFoot + 34) }, `${goal.name}${you.i}`, 'nc-place nc-bring', node => { node.innerHTML = icon(you.i); node.append(goal.name); }, true);
    for (const clerk of [self, ...state.others]) {
      const shown = clerk.b && stage.clerkAt(clerk.look);
      if (shown) tags.place(clerk.look, stage.project(shown.x, shown.z, 1.75), clerk.b, 'nc-clerk', node => {
        node.style.setProperty('--look', LOOKS[clerk.look].colour);
        node.innerHTML = `<i data-badge="${clerk.b}">${icon(clerk.b)}</i>`;
      });
    }
    for (const [kind, x, z] of guards) tags.place(kind, stage.project(x, z, 2.1), kind, 'nc-clerk', node => {
      node.style.setProperty('--look', 'var(--red)');
      node.innerHTML = `<i>${icon(kind)}</i>`;
    });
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
      paint();
    },
    dispose() {
      view.cancelAnimationFrame(frame);
      view.clearInterval(steering);
      observer.disconnect();
      view.removeEventListener('resize', turn);
      thumb.dispose();
      closeActivity();
      stage.dispose();
      root.replaceChildren();
    },
  };
}

import { LOOKS } from '../../looks.mjs';
import { ACTIVITIES, paintClues } from './activities.mjs';
import { CARRYING, PARTS, clockText } from './copy.mjs';
import { icon } from './icons.mjs';
import { createStage } from './stage.mjs';
import { createTags } from './tags.mjs';
import { localPoint } from './turn.mjs';
import { STATIONS, STUDY, STUDY_SPEED, moveClerk } from './world.mjs';

const SEND_MS = 60;
const KEEP_MS = 220;
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const round3 = value => Math.round(value * 1000) / 1000;

function mountThumbstick(pad, onChange) {
  const knob = pad.querySelector('i');
  let pointer = null;
  const held = new Set();
  function set(x, y) {
    const length = Math.hypot(x, y);
    const scale = length > 1 ? 1 / length : 1;
    const next = length < 0.14 ? { x: 0, y: 0 } : { x: round3(x * scale), y: round3(y * scale) };
    knob.style.transform = `translate(${next.x * 34}px, ${next.y * 34}px)`;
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
    if (!KEYS[event.key]) return;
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
    <canvas class="nc-canvas" aria-label="The palace around your clerk"></canvas>
    <div class="nc-tags"></div><div class="nc-edge" aria-hidden="true"></div>
    <header><ul></ul><p class="nc-goal-line"></p><div><strong data-left></strong><button type="button" data-notes>Clues <b>0</b></button></div></header>
    <p class="nc-alarm" role="alert" hidden>${icon('boots')}<span>Boots! Look at the TV</span></p>
    <footer><div class="nc-stick" role="application" aria-label="Walk. You can also use the arrow keys."><i></i></div>
      <button type="button" class="nc-act-button"><span data-icon></span><b></b></button></footer>
    <section class="nc-panel" hidden><div class="nc-body"></div><button type="button" data-leave>Step away</button>
      <button type="button" class="nc-hint" aria-label="Hint" aria-expanded="false" hidden>?</button><p class="nc-scrap" role="status" hidden></p></section>
    <section class="nc-panel nc-note-sheet" data-clues hidden><h2>One scroll holds a key</h2><button type="button" data-close>Close</button><div class="nc-clues"></div></section>
    <section class="nc-cover"><div data-icon></div><h2></h2><p></p><button type="button" class="nc-go" data-next>Next page</button></section>
  </div>`;
  const find = selector => root.querySelector(selector);
  const phone = find('.nc-phone');
  const canvas = find('canvas');
  const actButton = find('.nc-act-button');
  const panel = find('.nc-panel');
  const notes = find('[data-clues]');
  const cover = find('.nc-cover');
  const tags = createTags(find('.nc-tags'));
  const still = view.matchMedia('(prefers-reduced-motion: reduce)');
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  let stage;
  try {
    stage = createStage(canvas, { follow: true });
    stage.setStill(still.matches);
  } catch { phone.dataset.flat = ''; }
  let state;
  let enabled = false;
  let paused = false;
  let stick = { x: 0, y: 0 };
  let sent = { x: 0, y: 0 };
  let sentAt = 0;
  let me = null;
  let activity;
  let activityKey;
  let last = performance.now();
  let frame;
  const send = value => (enabled ? input(value) : false);

  const thumb = mountThumbstick(find('.nc-stick'), next => { stick = next; });
  /** Send changes promptly, repeat while held, and always deliver the stop. */
  function flush(now) {
    const changed = stick.x !== sent.x || stick.y !== sent.y;
    const moving = stick.x || stick.y;
    if (!enabled || (!changed && !moving) || now - sentAt < (changed ? SEND_MS : KEEP_MS)) return;
    if (send({ kind: 'move', ...stick }) !== false) sent = stick;
    sentAt = now;
  }
  const press = () => send({ kind: 'act' });
  // Act on touch rather than release. The button is used while running.
  actButton.addEventListener('pointerdown', event => { event.preventDefault(); press(); });
  actButton.addEventListener('keydown', event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); press(); } });
  find('[data-next]').addEventListener('click', press);
  find('[data-leave]').addEventListener('click', () => send({ kind: 'leave' }));
  find('[data-notes]').addEventListener('click', () => { notes.hidden = false; thumb.lose(); });
  find('[data-close]').addEventListener('click', () => { notes.hidden = true; });
  const hint = find('.nc-hint');
  const scrap = find('.nc-scrap');
  hint.addEventListener('click', () => { scrap.hidden = !scrap.hidden; hint.setAttribute('aria-expanded', String(!scrap.hidden)); });
  const wake = event => { if (event.type === 'contextmenu') event.preventDefault(); };
  phone.addEventListener('contextmenu', wake);

  function resize() {
    if (stage && canvas.clientWidth) stage.resize(canvas.clientWidth, canvas.clientHeight, Math.min(2, view.devicePixelRatio || 1));
  }
  /** An iPhone cannot be asked to rotate, so an upright page lays itself on its side. */
  function turn() { phone.toggleAttribute('data-turned', view.innerHeight > view.innerWidth); }
  view.addEventListener('resize', turn);
  turn();
  const observer = new view.ResizeObserver(resize);
  observer.observe(canvas);

  function paintCover() {
    const { stage: part, you, won } = state;
    const shown = part !== 'play' || you.out;
    cover.hidden = !shown;
    if (!shown) return;
    const done = part === 'end';
    find('[data-next]').hidden = done || you.out;
    const reading = part === 'intro' || part === 'story';
    const mark = reading ? 'letter' : done && !won ? 'sun' : 'open';
    if (cover.dataset.mark !== mark) { cover.dataset.mark = mark; cover.querySelector('[data-icon]').innerHTML = icon(mark); }
    text(cover.querySelector('h2'), reading ? 'Look at the TV' : done ? (won ? 'You got out!' : 'Dawn came too soon') : 'You’re out!');
    text(cover.querySelector('p'), part === 'intro' ? 'Then hold your phone sideways, like this.' : reading ? '' : done ? 'Look at the TV' : 'Cheer the others through the door!');
  }

  function closeActivity() {
    activity?.dispose?.();
    activity = activityKey = undefined;
  }

  function paint() {
    const { you, prompt, act, boots, clues } = state;
    phone.style.setProperty('--look', LOOKS[you.look].colour);
    phone.dataset.stage = state.stage;
    paintCover();
    // Keyholes still to fill, so every phone shows how far the night has come.
    const [got, need] = state.phase === 'keys' ? state.keys : state.phase === 'study' ? state.great : [0, 0];
    const holes = find('header ul');
    if (holes.dataset.key !== `${got}/${need}`) {
      holes.dataset.key = `${got}/${need}`;
      holes.setAttribute('aria-label', `${got} of ${need} keys`);
      holes.innerHTML = Array.from({ length: need }, (_, n) => `<li${n < got ? ' data-done' : ''}>${icon('key')}</li>`).join('');
    }
    text(find('[data-left]'), state.open ? 'Run!' : clockText(state.left));
    text(find('[data-notes] b'), String(clues.filter(Boolean).length));
    text(find('.nc-goal-line'), paused ? 'Waiting for the TV and the other clerks…' : you.stun ? `Caught! Frozen for ${Math.ceil(you.stun / 1000)}…` : act?.kind === 'desk' ? 'Looking busy. Push the stick to get up.' : CARRYING[you.i] ?? PARTS[state.phase]);
    find('.nc-alarm').hidden = !boots || state.stage !== 'play';
    phone.style.setProperty('--seen', Math.min(1, you.seen));
    const kind = STATIONS.find(({ id }) => id === prompt?.id)?.kind ?? prompt?.id?.replace(/\d+$/, '') ?? 'put';
    const label = prompt?.label ?? '';
    actButton.disabled = !prompt || Boolean(prompt.busy);
    if (actButton.dataset.label !== label) {
      actButton.dataset.label = label;
      text(actButton.querySelector('b'), label);
      actButton.querySelector('[data-icon]').innerHTML = prompt ? icon(kind) : '';
    }
    find('[data-notes]').hidden = state.phase !== 'keys';
    paintClues(notes.querySelector('.nc-clues'), clues);
    const open = act && act.kind !== 'desk' && state.stage === 'play';
    if (!open) { panel.hidden = true; closeActivity(); return; }
    if (activityKey !== act.kind) {
      closeActivity();
      activityKey = act.kind;
      const body = find('.nc-body');
      body.replaceChildren();
      body.dataset.kind = act.kind;
      panel.hidden = false;
      notes.hidden = true;
      scrap.hidden = true;
      thumb.lose();
      activity = ACTIVITIES[act.kind](body, send);
    }
    activity.update(act, state);
    hint.hidden = !act.hint;
    if (!act.hint) scrap.hidden = true;
    text(scrap, act.hint ?? '');
  }

  function drawFrame(now) {
    frame = view.requestAnimationFrame(drawFrame);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!state || !stage || state.stage !== 'play' || state.you.out) return;
    const { you } = state;
    // Walk at once on this phone, then settle onto the host's position.
    const walking = enabled && !state.act && !you.stun && (stick.x || stick.y);
    if (!me || Math.hypot(me.x - you.x, me.z - you.z) > 1.6 || (me.z < 0) !== (you.z < 0) || state.act || you.stun) me = { x: you.x, z: you.z, d: you.d };
    if (walking) {
      const next = moveClerk(me, stick, seconds, me.z < STUDY.z1 ? STUDY_SPEED : undefined);
      if (Math.hypot(next.x - me.x, next.z - me.z) > 0.002) me.d = Math.atan2(next.x - me.x, next.z - me.z);
      me.x = next.x;
      me.z = next.z;
    }
    const pull = 1 - Math.exp(-(walking ? 1.5 : 7) * seconds);
    me.x += (you.x - me.x) * pull;
    me.z += (you.z - me.z) * pull;
    if (!panel.hidden) return; // Save the battery behind a full-screen activity.
    const self = { ...you, x: me.x, z: me.z, d: me.d, w: Number(Boolean(walking)), exact: true };
    stage.draw({ ...state, clerks: [self, ...state.others] }, seconds, { self, prompt: state.prompt?.id });
    tags.begin();
    for (const clerk of [self, ...state.others]) {
      const shown = clerk.b && stage.clerkAt(clerk.look);
      if (shown) tags.place(clerk.look, stage.project(shown.x, shown.z, 1.75), clerk.b, 'nc-clerk', node => {
        node.style.setProperty('--look', LOOKS[clerk.look].colour);
        node.innerHTML = `<i data-badge="${clerk.b}">${icon(clerk.b)}</i>`;
      });
    }
    tags.end();
  }
  frame = view.requestAnimationFrame(drawFrame);
  // Steering has its own timer, so a phone that draws slowly still walks smoothly on the TV.
  const steering = view.setInterval(() => flush(performance.now()), 30);

  return {
    update(next, active, { paused: waiting = false } = {}) {
      paused = waiting;
      if (enabled && !active) { thumb.lose(); sent = { x: 0, y: 0 }; }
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
      stage?.dispose();
      root.replaceChildren();
    },
  };
}

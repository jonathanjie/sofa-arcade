/** The house's panels on a phone. Plain for now, and every one of them works. Each is `(body, send) => ({ update(act, view), dispose })`. */
import { LOCK_NAMES } from './copy.mjs';
import { localPoint } from '../bethlehem-dossier/turn.mjs';
import { heldButton, onTap } from './panel-kit.mjs';

const dots = groups => groups.map(count => `<i>${'●'.repeat(count) || '·'}</i>`).join('');
const plaster = wall => `<div class="gp-wall">${wall.map(([a, b, c, used]) => `<p class="gp-dots" ${used ? 'data-used' : ''}>${dots([a, b, c])}</p>`).join('')}</div>`;

function wall(body) {
  let key;
  return { update(act) { if (key === String(act.wall)) return; key = String(act.wall); body.innerHTML = `${plaster(act.wall)}<div class="gp-side"><p>These are friends. A crossed-out knock has been used.</p></div>`; }, dispose() {} };
}

/** The taps appear as they are heard. Holding an answer gives the others time to shout. */
function door(body, send) {
  body.innerHTML = '<div class="gp-heard"><p class="gp-dots"></p><p data-says></p></div><div class="gp-side" data-answers></div><div data-wall></div>';
  const buttons = [['open', 'Open'], ['still', 'Keep still']].map(([say, words]) => { const button = heldButton(words, on => send({ kind: 'answer', say: on ? say : 'none' })); button.say = say; body.querySelector('[data-answers]').append(button.node); return button; });
  let key;
  return {
    update(act) {
      const now = JSON.stringify([act.heard, act.knock, act.wall]);
      if (now !== key) {
        key = now;
        body.querySelector('.gp-dots').innerHTML = dots(act.heard);
        body.querySelector('[data-says]').textContent = act.knock ? 'Is this knock on the wall upstairs?' : 'Nobody is knocking. Listen.';
        body.querySelector('[data-wall]').innerHTML = act.wall ? plaster(act.wall) : '';
      }
      for (const { node, say } of buttons) { node.disabled = !act.knock; node.style.setProperty('--done', act.say === say ? act.done : 0); }
    },
    dispose() { for (const button of buttons) button.dispose(); },
  };
}

/** One drag: pull the handle all the way across. */
function drag(body, send, words) {
  body.innerHTML = '<div class="gp-pull"><p></p><div class="gp-track"><b role="button" tabindex="0" aria-label="Pull across">»</b></div><p data-count></p></div>';
  const track = body.querySelector('.gp-track');
  const handle = track.firstElementChild;
  let from = null;
  const put = part => track.style.setProperty('--at', part);
  handle.addEventListener('pointerdown', event => { event.preventDefault(); handle.setPointerCapture(event.pointerId); from = localPoint(event, track).x; });
  handle.addEventListener('pointermove', event => {
    if (from === null) return;
    const { x, width } = localPoint(event, track);
    const part = Math.max(0, Math.min(1, (x - from) / (width - handle.offsetWidth)));
    put(part);
    if (part > 0.94) { from = null; put(0); send({ kind: 'drag' }); }
  });
  for (const type of ['pointerup', 'pointercancel']) handle.addEventListener(type, () => { from = null; put(0); });
  handle.addEventListener('keydown', event => { if (!event.repeat && [' ', 'Enter'].includes(event.key)) send({ kind: 'drag' }); });
  return {
    update(act) {
      body.querySelector('p').textContent = words(act);
      body.querySelector('[data-count]').textContent = act.wait ? `Hold the door. ${act.wait} still to come.` : act.open ? '' : `${act.done} of ${act.need}`;
      handle.toggleAttribute('data-wait', Boolean(act.wait));
    },
    dispose() {},
  };
}
const ready = (body, send) => drag(body, send, ({ lock, jolt }) => (jolt ? 'It shook loose. Pull it tight.' : { back: 'Slide the bar into its place.', shutters: 'Pull the shutter closed.', hatch: 'Haul the ladder up.' }[lock]));
const shut = (body, send) => drag(body, send, ({ lock, open }) => (open ? `${LOCK_NAMES[lock]}. Open it.` : `${LOCK_NAMES[lock]}. Shut it.`));

function tally(body, send) {
  let n = 0;
  let shown;
  const off = onTap(body, '[data-by], [data-say]', node => { if (node.dataset.by) { n = Math.max(0, Math.min(30, n + Number(node.dataset.by))); body.querySelector('output').textContent = n; } else send({ kind: 'count', n }); });
  return {
    update(act) {
      if (shown === act.tally) return;
      shown = act.tally;
      body.innerHTML = `<div class="gp-side gp-middle"><p class="gp-line">Here before you</p><p class="gp-people">${'<i></i>'.repeat(act.tally)}</p><div class="gp-row"><button type="button" data-by="-1">−</button><output>${n}</output><button type="button" data-by="1">+</button><button type="button" class="nc-go" data-say>That many</button></div></div>`;
    },
    dispose: off,
  };
}

export const HOUSE_PANELS = { wall, door, ready, shut, tally };

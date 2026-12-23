/** Small parts that both sets of phone panels use. */
import { SWING_MS } from './sounds.mjs';

/** Call `run(node)` when something matching `selector` is touched. It keeps working while the panel is drawn again. Returns how to stop. */
export function onTap(body, selector, run) {
  const press = event => { const node = event.target.closest(selector); if (!node || !body.contains(node) || node.disabled) return; event.preventDefault(); run(node); };
  const keys = event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) press(event); };
  body.addEventListener('pointerdown', press);
  body.addEventListener('keydown', keys);
  return () => { body.removeEventListener('pointerdown', press); body.removeEventListener('keydown', keys); };
}

/** A button that tells `run` when it is held and when it is let go. Its `--done` runs from 0 to 1. */
export function heldButton(words, run, document = globalThis.document) {
  const node = document.createElement('button');
  Object.assign(node, { type: 'button', className: 'gp-hold', textContent: words });
  let on = false;
  const set = next => { if (on !== next) { on = next; node.toggleAttribute('data-on', on); run(on); } };
  node.addEventListener('pointerdown', event => { event.preventDefault(); node.setPointerCapture(event.pointerId); set(true); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'keyup']) node.addEventListener(type, () => set(false));
  node.addEventListener('keydown', event => { if ([' ', 'Enter'].includes(event.key)) { event.preventDefault(); set(true); } });
  node.addEventListener('contextmenu', event => event.preventDefault());
  return { node, dispose: () => set(false) };
}

/** Swing something at the speed of its note, so nobody needs to hear it. */
export function swinging(node, note) {
  node?.animate([{ rotate: '0deg' }, { rotate: '16deg' }, { rotate: '0deg' }, { rotate: '-16deg' }, { rotate: '0deg' }], { duration: SWING_MS[note], iterations: Math.max(2, Math.round(2_400 / SWING_MS[note])) });
}

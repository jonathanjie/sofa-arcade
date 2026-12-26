/** The picture for the part being played. The guardroom has a table, so it retires the whole walking scene. */
import { createSteadyStage } from '../bethlehem-dossier/steady-stage.mjs';
import { createTags } from '../bethlehem-dossier/tags.mjs';
import { createGardenScene } from './garden-scene.mjs';
import { createHouseScene } from './house-scene.mjs';
import { createIllustrated } from './illustrated.mjs';

const CREATE = { 1: createGardenScene, 3: createHouseScene };

/** A quick join can measure labels before their type or even their stylesheet has arrived. */
export function sceneTags(root) {
  const tags = createTags(root.querySelector('.nc-tags'));
  const clear = () => { tags.begin(); tags.end(); };
  for (const link of root.querySelectorAll('link[rel=stylesheet]')) link.addEventListener('load', () => {
    clear();
    root.ownerDocument.fonts?.ready.then(clear);
  }, { once: true });
  return tags;
}

/** Reuse this context for the 3D scene if available. A software renderer can take over a second per frame. */
function accelerated(canvas) {
  try {
    const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (!info || !/SwiftShader|llvmpipe|softpipe|Software Rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) return true;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* Private browsing can decline 3D. */ }
  return false;
}

/** `holder` is an empty box to fill. `onChange(drawing)` says whether there is a picture. */
export function createScenes(holder, options, onChange = () => {}) {
  const document = holder.ownerDocument;
  let part = null;
  let stage = null;
  let size = null;
  let still = false;
  let illustrated = false;
  let slow = 0;
  let failed = 0;
  function show(next, replace = false) {
    if (next === part && !replace) return;
    part = next;
    stage?.dispose();
    stage = null;
    slow = failed = 0;
    if (next === 2) { holder.replaceChildren(); return; }
    let canvas = document.createElement('canvas');
    canvas.className = 'nc-canvas';
    if (!illustrated && !accelerated(canvas)) {
      illustrated = true;
      canvas = canvas.cloneNode(false);
    }
    holder.replaceChildren(canvas);
    if (illustrated) {
      stage = createIllustrated(canvas, part, options);
      onChange(true);
    } else stage = createSteadyStage(canvas, options, (_, drawing) => onChange(drawing), CREATE[part]);
    stage.setStill(still);
    if (size) stage.resize(...size);
  }
  return {
    prepare(next) { show(next); stage?.prepare(); },
    draw(view, seconds, more) {
      show(view.part);
      if (!stage) return false;
      // A hidden tab, one slow frame at load or a short context loss does not change mode.
      if (!illustrated && !document.hidden) {
        slow = seconds > 0.09 ? slow + 1 : 0;
        if (slow >= 10 || failed > 2) {
          illustrated = true;
          show(view.part, true);
        }
      }
      const drawn = stage.draw(view, seconds, more);
      failed = drawn || document.hidden ? 0 : failed + seconds;
      return drawn;
    },
    project: (...at) => stage?.project(...at) ?? { x: 0, y: 0 },
    clerkAt: look => stage?.clerkAt(look),
    resize(...next) { size = next; stage?.resize(...next); },
    setStill(value) { still = value; stage?.setStill(value); },
    dispose() { stage?.dispose(); holder.replaceChildren(); },
  };
}

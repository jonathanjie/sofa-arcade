/** The picture for the part being played. Each part has its own scene on its own canvas, and only one of them exists at a time. */
import { createSteadyStage } from '../bethlehem-dossier/steady-stage.mjs';
import { createGardenScene } from './garden-scene.mjs';
import { createHouseScene } from './house-scene.mjs';

const CREATE = { 1: createGardenScene, 3: createHouseScene };

/** `holder` is an empty box to fill. `onChange(drawing)` says whether there is a picture. */
export function createScenes(holder, options, onChange = () => {}) {
  const document = holder.ownerDocument;
  let part = null;
  let stage = null;
  let size = null;
  let still = false;
  function show(next) {
    if (next === part) return;
    part = next;
    stage?.dispose();
    const canvas = document.createElement('canvas');
    canvas.className = 'nc-canvas';
    holder.replaceChildren(canvas);
    stage = createSteadyStage(canvas, options, (_, drawing) => onChange(drawing), CREATE[part]);
    stage.setStill(still);
    if (size) stage.resize(...size);
  }
  return {
    /** Build the scene for `next` early, behind a story page. */
    prepare(next) { show(next); stage.prepare(); },
    /** Returns whether there is a picture. */
    draw(view, seconds, more) { show(view.part); return stage.draw(view, seconds, more); },
    project: (...at) => stage?.project(...at) ?? { x: 0, y: 0 },
    clerkAt: look => stage?.clerkAt(look),
    resize(...next) { size = next; stage?.resize(...next); },
    setStill(value) { still = value; stage?.setStill(value); },
    dispose() { stage?.dispose(); holder.replaceChildren(); },
  };
}

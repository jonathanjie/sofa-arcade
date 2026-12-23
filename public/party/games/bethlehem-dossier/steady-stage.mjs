/**
 * A stage that outlives its 3D context. Phones take a page's 3D away when it sleeps, when memory is short or when too many
 * are open, and may never give it back. This waits a moment for the phone to return it, and otherwise builds the stage again
 * on a fresh canvas. Without any 3D it draws nothing, and nobody who calls it has to care.
 */
import { createStage } from './stage.mjs';

/** Time for the phone to hand the 3D back by itself, which is quicker than building again. */
const PATIENCE_MS = 1200;
const RETRY_MS = 2000;
const RETRY_MAX_MS = 30_000;
/** This many failed pictures in a row are not a hiccup. */
const BAD_FRAMES = 30;

/** `onChange(canvas, drawing)` follows the canvas in use and whether anything can be drawn on it. `create` builds the stage. */
export function createSteadyStage(canvas, options, onChange = () => {}, create = createStage) {
  const document = canvas.ownerDocument;
  let stage = null;
  let size;
  let still = false;
  let lostAt = null;
  let nextTry = 0;
  let patience = RETRY_MS;
  let bad = 0;
  let used = false;
  let disposed = false;

  function build() {
    const now = performance.now();
    if (disposed || now < nextTry || document.hidden) return;
    nextTry = now + patience;
    patience = Math.min(RETRY_MAX_MS, patience * 2);
    // A canvas keeps its first context for good, lost or not.
    if (used) {
      const fresh = canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      canvas = fresh;
    }
    used = true;
    try {
      stage = create(canvas, options);
      stage.setStill(still);
      if (size) stage.resize(...size);
    } catch (error) {
      drop();
      console.warn('The room could not be drawn. Trying again soon.', error?.message);
    }
    lostAt = null;
    bad = 0;
    onChange(canvas, Boolean(stage));
  }
  function drop() {
    const old = stage;
    stage = null;
    try { old?.dispose(); } catch { /* It is gone already. */ }
  }
  /** True when a picture can be drawn now. Starts whatever repair is due. */
  function ready() {
    if (disposed) return false;
    if (stage?.isLost()) {
      lostAt ??= performance.now();
      if (document.hidden || performance.now() - lostAt < PATIENCE_MS) return false;
      drop();
      onChange(canvas, false);
    } else if (stage) {
      lostAt = null;
      return true;
    }
    build();
    return Boolean(stage);
  }
  function attempt(job) {
    if (!ready()) return false;
    try {
      job();
      bad = 0;
      return true;
    } catch (error) {
      if (!bad) console.error('A picture of the room failed.', error);
      if (++bad >= BAD_FRAMES) { bad = 0; drop(); onChange(canvas, false); }
      return false;
    }
  }
  build();

  return {
    /** Returns whether there is a picture. */
    draw(...frame) {
      const drawn = attempt(() => stage.draw(...frame));
      if (drawn) patience = RETRY_MS;
      return drawn;
    },
    prepare: () => attempt(() => stage.prepare()),
    resize(...next) { size = next; try { stage?.resize(...next); } catch { /* The next picture finds out. */ } },
    setStill(value) { still = value; stage?.setStill(value); },
    /** Middle of the picture when there is none. */
    project: (...at) => stage?.project(...at) ?? { x: (size?.[0] ?? 0) / 2, y: (size?.[1] ?? 0) / 2 },
    clerkAt: look => stage?.clerkAt(look),
    cost: () => stage?.cost() ?? { calls: 0, triangles: 0 },
    dispose() { disposed = true; drop(); },
  };
}

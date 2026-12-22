/**
 * One small 3D renderer for every little picture of a clerk: name cards, wardrobe buttons and the wardrobe mirror.
 * Phones allow only a few 3D contexts per page and close the oldest one to make room, so this one is kept rather than
 * opened again for each picture. Whoever takes a picture copies it straight away onto an ordinary 2D canvas.
 */
import * as THREE from '../../vendor/three.module.min.js';

const RETRY_MS = 1500;
const RETRY_MAX_MS = 30_000;

let studio = null;
let size = [0, 0];
let nextTry = 0;
let patience = RETRY_MS;

function close() {
  const old = studio;
  studio = null;
  size = [0, 0];
  try { old?.dispose(); } catch { /* The phone has already taken it away. */ }
}

function open() {
  if (studio?.getContext().isContextLost()) close();
  if (studio) return studio;
  // A phone that has just refused will refuse again, and asking every frame would only slow it down.
  if (performance.now() < nextTry) throw new Error('This device has no 3D to spare right now.');
  nextTry = performance.now() + patience;
  patience = Math.min(RETRY_MAX_MS, patience * 2);
  studio = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  studio.setPixelRatio(1);
  return studio;
}

/**
 * Draw a scene and return what `drawImage` needs to copy it: [canvas, x, y, width, height].
 * Throws when this device cannot draw in 3D at the moment, so that the caller can show something plain.
 */
export function takePicture(scene, camera, width, height, toneMapping = THREE.ACESFilmicToneMapping) {
  const renderer = open();
  if (size[0] < width || size[1] < height) {
    size = [Math.max(size[0], width), Math.max(size[1], height)];
    renderer.setSize(...size, false);
  }
  renderer.toneMapping = toneMapping;
  renderer.setViewport(0, 0, width, height);
  // One that failed half way is not to be trusted with the next picture.
  try { renderer.render(scene, camera); } catch (error) { close(); throw error; }
  if (renderer.getContext().isContextLost()) {
    close();
    throw new Error('The device took its 3D away.');
  }
  nextTry = 0;
  patience = RETRY_MS;
  return [renderer.domElement, 0, size[1] - height, width, height];
}

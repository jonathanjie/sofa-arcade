/** Clerk portraits for name cards and the look picker, rendered once each and then kept as pictures. */
import * as THREE from '../../vendor/three.module.min.js';
import { createClerk } from './people.mjs';

const SIZE = 256;
const pictures = new Map();

function render(look, style) {
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight('#ffdca3', 3.2);
  key.position.set(2, 2.5, 3);
  const rim = new THREE.DirectionalLight('#6f9bff', 2.2);
  rim.position.set(-3, 2, -2);
  scene.add(new THREE.HemisphereLight('#c8d8ff', '#6b4636', 1.5), key, rim);
  const clerk = createClerk(look, { close: true, style });
  clerk.group.rotation.y = 0.35;
  // A few frames let the clerk settle into a standing pose.
  for (let n = 0; n < 20; n++) clerk.update({ walking: false, badge: null, item: null }, 0.05, 0.4, true);
  scene.add(clerk.group);
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 20);
  // Frame from the top of the hair or turban down, so tall and stooped clerks both fill the picture.
  const top = new THREE.Box3().setFromObject(clerk.group).max.y;
  camera.position.set(0, top - 0.1, 2.9);
  camera.lookAt(0, top - 0.47, 0);
  return { scene, camera, clerk };
}

let studio;
let closing;
function picture(document, look, style) {
  const name = `${look}:${style ?? ''}`;
  if (pictures.has(name)) return pictures.get(name);
  if (!studio) {
    studio = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    studio.setSize(SIZE, SIZE, false);
    studio.toneMapping = THREE.ACESFilmicToneMapping;
  }
  const { scene, camera, clerk } = render(look, style);
  studio.render(scene, camera);
  const copy = document.createElement('canvas');
  copy.width = copy.height = SIZE;
  copy.getContext('2d').drawImage(studio.domElement, 0, 0);
  clerk.dispose();
  // Forget the oldest outfits rather than collect every one tried on.
  if (pictures.size > 40) pictures.delete(pictures.keys().next().value);
  pictures.set(name, copy);
  // Phones allow only a few live 3D contexts, so give this one back after a batch.
  clearTimeout(closing);
  closing = setTimeout(() => { studio.dispose(); studio.forceContextLoss(); studio = null; }, 500);
  return copy;
}

export function drawPortrait(canvas, look, style) {
  const source = picture(canvas.ownerDocument, look, style);
  canvas.width = canvas.height = SIZE;
  canvas.classList.add('nc-portrait');
  canvas.getContext('2d').drawImage(source, 0, 0);
}

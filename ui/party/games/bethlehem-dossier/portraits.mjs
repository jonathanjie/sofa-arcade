/** Clerk portraits for name cards and the look picker, rendered once each and then kept as pictures. */
import * as THREE from '../../vendor/three.module.min.js';
import { createClerk, sculptItem } from './people.mjs';
import { WARDROBE, readStyle } from './wardrobe.mjs';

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
function openStudio() {
  if (!studio) {
    studio = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    studio.setSize(SIZE, SIZE, false);
  }
  // Phones allow only a few live 3D contexts, so give this one back after a batch.
  clearTimeout(closing);
  closing = setTimeout(() => { studio.dispose(); studio.forceContextLoss(); studio = null; }, 500);
}
function picture(document, look, style) {
  const name = `${look}:${style ?? ''}`;
  if (pictures.has(name)) return pictures.get(name);
  openStudio();
  studio.toneMapping = THREE.ACESFilmicToneMapping;
  const { scene, camera, clerk } = render(look, style);
  studio.render(scene, camera);
  const copy = document.createElement('canvas');
  copy.width = copy.height = SIZE;
  copy.getContext('2d').drawImage(studio.domElement, 0, 0);
  clerk.dispose();
  // Forget the oldest outfits rather than collect every one tried on.
  if (pictures.size > 40) pictures.delete(pictures.keys().next().value);
  pictures.set(name, copy);
  return copy;
}

export function drawPortrait(canvas, look, style) {
  const source = picture(canvas.ownerDocument, look, style);
  canvas.width = canvas.height = SIZE;
  canvas.classList.add('nc-portrait');
  canvas.getContext('2d').drawImage(source, 0, 0);
}

/* Wardrobe stickers: one hairstyle, outfit or accessory by itself, in flat colours with an inked edge. */

const INK = '#1d1512';
const EDGE = 7;
const stickers = new Map();
// Things worn at the back or side are drawn from there.
const FACING = { 'Scroll case': Math.PI - 0.3, 'Reed pen': Math.PI / 2 + 0.15, Satchel: -0.5 };
const steps = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
steps.needsUpdate = true;

function sticker(document, part, look, style) {
  // Only what changes this picture counts, so few are redrawn.
  const choices = readStyle(look, style);
  const hair = part === 'hair';
  const name = [part, choices[part], hair ? choices.hairColour : `${look}:${choices.figure}`].join(':');
  if (stickers.has(name)) return stickers.get(name);
  const kind = WARDROBE.find(({ id }) => id === part).options[choices[part]];
  const hollow = hair || kind === 'Veil' || kind === 'Hood';
  openStudio();
  studio.toneMapping = THREE.NoToneMapping;
  const geometry = sculptItem(part, look, style);
  const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps, side: hollow ? THREE.FrontSide : THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  // The inside of hair and hoods is darker, which shows where the face goes.
  const lining = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#7d6a62', side: THREE.BackSide });
  if (hollow) mesh.add(new THREE.Mesh(geometry, lining));
  mesh.rotation.y = FACING[kind] ?? (hair || part === 'head' ? 0.45 : 0);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#fff6e6', 2.6);
  sun.position.set(-1.5, 2.5, 3);
  scene.add(mesh, sun, new THREE.AmbientLight('#ffffff', 1.5));
  const box = new THREE.Box3().setFromObject(mesh, true);
  const middle = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  // No perspective, so it reads as a drawing.
  const half = Math.max(size.x, size.y) / 2 * SIZE / (SIZE - EDGE * 4);
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20);
  camera.position.set(middle.x, middle.y, middle.z + 8);
  studio.render(scene, camera);
  for (const thing of [geometry, material, lining]) thing.dispose();
  // Ink the edge by stamping the shape all round, then lay the colours on top.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext('2d');
  for (let n = 0; n < 24; n++) pen.drawImage(studio.domElement, Math.cos(n / 12 * Math.PI) * EDGE, Math.sin(n / 12 * Math.PI) * EDGE);
  pen.globalCompositeOperation = 'source-in';
  pen.fillStyle = INK;
  pen.fillRect(0, 0, SIZE, SIZE);
  pen.globalCompositeOperation = 'source-over';
  pen.drawImage(studio.domElement, 0, 0);
  if (stickers.size > 60) stickers.delete(stickers.keys().next().value);
  stickers.set(name, canvas);
  return canvas;
}

export function drawItem(canvas, part, look, style) {
  const source = sticker(canvas.ownerDocument, part, look, style);
  canvas.width = canvas.height = SIZE / 2;
  canvas.getContext('2d').drawImage(source, 0, 0, SIZE / 2, SIZE / 2);
}

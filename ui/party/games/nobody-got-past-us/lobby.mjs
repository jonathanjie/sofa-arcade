/** The TV lobby and results: the crew stands in the cold garden, before the tomb. Pressing Ready stamps your mark in wax, which is also how you learn the button. */
import * as THREE from '../../vendor/three.module.min.js';
import { drawPortrait } from '../bethlehem-dossier/portraits.mjs';
import { createClerk } from '../bethlehem-dossier/people.mjs';
import { takePicture } from '../bethlehem-dossier/studio.mjs';
import { makerOf, stampPortrait, waxMark } from './crew-marks.mjs';

const [WIDE, TALL] = [300, 560];
const ROW = 8;
const pictures = new Map();
const pending = new WeakMap();
let sheet;
let available;

/** One check for both the shared wardrobe and this game's portraits.
 * A browser can expose WebGL2 yet decline to create a context. */
export function canDrawLobby(document) {
  if (available === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
      available = Boolean(gl && !gl.isContextLost());
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { available = false; }
  }
  return available;
}

/** The same sixteen coats as the illustrated game. Let the browser share one image
 * between the TV lineup and name cards. A phone can change seat while it loads. */
function illustrated(canvas, look, close) {
  const document = canvas.ownerDocument;
  if (!sheet) {
    sheet = document.createElement('img');
    sheet.src = '/assets/party/nobody-got-past-us/set-crew.webp';
  }
  function paint() {
    if (pending.get(canvas) !== paint) return;
    pending.delete(canvas);
    const x = look % ROW * WIDE;
    const y = Math.floor(look / ROW) * TALL;
    const pen = canvas.getContext('2d');
    if (!close) { pen.drawImage(sheet, x, y, WIDE, TALL, 0, 0, WIDE, TALL); return; }
    if (!canvas.classList.contains('nc-portrait')) return;
    // Find the top of the hair or headwear on a small copy of the upper half.
    // The shortest clerk would otherwise barely show above the wax.
    pen.drawImage(sheet, x, y, WIDE, TALL / 2, 0, 0, 75, 70);
    const alpha = pen.getImageData(0, 0, 75, 70).data;
    const top = Math.floor(alpha.findIndex((v, i) => i % 4 === 3 && v > 16) / (75 * 4)) * 4;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(sheet, x, y + Math.max(0, top - 22), WIDE, WIDE, 0, 0, canvas.width, canvas.height);
    stampPortrait(canvas, look);
  }
  pending.set(canvas, paint);
  if (sheet.complete && sheet.naturalWidth) paint();
  else sheet.addEventListener('load', paint, { once: true });
}

/** Stop asking a device for pictures after its studio has failed. */
function picture(canvas, look, style, close) {
  if (canDrawLobby(canvas.ownerDocument)) {
    try {
      if (close) {
        drawPortrait(canvas, look, style);
        stampPortrait(canvas, look);
      } else canvas.getContext('2d').drawImage(standing(canvas.ownerDocument, look, style), 0, 0);
      return;
    } catch { available = false; }
  }
  if (close) {
    canvas.width = canvas.height = 256;
    canvas.classList.add('nc-portrait');
    stampPortrait(canvas, look);
  }
  illustrated(canvas, look, close);
}

/** The phone's own portrait, with the player's mark in the corner. */
export function portrait(canvas, look, style) {
  picture(canvas, look, style, true);
}

/** One whole person in moonlight, drawn once and kept. */
export function standing(document, look, style, dress) {
  const key = `${look}:${style ?? ''}`;
  if (!dress && pictures.has(key)) return pictures.get(key);
  const scene = new THREE.Scene();
  const moon = new THREE.DirectionalLight('#b9cdfa', 3);
  moon.position.set(2.4, 4, 2.2);
  const fire = new THREE.DirectionalLight('#ff9d4a', 1.7);
  fire.position.set(-3, 1.2, 1.6);
  scene.add(new THREE.HemisphereLight('#8fa6d8', '#2a2233', 1.7), moon, fire);
  const clerk = createClerk(look, { close: true, style });
  dress?.(clerk.group);
  clerk.group.rotation.y = 0.12;
  for (let n = 0; n < 20; n++) clerk.update({ walking: false, badge: null, item: null }, 0.05, 0.4, true);
  scene.add(clerk.group);
  const camera = new THREE.PerspectiveCamera(16, WIDE / TALL, 0.1, 30);
  camera.position.set(0, 1.15, 7.2);
  camera.lookAt(0, 0.93, 0);
  const copy = document.createElement('canvas');
  Object.assign(copy, { width: WIDE, height: TALL });
  try { copy.getContext('2d').drawImage(...takePicture(scene, camera, WIDE, TALL), 0, 0, WIDE, TALL); } finally { clerk.dispose(); }
  if (dress) return copy;
  if (pictures.size > 40) pictures.delete(pictures.keys().next().value);
  pictures.set(key, copy);
  return copy;
}

export function mountLobby(layer) {
  const document = layer.ownerDocument;
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./story.css', import.meta.url).href });
  const yard = document.createElement('div');
  yard.className = 'gp-lobby';
  layer.append(link, yard);
  const crew = new Map();
  let wall;
  let lobby = { players: [] };

  function person({ look, style }) {
    const node = document.createElement('div');
    node.className = 'gp-stand';
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL });
    picture(canvas, look, style, false);
    const wax = document.createElement('span');
    wax.innerHTML = waxMark(look);
    wax.title = makerOf(look)[0];
    node.append(canvas, wax);
    yard.append(node);
    return node;
  }
  /** The name cards determine the space left for the two rows of people.
   * Keep the cards under their own feet, clear of the invitation and story. */
  function arrange() {
    const { players, won, results } = lobby;
    const next = players[0]?.node.parentElement;
    if (next !== wall) {
      if (wall) observer.unobserve(wall);
      wall = next;
      if (wall) observer.observe(wall);
    }
    const stage = (wall ?? yard).getBoundingClientRect();
    const frame = yard.getBoundingClientRect();
    const { width, height } = stage;
    if (!width || !height) return;
    const rows = players.length > ROW ? 2 : 1;
    const row = height / rows;
    const card = players[0]?.node.offsetHeight ?? 0;
    const kept = new Set();
    players.forEach((player, index) => {
      const key = `${player.look}:${player.style ?? ''}`;
      kept.add(key);
      if (!crew.has(key)) crew.set(key, person(player));
      const node = crew.get(key);
      const back = index >= ROW;
      const inRow = back ? players.length - ROW : Math.min(players.length, ROW);
      const gap = Math.min(row * 0.52, width / inRow);
      const x = width / 2 + (index % ROW - (inRow - 1) / 2) * gap;
      const size = Math.min(gap * 2.1, (row - card) * (back ? 1.02 : 1.1));
      const foot = (back ? row : height) - card - (row - card - size * 0.84) * 0.35;
      node.style.cssText = `--h:${size.toFixed(0)}px;left:${(stage.left - frame.left + x).toFixed(0)}px;top:${(stage.top - frame.top + foot).toFixed(0)}px;z-index:${back ? 1 : 2}`;
      node.toggleAttribute('data-back', back);
      node.toggleAttribute('data-ready', Boolean(results ? won : player.ready));
      player.node.toggleAttribute('data-back', back);
      player.node.style.maxWidth = `${Math.floor(gap - 4)}px`;
      player.node.style.transform = `translate(${x.toFixed(1)}px, ${foot.toFixed(1)}px) translateX(-50%)`;
    });
    for (const [key, node] of crew) if (!kept.has(key)) { node.remove(); crew.delete(key); }
  }
  const observer = new document.defaultView.ResizeObserver(arrange);
  observer.observe(yard);
  return {
    /** `players` are { look, style, ready, node }, where `node` is the name card to keep at that person's feet. */
    update(next) { lobby = next; yard.toggleAttribute('data-morning', Boolean(next.results && next.won)); arrange(); },
    setReducedMotion(value) { yard.toggleAttribute('data-still', value); },
    dispose() { observer.disconnect(); layer.replaceChildren(); },
  };
}

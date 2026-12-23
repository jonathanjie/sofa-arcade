/** The TV lobby and results: the crew stands in the cold garden, before the tomb. Pressing Ready stamps your mark in wax, which is also how you learn the button. */
import * as THREE from '../../vendor/three.module.min.js';
import { drawPortrait } from '../bethlehem-dossier/portraits.mjs';
import { createClerk } from '../bethlehem-dossier/people.mjs';
import { takePicture } from '../bethlehem-dossier/studio.mjs';
import { makerOf, stampPortrait, waxMark } from './crew-marks.mjs';

const [WIDE, TALL] = [300, 560];
const ROW = 8;
const pictures = new Map();

/** The phone's own portrait, with the player's mark in the corner. */
export function portrait(canvas, look, style) {
  drawPortrait(canvas, look, style);
  stampPortrait(canvas, look);
}

/** One whole person in moonlight, drawn once and kept. */
function standing(document, look, style) {
  const key = `${look}:${style ?? ''}`;
  if (pictures.has(key)) return pictures.get(key);
  const scene = new THREE.Scene();
  const moon = new THREE.DirectionalLight('#b9cdfa', 3);
  moon.position.set(2.4, 4, 2.2);
  const fire = new THREE.DirectionalLight('#ff9d4a', 1.7);
  fire.position.set(-3, 1.2, 1.6);
  scene.add(new THREE.HemisphereLight('#8fa6d8', '#2a2233', 1.7), moon, fire);
  const clerk = createClerk(look, { close: true, style });
  clerk.group.rotation.y = 0.12;
  for (let n = 0; n < 20; n++) clerk.update({ walking: false, badge: null, item: null }, 0.05, 0.4, true);
  scene.add(clerk.group);
  const camera = new THREE.PerspectiveCamera(16, WIDE / TALL, 0.1, 30);
  camera.position.set(0, 1.15, 7.2);
  camera.lookAt(0, 0.93, 0);
  const copy = document.createElement('canvas');
  Object.assign(copy, { width: WIDE, height: TALL });
  try { copy.getContext('2d').drawImage(...takePicture(scene, camera, WIDE, TALL), 0, 0, WIDE, TALL); } finally { clerk.dispose(); }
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
  let wide = 0;
  let lobby = { players: [] };

  function person({ look, style }) {
    const node = document.createElement('div');
    node.className = 'gp-stand';
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL });
    // Without 3D to spare the card and the wax still stand there.
    try { canvas.getContext('2d').drawImage(standing(document, look, style), 0, 0); } catch (error) { console.error('A person in the lobby could not be drawn.', error); }
    const wax = document.createElement('span');
    wax.innerHTML = waxMark(look);
    wax.title = makerOf(look)[0];
    node.append(canvas, wax);
    yard.append(node);
    return node;
  }
  /** Up to eight stand in front, and the rest stand in the gaps behind them. */
  function arrange() {
    const { players, won, results } = lobby;
    const [width, height] = [yard.clientWidth, yard.clientHeight];
    if (!width) return;
    wide = width;
    const kept = new Set();
    players.forEach((player, index) => {
      const key = `${player.look}:${player.style ?? ''}`;
      kept.add(key);
      if (!crew.has(key)) crew.set(key, person(player));
      const node = crew.get(key);
      const back = index >= ROW;
      const inRow = back ? players.length - ROW : Math.min(players.length, ROW);
      const gap = Math.min(width * 0.115, width * 0.7 / inRow);
      const x = width * 0.37 + ((back ? index - ROW : index) - (inRow - 1) / 2) * gap + (players.length > ROW ? gap * (back ? 0.32 : -0.12) : 0);
      const size = height * (back ? 0.4 : 0.48);
      const foot = height * (back ? 0.75 : 0.9);
      node.style.cssText = `--h:${size.toFixed(0)}px;left:${x.toFixed(0)}px;top:${foot.toFixed(0)}px;z-index:${back ? 1 : 2}`;
      node.toggleAttribute('data-back', back);
      node.toggleAttribute('data-ready', Boolean(results ? won : player.ready));
      player.node.toggleAttribute('data-back', back);
      player.node.style.transform = `translate(${x.toFixed(1)}px, ${(back ? foot - size * 0.9 : foot).toFixed(1)}px) translate(-50%, ${back ? -100 : 8}%)`;
    });
    for (const [key, node] of crew) if (!kept.has(key)) { node.remove(); crew.delete(key); }
  }
  const observer = new document.defaultView.ResizeObserver(() => { if (yard.clientWidth !== wide || wide) arrange(); });
  observer.observe(yard);
  return {
    /** `players` are { look, style, ready, node }, where `node` is the name card to keep at that person's feet. */
    update(next) { lobby = next; yard.toggleAttribute('data-morning', Boolean(next.results && next.won)); arrange(); },
    setReducedMotion(value) { yard.toggleAttribute('data-still', value); },
    dispose() { observer.disconnect(); layer.replaceChildren(); },
  };
}

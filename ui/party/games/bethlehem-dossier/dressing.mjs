/** The phone wardrobe: change your clerk while everyone gathers, and see it on the TV at once. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { createClerk } from './people.mjs';
import { STYLE, WARDROBE, randomStyle, readStyle, writeStyle } from './wardrobe.mjs';

const KEY = 'sofa-night-clerk';
const SEND_MS = 250;

export function rememberedStyle() {
  try {
    const style = localStorage.getItem(KEY);
    return STYLE.test(style ?? '') ? style : null;
  } catch { return null; }
}

function createMirror(canvas) {
  const view = canvas.ownerDocument.defaultView;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight('#ffd7a0', 3.4);
  key.position.set(2, 2.5, 3);
  const rim = new THREE.DirectionalLight('#7ea4ff', 2.6);
  rim.position.set(-3, 2, -2);
  scene.add(new THREE.HemisphereLight('#b9cbff', '#5a3b30', 1.3), key, rim);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 20);
  const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let clerk;
  let turn = 0.3;
  let held = null;
  let last = performance.now();
  let frame;
  canvas.addEventListener('pointerdown', event => { held = event.clientX; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove', event => { if (held !== null) { turn += (event.clientX - held) * 0.012; held = event.clientX; } });
  canvas.addEventListener('lostpointercapture', () => { held = null; });
  function draw(now) {
    frame = view.requestAnimationFrame(draw);
    const seconds = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!clerk || !width) return;
    const ratio = Math.min(2, view.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.set(0, 1.25, Math.max(5.1, 3.4 / camera.aspect));
      camera.lookAt(0, 0.74, 0);
      camera.updateProjectionMatrix();
    }
    clerk.group.rotation.y = turn;
    clerk.update({ walking: false, badge: null, item: null }, seconds, now / 1000, still);
    renderer.render(scene, camera);
  }
  frame = view.requestAnimationFrame(draw);
  return {
    wear(look, style) {
      if (clerk) { scene.remove(clerk.group); clerk.dispose(); }
      clerk = createClerk(look, { close: true, style });
      scene.add(clerk.group);
    },
    dispose() {
      view.cancelAnimationFrame(frame);
      clerk?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function mountWardrobe(root, { self, dress, taken, close }) {
  const document = root.ownerDocument;
  const sheet = document.createElement('section');
  sheet.className = 'nc-wardrobe';
  sheet.setAttribute('aria-label', 'Change your character');
  sheet.innerHTML = `<canvas aria-label="Your clerk. Drag to turn them round."></canvas>
    <div class="nc-tabs" role="group" aria-label="What to change"></div><div class="nc-options"></div>
    <footer><button type="button" data-random>Surprise me</button><button type="button" data-done>Done</button></footer>`;
  root.append(sheet);
  const tabs = sheet.querySelector('.nc-tabs');
  const options = sheet.querySelector('.nc-options');
  const mirror = createMirror(sheet.querySelector('canvas'));
  const colours = { id: 'look', name: 'Colour', options: LOOKS.map(({ name }) => name), swatches: LOOKS.map(({ colour }) => colour) };
  let look = self.look;
  let style = writeStyle(readStyle(look, self.style));
  let tab = colours;
  let occupied = [];
  let timer;
  let sentAt = -Infinity;
  let waiting = false;

  /** Quick taps are gathered, so the TV gets the latest outfit without a flood of messages. */
  function send() {
    clearTimeout(timer);
    waiting = true;
    timer = setTimeout(() => {
      waiting = false;
      sentAt = performance.now();
      dress({ look, style });
    }, Math.max(0, sentAt + SEND_MS - performance.now()));
    try { localStorage.setItem(KEY, style); } catch { /* It still works for tonight. */ }
  }
  function paint() {
    tabs.replaceChildren(...[colours, ...WARDROBE].map(part => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = part.name;
      button.setAttribute('aria-pressed', String(part.id === tab.id));
      button.addEventListener('click', () => { tab = part; paint(); });
      return button;
    }));
    tabs.querySelector('[aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' });
    const choices = readStyle(look, style);
    options.toggleAttribute('data-swatches', Boolean(tab.swatches));
    options.replaceChildren(...tab.options.map((name, n) => {
      const button = document.createElement('button');
      button.type = 'button';
      const chosen = tab === colours ? n === look : n === choices[tab.id];
      button.setAttribute('aria-pressed', String(chosen));
      if (tab.swatches) {
        button.style.background = tab.swatches[n];
        button.setAttribute('aria-label', name);
        button.title = name;
      } else button.textContent = name;
      button.disabled = tab === colours && !chosen && occupied.includes(n);
      button.addEventListener('click', () => {
        if (tab === colours) look = n; else style = writeStyle({ ...choices, [tab.id]: n });
        mirror.wear(look, style);
        send();
        paint();
        options.children[n].focus({ preventScroll: true });
      });
      return button;
    }));
  }
  const refresh = () => taken().then(value => { occupied = value; paint(); }).catch(() => {});
  sheet.querySelector('[data-random]').addEventListener('click', () => { style = randomStyle(); mirror.wear(look, style); send(); paint(); });
  sheet.querySelector('[data-done]').addEventListener('click', close);
  mirror.wear(look, style);
  paint();
  void refresh();
  return {
    /** The host has the last word, such as when two people reach for one colour. */
    update(next) {
      if (waiting || performance.now() - sentAt < 900 || next.look === look) return;
      look = next.look;
      mirror.wear(look, style);
      void refresh();
    },
    dispose() {
      if (waiting) { clearTimeout(timer); dress({ look, style }); }
      mirror.dispose();
      sheet.remove();
    },
  };
}

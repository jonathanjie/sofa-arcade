/** The phone wardrobe: change your clerk while everyone gathers, and see it on the TV at once. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { createClerk } from './people.mjs';
import { drawItem } from './portraits.mjs';
import { STYLE, WARDROBE, plainStyle, randomStyle, readStyle, writeStyle } from './wardrobe.mjs';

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

/** Without `close`, the wardrobe sits inside the page, such as on the join form. */
export function mountWardrobe(root, { self, dress, taken, close }) {
  const document = root.ownerDocument;
  const sheet = document.createElement('section');
  sheet.className = close ? 'nc-wardrobe' : 'nc-wardrobe nc-maker';
  sheet.setAttribute('aria-label', close ? 'Change your character' : 'Make your clerk');
  sheet.innerHTML = `<canvas aria-label="Your clerk. Drag to turn them round."></canvas>
    <div class="nc-tabs" role="group" aria-label="What to change"></div><div class="nc-options"></div>
    <footer><button type="button" data-random>Surprise me</button><button type="button" data-done>Done</button></footer>`;
  root.append(sheet);
  const tabs = sheet.querySelector('.nc-tabs');
  const options = sheet.querySelector('.nc-options');
  let mirror;
  try { mirror = createMirror(sheet.querySelector('canvas')); } catch (error) { sheet.remove(); throw error; }
  const colours = { id: 'look', name: 'Colour', options: LOOKS.map(({ name }) => name), swatches: LOOKS.map(({ colour }) => colour) };
  let look = self.look;
  let style = plainStyle(self.style ?? (close ? writeStyle(readStyle(look)) : rememberedStyle() ?? randomStyle()));
  const part = id => WARDROBE.find(entry => entry.id === id);
  // Hats and carried things share one tab. Each goes on with a tap and comes off with another.
  const extras = { id: 'accessories', name: 'Accessories' };
  const TABS = [colours, part('hair'), part('clothes'), extras];
  let tab = colours;
  let occupied = [];
  let timer;
  let sentAt = -Infinity;
  let waiting = false;

  // Pictures are taken one per frame, so tapping stays quick. Whatever is on show goes before the row of tabs.
  let shots = [];
  let shooting;
  const view = document.defaultView;
  function shoot() {
    const [canvas, part, wearing] = shots.shift();
    if (canvas.isConnected) drawItem(canvas, part, look, wearing);
    shooting = shots.length ? view.requestAnimationFrame(shoot) : null;
  }
  const tabButtons = TABS.map(entry => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', entry.name);
    button.title = entry.name;
    button.append(document.createElement(entry === colours ? 'i' : 'canvas'));
    button.addEventListener('click', () => { tab = entry; paint(); });
    return button;
  });
  tabs.append(...tabButtons);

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
  function choose(change) {
    const at = [...options.children].indexOf(document.activeElement);
    change();
    mirror.wear(look, style);
    send();
    paint();
    options.children[at]?.focus({ preventScroll: true });
  }
  function optionsFor(entry, removable = false) {
    const choices = readStyle(look, style);
    return entry.options.map((name, n) => {
      const button = document.createElement('button');
      button.type = 'button';
      const chosen = n === (entry === colours ? look : choices[entry.id]);
      button.setAttribute('aria-pressed', String(chosen));
      button.setAttribute('aria-label', name);
      button.title = name;
      if (entry.swatches) button.style.background = entry.swatches[n];
      else if (n || !removable) {
        const canvas = document.createElement('canvas');
        button.append(canvas);
        shots.push([canvas, entry.id, writeStyle({ ...choices, [entry.id]: n })]);
      }
      button.disabled = entry === colours && !chosen && occupied.includes(n);
      button.addEventListener('click', () => choose(() => {
        if (entry === colours) look = n; else style = writeStyle({ ...choices, [entry.id]: removable && chosen ? 0 : n });
      }));
      return button;
    }).slice(removable ? 1 : 0);
  }
  function paint() {
    shots = [];
    options.toggleAttribute('data-swatches', tab === colours);
    // Robe colours, then a row of skin tones.
    options.toggleAttribute('data-many', tab === extras);
    options.replaceChildren(...(tab === colours ? [...optionsFor(colours), ...optionsFor(part('skin'))]
      : tab === extras ? [...optionsFor(part('head'), true), ...optionsFor(part('extra'), true)] : optionsFor(tab)));
    const { head, extra } = readStyle(look, style);
    TABS.forEach((entry, n) => {
      const picture = tabButtons[n].firstChild;
      tabButtons[n].setAttribute('aria-pressed', String(entry === tab));
      if (entry === colours) picture.style.background = LOOKS[look].colour;
      else if (entry !== extras) shots.push([picture, entry.id, style]);
      else if (extra) shots.push([picture, 'extra', style]);
      else shots.push([picture, 'head', head ? style : writeStyle({ ...readStyle(look, style), head: 2 })]);
    });
    shooting ??= view.requestAnimationFrame(shoot);
  }
  const refresh = () => taken().then(value => { occupied = value; paint(); }).catch(() => {});
  sheet.querySelector('[data-random]').addEventListener('click', () => { style = randomStyle(); mirror.wear(look, style); send(); paint(); });
  if (close) sheet.querySelector('[data-done]').addEventListener('click', close);
  else {
    sheet.querySelector('[data-done]').remove();
    const dice = sheet.querySelector('[data-random]');
    dice.setAttribute('aria-label', dice.textContent);
    dice.title = dice.textContent;
    dice.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#f4e7ce"/><g fill="#b8282e"><circle cx="7.5" cy="7.5" r="2"/><circle cx="16.5" cy="7.5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/></g></svg>';
    send();
  }
  mirror.wear(look, style);
  paint();
  void refresh();
  return {
    /** The host has the last word, such as when two people reach for one colour. */
    update(next) {
      if ((close && (waiting || performance.now() - sentAt < 900)) || next.look === look) return;
      look = next.look;
      mirror.wear(look, style);
      void refresh();
    },
    flush() { if (waiting) { clearTimeout(timer); waiting = false; dress({ look, style }); } },
    dispose() {
      this.flush();
      view.cancelAnimationFrame(shooting);
      mirror.dispose();
      sheet.remove();
    },
  };
}

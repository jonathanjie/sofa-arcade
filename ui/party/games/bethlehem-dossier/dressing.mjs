/** The phone wardrobe: change your clerk while everyone gathers, and see it on the TV at once. */
import * as THREE from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { createClerk } from './people.mjs';
import { drawItem } from './portraits.mjs';
import { takePicture } from './studio.mjs';
import { STYLE, WARDROBE, plainStyle, randomStyle, readStyle, writeStyle } from './wardrobe.mjs';

const KEY = 'sofa-night-clerk';
const SEND_MS = 250;
/** How long to wait before trying again for pictures this phone could not draw. */
const RETRY_MS = 2500;

export function rememberedStyle() {
  try {
    const style = localStorage.getItem(KEY);
    return STYLE.test(style ?? '') ? style : null;
  } catch { return null; }
}

/** A clerk in plain paint, for a phone that has no 3D to spare. It shows the choices that change someone's outline or colour. */
function paintFlatClerk(pen, width, height, look, style) {
  const wearing = readStyle(look, style);
  const swatch = id => WARDROBE.find(part => part.id === id).swatches[wearing[id]];
  const named = id => WARDROBE.find(part => part.id === id).options[wearing[id]];
  const [skin, hair, robe] = [swatch('skin'), swatch('hairColour'), LOOKS[look].colour];
  // Older iPhones have no rounded rectangles.
  const slab = (...box) => (pen.roundRect ? pen.roundRect(...box) : pen.rect(...box.slice(0, 4)));
  const unit = Math.min(width / 90, height / 150);
  pen.save();
  pen.translate(width / 2, height / 2 + 72 * unit);
  pen.scale(unit, unit);
  const fill = (colour, trace) => { pen.fillStyle = colour; pen.beginPath(); trace(); pen.fill(); };
  const oval = (x, y, across, down) => pen.ellipse(x, y, across, down, 0, 0, Math.PI * 2);
  const [cut, hat, extra] = [named('hair'), named('head'), named('extra')];
  fill('#0006', () => oval(0, 0, 34, 6));
  if (['Long', 'Braids'].includes(cut)) fill(hair, () => slab(-19, -122, 38, 52, 14));
  if (hat === 'Veil' || hat === 'Hood') fill('#eadcc0', () => slab(-23, -132, 46, 62, 20));
  for (const side of [-1, 1]) {
    fill(skin, () => oval(side * 27, -42, 5, 6));
    fill(robe, () => { pen.moveTo(side * 12, -90); pen.lineTo(side * 34, -46); pen.lineTo(side * 21, -42); pen.lineTo(side * 9, -70); });
  }
  fill(robe, () => { pen.moveTo(-15, -92); pen.lineTo(15, -92); pen.lineTo(27, -4); pen.lineTo(-27, -4); });
  fill('#0003', () => pen.rect(-20, -54, 40, 5));
  if (named('clothes') === 'Striped robe') for (const x of [-12, 0, 12]) fill('#fff5', () => pen.rect(x - 2, -90, 4, 84));
  if (named('clothes') === 'Work apron') fill('#eadcc0', () => pen.rect(-12, -76, 24, 58));
  if (named('clothes') === 'Draped cloak') fill('#0004', () => { pen.moveTo(-15, -92); pen.lineTo(6, -92); pen.lineTo(-24, -20); });
  fill(skin, () => oval(0, -108, 15, 18));
  if (!['Shaved', 'Balding'].includes(cut)) fill(hair, () => { pen.arc(0, -111, cut === 'Curly' || cut === 'Shaggy' ? 20 : 17, Math.PI, 0); });
  if (cut === 'Bun') fill(hair, () => oval(0, -131, 8, 7));
  if (!['None', 'Moustache'].includes(named('beard'))) fill(hair, () => { pen.arc(0, -103, 14, 0, Math.PI); });
  if (hat === 'Headband' || hat === 'Gold circlet') fill(hat === 'Headband' ? '#b8282e' : '#e0ad3c', () => pen.rect(-17, -119, 34, 5));
  if (hat === 'Turban' || hat === 'Cap') fill('#eadcc0', () => oval(0, -122, hat === 'Turban' ? 21 : 17, hat === 'Turban' ? 11 : 8));
  if (extra === 'Satchel' || extra === 'Scroll case') fill('#6b4428', () => slab(10, -52, 18, 16, 3));
  if (extra === 'Necklace' || extra === 'Keys') fill('#e0ad3c', () => oval(0, extra === 'Keys' ? -48 : -82, 5, 5));
  if (extra === 'Shawl') fill('#eadcc0', () => { pen.moveTo(-18, -92); pen.lineTo(18, -92); pen.lineTo(0, -66); });
  if (extra === 'Reed pen') fill('#eadcc0', () => pen.rect(14, -126, 3, 20));
  pen.restore();
}

function createMirror(canvas) {
  const view = canvas.ownerDocument.defaultView;
  const pen = canvas.getContext('2d');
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
  let wearing;
  let flatFor;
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
    const [across, down] = [Math.floor(width * ratio), Math.floor(height * ratio)];
    if (canvas.width !== across || canvas.height !== down) {
      canvas.width = across;
      canvas.height = down;
      flatFor = null;
      camera.aspect = width / height;
      camera.position.set(0, 1.25, Math.max(5.1, 3.4 / camera.aspect));
      camera.lookAt(0, 0.74, 0);
      camera.updateProjectionMatrix();
    }
    try {
      clerk.group.rotation.y = turn;
      clerk.update({ walking: false, badge: null, item: null }, seconds, now / 1000, still);
      const picture = takePicture(scene, camera, across, down);
      pen.clearRect(0, 0, across, down);
      pen.drawImage(...picture, 0, 0, across, down);
      flatFor = null;
      canvas.removeAttribute('data-flat');
    } catch {
      if (flatFor === wearing) return;
      flatFor = wearing;
      canvas.setAttribute('data-flat', '');
      pen.clearRect(0, 0, across, down);
      paintFlatClerk(pen, across, down, ...wearing);
    }
  }
  frame = view.requestAnimationFrame(draw);
  return {
    wear(look, style) {
      if (clerk) { scene.remove(clerk.group); clerk.dispose(); }
      clerk = createClerk(look, { close: true, style });
      wearing = [look, style];
      scene.add(clerk.group);
    },
    dispose() {
      view.cancelAnimationFrame(frame);
      clerk?.dispose();
      clerk = null;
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
  const mirror = createMirror(sheet.querySelector('canvas'));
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
  let missed = [];
  let retry;
  let shooting;
  let closed = false;
  const view = document.defaultView;
  function shoot() {
    shooting = null;
    const shot = shots.shift();
    if (!shot || closed) return;
    const [canvas, part, wearing] = shot;
    if (canvas.isConnected) {
      try {
        drawItem(canvas, part, look, wearing);
        canvas.parentNode.removeAttribute('data-named');
      } catch {
        // The button says its name until there is a picture for it.
        canvas.parentNode.setAttribute('data-named', '');
        missed.push(shot);
        retry ??= setTimeout(() => { retry = null; shots.push(...missed.splice(0)); keepShooting(); }, RETRY_MS);
      }
    }
    keepShooting();
  }
  function keepShooting() { if (shots.length && !closed) shooting ??= view.requestAnimationFrame(shoot); }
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
    missed = [];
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
    keepShooting();
  }
  const refresh = () => taken().then(value => { if (closed) return; occupied = value; paint(); }).catch(() => {});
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
      closed = true;
      clearTimeout(retry);
      view.cancelAnimationFrame(shooting);
      mirror.dispose();
      sheet.remove();
    },
  };
}

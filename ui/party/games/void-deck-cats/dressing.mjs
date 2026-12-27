import * as T from '../../vendor/three.module.min.js';
import { LOOKS } from '../../looks.mjs';
import { catRig } from './animals.mjs';
import { accessoryIcon, drawCatPreview, portrait } from './cat.mjs';
import { planter } from './estate.mjs';
import { drawNumbers } from './heartlands.mjs';
import { workshop } from './mesh.mjs';
import { brush, group, oval, poly, rect, rng, stroke } from './paint.mjs';
import { collarBadge } from './pictures.mjs';
import { ACCESSORIES, BREEDS, isStyle, outfitName, surprise, togglePiece, withBreed, writeStyle } from './wardrobe.mjs';

const key = 'sofa-angsana-cat';

export function rememberedStyle(look) {
  try {
    const value = localStorage.getItem(key);
    if (isStyle(value)) return value;
  } catch {
    /* A private tab still gets a cat. */
  }
  // The first cat through the door is the tabby from the cover.
  if (look === 0) return writeStyle(0, 0, 4);
  return Number.isInteger(look) ? writeStyle(look % BREEDS.length) : null;
}

export function rememberCat(style) {
  try {
    localStorage.setItem(key, style);
  } catch {
    /* Optional on file URLs. */
  }
}

// Sunshine on the tiled landing. Paint once, leaving the middle free for
// either the running game's own rig or its picture-book twin.
function landing(canvas) {
  const c = brush(canvas.getContext('2d'));
  const rand = rng(328);
  const w = canvas.width,
    h = canvas.height;
  c.scale(w / 360, h / 186);
  const air = c.createLinearGradient(0, 0, 0, 161);
  air.addColorStop(0, '#8ecdc5');
  air.addColorStop(0.61, '#fff0ba');
  rect(c, 0, 0, 360, 186, air);
  for (const [x, y, width, paint] of [
    [54, 34, 116, '#ffefcb'],
    [158, 61, 77, '#f7cb97'],
    [225, 12, 146, '#fdf1c2'],
  ]) {
    rect(c, x, y, width, 120, paint);
    rect(c, x, y, 11, 120, '#e0b18d');
    rect(c, x - 1, y - 4, width + 1, 5, '#ea9173');
    for (let j = y + 5; j < 110; j += 16) {
      rect(c, x + 11, j, width - 11, 7, '#edc195');
      for (let i = x + 15; i < x + width - 10; i += 15) rect(c, i, j, 9, 7, rand() < 0.76 ? '#8aa799' : '#cc9573');
    }
  }
  for (let i = 0; i < 86; i++)
    oval(
      c,
      rand() * 364,
      99 + rand() * 23,
      9 + rand() * 21,
      14 + rand() * 10,
      ['#547e61', '#8aa862', '#becb72'][i % 3],
    );
  rect(c, 0, 87, 360, 28, '#e9b181');
  rect(c, 0, 84, 360, 6, '#ffdda0');
  for (let i = 0; i < 360; i += 14) rect(c, i, 96, 12, 16, i % 4 ? '#62a29b' : '#378577');
  rect(c, 0, 110, 360, 76, '#f1bf89');
  for (let i = -270; i < 670; i += 37) stroke(c, '#d58f6966', 1.2, 180 + (i - 180) * 0.42, 110, i, 188);
  for (const y of [114, 125, 141, 163]) stroke(c, '#d58f6966', 1.2, 0, y, 360, y);
  poly(c, [105, 0, 299, 0, 183, 186, -35, 186], '#fff1ac60');
  poly(c, [89, 110, 233, 110, 120, 186, -50, 186], '#fff2b980');
  for (const [x, width] of [
    [-5, 85],
    [323, 92],
  ]) {
    rect(c, x, 0, width, 128, '#ffdaa3');
    rect(c, x, 69, width, 59, '#399482');
    rect(c, x, 75, width, 4, '#93d6b2');
    rect(c, x + width - 14, 0, 14, 128, '#57325124');
  }
  group(c, 3, 25, () => drawNumbers(c), 0.39, 0.49);
  group(c, 23, 148, () => planter(c, 133, rand), 0.61, 0.77);
  group(c, 342, 142, () => planter(c, 145, rand, false), 0.54, 0.71);
  // Laundry pegs and towels hung out to catch the last of the sunlight.
  stroke(c, '#8f6859', 1.5, 65, 0, 155, 15, 263, 11, 343, -3);
  for (const [x, y, colour] of [
    [84, 3, '#d65b44'],
    [108, 7, '#ffefd0'],
    [251, 11, '#f6b23b'],
    [281, 7, '#328478'],
  ]) {
    group(
      c,
      x,
      y,
      () => {
        rect(c, 0, 0, 17, 21, colour);
        rect(c, 0, 14, 17, 2, '#fff6d8ae');
        for (const n of [2, 13]) rect(c, n, -3, 2.5, 6, '#935e48');
      },
      1,
      1,
      x < 160 ? 0.16 : -0.13,
    );
  }
}

// The whole contact shadow sits on the floor of the 3D preview. Its four
// small pools of shade line up with the paws from every viewing angle.
function landingShadow(kit, scene, doc) {
  const canvas = doc.createElement('canvas');
  canvas.width = 192;
  canvas.height = 288;
  const c = canvas.getContext('2d');
  c.translate(96, 144);
  c.scale(2, 2);
  function pool(x, z, w, h, alpha) {
    group(
      c,
      x,
      z,
      () => {
        const ink = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        ink.addColorStop(0, '#562c2a' + alpha);
        ink.addColorStop(1, '#66363600');
        oval(c, 0, 0, 1, 1, ink);
      },
      w,
      h,
    );
  }
  pool(-3, -6, 35, 54, '61');
  for (const x of [-8, 8]) for (const z of [-24, 23]) pool(x, z, 8, 12, '9c');
  return kit.surface(scene, canvas, 0, 0, 0, 96, 144, -Math.PI / 2, 0, true);
}

const pose = { x: 0, z: 0, dx: 0, dz: 1, walk: 0, paw: 0, meow: 0 };

// A portrait needs one small transparent render target. There is no
// second game scene or audio context. All its resources retire on join.
function model(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost()) return;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new T.Scene();
  const sky = new T.HemisphereLight('#e1edff', '#fac5af', 1.68);
  const sun = new T.DirectionalLight('#ffdfb1', 2.46);
  sun.position.set(10, 18, 9);
  const rim = new T.DirectionalLight('#ffe2a3', 1.13);
  rim.position.set(-5, 8, -8);
  scene.add(sky, sun, rim);
  const camera = new T.OrthographicCamera(-105, 105, 80, -80, 1, 2200);
  const kit = workshop();
  const shadow = landingShadow(kit, scene, canvas.ownerDocument);
  let rig,
    prior,
    before = 0;
  return {
    show(look, style, t, still, turn, pet) {
      if (!rig || prior !== look || rig.style !== style) {
        rig?.dispose();
        rig = catRig(kit, scene, look, false, style);
        shadow.scale.setScalar(rig.root.scale.x);
        prior = look;
      }
      const pitch = 0.29;
      const angle = 0.61 + turn;
      camera.position.set(
        Math.sin(angle) * Math.cos(pitch) * 800,
        50 + Math.sin(pitch) * 800,
        Math.cos(angle) * Math.cos(pitch) * 800 - 7,
      );
      camera.lookAt(0, 50, -7);
      rig.update(pet ? { ...pose, meow: 412, happy: true } : pose, t, Math.min(80, t - before), still);
      before = t;
      renderer.render(scene, camera);
    },
    dispose() {
      rig?.dispose();
      kit.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) renderer.forceContextLoss();
    },
  };
}

function mirror(frame) {
  const doc = frame.ownerDocument;
  const win = doc.defaultView;
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const flat = frame.querySelector('[data-print]');
  const glass = frame.querySelector('[data-glass]');
  let art,
    raf,
    look,
    style,
    touch,
    turn = 0,
    pet = 0,
    last = -100;
  const stop = () => {
    art?.dispose();
    art = null;
  };
  function paper() {
    glass.hidden = true;
    flat.hidden = false;
    stop();
  }
  function draw(now) {
    last = now;
    const still = motion.matches;
    if (art) {
      try {
        art.show(look, style, now, still, turn, now < pet);
        return;
      } catch {
        paper();
      }
    }
    drawCatPreview(flat, look, style, now, still, turn, now < pet);
  }
  const lost = (event) => {
    event.preventDefault();
    paper();
    draw(win.performance.now());
  };
  const tick = (now) => {
    if (!doc.hidden && now - last >= 54) draw(now);
    raf = win.requestAnimationFrame(tick);
  };
  const animate = () => {
    win.cancelAnimationFrame(raf);
    draw(win.performance.now());
    if (!motion.matches) raf = win.requestAnimationFrame(tick);
  };
  try {
    art = model(glass);
  } catch {
    /* Keep the printed cat. */
  }
  if (!art) paper();
  glass.addEventListener('webglcontextlost', lost);
  motion.addEventListener('change', animate);
  frame.addEventListener('pointerdown', (event) => {
    if (event.button || !event.isPrimary) return;
    touch = { x: event.clientX, turn };
    frame.setPointerCapture?.(event.pointerId);
  });
  frame.addEventListener('pointermove', (event) => {
    if (!touch) return;
    turn = touch.turn + ((event.clientX - touch.x) / frame.clientWidth) * Math.PI * 2;
    draw(win.performance.now());
  });
  frame.addEventListener('pointerup', (event) => {
    if (touch && Math.abs(event.clientX - touch.x) < 5 && !motion.matches) pet = win.performance.now() + 450;
    touch = null;
  });
  frame.addEventListener('lostpointercapture', () => {
    touch = null;
  });
  return {
    wear(next, value) {
      look = next;
      style = value;
      animate();
    },
    dispose() {
      win.cancelAnimationFrame(raf);
      motion.removeEventListener('change', animate);
      glass.removeEventListener('webglcontextlost', lost);
      stop();
    },
  };
}

const dice =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="3" width="26" height="26" rx="6" transform="rotate(-8 16 16)" stroke="currentColor" fill="#fff1c6" stroke-width="2.3"/><g fill="#b4422f"><circle cx="9" cy="11" r="2.4"/><circle cx="15.8" cy="16" r="2.4"/><circle cx="23" cy="21" r="2.4"/></g></svg>';

/** The same maker lives on the join form, in the lobby and on the offline title card. */
export function mountWardrobe(root, { self, dress, close }) {
  const doc = root.ownerDocument;
  const shell = doc.createElement(close ? 'dialog' : 'section');
  shell.className = 'vdc-wardrobe';
  shell.setAttribute('aria-label', 'Choose your cat');
  shell.innerHTML = `
    <div class="vdc-fitting">
      <div class="vdc-landing" role="img">
        <canvas data-landing width="720" height="372"></canvas>
        <canvas data-print width="416" height="416" hidden></canvas>
        <canvas data-glass width="490" height="375"></canvas>
        <canvas data-collar aria-hidden="true" width="72" height="72"></canvas>
      </div>
      <output aria-live="polite"></output>
    </div>
    <div class="vdc-fitting-controls">
      <div class="vdc-tabs">
        <button type="button" data-part="breed">Breed</button>
        <button type="button" data-part="accessory">Accessories</button>
        <button type="button" aria-label="Surprise me" title="Surprise me" data-random>${dice}</button>
      </div>
      <div data-choices role="group"></div>
    </div>
    ${close ? '<button type="button" data-done>Done</button>' : ''}`;
  root.append(shell);
  const find = (q) => shell.querySelector(q);
  const stage = find('.vdc-landing');
  const choices = find('[data-choices]');
  const title = find('output');
  const tabs = [...shell.querySelectorAll('[data-part]')];
  let look = self.look,
    mode = 'breed',
    sent = -Infinity,
    timer;
  let style = isStyle(self.style) ? self.style : rememberedStyle(look);
  const reflection = mirror(stage);
  landing(find('[data-landing]'));
  const buttons = Array.from({ length: 8 }, (_, n) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.choice = n;
    const canvas = doc.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = canvas.height = 144;
    button.append(canvas);
    button.addEventListener('click', () => {
      choose(mode === 'breed' ? withBreed(style, n) : togglePiece(style, n));
    });
    choices.append(button);
    return button;
  });
  function paint() {
    const breed = Number(style[0]);
    const extras = style.slice(1);
    const names = mode === 'breed' ? BREEDS : ACCESSORIES;
    const label = outfitName(style);
    stage.setAttribute('aria-label', label + ' · ' + LOOKS[look].name);
    stage.dataset.style = style;
    title.textContent = BREEDS[breed];
    if (extras !== '0') {
      const spoken = doc.createElement('span');
      spoken.className = 'vdc-sr';
      spoken.textContent = label.slice(BREEDS[breed].length);
      title.append(spoken);
      for (const piece of extras) {
        const icon = doc.createElement('canvas');
        icon.width = icon.height = 72;
        icon.setAttribute('aria-hidden', 'true');
        icon.title = ACCESSORIES[piece];
        accessoryIcon(icon, Number(piece));
        title.append(icon);
      }
    }
    const badge = find('[data-collar]');
    const c = brush(badge.getContext('2d'));
    c.clearRect(0, 0, 72, 72);
    collarBadge(c, look, 36, 36, 64);
    reflection.wear(look, style);
    choices.setAttribute('aria-label', mode === 'breed' ? 'Cat breeds' : 'Cat accessories');
    for (const b of tabs) b.setAttribute('aria-pressed', String(mode === b.dataset.part));
    buttons.forEach((button, n) => {
      const canvas = button.firstChild;
      button.setAttribute('aria-label', names[n]);
      button.title = names[n];
      button.setAttribute('aria-pressed', String(mode === 'breed' ? n === breed : extras.includes(String(n))));
      if (mode === 'breed') portrait(canvas, look, writeStyle(n));
      else accessoryIcon(canvas, n);
    });
  }
  function flush() {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    sent = performance.now();
    dress({ look, style });
  }
  function choose(value) {
    style = value;
    rememberCat(style);
    paint();
    // Dedupe quick swipes in the lobby. Always commit the last choice on Done.
    clearTimeout(timer);
    timer = setTimeout(flush, Math.max(0, sent + 230 - performance.now()));
    if (!close) flush();
  }
  for (const tab of tabs)
    tab.addEventListener('click', () => {
      mode = tab.dataset.part;
      paint();
    });
  find('[data-random]').addEventListener('click', () => choose(surprise(style)));
  const done = () => {
    if (sent === -Infinity && !isStyle(self.style)) choose(style);
    flush();
    close();
  };
  if (close) {
    find('[data-done]').addEventListener('click', done);
    shell.addEventListener('cancel', (event) => {
      event.preventDefault();
      done();
    });
    shell.showModal();
  } else dress({ look, style });
  paint();
  return {
    flush() {
      flush();
      if (!close) rememberCat(style);
    },
    update(next) {
      if (next.look < 0 || next.look === look) return;
      look = next.look;
      paint();
      if (!close) dress({ look, style });
    },
    dispose() {
      clearTimeout(timer);
      reflection.dispose();
      if (close) shell.close();
      shell.remove();
    },
  };
}

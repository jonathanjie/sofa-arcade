/** Words that stand in the garden itself: the SHUT stamp, small counts, and the numbers by the iron rings. */
import * as THREE from '../../vendor/three.module.min.js';
import { once } from '../bethlehem-dossier/palace.mjs';

const CARVED = '"NC Carved", "Trebuchet MS", sans-serif';
const HAND = '"NC Hand", Georgia, serif';
const picture = (wide, tall, draw) => {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: wide, height: tall });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const paint = () => { const pen = canvas.getContext('2d'); pen.clearRect(0, 0, wide, tall); pen.save(); draw(pen, wide, tall); pen.restore(); texture.needsUpdate = true; };
  texture.userData.paint = paint;
  paint();
  // A font that arrives late is painted again when it does.
  document.fonts?.load('40px "NC Carved"').then(() => document.fonts.load('40px "NC Hand"')).then(paint, () => {});
  return texture;
};
const billboard = (texture, tall, aspect, depthTest = false) => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest, depthWrite: false, toneMapped: false, fog: false }));
  sprite.scale.set(tall * aspect, tall, 1);
  sprite.renderOrder = 6;
  return sprite;
};

/** A small dark plate with a few words on it. `set` changes them. */
export function createPlate(tall = 0.5, { tint = '#f4e7ce', wide = 256 } = {}) {
  let words = '';
  const texture = picture(wide, 72, (pen, w, h) => {
    if (!words) return;
    Object.assign(pen, { font: `700 46px ${HAND}`, textAlign: 'center', textBaseline: 'middle' });
    const long = Math.min(w, pen.measureText(words).width + 34);
    pen.fillStyle = 'rgba(7,12,24,.8)';
    pen.beginPath(); pen.roundRect((w - long) / 2, 4, long, h - 8, 14); pen.fill();
    pen.fillStyle = tint;
    pen.fillText(words, w / 2, h / 2 + 1, w - 20);
  });
  const sprite = billboard(texture, tall, wide / 72);
  sprite.visible = false;
  return {
    sprite,
    set(next) {
      if (next === words) return;
      words = next;
      sprite.visible = Boolean(words);
      texture.userData.paint();
    },
  };
}

/** The number of an iron ring, on a round tag. A rusted one is crossed out. */
export const ringTag = (number, rusted, tall) => billboard(once(`ring tag ${number} ${rusted}`, () => picture(96, 96, pen => {
  pen.beginPath(); pen.arc(48, 48, 40, 0, Math.PI * 2); pen.fillStyle = rusted ? '#5a2115' : '#f2dfb2'; pen.fill();
  pen.lineWidth = 6; pen.strokeStyle = rusted ? '#a85032' : '#4a3318'; pen.stroke();
  if (rusted) { pen.lineCap = 'round'; pen.lineWidth = 11; pen.strokeStyle = '#e88f68'; pen.beginPath(); pen.moveTo(32, 32); pen.lineTo(64, 64); pen.moveTo(64, 32); pen.lineTo(32, 64); pen.stroke(); return; }
  Object.assign(pen, { font: `700 58px ${HAND}`, textAlign: 'center', textBaseline: 'middle', fillStyle: '#1f140a' }); pen.fillText(String(number), 48, 52);
})), tall, 1);
/** The letter on a bell. */
export const bellTag = (letter, tall) => billboard(once(`bell tag ${letter}`, () => picture(96, 96, pen => {
  pen.beginPath(); pen.roundRect(14, 10, 68, 76, 16); pen.fillStyle = '#fff1cc'; pen.fill(); pen.lineWidth = 6; pen.strokeStyle = '#6b4416'; pen.stroke();
  Object.assign(pen, { font: `700 60px ${HAND}`, textAlign: 'center', textBaseline: 'middle', fillStyle: '#251708' }); pen.fillText(letter, 48, 51);
})), tall, 1);

/** SHUT, in the same red and cream as the list on the TV. Every one of the ten is the same. */
function stampFace(pen, w, h) {
  const board = pen.createLinearGradient(0, 0, 0, h);
  for (const [stop, shade] of [[0, '#cf3a3c'], [0.5, '#b8282e'], [1, '#8a1b23']]) board.addColorStop(stop, shade);
  pen.beginPath(); pen.roundRect(10, 10, w - 20, h - 20, 16); pen.fillStyle = board; pen.fill();
  pen.save(); pen.clip();
  // Worn like a stamp that has been used all night.
  for (let k = 0; k < 150; k++) { pen.fillStyle = `rgba(${k % 2 ? '40,4,10' : '255,190,170'},${0.05 + (k % 5) * 0.03})`; pen.beginPath(); pen.arc((k * 97.3) % w, (k * 61.7) % h, 1 + (k % 4), 0, 7); pen.fill(); }
  pen.restore();
  pen.lineWidth = 7; pen.strokeStyle = '#ffb3a2'; pen.beginPath(); pen.roundRect(14, 14, w - 28, h - 28, 13); pen.stroke();
  pen.lineWidth = 3; pen.strokeStyle = 'rgba(255,220,205,.75)'; pen.beginPath(); pen.roundRect(27, 27, w - 54, h - 54, 8); pen.stroke();
  Object.assign(pen, { font: `112px ${CARVED}`, textAlign: 'center', textBaseline: 'middle' });
  pen.fillStyle = 'rgba(60,4,12,.7)'; pen.fillText('SHUT', w / 2 + 3, h / 2 + 8, w - 76);
  pen.fillStyle = '#fff3dc'; pen.fillText('SHUT', w / 2, h / 2 + 4, w - 76);
}
const CRACK = [[0.56, 0], [0.5, 0.2], [0.58, 0.36], [0.46, 0.55], [0.54, 0.72], [0.47, 1]];
/** One half of a stamp that the quake has split. */
const half = side => (pen, w, h) => {
  pen.beginPath();
  CRACK.forEach(([x, y], n) => (n ? pen.lineTo(x * w, y * h) : pen.moveTo(x * w, y * h)));
  pen.lineTo(side < 0 ? 0 : w, h); pen.lineTo(side < 0 ? 0 : w, 0); pen.closePath();
  pen.save(); pen.clip(); stampFace(pen, w, h); pen.restore();
  pen.beginPath(); CRACK.forEach(([x, y], n) => (n ? pen.lineTo(x * w, y * h) : pen.moveTo(x * w, y * h)));
  pen.lineWidth = 5; pen.strokeStyle = '#ffe3d2'; pen.stroke();
};
/** `size` is how tall it stands. It slams down once, and can crack. */
export function createStamp(size) {
  const [w, h] = [384, 192];
  const group = new THREE.Group();
  const whole = billboard(once('stamp', () => picture(w, h, stampFace)), size, w / h);
  const halves = [-1, 1].map(side => billboard(once(`stamp half ${side}`, () => picture(w, h, half(side))), size, w / h));
  whole.material.rotation = -0.06;
  group.add(whole, ...halves);
  group.visible = false;
  let age = 9;
  return {
    group,
    slam() { age = 0; },
    /** `crack` runs from 0, whole, to 1, fallen apart. */
    update(shown, crack, seconds, still) {
      group.visible = shown;
      if (!shown) return false;
      age += seconds;
      const drop = still ? 1 : Math.min(1, age / 0.16);
      const bounce = still || age > 0.5 ? 0 : Math.sin(age * 34) * Math.exp(-age * 11) * 0.12;
      const big = 1 + (1 - drop) ** 2 * 2.6 + bounce;
      whole.scale.set(size * 2 * big, size * big, 1);
      whole.material.opacity = drop;
      whole.visible = !crack;
      halves.forEach((sprite, n) => {
        sprite.visible = crack > 0;
        sprite.material.rotation = -0.06 + (n ? -1 : 1) * crack * 0.24;
        // Sideways on the screen is along +x and -z.
        const out = (n ? 1 : -1) * (0.05 + crack * 0.16) * size;
        sprite.position.set(out * 0.7, -crack * crack * 0.3 * size * (n ? 1 : 0.55), -out * 0.7);
      });
      return age - seconds < 0.16 && age >= 0.16;
    },
  };
}

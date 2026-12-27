/** The same pictures turn up in Kaya's book, the phone buttons and the TV.
 * A player sees the red cushion in the street before learning its name. */
import { INK, DARK, PAPER, TAU, brush, group, oval, rect, path, stroke, poly } from './paint.mjs';
import { head, cat, breedCoats, coats, portrait } from './cat.mjs';
import { LOOKS } from '../../looks.mjs';
import { catStyle } from './wardrobe.mjs';
import { drawItem, basket, bicycle, carton, smallProp, pawprint, mynah, stamp as badgeArt } from './props.mjs';
import { PLAYTHINGS, WISHES } from './block.mjs';
import { COLOURS, LIT, LOST, JOB, lit, sleeping, sprinklers } from './districts.mjs';
import { lantern } from './streets.mjs';
import { festival, openStall, stalls } from './festival.mjs';

const gold = '#ffb62f',
  red = '#ed5635',
  blue = '#3598b3',
  jade = '#20775c';
const skin = '#ffbd85';
export const symbols = ['kaya', 'crab0', 'drum0', 'flower', 'lantern', 'boat'];
export const shortPlaces = ['328', 'Market', 'School', 'Garden', 'Square', 'Canal'];
const objects = {
  crab0: 1.15,
  crab1: 1.15,
  crab2: 1.15,
  tiger: 1.15,
  cushion: 1,
  slipper: 1.05,
  fish: 1.16,
  bell: 1.52,
  ball: 1.45,
  sock: 1.32,
  can: 1.07,
  fan: 1.12,
  duck: 1.2,
  shuttle: 1.7,
  roof: 1.43,
  sun: 1.26,
};
const at = (c, x, y, size, paint, angle = 0) => group(c, x, y, paint, size, size, angle);
function ripple(c, x, y) {
  for (const h of [0, 8]) path(c, 'M' + (x - 27) + ' ' + (y + h) + 'q6 5 13 0 t14 0 t14 0 t13 0', null, '#197d9e', 3.6);
}
function waves(c) {
  for (const x of [19, 27]) path(c, 'M' + x + ' -17q12 10 1 22', null, INK, 4);
}
function paw(c, x, y, size, angle = 0) {
  at(c, x, y, size, () => pawprint(c, '#6c3727'), angle);
}
function heart(c, x, y, size) {
  at(c, x, y, size, () => path(c, 'M0 13Q-21 -2 -11 -10Q-4 -16 0 -7Q6 -16 13 -9Q20 -1 0 13Z', '#ff4d53', INK, 2.1));
}
function arrow(c, colour = INK) {
  path(c, 'M-18 -4L4 -4L4 -14L20 0L4 14L4 4L-18 4Z', colour, colour, 3);
}
function drum(c, colour) {
  path(c, 'M-26 -12V17Q-2 34 26 17V-12Z', colour, INK, 3.4);
  path(c, 'M-23 -5L-14 17L-3 -3L8 18L21 -5', null, '#ffdb7e', 3);
  path(c, 'M-25 10Q0 24 25 10', null, INK, 2.5);
  oval(c, 0, -11, 26, 12, '#ffe3a5', INK, 3.3);
  oval(c, 0, -11, 19, 7, '#f3c575');
  stroke(c, INK, 6, 3, -10, 24, -30);
  stroke(c, '#ae582f', 3, 3, -10, 24, -30);
  oval(c, 3, -10, 6, 5, red, INK, 2);
}
function blossom(c) {
  stroke(c, jade, 6, 0, 5, 0, 29);
  oval(c, -11, 21, 13, 6, '#68a649', DARK, 2, 0.47);
  oval(c, 11, 23, 12, 6, '#8ac957', DARK, 2, -0.47);
  for (let i = 0; i < 9; i++) at(c, 0, -8, 1, () => oval(c, 0, -14, 7.5, 11, gold, '#9c4e26', 1.8), (i * TAU) / 9);
  oval(c, 0, -8, 12, 12, '#713826', INK, 2.4);
  for (const x of [-5, 3]) oval(c, x, -10, 1.8, 2, '#ffce84');
}
function otter(c) {
  for (const x of [-20, 20]) oval(c, x, -13, 7, 7, '#a65737', INK, 2.8);
  oval(c, 0, 0, 25, 21, '#a65737', INK, 3);
  for (const x of [-10, 10]) {
    oval(c, x, -4, 3, 4, INK);
    oval(c, x - 1, -5, 1, 1, PAPER);
    oval(c, x * 0.58, 8, 9, 8, '#ffe2b0');
    stroke(c, INK, 1.9, Math.sign(x) * 13, 8, Math.sign(x) * 28, 6);
    stroke(c, INK, 1.9, Math.sign(x) * 15, 11, Math.sign(x) * 29, 14);
  }
  oval(c, 0, 2, 5, 3, INK);
  ripple(c, 0, 21);
}
function walkCat(c, look, jump = false, style) {
  at(
    c,
    3,
    jump ? 12 : 16,
    0.39,
    () => cat(c, { look, style, face: 1, dz: 0, walk: 202, jumping: jump }, 248),
    jump ? -0.39 : 0,
  );
}
// Each programme uses its own three stamps. The dark outer rim and the
// check are recognisable on a TV and on a 20-pixel notebook button.
export function seal(c, i, score) {
  const full = score === 3;
  const ink = full ? '#16715b' : '#945137';
  oval(c, 0, 0, 31, 31, full ? '#d2f4cd' : '#fff1d2', ink, full ? 4 : 2.5);
  if (full) oval(c, 0, 0, 26, 26, null, ink, 1.6);
  else {
    c.save();
    c.setLineDash([3, 4]);
    oval(c, 0, 0, 27, 27, null, ink, 2);
    c.restore();
  }
  at(c, 0, -2, 0.97, () => stalls[i].drawIcon(c));
  if (score < 0) return;
  if (full) at(c, 20, 19, 0.58, () => picture(c, 'done'));
  else
    for (const j of [0, 1, 2]) {
      oval(c, 13 * (j - 1), j === 1 ? 27 : 24, 5, 5, j < score ? jade : PAPER, INK, 2);
    }
}
export function sealKey(s, i) {
  return 'seal-' + i + '-' + (s.night.stamps.includes(i) ? 3 : s.night.games[i].score);
}
export const stampRow = (s) => s.night.order.map((i) => sealKey(s, i));

function picture(c, key, look = 0, style) {
  if (key.startsWith('seal-')) {
    const [, district, score] = key.split('-');
    return seal(c, Number(district), score === 'blank' ? -1 : Number(score));
  }
  const stall = stalls.find((d) => d?.icon === key);
  if (stall) return at(c, 0, 0, 1.36, () => stall.drawIcon(c));
  if (objects[key]) return drawItem(c, key, 0, 0, objects[key], key === 'slipper' ? 0.5 : 0);
  if (key.startsWith('drum')) return drum(c, COLOURS[Number(key.slice(-1))] || red);
  if (key.startsWith('cat-')) return at(c, 0, 0, 0.88, () => head(c, Number(key.slice(4)), 0, false, false, false, false, style));
  switch (key) {
    case 'reel':
      path(c, 'M-23 -6H22V23H-23Z', gold, INK, 3);
      for (const y of [2, 8, 14]) stroke(c, '#a94926', 2, -20, y, 19, y);
      for (const y of [-7, 22]) oval(c, 0, y, 28, 7, red, INK, 3);
      stroke(c, INK, 5, 0, -8, 0, -20, -15, -20);
      oval(c, -16, -23, 6, 8, gold, INK, 3);
      break;
    case 'hoop':
      for (const f of [-1, 1]) stroke(c, INK, 3, 25 * f, -5, 20 * f, -27);
      path(c, 'M-30 -4L-18 24L-7 8L0 25L12 6L19 23L29 -5', null, '#8e422e', 3);
      oval(c, 0, -5, 29, 13, null, INK, 10);
      oval(c, 0, -5, 29, 13, null, gold, 5);
      break;
    case 'creel':
      path(c, 'M-31 -12L-21 20Q0 30 21 20L31 -12', '#ce7f39', INK, 3);
      for (const y of [3, 10, 17]) path(c, 'M-23 ' + y + 'q23 11 46 0', null, gold, 2.5);
      for (const x of [-17, -6, 6, 17]) stroke(c, '#773928', 2, x, 0, x * 0.8, 21);
      oval(c, 0, -12, 31, 13, '#864726', INK, 3);
      oval(c, 0, -12, 28, 10, null, gold, 3.5);
      break;
    case 'kaya':
      return at(c, 0, 4, 0.88, () => head(c, 1, 0.1, false, false, false, true));
    case 'hi':
      at(c, -6, 8, 0.7, () => head(c, 1, 0.05, false, false, false, true));
      heart(c, 20, -18, 0.9);
      break;
    case 'meow':
      at(c, -7, 4, 0.69, () => head(c, look, 0.35, true, false, false, false, style));
      waves(c);
      break;
    case 'call':
      at(c, -11, 9, 0.58, () => head(c, look, 0.3, true, false, false, false, style));
      at(c, 14, -1, 0.57, () => head(c, look === 1 ? 0 : 1, -0.42));
      path(c, 'M-3 -17l-2 -13M-12 -16l-6 -8', null, INK, 3.8);
      break;
    case 'wake':
      at(c, 0, 12, 0.88, () => drawItem(c, 'crab0', 0, 0));
      for (let i = 0; i < 3; i++) at(c, (i - 1) * 13, -15, 1, () => stroke(c, blue, 4, 0, -7, 0, 1), (i - 1) * 0.51);
      break;
    case 'splash':
      at(c, 0, -6, 0.78, () => walkCat(c, look, true, style));
      path(
        c,
        'M-23 25Q-26 18 -31 10Q-18 7 -14 18Q-13 8 -4 4L0 17Q7 2 15 6L12 18Q27 9 30 15L23 26Z',
        '#49c9ee',
        INK,
        2.8,
      );
      break;
    case 'jump':
      walkCat(c, look, true, style);
      path(c, 'M-23 26Q-13 9 -6 7M-12 28Q-4 16 4 15', null, INK, 3.2);
      break;
    case 'walk':
      paw(c, -11, 12, 1.17, 0.41);
      paw(c, 12, -14, 1.14, 0.41);
      break;
    case 'swat':
      paw(c, -3, 0, 1.85, 0.38);
      path(c, 'M17 -25L24 -32M23 -15L33 -17M10 -28L11 -35', null, INK, 3);
      break;
    case 'pin':
      path(c, 'M0 32Q-25 2 -22 -11Q-19 -31 0 -31Q23 -30 23 -8Q22 7 0 32Z', red, INK, 3.2);
      oval(c, 0, -10, 13, 13, PAPER, INK, 2);
      paw(c, 0, -9, 0.77);
      break;
    case 'tap':
      oval(c, -7, -16, 15, 15, null, red, 3);
      oval(c, -7, -16, 9, 9, null, red, 2);
      path(c, 'M-7 18L-12 8Q-16 0 -9 -1L-5 3L-9 -17Q-8 -25 -2 -19L4 0Q26 -3 25 10L22 24L6 30Z', skin, INK, 3);
      break;
    case 'out':
      at(c, 0, -2, 1.22, () => arrow(c), -Math.PI / 2);
      path(c, 'M-20 16V25H20V16', null, INK, 4);
      break;
    case 'down':
      at(c, 0, -4, 1.1, () => arrow(c), Math.PI / 2);
      path(c, 'M-20 16V25H20V16', null, INK, 4);
      break;
    case 'arrow':
      arrow(c, '#895337');
      break;
    case 'again':
      path(c, 'M21 -10A23 23 0 1 0 20 12', null, DARK, 7);
      poly(c, [25, -27, 26, -3, 4, -10], DARK);
      break;
    case 'done':
      oval(c, 0, 0, 26, 26, jade, INK, 2.6);
      stroke(c, PAPER, 6, -13, 0, -3, 11, 15, -11);
      break;
    case 'tub':
      path(c, 'M-31 -12L-24 23Q0 32 24 23L31 -12Z', blue, INK, 3);
      oval(c, 0, -12, 31, 10, '#91dcde', INK, 3);
      oval(c, 0, -10, 24, 6, '#327791');
      stroke(c, PAPER, 4, -18, 5, -16, 15);
      break;
    case 'boat':
      ripple(c, 0, 19);
      path(c, 'M-32 -6Q0 7 32 -6L21 13Q0 21 -21 13Z', '#c36d31', INK, 3);
      path(c, 'M-32 -6Q0 -23 32 -6Q0 9 -32 -6Z', '#ffd482', INK, 3);
      stroke(c, INK, 7, -21, 10, 24, -28);
      stroke(c, '#a4472c', 3, -21, 10, 24, -28);
      path(c, 'M-16 3L-9 10L-24 25L-33 18Z', '#e99739', INK, 2);
      break;
    case 'jetty':
      ripple(c, 0, 22);
      rect(c, -32, -9, 64, 18, '#d48b3c', INK, 3, 3);
      for (const x of [-21, 21]) {
        rect(c, x - 5, -22, 10, 42, '#bf743b', INK, 2);
        rect(c, x - 7, -24, 14, 10, red, INK, 2, 3);
        rect(c, x - 5, -11, 10, 7, PAPER);
      }
      break;
    case 'otter':
      otter(c);
      break;
    case 'bird':
      at(c, -4, 12, 1.08, () => mynah(c, { face: 1, walk: false }, 0, false));
      break;
    case 'flower':
      blossom(c);
      break;
    case 'water':
      path(c, 'M0 -31Q12 -14 18 1A20 20 0 1 1 -18 1Q-12 -14 0 -31Z', '#5ec7db', DARK, 3);
      path(c, 'M-11 6Q-11 14 -4 17', null, PAPER, 4);
      break;
    case 'wheel':
      oval(c, 0, 0, 26, 26, gold, INK, 3);
      oval(c, 0, 0, 18, 18, PAPER, INK, 2);
      for (let i = 0; i < 3; i++) at(c, 0, 0, 1, () => stroke(c, red, 6, -18, 0, 17, 0), (i * TAU) / 6);
      oval(c, 0, 0, 7, 7, gold, INK, 2.5);
      break;
    case 'faucet':
      path(c, 'M-29 -13H8Q25 -13 25 5V10H9V4Q9 0 4 0H-29Z', '#73b7aa', INK, 3);
      rect(c, -10, -21, 10, 13, '#73b7aa', INK, 2);
      rect(c, -20, -26, 30, 8, red, INK, 2, 3);
      at(c, 17, 22, 0.29, () => picture(c, 'water'));
      break;
    case 'lantern':
    case 'dark':
      lantern(c, 0, 0, key === 'lantern', 0.87);
      break;
    case 'music':
      stroke(c, INK, 5, -12, 17, -12, -16, 20, -23, 20, 7);
      stroke(c, INK, 5, -11, -9, 20, -16);
      oval(c, -20, 17, 12, 9, red, INK, 3, -0.4);
      oval(c, 12, 9, 12, 9, red, INK, 3, -0.4);
      break;
    case 'gong':
      for (const x of [-24, 24]) stroke(c, INK, 5, x, -25, x, 23);
      stroke(c, INK, 5, -31, -24, 31, -24);
      oval(c, 0, 0, 21, 21, gold, INK, 3);
      oval(c, 0, 0, 11, 11, '#e2822e', '#7b412b', 2);
      stroke(c, INK, 4, 4, -3, 27, 25);
      oval(c, 5, -1, 7, 7, red, INK, 2);
      break;
    case 'box':
      carton(c, 3, 20, 49, false);
      at(c, 1, -6, 0.55, () => head(c, look, 0, false, false, false, false, style));
      carton(c, 3, 20, 49, true);
      break;
    case 'seat':
      path(c, 'M-16 5L-21 27M16 5L21 27M-16 21H16', null, INK, 6);
      rect(c, -21, -12, 42, 21, red, INK, 2);
      oval(c, 0, -12, 24, 11, '#ff8e62', INK, 3);
      break;
    case 'slide':
      path(c, 'M-24 24V-22H-9M-23 -6H-7M-23 9H-7M-7 -20V24', null, '#1c7f83', 5);
      path(c, 'M-17 -24C7 -25 -1 13 27 11V23C-8 25 -6 -14 -17 -12Z', red, INK, 3);
      break;
    case 'basket':
      at(c, 0, 13, 0.73, () => basket(c), -0.15);
      break;
    case 'bike':
      at(c, 0, 9, 0.45, () => bicycle(c));
      break;
    case 'ice':
      path(c, 'M-26 -16L10 -26L27 -12L24 16L-6 27L-26 14Z', '#78caeb', DARK, 3);
      path(c, 'M-26 -16L-5 -5L27 -12L10 -26Z', '#cff8fb', DARK, 2);
      stroke(c, DARK, 2, -5, -5, -6, 27);
      stroke(c, PAPER, 4, 5, 2, 4, 14);
      break;
    case 'orange':
    case 'yarn':
    case 'tin':
      at(c, 0, 0, key === 'yarn' ? 1.25 : 1.45, () =>
        smallProp(
          c,
          PLAYTHINGS.find((p) => p.kind === key),
          -0.27,
        ),
      );
      break;
    case 'tins':
      for (const x of [-1, 0, 1])
        at(c, x * 19, Math.abs(x) * 8 - 4, 0.75, () => smallProp(c, PLAYTHINGS[1 + x], x * 0.19));
      break;
    case 'rain':
      for (const x of [-16, 0, 16]) stroke(c, blue, 4, x, 9, x - 5, 24);
      path(c, 'M-18 5A10 10 0 0 1 -16 -15A17 17 0 0 1 16 -14A10 10 0 0 1 18 5Z', '#bddadc', INK, 3);
      break;
    case 'lift':
      rect(c, -25, -29, 50, 56, '#698996', INK, 3, 4);
      rect(c, -19, -13, 38, 40, '#afcccb', INK, 2);
      stroke(c, INK, 2, 0, -12, 0, 26);
      poly(c, [-9, -18, -4, -24, 1, -18], PAPER);
      poly(c, [3, -24, 8, -18, 13, -24], PAPER);
      break;
    case 'mat':
      path(c, 'M-23 -17H23L32 18H-32Z', '#245f86', INK, 3);
      rect(c, -25, -11, 50, 24, null, gold, 2);
      paw(c, 0, 1, 0.7);
      break;
    case 'book':
      path(c, 'M-28 -17Q-14 -24 0 -15Q14 -24 28 -17V23Q12 17 0 26Q-13 16 -28 23Z', '#f4b947', INK, 3);
      path(c, 'M-25 -20Q-13 -26 0 -17Q13 -26 25 -20V16Q11 12 0 20Q-11 12 -25 16Z', PAPER, INK, 2);
      stroke(c, INK, 2, 0, -16, 0, 18);
      paw(c, 13, -1, 0.61, 0.3);
      break;
    case 'tricks':
      at(c, 0, 3, 0.8, () => head(c, look, 0, false, false, false, true, style));
      path(c, 'M-30 -13L-25 -26L-19 -18M22 -23L29 -29L29 -14', red, INK, 2);
      break;
    case 'map':
      path(c, 'M-30 -20L-10 -27L9 -19L29 -26V21L10 28L-10 20L-30 27Z', '#fef3c1', INK, 3);
      path(c, 'M-10 -27V20M9 -19V27', null, '#a3734d', 2);
      path(c, 'M-24 13L-14 1L2 9L13 -5', null, jade, 4);
      at(c, 14, -9, 0.54, () => picture(c, 'pin'));
      break;
    default:
      paw(c, 0, 0, 1.85);
  }
}

// Keep the player mark visible even if the whole room wears the same thing.
export function collarBadge(c, look, x, y, size) {
  group(c, x, y, () => {
    oval(c, 0, 0, 30, 30, LOOKS[look].colour, INK, 3.4);
    group(c, 0, 0, () => badgeArt(c, look), 1.9);
  }, size / 64);
}

export function playerPortrait(canvas, look = 0, style) {
  portrait(canvas, look, style);
  const side = Math.min(canvas.width, canvas.height);
  collarBadge(canvas.getContext('2d'), look, canvas.width - side * 0.18, canvas.height - side * 0.18, side * 0.35);
}

// On the ready screen the cat demonstrates the two grips. The playfield
// and three pictures are arranged just like the controls during play.
export function drawGrip(canvas, look = 0, style) {
  const outfit = catStyle(look, style);
  const [fur, mark] = outfit.custom ? breedCoats[outfit.breed] : coats[look];
  canvas.width = 680;
  canvas.height = 324;
  const c = brush(canvas.getContext('2d'));
  c.scale(2, 2);
  // The top of a portrait phone turns to the left.
  rect(c, 57, 4, 14, 25, PAPER, INK, 2, 3);
  oval(c, 64, 8, 1.6, 1.6, INK);
  path(c, 'M51 14Q28 16 29 38M21 31L29 39L36 30', null, jade, 4);
  // The phone frame, Block 328 and the tiled path.
  rect(c, 43, 23, 254, 125, INK, INK, 3, 19);
  rect(c, 43, 19, 254, 125, '#69c3ac', INK, 3, 19);
  rect(c, 50, 26, 240, 111, '#ffca89', INK, 3, 13);
  rect(c, 52, 28, 236, 54, '#b1ded8', null, 0, 11);
  rect(c, 84, 40, 168, 37, '#fff3cc', INK, 1.9);
  for (const x of [91, 114, 137, 160, 183, 206, 229]) {
    rect(c, x, 46, 16, 22, '#477274');
    rect(c, x + 7, 46, 2, 22, PAPER);
  }
  rect(c, 80, 36, 176, 7, '#f27046', INK, 1.9, 2);
  rect(c, 84, 59, 168, 11, '#ffdfad', '#93513c', 1.8);
  rect(c, 84, 70, 168, 7, '#ef8153', INK, 1.9);
  rect(c, 132, 56, 19, 10, red, INK, 1, 2);
  rect(c, 154, 56, 12, 12, blue, INK, 1, 2);
  for (const [x, r] of [
    [78, 24],
    [245, 17],
    [263, 19],
  ]) {
    oval(c, x, 60, r, r, '#4c994e', INK, 1.8);
    oval(c, x - 5, 51, r * 0.71, r * 0.66, '#94bf4b');
    rect(c, x - 2, 71, 5, 15, '#814337');
  }
  path(c, 'M53 101H288M106 134L136 78M223 134L202 78M170 78V134', null, '#ee9759', 1.7);
  rect(c, 53, 64, 6, 34, INK, INK, 1.6, 3);
  oval(c, 164, 112, 24, 5, '#c3804c');
  at(c, 164, 93, 0.88, () => walkCat(c, look, false, style));
  // Joystick and the same three stamps as the live HUD.
  oval(c, 94, 99, 29, 29, '#60392885', PAPER, 2.5);
  oval(c, 104, 92, 13, 13, PAPER, INK, 2.4);
  for (const [key, x, y, r, colour] of [
    ['jump', 224, 76, 15, '#92d9c3'],
    ['meow', 220, 112, 15, '#ffe076'],
    ['swat', 261, 94, 19, PAPER],
  ]) {
    oval(c, x, y + 2, r, r, INK);
    oval(c, x, y, r, r, colour, INK, 2.2);
    at(c, x, y, r / 43, () => picture(c, key, look, style));
  }
  // Two striped paws curl over the lower corners.
  for (const side of [-1, 1])
    group(
      c,
      170,
      0,
      () => {
        path(
          c,
          'M154 151Q167 123 155 104L127 90Q107 82 100 98Q97 107 103 113Q99 128 118 134L121 151Z',
          fur,
          INK,
          3,
        );
        path(c, 'M152 103L132 109L160 113M161 122L139 127L161 133', mark);
        path(c, 'M103 113Q108 104 115 108M110 127Q112 118 122 118', null, INK, 2.3);
      },
      side,
      1,
    );
}

/** Each stamp uses the drawing tools for the illustrated fallback. Repaint
 * when its subject changes, never as part of the 3D frame loop. */
export function sketch(canvas, key, look = 0, style) {
  const mark = key + '|' + look + '|' + (style ?? '');
  if (canvas.dataset.mark === mark) return;
  canvas.dataset.mark = mark;
  canvas.width = canvas.height = 144;
  const c = brush(canvas.getContext('2d'));
  at(c, 72, 72, 2, () => picture(c, key, look, style));
}
export const stamp = (key) => '<canvas data-art="' + key + '" aria-hidden="true"></canvas>';
export const strip = (keys) => keys.map(stamp).join('');
export function drawStamps(root, look = 0, style) {
  for (const tile of root.querySelectorAll('[data-art]')) sketch(tile, tile.dataset.art, look, style);
}
export function illustrate(node, keys, alt, look = 0, style) {
  const mark = keys.join('|') + ':' + look + '|' + (style ?? '');
  if (mark !== node.dataset.mark) {
    node.dataset.mark = mark;
    node.innerHTML = strip(keys);
    drawStamps(node, look, style);
  }
  if (alt && node.getAttribute('aria-label') !== alt) node.setAttribute('aria-label', alt);
}
export function lampRow(s) {
  return [0, 1, 2, 3, 5].map((i) => (lit(s, i) ? 'lantern' : 'dark'));
}
export function taskPictures(s, i, me) {
  if (s.won) return ['hi', 'lantern', 'done'];
  if (openStall(s, i)) {
    const boat = me?.on === 'boat';
    const steps = [
      ['tinphone', 'meow', 'tinphone'],
      ['durian', 'swat', 'creel'],
      ['takraw', 'swat', 'hoop'],
      ['moth', 'swat', 'lantern'],
      null,
      [boat ? 'boat' : 'reel', 'moon', boat ? 'splash' : 'swat'],
    ][i];
    return [steps[0], 'arrow', steps[1], 'arrow', steps[2]];
  }
  if (festival(s)) return stampRow(s);
  if (i === 4 || s.parade || s.lights === LIT) return s.lights === LIT ? ['kaya', 'walk', 'lantern'] : lampRow(s);
  if (lit(s, i)) return [symbols[i], 'arrow', 'lantern'];
  if (i === 0) {
    if (s.rain) return ['rain', 'kaya', 'arrow', 'lift'];
    if (me?.item && WISHES.some((w) => w.key === me.item)) return [me.item, 'arrow', 'kaya'];
    return WISHES.filter((w) => !(w.bit & s.done))
      .map((w) => w.key)
      .concat('arrow', 'kaya');
  }
  if (i === 1 && sleeping(s)) return ['meow', 'arrow', 'crab0', 'arrow', 'tub'];
  if (i === 2 && s.jobs & JOB.dance) return ['gong', 'arrow', 'jump', 'arrow', 'drum1'];
  if (i === 3 && sprinklers(s)) return ['jump', 'arrow', 'water', 'flower'];
  if (i === 5 && s.jobs & JOB.shy && s.boat.aboard !== 7) return ['boat', 'meow', 'arrow', 'otter'];
  if (i === 1) return ['crab0', 'arrow', 'tub'];
  if (i === 2) return ['gong', 'arrow', 'drum0', 'drum1', 'drum2'];
  if (i === 3) return ['water', 'arrow', 'flower'];
  if (i === 5) return ['otter', 'arrow', 'boat', 'arrow', 'jetty'];
  return [];
}
export function progress(s, i, me) {
  if (s.won) return ['hi'];
  if (me.item) {
    if (LOST[me.item]) return [me.item, 'arrow', LOST[me.item].icon];
    if (me.item.startsWith('crab')) return [me.item, 'arrow', 'tub'];
    if (WISHES.some((w) => w.key === me.item)) return [me.item, 'arrow', 'kaya'];
    if (me.item === 'shuttle') return [me.item, 'arrow', 'drum0'];
    return [me.item];
  }
  if (openStall(s, i)) return [0, 1, 2].map((n) => (n < s.night.games[i].score ? 'done' : stalls[i].icon));
  if (festival(s)) return stampRow(s);
  if (s.parade || s.lights === LIT) return ['kaya', 'walk', 'lantern'];
  if (lit(s, i) || i === 4) return lampRow(s);
  if (i === 0 && !s.rain) return WISHES.map((w) => (s.done & w.bit ? 'done' : w.key));
  if (i === 1 || i === 3 || i === 5) {
    if (i === 3 && sprinklers(s)) return ['jump', ...[1, 2, 4].map((n) => (s.splashed & n ? 'done' : 'water'))];
    const mask = i === 1 ? s.catch : i === 3 ? s.bloom : s.boat.aboard;
    const cue = (i === 1 && sleeping(s)) || (i === 5 && s.jobs & JOB.shy && s.boat.on && mask !== 7);
    if (i === 5 && mask === 7) return ['boat', 'arrow', 'jetty'];
    const icons = [1, 2, 4].map((n) => (mask & n ? 'done' : i === 5 ? 'otter' : symbols[i]));
    return cue ? ['meow', ...icons] : icons;
  }
  if (i === 2 && s.band.phase === 'echo' && s.jobs & JOB.dance) return ['jump', 'arrow', 'music'];
  if (i === 2) return s.band.stage ? ['drum0', 'done', 'music'] : ['gong', 'arrow', 'music'];
  return taskPictures(s, i, me);
}
export const trickPictures = {
  seat: ['jump', 'seat'],
  goal: ['swat', 'ball'],
  box: ['box'],
  bell: ['bike', 'bell'],
  basket: ['basket', 'sock'],
  slippers: ['slipper', 'mat'],
  slide: ['slide'],
  ice: ['jump', 'ice'],
  drum: ['jump', 'drum1'],
  garden: ['jump', 'water'],
  sampan: ['jump', 'boat'],
  shuttle: ['shuttle', 'drum0'],
  tins: ['tins'],
  yarn: ['yarn', 'kaya'],
  fruit: ['orange', 'tub'],
  can: ['can', 'faucet'],
  fan: ['fan', 'lantern'],
  duck: ['duck', 'jetty'],
};
export const actionArt = (p, me) => {
  const { act, key } = p;
  if (act === 'festival') {
    if (key.startsWith('line-')) return 'tinphone';
    if (key.startsWith('market')) return 'durian';
    if (key === 'school-hold') return 'hoop';
    if (key.startsWith('school')) return 'takraw';
    if (key.startsWith('moth')) return 'moth';
    return 'reel';
  }
  if (act === 'take') return key || 'paw';
  if (act === 'drop' && p.label === 'Return it' && LOST[me.item]) return LOST[me.item].icon;
  if (act === 'drop') return p.label === 'Into tub' ? 'tub' : p.label === 'Give Kaya' ? 'kaya' : me.item || 'down';
  if (act === 'bat') return PLAYTHINGS[key]?.kind || 'swat';
  if (act === 'drum') return 'drum' + (key ?? 0);
  if (act === 'leap') return 'drum' + (key ?? 0);
  if (act === 'call') return p.label === 'Shoo!' ? 'bird' : 'meow';
  return (
    {
      hello: 'hi',
      call: 'meow',
      kick: 'ball',
      pounce: 'tiger',
      ferry: 'boat',
      board: 'boat',
      dock: 'jetty',
      tap: 'faucet',
      valve: 'wheel',
      bike: 'bell',
      riding: 'slide',
    }[act] ?? act
  );
};
export function verb(p) {
  if (p.act === 'drop')
    return p.label === 'Give Kaya'
      ? 'Give'
      : p.label === 'Into tub'
        ? 'Return'
        : p.label === 'Return it'
          ? 'Return'
          : 'Drop';
  if (p.act === 'call') return p.label === 'Call Kaya' ? 'Call' : p.label === 'Shoo!' ? 'Shoo' : 'Distract';
  return (
    {
      hello: 'Greet',
      take: 'Take',
      bat: 'Bat',
      out: 'Out',
      kick: 'Kick',
      dock: 'Dock',
      tap: 'Turn',
      basket: 'Tip',
      ferry: 'Call',
      gong: 'Strike',
      drum: 'Play',
      leap: 'Jump',
      splash: 'Splash',
      wake: 'Wake',
      valve: 'Turn',
      bell: 'Ring',
      bike: 'Ring',
      box: 'Hide',
      pounce: 'Pounce',
      slide: 'Slide',
      lantern: 'Light',
      swat: 'Swat',
      riding: 'Whee!',
    }[p.act] ?? p.label
  );
}

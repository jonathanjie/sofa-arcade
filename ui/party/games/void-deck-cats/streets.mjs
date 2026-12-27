import { plan } from './plan.mjs';
import { DEPTH, SLOPE, WIDTH } from './block.mjs';
import { BEDS, BLOCK_D as D, BLOCK_W as W, COLOURS, JETTY, LAKE, PARADE } from './districts.mjs';
import { DARK, INK, PAPER, TAU, alpha, gradient, group, oval, path, poly, rect, rng, shadow, stroke, type } from './paint.mjs';
import { drawEstate, pot } from './estate.mjs';
import { drawItem, pawprint } from './props.mjs';

const rim = '#5d3636',
  red = '#d44838',
  yellow = '#ffbd37';
const colour = ['#ffd7a1', '#e9c386', '#d68d6a', '#a4c369', '#edaa78', '#87b888'];
const yOf = (z) => z * SLOPE;
const nOf = (o) => Number(o.kind.at(-1));

function chalk(c) {
  rect(c, 225, 265, 1388, 732, '#4fa5a3', null, 0, 98);
  rect(c, 307, 327, 1224, 609, '#4d9992', '#fff0c2', 7);
  rect(c, 383, 382, 1071, 505, null, '#b4e4c8', 3);
  for (const x of [307, 1350]) rect(c, x, 489, 180, 260, '#df7554', '#ffdeb0', 6);
  stroke(c, '#fff0c2', 6, 920, 327, 920, 936);
  oval(c, 920, 633, 158, 158, null, '#fff0c2', 7);
  for (const x of [188, 1652]) oval(c, x, 188, 117, 118, '#8fba6b');
}
function lawn(c, rand) {
  for (let i = 0; i < 740; i++) {
    const x = rand() * W,
      z = rand() * D;
    const g = i % 2 ? '#52824e77' : '#edee8d7a';
    stroke(c, g, 4, x - 3, z - 3, x, z + 3, x + 5, z - 6);
    if (i % 7 === 0) oval(c, x, z + 4, 5, 3, i % 3 ? '#fffed2' : '#ffba65');
  }
  for (const a of [
    [35, 513, 1806, 513],
    [862, 24, 862, 997],
    [95, 1006, 1737, 1006],
  ]) {
    stroke(c, '#c78f58', 139, ...a);
    stroke(c, '#f6d897', 130, ...a);
    for (let j = 0; j < 86; j++) {
      const t = rand();
      oval(
        c,
        a[0] * t + a[2] * (1 - t) + rand() * 105 - 52,
        a[1] * t + a[3] * (1 - t) + rand() * 105 - 52,
        7,
        3,
        '#ba865864',
      );
    }
  }
  for (let i = 0; i < 3; i++) {
    rect(c, BEDS[i].x - 190, 720, 380, 256, '#668f46', null, 0, 50);
    rect(c, BEDS[i].x - 175, 739, 350, 224, '#f7c875', null, 0, 40);
  }
}
function harbour(c, rand) {
  const { x, z, w, d } = LAKE;
  for (let i = 0; i < 820; i++) {
    const u = rand() * W,
      v = rand() * D;
    oval(c, u, v, 20, 4, i % 2 ? '#1b745335' : '#d6ea9375', null, 0, 0.18);
  }
  c.translate(-2 * W, -D);
  rect(c, x - w / 2 - 29, z - d / 2 - 29, w + 58, d + 58, '#f5c986', '#987054', 6, 42);
  rect(c, x - w / 2 - 12, z - d / 2 - 12, w + 24, d + 24, '#478780', null, 0, 24);
  rect(
    c,
    x - w / 2,
    z - d / 2,
    w,
    d,
    gradient(c, x, z - d / 2, x, z + d / 2, '#318597', '#37bcc3', '#65d5bc'),
    '#376678',
    4,
    24,
  );
  for (let i = 0; i < 480; i++) {
    const u = x + rand() * (w - 88) - w / 2 + 44,
      v = z + rand() * (d - 60) - d / 2 + 25;
    const l = 9 + rand() * 37;
    stroke(c, i % 2 ? '#d6ffe97c' : '#21768451', 2 + rand() * 5, u - l, v, u, v - 3, u + l * 0.6, v + 3);
  }
  for (let i = 0; i < 29; i++) {
    const a = rand() * 125;
    const u = i % 2 ? 5116 + rand() * 59 : 4080 + rand() * 79;
    const v = i % 2 ? 1458 + a : 2140 - a;
    oval(c, u, v, 17, 16, '#74ae45', '#38744d', 1.5);
    if (i % 4 === 0) oval(c, u + 4, v, 10, 7, '#fea49a');
  }
  for (let i = 0; i < 13; i++)
    rect(c, JETTY.x + i * 19 - 123, JETTY.z - 122, 19, 244, ['#b96c41', '#c87d4c', '#d89057'][i % 3], '#764238', 2, 4);
  for (const u of [-90, 99])
    for (const v of [-104, 104]) {
      oval(c, JETTY.x + u, JETTY.z + v, 13, 14, '#b94738', rim, 3);
      oval(c, JETTY.x + u, JETTY.z + v, 7, 8, PAPER);
    }
}
function bricks(c, w, d, rand) {
  for (let j = 0; j < d / 74; j++)
    for (let i = 0; i < w / 129; i++) {
      const x = i * 129 + (j % 2) * 65,
        y = j * 74;
      rect(c, x, y, 127, 72, rand() < 0.34 ? '#aa51271c' : '#fff0bd33', null, 0, 4);
    }
}
function street(c, s, rand) {
  group(c, s.x, s.z, () => {
    rect(c, 0, 0, W, D, colour[s.index]);
    if (s.index === 1) {
      bricks(c, 1780, 1140, rand);
      for (let i = 0; i < 3; i++) {
        stroke(c, '#ab573945', 42, i * 565 + 342, 60, i * 565 + 342, D - 92);
        stroke(c, '#fff4c8b0', 9, i * 565 + 341, 60, i * 565 + 341, D - 92);
      }
      for (let i = 0; i < 5; i++) {
        const x = i % 2 ? 1280 : 439;
        oval(c, x + i * 50, 625 + i * 85, 70, 45, '#68afa27a');
      }
    }
    if (s.index === 2) chalk(c);
    if (s.index === 3) lawn(c, rand);
    if (s.index === 4) {
      bricks(c, 1780, 1140, rand);
      for (let i = 0; i < 7; i++)
        oval(
          c,
          920,
          635,
          419 - i * 56,
          419 - i * 56,
          ['#dc6954', '#ffcea0', '#faa471', '#ffcca4', '#ea8059', '#ffcb87', '#e88158'][i],
        );
      for (let i = 0; i < 12; i++)
        group(
          c,
          920,
          635,
          () => {
            path(c, 'M0 -391 Q69 -339 0 -280 Q-69 -339 0 -391', '#eda76a');
          },
          1,
          1,
          (TAU / 12) * i,
        );
      group(c, 920, 635, () => pawprint(c, '#ffecc6'), 4.3);
    }
    if (s.index === 5) harbour(c, rand);
  });
}

/** Continuous concrete and foliage under the map and under the 3D play view.
 * Geometry in the second view casts its own contact shadows. */
export function groundPrint(c, flat = false, world = plan()) {
  const rand = rng(2567);
  rect(c, -1200, -1010, WIDTH + 2400, DEPTH + 2000, '#689966');
  for (let i = 0; i < 1400; i++) {
    const x = rand() * (WIDTH + 1600) - 800,
      y = rand() * (DEPTH + 1800) - 900;
    if (x < 0 || x > WIDTH || y > DEPTH || y < 0)
      oval(c, x, y, 61, 49, ['#4d835c', '#70a453', '#8eac50', '#3b8061'][i % 4]);
  }
  c.save();
  c.beginPath();
  c.rect(-1000, flat ? 0 : -900, W + 1000, D + (flat ? 0 : 900));
  c.clip();
  c.scale(1, 1 / SLOPE);
  drawEstate(c, flat);
  c.restore();
  for (const s of world.STREETS.slice(1)) street(c, s, rand);
  // The shelter's pebble-wash paths join the six courtyards.
  for (const x of [W, W * 2]) {
    rect(c, x - 75, 0, 150, DEPTH, '#ffe1ad');
    rect(c, x - 54, 0, 108, DEPTH, '#ce8866');
    for (let i = 0; i < 39; i++) rect(c, x - 53, i * 66, 106, 63, '#f1b380');
    for (let i = 0; i < 9; i++) oval(c, x, 56 + i * 305, 15, 15, '#f9d899');
  }
  rect(c, 0, D - 61, WIDTH, 122, '#fce2ab');
  for (let i = 0; i < 90; i++) rect(c, i * 62, D - 48, 60, 96, i % 3 ? '#da8867' : '#e3a178');
  for (const x of [W, W * 2]) {
    oval(c, x, D, 96, 96, '#fcda9e');
    oval(c, x, D, 66, 66, '#bd6c4e');
    group(c, x, D, () => pawprint(c, '#ffd481'), 2.5);
  }
  if (!flat) {
    c.save();
    c.scale(1, 1 / SLOPE);
    for (const s of world.STREETS) if (s.z === 0 && s.index) group(c, s.x, 0, () => skyline(c, s.index));
    c.restore();
  }
}

function skyline(c, n) {
  const day = n === 1;
  for (let i = 0; i < 5; i++) {
    const x = i * 368;
    const col = day ? ['#ec7558', '#f9d596', '#d65547'] : ['#ffd789', '#a7d4bb', '#ffbb6e'];
    rect(c, x, -420, 368, 420, col[i % 3], null, 0);
    rect(c, x, -46, 368, 46, day ? '#4c8781' : '#367991');
    for (let j = 0; j < 3; j++) {
      const y = -150 - j * 130;
      rect(c, x + 24, y, 321, 89, '#244a50');
      rect(c, x + 24, y + 18, 321, 65, '#527c82');
      for (let k = 0; k < 13; k++) rect(c, x + 24 + k * 26.5, y, 4, 86, '#fff0cf');
      rect(c, x + 19, y + 88, 336, 10, '#ffedc7');
      rect(c, x, y - 35, 368, 10, '#ffeaad');
    }
    rect(c, x, -410, 18, 410, '#fff2c9');
  }
  if (day) group(c, 890, -257, () => sign(c, 'ANGSANA MARKET', 761, 89, '#ba4539'));
}
function sign(c, text, w, h, colour = DARK) {
  rect(c, -w / 2, -h / 2, w, h, colour, '#fff1c5', 4, 7);
  type(c, text, 0, 1, h * 0.62, '#fff3be', 'center', 'Georgia, serif', 850, w - 26);
}

export function lantern(c, x, y, lit = true, scale = 1) {
  group(
    c,
    x,
    y,
    () => {
      const body = lit ? '#f64331' : '#80534d';
      if (lit) {
        const g = c.createRadialGradient(0, 0, 2, 0, 0, 65);
        g.addColorStop(0, '#fff284a6');
        g.addColorStop(1, '#ffc12f00');
        oval(c, 0, 0, 66, 66, g);
      }
      stroke(c, rim, 2, 0, -23, 0, -37);
      stroke(c, lit ? yellow : '#ac8968', 5, 0, 20, 0, 38);
      oval(c, 0, 0, 23, 26, body, '#8e2e2b', 2);
      oval(c, 0, 0, 15, 25, lit ? '#ff8c30' : '#a36e59', '#aa3e2b', 1.7);
      oval(c, 0, 0, 7.4, 24, lit ? '#ffd761' : '#c58e63');
      for (const v of [-27, 22]) rect(c, -10, v, 20, 6, '#eeac38', rim, 1.4, 1);
    },
    scale,
  );
}
function stall(c, f, rand) {
  const [name, col] = {
    fruit: ['Ah Seng Fruit', '#277b67'],
    flowers: ['Orchid Florist', '#c23d65'],
    fishmonger: ['Hock Seafood', '#216981'],
    kueh: ['Nonya Kueh', '#ba4458'],
    shed: ['Garden Club', '#48664c'],
  }[f.kind];
  const a = f.w / 2;
  rect(c, -a, -162, f.w, 193, '#874331', rim, 3);
  rect(c, -a + 12, -149, f.w - 24, 113, '#623638');
  for (let i = 0; i < 3; i++) rect(c, -a + 8, -130 + i * 32, f.w - 16, 7, '#d37a43');
  if (f.kind === 'kueh') {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) {
      const x = -a + 26 + (f.w - 52) * j / 6, y = -133 + 32 * i;
      for (let n = 0; n < 4; n++) rect(c, x - 12, y - n * 4, 24, 4, [PAPER, '#91c858', PAPER, '#ff7085'][n]);
    }
  } else if (f.kind === 'fishmonger') {
    for (let i = -2; i <= 2; i++) {
      stroke(c, PAPER, 1.5, i * 45, -137, i * 45, -103);
      group(c, i * 45, -94, () => drawItem(c, 'fish', 0, 0, 0.82), 1, 1, 1.4);
    }
  } else for (let i = 0; i < 38; i++) {
    const x = rand() * (f.w - 59) - a + 30,
      y = -140 + (i % 3) * 32;
    oval(c, x, y, 12, 10, ['#ffb739', '#ff6041', '#87b84b', '#e7e683'][i % 4], rim, 1);
    stroke(c, '#698849', 4, x, y - 9, x + 6, y - 15);
  }
  rect(c, -a - 3, -42, f.w + 6, 84, col, rim, 3);
  for (const n of [-1, 1]) stroke(c, '#cc5339', 12, a * n, -154, a * n, 35);
  for (let i = 0; i < 10; i++) {
    const x = -a + (i * f.w) / 10;
    rect(c, x, -207, f.w / 10 + 1, 81, i % 2 ? PAPER : col, null, 0, 8);
    rect(c, x, -142, f.w / 10, 16, '#42263938', null, 0, 6);
  }
  group(c, 0, -188, () => sign(c, name, f.w * 0.74, 51, col));
  if (f.kind === 'fruit') for (const side of [-1, 1]) {
    group(c, side * 74, -38, () => {
      rect(c, -38, -18, 76, 38, '#fff3af', rim, 1.4, 3);
      type(c, side > 0 ? '$2' : '50¢', 0, 0, 25, red, 'center', 'Georgia', 900);
    }, 1, 1, -side * 0.097);
  }
  if (f.kind === 'fishmonger') for (const x of [-114, -42, 42, 114]) drawItem(c, 'fish', x, -4, 0.82);
  if (f.kind === 'flowers') for (let i = -2; i < 3; i++) group(c, i * 59, 53, () => pot(c, rand), 0.86);
}

export function streetProp(c, f, s) {
  const { kind, w, d } = f;
  const n = nOf(f);
  const rand = rng(f.x + f.z);
  if (kind === 'water') return;
  shadow(c, 0, 0, w * 0.56, d * 0.28, 51);
  if (['fruit', 'flowers', 'fishmonger', 'kueh', 'shed'].includes(kind)) stall(c, f, rand);
  if (kind.startsWith('bed')) {
    rect(c, -w / 2, -106, w, 136, '#d47a40', rim, 3, 7);
    rect(c, 7 - w / 2, -98, w - 14, 103, '#744337', '#ffbe69', 3, 8);
    for (let i = 0; i < 45; i++)
      oval(
        c,
        rand() * (w - 43) - w / 2 + 21,
        -rand() * 80 - 6,
        18,
        10,
        i % 2 ? '#46813d' : '#77ac39',
        null,
        0,
        rand() * 3,
      );
  }
  if (kind.startsWith('valve')) {
    oval(c, 0, -4, 27, 16, '#285c5b', rim, 2);
    stroke(c, '#50716c', 17, 0, -4, 0, -48);
    oval(c, 0, -44, 29, 21, COLOURS[n], rim, 2);
    oval(c, 0, -44, 21, 14, '#ffe8be', INK, 1);
    for (let i = 0; i < 6; i++)
      stroke(c, COLOURS[n], 5, 0, -44, 24 * Math.cos(i * 1.047), -44 + Math.sin(i * 1.047) * 17);
    oval(c, 0, -44, 6, 5, PAPER, INK, 2);
  }
  if (kind.startsWith('drum')) {
    const col = COLOURS[n];
    rect(c, -38, -38, 76, 36, '#975139', rim, 2);
    oval(c, 0, -22, 51, 27, '#712b2d', rim, 3);
    rect(c, -51, -79, 102, 61, col, rim, 3, 9);
    oval(c, 0, -76, 52, 35, '#ffc270', rim, 3);
    oval(c, 0, -77, 44, 27, '#ffe3a1', '#9d4128', 2);
    for (let i = -3; i <= 3; i++) oval(c, i * 14, -42 - i * i * 1.2, 3.6, 3.6, yellow);
    for (let i = 0; i <= n; i++) oval(c, (i - n * 0.5) * 18, -76, 7.4, 5, col);
  }
  switch (kind) {
    case 'tub':
      rect(c, -w / 2, -64, w, 82, '#2366aa', INK, 2, 5);
      rect(c, -w / 2 + 1, -76, w, 51, '#8ee5e1', '#1e86c7', 7, 9);
      for (let i = -4; i <= 4; i++) rect(c, i * 15 - 3, -16, 6, 29, '#53b8db');
      break;
    case 'produce':
    case 'ice':
    case 'cart':
      rect(c, -w / 2, -90, w, 103, kind === 'ice' ? '#91bfbd' : '#975139', rim, 2, 4);
      rect(c, -w / 2, -93, w, 71, '#fcc073', rim, 3, 5);
      for (let i = 0; i < Math.floor(w / 29); i++)
        for (let j = 0; j < 3; j++) {
          const x = i * 29 - w / 2 + 19,
            y = -92 + j * 23,
            col = ['#eea334', '#85bf38', '#dd432c'][Math.floor(i / 3) % 3];
          oval(c, x, y, 15, 15, kind === 'ice' ? '#a9e5ee' : col, rim, 1);
          oval(c, x + 1, y - 12, 6.3, 3.1, '#396f3e', null, 0, 0.41);
        }
      if (kind === 'cart') for (const f of [-1, 1]) oval(c, f * w * 0.33, 8, 18, 16, rim, '#af7248', 4);
      break;
    case 'gate':
      rect(c, -w / 2, -178, w, 184, '#40565c');
      for (let i = 0; i < 32; i++) rect(c, -w / 2 + (i * w) / 32, -153, 6, 164, '#d7e0cc');
      for (let i = 0; i < 5; i++) rect(c, i * w * 0.24 - w / 2, -162, 31, 177, '#fdeeb6', rim, 2);
      rect(c, -w / 2 - 15, -191, w + 30, 55, '#e85b37', rim, 3);
      group(c, 0, -161, () => sign(c, 'ANGSANA PRIMARY', 492, 63, '#2d658d'));
      for (let i = 0; i < 16; i++) {
        const x = -w / 2 + w * i / 16, y = -136 + 39 * Math.sin(Math.PI * i / 16);
        const u = x + w / 16, v = -136 + 39 * Math.sin(Math.PI * (i + 1) / 16);
        stroke(c, PAPER, 2, x, y, u, v);
        poly(c, [x + 2, y, u - 2, v, (x + u) / 2, (y + v) / 2 + 31], COLOURS[i % 3]);
      }
      break;
    case 'bleacher':
      for (let i = 0; i < 3; i++) rect(c, -w / 2, -133 + i * 47, w, 53, i % 2 ? '#cc7757' : '#ffda9f', rim, 2);
      break;
    case 'hoop':
      stroke(c, '#657084', 9, 0, 0, 0, -166);
      rect(c, -47, -180, 94, 67, PAPER, INK, 2);
      rect(c, -26, -156, 52, 36, null, red, 4);
      for (let i = -2; i <= 2; i++) stroke(c, PAPER, 2.5, i * 12, -110, i * 8, -78);
      oval(c, 0, -111, 32, 18, null, red, 5);
      break;
    case 'gong':
      for (const f of [-1, 1]) rect(c, f * 64 - 7, -143, 14, 150, red, rim, 2);
      rect(c, -76, -141, 152, 16, red, rim, 2);
      oval(c, 0, -65, 50, 54, '#fab036', rim, 4);
      oval(c, 0, -65, 42, 45, '#ffda66', '#a96834', 3);
      oval(c, 0, -65, 20, 21, '#d17d21');
      break;
    case 'arbour':
      for (const f of [-1, 1]) rect(c, w * 0.39 * f - 9, -164, 18, 177, '#975139', rim, 3);
      for (let i = -3; i <= 3; i++) rect(c, i * 41 - 11, -199, 22, 96, '#975139', rim, 2);
      for (let i = 0; i < 109; i++)
        oval(c, rand() * w - w / 2, -99 - rand() * 91, 24, 11, i % 2 ? '#53913b' : '#9bbe36', null, 0, rand() * 4);
      for (let i = 0; i < 18; i++) oval(c, rand() * w - w / 2, -99 - rand() * 91, 12, 7, i % 2 ? '#d83464' : '#fa88aa');
      for (const x of [-63, -13, 62]) {
        const y = x === -13 ? -43 : -65;
        stroke(c, '#3e6e30', 3, x, -118, x, y);
        oval(c, x, y, 11, 15, '#93af3a', '#436031', 1.3);
        oval(c, x, y + 14, 17, 17, '#9bc835', '#436031', 1.5);
        oval(c, x - 6, y + 10, 3, 7, '#cfda55');
      }
      break;
    case 'tap':
      oval(c, 0, -7, 34, 14, '#476e7d', rim, 2);
      stroke(c, INK, 25, 0, -8, 0, -81, 37, -81, 37, -63);
      stroke(c, '#9bb8ad', 19, 0, -8, 0, -81, 37, -81, 37, -63);
      rect(c, -4, -105, 10, 19, '#975139');
      rect(c, -28, -110, 56, 13, red, rim, 2, 5);
      break;
    case 'stage':
      rect(c, -w / 2, -82, w, 109, '#ac372f', rim, 3);
      rect(c, -w / 2, -80, w, 48, '#ffd08a', rim, 3);
      for (const f of [-1, 1]) rect(c, f * 245 - 10, -182, 21, 116, red, rim, 2);
      rect(c, -w / 2 - 12, -226, w + 24, 61, '#b33b34', rim, 3);
      group(c, 0, -192, () => sign(c, 'ANGSANA CLOSE', 383, 59, '#a33329'));
      for (let i = -2; i <= 2; i++) lantern(c, i * 70, -126, Boolean(s.lights & (1 << (i + 2))), 0.87);
      break;
    case 'dais':
      oval(c, 0, -1, 73, 40, '#b73833', rim, 3);
      rect(c, -73, -61, 146, 63, red);
      oval(c, 0, -62, 73, 45, '#ffe0a1', rim, 3);
      group(c, 0, -61, () => pawprint(c, red), 1.9, 1.5);
      break;
    case 'lantern':
      stroke(c, '#753939', 19, 0, 0, 0, -108);
      lantern(c, 0, -118, true, 1.8);
      break;
    case 'sign':
      stroke(c, '#975139', 14, 0, 0, 0, -98);
      group(c, 0, -106, () => sign(c, f.x % W < 900 ? 'JETTY' : 'OTTERS', 151, 53, '#307384'));
      if (f.x % W < 900) {
        oval(c, 0, -36, 28, 28, null, '#f66030', 12);
        for (const k of [-1, 1]) {
          rect(c, -6, -43 + 28 * k, 12, 14, PAPER);
          rect(c, -7 + 28 * k, -42, 14, 12, PAPER);
        }
      }
      break;
  }
}

export function waterways(c, s, t) {
  const { BEDS, VALVES, TAP, LAKE, DRUMS } = plan(s);
  const rand = rng(83);
  for (let i = 0; i < 3; i++) {
    const a = VALVES[i],
      bed = BEDS[i];
    const points = [
      TAP.x,
      yOf(TAP.z),
      a.x,
      yOf(TAP.z + 112),
      a.x,
      yOf(a.z),
      a.x - 38,
      yOf(a.z + 79),
      bed.x,
      yOf(bed.z),
    ];
    stroke(c, '#27665b', 17, ...points);
    stroke(c, s.bloom & (1 << i) ? '#6ee9ff' : '#83b09b', 10, ...points);
    if (s.bloom & (1 << i)) {
      for (let j = 0; j < 7; j++) {
        const v = (t * 0.00145 + j * 0.13) % 1;
        oval(c, a.x + (bed.x - a.x) * v, yOf(a.z + (bed.z - a.z) * v), 9, 6, '#edfdf7');
      }
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = LAKE.x + (rand() - 0.5) * 1014,
      z = LAKE.z + (rand() - 0.5) * 617;
    const v = (t + i * 411) % 1970;
    oval(c, x, yOf(z), 21 + v / 56, 7, null, '#eeffe882', 2.2);
  }
  // A broken strip of sunlight between reeds. The flecks are stable
  // in world space when a phone pans or reduced motion freezes the clock.
  const sun = 1 - 0.73 * (s.dusk / 1000);
  for (let i = 0; i < 76; i++) {
    const v = rand() - 0.5;
    const x = LAKE.x - 155 + (rand() - 0.5) * (122 + 437 * (v + 0.5)) + 182 * v;
    const y = yOf(LAKE.z + v * (LAKE.d - 45));
    const f = 0.5 + 0.5 * Math.sin(t / (278 + 18 * (i % 5)) + 53 * i);
    const r = 7 + (7 + 17 * rand()) * f;
    alpha(c, sun * (0.14 + f * f * 0.72), () => {
      oval(c, x, y, r, i % 2 ? 1.6 : 2.7, i % 4 ? '#fff8b5' : '#ffce72');
      if (i % 6 === 0 && f > 0.71) {
        const d = (f - 0.71) * 40;
        poly(c, [x - 4, y, x, y - d, x + 4, y, x, y + d], '#fffce0');
      }
    });
  }
  if (s.parade && !s.won) {
    const spot = PARADE[s.parade - 1];
    group(c, spot.x, yOf(spot.z), () => {
      oval(c, 0, 0, 92, 53, '#fff38b70', '#ffec62', 9);
      lantern(c, 0, -85 + Math.sin(t * 0.005) * 7, true, 1.4);
    });
  }
  if (s.band.flash >= 0) {
    const d = DRUMS[s.band.flash];
    oval(c, d.x, yOf(d.z) - 73, 73, 52, '#fffda176', '#ffffed', 6);
  }
}

export function riverCast(c, s, t, place) {
  const boat = s.boat;
  place(boat, -27, () =>
    group(
      c,
      0,
      -5,
      () => {
        const a = -boat.heading + (boat.splash && t ? (Math.sin(boat.splash * 0.0187) * boat.splash) / 5200 : 0);
        group(
          c,
          0,
          0,
          () => {
            path(c, 'M0 -106 Q-88 -37 -39 61 Q-29 90 0 107 Q32 95 44 58 Q92 -44 0 -106Z', '#973a27', INK, 4);
            path(c, 'M0 -98 Q-86 -26 -32 62 L0 96 Q23 87 36 50 Q80 -41 0 -98Z', '#d88b4d', '#ffd183', 7);
            for (const f of [-1, 1]) rect(c, -43, f * 34 - 7, 86, 14, '#f4bd72', rim, 2, 4);
          },
          1,
          1,
          a,
        );
      },
      1,
      SLOPE,
    ),
  );
  s.pups.forEach((p, i) =>
    place(p, 10, () => {
      if (!(boat.aboard & (1 << i))) {
        const wave = ((t + 330 * i) % 1600) / 1600;
        oval(c, 0, 0, 35, 13, null, '#aefff3', 2);
        alpha(c, 0.67 * Math.sin(wave * Math.PI), () =>
          oval(c, 0, 0, 34 + 43 * wave, 13 + 19 * wave, null, '#fffbe5', 2.8));
      }
      const y = (s.boat.on && s.boat.aboard & (1 << i) ? -12 : 0) + Math.sin(t * 0.004 + i) * 5;
      group(c, 0, y, () => {
        oval(c, 0, -6, 15, 12, '#975139', rim, 2);
        for (const f of [-1, 1]) oval(c, 16 * f, -37, 7, 6, '#975139', rim, 2);
        oval(c, 0, -25, 21, 18, '#a5673d', rim, 2);
        for (const f of [-1, 1]) {
          oval(c, f * 8, -27, 2.7, 3.6, INK);
          oval(c, f * 5, -18, 7.1, 5.8, PAPER);
          stroke(c, PAPER, 1.6, f * 9, -18, f * 28, -19);
        }
        oval(c, 0, -22, 4.5, 3.2, INK);
      });
    }),
  );
}

export function growth(c) {
  for (let j = -1; j <= 1; j++) {
    const x = j * 78,
      y = j === 0 ? -134 : -108;
    stroke(c, '#27954b', 7, x, -37, x, y);
    for (let k = 0; k < 10; k++)
      oval(c, x + Math.cos(k * 0.628) * 23, y + Math.sin(k * 0.628) * 23, 14, 8, '#ffbf2e', null, 0, k * 0.628);
    oval(c, x, y, 16, 16, '#7f432a', '#eda13b', 3);
  }
}

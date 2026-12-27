/** The facade, hard court and plantings form the dry print beneath the
 * moving layer. It is drawn once per display. */
import { BLOCK_W as WIDTH, BLOCK_D as DEPTH } from './districts.mjs';
import { SLOPE, GOAL, MAT, NEST, SLIDE } from './block.mjs';
import { DARK, TAU, gradient, group, oval, path, poly, rect, rng, shadow, stroke, type } from './paint.mjs';

const clay = '#c96347',
  rust = '#9c473a',
  mint = '#8aceb4';
const bottom = DEPTH * SLOPE;
const green = ['#214e4f', '#286553', '#398659', '#679d4b', '#9dbd54'];
const plant = ['#185860', '#13735c', '#35804d', '#8fb853', '#c6d66a'];
const flower = ['#aa304f', '#dd3652', '#f34a61', '#ff786a'];

function spray(c, x, y, width, height, rand, colors = green, n = 95) {
  for (let i = 0; i < n; i++) {
    const angle = rand() * TAU,
      r = Math.sqrt(rand());
    const dx = Math.cos(angle) * r,
      dy = Math.sin(angle) * r;
    const value = Math.max(0, Math.min(0.998, 0.4 + 0.45 * rand() - dx * 0.24 - dy * 0.36));
    const size = (rand() * 0.095 + 0.041) * (width + height);
    oval(
      c,
      x + width * dx,
      y + height * dy,
      size,
      size * 0.57,
      colors[Math.floor(value * colors.length)],
      null,
      0,
      rand() * 3,
    );
  }
}
export function planter(c, w, rand, blooms = true) {
  const side = w * 0.5;
  shadow(c, 0, -2, side, 21, 36);
  rect(c, -side, -39, w, 44, '#b74837', rust, 1.8, 4);
  rect(c, -side, -34, w, 22, '#dd6642');
  for (let row = 0; row < 2; row++) {
    for (let i = -side + 2; i < side - 4; i += 31) {
      rect(
        c,
        i,
        -29 + row * 16,
        Math.min(27, side - i - 1),
        13,
        ['#e3764d', '#f1895b', clay, '#cb5138'][Math.floor(rand() * 4)],
        null,
        0,
        1,
      );
    }
    stroke(c, '#fbb780', 1.3, -side, -14 + row * 16, side, -14 + row * 16);
  }
  rect(c, -side - 3, -45, w + 6, 13, '#f99864', rust, 1.8, 3);
  rect(c, -side - 3, -45, w + 6, 4.5, '#ffd89a');
  rect(c, -side, -55, w, 10, '#503830');
  const n = Math.ceil(w / 42);
  for (let j = 0; j < n; j++) {
    const x = ((j + 0.5) / n - 0.5) * w,
      y = -53 - rand() * 20;
    spray(c, x, y, 35, 23, rand, plant, 69);
    for (let i = 0; i < 25; i++) {
      const px = x + (rand() - 0.5) * 62,
        py = y + (rand() - 0.55) * 32;
      oval(c, px, py, rand() * 10 + 5, 3.9, plant[Math.floor(rand() * 3) + 2], null, 0, rand() * 2 - 1.15);
    }
    if (blooms && j % 2 === 0) spray(c, x - 6, y - 10, 21, 15, rand, flower, 58);
  }
}

export function pot(c, rand, big = false) {
  shadow(c, 0, -4, 24, 9, 20);
  group(
    c,
    0,
    0,
    () => {
      path(c, 'M-24 -35 L-17 -4 Q2 4 17 -4 L24 -35Z', '#c95232', '#80392a', 1.7);
      path(c, 'M-20 -33 L-16 -6 Q-11 -2 -5 -3 L-5 -33Z', '#ee844d');
      oval(c, 0, -33, 26, 9, '#57352d', '#ea7746', 6);
      for (let i = 0; i < 16; i++) {
        const x = (rand() - 0.5) * 67,
          y = -52 - 48 * rand() + Math.abs(x) * 0.45;
        const a = x * 0.03;
        stroke(c, '#467338', 2, 0, -34, x, y);
        oval(c, x, y, 8 + rand() * 4, 19, plant[Math.floor(rand() * 5)], null, 0, a);
        stroke(c, '#c7d9718a', 1.6, x, y, x + Math.sin(a) * 16, y - Math.cos(a) * 16);
      }
    },
    big ? 1.32 : 1,
  );
}

export function treeBase(c, rand) {
  shadow(c, 8, 0, 77, 24, 94);
  oval(c, 0, -4, 75, 36, '#d7714b', '#995038', 2);
  oval(c, 0, -18, 75, 33, '#ffb47d');
  oval(c, 0, -19, 66, 28, '#855837');
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    stroke(c, '#ac5c3c', 1.5, 66 * Math.cos(a), -19 + 28 * Math.sin(a), 74 * Math.cos(a), -18 + 33 * Math.sin(a));
    const x = 37 * Math.cos(a),
      y = -18 + 15 * Math.sin(a);
    spray(c, x, y, 18, 8, rand, plant, 22);
  }
  path(
    c,
    'M-48 -11 Q-17 -36 -25 -92 L-42 -162 L-17 -178 L15 -150 L25 -69 Q25 -27 51 -12 L9 -13 L-15 -4 L-18 -15Z',
    '#654038',
    '#472d30',
    3,
  );
  path(c, 'M-38 -15 Q-12 -48 -18 -88 L-34 -152 L-20 -161 L-3 -106 L-1 -139 L4 -119 L-3 -62 L-12 -26Z', '#ad6040');
  path(c, 'M7 -25 L13 -84 L19 -51 L35 -22 L18 -35 L16 -11Z', '#8c5036');
  stroke(c, '#d47b48', 3, -26, -129, -10, -89, -7, -55);
}

export function canopy(c, rand, large = true) {
  const k = large ? 0.88 : 0.87;
  group(
    c,
    0,
    -110,
    () => {
      path(
        c,
        'M-28 21 L-40 -44 Q-63 -74 -146 -96 L-179 -127 L-136 -109 L-121 -160 L-119 -108 L-57 -91 L-86 -165 L-52 -106 L-24 -83 L-12 -60 L21 -74 L42 -133 L40 -83 L108 -139 L152 -142 Q80 -119 66 -78 Q166 -101 221 -88 L138 -71 L119 -75 Q72 -67 39 -47 L21 15Z',
        '#533833',
        '#382e31',
        3.2,
      );
      path(c, 'M-23 16 L-39 -47 L-100 -84 L-46 -68 L-55 -92 L-24 -59 Q-6 -37 27 -67 L-7 -25 L-4 16Z', '#a75a39');
      for (const [x, y, w, h] of [
        [-168, -113, 95, 53],
        [-121, -167, 106, 56],
        [10, -192, 129, 65],
        [136, -151, 108, 59],
        [194, -99, 78, 44],
        [-37, -126, 106, 55],
        [74, -102, 84, 48],
      ]) {
        oval(c, x, y, w, h, '#245449');
        spray(c, x, y + 3, w, h, rand, green, 225);
        spray(c, x - 15, y - 23, w * 0.9, h * 0.72, rand, ['#367048', '#6f9441', '#96af3b', '#c1cb51'], 170);
        for (let i = 0; i < 18; i++) {
          const px = x + (rand() - 0.5) * w * 2,
            py = y + (rand() - 0.75) * h * 1.4;
          oval(c, px, py, 10, 3.4, '#e0d857', null, 0, rand() * 3);
        }
      }
      for (let i = 0; i < 25; i++) {
        const x = (rand() - 0.5) * 399;
        const y = -80 + rand() * 41;
        if (Math.abs(x) < 23) continue;
        stroke(c, '#274c3f', 1.8, x - 8, y - 35, x + 2, y - 12, x, y);
        for (let n = 0; n < 4; n++)
          oval(c, x + (n % 2 ? 6 : -6), y - n * 6, 8, 3, n % 2 ? '#2c654a' : '#468147', null, 0, n % 2 ? 0.5 : -0.5);
      }
    },
    k,
  );
}

function slab(c, x, y, w, h, color, rim) {
  rect(c, x, y, w, h, color);
  const step = 33;
  for (let j = 0; j < h; j += step) stroke(c, rim, 1, x, y + j, x + w, y + j);
  for (let i = 0; i < w; i += step) stroke(c, rim, 1, x + i, y, x + i, y + h);
}

function grille(c, x, y, w, h, glass) {
  rect(c, x, y, w, h, '#fff0bf', '#bf8260', 2);
  rect(c, x + 3, y + 4, w - 6, h - 7, glass);
  poly(c, [x + 4, y + 4, x + w - 3, y + 4, x + w - 3, y + 12, x + 3, y + h * 0.6], '#202f4355');
  for (let i = x + 10; i < x + w - 4; i += 9) stroke(c, '#d4bf99', 1.8, i, y + 4, i, y + h - 3);
  stroke(c, '#ffc68a', 2, x + 3, y + h * 0.4, x + w - 3, y + h * 0.4);
  rect(c, x - 4, y + h, w + 8, 6, '#ffe2ad');
}

function flat(c, x, y, rand, tint) {
  group(c, x, y, () => {
    rect(c, 0, 0, 272, 183, tint);
    rect(c, 1, 2, 267, 114, '#f9bf91');
    rect(c, 19, 1, 236, 113, '#e79a6b');
    rect(c, 20, 8, 233, 95, '#edb989');
    grille(c, 28, 17, 104, 67, rand() > 0.4 ? '#41807c' : '#475866');
    grille(c, 146, 17, 98, 67, rand() > 0.5 ? '#426a71' : '#a86343');
    poly(c, [19, 0, 260, 0, 260, 11, 19, 44], '#59394e46');
    rect(c, 0, 102, 272, 10, '#ffebc5');
    rect(c, 0, 112, 272, 7, '#bb604c45');
    rect(c, 0, 0, 14, 183, '#ffe6be');
    rect(c, 14, 0, 6, 183, '#ad645a61');
    rect(c, 0, 172, 272, 11, '#f9d5ad');
    rect(c, 0, 179, 272, 6, '#b26d5c');
    if (rand() < 0.7) {
      rect(c, 164, 41, 58, 42, '#eee1c4', '#705c4d', 1.2, 3);
      oval(c, 184, 62, 15, 15, '#59535a', '#b4ac91', 3);
      for (let i = -2; i <= 2; i++) stroke(c, '#dfd8b6', 1.4, 170, 62 + i * 5, 198, 62 + i * 5);
      for (let i = 0; i < 4; i++) stroke(c, '#847c73', 1.3, 203, 50 + i * 6, 217, 50 + i * 6);
    }
    if (rand() < 0.65) {
      const n = Math.floor(rand() * 4) + 1;
      for (let i = 0; i < n; i++) group(c, 46 + i * 33, 101, () => pot(c, rand), 0.39);
    }
    if (rand() < 0.59) {
      stroke(c, '#5b6358', 3, 41, 69, 15, 143, 166, 141, 191, 69);
      for (let i = 0; i < 3; i++) {
        const x = 31 + i * 43;
        rect(c, x, 141, 34, 44 + i * 6, ['#ffba48', '#e86053', '#55a99f'][i], '#904e41', 1.1, 1.5);
        rect(c, x + 3, 141, 6, 43 + i * 6, '#ffffff4a');
        stroke(c, '#72302f', 3.8, x + 6, 138, x + 7, 146);
      }
    }
  });
}

function lift(c, rand) {
  const x = MAT.x;
  group(c, x, 0, () => {
    slab(c, -172, -213, 344, 213, '#f7d3ae', '#c48f6c77');
    rect(c, -172, -59, 344, 58, '#58a38f');
    rect(c, -172, -4, 344, 8, '#25726a');
    rect(c, -90, -158, 181, 159, '#275355', null, 0, 3);
    rect(c, -83, -154, 166, 148, '#aec0b9');
    rect(c, -75, -144, 150, 144, gradient(c, -73, 0, 76, 0, '#778c8f', '#e2dcd0', '#809094'));
    for (const i of [-73, 0, 74]) stroke(c, '#445860', 3, i, -143, i, 0);
    for (const i of [-70, 3]) stroke(c, '#ccd5c9', 1.3, i, -140, i, -2);
    rect(c, -35, -184, 70, 23, DARK, null, 0, 2);
    type(c, '1   ▲', 0, -172, 17, '#ffac42');
    rect(c, 107, -84, 18, 38, '#a4b2a8', '#61736d', 1, 5);
    oval(c, 116, -71, 5, 5, '#fff89c', '#f69b37', 2);
    rect(c, -90, -1, 181, 7, '#d3c8aa');
    type(c, 'LIFT', -130, -92, 14, DARK, 'center', 'sans-serif', 800);
    stroke(c, DARK, 2, -146, -78, -114, -78, -119, -82);
    group(c, 172, 5, () => pot(c, rand));
  });
}

function facade(c, rand) {
  rect(c, -800, -900, 3500, 901, '#8bc7c2');
  for (let row = 0; row < 4; row++)
    for (let i = -4; i <= 10; i++) {
      flat(c, i * 272 + 90, -408 - row * 183, rand, (i + 5) % 4 > 1 ? '#f38869' : mint);
    }
  rect(c, -800, -227, 3500, 229, gradient(c, 0, -220, 0, 0, '#5b4248', '#9c6056', '#e5a97f'));
  rect(c, -800, -77, 3500, 85, '#447c77');
  rect(c, -800, -15, 3500, 17, '#295c63');
  for (let x = -780; x < 2550; x += 304) {
    grille(c, x + 25, -166, 183, 72, '#234c55');
    rect(c, x + 238, -195, 28, 201, '#ffe2b0');
    rect(c, x + 266, -195, 11, 201, '#c48773');
    rect(c, x + 238, -74, 28, 80, '#84bcb0');
    rect(c, x + 266, -74, 11, 80, '#387d80');
  }
  lift(c, rand);
  group(
    c,
    654,
    -129,
    () => {
      rect(c, -103, -79, 206, 159, '#fff0c9');
      rect(c, -103, 65, 206, 15, '#e26144');
      rect(c, -99, 80, 209, 11, '#75424d4a');
      type(c, '328', 0, -20, 99, '#126866', 'center', 'sans-serif', 950, 182);
      type(c, 'ANGSANA CLOSE', 0, 39, 18.2, DARK, 'center', 'sans-serif', 800, 178);
    },
    0.875,
  );
  rect(c, -800, -229, 3500, 20, '#ffd0a0');
  rect(c, -800, -210, 3500, 10, '#af6653');
  poly(c, [-800, -200, 2600, -200, 2600, -165, -800, -183], '#582f4239');
  for (const x of [-123, 238, 960, 1482, 1984]) {
    rect(c, x - 76, -195, 151, 11, '#704638', null, 0, 3);
    rect(c, x - 71, -195, 142, 8, '#fff0ba', null, 0, 3);
  }
  for (const x of [444, 459, 1343]) {
    stroke(c, '#894934', 14, x + 3, -208, x + 3, -5);
    stroke(c, '#e9b080', 11, x, -208, x, -5);
    for (const y of [-171, -84, -32]) stroke(c, '#8d6452', 4, x - 6, y, x + 6, y);
  }
  rect(c, 1368, -171, 180, 103, '#214c51', '#59a68b', 6, 3);
  type(c, 'NOTICE BOARD', 1458, -154, 13, '#fcdfa0');
  for (let i = 0; i < 4; i++) {
    rect(c, 1378 + i * 40, -137 + (i % 2) * 6, 35, 48, ['#ffc269', '#f6edc7', '#fad4ae', '#7dd3b0'][i]);
    for (let j = 0; j < 5; j++) rect(c, 1383 + i * 40, -127 + j * 6 + (i % 2) * 6, 13 + rand() * 13, 2, '#8b544c');
  }
}

function court(c, rand) {
  const gx = GOAL.x,
    gy = GOAL.z * SLOPE;
  rect(c, 1180, gy - 143, 582, 316, '#d98058', null, 0, 66);
  rect(c, 1196, gy - 129, 550, 288, '#5eb6a1', null, 0, 55);
  rect(c, 1228, gy - 106, 484, 236, '#4fa693', '#ffedbd', 4, 3);
  oval(c, 1232, gy + 10, 68, 51, '#64b9a5', '#ffeec1', 4);
  rect(c, gx - 104, gy - 73, 190, 153, '#dd7a51', '#ffedbd', 4, 2);
  c.beginPath();
  c.ellipse(gx - 104, gy + 4, 50, 45, 0, 1.57, 4.71);
  c.strokeStyle = '#ffedbd';
  c.lineWidth = 4;
  c.stroke();
  stroke(c, '#ffe2b0', 2, gx, gy - 65, gx, gy + 66);
  for (let i = 0; i < 1750; i++) {
    const x = 1217 + rand() * 500,
      y = gy - 109 + rand() * 243;
    rect(c, x, y, rand() * 6, 1.2, i % 2 ? '#093f4320' : '#fff3b935');
  }
}

function drain(c, x, y, wide) {
  rect(c, x, y, wide, 15, '#74635c');
  for (let i = 0; i < wide - 2; i += 9) rect(c, x + i, y, 4.7, 15, '#bdad91');
  for (let i = 0; i < wide; i += 109) rect(c, x + i, y, 6, 15, '#a0967f');
}

function grounds(c, rand, flat) {
  rect(c, -900, 0, WIDTH + 1800, 2200, '#859d4b');
  for (let i = 0; i < 3300; i++) {
    const x = rand() * 3300 - 740,
      y = rand() * 1210;
    if (x < WIDTH && x > 0 && y < bottom) continue;
    oval(c, x, y, 7 + rand() * 21, 3.2 + rand() * 4, ['#427f47', '#7b9d46', '#bcc855'][i % 3], null, 0, 0.21);
  }
  rect(c, -15, 0, WIDTH + 30, bottom + 22, '#df9e73', '#895851', 2, 43);
  rect(
    c,
    -12,
    0,
    WIDTH + 24,
    bottom + 9,
    gradient(c, 0, 0, 0, bottom, '#ddab86', '#ffdaa4', '#face98'),
    '#f8deae',
    2,
    38,
  );
  for (let i = 0; i < WIDTH; i += 128) {
    for (let j = 0; j < bottom - 81; j += 91) {
      rect(c, i, j, 128, 91, rand() > 0.78 ? '#ed9b7519' : '#fff3ad12');
      stroke(c, '#b5795b3a', 1.45, i, j + 91, i, j, i + 128, j);
      stroke(c, '#fff3cb72', 1.3, i + 2, j + 90, i + 2, j + 2, i + 128, j + 2);
    }
  }
  // Cooler terrazzo below the flats, and the dry edge of the covered way.
  rect(c, 0, 0, WIDTH, 142, '#bb9989');
  rect(c, 0, 0, WIDTH, 108, '#bd9b92');
  poly(c, [0, 0, WIDTH, 0, WIDTH, 86, 0, 162], '#56517642');
  for (let i = 0; i < WIDTH; i += 56) {
    stroke(c, '#896b6766', 1.2, i, 0, i, 142);
    rect(c, i, 143, 54.5, 6, '#f2b381');
  }
  for (let j = 0; j < 4; j++) stroke(c, '#896b6752', 1.2, 0, j * 39, WIDTH, j * 39);
  for (let i = 0; i < (flat ? 0 : 26000); i++) {
    const x = rand() * WIDTH,
      y = rand() * bottom;
    rect(c, x, y, 0.8 + rand() * 2.7, rand() * 1.8 + 0.6, ['#fff6cf74', '#98445226', '#ab553530', '#fff6cf62'][i % 4]);
  }
  rect(c, MAT.x - 82, 57, 164, 70, '#bd513f', '#9d4436', 2, 7);
  rect(c, MAT.x - 74, 64, 148, 56, '#558e83', '#ffda7f', 3.5, 3);
  for (let n = -3; n <= 3; n++) {
    stroke(c, '#37625b', 2.6, MAT.x + n * 19 - 5, 77, MAT.x + n * 19, 73, MAT.x + n * 19 + 5, 77);
    stroke(c, '#37625b', 2.6, MAT.x + n * 19 - 5, 112, MAT.x + n * 19, 108, MAT.x + n * 19 + 5, 112);
  }
  type(c, 'WELCOME', MAT.x, 93, 20, '#fff0b5', 'center', 'sans-serif', 900);
  rect(c, NEST.x - 82, NEST.z * SLOPE - 29, 166, 72, '#b97852', '#8b5443', 2, 8);
  for (let i = -3; i <= 3; i++)
    stroke(
      c,
      i % 2 ? '#ffbc60' : '#f59159',
      7,
      NEST.x - 81,
      NEST.z * SLOPE + i * 9 + 5,
      NEST.x + 81,
      NEST.z * SLOPE + i * 9 + 5,
    );
  for (let i = -3; i <= 3; i++)
    stroke(c, '#ffdd8c', 2.4, NEST.x + i * 24, NEST.z * SLOPE - 32, NEST.x + i * 24, NEST.z * SLOPE + 40);
  // Two-tone soft fall mat in a corner of the void deck.
  court(c, rand);
  group(c, SLIDE.x - 300, SLIDE.z * SLOPE - 53, () => {
    rect(c, 0, 0, 419, 104, '#ed975c', null, 0, 43);
    rect(c, 6, 5, 407, 93, '#288fb9', null, 0, 42);
    for (let i = 0; i < 5; i++) oval(c, 40 + i * 74, 45 + Math.sin(i * 1.8) * 23, 29, 18, '#64c3c4');
  });
  // A child's half-rubbed hopscotch drawing.
  group(
    c,
    961,
    718,
    () => {
      for (let i = 0; i < 5; i++) {
        const k = i === 1 || i === 3 ? 2 : 1;
        for (let n = 0; n < k; n++) {
          const x = -k * 24 + 48 * n,
            y = 38 * i - 79;
          rect(c, x, y, 48, 38, (n + i) % 2 ? '#e25e5824' : '#0cbaa72b', '#fffde6c9', 3.6);
          type(c, String([7, 5, 4, 2, 1][i] + n), x + 24, y + 20, 20, '#fffce1e8');
        }
      }
      path(c, 'M-25 -80 Q0 -120 25 -80', null, '#ffefc1', 3.6);
    },
    1.02,
    0.91,
    -0.26,
  );
  drain(c, 22, bottom - 27, 1794);
  for (const x of [0, WIDTH - 12])
    for (let y = 200; y < bottom - 59; y += 73) {
      rect(c, x, y, 12, 71, ((y / 73) | 0) % 2 ? '#e7c393' : '#b26d4d');
    }
  // A path runs past the cut kerb towards the next block.
  rect(c, -840, bottom + 92, 3580, 370, '#d48966');
  rect(c, -840, bottom + 106, 3580, 79, '#dfa181');
  for (let j = 0; j < 12; j++)
    for (let i = -11; i < 38; i++) {
      const x = i * 74 + 37 * (j % 2),
        y = bottom + 92 + j * 25;
      rect(c, x, y, 72, 24, ['#e78763', '#f59968', '#d47e61', '#de8161'][Math.floor(rand() * 4)], '#98585138', 1);
    }
  for (const x of [-25])
    for (let z = 100; z < bottom; z += 40) {
      spray(c, x, z, 36, 32, rand, green, 88);
      if (rand() < 0.25) spray(c, x, z, 23, 16, rand, flower, 34);
    }
  for (const x of [0, 311, 572, 1273, 1583, 1757]) {
    for (let i = 0; i < 3; i++) {
      spray(c, x + i * 70, bottom + 59, 73, 39, rand, green, 120);
      if (i !== 1) spray(c, x + i * 70, bottom + 41, 41, 18, rand, flower, 73);
    }
  }
}

function dapple(c, rand) {
  for (const [x, y, w, h] of [
    [78, 550, 320, 160],
    [147, 765, 245, 147],
    [1680, 730, 301, 165],
    [1882, 260, 218, 156],
    [-102, -61, 360, 186],
  ]) {
    // One translucent silhouette with holes of sky between clusters.
    c.beginPath();
    for (let j = 0; j < 13; j++) {
      const a = rand() * TAU,
        r = rand();
      const u = x + Math.cos(a) * r * w,
        v = y + Math.sin(a) * r * h;
      for (let i = 0; i < 42; i++) {
        const dx = u + (rand() - 0.5) * w * 0.69,
          dy = v + (rand() - 0.5) * h * 0.75;
        const size = 5 + rand() * 14;
        c.moveTo(dx + size, dy);
        c.ellipse(dx, dy, size * 1.7, size * 0.64, -0.3 + rand() * 0.75, 0, TAU);
      }
    }
    c.fillStyle = '#53497533';
    c.fill();
    poly(
      c,
      [
        x - 28,
        y + 24,
        x + 31,
        y + 12,
        x + 154,
        y + 45,
        x + 223,
        y + 13,
        x + 179,
        y + 51,
        x + 256,
        y + 68,
        x + 155,
        y + 59,
        x + 89,
        y + 62,
        x + 140,
        y + 48,
      ],
      '#5a526834',
    );
  }
  for (let i = 0; i < 212; i++) {
    const x = rand() * WIDTH,
      y = rand() * bottom;
    const pink = x < 210 || x > 1580 || y > bottom - 100;
    oval(c, x, y, 5 + rand() * 4.5, 2.4, pink ? '#dc5674ad' : '#be793756', null, 0, rand() * TAU);
  }
}

export function drawEstate(c, flat = false) {
  const rand = rng(328);
  grounds(c, rand, flat);
  if (flat) return;
  facade(c, rand);
  poly(c, [0, 0, 530, 0, 636, 191, 201, 215, 0, 166], '#59425d28');
  for (const x of [520, 1226]) poly(c, [x, 29, x + 54, 14, x + 289, 142, x + 209, 161], '#4b486839');
  dapple(c, rand);
}

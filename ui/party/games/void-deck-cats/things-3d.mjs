const cream = '#fff3d7',
  ink = '#272333',
  blue = '#147e9c',
  cyan = '#18cbe0',
  red = '#ea4839';
export function toy(m, key) {
  if (key === 'slipper') {
    // Smooth sole, narrow waist, V-shaped rubber strap with three plugs.
    for (const [y, tone] of [
      [0, blue],
      [1.6, cyan],
    ]) {
      m.solid(tone, [
        [-24, y, 0.1, 0.1],
        [-22, y, 7, 1.4],
        [-18, y, 11, 2],
        [-11, y, 12, 2],
        [-4, y, 10.7, 2],
        [10, y, 9.3, 2],
        [17, y, 9.2, 2],
        [22, y, 6, 1.8],
        [24, y, 0.1, 0.1],
      ]);
    }
    for (const f of [-1, 1]) {
      m.line(
        blue,
        [
          [0, 2, -15],
          [0, 8, -14],
          [6 * f, 9, -8],
          [9 * f, 4, 4],
        ],
        1.7,
      );
      m.oval('#38e6df', f * 6, 3.1, 11, 1, 0.5, 6);
    }
  } else if (key === 'cushion') {
    m.box('#b73b34', 0, 0, 0, 53, 11, 50);
    m.oval('#f15b44', 0, 4, 0, 32, 7, 29);
    for (const f of [-1, 1]) {
      m.box('#fbb964', f * 26.4, 1, 0, 1.5, 1.7, 51);
      m.box('#fbb964', 0, 1, f * 24.6, 53, 1.7, 1.4);
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        m.gem(i || j ? '#fff5b4' : '#c33830', i * 13, 10.9 - (i * i + j * j) * 0.88, j * 13, 3, 1.3, 3);
      }
  } else if (key === 'fish') {
    m.oval('#49b6be', 1, 1, 0, 23.5, 9.8, 6.4);
    m.oval('#ffde93', 1, -1.9, 0, 22.7, 7.61, 6.6);
    for (const f of [-1, 1]) {
      m.gem('#25828d', 24, 5 * f, 0, 8.7, 8.4, 3.8, [0, 0, f * 0.64]);
      m.oval('#252334', -13, 1, 5 * f, 2.25, 2.25, 1.6);
      m.line(
        '#25828d',
        [
          [-7, 6, 5 * f],
          [-4, 1, 6.5 * f],
          [-6, -5, 5 * f],
        ],
        0.9,
      );
    }
    m.gem('#fb8c49', 4, 8, 0, 6.5, 6, 2.9);
  } else if (key === 'tiger') {
    const gold = '#ff9e31',
      brown = '#934523';
    m.oval(gold, 0, -8, 0, 12, 14, 10);
    m.oval(cream, 0, -7, 6, 9, 12, 6);
    m.oval(gold, 0, 10, 0, 18.9, 15.4, 14);
    for (const f of [-1, 1]) {
      m.oval(gold, 14 * f, 21, -2, 6.4, 6.4, 4);
      m.oval(brown, 14 * f, 21, 1.2, 4, 4, 1.3);
      m.oval(cream, 9 * f, -19, 6, 5.8, 6, 5.8);
      m.oval(gold, 14 * f, -5, 1, 5.2, 6, 6.1);
      m.oval(cream, 4 * f, 6, 12, 6, 5, 3.5);
      m.oval(ink, 7 * f, 12, 12.6, 2.1, 3, 1.3);
      m.oval(brown, 6 * f, 21, 7, 2.1, 5, 2, [0.56, 0, 0]);
      for (const i of [0, 1]) m.tube(brown, [f * 18, 12 - i * 4, 4], [f * 12, 9 - i * 3, 10], 1.5, 1);
    }
    m.gem(ink, 0, 8, 15.5, 2.4, 2, 1.8);
    m.oval(brown, 0, 21, 9, 2, 5.1, 2, [0.62, 0, 0]);
  } else if (key === 'sock') {
    m.post(cream, -3, 6, 0, 7, 25);
    m.oval(cream, 3, -7, 0, 14, 7, 7);
    m.post('#f45165', -3, 16, 0, 7.1, 6);
    m.oval('#f45165', 14, -7, 0, 5.4, 6, 6);
  } else if (key === 'can') {
    m.post('#1abbac', 0, 1, 0, 14, 24);
    m.post('#145b56', 0, 13.4, 0, 12, 1);
    m.hoop('#108473', 15, 3, 0, 9, 2.7);
    m.tube('#20887a', [-9, -6, 0], [-26, 12, 0], 5, 3);
    m.tube('#f6bb3f', [-26, 12, 0], [-29, 15, 0], 3, 6);
    m.oval('#ffe14e', 0, 0, 13, 5, 5, 1.5);
  } else if (key === 'duck') {
    m.oval('#ffce19', 2, -2, 0, 18, 10, 11);
    m.oval('#ffe246', -8, 10, 0, 11, 11, 11);
    m.oval('#fa7627', -20, 7, 0, 8, 3, 6);
    m.gem('#ffd820', 16, 2, 0, 6, 7, 6);
    for (const f of [-1, 1]) {
      m.oval(ink, -13, 13, f * 9, 2.2, 2.4, 2);
      m.oval('#ffa918', 4, -1, f * 9, 9, 5, 3);
    }
  } else if (key === 'fan') {
    m.post('#72372a', 0, -6, 0, 2.6, 27);
    for (let j = -5; j <= 5; j++) {
      const angle = j * 0.18;
      m.box(j % 2 ? '#cd352c' : '#ff6243', Math.sin(angle) * 16, Math.cos(angle) * 16 - 4, 0, 6, 32, 2, [0, 0, -angle]);
      m.box('#ffc453', Math.sin(angle) * 28, Math.cos(angle) * 28 - 4, 0, 6, 2, 2.4, [0, 0, -angle]);
    }
  } else if (key === 'shuttle') {
    m.oval('#ee6947', 0, -10, 0, 7.6, 7.1, 7.6);
    m.post(cream, 0, 3, 0, 6, 18, 13);
    m.post('#648995', 0, -5, 0, 7.6, 3);
  } else if (key.startsWith('crab')) {
    m.oval(red, 0, 1, 0, 15, 10, 12);
    m.oval('#ff9c53', 0, -4, 3, 13, 6.5, 10);
    for (const f of [-1, 1]) {
      m.oval(cream, 6 * f, 10, 6, 3.6, 4.6, 3.8);
      m.oval(ink, 6 * f, 11, 9, 2.2, 2.7, 2);
      for (let i = 0; i < 3; i++) {
        const z = i * 7 - 8;
        m.tube('#e44828', [8 * f, 0, z], [18 * f, 0, z], 2.3, 2);
        m.tube('#d43925', [18 * f, 0, z], [23 * f, -8, z], 2, 1);
      }
      m.line(
        red,
        [
          [9 * f, 1, 3],
          [18 * f, 4, 9],
          [20 * f, 11, 14],
        ],
        2.3,
      );
      m.oval(red, 20 * f, 12, 14, 6, 6, 4.5);
      m.gem(red, 17 * f, 17, 14, 3.1, 5.9, 4.1);
      m.gem(red, 24 * f, 17, 14, 2.7, 6, 4);
    }
  } else if (key === 'ball') {
    m.leaf(cream, 0, 0, 0, 19, 19, 19);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.399,
        h = (i + 0.5) / 6 - 1,
        w = Math.sqrt(1 - h * h);
      m.gem(ink, Math.cos(a) * w * 15, 15 * h, Math.sin(a) * w * 15, 6.4, 6.1, 6.2);
    }
  }
}
export function box(m, w = 89, d = 78, height = 37) {
  const gold = '#cc7a3b',
    brown = '#9f5929';
  m.box('#815032', 0, 2, 0, w, 4, d);
  for (const f of [-1, 1]) {
    m.box(f > 0 ? gold : brown, 0, height / 2, (f * d) / 2, w, height, 2);
    m.box(brown, (f * w) / 2, height / 2, 0, 2, height, d);
    m.box('#edaa5e', f * (w / 2 + 9), height - 4, 0, 21, 2, d - 3, [0, 0, -f * 0.5]);
    m.box('#df9450', 0, height - 6, f * (d / 2 + 10), w - 6, 2, 25, [f * 0.52, 0, 0]);
  }
  m.box('#f9bf78', 0, height * 0.5, d / 2 + 1.6, 22, height, 1);
  for (let i = -1; i < 2; i++) m.oval('#774229', i * 5, 18 + 2 * (1 - i * i), d / 2 + 2.1, 2.2, 2.4, 1);
  m.oval('#864733', 0, 11, d / 2 + 2.1, 5.2, 3.7, 1);
}
export function mynah(m) {
  m.oval('#242838', 0, 10, 0, 9, 9.4, 18, [0.35, 0, 0]);
  m.oval('#181d26', 0, 19, 11, 10.7, 11, 11);
  m.tube('#ffad1d', [0, 18, 19], [0, 17, 33], 4, 0.62, 6);
  m.gem('#2f3542', 0, 11, -19, 6, 3.4, 14);
  for (const f of [-1, 1]) {
    m.oval('#ffd450', f * 8.6, 21, 15, 2, 2.8, 3);
    m.oval(ink, f * 9.6, 21, 15, 1.7, 2, 2);
    m.post('#d99832', 4 * f, 3, 3, 1.3, 9);
  }
}
export function pup(m) {
  const brown = '#7b4830';
  m.oval(brown, 0, 4, -8, 12.5, 10.5, 24, [0.42, 0, 0]);
  m.oval(brown, 0, 17, 2, 15, 13.6, 14.1);
  for (const f of [-1, 1]) {
    m.oval(brown, 13 * f, 23, 0, 4.1, 4, 4.1);
    m.oval(ink, 6 * f, 19, 14, 1.9, 2.5, 2);
    m.oval(cream, 4 * f, 14, 14, 5.8, 4.6, 3.3);
    m.tube(cream, [7 * f, 13, 16], [19 * f, 13, 19], 0.44, 0.2);
  }
  m.oval('#302435', 0, 16, 17, 3.1, 2.3, 1.9);
}

export function smallProp(m, { kind, colour, r }) {
  if (kind === 'tin') {
    m.post(colour, 0, 0, 0, r, 31);
    for (const f of [-1, 1]) {
      m.post('#bfc6ba', 0, 17 * f, 0, r, 3);
      m.hoop('#eeefdb', 0, 18 * f, 0, r - 0.7, 1, [Math.PI / 2, 0, 0]);
      m.post('#ffedba', 0, 11 * f, 0, r + 0.25, 1.7);
      m.oval(cream, 0, 0, 13.4 * f, 7.8, 8.4, 1.7);
      m.oval('#db4339', 0, -1, 14.6 * f, 4.9, 5, 1);
      m.oval('#3d8d51', 2.1, 4, 14.7 * f, 3.8, 1.8, 1, [0, 0, 0.45]);
    }
    m.oval('#593a3c', 0, 18.56, -5, 5, 0.25, 3.6);
    m.hoop('#e5e7da', 0, 18.7, 3, 3.6, 1.1, [Math.PI / 2, 0, 0], 1.28);
  } else if (kind === 'orange') {
    m.oval(colour, 0, 0, 0, r, r - 1, r);
    m.tube('#835039', [0, r - 2, 0], [1, r + 4, 1], 1.7);
    m.oval('#499638', 5, r + 2, -1, 6.5, 1.9, 3.4, [0, 0, 0.42]);
    m.oval('#ffd878', -6, 9, 11, 2, 2.8, 1.8);
  } else {
    m.oval(colour, 0, 0, 0, r - 1, r - 1, r - 1);
    for (let i = 0; i < 9; i++) {
      m.hoop(i % 2 ? '#f56577' : '#ac245e', 0, 0, 0, r - 1.3, 1.57, [0.3 * i, i * 0.63, 0.45]);
    }
    m.line(
      '#fb8392',
      [
        [0, -5, 22],
        [7, -11, 19],
        [12, -16, 13],
        [21, -18, 12],
      ],
      1.58,
    );
  }
}

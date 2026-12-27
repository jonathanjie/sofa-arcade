import { DARK, INK, PAPER, TAU, curve, group, oval, path, poly, rect, stroke, type } from './paint.mjs';
import { LOOKS } from '../../looks.mjs';

const rim = '#623436';
export function fish(c) {
  path(
    c,
    'M14 -3 L29 -12 Q24 -1 29 11 L14 5 Q3 13 -13 9 Q-21 7 -26 0 Q-16 -12 -3 -10 Q6 -11 14 -3Z',
    '#8ccac5',
    '#263843',
    2.7,
  );
  path(c, 'M-24 1 Q0 4 15 2 Q-4 15 -18 6Z', '#ffdd92');
  path(c, 'M-14 -7 Q-7 -1 -13 8 M-4 -6 L-1 -1 L-4 5 M4 -5 L7 -1 L5 3', null, DARK, 1.7);
  oval(c, -18, -2, 2.6, 2.5, INK);
  oval(c, -18.8, -3, 0.8, 0.8, PAPER);
  path(c, 'M-5 -10 L1 -16 L9 -7Z', '#ed804b', INK, 1.7);
}
function cushion(c) {
  path(
    c,
    'M-31 -12 Q-34 -25 -21 -19 Q1 -24 23 -20 Q33 -24 31 -8 L31 13 Q35 24 22 21 Q0 24 -23 21 Q-33 25 -31 11Z',
    '#c54243',
    rim,
    2.7,
  );
  path(
    c,
    'M-30 -13 Q-33 -24 -20 -20 Q-4 -24 22 -20 Q34 -24 30 -11 L30 5 Q34 16 23 13 Q2 17 -24 14 Q-34 18 -30 4Z',
    '#f46850',
    '#ffbd77',
    2,
  );
  for (let y = -13; y < 12; y += 10)
    for (let x = -21; x < 28; x += 12) {
      poly(c, [x, y - 3, x + 3, y, x, y + 3, x - 3, y], '#ffd895');
    }
  oval(c, 0, -3, 5, 4, '#b93438', '#fff4ba', 1.6);
}
function slipper(c) {
  path(c, 'M-12 -8 Q-19 -24 -3 -30 Q15 -33 15 -12 L9 13 Q12 29 -1 29 Q-14 28 -11 13Z', '#12758b', '#194552', 2.5);
  path(c, 'M-12 -10 Q-18 -29 0 -30 Q17 -28 12 -9 L8 16 Q9 23 -1 24 Q-11 23 -10 14Z', '#43e3e1', '#155567', 1.7);
  for (let i = 0; i < 4; i++) stroke(c, '#a1f7e7', 1.4, -6, 6 + i * 4, 4, 7 + i * 4);
  path(c, 'M-9 1 Q-12 -10 0 -17 Q10 -14 10 2', null, '#034f68', 6);
  path(c, 'M-10 -1 Q-10 -10 0 -18 Q9 -14 10 0', null, '#16879c', 3);
}
export function tiger(c) {
  const gold = '#ffab32';
  oval(c, 0, 8, 14, 14, gold, rim, 2.7);
  for (const side of [-1, 1]) {
    group(
      c,
      0,
      0,
      () => {
        oval(c, 11, 19, 6, 6, PAPER, rim, 2.3);
        oval(c, 15, 7, 6, 5, gold, rim, 2.3);
        oval(c, 14, -19, 6, 6, gold, rim, 2.1);
      },
      side,
      1,
    );
  }
  oval(c, 0, -8, 18.5, 15.6, gold, rim, 2.4);
  oval(c, 0, -3, 13.5, 9, PAPER);
  for (const side of [-1, 1]) {
    group(
      c,
      0,
      0,
      () => {
        oval(c, 8, -10, 1.95, 2.8, INK);
        poly(c, [18, -13, 11, -10, 18, -9, 18, -5, 13, -3, 17, -2], INK);
        poly(c, [4, -23, 6, -16, 8, -22], INK);
      },
      side,
      1,
    );
  }
  poly(c, [-3, -23, 0, -15, 3, -23], INK);
  oval(c, 0, -6, 3.45, 2.5, '#d4524b', rim, 1.3);
  path(c, 'M-6 -1 Q-3 1 0 -3 Q3 1 6 -1', null, INK, 1.6);
}
export function soccer(c, spin = 0) {
  group(
    c,
    0,
    0,
    () => {
      oval(c, 0, 0, 19, 19, '#fffae1', '#37333d', 2);
      path(c, 'M-17 3 Q-2 16 17 1 Q14 14 0 18 Q-12 17 -17 3Z', '#c7d8cb');
      for (let i = 0; i < 5; i++)
        group(
          c,
          0,
          0,
          () => {
            stroke(c, '#626366', 1.5, 0, -6, 0, -14);
            poly(c, [-4, -17, 0, -13, 4, -17, 0, -19], DARK);
          },
          1,
          1,
          (TAU * i) / 5,
        );
      poly(c, [0, -8, 7, -2, 4, 6, -4, 6, -7, -2], '#214252');
      oval(c, -8, -9, 3.3, 2, '#fff');
    },
    1,
    1,
    spin,
  );
}
export function kopibell(c) {
  oval(c, 0, 7, 19, 6, '#964434', INK, 2);
  path(c, 'M-16 4 Q-16 -14 0 -14 Q14 -14 16 4 Q2 11 -16 4Z', '#ffc143', '#7e4127', 2.5);
  path(c, 'M6 -12 Q15 -9 15 4 L9 6Z', '#ed7a2a');
  stroke(c, '#643733', 3, 0, -12, 0, -18);
  oval(c, 0, -18, 5, 2.5, '#ee6b39', '#643733', 1.5);
  oval(c, -8, -5, 3, 4, PAPER, null, 0, 0.6);
}
export function pawprint(c, color = INK) {
  path(c, 'M-10 7 Q-11 4 -6 0 Q0 -9 6 0 Q12 4 10 7 C8 12 4 8 0 9 Q-9 13 -10 7Z', color);
  for (const i of [-1, 1]) {
    oval(c, i * 4.3, -8.3, 3.15, 4.6, color, null, 0, i * 0.21);
    oval(c, i * 11, -3.5, 2.9, 3.8, color, null, 0, i * 0.45);
  }
}
export function stamp(c, look, color = DARK) {
  const pic = LOOKS[look].badge;
  for (const [row, line] of pic.entries())
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '#') rect(c, i * 3 - 10.5, row * 3 - 10.5, 3.2, 3.2, color);
    }
}
export function drawItem(c, key, x, y, scale = 1, a = 0) {
  group(
    c,
    x,
    y,
    () => {
      switch (key) {
        case 'crab0':
        case 'crab1':
        case 'crab2': {
          const red = '#fa4d2f';
          for (const f of [-1, 1])
            group(
              c,
              0,
              0,
              () => {
                for (let i = 0; i < 3; i++)
                  stroke(c, '#bb3026', 3.1, 6, i * 3, 15 + i * 3, i * 2, 21 + i * 3, 9 + i * 1.8);
                stroke(c, '#b53527', 5, 9, 2, 22, -7);
                path(c, 'M20 -5 Q8 -8 14 -19 L20 -12 L24 -20 Q34 -10 20 -5Z', red, INK, 1.6);
                oval(c, 6, -9, 3.8, 5, PAPER, INK, 1.8);
                oval(c, 6, -10, 1.8, 2.8, INK);
              },
              f,
              1,
            );
          oval(c, 0, 2, 15, 10, red, INK, 1.7);
          path(c, 'M-5 3 Q1 8 5 2', null, '#722519', 1.6);
          break;
        }
        case 'tiger':
          tiger(c);
          break;
        case 'cushion':
          cushion(c);
          break;
        case 'fish':
          fish(c);
          break;
        case 'bell':
          kopibell(c);
          break;
        case 'slipper':
          slipper(c);
          break;
        case 'ball':
          soccer(c);
          break;
        case 'paw':
          pawprint(c);
          break;
        case 'sock':
          path(c, 'M-12 -19 L5 -19 L6 5 Q21 2 21 15 Q20 22 -9 20 Q-15 18 -12 7Z', '#fff4cb', rim, 2);
          rect(c, -12, -16, 17, 6, '#ff6971');
          oval(c, 16, 13, 4, 5, '#ff6971');
          break;
        case 'can':
          oval(c, 17, -3, 10, 10, null, rim, 7);
          oval(c, 17, -3, 10, 10, null, '#25b7a2', 3);
          poly(c, [-10, 11, -28, -10, -23, -14, -8, -5], '#109b90', rim, 2);
          path(c, 'M-15 -11Q1 -16 15 -11V14Q1 20 -15 14Z', '#23b9a9', rim, 2);
          oval(c, 0, -11, 15, 4, '#235a5a', rim, 2);
          oval(c, 0, 2, 5, 5, '#ffe968');
          break;
        case 'fan':
          stroke(c, rim, 5, 0, 1, 0, 24);
          path(c, 'M0 12L-25 -7Q-3 -34 25 -7Z', '#f55141', rim, 2.4);
          for (const x of [-1, 0, 1]) stroke(c, '#ffcd5d', 2, 0, 11, x * 14, -14 + Math.abs(x) * 3);
          oval(c, 0, 10, 3, 3, '#ffd459');
          break;
        case 'duck':
          path(c, 'M-17 5Q-14 -4 5 -1Q16 2 20 -5Q26 17 1 17Q-18 18 -17 5Z', '#ffd841', rim, 2.5);
          oval(c, -8, -7, 11, 12, '#ffe249', rim, 2.3);
          oval(c, -11, -9, 2.5, 2.8, INK);
          oval(c, -21, -3, 7, 3.7, '#f16729', rim, 1.7);
          oval(c, 4, 7, 9, 5, '#ffa629');
          break;
        case 'shuttle':
          poly(c, [-14, -16, -6, 9, 7, 9, 14, -16], PAPER, INK, 1.9);
          for (const i of [-1, 0, 1]) stroke(c, '#759b90', 1.5, i * 7, -16, i * 2, 7);
          oval(c, 0, 8, 8, 7, '#ff8259', rim, 2.1);
          break;
        case 'roof':
          poly(c, [-17, 0, 0, -18, 17, 0, 14, 0, 14, 16, -14, 16, -14, 0], '#fff1bf', INK, 2.5);
          stroke(c, '#da543e', 6, -20, 0, 0, -18, 20, 0);
          rect(c, -5, 3, 10, 13, '#25766e');
          break;
        case 'sun':
          for (let i = 0; i < 8; i++) group(c, 0, 0, () => stroke(c, INK, 2.5, 0, 14, 0, 18), 1, 1, (Math.PI / 4) * i);
          oval(c, 0, 0, 10, 10, '#ff9e31', INK, 2);
          break;
      }
    },
    scale,
    scale,
    a,
  );
}

export function mynah(c, b, time, carrying) {
  const beat = b.fly ? Math.sin(0.026 * time) : 0;
  group(
    c,
    0,
    0,
    () => {
      if (!b.fly) {
        for (const x of [-5, 5]) stroke(c, '#b05b24', 2.6, x, -9, x + beat * 6, -1, x + 5, -1);
      }
      path(c, 'M-4 -19 L-26 -22 L-29 -17 L-14 -10 L1 -2 Q18 -3 16 -20Z', '#2d3846', INK, 1.8);
      oval(c, 11, -21, 10, 9, '#212c38');
      poly(c, [19, -23, 32, -20, 18, -16], '#ffae27', '#bb6726', 1);
      oval(c, 13.5, -22.5, 3.6, 3.35, '#ffd658');
      oval(c, 14.3, -22.5, 2.15, 2.1, INK);
      group(
        c,
        -2,
        -14,
        () => {
          path(c, 'M8 1 Q-2 -10 -21 -4 Q-9 5 8 1Z', '#455367', INK, 1.3);
          stroke(c, PAPER, 2.5, -17, -3, -10, -2);
        },
        b.fly ? 1.5 : 1,
        b.fly ? 1.6 : 1,
        b.fly ? beat * 1.1 + 0.3 : 0,
      );
      if (carrying) drawItem(c, 'fish', 29, -12, 0.67, 0.27);
    },
    b.face,
    1,
  );
}

export function carton(c, x, y, w, front, name) {
  group(
    c,
    x,
    y,
    () => {
      if (!front) {
        poly(c, [-51, -34, -51, -58, 34, -58, 51, -34, 51, 1, -44, 1], '#914628', '#874627', 1.9);
        poly(c, [-39, -23, -40, -51, 29, -51, 41, -28], '#663b2a');
        poly(c, [-54, -59, 34, -59, 22, -74, -69, -74], '#fabe75', '#a66037', 1.7);
      } else {
        rect(c, -43, -31, 94, 35, '#d98c4e', '#935334', 2.3);
        poly(c, [-43, -31, -51, -58, -51, -17, -43, 4], '#ab5a35', '#874627', 2);
        rect(c, -44, -33, 96, 7, '#ffcd85', '#935334', 1.5);
        if (name) type(c, name, 5, -10, 16, '#7d402b');
        else group(c, 0, -10, () => pawprint(c, '#854024'), 0.8);
        stroke(c, '#e3aa6a', 4, -35, -21, -35, -4);
      }
    },
    w / 100,
  );
}
export function basket(c, tipped = false) {
  group(
    c,
    0,
    0,
    () => {
      oval(c, 0, -4, 39, 12, '#4b8976', INK, 2);
      path(c, 'M-39 -41 L-36 -4 Q0 12 35 -4 L42 -39Z', '#4caf9a', '#20675a', 2);
      for (let i = -3; i <= 3; i++) rect(c, i * 10 - 2, -29, 5, 18, '#24776d', null, 0, 2);
      oval(c, 0, -40, 43, 12, '#23675d', '#5bceac', 6);
      for (let i = 0; i < 3; i++)
        rect(c, -34 + i * 5, -46 - i * 8, 61 - i * 3, 13, ['#e77863', '#f5b946', '#fffadd'][i], '#80524a', 1.3, 7);
    },
    1,
    1,
    tipped ? 1.18 : 0,
  );
}

export function bicycle(c) {
  for (const x of [-39, 40]) {
    oval(c, x, -8, 27, 28, null, '#333238', 5);
    oval(c, x, -8, 24, 25, null, '#ebe0bf', 2);
    for (let i = 0; i < 4; i++) group(c, x, -8, () => stroke(c, '#37645e', 1, 0, -23, 0, 23), 1, 1, (i * Math.PI) / 4);
    oval(c, x, -8, 4, 4, '#84664d');
  }
  stroke(c, '#f05d40', 5, -39, -8, -10, -39, 28, -39, -4, -8, -39, -8);
  stroke(c, '#db442d', 5, -2, -9, -16, -50);
  stroke(c, INK, 5, 39, -8, 22, -54, 13, -57);
  stroke(c, INK, 7, -26, -50, -9, -50);
  oval(c, -4, -8, 8, 8, '#527d7f', INK, 1);
  stroke(c, '#393336', 3.3, -4, -8, 7, -1, 16, -1);
  oval(c, 23, -57, 5, 5, '#ffd045', INK, 1.3);
  curve(c, '#544f49', 1.4, 23, -53, 4, -22, 43, -18, 41, -10);
}

export function smallProp(c, { kind, colour, r }, roll) {
  group(
    c,
    0,
    0,
    () => {
      if (kind === 'tin') {
        rect(c, -13, -17, 26, 34, colour, INK, 2.1, 4);
        rect(c, -13, 10, 26, 4, '#e3cb9b');
        oval(c, 0, 0, 8, 8, PAPER);
        oval(c, 0, 1, 5, 5, '#ee4339');
        oval(c, 2, -4, 4, 2, '#378456', null, 1, -0.5);
        oval(c, 0, -15, 13, 5, '#dbdecb', INK, 1.6);
        oval(c, 3, -16, 4, 2, INK);
      } else {
        oval(c, 0, 0, r, r, colour, INK, 2);
        if (kind === 'orange') {
          oval(c, 5, -15, 7, 3, '#489240', INK, 1, -0.48);
          oval(c, -6, -5, 2, 3, '#ffd371');
        } else {
          path(
            c,
            'M-20 -7 Q-10 8 16 12 M-18 -12 Q-8 5 21 8 M-21 0 Q-13 12 8 18 M-9 -20 Q1 -8 21 -1 M1 -20 Q16 -13 20 -4',
            null,
            '#ff91a5',
            2.7,
          );
          path(
            c,
            'M-3 -21 Q-4 0 -19 9 M10 -19 Q6 1 -13 15 M16 -15 Q10 4 -7 20 M19 -10 Q15 9 0 21',
            null,
            '#ac245e',
            2.5,
          );
        }
      }
    },
    1,
    1,
    kind === 'tin' ? (roll ? Math.PI * 0.5 : 0) : roll,
  );
}

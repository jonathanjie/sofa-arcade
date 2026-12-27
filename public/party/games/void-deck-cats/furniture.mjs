import { BELL, SLOPE, TRAY } from './block.mjs';
import { DARK, INK, PAPER, group, oval, path, poly, rect, rng, shadow, stroke, type } from './paint.mjs';
import { basket, bicycle, carton, drawItem, kopibell } from './props.mjs';
import { planter, pot, treeBase } from './estate.mjs';
import { streetProp } from './streets.mjs';
import { drawCourtesy, mosaic, receiverLift } from './heartlands.mjs';
import { neighbour } from './neighbours.mjs';

const red = '#ef5039',
  clay = '#b63126',
  rim = '#8c392e';
export function stool(c, top = red) {
  shadow(c, 0, 0, 38, 11, 45);
  for (const x of [-18, 18]) stroke(c, '#a92827', 10, x, -44, x * 1.16, -13);
  for (const side of [-1, 1])
    group(
      c,
      0,
      0,
      () => {
        path(c, 'M12 -43 L28 -42 L32 2 L20 2 L16 -28 L0 -28 L0 -36Z', top, rim, 1.4);
        stroke(c, '#ff9666', 2.2, 24, -30, 27, -2);
        rect(c, 19, -1, 13, 3, clay);
      },
      side,
      1,
    );
  rect(c, -32, -48, 64, 15, top, rim, 2, 4);
  path(c, 'M-31 -45 Q-30 -55 -20 -56 H20 Q29 -56 31 -45 L29 -42 L-29 -42Z', '#ff8060', '#a22d28', 1.5);
  stroke(c, '#ffb884', 3, -28, -42, 28, -42);
  oval(c, 0, -50, 9, 2, '#a02925');
}

function marble(c, rand, chess, tipped) {
  shadow(c, 9, 0, 80, 24, 53);
  rect(c, -30, -60, 60, 62, '#b68a75', rim, 2);
  rect(c, -27, -59, 39, 60, '#efc596');
  rect(c, -42, -7, 84, 9, '#b47653', rim, 2);
  rect(c, -85, -69, 170, 19, '#dfad85', rim, 2, 7);
  rect(c, -84, -65, 168, 7, '#f4d8a8');
  for (let i = 0; i < 222; i++) {
    const leg = rand() < 0.5;
    const x = leg ? rand() * 54 - 27 : rand() * 162 - 81;
    const y = leg ? rand() * 42 - 50 : rand() * 12 - 65;
    rect(c, x, y, rand() * 4 + 1, rand() * 3 + 1, ['#59999b', '#bd654d', '#ab9672', '#fffcd7'][i % 4]);
  }
  path(c, 'M-83 -64 L-72 -122 H72 L83 -64Z', '#ffe4af', '#8b5241', 2);
  if (!chess) return;
  rect(c, -51, -119, 102, 51, '#edb973', '#a3543e', 2);
  for (let x = -44; x <= 44; x += 11) stroke(c, '#a2623f', 1, x, -116, x, -71);
  for (let y = -116; y < -70; y += 5) stroke(c, '#a2623f', 1, -44, y, 44, y);
  rect(c, -43, -98, 86, 7, '#edb973');
  for (let i = 0; i < 20; i++) {
    const x = (i % 8) * 11 - 38 + (tipped ? rand() * 124 - 62 : 0);
    const y = i < 8 ? -114 : i < 16 ? -74 : -103 + rand() * 18;
    const ty = y + (tipped ? rand() * 89 : 0);
    oval(c, x, ty, 5.4, 3.5, '#592d28');
    oval(c, x, ty - 2, 5.1, 3.3, '#f5cb85', i < 8 ? '#b12e29' : INK, 1.1);
    oval(c, x, ty - 2, 1.8, 1.4, i < 8 ? '#b12e29' : INK);
  }
  for (const x of [-65, 65]) {
    oval(c, x, -89, 10, 5, '#f5edd4', rim, 1);
    rect(c, x - 6, -102, 12, 12, '#fff7e9', '#9c6351', 1, 3);
    oval(c, x, -102, 6, 3.2, '#63412b', '#fff5c6', 1.6);
    stroke(c, '#326c66', 1.8, x - 5, -98, x + 5, -98);
  }
}

function table(c, rand) {
  shadow(c, 2, -7, 112, 21, 52);
  for (const x of [-75, 75]) rect(c, x - 14, -38, 26, 48, '#bf7960', '#8f5742', 2.5, 3);
  rect(c, -111, -48, 222, 27, '#c67154', '#92442f', 2.2, 6);
  rect(c, -111, -56, 222, 24, '#f6a971', '#ab543b', 2, 5);
  for (let i = 0; i < 170; i++)
    rect(c, rand() * 215 - 108, rand() * 24 - 55, rand() * 4, 2.3, i % 3 ? '#99443552' : PAPER);
  stroke(c, '#ffe2a7', 3.5, -108, -38, 107, -38);
}

function coinPhone(c, lift) {
  const black = '#242238';
  rect(c, -27, -148, 60, 83, '#8b503c');
  rect(c, -29, -150, 58, 78, '#ed5d28', '#863d30', 1.8, 5);
  rect(c, -28, -149, 56, 5, '#ffac34', null, 0, 3);
  type(c, '10¢', 12, -138, 11, PAPER);
  rect(c, -3, -131, 27, 37, '#ffdd9e', rim, 1, 2);
  rect(c, 1, -128, 18, 3, black);
  for (let i = 0; i < 12; i++) {
    rect(c, 1 + 6.6 * (i % 3), -120 + 6 * Math.floor(i / 3), 5, 4.5, i === 11 ? red : black);
  }
  rect(c, 0, -89, 21, 11, '#74382c', null, 0, 3);
  rect(c, 2, -88, 17, 4, '#e4c89e');
  rect(c, -26, -131, 17, 49, '#7c3731');
  for (const y of [-119, -102]) rect(c, -27, y, 20, 5, '#ffa433');
  const x = -17 - 15 * lift, y = -89 - 12 * lift;
  for (let i = 0; i <= 25; i++) {
    const f = i / 25;
    oval(c, x + f * (9 - x), y * (1 - f) - 72 * f + 148 * f * (1 - f), 2.1, 2.9, null, black, 1.6);
  }
  group(c, x, y, () => {
    stroke(c, black, 11, 0, 0, -1, -37);
    for (const dy of [-37, 0]) {
      oval(c, 0, dy, 10, 9, '#353148', black, 2);
      stroke(c, '#8e8894', 1.8, -5, dy - 4, 2, dy - 5);
    }
  }, 1, 1, -0.21 * lift);
}

function playgroundTiles(c) {
  for (const [j, row] of mosaic.half.entries()) {
    for (let i = 0; i < 7; i++) {
      if (row[i] === ' ') continue;
      for (const side of i === 6 ? [1] : [-1, 1]) {
        rect(c, 63 + side * (6 - i) * 6, -116 + j * 7, 6, 7, mosaic.glaze[row[i]], PAPER, 0.65);
      }
    }
  }
}

function column(c, o, s, still) {
  rect(c, -35, -202, 71, 230, '#f3c69a', '#996d5b', 1.3);
  rect(c, -35, -46, 71, 74, '#46a398');
  rect(c, -35, 17, 71, 11, '#2b7774');
  rect(c, -35, -52, 71, 6, '#f8ddaf');
  for (let i = 0; i < 4; i++) stroke(c, '#267373', 1, -35, -47 + i * 20, 36, -47 + i * 20);
  for (let i = 1; i < 4; i++) stroke(c, '#267373', 1, -35 + i * 18, -47, -35 + i * 18, 26);
  poly(c, [36, 28, 54, 5, 54, -219, 36, -199], '#ab7c70');
  poly(c, [36, 28, 54, 5, 54, -65, 36, -46], '#2c736f');
  poly(c, [-35, -202, 36, -202, 54, -219, -18, -219], '#ffdfaf');
  rect(c, -35, -200, 5, 213, '#fff7ca52');
  if (o.x < 900) {
    const event = !still && s.events.find((e) => e.kind === 'receiver');
    coinPhone(c, event ? receiverLift(s.t - event.t) : 0);
  } else group(c, -30, -152, () => drawCourtesy(c));
}

function kopi(c, moving, t) {
  shadow(c, 0, 18, 213, 35, 84);
  rect(c, -201, -165, 406, 190, '#743f33', '#6a3c32', 3);
  rect(c, -187, -154, 380, 100, '#452e32');
  for (let i = 0; i < 2; i++) {
    const x = -172 + i * 108;
    rect(c, x, -117, 85, 74, '#f6c584', '#cd8848', 3);
    for (const y of [-99, -79, -59]) {
      stroke(c, '#b8673c', 1.5, x + 4, y, x + 81, y);
      for (let j = 0; j < 5; j++) {
        const a = x + 11 + j * 15;
        oval(c, a, y - 7, 6.8, 5.2, '#cb7b33', rim, 0.8);
        oval(c, a, y - 9, 5.3, 2.9, '#ffe1a0');
      }
    }
    stroke(c, '#ffffff68', 4, x + 9, -62, x + 38, -113);
  }
  rect(c, 77, -110, 89, 52, '#14555c', '#f7c26d', 2);
  type(c, 'KOPI', 120, -96, 15, '#ffdf85');
  type(c, 'TEH   •   MILO', 120, -76, 10, '#ffefd1');
  group(c, 36, 5, () => neighbour(c, moving ?? { id: 'teh', face: -1 }, t), 1.15);
  for (let i = 0; i < 12; i++) {
    const x = i * 35 - 210;
    const color = i % 2 ? '#fff0bf' : '#e7473b';
    poly(c, [x + 3, -218, x + 38, -218, x + 35, -148, x, -148], color);
    rect(c, x, -155, 35, 26, color, null, 0, 9);
    rect(c, x, -148, 35, 16, '#9a352520', null, 0, 7);
  }
  stroke(c, '#a64532', 3, -206, -217, 211, -217);
  rect(c, -115, -237, 230, 67, '#fff0be', '#144951', 3.5, 5);
  rect(c, -108, -230, 216, 53, null, '#ed6144', 2.5, 2);
  type(c, 'KOPI  328', 0, -202, 35, '#186262', 'center', 'Georgia');
  for (const x of [-194, 194]) {
    rect(c, x - 6, -130, 12, 168, '#e74d36', rim, 2);
    rect(c, x - 3, -129, 3, 148, '#ffae66');
  }
  rect(c, -200, -32, 400, 88, '#277774', '#234c4b', 2, 4);
  for (let i = 0; i < 16; i++) {
    const x = i * 25 - 197;
    for (let j = 0; j < 3; j++) rect(c, x, -31 + 28 * j, 23, 26, (j + i) % 5 ? '#409b85' : '#68b198');
  }
  rect(c, -210, -53, 420, 33, '#a85339', '#813b2d', 2, 5);
  rect(c, -210, -54, 420, 23, '#f7b475', '#853e2c', 2, 6);
  rect(c, -208, -35, 417, 4, '#ffe4a2');
  rect(c, -71, -15, 142, 57, '#f2deaa', '#283d3b', 2, 2);
  type(c, '南 洋 咖 啡', 0, 13, 23, '#bb3f29', 'center', 'serif', 900, 129);
  for (const x of [-149, -123, -97]) {
    rect(c, x, -72, 21, 29, '#f6f7e4', '#954b3b', 1, 4);
    for (const y of [-68, -60, -52]) rect(c, x, y, 21, 2, '#57a18c');
    oval(c, x + 10, -73, 10, 3.5, '#67312c', '#fff0ca', 2.5);
  }
  group(c, BELL.x - 228, -46, () => kopibell(c), 1.27);
}

function towels(c, t, still) {
  const dx = still ? 0 : Math.cos(t / 650) * 4;
  shadow(c, 12, 0, 129, 12, 123);
  for (const x of [-110, 111]) {
    stroke(c, '#434859', 7, x - 14, 0, x + 13, 0);
    stroke(c, '#59666c', 6, x, 0, x, -118);
    stroke(c, '#d5d5b7', 2.4, x - 1, 0, x - 1, -120);
  }
  stroke(c, '#704337', 3, -113, -114, 113, -114);
  for (const [x, w, hue, bar, length] of [
    [-101, 49, '#f17968', '#fff6d2', 69],
    [6, 59, '#fff1b5', '#ee8656', 82],
    [69, 31, '#4eb6ae', '#c6f0d7', 59],
  ]) {
    poly(c, [x, -115, x + w, -115, x + w + dx, -113 + length, x + dx, -113 + length], hue, '#865041', 1.7);
    poly(c, [x, -115, x + w, -115, x + w + dx, -101, x + dx, -102], '#fff7d839');
    for (let k = 0; k < 2; k++) stroke(c, bar, 3.8, x + dx, -125 + length - 7 * k, x + w + dx, -125 + length - 7 * k);
    stroke(c, '#cd744154', 4, x + 9, -114, x + dx + 12, -128 + length);
    for (const a of [x + 6, x + w - 8]) rect(c, a, -123, 5, 14, '#f6bc5e', rim, 1.3, 1);
  }
  rect(c, -30, -120, 6, 17, '#fad269', INK, 1.8, 1);
}

function mailbox(c) {
  rect(c, -102, -163, 204, 177, '#8b5843', '#67403b', 2);
  rect(c, -110, -170, 221, 31, '#ffefc8', '#a25945', 1.8, 3);
  type(c, '328', 0, -153, 21, '#225554');
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const x = -97 + 39 * i,
        y = -135 + 26 * j;
      rect(c, x, y, 37.6, 25, '#d7cfb3', '#534c43', 1.1, 1.2);
      rect(c, x + 2, y + 1, 33, 3, '#4e474c');
      rect(c, x + 6, y + 8, 20, 7, '#ffedd3');
      oval(c, x + 31, y + 12, 2.3, 2.4, '#262738');
      rect(c, x + 11, y + 19, 14, 3, '#858276');
      if ((i * 15 + j * 8) % 9 === 0)
        poly(c, [x + 4, y + 1, x + 32, y + 1, x + 28, y + 10, x + 2, y + 12], '#ffcf63', '#a15337', 0.8);
    }
}

export function fixture(c, o, s, t, still) {
  const rand = rng(o.x * 9 + o.z);
  switch (o.kind) {
    default:
      streetProp(c, o, s);
      break;
    case 'stall':
      kopi(c, s.people[2], t);
      break;
    case 'mail':
      mailbox(c);
      break;
    case 'bike':
      shadow(c, 0, 12, 73, 11, 42);
      bicycle(c);
      break;
    case 'seat':
    case 'stool':
      stool(c);
      break;
    case 'tray':
      shadow(c, 0, 3, 59, 21, 39);
      for (const x of [-39, 39]) rect(c, x - 5, -39, 11, 48, '#624339');
      rect(c, -54, -61, 108, 34, '#964a34', rim, 2, 4);
      rect(c, -53, -63, 106, 27, '#efa359', rim, 1.8, 4);
      oval(c, TRAY.x - o.x, -51, 43, 16, '#fff6d4', DARK, 2);
      oval(c, 0, -51, 35, 12, '#f9ca9a', '#c58976', 1.4);
      break;
    case 'tree':
      treeBase(c, rand);
      break;
    case 'slide':
      shadow(c, 12, 8, 148, 28, 85);
      for (const f of [-1, 1]) {
        const z = f * 25;
        stroke(c, '#216796', 9, 89, z - 107, 136, z);
        stroke(c, '#216796', 9, 52, z, 52, z - 105, 90, z - 105, 90, z);
        group(c, 0, z, () =>
          path(c, 'M42 -102 V-134 Q42 -156 61 -156 H84 Q100 -156 100 -134 V-109', null, '#148bd3', 10),
        );
      }
      for (let i = 0; i < 5; i++) rect(c, 124 - i * 10, -36 - i * 20, 14, 51, '#ffc333', INK, 1, 2);
      rect(c, 39, -130, 55, 54, '#ffbf35', rim, 2, 4);
      path(c, 'M-134 -28 C-51 -28 -30 -131 52 -131 L52 -80 C-27 -80 -59 22 -134 22Z', '#f74137', rim, 2);
      for (const y of [-8, 42])
        group(c, 0, y, () => path(c, 'M-134 -32 C-51 -32 -30 -134 52 -134', null, '#d02e2b', 11));
      path(c, 'M-125 -9 C-48 -9 -25 -114 42 -114', null, '#ff8c66', 3);
      playgroundTiles(c);
      break;
    case 'chess':
      marble(c, rand, true, s.chess);
      break;
    case 'bench':
    case 'stone':
      table(c, rand);
      break;
    case 'column':
      column(c, o, s, still);
      break;
    case 'planter':
    case 'hedge':
    case 'shrub':
      planter(c, o.w, rand);
      break;
    case 'pots':
      group(c, -29, 0, () => pot(c, rand, true));
      group(c, 22, 3, () => pot(c, rand));
      break;
    case 'basket':
      basket(c, s.basket);
      break;
    case 'line':
      towels(c, t, still);
      break;
    case 'box':
      shadow(c, 4, 5, 53, 14, 27);
      carton(c, 0, 11, 96, false);
      break;
    case 'crate':
      shadow(c, 6, 0, 42, 13, 32);
      rect(c, -37, -46, 76, 51, '#dd7344', '#915039', 2, 3);
      for (let i = 0; i < 3; i++) rect(c, -36, -41 + 14 * i, 74, 11, '#f2a657', '#b56a44', 1);
      rect(c, -39, -55, 79, 21, '#ffc881', '#ab5c36', 2, 2);
      stroke(c, '#b66b3e', 3, -36, -42, 37, -42);
      break;
    case 'bag': {
      const redSide = o.z < 838;
      const col = redSide ? '#e55640' : '#e8ae39';
      shadow(c, 5, 0, 27, 10, 24);
      oval(c, 0, -42, 11, 10, null, DARK, 4);
      rect(c, -23, -45, 46, 48, col, INK, 2, 12);
      rect(c, -18, -23, 36, 22, redSide ? '#c23926' : '#f1c144', INK, 2, 7);
      stroke(c, PAPER, 4.2, -16, -15, 16, -15);
      rect(c, -8, -40, 16, 9, '#fff2cd', '#9b4333', 1, 3);
      break;
    }
  }
}

export function loose(c, item, time, still) {
  const pos = item.where;
  if (!['line', 'ground', 'tray', 'seat', 'tub', 'gift'].includes(pos)) return;
  const bottom = item.z * SLOPE;
  const y = bottom - { line: 84, ground: 7, tray: 51, seat: 53, tub: 54, gift: 10 }[pos];
  const angle = pos === 'line' ? (still ? 0 : Math.sin(time / 540) * 0.12) : item.key === 'slipper' ? 0.59 : -0.08;
  if (pos === 'ground') shadow(c, item.x, bottom, 22, 9, 13);
  drawItem(c, item.key, item.x, y, pos === 'ground' ? 0.96 : 1.21, angle);
}

/** Small details on existing fixtures in Angsana Close. Wood, cloth and metal
 * join the fixture's colour batch. Painted signs share the view's lifetime
 * and disappear with the rest of the shop in the foreground cutaway. */
import { group, oval, palette, path, poly, rect, stroke, type } from './paint.mjs';

const ivory = '#fff0cd',
  soot = '#253344',
  teal = '#11776b',
  orange = '#ef632a',
  gold = '#ffbc38',
  red = '#ce4032';

function paint(kit, root, x, y, z, w, h, draw, slant = 0) {
  const art = palette(document, w, h, 3, draw);
  return kit.surface(root, art, x, y, z, w, h, slant, 0, true);
}

// A short lift on the contact click, a wobble at the reply, then back
// into the cradle as the coin drops. Both renderers use the event clock.
export function receiverLift(age) {
  if (age <= 460 || age >= 1479) return 0;
  const t = Math.min(1, (age - 460) / 204, (1479 - age) / 196);
  const wobble = Math.max(0, Math.min(1, (age - 860) / 462));
  return t * t * (3 - 2 * t) + 0.09 * Math.sin(wobble * Math.PI * 4);
}

// Ten-cent coin phone. The raised handset and the cord have to read against
// the pale green pillar even at the game's steepest camera angle.
export function payphone(m, kit, root) {
  const bakelite = '#242238';
  m.box('#823e32', 0, 109, 41, 55, 79, 11);
  m.box(orange, 0, 110, 50, 58, 78, 23);
  m.box('#ff8831', 0, 150, 49, 58, 6, 26);
  m.box('#f7b232', 0, 146, 62, 56, 2, 2);
  m.box('#6b3430', -16, 107, 62, 19, 57, 3);
  m.box('#ffa02e', -18, 121, 67, 22, 5, 11);
  m.box('#ffa02e', -18, 94, 67, 22, 5, 11);
  m.box('#e0d5b4', 10, 113, 62, 27, 39, 4);
  m.box(soot, 10, 127, 65, 17, 3, 2);
  for (let i = 0; i < 12; i++) {
    const x = 3.3 + (i % 3) * 6.6,
      y = 119 - Math.floor(i / 3) * 6;
    m.box(i === 11 ? red : soot, x, y, 65, 5.2, 4.8, 3);
  }
  m.box('#813932', 10, 84, 62, 20, 13, 3);
  m.box('#dfcfab', 10, 87, 64, 16, 6, 3, [0.48, 0, 0]);
  paint(kit, root, 0, 139, 62, 50, 11, (c) => {
    rect(c, 0, 0, 50, 11, orange);
    path(c, 'M2 10Q0 1 13 1T24 10H18L17 6Q13 4 9 6L8 10Z', ivory);
    type(c, '10¢', 38, 6, 11, ivory);
  });
  const moving = kit.batch(root);
  moving.line(
    bakelite,
    [
      [-17, 130, 68],
      [-18, 118, 75],
      [-18, 100, 75],
      [-16, 88, 69],
    ],
    5.8,
  );
  for (const y of [89, 128]) {
    moving.tube(bakelite, [-17, y, 63], [-17, y, 75], 10, 8.7);
    moving.oval('#37334a', -17, y, 74, 8, 8, 4);
    moving.box('#747081', -15, y + 4, 77, 6, 1.3, 1);
  }
  // An arc with the coils wound perpendicular to the droop, plus a short
  // return to the cord socket under the housing.
  const cord = [[-17, 82, 71]];
  for (let i = 0; i <= 76; i++) {
    const t = i / 76,
      turn = t * Math.PI * 31;
    cord.push([-18 + 28 * t + 1.9 * Math.sin(turn), 78 - 118 * t * (1 - t) - 9 * t, 70 - t * 16 + 2 * Math.cos(turn)]);
  }
  cord.push([10, 74, 54]);
  moving.line(bakelite, cord, 1.55, 86);
  // One mesh for the handset and lead. Store the travel of each vertex
  // once so that the end of the cord stays plugged in under the coin slot.
  const phone = moving.mesh();
  const normal = phone.material;
  const vertex = phone.geometry.attributes.position;
  const base = vertex.array.slice();
  const travel = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) {
    const grip = Math.max(0, Math.min(1, (7 - base[i]) / 14));
    travel[i] = (-14 + Math.max(0, base[i + 1] - 89) * 0.18) * grip;
    travel[i + 1] = 10 * grip;
    travel[i + 2] = 14 * grip;
  }
  phone.geometry.computeBoundingSphere();
  phone.geometry.boundingSphere.radius += 26;
  let last = 0;
  root.userData.updatePhone = (s, still, open, cutaway) => {
    phone.material = open ? cutaway : normal;
    const event = !still && s.events.find((e) => e.kind === 'receiver');
    const lift = event ? receiverLift(s.t - event.t) : 0;
    if (lift === last) return;
    for (let i = 0; i < base.length; i++) vertex.array[i] = base[i] + travel[i] * lift;
    vertex.needsUpdate = true;
    last = lift;
  };
}

function cat(c, coat) {
  path(c, 'M-15 -3L-13 -17L-5 -10Q0 -12 5 -10L13 -17L15 -3Q18 11 0 12Q-18 11 -15 -3Z', coat);
  for (const s of [-1, 1]) {
    oval(c, s * 6, -1, 1.3, 2.3, soot);
    oval(c, s * 8, 4, 2.9, 1.5, '#ff8064');
  }
  path(c, 'M-3 4Q0 8 3 4', null, soot, 1.6);
}

export function drawCourtesy(c) {
  rect(c, 0, 0, 60, 86, ivory);
  rect(c, 2, 2, 56, 64, '#f59238');
  for (let i = 0; i < 10; i++) {
    const x = 3 + i * 6;
    poly(c, [30, 52, x, 2, x + 3, 2], gold);
  }
  oval(c, 30, 30, 16, 16, '#ffd769');
  rect(c, 2, 50, 56, 16, teal);
  group(c, 18, 46, () => cat(c, ivory), 0.87, 0.87, -0.19);
  group(c, 42, 41, () => cat(c, '#e1b586'), 0.94, 0.94, 0.17);
  path(c, 'M29 26Q16 16 23 15Q27 14 29 18Q33 12 37 16Q40 20 29 26', red);
  rect(c, 2, 65, 56, 19, teal);
  type(c, 'SAY HELLO', 30, 73, 11, ivory, 'center', 'sans-serif', 900, 50);
  for (const x of [5, 55]) rect(c, x - 3, 0, 6, 6, '#edd1a1bd');
  poly(c, [50, 86, 60, 76, 60, 86], '#e4ab7c');
}

export function drawNumbers(c) {
  rect(c, 0, 0, 155, 45, ivory);
  rect(c, 2, 2, 151, 41, null, teal, 1.7, 3);
  for (const u of [6, 116]) {
    for (const [i, tint] of [red, orange, gold].entries()) rect(c, u, 12 + i * 7, 33, 6, tint);
  }
  type(c, '328', 78, 25, 40, '#13635c', 'center', 'sans-serif', 900, 73);
}

export function drawNoticeboard(c) {
  rect(c, 0, 0, 196, 124, '#b37853');
  rect(c, 0, 0, 196, 23, '#1a6f67');
  type(c, 'ANGSANA  RC', 98, 11, 17, ivory, 'center', 'sans-serif', 900);
  group(
    c,
    11,
    32,
    () => {
      rect(c, 0, 0, 55, 80, ivory);
      rect(c, 2, 2, 51, 54, '#76cbd1');
      path(c, 'M28 4Q54 46 28 52Q1 46 28 4', '#217fa4');
      path(c, 'M20 32Q15 40 24 44', null, ivory, 3);
      type(c, 'SAVE', 28, 61, 10, '#235083');
      type(c, 'WATER', 28, 72, 12, '#235083');
    },
    1,
    1,
    -0.056,
  );
  group(
    c,
    77,
    28,
    () => {
      rect(c, 0, 0, 64, 84, '#22437c');
      oval(c, 46, 27, 15, 15, gold);
      for (const u of [12, 21, 30]) {
        const y = u * 1.3;
        stroke(c, gold, 1.4, u, 0, u, y + 15);
        oval(c, u, y, 7, 9, red, gold, 1);
      }
      type(c, 'LANTERN', 32, 60, 12, ivory);
      type(c, 'WALK', 32, 73, 13, gold);
    },
    1,
    1,
    0.04,
  );
  for (const y of [32, 68]) {
    rect(c, 146, y, 43, 32, y === 32 ? ivory : '#f7bd4b');
    for (let j = 0; j < 3; j++) rect(c, 153, y + 7 + j * 7, j === 2 ? 15 : 27, 3, '#ae6851');
  }
  for (const u of [39, 104, 166]) oval(c, u, 33, 2.6, 2.6, red);
}

export function courtesyPoster(m, kit, root) {
  m.box('#c49068', 0, 104, 37.5, 61, 87, 1);
  const poster = paint(kit, root, 0, 105, 38.6, 60, 86, drawCourtesy);
  poster.rotation.z = 0.037;
}

export function liftLobby(m, kit, parent, x) {
  // Large enamel numbers sit proud of the beam. From the void deck the
  // flowerpots and deep eaves would otherwise hide the address.
  m.box('#914f39', x, 231, 154, 157, 46, 7);
  paint(kit, parent, x, 231, 158, 155, 45, drawNumbers);

  // Sun-through breeze blocks between the lift and the letterboxes.
  const vent = x + 257;
  m.box('#cf8865', vent, 33, 4, 126, 66, 16);
  m.box('#ffcc96', vent, 66, 6, 130, 5, 21);
  for (let j = 0; j <= 5; j++) {
    m.box(ivory, vent, 68 + j * 26, 2, 120, 5.6, 17);
    for (let i = 0; i <= 4; i++) {
      const u = vent - 59 + i * 29.5;
      if (j < 5) m.box(ivory, u, 81 + j * 26, 2, 4.5, 25, 16);
      if (i < 4 && j < 5) m.box('#ffddaf', u + 15, 81 + j * 26, 4, 15, 15, 14, [0, 0, Math.PI / 4]);
    }
  }

  // The Residents’ Committee pins handbills on cork.
  m.box(teal, 1464, 105, -2, 206, 138, 18);
  m.box('#d0952a', 1464, 174, -1, 212, 7, 30);
  paint(kit, parent, 1464, 107, 8, 196, 124, drawNoticeboard);
}

// Printed enamel fascia with a painted pictogram. One surface per stall
// replaces the plain nameboard and stays legible when the phones pull back.
export function awning(kit, root, kind, title, tint, y, z, w) {
  const colour = {
    stall: '#8b3626',
    fruit: '#187656',
    fishmonger: '#185578',
    flowers: '#933e62',
    kueh: '#994949',
    shed: '#1c6045',
  }[kind];
  // Leave the nearest end of the awning clear of the shade trees.
  const x = kind === 'kueh' ? 22 : kind === 'shed' ? -25 : 0;
  if (x) w -= 22;
  paint(kit, root, x, y, z, w, 56, (c) => {
    rect(c, 0, 0, w, 56, ivory);
    rect(c, 2, 2, w - 4, 52, null, colour, 2.7, 4);
    for (const y of [8, 48]) rect(c, 55, y, w - 64, 1.5, tint);
    oval(c, 28, 28, 20, 20, colour);
    group(c, 28, 28, () => {
      if (kind === 'stall') {
        oval(c, 0, 10, 13, 2.4, ivory);
        oval(c, 8, -1, 5, 4, null, ivory, 2.5);
        path(c, 'M-11 -6H8Q8 8 -1 8Q-11 8 -11 -6', ivory);
        for (const x of [-4, 2]) stroke(c, gold, 1.8, x, -9, x + 1, -11, x - 1, -14);
      } else if (kind === 'fishmonger') {
        path(c, 'M-15 0Q-5 -15 6 -3L15 -9L15 9L6 3Q-7 14 -15 0', ivory);
        oval(c, -7, -1, 1.8, 1.8, colour);
        path(c, 'M-3 -5Q2 0 -3 5', null, tint, 1.8);
      } else if (kind === 'fruit') {
        oval(c, -3, 3, 10, 10, gold);
        oval(c, 6, 5, 7, 8, orange);
        oval(c, 4, -9, 8, 3, ivory, null, 0, -0.6);
        stroke(c, ivory, 2, -10, 3, -9, 0, -7, -2);
      } else if (kind === 'flowers') {
        for (let i = 0; i < 5; i++) group(c, 0, 0, () => oval(c, 0, -8, 5, 7, ivory), 1, 1, i * 1.257);
        oval(c, 0, 0, 5, 5, gold);
      } else if (kind === 'kueh') {
        for (let j = 0; j < 5; j++) rect(c, -11, j * 4 - 8, 22, 4.3, [tint, ivory, gold, ivory, '#51b498'][j]);
      } else {
        path(c, 'M0 8Q-15 5 -14 -8Q0 -6 0 8M1 4Q0 -11 13 -13Q13 -1 1 4', ivory);
        stroke(c, gold, 2.5, 0, 12, 0, 1);
      }
    });
    const stamp = kind === 'stall' ? 62 : 0;
    type(c, title, (w + 46 - stamp) / 2, 29, 32, colour, 'center', 'Georgia, serif', 900, w - 68 - stamp);
    if (stamp) {
      // 咖啡, drawn into the enamel as strokes so the offline edition needs
      // no installed Chinese typeface.
      group(c, w - 71, 14, () => {
        rect(c, 0, 0, 62, 29, red, null, 0, 2);
        for (const x of [4, 33]) rect(c, x, 7, 5, 15, null, ivory, 2);
        path(c, 'M12 8H19L18 23Q18 26 14 24M15 4Q15 20 10 25M22 6V24M22 7H28V24M22 22H28', null, ivory, 2);
        path(c, 'M47 4V25M51 4V25M41 8H47M42 14H47M40 21L47 20M51 8H58M51 14H57M51 20H59', null, ivory, 2.2);
      });
    }
  });
}

export function kopi(m, d) {
  // A kopi sock and long-spouted pot, alongside condensed milk tins.
  const steel = '#b6bcb7',
    blue = '#446873';
  m.post(steel, -45, 84, d - 9, 17, 39, 12);
  m.post(blue, -45, 69, d - 9, 17.3, 4, 17.3, 12);
  m.post(blue, -45, 103, d - 9, 14, 4);
  m.post(ivory, -45, 105, d - 9, 11, 7, 13);
  m.post('#683824', -45, 109, d - 9, 10, 2);
  m.tube(steel, [-39, 106, d - 9], [-19, 127, d - 9], 1.6);
  m.tube('#ab5634', [-25, 121, d - 9], [-16, 131, d - 9], 3);
  m.line(
    steel,
    [
      [-35, 77, d - 9],
      [-19, 83, d - 9],
      [-12, 99, d - 9],
      [-3, 105, d - 9],
    ],
    4,
  );
  m.line(
    blue,
    [
      [-57, 98, d - 9],
      [-68, 99, d - 9],
      [-70, 83, d - 9],
      [-60, 78, d - 9],
    ],
    3.5,
  );
  for (let i = 0; i < 5; i++) {
    const x = i < 3 ? 119 + 23 * i : 130 + 23 * (i - 3),
      y = i < 3 ? 86 : 116;
    m.post('#d3c69e', x, y, -d + 36, 10, 30, 10, 8);
    m.post(i > 2 ? red : teal, x, y, -d + 36, 10.5, 21, 10.5, 8);
    m.box(ivory, x, y, -d + 46, 12, 8, 1);
  }
  m.box(teal, 0, 30, d + 16, 390, 42, 3);
  for (let i = -6; i < 7; i++) {
    const u = i * 30;
    m.box('#409a84', u, 30, d + 18, 27, 31, 2);
    m.box(ivory, u, 30, d + 19, 16, 16, 2, [0, 0, Math.PI / 4]);
    m.box(i % 2 ? '#ed8a4b' : teal, u, 30, d + 20, 10, 10, 2, [0, 0, Math.PI / 4]);
  }
}

export function kueh(m, d) {
  // Kueh lapis, kueh salat and ang ku kueh on banana leaves.
  for (let i = -2; i <= 2; i++) {
    const x = i * 62;
    m.box('#296649', x, 67, d - 4, 57, 3, 46);
    for (const f of [-1, 1]) {
      if (i % 2 === 0) {
        const layers = i === 0 ? ['#ebe0bd', '#8abe42'] : ['#fac1a7', '#fff5c4', '#71b551', ivory, '#ec695d'];
        const dy = 24 / layers.length;
        for (const [j, hue] of layers.entries()) m.box(hue, x + f * 13, 69 + dy * (j + 0.5), d - 3, 23, dy, 34);
      } else {
        for (const r of [-9, 10]) {
          const u = x + f * 12;
          m.gem('#f04423', u, 74, d + r - 6, 12, 8, 11);
          m.gem('#ff8851', u, 79, d + r - 6, 7, 3, 6);
        }
      }
    }
  }
}

export function seafood(m, d) {
  // Slivers of ice, pomfret, and the old mechanical dial scale.
  m.box('#a4cfe7', -30, 67, d - 4, 323, 5, 45);
  for (let i = 0; i < 6; i++) {
    const x = i * 52 - 165;
    m.gem('#d8ffff', x, 70, d - 11, 23, 9, 16);
    m.oval(i % 2 ? '#72bacd' : '#78aaba', x, 77, d, 20, 8, 11, [0, 0.34, 0]);
    m.gem('#246a80', x + 19, 78, d - 6, 8, 6, 12);
    m.gem(soot, x - 12, 81, d + 10, 2.7, 2.7, 2.7);
  }
  m.box('#377968', 163, 70, d, 44, 11, 36);
  m.post(teal, 163, 95, d, 14, 43, 9);
  m.tube('#286355', [163, 93, d - 8], [163, 93, d + 12], 19);
  m.tube(ivory, [163, 93, d + 12], [163, 93, d + 15], 16);
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.7;
    m.box(soot, 163 + Math.sin(a) * 13, 93 + Math.cos(a) * 13, d + 15, 1.5, 4, 1.5, [0, 0, -a]);
  }
  m.tube(red, [163, 93, d + 16], [158, 103, d + 16], 2, 1);
  m.post('#c3cfca', 163, 118, d, 12, 7, 28);
  m.post('#859ca0', 163, 122, d, 24, 1);
}

export function nursery(m, d) {
  for (const x of [-122, -69, 95, 143]) {
    m.post('#ce693e', x, 76, d, 13, 24, 19, 9);
    m.post('#ec8953', x, 88, d, 20, 6, 20, 9);
    m.post('#683829', x, 91, d, 17, 2, 17, 9);
    for (let j = -1; j < 2; j++)
      m.gem(j ? '#58903a' : '#8ebb31', x + 8 * j, 104 - Math.abs(j) * 5, d - 4, 6, 18, 7, [0, 0, -j * 0.86]);
  }
  // A sun hat rests between the pots.
  m.post('#f8bd67', 5, 70, d - 2, 41, 6, 37, 16);
  m.post('#db9741', 5, 80, d - 2, 24, 17, 16, 12);
  m.post(teal, 5, 76, d - 2, 24, 6, 22, 12);
}

export const mosaic = {
  glaze: { f: '#ff8d32', r: '#da4726', p: '#f4846c', i: soot, w: ivory, t: teal, b: gold },
  half: [
    'ff     ',
    'fff    ',
    'fprf   ',
    'fppffrf',
    'fffrrfr',
    'ffffffr',
    'ffiiiff',
    'ffiwiff',
    'ffiiiff',
    'ffffwww',
    'iiwwwii',
    'pwwwiwi',
    'iiwwwww',
    ' ffffff',
    ' ttttbb',
    '  tttbb',
    '  fffrf',
    '  fffff',
  ],
};

// A cat playground built from glazed mosaic. Model each tile in the same
// batch as the slide, so the camera can cut away only the part over a cat.
export function mosaicCat(m) {
  const { glaze, half } = mosaic;
  for (const [j, row] of half.entries()) {
    const y = 126.5 - j * 7;
    const inner = (7 - row.trimEnd().length) * 6;
    const outer = (6 - row.search(/\S/)) * 6;
    if (inner) {
      for (const s of [-1, 1]) m.box(ivory, 66 + (s * (inner + outer)) / 2, y, 37, outer - inner + 6, 7, 17);
    } else m.box(ivory, 66, y, 37, outer * 2 + 6, 7, 17);
    for (let i = 0; i < row.length; i++) {
      if (row[i] === ' ') continue;
      for (const s of i === 6 ? [1] : [-1, 1]) {
        const x = 66 + s * (6 - i) * 6;
        m.patch(glaze[row[i]], [
          [
            [x - 2.75, y - 3.2, 46.5],
            [x + 2.75, y - 3.2, 46.5],
          ],
          [
            [x - 2.75, y + 3.2, 46.5],
            [x + 2.75, y + 3.2, 46.5],
          ],
        ]);
      }
    }
  }
}

export function mail(m, d) {
  const lip = d * 0.31;
  for (const [i, j, shade] of [
    [-3, 1, ivory],
    [-1, 3, '#fff4dc'],
    [2, 2, gold],
  ]) {
    m.box(shade, i * 29, 16 + j * 22, lip + 4, 17, 12, 1.2, [-0.28, 0, -0.14]);
    m.box(teal, i * 29 - 3, 15 + j * 22, lip + 5, 7, 1.5, 1.4, [-0.28, 0, -0.14]);
  }
}

export function bamboo(m, x) {
  // A pair of bamboo poles projects from its sockets. The striped sheets
  // wrap over the top edge, with a second, shorter fold on the far side.
  for (const [i, hue] of ['#53b9ae', '#fad268'].entries()) {
    const u = x - 78 + 93 * i;
    m.tube('#a35538', [u, 352, 113], [u + 92, 366, 278], 4.3);
    for (let j = 0; j < 4; j++) {
      const t = 0.15 + 0.25 * j;
      m.tube('#ffbe65', [u + 92 * t, 352 + 14 * t, 113 + 165 * t], [u + 92 * t + 2, 353 + 14 * t, 117 + 165 * t], 5);
    }
    const pose = [-0.09, 0.51, 0];
    m.box(hue, u + 55, 315, 206, 6, 96, 120, pose);
    m.box(hue, u + 48, 337, 210, 5, 50, 120, pose);
    for (const v of [282, 289]) m.box(ivory, u + 51.8, v, 208 + (315 - v) * 0.09, 2, 3.7, 119, pose);
    for (const t of [0.34, 0.79]) m.box(red, u + 92 * t, 354 + 14 * t, 113 + 165 * t, 13, 13, 6, pose);
  }
}

export function fruitPrice(m, kit, root, w, price) {
  const x = w * 0.21;
  m.box('#8f6039', x, 89, -12, 4, 50, 4);
  const card = paint(
    kit,
    root,
    x,
    106,
    -8,
    60,
    34,
    (c) => {
      rect(c, 0, 0, 60, 34, '#ffdc64');
      rect(c, 2, 2, 56, 30, null, '#d85826', 1.5);
      group(
        c,
        30,
        17,
        () => {
          c.transform(1, 0, -0.22, 1, 0, 0);
          type(c, price, -1, 1, 28, '#a93524', 'center', 'sans-serif', 900, 45);
        },
        1,
        1,
        -0.065,
      );
    },
    -0.48,
  );
  card.rotation.z = 0.13;
}

export function durian(m, x, z) {
  m.gem('#89a138', x, 79, z, 19, 20, 20);
  for (let i = 0; i < 13; i++) {
    const a = (i * Math.PI) / 7,
      y = i < 8 ? 80 : 89,
      r = i < 8 ? 15 : 9;
    m.gem(i % 3 ? '#c1c73b' : '#788e2f', x + r * Math.cos(a), y, z + r * Math.sin(a), 6, 10, 6, [0, a, 0.33]);
  }
  m.tube('#835a2c', [x, 94, z], [x + 7, 107, z + 2], 3);
}

// Sports day bunting dips between gate posts. A fold down the middle of
// each pennant catches the sun from a different angle.
export function pennants(m, w, d) {
  const front = d / 2 + 3;
  const sag = (x) => 130 - 34 * Math.cos((Math.PI * x) / w);
  const row = [];
  for (let i = 0; i <= 16; i++) {
    const x = w * (i / 16 - 0.5);
    row.push([x, sag(x), front]);
    if (i === 16) break;
    const u = x + w / 32;
    m.patch([red, '#3eb3a9', ivory, gold][i % 4], [
      [
        [u - 4, sag(u) - 29, front + 8],
        [u - 3, sag(u) - 29, front + 8],
        [u - 2, sag(u) - 29, front + 8],
      ],
      [
        [u - 19, sag(u - 19), front],
        [u, sag(u), front + 5],
        [u + 19, sag(u + 19), front],
      ],
    ]);
  }
  m.line('#e6c894', row, 1.8, 16);
}

export function gourds(m) {
  for (const [i, u] of [-102, -51, 22, 80, 109].entries()) {
    const height = i % 2 ? 109 : 128;
    m.tube('#40733c', [u - 10, 164, 39], [u, height, 53], 2.3);
    m.gem('#3b8c4c', u, height - 10, 54, 9, 19, 9);
    m.gem('#90ab34', u, height - 17, 55, 13, 18, 13);
    m.gem('#b5c64a', u, height - 1, 55, 9, 15, 9);
    for (let j = 0; j < 5; j++) {
      const a = i + (j * Math.PI * 2) / 5;
      m.gem('#ffbd21', u + Math.cos(a) * 9, 170 + Math.sin(a) * 7, 71, 9, 8, 5);
    }
    m.gem(ivory, u, 170, 76, 5, 5, 3);
  }
}

export function lifebuoy(m) {
  m.hoop('#ff531e', 0, 47, 17, 23, 7);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2);
    m.box(ivory, 23 * Math.cos(a), 47 + 23 * Math.sin(a), 17, 14, 11, 14, [0, 0, a]);
  }
}

export function otterNotice(kit, root) {
  paint(kit, root, 0, 106, 8.5, 137, 57, (c) => {
    rect(c, 0, 0, 137, 57, '#195c73');
    rect(c, 2, 2, 133, 53, null, '#ffecc3', 2, 3);
    for (const x of [15, 45]) oval(c, x, 17, 6, 6, '#d6814b');
    oval(c, 30, 25, 19, 17, '#bc6e3e');
    oval(c, 30, 31, 16, 11, ivory);
    for (const x of [23, 37]) oval(c, x, 23, 2, 3, soot);
    oval(c, 30, 28, 4, 2.5, soot);
    path(c, 'M10 41Q18 46 25 41T39 41T53 41', null, '#65dede', 3);
    type(c, 'OTTERS', 91, 21, 21, ivory, 'center', 'sans-serif', 900, 73);
    type(c, 'Give us space', 91, 39, 11, ivory, 'center', 'sans-serif', 700, 73);
  });
}

export function curtains(m) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (220 + i * 14);
      m.box(i % 2 ? '#a12434' : '#b73342', x, 122, -24 - i * 3, 17, 110, 13, [0, 0, s * 0.16]);
      m.box(gold, x - s * 6, 88, -15 - i * 3, 17, 6, 8);
    }
  }
  for (let i = -4; i <= 4; i++) {
    m.oval('#ffa933', i * 62, 168, 22, 35, 19, 8);
    m.oval('#bd1c36', i * 62, 172, 23, 35, 19, 8);
  }
  for (const y of [6, 58]) m.box(gold, 0, y, 70, 556, 4, 4);
}

export function clock(m, x) {
  // The school clock hangs over the gate at twenty to four.
  m.tube('#254873', [x, 348, 140], [x, 348, 160], 47, 47, 22);
  m.tube(ivory, [x, 348, 160], [x, 348, 163], 41, 41, 22);
  for (let i = 0; i < 12; i++) {
    const a = i * (Math.PI / 6);
    m.box(soot, x + 34 * Math.sin(a), 348 + 34 * Math.cos(a), 164, i % 3 ? 2.5 : 4.5, 7, 2.5, [0, 0, -a]);
  }
  m.tube(soot, [x, 348, 166], [x - 25, 333.5, 166], 2.7);
  m.tube(soot, [x, 348, 166], [x + 18, 341.5, 166], 3.4);
  m.gem(red, x, 348, 168, 6, 6, 4);
}

// As lanterns are lit downstairs the neighbours start switching on their
// lights. Bake panels in order so dusk only changes one draw range per block.
export function eveningWindows(kit, parent, block, width) {
  const lights = kit.batch(parent, block * width, 0, 0);
  const thresholds = [183, 423, 620];
  const counts = [];
  let indices = 0;
  for (let phase = 0; phase < thresholds.length; phase++) {
    for (let floor = 0; floor < 5; floor++) {
      for (let flat = 0; flat < 6; flat++) {
        const unit = flat * 7 + floor * 3 + block * 5;
        if (unit % 4 !== phase) continue;
        const centre = ((flat + 0.5) * width) / 6;
        const upper = floor > 0;
        const y = upper ? 574 + (floor - 1) * 223 : 365;
        const z = upper ? -61.5 : -43.5;
        const h = upper ? 58 : 49;
        const w = upper ? 27 : 37;
        const panes = upper ? 4 : 3;
        const tone = ['#ffb253', '#ffc779', '#ffe199'][(unit + floor) % 3];
        for (let i = 0; i < panes; i++) {
          const x = centre + (i - (panes - 1) / 2) * (upper ? 61 : 83);
          // Draw the open panes just under the window bars.
          lights.patch(i === 0 && unit % 3 === 0 ? '#d98046' : tone, [
            [
              [x - w, y - h, z],
              [x + w, y - h, z],
            ],
            [
              [x - w, y + h, z],
              [x + w, y + h, z],
            ],
          ]);
          indices += 6;
        }
      }
    }
    counts.push(indices);
  }
  const panes = lights.mesh({ cast: false, receive: false, unlit: true });
  parent.userData.updateWindows = (dusk) => {
    panes.visible = dusk >= thresholds[0];
    if (panes.visible)
      panes.geometry.setDrawRange(0, counts[dusk >= thresholds[2] ? 2 : dusk >= thresholds[1] ? 1 : 0]);
  };
  panes.visible = false;
}

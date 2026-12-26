// Matching lintels, three blocks across each top. The gold doorway belongs to the present.
import { INK, IVORY, GOLD, box, mask, patch, g, cut, tone, dot, edge, ink, panel, place, light, rng, vignette } from '../print.mjs';
import { blocks } from '../workshop.mjs';
import { palms } from '../anatomy.mjs';

function door(x, morning) {
  const wall = box(-2, -6, 422, 360);
  const field = box(110, 63, 201, 282);
  const sand = morning ? '#ffe09d' : '#ad6331';
  return place(morning ? 'the new door' : 'the first door', x, 0, [
    tone(wall, [203, 171, 290], morning ? '#ffc864' : '#614430', morning ? '#833206' : '#0b1429'),
    blocks(0, -10, 420, 361, { row: 43, color: morning ? '#48181a' : '#050a17' }),
    tone('110,339 311,339 399,474 16,474', [203, 334, 213, 461], morning ? '#ffb935' : '#cf7021', '#331c1a'),
    patch(75, 33, 271, 311, '#211625'),
    tone(field, [206, 226, 183], morning ? '#fff8d8' : '#f69316', morning ? '#ffd165' : '#50230d'),
    light(208, morning ? 216 : 174, 206, morning ? IVORY : GOLD, .41),
    ...[0, 1, 2].map(i => tone(box(76 + i * 90, 34, 89, 35), [134, 34, 195, 69],
      morning ? '#ffefca' : '#ecc389', morning ? '#ffe09d' : '#c4813e')),
    ...[76, 312].map(u => g('doorpost', Array.from({ length: 5 }, (_, i) => [
      tone(box(u, 70 + i * 55, 33, 54), [0, 54, 0, 345],
        morning ? '#fff4d5' : '#fac474', sand, morning ? '#db8a26' : '#75402c'),
      edge(`M${u} ${70 + i * 55}h33`, IVORY, 1, .71),
    ]))),
    edge('111,344 311,344', IVORY, 3),
    edge('110,342 110,69 311,69 311,342', GOLD, 2.5),
    light(224, 331, 166, '#ffbd4b', .38),
  ]);
}

const fleece = 'M-62 3Q-67 -12 -49 -23L-44 -27L-32 -29L-16 -26L13 -27L27 -31L42 -43L54 -49L68 -25L65 -2L58 20L48 33L24 39L-13 37L-26 39L-44 36L-55 27Z';
function lamb() {
  const rand = rng(91);
  return place('Passover lamb', 205, 241, [
    cut('-61,103 -27,98 54,100 116,136 55,130 9,118', INK, .91),
    ...[[-43, true], [29, true], [-56, false], [42, false]].map(([x, back], i) =>
      place('leg', x, back ? -4 : 0, [
        cut('2,12 24,7 23,31 4,65 2,94 7,101 -3,102 -8,95 -10,58 -5,30', back ? '#8e4b21' : '#f5c376'),
        cut('16,14 22,26 5,64 0,74 -4,92 -5,62', '#71331c', .71),
        cut('-8,93 3,94 8,99 9,103 -3,103', '#311e1e'),
        edge('-9,82 -10,57 1,37', IVORY, back ? 1.2 : 2.5),
      ], .85, [1, 4, -4, 0][i], 1)),
    tone(fleece, [-11, -23, 14, 42], '#ffefc4', '#ecb261', '#a85d2a'),
    cut('M-53 -11Q-71 -4 -70 25L-75 33L-65 29L-59 17L-52 10Z', '#fce1a9'),
    ...Array.from({ length: 4 }, (_, band) => Array.from({ length: 12 }, (_, i) => {
      const x = -49 + i * 8.8 + rand() * 4;
      const y = -22 + band * 12.1 + rand() * 7 - Math.sin(i / 10 * Math.PI) * 4;
      return place('tuft', x, y, [
        cut('M-4 3Q-5 -8 6 -6Q1 1 3 7L0 5L-3 12L-6 6Z',
          [IVORY, '#ffe7ab', '#fdd08a', '#f0b766'][band], rand() * .52 + .46),
        cut('1,0 3,6 -2,11', '#a3622e', .43),
      ], .74 + rand() * .54, 8 + rand() * 30);
    })),
    edge('M-64 3Q-56 -30 -38 -28L-16 -26L13 -27Q30 -26 50 -47', IVORY, 3.4),
    ink([
      ['#9d582d', '40,-16 45,-36 68,-21 65,-4 56,14 45,18'],
      ['#ffe2a2', '32,-26 44,-13 48,10 53,13 54,21 47,26 43,15'],
      ['#ffde97', '56,-46 41,-52 24,-49 31,-43 47,-40'],
      ['#973f1c', '46,-48 29,-49 35,-45 48,-42'],
      ['#fbc169', '72,-47 83,-52 97,-49 89,-43 76,-39'],
      ['#8e3c20', '77,-45 91,-49 86,-45 77,-42'],
    ]),
    tone('M41 -47Q54 -62 76 -50L80 -42L73 -12Q66 -5 57 -10L46 -25Z', [45, -41, 79, -22], '#ffefbf', '#edbb74', '#bc7538'),
    ink([
      [IVORY, '56,-50 78,-48 73,-38 68,-33 70,-20 62,-17 58,-36 50,-38'],
      ['#bb7135', '41,-45 55,-33 58,-25 51,-28 45,-27'],
      ['#5b2a1c', '59,-19 64,-18 69,-20 67,-16 65,-15'],
    ]),
    dot(53, -33, 2.3, 2.8, INK), dot(73, -35, 1.7, 2.3, INK),
    dot(52, -34, .85, .85, IVORY),
    edge('59,-14 64,-13 68,-15', '#73361a', 1.4),
    edge('M44 -48Q57 -58 76 -50M25 -49L39 -51M78 -48L89 -51L97 -49', IVORY, 2.4),
  ], 1.02);
}

export default panel([
  door(0, false), door(418, true), lamb(), mask('under the lintel', box(529, 69, 200, 284), palms(621, 156, .433, 76)),
  vignette(311, .97),
  edge('417,0 417,472', INK, 4), edge('419,0 419,472', IVORY, 1.8),
]);

/** Profiles in the street, on the road and in the house. The bridge of
 * the nose faces left. The same scarf follows Tirzah into the alley. */
import { g, edge, cut, ink, tone, dot, place, GOLD, INK, IVORY, rng } from './print.mjs';

const woman = 'M23 1Q10 8 10 22L12 29L1 45Q1 48 8 49L8 53L5 57L8 60L8 63L12 65Q9 73 15 76L35 74L48 89L83 76L59 55Q76 35 67 15Q49 -7 23 1Z';
const man = 'M20 1Q10 7 10 20L11 26L1 43Q-1 48 10 48L9 52L6 57L10 62L13 71L34 76L44 90L81 76L60 56Q80 43 71 14Q46 -11 20 1Z';
function face({ male, beard, tired, pale }) {
  const hair = pale ? '#d9a665' : '#21141c';
  return g('profile', [
    tone(male ? man : woman, [6, 20, 54, 56], '#f2a454', '#c96a34', '#8a3b22', '#48211f'),
    ink([
      ['#77331e', '34,74 50,56 58,58 45,77 45,87'],
      ['#bf5a2a', '44,84 54,55 65,60 78,76 55,77'],
      ['#672618', '11,21 32,24 25,30 14,37 17,29 11,26'],
      ['#ed9851', '9,47 11,40 18,38 16,44 18,49 13,47'],
      ['#fbaf57', '10,19 13,7 23,6 27,17 13,16'],
      ['#b34e27', '14,49 18,39 40,29 45,45 33,56 24,65 18,59'],
      ['#e59250', '16,38 24,32 34,31 25,37 19,43'],
      ['#72301d', '13,69 26,66 45,54 50,45 51,55 37,67 17,75'],
      ['#4a1716', '2,46 12,44 15,48 9,47 7,50'],
      ['#fcb46a', '7,42 9,45 14,44 9,43'],
    ]),
    edge('M9 48Q17 52 13 44', '#70311c', 1.5),
    cut(tired ? '10,16 17,21 34,18 22,23 10,21' : '10,18 20,14 35,19 20,18 12,22', '#2c1517'),
    tired ? [
      edge('11,25 19,30 29,26', '#24141b', 2.8),
      edge('14,31 22,34 32,29', '#70251a', 1.1),
    ] : g('eye', [
      cut('12,24 29,27 17,32', '#ffc578'),
      dot(17.5, 28, 3.4, 3.3, '#1d1017'),
      cut('M11 23L20 23L31 27L21 26L16 27L15 31Z', '#211019'),
      dot(16, 27.1, .87, .95, IVORY),
      edge('16,32 23,30', '#3b1819', 1.15),
    ]),
    cut('M6 56L11 54L19 59L10 58L7 60Z', '#541719'),
    cut('M7 60L18 59L14 62L10 63Z', '#da733c'),
    edge('M6 58L10 58L18 59', '#260e17', 1.2),
    dot(57, 40, 8.8, 11.5, '#76301e'), dot(57, 40, 6.2, 8.2, '#b55728'),
    edge('M53 39Q57 30 61 39L57 45', '#692119', 1.9),
    edge('M14 10L10 20L11 27L1 45L3 47L7 48M7 53L5 57L8 60M10 67Q10 75 15 76', '#ffdc8e', 1.95),
    beard ? g('beard', [
      cut('M9 49Q22 46 29 54L44 43L46 27L50 40L57 56L55 67L49 65L44 73L42 69L34 80L18 85L7 81L4 64L13 58L6 55Z', hair),
      cut('M5 51Q11 45 24 50L33 57L16 53L3 57Z', hair),
      cut('7,57 12,55 23,58 14,59 8,61', '#884026'),
      cut('6,66 14,72 29,63 28,72 48,52 41,70 17,84 10,80', pale ? '#fff0c4' : INK),
      edge('M6 57L5 66Q7 78 14 82M3 53Q8 48 16 50', pale ? IVORY : GOLD, 1.4),
    ]) : '',
  ]);
}

function curls(seed, grey, short) {
  const r = rng(seed);
  const dark = grey ? '#a46846' : '#181321';
  return g('curls', [
    cut('M9 9Q19 -19 51 -11Q88 -8 80 25L73 48L80 59L55 54L61 31L53 37L41 24L39 12L25 10Z', dark),
    ...Array.from({ length: 20 }, (_, i) => {
      const a = 3.52 + (i / 20) * 3.72;
      const x = 45 + 32 * Math.cos(a) + r() * 3, y = 22 + 29 * Math.sin(a) + r() * 5;
      return [
        dot(x, y, 8, 9, dark),
        edge(`M${x - 6} ${y}q-1 -7 7 -7`, grey ? IVORY : '#553128', 2.3),
      ];
    }),
    ...[11, 27, 47, 59].map((x, i) => edge(`M${x} ${3 - i}q8 -9 15 5`, grey ? '#ffe5ad' : '#673e31', 2.8)),
    cut('M23 8Q45 -1 50 27Q46 43 59 51L51 50Q41 45 43 31L36 21Z', dark),
    short ? '' : cut('M73 25Q91 46 74 50L90 66L78 62L83 72Q65 63 58 52L67 40Z', dark),
    edge('M7 12Q13 2 23 0L27 -6L41 -12L62 -10L75 -2', '#ffc35d', 3),
  ]);
}

function veil(red, long) {
  const lit = red ? '#e34029' : '#ffdfaa';
  const mid = red ? '#9e1c20' : '#d18a53';
  const low = red ? '#511123' : '#96512b';
  const deep = red ? '#260f1c' : '#3c231e';
  return g('head covering', [
    cut('M14 -2Q36 -27 79 -20Q103 -14 133 11L121 87L72 80L52 51L65 38Q38 31 14 -2Z', deep),
    cut('M17 2Q35 2 43 24Q43 35 52 41L56 32L74 20L42 -3Z', '#1d1522'),
    edge('M17 0Q26 16 39 18Q45 19 44 33C45 48 57 39 56 54', '#25141b', 1.65),
    cut('M15 3Q10 9 10 19C-1 28 7 39 -11 51Q-2 47 1 37L7 30Q8 15 15 12Z', '#29151b'),
    tone(long
      ? 'M12 4Q58 -45 125 -3Q144 12 167 9L198 1L190 80Q141 70 112 55L70 32L31 4L18 1Z'
      : 'M11 5Q25 -24 61 -17Q94 -8 112 24L134 68L112 93L71 51L32 10L17 2Z',
    [42, -19, 103, 65], lit, mid, low, deep),
    ink([
      [lit, '15,-1 27,-11 53,-17 85,-12 65,-13 45,-9 80,11 106,34 72,18 53,7 29,-3 18,2'],
      [mid, '29,-4 47,-10 79,11 92,20 75,17'],
      [low, '50,-10 73,-9 96,-2 117,17 125,29 104,17 71,4'],
      [lit, '20,0 36,1 79,28 102,46 123,56 110,56 73,34 40,14'],
    ]),
    long ? [
      cut('M66 -1Q112 24 137 15Q164 5 197 0L197 14L178 17L154 16L132 24L105 20Z', lit),
      cut('M76 6L121 15L153 12L188 1L157 13L132 22L106 19Z', mid),
      cut('M94 23Q131 30 183 26L192 68L130 42Z', mid),
      cut('102,26 134,30 159,39 192,43 192,59 160,51', lit),
      cut('90,48 159,72 187,69 186,115 160,97 131,92 108,79 89,70', mid),
      cut('88,49 132,65 177,74 151,75 136,71 150,88 114,70', lit),
      edge('M57 29Q88 36 94 50Q100 65 111 61Q132 51 145 65', '#31171a', 2),
    ] : [
      cut('50,25 60,47 90,108 132,132 102,85', mid),
      cut('61,35 78,53 105,101 132,116 88,99', lit),
      cut('62,47 71,41 81,66 72,57 85,87', low),
    ],
    edge('M10 8Q20 -12 51 -17L72 -15', red ? GOLD : IVORY, 2.6),
  ]);
}

export function profile(x, y, height, { reverse = false, angle = 0, beard = false, grey = false,
  hair = false, hood = false, tired = false, short = false, long = false, band = false, seed = 25 } = {}) {
  const s = height / 85;
  return place(beard ? 'bearded profile' : 'profile in the light', x, y, [
    face({ male: beard, beard, tired, pale: grey }),
    hair ? curls(seed, grey, short) : veil(hood, long),
    band ? [
      cut('M5 8Q23 -2 84 10L83 17Q55 5 6 15Z', IVORY),
      edge('M5 15Q32 4 83 17', '#b67742', 2),
    ] : '',
  ], reverse ? -s : s, angle, s);
}

const cloaks = {
  blue: ['#c1b9a1', '#687486', '#344563', '#202a43', '#10142a'],
  red: ['#fb9246', '#c93727', '#8a1324', '#4a1324', '#210f21'],
  saffron: ['#ffefab', '#eeb13e', '#b85b13', '#6b2b13', '#261520'],
  flax: ['#fff4c9', '#eab66d', '#9d633d', '#543125', '#281620'],
};

function coat(colors, woman, walking) {
  const [lit, high, mid, shade, deep] = colors;
  return [
    cut('M-24 -154L-3 -162L21 -152L36 -94L33 -13L-28 -11Z', '#f5ce91'),
    cut('M12 -106L24 -70L28 -20L33 -12L15 -12Z', '#aa6331'),
    cut('12,-102 14,-14 8,-9 5,-71 -16,-22 -33,-17', '#d88c43'),
    cut('11,-105 18,-78 20,-26 17,-33', IVORY),
    tone('M-48 -29L-39 -121Q-32 -153 -18 -158L6 -165Q23 -163 28 -140L39 -109L10 -81L-21 -18L-47 -12Z',
      [-52, -73, 12, -119], deep, mid, high),
    ink([
      [deep, '-18,-139 19,-148 7,-133 -27,-96 -49,-28 -38,-90'],
      [high, '-45,-96 -20,-145 6,-159 15,-152 -10,-143'],
      [shade, '-39,-107 17,-144 1,-93 -17,-52 -48,-33 -41,-71 -16,-136'],
      [deep, '-37,-52 8,-110 22,-121 11,-75 -7,-54 -19,-22 -38,-11 -14,-50 -27,-41'],
      [mid, '-48,-18 -41,-71 -6,-89 14,-129 28,-148 24,-108 2,-72 -29,-28'],
      [high, '-48,-39 -19,-65 13,-115 3,-87 -13,-60'],
      [lit, '26,-96 31,-82 21,-34 9,-19 16,-64'],
    ]),
    walking ? [
      cut('M-16 -151Q-46 -118 -53 -81L-80 -27L-60 -35L-63 -27L-31 -42L5 -72L24 -117Q-5 -83 -43 -72Z', deep),
      cut('M-15 -146L-35 -87L-57 -64L-81 -33L-60 -48Q-21 -51 12 -103Q-16 -77 -37 -85Z', mid),
      cut('-34,-93 -9,-102 -38,-79 -64,-62', high),
      edge('M-65 -60Q-36 -87 -31 -112L-2 -155', lit, 2.3),
    ] : [
      edge('M-46 -18L-33 -100L-15 -143M-18 -25L10 -94', high, 1.8),
      cut('-42,-17 -31,-19 -13,-53 -28,-18 -6,-18 -16,-12', shade),
    ],
    edge('M-8 -159Q21 -171 27 -142L38 -109L32 -103L34 -17', lit, 3.8),
    woman ? [
      cut('M-34 -143L-29 -165L6 -172L14 -153L-13 -132L-39 -117Z', deep),
      edge('M-36 -128L-19 -132L6 -158', mid, 2.4),
    ] : [],
  ];
}

/** Anchored at the sandals. The colour and the head identify the same friend in
 * multiple pages, independently of what they are carrying. */
export function friend(x, y, s, { name = 'friend', color = 'blue', woman = false, walking = false, angle = 0,
  headAngle = 0, band = false, item = 'raised', front = false } = {}) {
  const colors = cloaks[color];
  const [lit, high, mid, shade, deep] = colors;
  return place(name, x, y, [
    cut('-35,-7 38,-8 -31,37 -177,72 -140,42', INK, .8),
    ...[-1, 1].map(side => place('sandaled foot', walking ? side * 24 : side * 17, 0, [
      cut('M-9 -31H7L8 -8L22 -4Q26 1 23 2L-11 2Z', '#4b231a'),
      cut('M-5 -27H4L6 -11L11 -7L-2 -8Z', '#99613b'),
      edge('M-10 0L20 0L24 -1', '#110f19', 4),
      edge('M-6 -11L11 -7L21 -7', '#ffc160', 1.5),
    ], 1, walking && side < 0 ? -19 : 0)),
    profile(26, -206, 50, { reverse: true, angle: headAngle, hair: !woman, beard: !woman, band, seed: Math.round(x) }),
    coat(colors, woman, walking),
    woman ? [
      tone('M-14 -211Q3 -221 23 -203L4 -205Q-9 -174 -10 -151L-42 -114L-57 -108L-47 -153Z', [-32, -201, -2, -187], '#fff2ba', '#de9750', '#92603a'),
      cut('M4 -206Q-11 -181 -21 -152L-42 -128L-21 -176L-12 -200Z', '#87532f'),
      cut('M20 -206Q-2 -211 -16 -180L-41 -132L-59 -119L-21 -204L-6 -213Z', IVORY),
      edge('M-55 -113Q-24 -134 -18 -158', GOLD, 3),
    ] : '',
    g('sleeve and arm', [
      tone('M10 -145Q15 -155 25 -145L36 -117L50 -128L62 -101L36 -85L16 -99L5 -126Z',
        [37, -133, 5, -100], high, mid, shade),
      cut('9,-135 29,-106 36,-95 59,-104 34,-83 19,-97', deep),
      cut('M31 -119L49 -131L54 -113L33 -99L20 -113Z', mid),
      edge('M16 -152L25 -143L37 -118L49 -128L60 -103', lit, 2.3),
      edge('M46 -124L51 -112L56 -108', high, 2.7),
      item === 'prayer' ? [
        cut('M39 -120L40 -139Q39 -150 46 -149L50 -135L57 -147L60 -143L58 -131L49 -120Z', '#b35c32'),
        edge('M43 -145L48 -131L53 -129L58 -146M39 -118L40 -140', IVORY, 2.2),
        edge('50,-136 48,-123', '#61231e', 1.8),
      ] : [
        cut('M48 -126L60 -132L67 -134Q75 -132 74 -124L69 -118L59 -119L52 -113Z', '#ae5626'),
        edge('M49 -126L64 -133L71 -131L73 -128', IVORY, 2),
        edge('M66 -128L73 -126M67 -125L72 -123', '#642514', 1.6),
      ],
    ]),
    front ? cut('M-35 -52Q-6 -95 12 -130L23 -92L-6 -44Z', shade) : '',
  ], s, angle);
}

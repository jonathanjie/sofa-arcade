/** A common horizon for the watch, the hurried walk and first light. */
import { FRAME, INK, GOLD, IVORY, cut, tone, place, dot, ink, edge, g, light, point, rng } from './print.mjs';

export function night(x, y, radius = 29) {
  const rand = rng(271);
  return g('moon over the garden', [
    tone(FRAME, [0, -50, 0, 340], '#070f20', '#14203a', '#7b4a2e'),
    ...Array.from({ length: 175 }, (_, i) => {
      const u = rand() * 836, v = rand() ** 1.48 * 247;
      return i % 29 ? dot(u, v, .3 + rand() * .83, .9, IVORY, .5 + rand() * .5)
        : place('star', u, v, [cut('0,-3 1,-1 3,0 1,1 0,3 -1,1 -3,0 -1,-1', IVORY)]);
    }),
    light(x, y, radius * 2.45, '#fabd5c', .41),
    tone(`M${x - radius} ${y}a${radius} ${radius} 0 1 1 ${2 * radius} 0a${radius} ${radius} 0 1 1 ${-2 * radius} 0`,
      [x, y - radius, x, y + radius], '#fff4cf', '#ffce80'),
    ...Array.from({ length: 22 }, () => {
      const r = Math.sqrt(rand()) * radius * .8, a = rand() * Math.PI * 2, k = rand() * radius * .19;
      return dot(x + Math.cos(a) * r, y + Math.sin(a) * r, k, k * .85, '#c88649', .1);
    }),
  ]);
}

export function rays(x, y, count, start, end, color, seed = 5, opacity = .8) {
  const random = rng(seed);
  const step = (end - start) / count;
  return g('shafts of light', Array.from({ length: count }, (_, i) => {
    const theta = (start + i * step) * Math.PI / 180;
    const reach = (a, length) => point(x + Math.cos(a) * length, y + Math.sin(a) * length);
    const sweep = (.19 + random() * .45) * step * Math.PI / 180;
    return tone([point(x, y), reach(theta, 1010), reach(theta + sweep, 1010)].join(' '),
      [x, y, 571 + random() * 327], [0, color, opacity], [.38, color, random() * opacity], [1, color, 0]);
  }));
}

export function olive(x, y, s = 1, turn = 0, lit = false, sy = s) {
  const bough = lit ? '#67462b' : '#080f1b';
  const shade = lit ? '#2b2a25' : '#080e19';
  return place('olive bough', x, y, [
    cut('-3,-6 20,-4 72,5 136,26 189,40 136,30 62,9 24,4 -5,3', bough),
    edge('17,-2 82,10 116,20 170,37', lit ? GOLD : '#524233', 1.7),
    ...[[12, 1, 107, 56], [19, 0, 57, 61], [37, 3, -37, 68], [48, 7, 70, 71], [69, 8, -19, 73],
      [86, 15, 118, 77], [100, 18, 42, 72], [120, 23, -30, 54], [136, 28, 57, 50], [157, 34, 17, 67], [159, 34, -16, 52]]
      .map(([u, v, angle, len], i) => place('olive leaf', u, v, [
        tone('M0 0Q26 -24 65 -3Q36 16 0 0Z', [12, 7, 34, -8], shade, lit ? '#725831' : '#111624', lit ? GOLD : '#343144'),
        cut('M0 0Q17 -3 65 -3Q36 16 0 0Z', shade),
        edge('M3 0Q22 -18 63 -3', lit || i % 3 === 2 ? '#ffc567' : '#34455c', 1.5, lit ? .96 : .62),
      ], len / 65, angle)),
    ...[[50, 22], [124, 34], [21, 12]].map(([u, v]) => [
      dot(u, v, 5, 7, shade), edge(`M${u - 3} ${v - 3}l3 -3`, GOLD, 1.6, lit ? .9 : .3),
    ]),
  ], s, turn, sy);
}

export function scrub(x, y, size, sun = false) {
  const random = rng(Math.round(x + y));
  return place('dry grass', x, y, Array.from({ length: 15 }, (_, i) => {
    const theta = 3.49 + random() * 2.52;
    const dx = Math.cos(theta) * 38, dy = -8 + Math.sin(theta) * (12 + random() * 45);
    return [
      cut(`M0 1Q${dx * .38 - 4} ${dy * .62} ${point(dx, dy)}Q${dx * .5} ${dy * .75} 4 0Z`, i % 4 ? '#161826' : '#34222a'),
      edge(`M0 -1Q${dx * .43} ${dy * .74} ${point(dx, dy)}`, i % 3 ? '#d88d4d' : GOLD, 1.25, sun ? .82 : .36),
    ];
  }), size);
}

export function cypress(x, y, height, lit = false) {
  const r = rng(x);
  const pts = [point(-3, 0)];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const v = side < 0 ? i / 24 : 1 - i / 24;
      pts.push(point(side * (1 - v) ** .48 * (6 + r() * 5), -v * 92 - 8));
    }
  }
  return place('cypress', x, y, [
    cut(pts.join(' '), '#0b1220'),
    cut('1,-9 5,-59 3,-65 1,-100 6,-65 9,-29 8,-16', lit ? '#674328' : '#1e2635'),
    ...Array.from({ length: 23 }, () => {
      const v = r();
      return edge(`M${point(8 * (1 - v) ** .52, -15 - v * 82)}l-1 5`, lit ? '#ffc064' : '#475265', .93, .63);
    }),
  ], height / 100);
}

export function oliveTree(x, y, size = 1, seed = 56) {
  const r = rng(seed);
  return place('old olive tree', x, y, [
    cut('M-51 4Q-26 -11 -17 -49Q-56 -64 -81 -92Q-118 -97 -142 -106L-88 -103L-110 -148L-71 -107Q-53 -79 -18 -78Q2 -106 -12 -134L-38 -161L-9 -145L18 -194L10 -139L34 -113L74 -135L94 -165L94 -133L135 -153L106 -115Q89 -108 58 -97C18 -82 -5 -47 17 -29Q37 -19 50 0Z', INK),
    ink([
      ['#9f5b29', '-32,-5 -24,-44 -68,-85 -18,-60 4,-93 13,-112 9,-135 27,-118 17,-90 37,-99 11,-61 -4,-38 6,-17 22,-4 -17,-5'],
      ['#392629', '-29,0 -12,-23 -10,-47 11,-78 27,-81 7,-59 -4,-34 7,-16'],
      ['#f7b653', '-11,-3 -19,-26 -3,-63 19,-86 8,-71 -13,-25 16,-3'],
    ]),
    edge('M-13 -50Q-16 -67 -50 -81L-75 -102M42 -102Q89 -110 96 -130M-28 -11Q-3 -28 -12 -42', '#ffbd57', 2.6),
    // Short curved sprays in the direction of growth. Only the upper
    // leaves catch moonlight, so the trunk reads cleanly over the fire.
    ...[[-81, -104, 44], [67, -112, 53], [-24, -116, 52], [111, -141, 51], [-103, -127, 48], [40, -145, 49],
      [-34, -154, 49], [4, -180, 37], [84, -165, 36], [7, -144, 51]].map(([u, v, radius], i) => [
      dot(u, v, radius * .94, radius * .56, i % 2 ? '#101b30' : '#122033'),
      ...Array.from({ length: 11 }, (_, j) => {
        const theta = 2.57 + (j + r()) * .38;
        const len = radius * (.36 + r() * .45);
        const dx = Math.cos(theta) * len, dy = Math.sin(theta) * len * .79;
        const lit = dy < -5 && (u > 0 || i === 6) && v < -137;
        const glow = lit ? ['#ffe499', '#bc883e', '#d6aa60'] : ['#52607a', '#283247', '#9c844d'];
        const deep = lit ? '#624836' : '#0a1526';
        return place('silver leaves', u + dx, v + dy, [
          edge('M-4 12Q1 5 1 -11', lit ? '#7f5e34' : '#1f2b3f', 1.45),
          ...[[-3, 9, -56], [0, 4, 50], [0, 0, -29], [1, -5, 26], [1, -9, -7]].map(([a, b, angle], n) => {
            const face = r() < .15 && !lit ? '#273348' : glow[Math.floor(r() * 3)];
            return place('leaf', a, b, [
              cut('M0 1Q-7 -5 0 -17Q7 -8 0 1Z', deep),
              cut('M0 0Q-6 -6 0 -17L1 -10Z', face),
              n < 2 ? '' : edge('M-2 -7Q-2 -12 0 -16', lit ? '#ffdc89' : '#817152', 1.2, .85),
            ], .62 + r() * .52, angle + r() * 14 - 7);
          }),
        ], .71 + r() * .51, theta * 57.3 + 90);
      }),
    ]),
    cut('M-54 -10Q-27 -13 -20 -36L-26 -53L-65 -77L-91 -103Q-59 -72 -37 -72L-15 -60Q-9 -87 -34 -107C-8 -104 -3 -88 4 -82Q22 -112 46 -109Q10 -87 11 -61Q37 -87 74 -88C113 -100 100 -116 128 -123Q113 -85 78 -78Q-3 -69 21 -31L46 1Z', '#0a1323'),
    cut('M13 1Q-26 -32 3 -67Q3 -90 18 -97Q-1 -67 11 -66Q46 -82 68 -82C42 -77 -21 -49 24 -3Z', '#543625'),
    edge('M38 -2Q-14 -51 49 -76L77 -82M-3 -54Q5 -79 -14 -95', '#aa642d', 3),
    edge('M-45 -2Q-16 -16 -18 -49Q-19 -63 -64 -82M5 -62Q49 -120 70 -100T113 -116', '#936335', 3.5),
    edge('M14 -11Q-8 -43 25 -78L37 -81Q69 -74 91 -91L119 -115M-38 -11L-22 -38Q-24 -62 -38 -80', '#ffbc5e', 2.8),
    edge('M-6 -13C-36 -56 45 -71 6 -103M-39 -8L-30 -42Q-61 -55 -64 -75', '#17111b', 3.5),
  ], size);
}

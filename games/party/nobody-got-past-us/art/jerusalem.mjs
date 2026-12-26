/** One skyline seen at noon, in darkness and at first light. */
import { INK, IVORY, GOLD, rng, dot, patch, edge, cut, tone, place, g, ink } from './print.mjs';

export function cross(x, y, h, lean = 0, title = false, sun = true) {
  return place('wooden cross', x, y, [
    cut('-4,1 -5,-170 4,-171 5,1', '#110f1b'),
    cut('-42,-140 42,-141 42,-133 -42,-132', '#0d0e1a'),
    title ? patch(-10, -161, 20, 5, '#0e0c1a') : '',
    edge('4,0 3,-131 42,-132 42,-140 4,-140 4,-171 -3,-171', sun ? '#da7833' : '#1b1120', 1.5),
    edge('-41,-140 -5,-140 -5,-148', sun ? GOLD : '#391419', 1.6),
    edge('M4 -169L4 -142M42 -140L42 -134', sun ? IVORY : '#97512a', 1.25),
    cut('-8,-3 5,-6 12,3 -10,2', '#201321'),
  ], h / 171, lean);
}

export function hill(x, y, scale) {
  return place('three crosses on the ridge', x, y, [
    tone('-214,54 -149,37 -82,23 -27,8 9,0 39,6 91,11 218,36 309,137 -214,153', [22, 7, 7, 94], '#a92421', '#4c1822', '#16142a'),
    ink([
      ['#602028', '-175,48 -83,23 -29,10 -8,10 -53,32 -73,33 -112,56'],
      ['#491420', '-25,15 8,1 38,6 5,5 11,12 -1,17'],
      ['#e03921', '11,1 88,10 140,24 72,16 29,8'],
    ]),
    cross(-42, 14, 63, -1.4, false, false), cross(0, 0, 86, 0, false, false), cross(43, 8, 62, 1, false, false),
  ], scale);
}

export function city(x, y, scale, { dark = false, wall = true, seed = 14, levels = 3 } = {}) {
  const rand = rng(seed);
  const houses = [];
  for (let k = 0; k < levels; k++) {
    for (let u = -6 - rand() * 18; u < 284;) {
      const width = 13 + Math.floor(rand() * 22);
      const v = Math.round(-Math.sin((u + 8) / 290 * Math.PI) * 27 - rand() * 17 + k * 18);
      const depth = Math.round(rand() * 9) + 4;
      const lit = dark ? ['#2a3552', '#262d43', '#202a44'][k % 3] : ['#ca7e48', '#b86537', '#df9753'][k % 3];
      const shade = dark ? '#0c1020' : '#57303b';
      const side = dark ? '#0e172e' : '#8d4234';
      houses.push(place('house', u, v, [
        patch(0, 0, width, 61, lit),
        cut(`M${width} 0l${depth} 4v59l-${depth} -2Z`, side),
        patch(0, 1, 1.5, 60, shade, .47),
        edge(`M0 0h${width}l${depth} 4`, dark ? '#63708a' : '#ffd280', 1.2),
        ...Array.from({ length: Math.floor(width / 11) }, (_, j) => patch(5 + 8 * j, 6, 2.8, 6, dark && rand() < .44 ? '#f9a234' : shade)),
        rand() > .72 ? patch(width * .44, -6, 4, 6, shade) : '',
        patch(width * .5, 18, 5, 13, shade),
      ]));
      u += width + depth - 2;
    }
  }
  return place('Jerusalem', x, y, [
    ...houses,
    wall ? g('curtain wall', [
      patch(-32, 17, 358, 47, '#56303a'),
      ...Array.from({ length: 6 }, (_, i) => place('wall tower', i * 61 - 26, 10 + i * 1.5, [
        patch(-1, 0, 16, 47, '#422332'), patch(12, 0, 9, 47, '#b87745'),
        patch(16, 8, 2, 4, INK), patch(-1, 0, 22, 2.3, GOLD),
        ...Array.from({ length: 12 }, (_, j) => patch(15 + j * 4, 5, 2, 3, GOLD)),
      ])),
      cut('M125 59V36a6 6 0 1 1 12 0V59Z', INK),
      dot(149, 27, 1.7, 2.1, IVORY),
    ]) : '',
  ], scale);
}

export function barredDoor(x, y, w, h, angle = 0, barred = true) {
  const face = '0,0 200,0 200,340 0,340';
  return g('iron strapped timber door', [
    tone(face, [30, 0, 143, 290], '#5a301e', '#351c1a', '#1a1420'),
    ...Array.from({ length: 7 }, (_, i) => [
      patch(29 * i, 0, 2.2, 340, INK),
      patch(29 * i + 2.2, 0, 1.3, 340, '#ce733a', .52),
      cut(`M${29 * i + 8} 20l1 66l3 21l-1 85l-5 124l1 -125l2 -68Z`, '#150e1c', .48),
    ]),
    ...[24, 280].map(v => [
      patch(-2, v, 205, 19, INK), patch(-2, v + 1, 96, 1.3, '#ae6e3f'),
      ...Array.from({ length: 7 }, (_, i) => [
        dot(13 + i * 29, v + 10, 3.4, 3.4, '#39212a'), edge(`M${10 + i * 29} ${v + 9}l2 -2`, GOLD, 1.6),
      ]),
    ]),
    barred ? g('crossbar', [
      patch(-29, 145, 256, 27, '#a84e1f'), patch(-30, 145, 257, 4, GOLD),
      patch(-30, 166, 257, 8, '#51281f'), edge('-6,154 100,153 190,158', '#6c2716', 2),
      ...[5, 177].map(u => [
        patch(u, 130, 18, 56, INK), patch(u, 130, 3, 56, '#efa148'),
        dot(u + 9, 135, 2.5, 2.5, GOLD), dot(u + 9, 180, 2.5, 2.5, GOLD),
      ]),
    ]) : '',
  ], `transform="translate(${x} ${y}) skewY(${angle}) scale(${w / 200} ${h / 340})"`);
}

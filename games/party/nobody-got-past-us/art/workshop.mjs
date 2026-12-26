/** Interior surfaces and lamps. The same worktop returns when the friends share a meal. */
import { INK, GOLD, IVORY, box, patch, cut, edge, dot, tone, light, place, g, ink, rng, point, mask } from './print.mjs';

export function blocks(x, y, w, h, { row = 38, span = 93, seed = 19, tilt = 0, color = '#0e1524', lit = '#c8b39c' } = {}) {
  const rand = rng(seed);
  const stones = [];
  for (let j = 0; j < Math.ceil(h / row); j++) {
    for (let l = x - span * ((j % 2) * .46 + rand() * .34); l < x + w;) {
      const width = span * (.73 + rand() * .54);
      const right = Math.min(x + w, l + width);
      const a = Math.max(l, x);
      const b = y + j * row, c = Math.min(y + h, b + row);
      const p = (sx, sy) => point(sx, sy + tilt * (sx - x));
      const top = p(a, b) + ' ' + p(right, b);
      stones.push(
        cut(top + ' ' + p(right, c) + ' ' + p(a, c), rand() < .61 ? color : lit, .015 + rand() ** 3 * .115),
        edge(p(a + 2, b + 1.3) + ' ' + p(right - 2, b + 1.3), lit, 1, .13),
        edge(p(a, c) + ' ' + top, color, 1.25, .66),
      );
      if (rand() < .24 && right - a > 40) {
        const m = a + 8 + rand() * (right - a - 16);
        stones.push(edge([p(m, b), p(m - 4, b + 8), p(m + 1, b + 12), p(m - 1, b + 24)].join(' '), color, 1, .32));
      }
      l += width;
    }
  }
  return g('limestone joints', stones);
}

export function room(y, lampX, lampY, distance, { base = '#0a172a', high = '#de872e', row = 34, seed = 28 } = {}) {
  return g('back wall', [
    tone(box(-5, -5, 846, y + 7), [lampX, lampY, distance], high, [.49, '#6c4127'], base),
    blocks(-4, -6, 845, y + 6, { row, seed, span: row * 2.75, color: '#100e19' }),
    light(lampX, lampY, distance * .82, '#ffac3e', .68),
  ]);
}

export function oak(y, hotspot, { seed = 157, sunny = false, vanishing = 420, width = 99 } = {}) {
  const rand = rng(seed);
  const table = box(-4, y, 845, 477 - y);
  const [x, h, radius] = hotspot;
  const planks = [];
  for (let i = -2; i <= 1 + Math.ceil(836 / width); i++) {
    const l = i * width - 32 + rand() * 6;
    const p = (offset, depth) => point(l + offset + (l + offset - vanishing) * (depth - y) / 1030, depth);
    planks.push(
      cut([p(0, y), p(width, y), p(width, 476), p(0, 476)].join(' '), i % 2 ? '#ffa843' : '#210e16', rand() * .12),
      edge(p(0, y) + ' ' + p(0, 474), '#2a1119', 1.6, .76),
      edge(p(1.8, y + 2) + ' ' + p(1.8, 476), '#ffbf67', .85, .4),
    );
    for (let k = 0; k < 32; k++) {
      const offset = 3 + rand() * (width - 6);
      const start = y + rand() * (470 - y);
      const end = Math.min(start + rand() * 119, 474);
      const mid = p(offset + rand() * 2 - 1, (start + end) / 2);
      planks.push(edge(p(offset, start) + ' ' + mid + '~ ' + p(offset + .5, end), rand() < .55 ? '#ffb650' : '#30121b', rand() * .8 + .2, rand() * .33));
    }
    if (i % 3 === 1) {
      const d = y + rand() * (432 - y);
      for (const r of [5, 9, 13.5]) {
        planks.push(edge([p(44, d - r * 2), p(44 - r, d - 3), p(43, d + r), p(44 + r, d), p(45, d - r * 2)].join('~ '), '#431718', 1.3, .31));
      }
    }
  }
  return g('oak worktop', [
    tone(table, [x, h, radius], sunny ? '#ffe08e' : '#fbbb52', [.34, sunny ? '#ed952b' : '#b56120'], [.7, '#64321f'], [1, '#241524']),
    planks,
    patch(-5, y, 846, 1.8, GOLD, .62),
    tone(table, [0, y, 0, 470], [0, '#ffa429', .18], [.28, '#ff8e26', 0], [1, '#0c1121', sunny ? .23 : .49]),
  ]);
}

export function flame(x, y, size) {
  return place('wick and flame', x, y, [
    light(0, -30, 104, '#ff8a05', .73), light(0, -36, 49, '#ffbd29', .89),
    cut('M0 1C-24 -17 2 -39 -4 -71C5 -42 20 -23 0 1Z', '#ffde6b'),
    cut('M0 0C-14 -17 0 -26 -3 -56C0 -43 14 -24 0 0Z', '#fff9c6'),
    edge('0,5 0,-6~ 2,-12', '#51201c', 3),
  ], size);
}

export function oilLamp(x, y, size) {
  return place('lamp of fired clay', x, y, [
    cut('-40,11 40,15 91,25 -125,45 -190,52 -150,32', INK, .7),
    dot(-3, 19, 54, 6, '#180f19'),
    edge('M-46 -5C-139 -14 -66 -89 -60 -22L-60 0', '#37131c', 11),
    edge('M-86 -18C-100 -58 -53 -58 -58 -15', '#ce7131', 6),
    edge('M-86 -22C-97 -51 -59 -62 -56 -25', GOLD, 2.4),
    tone('M-83 -10Q-62 27 14 22Q60 20 69 -14L36 -19L-24 -17Z', [-77, 8, 65, -5], '#441c1c', '#732e1f', '#bc551d'),
    cut('M-70 -1Q0 19 62 -5L42 8L8 14L-41 9Z', '#88321a'),
    cut('-83,-10 -46,-17~ 13,-19~ 69,-14 64,-7 10,-2~ -50,-4~', '#ffae38'),
    dot(-8, -11, 43, 6, '#65241b'), dot(-8, -9, 38, 4, '#260e10'),
    edge('M-48 -14Q-27 -21 12 -17L63 -14', '#fff59b', 2.1),
    edge('M-28 5Q23 10 55 -2', '#ec821d', 1.5),
    ink([['#ffb73f', '53,-3 65,-9 50,7'], ['#532421', '-9,19 13,18 6,22 -20,22']]),
    flame(64, -15, .95),
  ], size);
}

export function lantern(x, y, size = 1) {
  return place('bronze lantern', x, y, [
    light(0, -23, 143, '#ff931d', .69), light(0, -24, 82, GOLD),
    edge('M-1 -97C-18 -99 -10 -123 2 -116C17 -112 10 -100 1 -97', '#39191a', 4),
    edge('M-8 -109Q-7 -122 5 -114', IVORY, 2),
    cut('-38,-68 -10,-94 -7,-102 7,-102 10,-94 38,-68 32,-66 27,2 13,17 4,18 0,27 -5,18 -13,17 -29,2 -34,-65', '#381a17'),
    cut('-32,-64 31,-64 26,-4 -26,-4', '#ffcb5f'),
    cut('-23,-60 -12,-60 -10,-8 -18,-8', IVORY, .72),
    flame(-1, -4, .66),
    ...[-32, -15, 17, 32].map(a => edge(`${a},-66 ${a * .8},-2`, '#5a2d19', 3.6)),
    cut('-41,-76 -12,-96 16,-96 40,-76 39,-68 -41,-68', '#8e461c'),
    cut('-41,-76 -9,-96 6,-96 -21,-76', '#ce7931'),
    cut('-17,-76 2,-96 16,-96 40,-76', '#4a271c'),
    patch(-42, -76, 84, 5, '#3c1f18'), patch(-42, -77, 56, 2, GOLD),
    patch(-31, -6, 62, 9, '#61301c'), patch(-31, -7, 38, 2, '#f2a43b'),
    edge('-28,4 0,14 26,4', '#a05020', 2.6),
    dot(-5, 6, 9, 1.5, GOLD),
  ], size);
}

export function shutter(x, y, w, h) {
  return g('moonlit opening', [
    patch(x - 11, y - 12, w + 23, h + 23, '#a5652c'), patch(x, y, w, h, '#0b162b'),
    cut(`M${x - 10} ${y + h + 12}l11 -12h${w}l10 12Z`, '#f5ae51'),
    mask('sky in the window', box(x, y, w, h), [
      dot(x + w * .62, y + h * .53, 14, 14, IVORY), light(x + w * .62, y + h * .53, 38, GOLD, .41),
      ...[13, 28, 65, 92, 47, 77].map((a, i) => dot(x + a, y + (31 * i + 14) % h, .9, .9, IVORY)),
    ]),
  ]);
}

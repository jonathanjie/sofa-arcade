/** Wound hemp and the crew’s corner stamp. The council’s palm and the three
 * rows of the log are different stamps, even when their wax has the same colour. */
import { g, cut, edge, dot, oval, place, mask, tone, ink, IVORY, INK, point, rng } from './print.mjs';
import { cord, frayed } from './props.mjs';

const twine = { lit: '#ffd886', mid: '#d68d35', dark: '#673117' };
export function hitch(x, y, scale, angle = 0) {
  const strands = [
    'M-28 -4Q-12 19 9 5T31 -4', 'M-31 2Q-5 -18 9 1T28 1',
    'M-18 8Q-25 -5 -10 -10Q-4 -12 7 -6', 'M-11 10Q-10 -6 5 -11',
    'M8 10Q-4 2 4 -10Q20 -12 20 2',
  ];
  return place('tied knot', x, y, [
    dot(1, 8, 31, 15, INK, .77),
    ...strands.flatMap(d => [
      edge(d, '#441d15', 13), edge(d, '#a4511f', 10),
      edge(d, '#de8d33', 7), edge(d, '#f9bc61', 4),
      edge(d, '#ffdf94', 1.6),
    ]),
    edge('M-26 -1L-23 5M-16 -10L-12 -7M-8 -1L-4 2M9 -14L7 -8M20 -7L15 -4', '#87451b', 1.6),
    edge('M-13 8Q-11 -2 -3 -9M5 -14L16 -11', '#fff0ab', 1.6),
  ], scale, angle);
}

function eyelet(x, y) {
  return place('ring sunk in stone', x, y, [
    dot(3, 5, 18, 18, INK), dot(0, 0, 16, 16, '#4b2619'),
    tone(oval(0, 0, 15), [-10, -12, 9, 12], '#84512b', '#fdc866', '#6f381a'),
    dot(0, .5, 11, 11, '#181420'),
    edge('M-14 0Q-11 -20 8 -12', IVORY, 1.8),
    edge('M1 11Q10 10 11 0', '#ffdf91', 1.4),
  ]);
}

export function fastening(x, y, u, v, knotX) {
  const mid = (u - x) / 2;
  const sag = t => y + (v - y) * t + 7 * t * (1 - t);
  const rope = [
    { x, y }, { x: x + mid, y: sag(.5), sm: true }, { x: u, y: v },
  ];
  return g('rope between rings', [
    eyelet(x, y), eyelet(u, v),
    edge(rope.map(p => ({ ...p, y: p.y + 9 })), INK, 16, .7),
    cord(rope, 13.7, { t: twine, shadow: 1.8 }),
    hitch(knotX, sag((knotX - x) / (u - x)), .97, (v - y) * .2),
  ]);
}

export function fragment(x, y, endX, endY, turn, size, knotAt, seed) {
  const knotX = (endX - x) * knotAt + x, knotY = (endY - y) * knotAt + y;
  return g('rope with its knot still tied', [
    edge(point(x, y + 9) + ' ' + point(endX, endY + 10), INK, size + 3, .67),
    cord(point(x, y) + ' ' + point(endX, endY), size, { t: twine, shadow: 3 }),
    frayed(endX, endY, turn, size * .93, { seed, n: 11, t: twine }),
    hitch(knotX, knotY, size * .071, turn),
  ]);
}

function corner(u, v, dots) {
  return place('carved corner', 0, 0, [
    edge('12,35 12,14 37,14 37,23', '#ff8760', 5),
    edge('13,34 13,13 38,13 38,22', '#500f1c', 5),
    edge('14,32 14,14 37,14', '#270f19', 1.9),
    ...Array.from({ length: dots }, (_, i) => [
      dot(22 + 8 * i, 35, 3, 3, '#ff8553'),
      dot(22 + 8 * i, 34, 3, 3, '#560f1c'),
    ]),
  ], u, 0, v);
}

function wax() {
  return [
    tone('M-101 -12L-86 -49Q-64 -93 -24 -100Q-13 -104 23 -99L58 -85Q98 -60 102 -8L95 36Q80 76 50 87L8 100Q-26 99 -56 85Q-100 60 -101 -12Z',
      [-50, -76, 65, 77], '#f86238', '#c22720', '#8d1521', '#520e1b'),
    ink([
      ['#fb7950', '-97,-13 -84,-54 -60,-80 -33,-97 -7,-102 31,-95 -8,-90 -41,-81 -62,-63 -78,-34 -91,3'],
      ['#80141b', '-96,8 -81,30 -66,54 -37,64 -12,74 22,71 67,55 88,33 85,55 61,79 28,91 -10,94 -68,72 -89,48'],
      ['#fe5b30', '23,-87 50,-80 81,-56 88,-39 58,-62 25,-74'],
    ]),
    dot(0, 1, 81, 79, '#69101c'),
    tone(oval(1, 5, 77, 73), [-33, -67, 33, 64], '#790e17', '#af171a', '#c72d22'),
    edge('M-78 -12Q-48 -99 34 -71L57 -60', '#36101a', 3),
    edge('M-78 17Q-59 94 22 78Q47 73 62 55', '#fa543f', 2),
    edge('M-82 -55L-61 -77L-28 -94L-9 -99', '#ffb773', 2.1),
    corner(-1, -1, 3), corner(1, -1, 1), corner(-1, 1, 0), corner(1, 1, 2),
  ];
}

export function stamp(x, y, r, broken = false, turn = 0) {
  const crack = '1,-108 -6,-74 14,-46 -12,-7 14,19 -4,53 7,104';
  const half = side => {
    const shape = crack + ' ' + point(side * 116, 110) + ' ' + point(side * 116, -110);
    return place(side === -1 ? 'left shard' : 'right shard', side * 12, side * 3, [
      mask(side === -1 ? 'left impression' : 'right impression', shape, [
        ...wax(),
        edge('0,-98 -6,-74 14,-46 -12,-7 14,19 -4,53 7,96', side < 0 ? '#380f19' : '#fe7952', 7),
      ]),
    ], 1, -side * .65);
  };
  return place(broken ? 'broken seal' : 'crew seal', x, y, [
    dot(8, 12, broken ? 114 : 105, 102, INK, .82),
    broken ? [cut('-11,-95 14,-89 29,81 -9,96 -39,0', '#0f1220'), half(-1), half(1)] : wax(),
  ], r / 100, turn);
}

export function chips(x, y) {
  const random = rng(61);
  return g('flying wax', Array.from({ length: 15 }, (_, i) =>
    place('crumb', x + (random() - .5) * 228, y + (i % 3 === 1 ? -1 : 1) * (136 + random() * 47), [
      dot(4, 9, 8, 6, INK, .68),
      cut('-6,-1 -2,-6 7,-5 5,3 1,6', '#9f1322'), cut('-6,-1 -1,-7 7,-5 -2,0', '#fc6144'),
    ], .33 + random(), random() * 90)));
}

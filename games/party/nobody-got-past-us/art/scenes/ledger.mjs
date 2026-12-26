// Half a seal. The torn edges of the night log follow the fracture in the wax.
import { K, P, coins, place, round, seal, table, wall, wash, foreground } from '../props.mjs';
const { C, g, poly, line, stipple } = K;
const x = 822, y = 336, radius = 126, gap = 153;
const CRACK = '8,-130 -10,-74 16,-40 -14,-6 12,26 -8,62 6,130';
const INK = '#512b26';

function half(side) {
  // The shared seal stamp lowers its right piece as it breaks.
  const m = place(x + side * gap / 2, y + (side > 0 ? gap * .3 : 0), radius / 100, side * gap * .16);
  const edge = K.parse(`-1,-154 7,-144 4,-139 ${CRACK} 11,139 9,145 19,162`);
  const body = [...edge, ...K.parse('82,154 168,159 212,150 298,154 308,120 322,72 315,38 324,-5 322,-126 301,-148 216,-151 168,-144 84,-154').map(p => ({ x: p.x * side, y: p.y }))];
  const r = K.rng(side + 4);
  const b = K.chain(m, K.scale(side, 1));
  const stroke = (p, w, c = INK, op = 1) => line(p, c, w, { m: b, cap: 'round', op });
  const pen = [];
  for (const base of [-87, 36, 88]) {
    for (let i = 0; i < 4; i++) {
      const px = 111 + i * 29 + r() * 7;
      pen.push(stroke([{ x: px, y: base }, { x: px + 4, y: base + 10, sm: true }, { x: px + 13, y: base + 32 }], 4 + r() * 3));
    }
    if (base !== 88) pen.push(stroke([{ x: 103, y: base + 30 }, { x: 224, y: base + 3 }], 4));
  }
  return g('one half of the night log', [
    poly(body, C.ink, { m: K.chain(K.move(17, 16), m), op: .62 }),
    poly(body, C.sand, { m: K.chain(K.move(2, 7), m) }), poly(body, C.cream, { m }),
    stipple(body, C.rust, [300, -12, 131, 20], { m: b, k: .68 }),
    stipple(body, C.white, [0, -191, 80, 85], { m, k: 1.1 }),
    line(edge, C.white, 4, { m }),
    stroke('30,-121 158,-119 256,-121', 3, C.crimson), stroke('30,-113 158,-111 256,-113', 1.1, C.crimson),
    stroke('48,127 175,128 241,129', 3, C.crimson),
    ...[-34, 24, 78].map(v => stroke([{ x: 92, y: v }, { x: 223, y: v - 2 }], 2, INK, .6)),
    pen,
    side === -1 ? g('bell', [
      poly('119,4 130,-8 133,-23~ 143,-30~ 155,-24~ 157,-6 166,3 165,8 119,8', INK, { m: b }),
      poly(round(6, 7, { x: 142, y: 11 }), INK, { m: b }),
      stroke('148,-20 151,-10 150,-7', 3, C.cream), stroke('188,-25 188,9', 4), stroke('205,-22 206,7', 5),
    ]) : g('watch fire', [
      poly('128,4 124,-13 131,-9 142,-33 150,-12 158,-22 164,-4 160,7 128,7', INK, { m: b }),
      poly('138,7 143,-6 149,7', C.cream, { m: b }),
      stroke('119,15 172,10', 5), stroke('196,-23 195,10', 5),
    ]),
    ...Array.from({ length: 30 }, () => {
      const v = r() * 280 - 137, a = r() * 210 + 45;
      return stroke([{ x: a, y: v }, { x: a + 10 + r() * 35, y: v + r() * 2 }], 1, C.rust, .26);
    }),
  ]);
}

// The palms face away from us. The four fingers go behind the leaf.
// Only the thumb, with its nail towards us, crosses the writing.
function hold(x, y, turn, right) {
  const m = place(x, y, right ? .93 : 1, turn, right);
  const B = (pts, color, o) => poly(pts, color, { m, ...o });
  const T = (pts, color, w) => line(pts, color, w, { m, cap: 'round' });
  const tone = (pts, color, gr, k) => stipple(pts, color, gr, { m, k });
  const deep = '#592535', dark = '#7a3329', skin = '#b85d38', sun = '#e68b4f', rim = '#ffc77c';
  const wrist = '-354,-58 -177,-66~ -114,-92~ -61,-116~ 2,-107~ 77,-52 140,100 90,155~ 33,160~ -41,125~ -126,91~ -340,101';
  const palm = g('grip behind the sheet', [
    B(wrist, dark), tone(wrist, deep, [-6,128,-4,-4], .9),
    B('-354,-58 -177,-66~ -114,-92~ -61,-116~ -3,-105 -50,42 -112,56 -346,59', skin),
    B('-356,-57 -167,-70 -106,-98 -138,-40 -212,-21 -350,-13', sun),
    // The bent knuckles, from the little finger to the index.
    ...[[35,115,65,39], [16,71,82,47], [-6,22,85,51], [-25,-24,90,51]].map(([u, v, length, h]) => {
      const a = K.chain(m, K.move(u, v), K.scale(length / 80, h / 50));
      return [
        poly('-61,-23 -12,-31~ 58,-34 104,4 90,28 6,25~ -28,17~ -49,1~', dark, { m: a }),
        poly('-60,-23 -17,-33~ 58,-34 91,-10 26,5 -33,-3~', skin, { m: a }),
        poly('-58,-21 -20,-33~ 34,-34 -14,-22~ -43,-12~', sun, { m: a }),
        line('-32,9~ -10,17~ 20,20', deep, 3, { m: a }),
      ];
    }),
    // One dark fold at the wrist and a double gold border on the Captain's cuff.
    B('-455,-144 -272,-112 -177,-124 -184,137 -280,119 -445,151', '#3d2130'),
    B('-445,-131 -258,-106 -179,-122 -180,-32 -282,4 -445,-40', '#702e35'),
    B('-298,-71 -194,-54 -283,-12', '#4f2029'),
    ...[-67, 5, 78].flatMap(v => [
      B(round(12, 13, { x: -252, y: v + 5 }), deep),
      B(round(11, 12, { x: -252, y: v }), C.amberDeep),
      B(round(5, 6, { x: -254, y: v - 4 }), C.amberLit),
    ]),
    ...[-217,-190].flatMap((u, i) => [
      T(`${u},-115 ${u - 6},130`, '#bb6a25', i ? 5 : 14),
      T(`${u},-116 ${u - 2},-34`, C.amberLit, i ? 5 : 14),
    ]),
  ]);
  const heel = '-140,-75 -99,-104~ -49,-123~ -6,-127~ 30,-123~ 88,-105~ 106,-89~ 108,-68~ 98,-53~ 73,-48~ 12,-57~ -14,-35~ -51,-6~ -124,22~ -192,19';
  const thumb = g('thumb pressing down', [
    B('-63,-72 -14,-111 92,-87 115,-67~ 113,-39~ 92,-27~ 8,-28~ -30,5 -55,8', C.ink, { op: .46 }),
    B(heel, skin), tone(heel, dark, [-33,15,-26,-68], .84),
    B('-110,-95 -56,-125~ -4,-127~ 33,-122~ 91,-104~ 106,-90~ 106,-66 86,-84 20,-91~ -44,-75~ -112,-38~ -177,-31', sun),
    B('-121,-90 -58,-124~ -12,-129~ 16,-126~ 76,-111 17,-114 -49,-105~', rim),
    B('-119,21 -50,-9~ -9,-43~ 12,-57~ 71,-48~ 98,-53~ 106,-66 80,-60~ 13,-72~ -16,-53~ -45,-19~', dark, { op: .76 }),
    B('39,-108~ 85,-101~ 98,-91~ 95,-70~ 82,-66~ 39,-74~ 32,-84~', '#eea46b'),
    B('38,-107~ 78,-104~ 96,-94 96,-86 76,-95~ 37,-96', '#ffd297'),
    T('12,-111~ 5,-103~ 3,-93', dark, 3), T('19,-105~ 13,-100~ 11,-96', dark, 2),
    T('-93,-7~ -64,-17~ -44,-30', dark, 2.5),
  ]);
  return { palm, thumb };
}
const left = hold(354, 459, -13, false), right = hold(1282, 526, 5, true);
export default K.picture([
  wall(-30, 430, { row: 105, base: '#243045', tint: [C.navyMid, C.slate] }),
  P.plane('narrow window', '461,-30 557,-30 536,194 444,194', C.creamLit, C.amberLit, [490, 199, 490, -20]),
  poly('444,194 536,194 583,229 410,229', C.amber), poly('557,-30 597,-30 583,229 536,194', '#824643'),
  table(429), K.glow(470, 156, 685, C.amber, .85),
  wash(C.ink, [1715, 590, 914, 286], .96),
  K.beam(488, 20, { angle: 26, spread: 17, len: 1160, color: C.amberLit, k: .96, w0: 61 }),
  K.beam(482, 90, { angle: 42, spread: 8, len: 940, color: C.creamLit, k: .69, w0: 29 }),
  P.plane('table in the sun', '545,428 1066,428 1521,780 943,750', C.amberDeep, '#673422', [1048, 720, 944, 477]),
  coins([[642, 623], [550, 576], [736, 632], [1092, 647], [850, 601]], 56),
  left.palm, right.palm, half(-1), half(1),
  seal(x, y, radius, { gap, broken: true, sign: 'ledger' }), left.thumb, right.thumb,
  g('chips of wax and torn fibres', [
    poly('848,358 878,390 862,414 847,387', C.crimsonLit),
    poly('740,477 756,466 747,498', C.crimson),
    poly('799,514 810,524 800,531', C.crimsonLit),
    poly('840,260 853,254 857,275 839,272', C.creamLit),
    poly('810,120 837,135 844,196 815,151', C.cream),
    line('725,187~ 704,149~ 723,114', C.creamLit, 2),
    line('865,521~ 862,553~ 811,576', C.cream, 4),
  ]),
  foreground(651),
]);

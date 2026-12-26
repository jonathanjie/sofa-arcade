// The two women outside the same tomb as on Saturday. The stone has become the angel's seat.
import { K, P, foreground, wash } from '../props.mjs';
import { wings } from '../../../bethlehem-dossier/art/vector/scenes/light-figures.mjs';
const { C, g, poly, draw, stipple } = K;

const morning = { core: '#fffef6', light: '#fffcec', mid: '#d6eef6', deep: '#aad5ef', edge: '#6d99ce', ember: '#4866a6', blood: '#344b83' };
const guest = {
  name: 'the angel on the stone', anchor: [0, 0], height: 240, tones: morning,
  layers: [
    ['shadow', 'ember', '-42,-26 48,-12 98,122 40,104 26,142 -2,102 -6,162 -72,112 -88,134 -96,24'],
    ['robe', 'light', '-17,-151 -57,-131 -46,-57 -56,-46 -142,-20~ -150,-2 -158,62 -192,142 -163,136 -172,153 -134,138 -110,148 -89,114 -98,156 -44,130 -32,100 2,124 12,108 63,130 53,60 79,90 54,-30 52,-96 32,-139'],
    ['knee', 'mid', '-130,-16 -86,-16 8,-28 -68,-5 -94,-4 -134,137 -111,53'],
    ['hem', 'mid', '-149,5 -143,27 -164,116 -138,102 -163,136 -192,142 -162,70'],
    ['fold', 'deep', '-74,2 -83,76 -114,133 -110,148 -89,114 -98,156 -75,136 -66,56'],
    ['fold', 'mid', '-44,14 -43,72 -56,134 -44,130 -25,76 -16,2'],
    ['mantle', 'mid', '21,-38 34,54 63,130 53,60 79,90 40,-38'],
    ['bodice', 'mid', '-57,-131 -35,-68 -30,-49 -48,-42 -72,-84'],
    ['sash', 'deep', '-48,-54 -2,-42 35,-54 38,-39 -2,-28 -52,-40'],
    ['long sash', 'deep', '-12,-36 -64,-10 -78,52 -64,40 -46,-2 0,-34'],
    ['hand', 'core', '-144,-83 -171,-91 -196,-84 -197,-81 -182,-82 -202,-73 -199,-70 -186,-73 -193,-64 -183,-67 -168,-61 -136,-70'],
    ['gesture to the opening', 'light', '-17,-144 -54,-134~ -96,-82 -145,-88 -152,-58 -142,-2 -103,-38 -72,-46 -32,-85'],
    ['sleeve', 'mid', '-146,-61 -109,-59 -73,-65 -36,-104 -72,-46 -103,-38 -142,-2'],
    ['head', 'edge', '-24,-220~ 12,-224~ 27,-204~ 24,-177 36,-145 56,-126 12,-136 -9,-128 -32,-151 -52,-143 -38,-171 -38,-198'],
    ['face turned toward the women', 'core', '-28,-206 -15,-212~ 1,-208 3,-185 -7,-168 -22,-158 -33,-161 -33,-171 -41,-173 -34,-185 -34,-197'],
    ['neck', 'deep', '-14,-162 10,-177 12,-148 -8,-134 -20,-145'],
    ['cape', 'light', '-26,-155 -4,-144 10,-158 50,-141 64,-91 50,-34 17,-66 -10,-104 -40,-122'],
    ['trim', 'mid', '-26,-155 -9,-134 8,-154 33,-145 12,-105 1,-74 -20,-114 -8,-102 7,-133 -6,-122'],
    ['hand at rest', 'core', '-4,-23 -32,-26 -52,-19 -60,-11 -43,-17 -46,-10 -26,-10 3,-16'],
    ['other arm', 'light', '28,-148 54,-136~ 65,-76 64,-22~ 42,-8 7,14 -14,-4 -8,-34 27,-48 20,-95'],
    ['elbow', 'mid', '54,-93 56,-37 28,-22 -8,-18 -14,-4 7,14 64,-22 65,-76'],
  ],
};

const a = { x: 1028, y: 322 };
const women = [[P.womanWalking, { x: 382, y: 661, h: 436 }], [P.womanKneeling, { x: 608, y: 680, h: 293 }]];
export default K.picture([
  K.dawn(304, 440, { top: '#20335d', r: 74, shafts: [191, 222, 244, 287, 299, 340] }),
  K.ridge('-30,454 100,410 232,398 350,424 580,540', { base: C.crimsonDeep, lit: C.crimson, light: 1, depth: 38 }),
  ...[[132, 407, 50], [186, 402, 74], [237, 401, 53]].map(([x, y, h]) => P.cross({ x, y, h, wood: C.navy, edge: C.navy })),
  K.cypress(57, 627, 317, { light: 1, lit: '#704152' }), K.cypress(128, 625, 200, { lit: C.rust }),
  K.tomb({ x: 827, y: 567, s: 1.03, side: 1, open: 1, light: false, rockC: '#2d3659', rockLit: '#697399', rockCream: '#f7d09f' }),
  K.cypress(1525, 639, 438, { light: -1, lit: C.slate }), K.cypress(1602, 628, 322, { light: -1, lit: C.slate }),
  P.fade('ground', '-30,590 360,564 666,576 678,613 1240,611 1310,576 1702,600 1702,971 -30,971', '#bb7242', C.navy, [480, 560, 510, 780], .52),
  P.plane('ledge', '741,518 886,518 899,527 742,527', C.sand, C.stone, [741, 518, 868, 518]),
  P.plane('stone below', '742,527 899,527 897,565 742,565', C.slate, C.navy, [767, 565, 799, 521]),
  P.linen({ x: 771, y: 519, s: .56 }), P.headCloth({ x: 791, y: 480, s: .42 }),
  poly('732,565 915,565 888,585 554,728 62,786', C.amberLit, { op: .45 }),
  stipple('738,565 914,565 850,613 312,739', C.cream, [810, 566, 550, 693]),
  P.roundStone({ x: a.x, y: 579, r: 131 }),
  K.glow(a.x, 195, 715, '#88bdf7', .81),
  K.rays(a.x, 195, { from: 150, to: 365, len: 1270, n: 22, spread: 5, color: '#c5eeff', k: .7 }),
  g('light like lightning', [
    wings(K.chain(K.move(a.x, 403), K.scale(.49)), morning, { skew: 1.15 }),
    K.glow(a.x, 162, 320, morning.mid, .51),
    draw(guest, a), K.smoothGlow(a.x, 131, 128, morning.core, .38),
  ]),
  ...women.map(([who, where]) => K.shadow(who, where, { angle: 171, len: 1.4, color: C.ink, op: .75 })),
  ...women.map(([who, where]) => draw(who, { ...where, tones: K.LIGHT.glory, rim: { dx: 5, dy: -2, color: C.white } })),
  K.branch(-30, 48, 1.5, { color: C.ink }), K.scrub(1505, 632, 116, { color: C.ink }), K.scrub(224, 636, 76, { color: C.ink }),
  wash(C.navy, [1730, 710, 1330, 340], 1), foreground(665),
]);

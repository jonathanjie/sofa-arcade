// Figures of light for the shepherds' night: the great angel (comic 14, also at the centre of comic 15). The host itself is in host-figures.mjs.
// Same points language as the kit: 'x,y' hard corner, 'x,y~' smooth. Feet at 0,0, head top at y=-600.
import * as K from '../kit/index.mjs'; const { C, g, poly, chain, scale } = K;
export const GLORY = { core: C.white, light: C.creamLit, mid: '#ffdf94', deep: C.amberLit, edge: C.amber, ember: '#c9571c', blood: C.crimson };

// One blade of light, split down its spine into a bright and a dimmer face. a = degrees (0 right, -90 up), L = length, w = width, bend = how far the middle bows upward.
export function blade(m, [x, y], a, L, w, lit, shade, { bend = 0, belly = .42 } = {}) {
  const t = a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), q = (u, v) => ({ x: x + c * u - s * v, y: y + s * u + c * v });
  const root = q(0, 0), tip = q(L, 0), mid = q(L * belly, bend), up = q(L * belly, bend - w * .5), dn = q(L * (belly - .06), bend + w * .5), r1 = q(L * .04, -w * .12), r2 = q(L * .04, w * .12);
  return poly([r1, up, tip, mid, root], lit, { m }) + poly([r2, dn, tip, mid, root], shade, { m });
}
// Wings as sheaves of blades, back row first. [root x, root y, angle, length, width, lit role, shade role, bend]; right side, mirrored for the left.
export const WINGS = [
  [20, -400, 6, 720, 80, 'blood', 'blood', -40], [30, -420, -13, 900, 104, 'ember', 'blood', -60], [30, -440, -33, 960, 112, 'ember', 'blood', -64], [24, -450, -53, 900, 104, 'ember', 'blood', -56], [10, -456, -75, 760, 92, 'ember', 'blood', -30],
  [26, -396, 13, 500, 62, 'edge', 'ember', -26], [32, -410, -4, 640, 82, 'edge', 'ember', -40], [32, -430, -23, 760, 96, 'edge', 'ember', -52], [28, -444, -43, 780, 98, 'edge', 'ember', -54], [18, -452, -64, 720, 84, 'edge', 'ember', -40], [4, -456, -83, 620, 70, 'edge', 'ember', -16],
  [34, -404, 4, 400, 56, 'deep', 'edge', -24], [36, -420, -14, 520, 70, 'mid', 'edge', -32], [34, -436, -33, 580, 78, 'mid', 'edge', -38], [26, -448, -54, 560, 72, 'mid', 'edge', -36], [12, -452, -74, 480, 54, 'mid', 'edge', -18],
  [38, -424, -22, 340, 52, 'light', 'mid', -20], [32, -440, -44, 380, 54, 'light', 'mid', -24], [18, -450, -65, 340, 42, 'light', 'mid', -14],
];
export const wings = (m, t = GLORY, { set = WINGS, skew = 1 } = {}) => g('wings of light', [-1, 1].map(f => { const mm = chain(m, scale(f * (f < 0 ? skew : 1), 1)); return set.map(([x, y, a, L, w, p, q, b]) => blade(mm, [x, y], a, L * (f < 0 ? 1.04 : 1), w, t[p], t[q], { bend: b })); }));

// The great angel: descending, one hand lifted to heaven, the other opened to the shepherds ("Fear not").
export const greatAngel = { name: 'angel of the Lord', anchor: [0, 0], height: 600, tones: GLORY, layers: [
  ['robe', 'light', '-34,-500 -60,-484~ -66,-430 -46,-352 -58,-250 -92,-130 -150,-6 -98,-34 -88,34 -52,-16 -26,92 -4,10 26,128 40,14 74,58 80,-22 118,-2 92,-130 60,-250 46,-352 66,-430 60,-484~ 34,-500'],
  ['robe far side', 'mid', '-46,-352 -58,-250 -92,-130 -150,-6 -98,-34 -62,-140 -40,-250'], ['robe far fold', 'deep', '-38,-330 -50,-230 -74,-110 -88,34 -52,-16 -40,-120 -26,-240'],
  ['robe near side', 'mid', '46,-352 60,-250 92,-130 118,-2 80,-22 62,-130 42,-250'], ['robe near fold', 'deep', '32,-330 40,-240 62,-110 74,58 40,14 36,-110 24,-230'],
  ['fold', 'edge', '-20,-300 -30,-170 -26,92 -46,-60 -42,-160'], ['fold', 'edge', '14,-300 24,-170 26,128 8,-20 12,-160'],
  ['core', 'core', '-30,-486 30,-486 40,-430 26,-352 14,-220 -4,10 -14,-220 -28,-352 -42,-430'],
  ['girdle', 'deep', '-46,-360 0,-346 46,-360 45,-342 0,-328 -45,-342'], ['girdle end', 'deep', '6,-332 18,-334 24,-230 14,-206 8,-236'],
  ['breast fold', 'mid', '-38,-484 -8,-420 -4,-352 -24,-352 -40,-420'], ['breast fold', 'mid', '40,-484 14,-420 8,-354 14,-354 32,-410'],
  // opened hand, low and forward
  ['open arm', 'light', '-44,-494 -72,-474~ -112,-410 -150,-356 -214,-318 -226,-292 -196,-262 -158,-196 -142,-262 -96,-324 -54,-396'],
  ['open sleeve', 'mid', '-214,-318 -226,-292 -196,-262 -158,-196 -142,-262 -96,-324 -146,-308 -190,-300'], ['open sleeve in', 'edge', '-214,-318 -226,-292 -204,-270 -186,-296'],
  ['open hand', 'core', '-210,-314 -232,-312 -250,-306 -276,-306 -296,-298 -294,-294 -276,-296 -292,-286 -290,-282 -270,-289 -282,-277 -279,-274 -260,-284 -266,-272 -262,-270 -246,-283 -228,-290 -216,-296'],
  // lifted arm
  ['lifted arm', 'light', '44,-494 74,-482~ 120,-503 158,-550 191,-611 221,-598 208,-531 200,-427 172,-370 150,-423 97,-399 52,-396'],
  ['lifted sleeve', 'mid', '191,-611 221,-598 208,-531 200,-427 172,-370 150,-423 97,-399 138,-445 180,-527'], ['lifted sleeve in', 'edge', '191,-611 221,-598 211,-582 193,-590'],
  ['lifted hand', 'core', '193,-598 199,-626 195,-644 191,-659 196,-661 205,-647 212,-651 218,-674 230,-700 234,-698 227,-671 240,-699 245,-697 236,-669 248,-688 252,-685 241,-659 250,-671 253,-668 241,-644 226,-622 213,-592'],
  ['mantle', 'light', '-18,-514 18,-514 48,-498 78,-478 94,-440 58,-430 30,-404 0,-346 -30,-404 -58,-430 -94,-440 -78,-478 -48,-498'], ['mantle shade', 'mid', '18,-514 48,-498 78,-478 94,-440 58,-430 30,-404 0,-346 10,-400 34,-446'], ['mantle fold', 'deep', '10,-440 30,-404 0,-346 6,-396'], ['mantle shade', 'mid', '-78,-478 -94,-440 -58,-430 -30,-404 -46,-444'], ['mantle light', 'core', '-18,-514 6,-514 16,-456 -10,-398 -24,-440 -30,-486'],
  ['hair', 'mid', '-4,-606 14,-602~ 28,-584~ 29,-558 34,-532 58,-508 84,-486 50,-492 24,-502 -22,-502 -48,-494 -76,-488 -52,-510 -34,-534 -30,-560 -30,-584~ -18,-602~'], ['hair light', 'light', '-4,-606 -18,-602~ -30,-584~ -30,-560 -34,-534 -52,-510 -76,-488 -48,-494 -26,-506 -20,-540 -20,-572 -10,-592'],
  ['neck', 'mid', '-12,-534 12,-534 18,-512 0,-504 -18,-512'], ['face of light', 'core', '-6,-593 7,-588~ 15,-572 16,-550 9,-531 -2,-521 -14,-530 -21,-548 -22,-570 -17,-587~'], ['face shade', 'mid', '7,-588~ 15,-572 16,-550 9,-531 -2,-521 3,-532 5,-549 2,-567 5,-577'],
] };


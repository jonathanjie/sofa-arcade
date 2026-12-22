// Figures only these three pictures need. Same format as the kit: [name, colour role, points, options].
import * as K from '../kit/index.mjs';
const { C, g, draw, poly, stipple, line } = K;
const H = K.heads;

// flat facet and sprayed facet: the two brushes used for all scenery here
export const F = (pts, fill, o) => poly(pts, fill, o);
export const S = (pts, color, st, k = 0.9) => stipple(pts, color, st, { k });

// Joints between big floor slabs, running to the vanishing point above (vx, y0). Thin and quiet, for floors under captions.
export function flags(vx, y0, color, op = .6) {
  const o = [], ys = [0, 26, 66, 124, 204, 320].map(v => y0 + v), at = (u, y) => vx + u * (y - y0 + 190) / 190;
  ys.slice(1).forEach((y, k) => o.push(line([{ x: -30, y: y - 2 }, { x: 500, y: y + 2 }, { x: 1100, y: y - 1 }, { x: 1710, y: y + 2 }], color, 1.4 + k * .5)));
  ys.slice(0, -1).forEach((y, k) => { for (let i = -9; i <= 9; i++) { const u = (i + (k % 2 ? .5 : .06) + ((i * 7 + k * 3) % 5) * .05) * 190; o.push(line([{ x: at(u, y), y }, { x: at(u, ys[k + 1]), y: ys[k + 1] }], color, 1.4 + k * .5)); } });
  return g('floor slabs', o, `opacity="${op}"`);
}

// ---- Mary expecting, riding. Same coordinates as the kit's walking donkey, so it sits on the same saddle.
const drop = new Set(['child', 'hand', 'fore arm', 'sleeve far', 'robe front']);
const riding = K.maryRiding.layers.filter(l => !drop.has(l[0]));
const cut = riding.findIndex(l => l[0] === 'upper arm'), lapEnd = riding.findIndex(l => l[0] === 'foot');
export const maryExpecting = { ...K.maryRiding, name: 'Mary expecting, riding', layers: [
  ...riding.slice(0, cut),
  ['belly', 'robe', '492,478 508,486 526,500~ 548,520~ 558,544~ 552,568~ 524,584 470,586 462,530 474,490'],
  ['belly light', 'robeLit', '508,486 526,500~ 548,520~ 558,544~ 552,568~ 540,574 540,546~ 526,520~ 506,502'],
  ...riding.slice(cut, lapEnd),
  ['fore arm', 'robeLit', '428,572 456,572 482,560~ 512,542 518,558 486,578~ 452,588 434,588'],
  ['hand', 'skin', '508,543 528,536~ 546,540 554,549 540,553 522,558 512,558'],
  ...riding.slice(lapEnd),
] };
export const maryExpectingOnDonkey = (o = {}) => { const s = o.h / 474, q = { ...o, s, h: undefined };
  return g('Mary on the donkey', [draw(K.donkeyWalk, { ...q, tones: o.donkeyTones }), draw(maryExpecting, { ...q, tones: o.maryTones })]); };

// ---- small travellers for the road, 200 units tall. Read well from 30 to 130 px.
const tr = { cloak: C.navyMid, cloakLit: C.sand, robe: C.stone, skin: C.skinDark, line: C.navy, wood: C.rust, pack: C.rust, packLit: C.amberDeep };
const legs = [['back leg', 'skin', '42,160 58,160 40,186 50,197 24,199 26,186'], ['front leg', 'skin', '76,160 90,160 95,186 112,197 88,200 82,186']];
export const walkerPack = { name: 'traveller with a pack', anchor: [60, 200], height: 206, tones: tr, layers: [
  ['staff', 'wood', '122,72 112,200', { line: 4 }], ...legs,
  ['robe', 'robe', '56,46 76,50 86,84 98,172 60,176 44,120'],
  ['cloak', 'cloak', '40,52 62,42 74,54 80,92 76,130 62,176 22,170 30,120 34,74'], ['cloak light', 'cloakLit', '40,52 34,74 30,120 22,170 36,172 42,120 48,74'],
  ['pack', 'pack', '14,58~ 34,40~ 50,52~ 48,84~ 30,98~ 10,86~'], ['pack light', 'packLit', '14,58~ 34,40~ 40,46 24,64 16,88 10,86~'],
  ['arm', 'cloak', '64,60 80,82 104,92 116,98 112,106 76,104 60,86'], ['head', 'HEAD', H.keffiyeh, { x: 64, y: 48, s: .39, rot: 8 }],
] };
export const walkerWoman = { name: 'woman travelling', anchor: [60, 200], height: 200, tones: { ...tr, cloak: C.crimsonDeep, cloakLit: C.sand }, layers: [
  ...legs, ['robe', 'robe', '58,50 74,52 84,90 100,176 34,178 46,110'],
  ['veil', 'cloak', '60,2~ 74,6~ 80,20 74,34 78,60 82,100 70,140 24,152 32,100 40,50~ 46,14~'], ['veil light', 'cloakLit', '60,2~ 46,14~ 40,50~ 32,100 24,152 38,148 46,100 52,50 56,20'],
  ['face', 'skin', '68,12 78,14 82,26 76,36 68,36'], ['arm', 'cloak', '70,70 92,92 104,92 104,100 84,106 66,96'], ['bundle', 'pack', '88,74~ 108,72~ 116,86~ 108,100~ 90,100~ 82,86~'],
] };
export const walkerChild = { name: 'child on the road', anchor: [50, 120], height: 122, tones: { ...tr, cloak: C.sand }, layers: [
  ['legs', 'skin', '36,94 46,94 38,112 44,119 28,120 28,110'], ['legs', 'skin', '56,94 66,94 68,112 78,119 60,120 60,110'],
  ['tunic', 'cloak', '40,36 58,36 66,60 74,98 26,98 32,60'], ['shade', 'robe', '52,36 58,36 66,60 74,98 54,98'], ['arm', 'cloak', '40,42 22,28 14,16 20,12 32,24 48,40'],
  ['head', 'skin', '40,8~ 54,6~ 62,16 62,28 52,36~ 40,30~'], ['hair', 'line', '40,8~ 54,4~ 62,14 50,18 46,32 36,28~ 36,14~'],
] };

// ---- wise man on his knees, bent low, both hands holding out his gift. Ground y=300.
const bent = (gift, head, tones, gs = 1.25) => ({ name: 'wise man bent low with gift', anchor: [150, 300], height: 236, tones: { ...K.MAGI.crimson, skinShade: '#4a2a24', skinGlow: '#a8623a', ...tones }, layers: [
  ['shoe', 'line', '-24,300 -28,286~ -8,274 16,280 34,300'],
  ['base', 'base', '4,300 14,270 30,244 44,196~ 76,140~ 128,98~ 188,78~ 236,84 262,112 262,170 282,238 294,300'],
  ['robe', 'robe', '200,190 244,178 276,228~ 292,280 294,300 176,300'], ['robe light', 'robeLit', '244,178 276,228~ 292,280 294,300 262,300 256,248 232,196'],
  ['robe spray', 'line', '200,190 232,196 256,248 262,300 176,300', { st: [214, 302, 226, 196], k: .85 }], ['hem', 'trim', '178,286 292,284 294,293 176,295'],
  ['cloak', 'cloak', '4,300 30,244 44,196~ 76,140~ 128,98~ 188,78~ 236,84 252,106 238,150 212,214 186,300'],
  ['cloak light', 'cloakLit', '30,244 44,196~ 76,140~ 128,98~ 188,78~ 236,84 246,100 196,102 144,124 100,164 68,220 26,262'],
  ['cloak shade', 'cloakShade', '26,262 68,220 100,180 74,300 4,300'],
  ['fold', 'line', '150,124 126,186 74,300 54,300 100,196'], ['fold', 'line', '206,110 180,190 134,300 112,300 160,196'],
  ['cloak spray', 'line', '126,186 160,196 112,300 74,300', { st: [92, 304, 146, 176], k: .9 }], ['cloak spray', 'line', '180,190 224,178 186,300 134,300', { st: [156, 304, 206, 170], k: .8 }],
  ['collar', 'trim', '216,80 240,82 256,108 248,116 232,96 214,90'],
  ['head', 'HEAD', head, { x: 238, y: 100, s: .86, rot: 44 }],
  ['gift', 'PART', gift, { x: 372, y: 178, s: gs, rot: -3 }],
  ['far hand', 'skinShade', '336,172 358,168 398,170 414,168 418,173 404,182 340,186'],
  ['sleeve', 'cloak', '188,102 214,112 236,146 282,166 336,172 338,194 306,214 292,244 262,224 220,206 192,166'],
  ['sleeve light', 'cloakLit', '188,102 214,112 236,146 282,166 336,172 337,182 276,182 224,162 196,130'],
  ['sleeve shade', 'cloakShade', '192,166 224,178 276,192 338,190 338,194 306,214 292,244 262,224 220,206'],
  ['sleeve edge', 'trim', '328,171 337,172 339,194 308,214 294,244 286,240 300,210 330,192'],
  ['hand', 'skin', '334,175 348,175 356,162 364,152 370,154 369,166 366,178 388,181~ 408,176 412,181 398,188 384,197~ 358,201 336,194'], ['hand light', 'skinGlow', '366,178 388,181~ 408,176 412,181 390,187 362,184'], ['thumb light', 'skinGlow', '356,162 364,152 370,154 369,166 363,164'], ['finger', 'line', '374,192 392,188', { line: 1.4 }],
] });
export const bentGold = bent(K.casket, H.turban, K.MAGI.crimson), bentIncense = bent(K.censer, H.persianHat, K.MAGI.cream, 1.15);

// ---- Joseph asleep on his back, one knee drawn up, a hand on his chest. Ground y=200, head left.
const shutHead = (h, pts) => ({ ...h, layers: [...h.layers.filter(l => l[0] !== 'eye'), ['closed eye', 'hair', pts, { line: 2 }]] });
export const josephAsleep = { name: 'Joseph asleep on his mat', anchor: [340, 200], height: 180, tones: { cloak: C.slate, cloakLit: C.cream, cloakMid: C.sand, robe: C.stone, robeLit: C.cream, blanket: '#3b2630', blanketMid: C.amberDeep, blanketLit: C.amberLit, base: C.navy, line: C.navy, skin: '#6a3a2c', skinLit: C.creamLit, pack: C.rust, packLit: C.amber }, layers: [
  ['pillow', 'pack', '-10,200 -4,166~ 30,150~ 96,150 150,166 164,200'], ['pillow light', 'packLit', '30,150~ 96,150 150,166 120,168 70,160 10,172 -2,164~'],
  ['foot', 'skin', '600,180 624,170 640,152 645,134 652,125~ 661,127 663,137~ 671,148 672,176~ 668,196~ 656,200 604,200'], ['foot light', 'skinLit', '600,180 624,170 640,152 645,134 652,125~ 661,127 663,137 654,142 648,164 628,180 606,188'],
  ['base', 'base', '126,160 150,120 186,98~ 236,86~ 290,92 344,108 392,96 446,46 474,22~ 496,24 520,60 560,126 612,168 632,186 632,200 120,200'],
  ['cloak body', 'cloak', '136,150 154,120 186,98~ 236,86~ 290,92 344,108 392,96 446,46 474,22~ 496,24 520,60 560,126 612,168 630,188 628,200 130,200'],
  ['chest light', 'cloakMid', '154,120 186,98~ 236,86~ 290,92 344,108 330,122 280,116 230,118 176,136'], ['chest bright', 'cloakLit', '186,98~ 236,86~ 290,92 344,108 290,104 236,100 198,110'],
  ['blanket', 'blanket', '330,122 344,108 392,96 446,46 474,22~ 496,24 520,60 560,126 612,168 630,188 628,200 262,200 300,170'],
  ['thigh', 'blanketMid', '336,116 344,108 392,96 446,46 474,22~ 470,60 430,110 380,140 330,150'],
  ['shin', 'blanketLit', '474,22~ 496,24 520,60 560,126 612,168 630,188 592,182 536,142 500,84'],
  ['fold', 'line', '474,30 480,90 462,150 420,200 398,200 444,140 462,84'], ['fold', 'line', '344,110 356,140 330,176 280,200 252,200 316,166'], ['fold', 'line', '500,90 520,150 516,200 500,200 500,150'],
  ['fall', 'blanketMid', '536,142 592,182 628,192 628,200 536,200 530,166'], ['body spray', 'line', '130,160 330,150 380,140 460,150 540,160 628,200 130,200', { st: [330, 204, 330, 130], k: 1.1 }],
  ['head', 'HEAD', shutHead(H.bare, '68,49 73,52~ 78,49'), { x: 154, y: 152, s: 1.02, rot: -74 }],
  ['shoulder cloth', 'cloak', '112,200 122,176 142,166 166,152 196,150 200,200'],
  ['collar', 'robeLit', '134,150 150,122 168,112 176,122 160,140 150,162'],
  ['sleeve', 'cloakMid', '160,132 196,120 226,138 262,150 300,122 318,132 304,160 268,184 226,184 180,170'], ['sleeve light', 'cloakLit', '160,132 196,120 226,138 262,150 300,122 310,127 268,164 220,156 184,140'],
  ['hand', 'skin', '296,122 316,106 340,100 362,104 366,112 342,116 326,130 310,136'], ['hand light', 'skinLit', '296,122 316,106 340,100 362,104 340,107 320,114 304,126'],
] };

// ---- Mary and the child asleep together. Ground y=150, heads left.
const womanHead = { name: 'Mary, eyes closed', anchor: [44, 116], height: 116, tones: { skin: C.skinDark, skinLit: C.sand, hair: C.hair, veil: C.crimson, veilLit: C.crimsonLit, veilShade: C.crimsonDeep }, layers: [
  ['neck', 'veilShade', '34,76 52,82 50,112 26,118'], ['face', 'skin', '44,24 72,20 78,34 77,43 85,60 78,65 80,73 77,82 70,90~ 58,90 44,76'],
  ['face light', 'skinLit', '72,20 78,34 77,43 85,60 78,65 80,73 77,82 70,90 70,78 73,66 74,58 70,44'], ['closed eye', 'hair', '65,49 71,52~ 76,49', { line: 2.2 }],
  ['hair', 'hair', '74,22 68,14 50,16 42,30 44,56 52,40 62,28'],
  ['veil', 'veil', '80,28 74,8 56,-2~ 34,2~ 14,20~ 4,56 0,96 6,118 60,126 50,100 46,66 52,36 66,22'], ['veil light', 'veilLit', '80,28 74,8 56,-2~ 34,2~ 26,12 50,12 66,22'], ['veil shade', 'veilShade', '14,20 24,40 20,84 18,120 6,118 0,96 4,56'],
] };
const kid = K.childSitting.layers.find(l => l[0] === 'head')[2], kidAsleep = shutHead(kid, '51,31 54,33~ 57,31');
export const maryChildAsleep = { name: 'Mary and the child asleep', anchor: [220, 150], height: 150, tones: { robe: C.crimson, robeLit: C.crimsonLit, robeShade: C.crimsonDeep, cloth: C.cream, clothShade: C.stone, base: C.navy, line: C.navy, skin: C.skinDark, mat: C.rust }, layers: [
  ['pillow', 'mat', '-6,150 -2,122~ 24,112~ 74,114 100,150'],
  ['body', 'robe', '80,130 104,84~ 140,62~ 176,62 220,78 270,52~ 306,44~ 340,62 392,110 440,136 444,150 70,150'],
  ['body light', 'robeLit', '104,84~ 140,62~ 176,62 220,78 270,52~ 306,44~ 340,62 392,110 440,136 380,116 330,76 300,62 262,74 222,98 172,80 130,86'],
  ['fold', 'line', '222,84 230,112 206,150 188,150 214,112'], ['fold', 'line', '308,54 316,96 290,150 270,150 300,96'], ['fold', 'line', '342,72 364,112 356,150 342,150 348,112'],
  ['body shade', 'robeShade', '222,98 230,112 262,90 300,96 270,150 206,150'], ['spray', 'line', '80,130 230,112 330,104 440,136 444,150 70,150', { st: [240, 154, 240, 92], k: 1 }],
  ['head', 'HEAD', womanHead, { x: 98, y: 116, s: .8, rot: -58 }],
  ['arm', 'robe', '108,104 136,98~ 170,116 206,128 200,144 150,138 112,132'], ['arm light', 'robeLit', '108,104 136,98~ 170,116 206,128 204,133 160,126 124,114'],
  ['child wrap', 'cloth', '170,122 190,104~ 222,96~ 262,106 306,128 322,150 164,150'], ['child wrap shade', 'clothShade', '170,130 216,120 306,136 322,150 164,150'], ['wrap fold', 'line', '226,98 240,122 226,150 216,150 226,122'],
  ['child head', 'PART', kidAsleep, { x: 184, y: 124, s: 1.02, rot: -62 }],
  ['near arm', 'robe', '204,150 214,134~ 236,120 262,116 270,130 250,140 232,150'], ['near arm light', 'robeLit', '214,134~ 236,120 262,116 265,121 240,127 220,140'], ['hand', 'skin', '260,114 282,112 296,120 290,128 266,130'],
] };

// ---- the angel of the dream: a tall presence inside a torn-open light, one arm reaching down to the sleeper. Faces left.
// 600 tall, chest at about (0,-420). No face, no feathers; the robe breaks into shards of light before it reaches the ground.
const A = { core: C.white, light: C.creamLit, mid: '#ffdc8c', deep: C.amberLit, edge: C.amber };
export const dreamAngelFigure = { name: 'angel in the light', anchor: [0, 0], height: 600, tones: A, layers: [
  ['robe', 'light', '-34,-500 -58,-440 -54,-360 -66,-260 -88,-140 -122,-20 -160,66 -84,58 -40,80 14,62 60,78 104,56 146,60 108,-60 86,-180 72,-310 62,-420 40,-500'],
  ['robe shade', 'mid', '40,-500 62,-420 72,-310 86,-180 108,-60 146,60 104,56 80,-60 56,-200 40,-330 24,-400'],
  ['fold', 'deep', '-14,-350 -30,-210 -66,-60 -92,60 -84,58 -66,66 -46,-50 -24,-200'], ['fold', 'deep', '16,-330 22,-190 30,-60 38,70 60,78 52,-50 34,-200'],
  ['hem dissolving into light', 'deep', '-54,-360 -66,-260 -88,-140 -122,-20 -160,66 -84,58 -40,80 14,62 60,78 104,56 146,60 108,-60 86,-180 72,-310', { st: [0, 84, 0, -130], k: 1 }],
  ['core', 'core', '-34,-490 22,-490 20,-400 2,-260 -30,-110 -60,-20 -40,-180 -30,-330 -48,-430'],
  ['far arm', 'mid', '34,-486 76,-470 106,-410 120,-330 122,-244 88,-258 70,-340 48,-400'], ['far hand', 'light', '92,-258 114,-250 112,-222 104,-200 97,-204 92,-228'],
  ['reaching hand', 'core', '-244,-342 -272,-338 -300,-322 -330,-300 -344,-284 -338,-281 -316,-291 -327,-275 -320,-272 -294,-290 -280,-295 -284,-277 -276,-275 -263,-297 -250,-308'],
  ['reaching arm', 'light', '-30,-496 -62,-484~ -120,-430 -186,-372 -252,-344 -258,-314 -252,-268 -238,-226 -190,-268 -124,-330 -60,-384'], ['reaching sleeve', 'mid', '-252,-344 -258,-314 -252,-268 -238,-226 -190,-268 -124,-330 -170,-326 -214,-308'],
  ['shoulders', 'light', '-20,-512 16,-512 52,-494 76,-466 40,-428 0,-404 -40,-424 -72,-476 -48,-498'],
  ['head', 'light', '-6,-608~ 14,-602~ 28,-582~ 30,-552 44,-512 24,-494 -22,-500 -36,-540 -34,-576~ -22,-600~'], ['face of light', 'core', '-8,-606~ -26,-592~ -34,-566 -34,-540 -20,-508 6,-506 12,-544 10,-580~'],
] };

// ---- the young child on Mary's lap: bare shins hang over her knee, one arm held out to the gift. Same frame as the kit's sitting child.
const CS = K.childSitting, noFeet = CS.layers.filter(l => !['feet', 'arm'].includes(l[0]));
const childOnLap = { ...CS, name: 'young child on the lap', layers: [
  ['far shin', 'skinShade', '96,112 110,110 116,134 132,144 132,150 108,150 100,132'], ['near shin', 'skin', '82,116 98,114 102,140 118,151 118,157 92,157 88,138'],
  ['arm', 'skin', '80,76 100,76 112,69 128,64 131,68 121,75 130,76 129,81 114,83 100,90 80,92'], ...noFeet,
], tones: { ...CS.tones, skinShade: '#4a2a24' } };
export const maryAndYoungChild = { ...K.maryWithYoungChild, layers: K.maryWithYoungChild.layers.map(l => l[0] === 'child' ? ['child', 'PART', childOnLap, l[3]] : l[0] === 'hand' ? ['hand', 'skin', '1218,667 1238,662~ 1254,665 1266,672 1264,676 1250,674 1262,680 1258,684 1242,682 1222,681'] : l) };

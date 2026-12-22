// The three wise men: standing with gifts, bowing low, offering, and riding. All face right.
import { C } from './palette.mjs';
import { draw, g } from './geom.mjs';
import * as H from './heads.mjs';
import { camelWalk } from './animals.mjs';

const t = { base: C.navy, line: C.navy, trim: C.amber, gift: C.amber, giftShade: C.amberDeep, giftLine: C.navy };
export const MAGI = { // one colour set each, so a wise man is the same man in every picture
  crimson: { ...t, cloak: C.crimson, cloakLit: C.crimsonLit, cloakShade: C.crimsonDeep, robe: C.sand, robeLit: C.cream },
  cream: { ...t, cloak: C.sand, cloakLit: C.cream, cloakShade: C.stone, robe: C.crimson, robeLit: C.crimsonLit },
  amber: { ...t, cloak: C.amber, cloakLit: C.amberLit, cloakShade: C.amberDeep, robe: C.stone, robeLit: C.cream },
};
// gifts, 60 wide, resting on hands at (30,40): dark panels in gold edges, like the chests of the old comics
export const casket = { name: 'casket of gold', anchor: [30, 41], height: 42, tones: t, layers: [
  ['box', 'gift', '0,16 6,3~ 18,-1 47,-2 57,3~ 63,15 62,41 0,42'], ['side', 'giftShade', '0,16 6,3~ 18,-1 21,14 20,42 0,42'], ['lid panel', 'giftLine', '25,12 23,3 46,2 54,5~ 57,12'], ['panel', 'giftLine', '25,20 58,19 57,37 25,38'], ['side panel', 'giftLine', '4,20 16,19 16,38 4,38'],
  ['ray', 'gift', '41,36 28,29 39,31'], ['ray', 'gift', '41,36 33,22 41,30'], ['ray', 'gift', '41,36 49,22 44,31'], ['ray', 'gift', '41,36 55,29 45,32'] ] };
export const jar = { name: 'jar of myrrh', anchor: [30, 54], height: 60, tones: t, layers: [
  ['jar', 'gift', '16,6 44,6 42,16 54,28~ 50,46~ 42,54 18,54 10,46~ 6,28~ 18,16'], ['jar dark', 'giftLine', '10,30 30,34 51,30 47,46~ 40,51 20,51 13,46~'], ['jar light', 'gift', '36,33 44,32 41,50 34,51'], ['jar shade', 'giftShade', '16,6 25,6 25,16 15,27 6,28 18,16'], ['stopper', 'giftLine', '20,6 24,-4 36,-4 40,6'], ['knob', 'gift', '24,-4 26,-11 34,-11 36,-4'] ] };
export const censer = { name: 'bowl of incense', anchor: [30, 42], height: 60, tones: t, layers: [
  ['bowl', 'gift', '0,14 60,14 52,32~ 38,38 46,43 14,43 22,38 8,32~'], ['bowl dark', 'giftLine', '8,19 53,19 46,30~ 30,34 14,30~'], ['bowl light', 'gift', '34,18 44,18 38,33 32,34'], ['dome', 'gift', '8,14 18,-1~ 30,-7~ 42,-1~ 52,14'], ['dome dark', 'giftLine', '14,12 22,0~ 28,-3 26,12'], ['dome dark', 'giftLine', '31,12 32,-3 39,1~ 45,12'], ['knob', 'gift', '26,-6 28,-14 33,-14 35,-6'] ] };

const standing = (gift, head, { tilt = 3 } = {}) => ({ name: 'wise man standing', anchor: [130, 500], height: 516, tones: MAGI.crimson, layers: [
  ['shoe', 'line', '176,484 208,480 226,492 226,500 172,500'], ['shoe', 'line', '100,488 132,484 146,494 146,500 96,500'],
  ['base', 'base', '124,88 100,96~ 78,118~ 62,190 44,320 14,494 60,500 222,496 224,440 214,330 208,262 230,226 246,206 236,186 206,164 192,126~ 176,98 158,88'],
  ['robe front', 'robe', '176,106 190,130 196,176 204,240 212,330 222,440 220,492 168,494 172,400 166,300 160,200 162,130'], ['robe light', 'robeLit', '190,130 196,176 204,240 212,330 222,440 220,492 200,493 200,400 192,300 184,200 180,140'],
  ['side fold', 'line', '186,250 196,340 204,493 190,494 188,380'], ['robe spray', 'line', '168,494 172,400 166,300 192,300 200,400 200,493', { st: [184, 494, 180, 320], k: .75 }], ['hem', 'trim', '168,474 221,472 221,480 168,483'], ['sash', 'trim', '162,232 204,228 206,242 163,248'], ['sash end', 'trim', '186,244 198,243 204,310 190,316'],
  ['cloak', 'cloak', '124,88 102,96~ 80,118~ 64,190 46,320 16,494 104,500 122,390 138,280 150,190 160,120 156,92'], ['cloak front', 'cloak', '156,92 176,100 170,170 152,300 140,400 134,498 112,498 126,380 142,270 152,180'],
  ['cloak light', 'cloakLit', '124,88 156,92 140,112 112,130 92,190 76,300 48,430 46,320 64,190 80,118~ 102,96~'],
  ['fold', 'line', '140,112 126,220 96,360 66,498 40,498 78,330 112,200'], ['fold', 'line', '150,214 142,320 128,420 118,498 110,498 116,400 132,300'], ['cloak shade', 'cloakShade', '112,210 84,330 48,498 16,494 40,380 80,280'],
  ['cloak spray', 'line', '104,300 72,440 62,498 104,498 118,360 128,250', { st: [84, 500, 116, 300], k: .85 }], ['cloak spray', 'line', '16,494 40,380 60,360 48,498', { st: [30, 500, 50, 380], k: .7 }],
  ['cloak hem', 'trim', '20,474 58,480 56,487 18,481'], ['cloak hem', 'trim', '66,482 108,484 107,491 64,489'],
  ['gift', 'PART', gift, { x: 238, y: 188, s: 1.05 }],
  ['hand', 'skin', '204,184 226,186 250,184 262,188 254,198 230,202 206,202'], ['hand light', 'skinLit', '226,186 250,184 262,188 254,191 232,190'],
  ['sleeve', 'cloak', '146,116 170,122~ 188,156 214,180 212,206 196,250 172,262 160,222 146,190'], ['sleeve light', 'cloakLit', '170,122 188,156 214,180 213,194 184,178 162,146 150,120'], ['sleeve shade', 'cloakShade', '150,150 170,190 202,210 196,250 172,262 160,222 146,190'],
  ['sleeve edge', 'trim', '214,180 212,206 196,250 188,254 204,206 206,180'], ['collar', 'trim', '122,88 146,80 172,98 166,106 144,92 126,97'],
  ['head', 'HEAD', head, { x: 142, y: 100, s: .82, rot: tilt }],
] });
export const wiseGold = standing(casket, H.turban), wiseIncense = { ...standing(censer, H.persianHat), tones: MAGI.cream }, wiseMyrrh = { ...standing(jar, H.elderTurban, { tilt: 14 }), tones: MAGI.amber };
// looking up, one arm raised to point at the star
const pointing = head => { const S = standing(casket, head, { tilt: -20 }); return { ...S, name: 'wise man pointing at the star', layers: [...S.layers.map(l => l[0] === 'base' ? ['base', 'base', '124,88 100,96~ 78,118~ 62,190 44,320 14,494 60,500 222,496 224,440 214,330 206,230 192,126~ 176,98 158,88'] : l).filter(l => !['gift', 'hand', 'hand light', 'sleeve', 'sleeve light', 'sleeve shade', 'sleeve edge'].includes(l[0])),
  ['arm down', 'cloak', '146,116 166,130 178,190 190,250 180,276 160,280 142,220'], ['arm down light', 'cloakLit', '156,122 166,130 178,190 190,250 184,266 168,200'], ['low hand', 'skin', '166,272 184,268 192,292 186,306 174,304 166,290'],
  ['arm', 'cloak', '142,112 164,104~ 200,96 252,62 268,78 262,120 246,170 222,150 186,158 154,154'], ['arm light', 'cloakLit', '164,104 200,96 252,62 260,70 214,112 176,122 146,118'], ['arm shade', 'cloakShade', '262,120 246,170 222,150 186,158 154,154 200,136 240,112'], ['arm edge', 'trim', '252,62 268,78 262,120 246,170 240,162 250,116 254,84'],
  ['hand', 'skin', '252,66 268,50 282,44 312,22 317,24 316,29 292,52 294,62 282,72 264,80'], ['hand light', 'skinLit', '252,66 268,50 282,44 312,22 317,24 290,46 274,56 258,72']] }; };
export const pointTurban = pointing(H.turban), pointHat = { ...pointing(H.persianHat), tones: MAGI.cream }, pointElder = { ...pointing(H.elderTurban), tones: MAGI.amber };

// face to the ground
const bow = head => ({ name: 'wise man bowing low', anchor: [210, 200], height: 178, tones: MAGI.crimson, layers: [
  ['shoe', 'line', '-10,200 -16,186~ 2,176 22,182 40,200'],
  ['base', 'base', '0,200 10,176 34,150 40,112~ 60,66~ 94,38~ 136,30~ 184,44~ 236,78 276,108 300,130 318,170 300,200'],
  ['robe', 'robe', '10,178 34,152 80,150 140,166 170,200 0,200'], ['robe spray', 'line', '10,178 34,152 80,150 140,166 170,200 0,200', { st: [90, 204, 80, 150], k: .8 }],
  ['cloak', 'cloak', '36,146 40,112~ 60,66~ 94,38~ 136,30~ 184,44~ 236,78 276,108 296,128 280,150 230,140 180,150 130,172 80,160'],
  ['cloak light', 'cloakLit', '42,108 60,66~ 94,38~ 136,30~ 184,44~ 236,78 276,108 296,128 250,112 200,86 150,66 104,66 66,90'],
  ['fold', 'line', '96,48 88,92 58,152 48,150 70,96'], ['fold', 'line', '150,48 154,100 124,168 104,164 134,104'], ['fold', 'line', '206,70 206,108 170,152 154,160 190,108'],
  ['cloak shade', 'cloakShade', '88,92 134,104 104,164 58,152'], ['cloak spray', 'line', '134,104 190,108 170,152 124,168', { st: [140, 170, 160, 100], k: .85 }], ['cloak spray', 'line', '206,108 262,124 280,150 230,140 180,148', { st: [230, 152, 236, 108], k: .8 }],
  ['train', 'cloakShade', '36,146 80,160 130,172 180,150 230,140 214,176 170,200 60,200 30,176'], ['train spray', 'line', '36,146 80,160 130,172 180,150 230,140 214,176 170,200 60,200 30,176', { st: [130, 204, 130, 146], k: .95 }],
  ['head', 'HEAD', head, { x: 262, y: 116, s: .74, rot: 96 }],
  ['far hand', 'skin', '350,182 380,180 404,188 408,196 350,198'],
  ['sleeve', 'cloak', '230,112 262,122 300,158 348,176 352,198 262,200 226,180 214,142'], ['sleeve light', 'cloakLit', '230,112 262,122 300,158 348,176 350,184 296,172 252,140'], ['sleeve shade', 'cloakShade', '214,142 250,162 300,186 352,192 352,198 262,200 226,180'], ['sleeve edge', 'trim', '340,173 349,176 353,198 343,198'],
  ['hand', 'skin', '350,184 376,186 400,192 402,200 350,200'], ['hand light', 'skinLit', '350,184 376,186 400,192 380,191 352,188'],
] });
export const bowTurban = bow(H.turban), bowHat = { ...bow(H.persianHat), tones: MAGI.cream }, bowElder = { ...bow(H.elderTurban), tones: MAGI.amber };

// on his knees, the gift held out in both hands
const offer = (gift, head) => ({ name: 'wise man kneeling with gift', anchor: [150, 340], height: 336, tones: MAGI.crimson, layers: [
  ['base', 'base', '136,92 112,98~ 84,124~ 62,190 44,260 8,320 0,340 250,340 262,330 258,300 240,262~ 214,244 222,216 252,196 270,182 252,164 214,150 200,120 184,98'],
  ['robe', 'robe', '190,120 206,160 212,240 240,262~ 258,300 262,336 176,340 168,280 170,190'], ['robe light', 'robeLit', '206,200 212,240 240,262~ 258,300 262,336 232,338 226,290 204,250'], ['robe spray', 'line', '176,340 168,280 204,250 226,290 232,338', { st: [204, 340, 196, 260], k: .8 }], ['hem', 'trim', '176,326 261,322 262,330 176,334'],
  ['cloak', 'cloak', '136,92 112,98~ 84,124~ 62,190 44,260 8,320 0,340 164,340 172,260 178,180 184,120 178,98'], ['cloak light', 'cloakLit', '136,92 178,98 160,116 124,128 98,176 80,240 44,300 8,322 44,260 62,190 84,124~ 112,98~'],
  ['fold', 'line', '152,122 138,190 108,262 60,340 40,340 92,260 122,186'], ['fold', 'line', '168,160 162,240 138,340 124,340 148,240'], ['cloak shade', 'cloakShade', '92,250 40,340 0,340 8,322 44,300'], ['cloak spray', 'line', '108,262 60,340 124,340 148,240 146,180', { st: [94, 342, 140, 220], k: .85 }],
  ['gift', 'PART', gift, { x: 276, y: 168, s: .95, rot: -4 }],
  ['hand', 'skin', '240,162 262,166 286,164 298,168 290,178 266,182 242,180'], ['hand light', 'skinLit', '262,166 286,164 298,168 288,171 266,170'],
  ['sleeve', 'cloak', '160,118 186,122~ 208,146 250,160 248,184 226,226 204,236 188,206 164,180'], ['sleeve light', 'cloakLit', '186,122 208,146 250,160 249,172 210,162 178,142 164,120'], ['sleeve shade', 'cloakShade', '168,152 196,182 238,190 226,226 204,236 188,206 164,180'], ['sleeve edge', 'trim', '250,160 248,184 226,226 218,230 238,184 242,158'],
  ['collar', 'trim', '136,92 160,86 184,100 178,108 158,97 140,101'],
  ['head', 'HEAD', head, { x: 160, y: 104, s: .82, rot: 14 }],
] });
export const offerTurban = offer(casket, H.turban), offerHat = { ...offer(censer, H.persianHat), tones: MAGI.cream }, offerElder = { ...offer(jar, H.elderTurban), tones: MAGI.amber };

// rider only: same coordinates as the walking camel
const rider = head => ({ name: 'rider', anchor: camelWalk.anchor, height: 470, tones: MAGI.crimson, layers: [
  ['base', 'base', '704,408 740,396 770,416 780,456 800,462 802,486 818,492 830,534 812,566 800,600 760,590 700,600 640,590 588,668 622,580 660,500 690,430'],
  ['cloak', 'cloak', '706,410 740,398 770,416 748,424 726,436 700,482 640,560 622,580 660,500 690,430'], ['cloak', 'cloak', '748,420 744,440 716,516 690,546 780,504 790,514 750,548 680,580 636,616 586,670 620,582 660,552 706,486 730,440'],
  ['cloak light', 'cloakLit', '730,440 706,486 660,552 620,582 604,628 660,580 712,516 744,440'], ['cloak', 'cloak', '750,424 768,418 760,460 754,500 790,512 760,512 736,520'],  ['lap', 'cloak', '760,520 790,512 814,540 822,566 780,570 740,584 700,592 746,548'], ['lap light', 'cloakLit', '790,512 814,540 822,566 804,564 796,540'],
  ['cloak spray', 'line', '680,580 636,616 586,670 604,628 660,580', { st: [600, 670, 676, 580], k: .6 }], ...(head === H.turban ? [0] : []).map(() => ['streamer', 'cloak', '726,382 700,384~ 672,382 630,400 650,388 670,378~ 700,379~']),
  ['arm', 'cloakShade', '766,438 782,456 800,462 802,484 780,490 764,470'], ['hand', 'skin', '798,464 812,462 816,470 810,478 800,480'], ['rein', 'line', '812,470 840,500~ 866,498', { line: 2 }],
  ['head', 'HEAD', head, { x: 748, y: 408, s: .56 }],
] });
export const RIDERS = [[H.turban, MAGI.crimson], [H.persianHat, MAGI.cream], [H.elderTurban, MAGI.amber]];
export const magusOnCamel = (o = {}) => { const [h, tones] = RIDERS[o.who || 0], s = o.s ?? (o.h || 470) / 470, q = { ...o, s, h: undefined };
  return g('wise man on camel', [draw(camelWalk, { ...q, tones: o.camelTones }), draw(rider(h), { ...q, tones: { ...tones, ...o.riderTones } })]); };
export { rider };

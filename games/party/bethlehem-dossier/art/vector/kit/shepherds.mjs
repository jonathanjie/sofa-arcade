// Shepherds: standing, kneeling, thrown back in fear, shielding, running, and seen from behind. All face right.
import { C } from './palette.mjs';
import * as H from './heads.mjs';
import { openHand, sideHand } from './hands.mjs';
const t = { base: C.navy, line: C.navy, cloak: C.sand, cloakLit: C.cream, cloakShade: C.stone, robe: C.stoneDark, robeLit: C.sand, wood: '#8d5426', belt: C.amberDeep };
export const SHEPHERD = { sand: t,
  rust: { ...t, cloak: C.amberDeep, cloakLit: C.amberLit, cloakShade: C.rust, robe: C.stone, robeLit: C.cream },
  slate: { ...t, cloak: C.slate, cloakLit: C.cream, cloakShade: C.navyMid, robe: C.stone, robeLit: C.sand },
  crimson: { ...t, cloak: C.crimson, cloakLit: C.crimsonLit, cloakShade: C.crimsonDeep, robe: C.stone, robeLit: C.cream } };
const crook = (x, y0, y1, dx = 0, w = 7) => ['crook', 'wood', `${x - dx},${y1} ${x},${y0 + 34} ${x + 3},${y0 + 12}~ ${x + 20},${y0}~ ${x + 36},${y0 + 14}~ ${x + 32},${y0 + 34}`, { line: w, part: 'crook' }];
const foot = (x, y, role = 'skin') => [['foot', role, `${x},${y - 34} ${x + 18},${y - 34} ${x + 19},${y - 14} ${x + 42},${y - 4} ${x + 42},${y} ${x - 3},${y}`], ['sandal', 'line', `${x - 5},${y - 3} ${x + 44},${y - 3} ${x + 44},${y + 3} ${x - 5},${y + 3}`], ['strap', 'line', `${x},${y - 24} ${x + 18},${y - 14}`, { line: 3 }]];

export const shepherdStanding = { name: 'shepherd standing', anchor: [120, 440], height: 452, tones: t, layers: [
  crook(224, 0, 440, 26), ...foot(82, 440), ...foot(138, 440),
  ['base', 'base', '104,84 82,92~ 60,122 44,220 22,392 66,410 186,404 180,300 174,232 192,226 214,214 216,196 184,190 172,140 154,100 138,86'],
  ['robe', 'robe', '144,100 170,140 176,220 182,300 188,404 108,410 112,280 130,180'], ['robe light', 'robeLit', '170,140 176,220 182,300 188,404 162,406 160,300 154,220 152,150'], ['robe spray', 'line', '108,410 112,280 154,220 160,300 162,406', { st: [130, 412, 134, 270], k: .8 }], ['belt', 'belt', '126,226 176,220 177,232 124,239'],
  ['cloak', 'cloak', '104,84 82,92~ 60,122 44,220 22,392 78,408 98,290 118,190 138,120 136,88'], ['cloak light', 'cloakLit', '104,84 136,88 126,104 96,120 78,180 64,270 38,396 22,392 44,220 60,122 82,92~'],
  ['fold', 'line', '122,110 110,180 84,280 62,406 48,402 72,280 98,180'], ['cloak spray', 'line', '110,180 84,280 62,406 78,408 98,290 118,190', { st: [70, 410, 108, 240], k: .85 }],
  ['sleeve', 'cloak', '126,110 146,112~ 164,150 200,190 196,216 164,226 142,198 128,160'], ['sleeve light', 'cloakLit', '146,112 164,150 200,190 198,202 166,182 140,140 130,112'], ['sleeve shade', 'cloakShade', '132,160 160,200 194,212 164,226 142,198'],
  ['hand', 'skin', '196,190 214,186 226,186 230,196 226,210 212,214 198,212'], ['hand light', 'skinLit', '214,186 226,186 230,196 222,193'],
  ['collar', 'cloakLit', '98,88 122,78~ 146,92 154,108 130,96 106,98'], ['head', 'HEAD', H.headband, { x: 124, y: 96, s: .8, rot: 2 }],
] };
export const shepherdLooking = { ...shepherdStanding, name: 'shepherd looking up', layers: shepherdStanding.layers.map(l => l[1] === 'HEAD' ? ['head', 'HEAD', H.keffiyeh, { x: 122, y: 98, s: .8, rot: -24 }] : l) };

// on both knees, hands open, crook laid down
export const shepherdKneeling = { name: 'shepherd kneeling', anchor: [130, 320], height: 318, tones: t, layers: [
  ['shoe', 'line', '-8,320 -14,300~ 8,296 40,306 48,320'],
  ['base', 'base', '118,88 96,94~ 70,120 54,190 40,250 10,300 4,320 214,320 222,300 212,260~ 194,240 198,206 224,192 246,176 226,162 194,156 182,120 160,92'],
  ['robe', 'robe', '164,104 184,150 188,210 194,240 212,260~ 222,300 218,320 118,320 120,250 140,170'], ['robe light', 'robeLit', '184,150 188,210 194,240 212,260~ 222,300 218,320 192,320 188,280 172,240 170,170'], ['robe spray', 'line', '118,320 120,250 172,240 188,280 192,320', { st: [150, 322, 150, 240], k: .85 }], ['belt', 'belt', '136,216 188,208 190,220 134,229'],
  ['cloak', 'cloak', '118,88 96,94~ 70,120 54,190 40,250 10,300 4,320 100,320 118,240 134,170 152,110 150,90'], ['cloak light', 'cloakLit', '118,88 150,90 138,108 108,124 88,180 74,240 40,290 10,302 40,250 54,190 70,120 96,94~'],
  ['fold', 'line', '136,114 122,180 98,250 64,320 46,320 80,250 106,180'], ['cloak spray', 'line', '122,180 98,250 64,320 100,320 118,240 134,170', { st: [84, 322, 122, 210], k: .85 }], ['cloak shade', 'cloakShade', '78,250 46,320 4,320 10,302 40,290'],
  ['far hand', 'PART', sideHand, { x: 212, y: 164, s: .5, rot: 52 }],
  ['sleeve', 'cloak', '140,112 162,116~ 180,148 226,162 222,186 184,198 160,180 142,150'], ['sleeve light', 'cloakLit', '162,116 180,148 226,162 225,172 184,166 154,136 144,114'], ['sleeve shade', 'cloakShade', '146,152 178,184 222,182 184,198 160,180'],
  ['hand', 'PART', sideHand, { x: 218, y: 175, s: .56, rot: 66 }],
  ['collar', 'cloakLit', '112,92 136,82~ 160,96 168,112 144,100 120,102'], ['head', 'HEAD', H.bare, { x: 140, y: 100, s: .8, rot: 12 }],
] };
// kneeling with a lamb across his arms
import { sheepLie } from './animals.mjs';
export const shepherdWithLamb = { ...shepherdKneeling, name: 'shepherd kneeling with a lamb', layers: [...shepherdKneeling.layers.slice(0, -2).filter(l => l[0] !== 'far hand' && l[0] !== 'hand' && l[0] !== 'hand light'), ['lamb', 'PART', sheepLie, { x: 206, y: 178, s: .84, rot: -8 }], ['hand', 'skin', '176,172 206,176~ 236,170 246,178 222,190 184,190'], ...shepherdKneeling.layers.slice(-2, -1), ['head', 'HEAD', H.keffiyeh, { x: 140, y: 100, s: .8, rot: 14 }]] };

// knocked to the ground, leaning back on one hand, the other arm flung up against the light (light from the right)
export const shepherdFallen = { name: 'shepherd thrown back in fear', anchor: [210, 300], height: 292, tones: t, layers: [
  ['fallen crook', 'wood', '-40,296 60,290 250,300', { line: 6, part: 'crook' }],
  ['back hand', 'skin', '-6,286 8,270 24,264 36,274 34,300 -16,300'],
  ['far foot', 'skin', '404,288 402,262 410,246 420,250 424,300 406,300'], ['far sandal', 'line', '418,246 426,248 430,302 422,302'],
  ['far leg', 'cloakShade', '236,236 300,246 370,266 408,274 408,300 220,300'], ['far leg light', 'cloak', '236,236 300,246 370,266 408,274 408,282 360,276 290,264'],
  ['base', 'base', '100,92 78,104~ 60,136 36,200 14,264 40,284 70,240 86,232 84,276 104,300 300,300 344,296 342,262 318,176~ 296,156~ 272,168 234,226 196,238 184,180 170,124 146,96'],
  ['cloak behind', 'cloakShade', '78,104 60,136 36,200 10,250 -30,300 90,300 86,236 100,180'], ['cloak behind spray', 'line', '78,104 60,136 36,200 10,250 -30,300 90,300 86,236 100,180', { st: [20, 304, 70, 150], k: .95 }],
  ['back arm', 'cloak', '80,102~ 60,136 36,200 12,262 38,282 72,228 96,174 108,124'], ['back arm light', 'cloakLit', '80,103 102,92 112,106 92,154 72,228 64,192 74,144'], ['back arm spray', 'line', '36,200 12,262 38,282 72,228 66,190', { st: [24, 284, 66, 190], k: .85 }],
  ['tunic', 'robe', '112,100 146,98 170,128 184,182 198,238 156,286 92,288 84,232 98,162'], ['tunic light', 'robeLit', '138,98 170,128 184,182 198,238 178,262 160,192 138,134'], ['tunic spray', 'line', '92,288 84,232 98,162 160,192 178,262 156,286', { st: [100, 292, 144, 170], k: .85 }], ['belt', 'belt', '98,228 188,210 192,224 98,244'],
  ['near thigh', 'cloak', '296,156~ 318,176~ 342,262 346,298 308,298 298,240 282,200 246,254 190,292 116,300 92,286 160,260 212,226 262,172~'], ['thigh light', 'cloakLit', '296,156~ 318,176~ 342,262 346,298 326,298 318,246 296,188 276,178 230,222 212,226 262,172~'],
  ['thigh spray', 'line', '282,200 246,254 190,292 116,300 92,286 160,260 212,226 262,186', { st: [170, 304, 246, 200], k: .85 }], ['under knee', 'line', '282,200 298,240 308,300 206,300 246,254'],
  ['near foot', 'skin', '310,284 342,282 370,292 380,300 310,300'], ['near sandal', 'line', '306,298 382,298 382,304 306,304'], ['strap', 'line', '330,283 338,300', { line: 3 }],
  ['head', 'HEAD', H.keffiyeh, { x: 118, y: 104, s: .78, rot: -26 }],
  ['raised arm', 'cloak', '118,112 142,106~ 176,128 206,120 192,76 212,64 234,120 226,142 194,164 154,158 130,142'], ['raised arm light', 'cloakLit', '203,69 212,64 234,120 226,142 194,164 206,140 216,120'], ['raised arm fold', 'line', '176,128 206,120 212,130 186,148 146,142'],
  ['raised hand', 'PART', openHand, { x: 203, y: 74, s: .7, rot: -26 }],
] };
// on his feet, reeling backwards, arm across his face
export const shepherdReeling = { name: 'shepherd reeling back', anchor: [150, 430], height: 436, tones: SHEPHERD.rust, layers: [
  ['back foot', 'skin', '18,388 40,392 40,412 62,424 62,430 10,430'], ['back sandal', 'line', '6,427 64,427 64,433 6,433'],
  ['front foot', 'skin', '222,384 244,376 256,400 284,398 290,406 250,422 236,424'], ['front sandal', 'line', '234,424 252,424 294,406 296,411 254,431 236,431'],
  ['base', 'base', '86,92 62,104~ 48,140 50,200 44,280 4,392 48,408 120,350 214,392 262,384 236,300 204,232 196,190 206,140 170,100 130,88'],
  ['tunic', 'robe', '116,96 160,110 190,150 196,200 206,234 238,300 262,382 216,392 170,330 120,300 100,200'], ['tunic light', 'robeLit', '190,150 196,200 206,234 238,300 262,382 240,387 212,320 180,260 174,190'], ['tunic spray', 'line', '216,392 170,330 120,300 110,240 180,260 212,320 240,387', { st: [200, 394, 160, 250], k: .85 }], ['belt', 'belt', '108,230 196,212 202,226 108,246'],
  ['back leg cloth', 'cloakShade', '52,240 108,250 122,300 120,350 48,408 4,392 40,300'], ['back leg spray', 'line', '52,240 108,250 122,300 120,350 48,408 4,392 40,300', { st: [40, 410, 90, 260], k: .9 }],
  ['cloak', 'cloak', '86,92 62,104~ 48,140 50,200 40,290 -8,350 -40,410 40,360 92,280 110,200 126,130 124,94'], ['cloak light', 'cloakLit', '86,92 124,94 108,112 84,132 78,200 66,280 20,344 -40,410 -8,350 40,290 50,200 48,140 62,104~'], ['cloak fold', 'line', '112,116 100,190 76,276 34,340 60,276 84,196'],
  ['far arm', 'skin', '40,196 28,220 10,238 -4,240 -8,232 6,226 14,206 24,188'], ['far sleeve', 'cloak', '60,112 40,150 20,186 42,204 66,176 84,134'], ['far sleeve light', 'cloakLit', '60,112 40,150 20,186 30,194 54,160 76,122'],
  ['head', 'HEAD', H.headband, { x: 108, y: 100, s: .8, rot: -22 }],
  ['forearm', 'skin', '158,90 158,62 176,58 186,88'], ['forearm light', 'skinLit', '170,60 176,58 186,88 176,88'], ['hand', 'PART', openHand, { x: 166, y: 68, s: .66, rot: -20 }],
  ['sleeve', 'cloak', '108,112 132,100~ 158,110 156,82 186,78 198,112 194,150 164,164 130,156'], ['sleeve light', 'cloakLit', '174,80 186,78 198,112 194,150 164,164 180,140 184,112'], ['sleeve fold', 'line', '158,110 158,90 170,112 166,142 132,146 156,132'],
] };
// kneeling with his back to us, for the front of a picture: shape and rim light only
export const shepherdBack = { name: 'shepherd from behind', anchor: [110, 300], height: 304, tones: { ...t, cloak: C.navyMid, cloakLit: C.cream, cloakShade: C.slate, wrap: C.stone, wrapLit: C.cream }, layers: [
  ['base', 'cloak', '84,78 52,92~ 32,128~ 22,190 14,250 0,300 226,300 210,240 200,180 190,126~ 170,92~ 138,78'],
  ['left light', 'cloakShade', '56,96 38,130 30,190 22,250 14,300 44,300 52,220 58,150 76,100'], ['right light', 'cloakLit', '138,78 170,92~ 190,126~ 200,180 210,240 226,300 208,300 194,240 184,180 172,130 150,100'],
  ['fold', 'cloakShade', '112,120 118,200 104,300 82,300 100,200'], ['fold spray', 'line', '112,120 118,200 104,300 82,300 100,200', { st: [94, 300, 112, 150], k: .8 }], ['fold', 'cloakShade', '148,120 160,200 164,300 146,300 150,210'],
  ['head cloth', 'wrapLit', '110,-4~ 136,4~ 148,28~ 150,60 164,104 130,116 92,116 58,104 72,60 72,28~ 84,4~'], ['head cloth shade', 'wrap', '110,-4~ 84,4~ 72,28~ 72,60 58,104 92,116 122,116 126,70 124,30'], ['cord', 'line', '71,34 110,42~ 149,34 149,42 110,51~ 71,42'], ['cloth fold', 'line', '92,58 88,112 78,109'], ['cloth fold', 'line', '130,58 136,112 128,114'],
] };

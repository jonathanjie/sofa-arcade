// Heads in profile, 100 units tall, facing right, anchored at the base of the neck. Any head fits any body.
import { C } from './palette.mjs';
const T = { skin: C.skinDark, skinLit: C.sand, hair: C.hair, wrap: C.cream, wrapShade: C.sand, wrapDark: C.stone, band: C.crimson };
const neck = ['neck', 'skin', '30,70 58,76 66,112 60,122 22,122 26,100'];
const face = ['face', 'skin', '40,26 74,20 78,34 77,42 80,46 88,62 86,66 79,67 82,73 79,76 81,80 78,85 79,92~ 72,98~ 58,92 44,78'];
const eye = [['brow', 'hair', '65,42 78,40 78,43 68,46'], ['eye', 'hair', '69,49 76,49 74,52 70,52']];
const lit = ['face light', 'skinLit', '74,20 78,34 77,42 80,46 88,62 86,66 79,67 82,73 79,76 81,80 78,85 79,91 75,92 75,84 77,79 74,76 77,71 74,66 80,63 75,50 73,40 73,28'];
const beard = (len = 0) => ['beard', 'hair', `46,50 54,66~ 62,74 74,70 80,69 80,72 74,76 71,80 79,81 81,88 ${80 - len * .1},${104 + len} ${70 - len * .1},${112 + len} 58,102 48,88 42,68`];
const greyBeard = (len = 0) => ['beard', 'wrapShade', beard(len)[2]];
const ear = ['ear', 'skin', '42,50 50,47~ 51,58~ 45,66'];
const mk = (name, layers, tones = {}) => ({ name, anchor: [44, 116], height: 116, tones: { ...T, ...tones }, layers });

export const bare = mk('bare head', [neck, face, lit, ['hair', 'hair', '78,30 76,16 66,8 48,3 28,8 14,22 10,44 14,62 10,72 24,82 38,80 40,64 44,50 52,46 54,32 66,30'], ear, beard(), ...eye,
  ['hair light', 'wrapDark', '76,16 66,8 48,3 30,8 48,8 64,14 74,24', { op: .8 }]]);
export const elderBare = mk('old bare head', [neck, face, lit, ['hair', 'wrapShade', '70,18 60,8 44,5 26,12 14,28 12,50 18,66 14,76 26,84 38,80 40,64 44,50 48,40 50,26'], ear, greyBeard(14), ['brow', 'wrapShade', '65,42 79,39 78,44 68,46'], eye[1]]);
export const headband = mk('head with band', [...bare.layers, ['band', 'wrap', '12,38 50,28 80,22 80,31 52,39 12,50'], ['band tail', 'wrap', '14,40 2,56 -6,78 4,74 14,58 20,48']]);
// cloth headdress with cord, tail blowing behind
export const keffiyeh = mk('head cloth', [neck, face, lit, beard(4), ...eye,
  ['cloth', 'wrap', '80,30 78,14 64,3~ 44,0~ 22,8~ 10,28 8,46 -2,66 -18,86 6,84 -4,104 20,98 34,112 44,96 48,72 56,46 82,36'],
  ['cloth shade', 'wrapShade', '8,46 30,50 50,54 48,72 44,96 34,112 34,84 20,98 26,72 6,84 16,60 -2,66'],
  ['fold', 'line', '14,56 44,50 40,56 20,66'], ['fold', 'line', '30,74 46,60 40,84 34,96'],
  ['cord', 'line', '10,30 46,26 80,18 81,25 47,33 9,38'], ['cloth peak', 'wrap', '76,26 86,20 88,30 80,38']]);
export const keffiyehStream = mk('head cloth streaming', [['streamer', 'wrap', '12,44 -14,40~ -40,54~ -70,44 -42,40~ -16,28~ 10,34'], ['streamer', 'wrapShade', '14,52 -10,54~ -28,72~ -56,70 -34,64~ -14,46~ 10,42'], ...keffiyeh.layers]);
export const hood = mk('hooded head', [neck, face, lit, beard(2), ...eye,
  ['hood', 'wrap', '84,38 80,14 62,0~ 40,-2~ 16,12~ 2,40 -8,80 -20,118 60,124 50,100 48,70 58,42'], ['hood shade', 'wrapShade', '84,38 58,42 48,70 50,100 60,124 34,120 34,78 46,40 70,24'], ['hood fold', 'wrapDark', '16,30 28,44 16,92 -6,118 6,74', {}]]);
export const hoodShadow = mk('hooded head, face lost', [['hood', 'wrap', '86,40 80,14 62,0~ 40,-2~ 16,12~ 2,40 -8,80 -20,118 70,124 66,96'], ['dark', 'hair', '84,38 70,30 54,48 48,76 54,104 68,112 78,96 80,72'], ['hood shade', 'wrapShade', '16,30 28,44 16,92 -6,118 6,74']]);
export const turban = mk('turban', [neck, face, lit, beard(6), ...eye,
  ['turban', 'wrap', '84,26 82,10 66,-6~ 44,-10~ 18,-2~ 2,18 0,36 14,46 34,48 60,38 80,34'],
  ['turban fold', 'wrapShade', '0,36 14,46 34,48 60,38 80,34 82,28 56,30 30,38'], ['turban fold', 'wrapShade', '6,14 34,20 70,-2 62,-7~ 34,8'], ['turban fold', 'line', '4,28 34,28 76,8 78,11 36,33 4,33'],
  ['turban tail', 'wrapShade', '8,38 -4,60 0,92 -14,120 8,108 14,84 12,60 22,48']], { wrap: C.crimson, wrapShade: C.crimsonDeep });
export const persianHat = mk('eastern hat', [neck, face, lit, beard(10), ...eye, ['hair', 'hair', '18,34 40,34 48,48 42,66 38,82 20,80 12,58'],
  ['hat', 'wrap', '78,30 88,-18 62,-10 10,2 4,-2 14,36 46,34'], ['hat face', 'wrapShade', '78,30 88,-18 74,-14 62,31'], ['hat band', 'band', '13,28 46,26 80,20 78,31 46,36 15,38']]);
export const elderTurban = mk('old man in turban', [neck, face, lit, greyBeard(24), ['brow', 'wrapDark', '65,42 79,39 78,44 68,46'], eye[1], ['hair', 'wrapDark', '20,44 44,42 50,50 44,68 40,84 26,80 16,62'],
  ['turban', 'wrap', '83,28 84,14 70,-8~ 46,-14~ 20,-8~ 4,12 2,34 16,46 36,46 60,36 80,34'], ['turban fold', 'wrapShade', '2,34 16,46 36,46 60,36 80,34 83,24 56,28 30,36'], ['turban fold', 'wrapShade', '8,10 36,18 74,-2 66,-10~ 36,4'], ['jewel', 'gold', '74,8 81,14 77,23 70,17']]);
export const servant = mk('young head', [neck, face, lit, ['hair', 'hair', '78,30 76,16 66,8 48,3 28,8 16,22 14,44 20,64 36,66 42,54 50,46 54,32 66,30'], ear, ...eye]);

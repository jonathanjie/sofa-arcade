// Lamps, lanterns, torches, the manger, a shepherds' fire.
import { C } from './palette.mjs';
import { draw, g, poly, parse, rng } from './geom.mjs';
import { glow, smoothGlow } from './fx.mjs';
const T = { metal: C.navy, metalLit: C.amber, glass: C.amber, glassLit: C.cream, flame: C.creamLit, flameOut: C.amber, clay: C.amberDeep, clayLit: C.amber, clayDark: C.rust, wood: C.rust, woodLit: C.amberDeep, woodDark: C.navy, straw: C.amberLit, strawDark: C.amber, cloth: C.creamLit, clothShade: C.sand };
export const lanternShape = { name: 'lantern', anchor: [50, 0], height: 200, tones: T, layers: [ // hangs from its ring at (50,0)
  ['ring', 'metal', '50,2 60,8~ 60,20~ 50,26 40,20~ 40,8~ 50,2', { line: 5 }], ['cap', 'metal', '40,26 60,26 66,44 96,72 98,80 2,80 4,72 34,44'], ['cap light', 'metalLit', '34,44 42,30 44,46 26,74 6,76 4,72'],
  ['glass', 'glass', '10,80 90,80 82,164 18,164'], ['glass light', 'glassLit', '34,80 66,80 62,164 38,164'], ['bar', 'metal', '10,80 16,80 24,164 18,164'], ['bar', 'metal', '84,80 90,80 82,164 76,164'], ['bar', 'metal', '32,80 36,80 40,164 36,164'], ['bar', 'metal', '64,80 68,80 64,164 60,164'],
  ['flame', 'flame', '50,96 58,120~ 60,140~ 50,154~ 40,140~ 42,122~'], ['foot', 'metal', '8,162 92,162 86,176 62,184 54,200 46,200 38,184 14,176'] ] };
export const lantern = (o = {}) => { const h = o.h || 160; return g('lantern', [o.glare === 0 ? '' : glow(o.x, o.y + h * .6, h * 1.9, C.amber, .9 * (o.glare || 1)), draw(lanternShape, o), smoothGlow(o.x, o.y + h * .62, h * .5, C.amberLit, .55)]); };
export const oilLampShape = { name: 'oil lamp', anchor: [60, 60], height: 60, tones: T, layers: [
  ['handle', 'clay', '14,34 2,26~ -2,14~ 8,6~ 20,14~ 22,28', { line: 6 }], ['bowl', 'clay', '10,28 100,26 122,22 112,40 84,54 34,56 16,46~'], ['bowl light', 'clayLit', '10,28 100,26 122,22 112,34 60,36 14,36'], ['bowl shade', 'clayDark', '16,46~ 34,56 84,54 112,40 80,46 40,48'], ['foot', 'clayDark', '40,55 80,54 86,61 34,61'],
  ['flame', 'flameOut', '114,24 104,8~ 110,-10~ 116,-34 124,-10~ 128,8~'], ['flame heart', 'flame', '115,22 110,8~ 116,-14 121,6~'] ] };
export const oilLamp = (o = {}) => { const s = o.s ?? (o.h || 60) / 60, f = o.flip ? -1 : 1, fx = o.x + 56 * s * f, fy = o.y - 64 * s; return g('oil lamp', [glow(fx, fy, 190 * s * (o.glare ?? 1) + 1, C.amber, .95), draw(oilLampShape, { ...o, s, h: undefined }), smoothGlow(fx, fy, 46 * s, C.amberLit, .6)]); };
export const torchShape = { name: 'torch', anchor: [30, 160], height: 220, tones: T, layers: [ ['shaft', 'wood', '24,70 36,70 33,160 27,160'], ['cup', 'metal', '12,48 48,48 40,78 20,78'], ['cup light', 'metalLit', '12,48 24,48 26,78 20,78'],
  ['flame', 'flameOut', '14,48 2,22~ 14,2 12,-14 26,-6 34,-60 44,-14~ 52,-20 60,18~ 46,48'], ['flame heart', 'flame', '22,48 16,28~ 26,14 32,-22 40,12~ 46,28~ 40,48'] ] };
export const torch = (o = {}) => { const s = o.s ?? (o.h || 220) / 220; return g('torch', [glow(o.x, o.y - 150 * s, 200 * s, C.amber, .8), draw(torchShape, { ...o, s, h: undefined })]); };
// The manger, three-quarter view, straw spilling. baby: pass newborn drawing with mangerSlot(o) for position.
const strawEdge = (() => { const r = rng(31), p = []; for (let i = 0; i <= 26; i++) { const x = 18 + i * 8.6, b = 46 - 16 * Math.sin(i / 26 * Math.PI); p.push(`${x.toFixed(0)},${(b + 6).toFixed(0)}`, `${(x + 3 + (r() - .5) * 14).toFixed(0)},${(b - 8 - r() * 16).toFixed(0)}`); } return p.join(' ') + ' 246,64 14,64'; })();
export const mangerShape = { name: 'manger', anchor: [130, 170], height: 150, tones: T, layers: [
  ['back leg', 'woodDark', '46,90 62,90 98,168 84,168'], ['back leg', 'woodDark', '214,90 198,90 162,168 176,168'],
  ['straw', 'strawDark', strawEdge], ['straw light', 'straw', strawEdge.split(' ').map((p, i) => { const [x, y] = p.split(',').map(Number); return `${x + 5},${y + (i % 2 ? 9 : 5)}`; }).join(' ')] ] };
const mangerFront = { name: 'manger front', anchor: [130, 170], height: 150, tones: T, layers: [
  ['trough', 'wood', '0,56 260,56 226,124 34,124'], ['plank light', 'woodLit', '0,56 260,56 254,68 6,68'], ['plank', 'woodLit', '10,76 250,76 240,94 20,94'], ['gap', 'woodDark', '6,68 254,68 250,76 10,76'], ['gap', 'woodDark', '20,94 240,94 237,100 23,100'],
  ['front leg', 'wood', '26,60 46,60 110,170 90,170'], ['front leg', 'woodLit', '214,60 234,60 170,170 150,170'], ['leg light', 'woodLit', '26,60 33,60 97,170 90,170'], ['leg shade', 'wood', '226,60 234,60 170,170 162,170'],
  ['cloth', 'cloth', '96,42 172,40 176,60 170,104 158,88 146,112 136,86 122,98 112,62'], ['cloth shade', 'clothShade', '112,62 122,98 136,86 132,60'], ['cloth shade', 'clothShade', '150,60 146,112 158,88 164,58'],
  ['straw wisp', 'straw', '40,58 30,84 36,62'], ['straw wisp', 'straw', '66,58 62,92 72,60'], ['straw wisp', 'straw', '196,58 206,90 202,60'], ['straw wisp', 'straw', '228,57 244,80 236,58'] ] };
export const mangerSlot = o => { const s = o.s ?? (o.h || 150) / 150; return { x: o.x, y: o.y - 114 * s, s: 1.2 * s, rot: -6 }; };
export const manger = (o = {}, child = '') => g('manger', [draw(mangerShape, o), child, draw(mangerFront, o)]);
export const fire = (x, y, h = 90, { glare = 1 } = {}) => { const s = h / 100, P = q => parse(q).map(p => ({ x: x + p.x * s, y: y + p.y * s, sm: p.sm })); return g('fire', [glow(x, y - 30 * s, 320 * s * glare, C.amber, .8), poly(P('-44,0 -30,-34~ -38,-58 -16,-44 -10,-100 14,-62 20,-78 32,-40~ 44,-46 42,0'), C.amber), poly(P('-26,0 -18,-26~ -10,-60 8,-34 18,-46 26,0'), C.creamLit), poly(P('-60,2 50,-12 54,-2 -56,12'), C.ink), poly(P('60,2 -50,-12 -54,-2 56,12'), C.rust)]); };

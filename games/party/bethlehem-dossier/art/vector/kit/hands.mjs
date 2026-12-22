// Hands, 100 units tall, anchored at the wrist. Used wherever a hand carries the gesture.
import { C } from './palette.mjs';
const T = { skin: C.skinDark, skinLit: C.sand };
export const openHand = { name: 'open hand', anchor: [50, 100], height: 100, tones: T, layers: [ // palm out, fingers spread
  ['hand', 'skin', '34,102 34,80 20,64 6,54 2,46 9,42 24,48 35,56 30,36 25,16 31,11 37,15 43,34 46,44 45,22 46,4 52,0 58,5 58,24 58,44 63,28 68,12 74,10 78,16 74,34 69,52 77,40 85,31 91,32 92,38 84,54 76,70 69,84 66,102'],
  ['hand light', 'skinLit', '66,102 69,84 76,70 84,54 92,38 91,32 85,31 80,38 74,54 64,72 58,102'], ['finger light', 'skinLit', '78,16 74,10 70,12 66,30 62,46 69,50 74,34'], ['finger light', 'skinLit', '58,5 52,0 51,20 52,44 58,44 58,24'] ] };
export const sideHand = { name: 'hand from the side', anchor: [50, 100], height: 100, tones: T, layers: [ // edge on, fingers together, reaching or blessing
  ['hand', 'skin', '36,102 34,78 28,58 30,30 36,8 44,0 50,4 54,22 56,42 66,34 74,24 80,26 79,36 70,54 64,72 62,102'], ['hand light', 'skinLit', '44,0 50,4 54,22 56,42 66,34 74,24 80,26 79,36 70,54 64,72 62,102 54,102 54,70 48,44 46,20'] ] };

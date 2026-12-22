// The angel: a tall figure made of light. No features, no feathers. The body is one step brighter than its glare,
// and the "wings" are great blades of light rising behind it.
import { C } from './palette.mjs';
import { g, draw, stipple, chain, move, scale } from './geom.mjs';
import { smoothGlow, glow, rays } from './fx.mjs';
const T = { core: C.white, light: C.creamLit, mid: '#ffdf94', deep: C.amberLit, edge: C.amber };
// 600 tall, feet at (0,0), y up is negative
const def = { name: 'angel of light', anchor: [0, 0], height: 600, tones: T, layers: [
  ['robe', 'light', '-30,-500 -56,-486~ -66,-440 -56,-370 -66,-240 -92,-110 -128,10 -84,-14 -62,56 -34,6 -12,96 10,14 38,70 58,-8 112,28 92,-110 66,-240 54,-370 66,-440 56,-486~ 30,-500'],
  ['robe left', 'mid', '-56,-486~ -66,-440 -56,-370 -66,-240 -92,-110 -128,10 -84,-14 -66,-120 -46,-250 -36,-370 -42,-450'],
  ['robe right', 'mid', '54,-370 66,-240 92,-110 112,28 78,4 66,-120 44,-250 38,-360'],
  ['fold', 'deep', '-16,-330 -26,-210 -50,-70 -62,56 -34,-70 -12,-210'], ['fold', 'deep', '16,-320 24,-210 42,-90 58,-8 30,-80 10,-210'],
  ['core', 'core', '-24,-486 24,-486 32,-430 20,-350 8,-220 -4,60 -12,-220 -20,-350 -32,-430'],
  ['left hand', 'core', '-206,-296 -226,-284 -252,-268 -272,-250 -254,-252 -258,-242 -236,-250 -212,-270'],
  ['left arm', 'light', '-46,-484 -72,-466~ -114,-396 -156,-338 -208,-300 -216,-276 -208,-222 -186,-130 -160,-226 -104,-318 -56,-396'], ['left sleeve', 'mid', '-208,-300 -216,-276 -208,-222 -186,-130 -160,-226 -104,-318 -140,-304 -176,-280'],
  ['right hand', 'core', '158,-606 162,-634 168,-660 176,-684 181,-660 189,-668 187,-636 180,-602'],
  ['right arm', 'light', '46,-484 76,-470~ 112,-506 138,-556 156,-612 183,-604 190,-540 202,-440 196,-350 160,-424 110,-408 58,-400'], ['right sleeve', 'mid', '156,-612 183,-604 190,-540 202,-440 196,-350 160,-424 110,-408 148,-458 164,-530'],
  ['cape', 'light', '-14,-508 14,-508 44,-492 80,-464 92,-436 52,-420 20,-402 0,-366 -20,-402 -52,-420 -92,-436 -80,-464 -44,-492'], ['cape shade', 'mid', '44,-492 80,-464 92,-436 52,-420 26,-408 46,-448'], ['cape shade', 'mid', '-44,-492 -80,-464 -92,-436 -52,-420 -26,-408 -46,-448'],
  ['hair', 'mid', '0,-606 18,-602~ 31,-584~ 33,-556 40,-524 50,-500 30,-494 18,-506 -18,-506 -30,-494 -50,-500 -40,-524 -33,-556 -31,-584~ -18,-602~'], ['neck', 'mid', '-9,-524 9,-524 14,-496 0,-484 -14,-496'],
  ['face of light', 'core', '0,-594 12,-588~ 20,-570 18,-544 10,-524 0,-516 -10,-524 -18,-544 -20,-570 -12,-588~'],
] };
const blades = [ // [points, role, strength]: one side; the other is the mirror image, slightly stretched so it is not stiff
  ['24,-440 60,-560 150,-720 290,-880 380,-960 330,-800 230,-620 110,-440', 'mid', 1.1], ['40,-430 190,-590 380,-720 600,-800 460,-640 280,-500 90,-380', 'deep', 1.1],
  ['40,-400 250,-500 470,-540 700,-520 480,-430 260,-390 80,-340', 'edge', 1.1], ['40,-370 240,-370 420,-330 560,-250 370,-270 210,-290 70,-300', 'edge', 1],
  ['36,-330 170,-260 290,-160 350,-40 230,-140 120,-220 50,-260', 'edge', .7],
];
// o: x,y (feet) · h · glare (0..1.5) · wings:false · rays:false · tones
export function angel(o = {}) {
  const { x = 836, y = 640, h = 500, glare = 1, wings = true, beams = true, sky = 1 } = o, s = h / 600, t = { ...T, ...o.tones }, cx = x, cy = y - h * 0.68;
  const side = f => { const m = chain(move(x, y), scale(s * f * (f < 0 ? 1.05 : 1), s * (f < 0 ? .97 : 1))); return blades.map(([p, r, k], i) => { const a = p.split(' ')[0].split(',').map(Number), b = p.split(' ')[3].split(',').map(Number);
    return stipple(p, t[r], [a[0], a[1], b[0] * 1.05, b[1] * 1.05], { m, k: k * 1.25, name: 'blade ' + i }); }); };
  return g('angel', [
    beams ? rays(cx, cy, { n: 18, spread: 9, len: 1500 * sky, color: t.edge, k: .62 * glare, name: 'rays' }) : '',
    glow(cx, cy, h * 1.25, t.edge, .95 * glare, 'outer glare'),
    glow(cx, cy, h * .85, t.deep, .9 * glare, 'inner glare'),
    wings ? g('wings', [side(-1), side(1)]) : '',
    smoothGlow(cx, cy, h * .42, t.mid, .7 * glare, 'halo'),
    draw(def, { x, y, h, tones: t, flip: o.flip }),
    smoothGlow(cx, y - h * .9, h * .2, t.core, 1 * glare, 'bloom'), smoothGlow(cx, y - h * .66, h * .24, t.core, .6 * glare, 'heart'),
  ]);
}
export { def as angelFigure };

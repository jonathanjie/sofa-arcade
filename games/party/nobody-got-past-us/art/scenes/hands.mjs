// His hands and his feet. Two panels, warm light, healed nail marks. Nothing else of him is ever drawn.
import { K, P, hand, foot, sleeve, rect, wash, foreground } from '../props.mjs';
const { C, poly, stipple, g } = K;
const SPLIT = '1146,-30 1702,-30 1702,960 1064,960';
export default K.picture([
  rect(-30, -30, 1702, 971, C.amberDeep), K.glow(588, 120, 980, C.amberLit, 1), K.smoothGlow(588, 120, 760, C.cream, 1), wash(C.rust, [0, 860, 0, 300], 1.1), wash(C.rust, [-60, 0, 260, 0], 0.9),
  hand(300, 172, 2.05, { rot: 12, flip: true }), sleeve(312, 116, 1.2, { rot: 8 }),
  hand(858, 172, 2.05, { rot: -12 }), sleeve(846, 116, 1.2, { rot: -8, flip: true }),
  P.inside('feet', SPLIT, [
    poly(SPLIT, C.amberDeep), K.glow(1420, 200, 620, C.amberLit, 1), poly('1040,470 1702,440 1702,980 1000,980', C.sand), stipple('1040,470 1702,440 1702,980 1000,980', C.rust, [1380, 900, 1380, 420], { k: 1.1 }),
    foot(1320, 520, 2), foot(1526, 528, 2, { flip: true }),
    g('hem', [poly('1130,-30 1700,-30 1690,240 1640,262 1590,238 1530,268 1470,240 1410,268 1350,240 1290,266 1230,238 1180,258 1150,240', C.sand), stipple('1130,-30 1700,-30 1690,240 1150,240', C.rust, [0, 300, 0, 40], { k: 1 }),
      ...['1230,238 1240,-30 1276,-30 1290,266', '1410,268 1404,-30 1440,-30 1470,240', '1590,238 1584,-30 1616,-30 1640,262'].map(q => poly(q, C.creamLit, { op: 0.85 })), ...['1300,262 1296,-30 1318,-30 1344,242', '1490,248 1470,-30 1494,-30 1526,266'].map(q => poly(q, C.stoneDark, { op: 0.6 }))]),
  ]),
  K.line('1146,-30 1064,960', C.creamLit, 10), K.line('1158,-30 1076,960', C.navy, 6),
  foreground(560),
]);

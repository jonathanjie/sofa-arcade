// Sunday, dusk. Two torches in the distance and a door just wide enough for a whisper.
import { K, P, wash, foreground } from '../props.mjs';
const { C, g, poly, stipple, draw } = K;
const T = { ...K.TOWN.dim, front: '#2a3357', frontLit: '#3b466e', roof: '#7d86a4', side: '#131d38' };
export default K.picture([
  K.dawn(760, 520, { sun: false, shafts: [], top: '#111a36' }), wash(C.navy, [0, 0, 0, 420], 1, [-30, -30, 1702, 560]), K.stars({ n: 36, y1: 200, seed: 9 }), K.moon(1010, 120, 42, { halo: 0.2 }),
  K.bethlehem({ x: 860, y: 540, w: 620, rows: 3, seed: 21, t: T, hill: null, trees: false }),
  P.plane('street rising to the town', '300,560 460,536 700,524 900,530 1030,560 1030,740 300,740', '#1f294c', C.crimsonDeep, [660, 520, 660, 720]),
  // A pair of torch bearers turning into the lane. The friend at the door has seen them.
  ...[[765, 534, 73], [932, 551, 88]].flatMap(([x, y, h]) => [
    draw(P.centurion, { x, y, h, rim: { dx: 1.5, dy: -1, color: C.amberLit } }),
    K.torch({ x: x + h * .2, y: y - h * .32, h: h * .99, glare: 1.65 }),
  ]),
  K.house(40, 720, 380, 560, { t: T, dp: 210, win: 2, seed: 4 }), K.house(-190, 760, 330, 660, { t: { ...T, front: '#1b2444' }, dp: 150, win: 1, seed: 7 }),
  // the friends' house, close, on the right
  g('the house', [
    poly('1010,90 1702,-30 1702,971 1010,760', '#39406a'), poly('1010,90 1702,-30 1702,6 1010,112', '#9aa2bb'), K.joints(1012, 130, 1702, 760, { tint: ['#4a527c', '#5c6590'], row: 82, len: 190, color: '#1b2444', seed: 6 }),
    stipple('1010,90 1702,-30 1702,971 1010,760', C.navy, [1702, 300, 1160, 300], { k: 1.1 }),
    poly('1130,330 1350,300 1350,842 1130,776', C.sand), poly('1130,330 1350,300 1350,328 1130,356', C.cream), poly('1152,358 1328,334 1328,820 1152,768', '#4a2a1f'),
    ...[0, 1, 2].map(i => poly([{ x: 1194 + i * 44, y: 352 - i * 6 }, { x: 1199 + i * 44, y: 352 - i * 6 }, { x: 1199 + i * 44, y: 782 + i * 13 }, { x: 1194 + i * 44, y: 781 + i * 13 }], C.ink)), poly('1152,460 1328,444 1328,470 1152,484', C.ink), poly('1152,650 1328,668 1328,696 1152,676', C.ink),
    poly('1152,758 1328,808 1328,822 1152,770', C.amberLit), poly('1284,340 1328,334 1328,820 1284,808', C.amberLit),
    poly('1291,340 1328,334 1328,392 1301,414', C.creamLit), poly('1290,574 1328,620 1328,820 1295,815', C.amberDeep),
    g('a cautious look out', [
      poly('1328,378 1305,388~ 1297,410 1298,428 1288,449 1290,453 1295,454 1296,461 1299,466 1297,470 1300,482~ 1313,483 1321,478 1322,501 1297,522~ 1289,591 1289,806 1328,818', C.ink),
      poly('1328,380 1305,388~ 1297,410 1313,399', C.navyMid),
      poly('1305,579 1271,570~ 1267,578~ 1284,585 1263,585~ 1261,594~ 1284,599 1263,600~ 1265,609~ 1284,613 1270,614~ 1273,621~ 1301,623', C.navy),
      poly('1299,429 1311,430 1303,434', C.amberLit),
    ]),
    K.glow(1313, 366, 146, C.amberLit, .47), poly('1440,300 1540,286 1540,400 1440,410', '#4a2a1f'), poly('1484,294 1492,293 1492,404 1484,405', C.amberLit),
  ]),
  poly('-30,720 420,690 1010,690 1130,772 1360,846 1702,940 1702,971 -30,971', '#1c2343'), stipple('-30,720 420,690 1010,690 1130,772 -30,860', C.crimsonDeep, [700, 690, 640, 830], { k: 0.9 }),
  P.fade('light from under the door', '1152,772 1328,824 1250,960 860,880', C.amberLit, '#1c2343', [1240, 800, 1040, 900], 0.5, C.amberDeep),
  // the crew, running for it
  ...[[P.womanWalking, 700, 734, 238, '#7a2436'], [K.josephStanding, 844, 752, 265, '#355071'], [K.shepherdStanding, 556, 748, 266, '#5a3a24']].flatMap(([who, x, y, h, robe]) => [K.shadow(who, { x, y, h }, { angle: 168, len: 0.7, color: C.ink, op: 0.6 }), draw(who, { x, y, h, tones: { robe, cloak: robe }, rim: { dx: 3, dy: -1, color: C.amber } })]),
  foreground(720),
]);

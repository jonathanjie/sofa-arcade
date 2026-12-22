// Mary, Joseph, the newborn and the young child. All face right; flip:true turns them.
import { C } from './palette.mjs';
import { draw, g, line } from './geom.mjs';
import * as H from './heads.mjs';
import { donkeyWalk } from './animals.mjs';

// Mary's colours: crimson robe is her mark across all pictures; `travel` is the pale cloak of the road.
export const MARY = {
  crimson: { robe: C.crimson, robeLit: C.crimsonLit, robeShade: C.crimsonDeep, veil: C.crimsonLit, veilLit: '#e8763a', veilShade: C.crimsonDeep, base: C.navy, line: C.navy, collar: C.cream },
  creamVeil: { robe: C.crimson, robeLit: C.crimsonLit, robeShade: C.crimsonDeep, veil: C.sand, veilLit: C.cream, veilShade: C.stone, base: C.navy, line: C.navy, collar: C.cream },
  travel: { robe: C.sand, robeLit: C.cream, robeShade: C.stone, veil: C.cream, veilLit: C.creamLit, veilShade: C.sand, base: C.navy, line: C.navy, collar: C.cream },
};
const babyT = { cloth: C.creamLit, clothShade: C.sand, clothDark: C.stone, line: C.navy, skin: '#6b4030', skinLit: C.sand, hair: C.hair };

// ---- the newborn. Local units: 100 long, lying with the head to the right.
export const newborn = { name: 'newborn in swaddling cloth', anchor: [50, 44], height: 44, tones: babyT, layers: [
  ['wrap', 'cloth', '-2,34~ 6,19~ 22,9~ 44,5~ 64,8~ 74,3~ 88,1~ 100,8~ 104,20~ 99,33~ 84,40~ 62,43~ 34,46~ 8,44~'],
  ['wrap shade', 'clothShade', '-2,34~ 14,37~ 44,37~ 74,32~ 102,24~ 99,33~ 84,40~ 62,43~ 34,46~ 8,44~'],
  ['face', 'skin', '73,20~ 76,11~ 86,7~ 95,12~ 97,22~ 91,30~ 81,31~ 75,27~'],
  ['hair', 'hair', '76,12~ 85,6~ 95,11~ 98,20~ 97,25~ 92,19 86,12~'],
  ['face light', 'skinLit', '73,20~ 75,27~ 81,31~ 86,31 79,26~ 77,18~'],
  ['closed eye', 'hair', '79,20 82,22~ 85,20', { line: 1 }],
['fold', 'clothShade', '71,12 44,12~ 8,24 44,17~'], ['fold', 'line', '74,22 48,25~ 16,31 48,27.4~'], ['fold', 'clothDark', '78,32 54,36~ 24,42 54,38.6~'],
] };

// ---- Mary seated on the ground, the child in her arms (after the lamplit room of the old comics)
const seatedBody = [
  ['base', 'base', '1244,521~ 1258,524~ 1270,538 1274,552 1267,561 1262,554 1250,562 1246,580 1238,586~ 1246,602~ 1262,640 1300,640 1298,660 1296,690~ 1302,720 1316,812 1078,812 1104,768 1122,760 1160,628 1170,596 1204,556 1224,526'],
  ['veil', 'veil', '1244,521~ 1257,524~ 1270,537 1256,537~ 1242,546 1220,568 1200,584 1180,592~ 1168,612 1160,628 1170,597 1204,555 1224,527~'],
  ['veil light', 'veilLit', '1226,526 1242,521~ 1254,523 1248,538 1228,560 1200,580 1212,566 1216,544'],
  ['face', 'skin', '1238,554 1256,548~ 1266,547 1262,560 1267,572 1260,575 1261,579 1257,582 1255,589~ 1246,591~ 1236,583 1230,594 1226,606 1216,590 1222,574'],
  ['face light', 'skinLit', '1266,547 1262,560 1267,572 1260,575 1261,579 1257,582 1255,589 1251,590 1255,580 1257,572 1257,560 1261,549'],
  ['closed eye', 'hair', '1249,564 1253,566~ 1257,563', { line: 1.6 }],
  ['collar', 'collar', '1204,586 1216,587 1226,600 1238,586 1244,594 1226,611'],
  ['robe chest', 'robe', '1184,594~ 1200,592~ 1210,600 1226,611 1242,597 1241,640 1214,660 1204,650 1198,614 1202,664 1186,672 1214,668 1240,674 1206,700~ 1184,706~ 1176,692 1176,706 1184,706 1172,724 1226,696 1256,682~ 1276,682~ 1283,692 1304,812 1196,812 1254,700 1152,812 1078,810 1104,768 1145,750 1172,620'],
  ['robe light', 'robeLit', '1256,682~ 1276,682~ 1283,692 1304,812 1256,812 1262,712', {}],
  ['robe light', 'robeLit', '1172,724 1226,696 1250,688 1180,752 1130,800 1078,810 1104,768 1145,750'],
  ['robe spray', 'robeShade', '1078,810 1104,768 1145,750 1172,724 1210,716 1152,812', { st: [1120, 812, 1176, 740], k: .8 }],
  ['robe spray', 'robeShade', '1196,812 1254,700 1262,712 1256,812', { st: [1220, 812, 1256, 716], k: .8 }],
  ['sleeve shade', 'robeShade', '1184,594 1172,620 1160,684 1176,692 1186,672 1198,664 1190,620'],
  ['sleeve crease', 'line', '1176,694 1180,704~ 1200,704~ 1240,678 1204,708 1172,724 1184,707~'],
];
const armOver = [['hand', 'skin', '1234,674 1248,676~ 1262,664 1270,662 1264,672 1284,664 1296,652 1304,640 1305,652~ 1293,669~ 1268,682~ 1246,684~ 1234,680']];
export const marySeated = { name: 'Mary seated with the child', anchor: [1200, 812], height: 291, tones: MARY.crimson, layers: [
  ...seatedBody, ['child', 'PART', newborn, { x: 1258, y: 672, s: .96, rot: -14 }], ...armOver ] };
// the same Mary, hands resting: for the manger, or with the young child on her lap
const aloneBody = seatedBody.map(l => l[0] === 'base' ? ['base', 'base', l[2].replace('1262,640 1300,640 1298,660 1296,690~ 1302,720', '1252,640 1262,664 1280,676~ 1294,692 1302,724')] : l);
export const marySeatedAlone = { ...marySeated, name: 'Mary seated', layers: [...aloneBody, ['hands', 'skin', '1234,674 1250,680~ 1272,674 1288,680 1276,690 1252,688~ 1234,682']] };

// ---- Mary kneeling, hands folded, head bowed: adoring
export const maryKneeling = { name: 'Mary kneeling', anchor: [150, 330], height: 326, tones: MARY.crimson, layers: [
  ['base', 'base', '160,4~ 184,8~ 200,24~ 206,42 200,56 190,70 180,78 196,100~ 214,150 236,128 246,134 240,160 220,196 226,220 236,264 240,330 20,330 36,300 66,270 78,190 96,110~ 118,64 136,20~'],
  ['robe back', 'robeShade', '106,96 82,190 70,268 20,330 96,330 120,240 128,150 134,104'],
  ['robe', 'robe', '134,96 166,92 190,102 206,146 206,190 214,220 226,268 230,330 84,330 122,240 132,160'],
  ['robe light', 'robeLit', '190,102 206,146 206,190 214,220 226,268 230,330 188,330 196,262 186,196 180,130'],
  ['robe fold', 'line', '150,190 164,240 142,330 128,330 148,250'], ['robe fold', 'line', '182,206 190,262 178,330 170,330 180,262'],
  ['robe spray', 'robeShade', '84,330 122,240 132,160 164,240 142,330', { st: [96, 320, 160, 230], k: .8 }],
  ['veil', 'veil', '160,4~ 184,8~ 200,24~ 192,24~ 176,34 162,56 156,84 150,112 138,170 116,236 82,262 92,180 104,104~ 118,62 136,20~'],
  ['veil light', 'veilLit', '150,8 172,5~ 194,18 178,28 158,50 150,84 134,120 140,70 146,34'],
  ['veil shade', 'veilShade', '118,62 128,66 120,130 104,220 82,262 92,180 104,104'],
  ['face', 'skin', '176,36 192,26 202,30 203,42 208,56 200,60 199,70 188,77 180,74 178,96 164,88 164,58'],
  ['face light', 'skinLit', '202,30 203,42 208,56 200,60 199,70 194,74 195,62 199,56 197,42'],
  ['closed eye', 'hair', '190,48 195,51~ 200,48', { line: 1.8 }], ['collar', 'collar', '158,92 178,102 188,92 184,108 172,114'],
  ['sleeve', 'robe', '138,122 156,112~ 176,140 204,158 222,144 230,154 216,184 194,196 160,184 142,160'],
  ['sleeve light', 'robeLit', '176,140 204,158 222,144 230,154 216,184 206,168 186,160'],
  ['sleeve crease', 'line', '142,160 160,184 194,196 216,184 196,206 158,198 140,176'],
  ['hands', 'skin', '218,146 236,118 243,110 247,116 243,136 230,156'], ['hands light', 'skinLit', '236,118 243,110 247,116 243,136 238,142 241,122'],
] };

// ---- Mary standing or walking, seen from behind her shoulder, the child held high
export const maryWalking = { name: 'Mary walking with the child', anchor: [905, 750], height: 494, tones: MARY.creamVeil, layers: [
  ['foot', 'skin', '890,712 912,712 914,730 930,744 930,752 880,752 880,740 888,730'], ['sandal', 'line', '880,744 930,747 930,755 880,755'], ['sandal', 'line', '888,730 902,740 912,728', { line: 2.4 }],
  ['far foot', 'line', '916,712 936,712 952,720 950,728 920,736'],
  ['base', 'base', '836,424 1000,392 1012,404~ 1008,440 992,540 990,640 930,705 862,720 824,703 836,650 804,626 828,540 840,488 830,444'],
  ['dress', 'cloth', '978,536 986,640 984,708 872,710 906,668 950,610'], ['dress shade', 'clothShade', '950,610 906,668 872,710 962,710 970,600'], ['dress fold', 'line', '968,564 962,640 948,706 954,640'], ['dress fold', 'line', '944,618 934,656 918,676 936,646'],
  ['cloak', 'robe', '908,340 938,340 950,356 956,372 938,376 958,400 984,402 1008,396~ 1012,410~ 1006,446 990,500 966,554 930,610 886,652 824,702 846,620 854,592 900,550 950,500 980,440 940,480 900,520 866,546 860,520 900,508 940,476 906,462 890,470 872,480 866,460 890,440 896,418 910,390'],
  ['cloak side', 'robe', '838,424 852,430 858,446 844,482 852,540 858,582 846,592 828,574 836,520 842,488 830,446'], ['cloak side', 'robeShade', '822,564 842,596 840,604 804,624'],
  ['cloak light', 'robeLit', '1008,396 1012,410 1006,446 990,500 966,554 930,610 912,630 960,540 990,460 1000,420'],
  ['cloak folds', 'line', '916,350 938,370 936,378 922,368'], ['cloak folds', 'line', '904,400 922,428 938,436 976,424 1000,404 978,436 940,450 914,440'],
  ['cloak folds', 'line', '1000,412 984,470 954,520 976,466'], ['cloak spray', 'robeShade', '854,592 900,550 966,540 930,610 886,652 836,690', { st: [850, 640, 950, 540], k: .75 }],
  ['neck', 'skin', '920,316 936,322 938,340 912,346'], ['face', 'skin', '930,288 942,284 941,300 945,308 940,312 938,322 926,326 916,322'],
  ['face light', 'skinLit', '942,282 941,300 945,308 940,312 938,322 935,322 936,300'],
  ['veil', 'veil', '916,258~ 934,266~ 944,280 928,302 914,330 910,360 900,420 889,464 858,440 862,428 833,402 852,366 866,340~ 880,318 884,290~ 896,264~'],
  ['veil light', 'veilLit', '916,258~ 934,266~ 944,280 934,290 932,274 920,262 900,264 888,290 884,318 868,342 854,366 833,402 852,366 866,336 880,314 884,288~ 896,263~'],
  ['veil fold', 'line', '926,272 914,300 886,338 872,360 890,320 908,298'], ['veil fold', 'line', '906,310 890,352 862,428 876,360'], ['veil fold', 'line', '934,268 922,304 908,344 916,300'], ['veil fold', 'line', '886,330 862,364 854,408 860,366'],
  ['child', 'PART', newborn, { x: 972, y: 386, s: .7, rot: -10 }],
  ['arm', 'robe', '938,378 960,394 990,392 1008,384 1012,396 992,406 956,408 936,394'],
] };

// ---- Mary riding side-on, the child asleep in her arms. Same coordinates as the walking donkey.
export const maryRiding = { name: 'Mary riding with the child', anchor: donkeyWalk.anchor, height: 474, tones: MARY.travel, layers: [
  ['base', 'base', '506,403~ 526,407~ 541,420 544,434 540,450 534,470 540,480~ 558,496~ 558,530 562,545 560,558 578,566~ 584,602 580,650 562,660 560,694 520,712 480,706 430,680 404,664 404,604 384,606 371,576 400,518 432,465 462,438 490,410~'],
  ['veil', 'veil', '506,403~ 526,407~ 541,420~ 528,424~ 512,437 498,449 479,470 481,498 470,518 464,488 467,462 446,470 438,490 416,530 396,574 383,604 371,576 400,518 432,465 462,438 490,410~'],
  ['veil shade', 'veilShade', '383,604 371,576 384,560 388,558 412,520 434,482 446,468 438,492 416,530 396,574'], ['veil shade', 'veilShade', '505,420 494,446 479,470 481,498 474,480 482,450'],
  ['veil fold', 'line', '496,418 474,438 440,474 382,560 386,558 422,508 448,470 468,460 480,438'],
  ['face', 'skin', '512,438 528,425~ 541,424 540,440 535,450 534,460 528,466 524,474 516,476 508,472 500,484 490,470'],
  ['face light', 'skinLit', '541,424 540,440 535,450 535,460 529,464 527,471 518,474 524,467 530,460 531,449 537,438'], ['closed eye', 'hair', '522,447 526,449~ 531,445', { line: 1.8 }], ['collar', 'collar', '484,472 494,482 501,470 503,474 494,490'],
  ['robe front', 'robe', '500,478 508,488 514,502 505,503 500,492'],
  ['upper arm', 'robe', '448,470~ 467,462 462,482 465,508 470,529 452,530~ 444,538 472,536 444,554 416,574 428,540 440,496'], ['upper arm light', 'robeLit', '467,462 462,482 465,508 470,529 456,528 446,532 454,500 452,474'],
  ['fore arm', 'robeLit', '428,579 456,578 476,562~ 490,544 482,566~ 458,583 440,584'],
  ['lap', 'robe', '428,580 456,584 490,564~ 522,556~ 552,556~ 574,566~ 581,584 583,602 570,604 572,582 562,572 530,582 490,596 456,606 442,602'],
  ['lap light', 'robeLit', '490,564~ 522,556~ 552,556~ 574,566~ 581,584 583,602 572,602 574,582 562,570 530,570 500,572'],
  ['long fold', 'robe', '562,574 530,598 480,632 440,640 426,618 420,582 434,606 454,609 500,602'], ['long fold light', 'robeLit', '408,600 420,604 430,630 438,638 470,644 500,622 440,672 427,679 412,650 406,626'],
  ['fall', 'robe', '560,578 554,612 534,652 520,694 482,703 512,664 540,616'], ['fall light', 'robeLit', '572,582 566,606 562,650 554,693 532,688 550,640 562,602'],
  ['fall spray', 'line', '482,703 512,664 540,616 554,612 534,652 520,694', { st: [490, 706, 540, 620], k: .7 }], ['robe spray', 'line', '440,640 480,632 530,598 500,622 470,644', { st: [450, 640, 520, 604], k: .6 }],
  ['foot', 'skin', '514,698 528,690 540,694 548,704 556,708 536,711 522,706'],
  ['child', 'PART', newborn, { x: 517, y: 542, s: .9, rot: -24 }],
  ['hand', 'skin', '516,554 532,556~ 548,545 556,530 560,536 556,552~ 540,561~ 520,561'], ['sleeve far', 'robe', '556,512 563,532~ 558,556 550,552 556,536~ 552,520'],
] };
// donkey + rider, one call
export const maryOnDonkey = (o = {}) => g('Mary on the donkey', [draw(donkeyWalk, { ...o, tones: { blanket: C.navy, ...o.donkeyTones }, s: o.s ?? (o.h || 474) / 474, h: undefined }), draw(maryRiding, { ...o, tones: o.maryTones, s: o.s ?? (o.h || 474) / 474, h: undefined })]);

// ---- Joseph
const josT = { robe: C.cream, robeShade: C.sand, robeDark: C.amber, cloak: C.amber, cloakLit: C.cream, cloakShade: C.amberDeep, base: C.navy, line: C.navy, skin: C.amber, belt: C.amber, wood: C.amberDeep, woodLit: C.amber };
export const JOSEPH = { road: josT,
  night: { ...josT, robe: C.sand, robeShade: C.stone, robeDark: C.stoneDark, cloak: C.stone, cloakLit: C.cream, cloakShade: C.slate, skin: C.skinDark, belt: C.slate },
  blue: { ...josT, robe: C.cream, robeShade: C.sand, robeDark: C.stone, cloak: '#3d5878', cloakLit: '#6f8ba8', cloakShade: C.navyMid, skin: '#6a3a2c', belt: C.rust } };
export const josephWalking = { name: 'Joseph walking', anchor: [950, 868], height: 440, tones: josT, layers: [
  ['staff', 'wood', '1115,542 1124,544 1098,790 1092,850 1084,850 1090,790 1104,680'], ['staff light', 'woodLit', '1115,542 1119,543 1096,790 1088,850 1084,850 1090,790 1104,680'],
  ['back leg', 'skin', '838,796 868,808 846,830 848,846 850,862 860,874 866,874 836,876 824,858 806,838 824,826'], ['back sandal', 'line', '806,838 824,858 838,872 866,874 866,878 832,878 818,862'], ['back straps', 'line', '826,826 830,846 846,836', { line: 3.4 }], ['back straps', 'line', '836,800 858,816', { line: 3 }], ['back straps', 'line', '858,800 840,824', { line: 3 }], ['back straps', 'line', '826,858 848,852', { line: 3.4 }],
  ['front leg', 'skin', '1042,790 1064,790 1064,830 1080,842~ 1110,854 1112,860 1040,860 1044,830'], ['front sandal', 'line', '1039,857 1112,857 1112,863 1039,866'], ['front straps', 'line', '1042,802 1064,822', { line: 3 }], ['front straps', 'line', '1064,800 1042,824', { line: 3 }], ['front straps', 'line', '1044,836 1062,856', { line: 3.4 }], ['front straps', 'line', '1070,834 1056,856', { line: 3.4 }], ['front straps', 'line', '1092,846 1084,858', { line: 3.4 }],
  ['base', 'base', '976,492 1000,496 1026,506 1046,508 1060,530 1062,584 1058,612 1066,646 1072,700 1078,784 1050,792 934,832 872,824 806,802 778,787 828,690 846,606 880,560 896,532 940,508'],
  ['robe skirt', 'robe', '1012,626 1036,660 1070,702 1074,740 1079,784 1036,796 970,820 933,832 954,790 984,722 1004,660'],
  ['skirt shade', 'robeShade', '1012,626 1020,652 1010,718 1048,706 1010,740 978,766 954,790 984,722 1004,660'], ['skirt fold', 'line', '1008,630 1000,676 976,740 960,770 984,700'], ['skirt fold', 'line', '1048,706 1026,740 1000,762 972,776 988,758 1016,730'], ['skirt fold', 'line', '1022,650 1014,690 1008,718 1012,680'],
  ['skirt stripe', 'robeDark', '1074,742 1075,750 1030,762 976,794 950,802 956,788 1000,766 1040,750'], ['skirt stripe', 'robeDark', '1076,758 1077,766 1034,776 984,802 962,806 992,786 1040,764'],
  ['robe chest', 'robe', '1050,508 1060,524~ 1063,534 1056,560 1036,596 1016,612 1010,610 1034,574 1044,540'], ['robe chest', 'robeDark', '1053,514 1058,560 1054,580 1036,624 1046,570'], ['chest fold', 'robeShade', '1046,540 1036,572 1012,602 996,608 1024,576'],
  ['belt', 'belt', '993,613 1012,614 1010,625 990,622'], ['belt end', 'robe', '1000,626 994,646 988,658 990,640'],
  ['cloak', 'cloak', '992,500 1038,524 1034,528 896,572 884,560 906,536 976,520 934,512 950,504'], ['cloak light', 'cloakLit', '976,492~ 1000,502 972,516 930,526 916,536 946,538 906,546 890,574 880,580 852,604 847,606 880,556 896,532 940,508'],
  ['cloak fold', 'line', '916,536 944,520 980,518 1030,524 960,534'], ['cloak panel', 'cloak', '1018,542 1008,580 976,646 906,780 848,790 896,706 918,672 960,634 990,594'], ['cloak panel shade', 'cloakShade', '1018,542 1002,570 950,606 948,580 940,600 926,628 914,644 960,612 986,582'],
  ['cloak panel spray', 'line', '1010,574 976,646 930,734 906,780 880,784 912,700 960,634', { st: [900, 780, 1000, 590], k: .8 }], ['cloak tail', 'cloak', '846,612 840,660 830,710 822,772 778,787 806,726 828,690'], ['cloak tail spray', 'line', '844,640 830,710 822,772 806,776 818,720', { st: [812, 780, 844, 650], k: .8 }],
  ['back hand', 'skin', '878,601 892,609 884,628 885,642 878,653 872,650 868,656 858,650 852,636 858,626 870,618'], ['back hand gap', 'line', '877,638 880,642 873,652 870,648'],
  ['sleeve', 'robe', '1058,584 1088,592 1086,604 1070,656 1062,658 1050,646 1058,612 1040,624 1046,602'], ['sleeve shade', 'robeDark', '1058,604 1086,602 1072,640 1064,658 1048,646 1056,630'], ['sleeve spray', 'line', '1056,620 1078,612 1064,658 1048,646', { st: [1056, 656, 1074, 612], k: .8 }],
  ['forearm', 'skin', '1084,594 1098,592 1108,586 1124,588 1127,596 1126,606 1120,614 1100,615 1082,610'], ['fingers', 'line', '1112,596 1124,597', { line: 1.6 }], ['fingers', 'line', '1112,604 1124,605', { line: 1.6 }],
  ['head', 'HEAD', H.keffiyehStream, { x: 1036, y: 510, s: .7, rot: 8 }],
] };

// kneeling, leaning over the child: hands open and low
export const josephKneeling = { name: 'Joseph kneeling', anchor: [1370, 814], face: -1, height: 330, tones: { ...josT, base: C.navy, robe: C.sand, robeShade: C.stone, cloak: C.sand, cloakLit: C.cream, cloakShade: C.stone, skin: C.skinDark }, layers: [
  ['foot', 'skin', '1262,790 1286,786 1292,814 1236,814 1240,804~'], ['sandal', 'line', '1234,811 1294,811 1294,818 1234,818'], ['sandal', 'line', '1252,800 1264,812', { line: 3 }],
  ['base', 'base', '1380,540 1404,520~ 1430,528~ 1452,560 1470,620 1482,690 1520,770 1540,814 1340,814 1318,752 1300,790 1262,794 1256,740 1254,712~ 1266,694~ 1300,690 1330,680 1344,650 1334,620 1346,580 1352,560'],
  ['shin', 'robe', '1256,722 1262,794 1300,790 1312,744 1290,712 1270,706~'], ['shin spray', 'line', '1262,794 1300,790 1312,744 1290,712', { st: [1296, 792, 1270, 724], k: .8 }],
  ['thigh light', 'cloakLit', '1254,712~ 1266,694~ 1300,690 1330,682 1372,692 1330,704 1290,708 1262,722'],
  ['cloak', 'cloak', '1380,556 1406,540 1420,544 1444,600 1460,650 1474,720 1512,790 1520,814 1484,814 1452,748 1436,690 1418,630 1396,586'],
  ['cloak light', 'cloakLit', '1376,552 1390,532~ 1408,521~ 1434,530 1456,566 1420,544 1396,544'],
  ['chest', 'cloakLit', '1350,548 1360,560 1362,620 1350,582'],
  ['skirt', 'robeShade', '1372,694 1392,706 1430,770 1446,814 1412,814 1388,750 1392,814 1364,814 1352,750'], ['skirt spray', 'line', '1372,694 1392,706 1430,770 1446,814 1412,814 1388,750 1392,814 1364,814 1352,750', { st: [1400, 814, 1376, 700], k: .7 }],
  ['far hand', 'skin', '1232,652 1244,645 1266,642 1290,646 1318,642 1326,662 1290,661 1264,657 1246,659'],
  ['fore arm', 'skin', '1238,676 1250,668 1272,665 1292,667 1312,662 1344,652 1356,676 1318,684 1290,687 1264,684 1248,684'], ['hand light', 'skinLit', '1238,676 1250,668 1272,665 1292,667 1290,671 1270,670 1254,674'],
  ['sleeve', 'cloakLit', '1330,652 1356,630 1376,636 1430,694 1360,682 1336,674'], ['sleeve shade', 'cloakShade', '1376,636 1430,694 1384,686 1362,652'],
  ['head', 'HEAD', { ...H.bare, face: 1 }, { x: 1374, y: 556, s: .64, rot: 0 }],
] };
// heads are drawn facing right; for figures drawn facing left they are mirrored here
export const mirrorHead = h => ({ ...h, layers: h.layers.map(([n, r, p, o]) => [n, r, p.trim().split(/\s+/).map(t => { const s = t.endsWith('~'), [x, y] = t.replace('~', '').split(',').map(Number); return `${88 - x},${y}${s ? '~' : ''}`; }).join(' '), o]) });
josephKneeling.layers[josephKneeling.layers.length - 1][2] = mirrorHead(H.bare);
josephKneeling.layers[josephKneeling.layers.length - 1][3].rot = -32;

// asleep on his side, wrapped in his cloak, arm under his head, knees drawn up
export const josephSleeping = { name: 'Joseph asleep', anchor: [230, 168], height: 160, tones: { ...josT, cloak: C.sand, cloakLit: C.cream, cloakShade: C.stone, skin: C.skinDark, robe: C.stone }, layers: [
  ['bundle', 'cloakShade', '-14,168 -16,140~ -2,124 30,116 72,120 100,136 108,168'], ['bundle light', 'cloak', '-2,124 30,116 72,120 100,136 60,130 20,132'],
  ['feet', 'skin', '408,146 436,138 460,142 474,154 472,166 404,168'], ['sandal', 'line', '404,164 476,162 476,170 404,170'], ['sandal', 'line', '440,140 446,164', { line: 3.4 }],
  ['base', 'base', '84,120 108,78~ 142,50~ 176,46 214,66 250,64 284,34~ 312,26~ 342,38~ 388,84 430,130 438,150 420,168 80,168 74,150'],
  ['cloak', 'cloak', '96,104 116,72~ 144,50~ 176,46 214,66 250,64 284,34~ 312,26~ 342,38~ 388,84 430,130 436,148 392,120 352,92 306,82 262,102 214,104 164,92 128,106'],
  ['cloak light', 'cloakLit', '108,84 124,64~ 146,50~ 176,46 214,66 250,64 284,34~ 312,26~ 342,38~ 388,84 430,130 380,92 344,62 314,50 288,58 256,84 212,84 172,64 142,70'],
  ['fold', 'line', '178,48 206,86 224,132 200,112 186,78'], ['fold', 'line', '286,36 276,74 244,118 254,84 268,58'], ['fold', 'line', '330,60 344,104 330,150 326,110'],
  ['knee fold', 'cloakShade', '346,94 396,124 436,150 420,168 330,168 356,140'], ['knee spray', 'line', '346,94 396,124 436,150 420,168 330,168 356,140', { st: [372, 170, 372, 104], k: .85 }],
  ['under fold', 'cloakShade', '116,130 180,118 246,130 318,118 300,150 220,160 130,156'], ['under spray', 'line', '116,130 180,118 246,130 318,118 300,150 220,160 130,156', { st: [210, 162, 210, 116], k: .9 }],
  ['head', 'HEAD', H.bare, { x: 100, y: 112, s: .7, rot: -62 }],
  ['arm', 'skin', '16,122 46,118 84,126 120,128 116,146 74,142 40,136 20,134'], ['sleeve', 'cloak', '92,118 126,100 156,116 148,146 96,148'], ['sleeve light', 'cloakLit', '92,118 126,100 146,110 112,124'],
] };
// asleep sitting against a wall, chin on his chest: best when an angel or a dream fills the rest of the picture
export const josephSleepingSeated = { name: 'Joseph asleep, seated', anchor: [130, 300], height: 292, tones: { ...josT, cloak: C.sand, cloakLit: C.cream, cloakShade: C.stone, skin: C.skinDark, robe: C.stone }, layers: [
  ['feet', 'skin', '258,280 284,276 304,288 312,300 256,300'], ['sandal', 'line', '254,297 314,297 314,303 254,303'], ['sandal', 'line', '276,278 288,298', { line: 3.4 }],
  ['base', 'base', '96,72 60,90~ 36,130 22,190 14,250 10,300 272,300 268,262 250,206 236,164~ 218,156~ 198,170 182,190 178,150 170,110 150,84'],
  ['cloak', 'cloak', '92,74 62,90~ 38,130 24,190 14,250 10,300 60,300 66,240 84,180 108,130 128,96'], ['cloak light', 'cloakLit', '92,74 118,70 148,82 170,108 150,104 126,96 104,104 76,140 56,190 50,150 66,108'],
  ['cloak spray', 'line', '24,190 14,250 10,300 60,300 66,240 84,180', { st: [30, 300, 62, 190], k: .85 }],
  ['knee', 'robe', '236,164~ 218,156~ 198,170 172,204 140,256 122,300 172,300 196,246 224,200'], ['knee light', 'cloakLit', '236,164~ 250,206 268,262 272,300 244,300 238,250 226,200 218,176'],
  ['knee spray', 'line', '198,170 172,204 140,256 122,300 172,300 196,246 224,200', { st: [146, 300, 212, 176], k: .85 }],
  ['fold', 'cloakShade', '104,130 128,160 156,190 120,240 100,300 78,300 90,220'], ['fold spray', 'line', '104,130 128,160 156,190 120,240 100,300 78,300 90,220', { st: [96, 300, 120, 150], k: .8 }],
  ['far hand', 'skin', '206,166 226,150 244,152 252,166 240,178 216,180'],
  ['sleeve', 'cloak', '120,110 150,104 168,136 214,160 208,184 160,184 128,160'], ['sleeve light', 'cloakLit', '150,104 168,136 214,160 212,172 164,154 140,124'],
  ['hand', 'skin', '208,162 228,160~ 248,170 256,186 246,192 226,184 208,184'],
  ['head', 'HEAD', H.bare, { x: 126, y: 90, s: .68, rot: 38 }],
] };

// ---- the young child of the wise men's visit: a toddler, not a baby
const childT = { tunic: C.cream, tunicShade: C.sand, line: C.navy, skin: '#6b4030', skinLit: C.sand, hair: C.hair, belt: C.crimson };
const kidHead = { name: 'child head', anchor: [40, 60], height: 60, tones: childT, layers: [
  ['face', 'skin', '26,14 54,12 59,22 59,28 65,38 60,41 61,46 58,54~ 48,60~ 38,56 28,42'], ['face light', 'skinLit', '57,16 59,28 65,38 60,41 61,46 58,54 57,44 60,38 56,28'],
  ['hair', 'hair', '58,20 60,12 52,8 50,2 40,4 32,-1 24,5 14,8 14,18 8,26 14,34 12,42 22,48 30,50 34,40 34,32 42,28 44,18 52,16'], ['ear', 'skin', '30,32 36,30~ 37,38~ 32,43'], ['brow', 'hair', '50,24 57,24 57,26 51,27'], ['eye', 'hair', '52,30 57,30 56,33 53,33'] ] };
export const childStanding = { name: 'young child standing', anchor: [54, 200], height: 200, tones: childT, layers: [
  ['far leg', 'skin', '60,160 74,160 74,186 86,194 86,200 62,200'], ['near leg', 'skin', '36,160 52,160 50,186 62,194 62,200 36,200'],
  ['tunic', 'tunic', '42,64 62,62 74,76 80,112 88,168 22,170 28,112 32,78'], ['tunic shade', 'tunicShade', '42,64 32,78 28,112 22,170 50,170 48,112'], ['fold', 'line', '60,112 66,168 60,168'], ['fold', 'line', '44,116 40,168 36,168'], ['belt', 'belt', '30,106 78,104 79,112 29,114'],
  ['far arm', 'skin', '74,80 94,86 112,76 116,82 98,98 76,96'], ['sleeve', 'tunic', '56,68 74,74 90,82 86,98 66,94'], ['sleeve edge', 'tunicShade', '90,82 86,98 80,96 84,80'],
  ['neck', 'skin', '46,52 62,54 62,68 46,68'], ['neck2', 'skin', '46,50 60,50 60,66 46,66'], ['head', 'PART', kidHead, { x: 54, y: 60, s: .92 }],
] };
export const childSitting = { name: 'young child sitting', anchor: [50, 128], height: 128, tones: childT, layers: [
  ['tunic', 'tunic', '40,58 60,56 72,68 76,92 104,100 112,118 100,128 30,128 26,104 30,72'], ['tunic shade', 'tunicShade', '40,58 30,72 26,104 30,128 56,128 48,100 46,76'], ['fold', 'line', '58,100 90,108 104,120 80,114'],
  ['feet', 'skin', '102,112 118,122 124,134 112,136 98,126'],
  ['arm', 'skin', '66,72 88,80 108,70 112,77 92,94 68,90'], ['sleeve', 'tunic', '54,62 72,68 86,77 82,93 62,88'],
  ['neck', 'skin', '44,46 60,48 60,62 44,62'], ['head', 'PART', kidHead, { x: 52, y: 55, s: .9, rot: -4 }],
] };
export const maryWithYoungChild = { ...marySeatedAlone, name: 'Mary with the young child', layers: [...aloneBody, ['child', 'PART', childSitting, { x: 1256, y: 690, s: .86, rot: 4 }], ['hand', 'skin', '1218,668 1236,662~ 1258,668 1262,676 1244,680 1222,680'], ['sleeve', 'robe', '1184,650 1212,646 1240,662 1238,682 1206,700~ 1184,706~ 1176,690'], ['sleeve light', 'robeLit', '1212,646 1240,662 1238,682 1226,672']] };

import { shepherdStanding } from './shepherds.mjs';
// Joseph upright with his staff, watching over them
export const josephStanding = { ...shepherdStanding, name: 'Joseph standing', tones: { ...JOSEPH.blue, robeLit: C.cream, robe: C.sand, wood: '#8d5426', belt: C.rust, skin: C.skinDark }, layers: shepherdStanding.layers.map(l => l[0] === 'crook' ? ['crook', 'wood', '198,440 226,60', { line: 8, part: 'crook' }] : l[1] === 'HEAD' ? ['head', 'HEAD', H.bare, { x: 122, y: 98, s: .8, rot: 14 }] : l) };
// the women at the tomb wear other colours, so nobody takes them for Mary of the stable
export const WOMAN = { slate: { robe: '#3d5878', robeLit: '#6f8ba8', robeShade: C.navyMid, veil: C.sand, veilLit: C.cream, veilShade: C.stone, base: C.navy, line: C.navy, collar: C.cream },
  amber: { robe: C.amberDeep, robeLit: C.amber, robeShade: C.rust, veil: C.stone, veilLit: C.sand, veilShade: C.stoneDark, base: C.navy, line: C.navy, collar: C.cream } };
// rope from the donkey's halter to Joseph's hand; pass the same options used to draw them
export const leadRope = (don, jos, { color = C.cream, w = 4, sag = 26 } = {}) => { const s = don.s ?? don.h / 474, k = jos.s ?? jos.h / josephWalking.height, f = don.flip ? -1 : 1, e = jos.flip ? -1 : 1;
  const a = { x: don.x + 268 * s * f, y: don.y - 192 * s }, b = { x: jos.x - 86 * k * e, y: jos.y - 222 * k }; return line([a, { x: (a.x * .55 + b.x * .45), y: Math.max(a.y, b.y) + sag, sm: 1 }, b], color, w, { name: 'lead rope', cap: 'round' }); };

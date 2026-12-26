// Sunday, a hand's width. The same iron straps reappear behind Thomas.
import { INK, GOLD, cut, tone, edge, g, light, mask, place, patch, vignette, panel } from '../print.mjs';
import { night, cypress } from '../hillside.mjs';
import { city, barredDoor } from '../jerusalem.mjs';
import { blocks, lantern, flame } from '../workshop.mjs';
import { profile, friend } from '../cast.mjs';

function torch(x, y) {
  return place('the patrol', x, y, [
    light(0, -34, 48, '#eb6c15', .58),
    cut('-4,3 -5,-18 -4,-24 -1,-24 0,-33 6,-33 8,-25 11,-22 12,2', INK),
    edge('-6,-2 -6,-32', '#713223', 2.7),
    cut('-10,-36 -1,-36 -4,-28 -8,-28', '#34171b'),
    flame(-6, -34, .19),
    edge('1,-33 5,-34 8,-31', GOLD, 1),
  ]);
}

const alley = g('the lane', [
  night(465, 48, 30), light(373, 204, 154, '#ff8744', .65),
  cypress(332, 218, 109), cypress(349, 218, 91), cypress(404, 173, 76),
  city(239, 171, .98, { dark: true, wall: false, seed: 72 }),
  tone('-8,242 511,223 844,366 844,481 -8,481', [383, 204, 404, 381], '#b56932', '#2e2532', '#151729', '#0b1124'),
  edge('238,235 494,224', GOLD, 1.7, .58),
  torch(346, 233), torch(446, 229),
  cut('123,81 266,53 266,259 123,298', '#101a2e'),
  edge('123,81 266,53', '#566184', 2), patch(238, 106, 5, 18, '#e99d46'),
  cut('50,75 152,68 228,128 228,268 155,310 24,338', '#091124'),
  cut('0,78 152,68 155,310 -5,359', '#1b2942'),
  edge('20,78 152,68 228,128', '#7d8aa6', 2.5),
  patch(104, 148, 15, 37, '#d28838'), light(111, 168, 38, '#ffad44', .38),
  cut('-6,25 69,19 97,44 97,328 69,348 -6,353', '#0a1427'),
  cut('-5,26 69,18 69,348 -6,353', '#111d33'), edge('-5,26 69,18 97,44', '#49567a', 2.4),
  tone('-8,395 164,346 416,297 650,248 775,373 494,477 -6,476',
    [356, 367, 256], [0, '#f2a853', .86], [.65, '#b77846', .4], [1, '#a96f36', 0]),
]);

const house = '487,53 841,-32 841,481 487,374';
const opening = '546,142 651,128 651,423 546,393';
const entry = g('a door opens', [
  mask('the friends’ house', house, [
    tone(house, [475, 196, 807, 177], '#495377', '#273754', '#131e35'),
    blocks(486, 54, 368, 462, { row: 38, span: 78, color: '#040b1e', tilt: -.116 }),
    cut('479,56 839,-34 844,14 499,78', '#15213a', .65),
    cut('486,51 844,-38 844,-26 485,59', '#80829a'),
    edge('487,49 487,389', '#697391', 4),
    cut('725,105 791,94 791,167 725,173', '#29171a'),
    tone('748,102 775,97 775,169 748,171', [746, 124, 778, 126], '#9c4826', '#ffd673', '#9f4717'),
    patch(750, 101, 6, 69, '#381e1d'),
    edge('725,173 791,167', '#cf8145', 1.6), light(763, 149, 66, '#fea43a', .24),
    tone('530,128 666,108 666,430 530,402', [614, 127, 604, 409], '#fcc26a', '#b57240', '#654333'),
    cut('537,132 662,115 662,421 650,408 650,131 545,146 545,392 537,389', '#ffe6a4', .55),
  ]),
  tone('540,389 653,415 611,481 253,481', [566, 392, 551, 467], [0, '#ffcf66', .97], [1, '#ba6725', 0]),
  mask('a cautious look out', opening, [
    tone(opening, [640, 132, 642, 421], '#ffcd53', '#fff7c0', '#eb7417'),
    cut('M628 432L629 254Q630 235 641 218L642 183L665 174V431Z', '#171323'),
    profile(623, 151, 57, { beard: true, hair: true, tired: true, seed: 43 }),
    cut('M630 250L637 227L651 203L635 249Z', '#643325'),
    barredDoor(545, 141, 76, 295, -7, false),
    cut('614,135 623,131 623,418 614,417', '#180e19'),
    edge('546,143 622,132 623,415', '#ffbb4e', 2.4),
    g('fingertips round the edge', [
      cut('M632 265L613 259Q607 259 609 265L622 272L607 269Q601 270 605 275L618 281L608 280Q603 283 608 286L620 290L613 291Q610 295 617 297L633 299L640 286L639 273Z', '#a45529'),
      cut('M635 270L633 284L627 290L614 292L630 301L643 296L642 277Z', '#4e211c'),
      edge('M610 264L627 271M607 275L625 280M609 286L623 289', '#4c211c', 2),
      edge('M609 263Q608 257 616 260L630 265M605 274Q603 268 610 270L622 273M606 284Q604 279 611 280L622 283M614 294L614 291L623 292', GOLD, 2.2),
    ]),
  ]),
  light(631, 132, 47, '#ffc654', .54),
]);

function bearer(x, y, s, color, name, woman) {
  return g(name, [
    friend(x, y, s, { color, woman, walking: true }),
    lantern(x + 68 * s, y - 95 * s, .254 * s),
    light(x + 65 * s, y - 100 * s, 45 * s, '#ffa733', .34),
  ]);
}

export default panel([
  alley, entry,
  friend(146, 364, .88, { color: 'flax', band: true, walking: true }),
  place('walking staff', -34, 0, [
    edge('M220 363L244 202C246 185 265 190 257 202', '#31191b', 5),
    edge('M219 361L243 201C244 186 265 188 256 201', '#ffbe55', 2.3),
    edge('M234 251L241 252M233 254L240 255', '#af5b2b', 2.6),
  ]),
  bearer(284, 373, .87, 'red', 'Tirzah', true),
  bearer(399, 382, .93, 'blue', 'the second light', false),
  vignette(401, .7),
]);

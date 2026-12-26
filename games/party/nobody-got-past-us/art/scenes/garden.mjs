// The lobby. The players stand in the open foreground, on either side of two fires.
import { INK, GOLD, panel, edge, cut, patch, tone, light, g, vignette } from '../print.mjs';
import { night, cypress, oliveTree, olive, scrub } from '../hillside.mjs';
import { rock, boulder, watchFire, gravel } from '../rock.mjs';
import { blocks } from '../workshop.mjs';

function wall(x, width) {
  return g('low wall', [
    tone(`M${x} 261h${width}v47h-${width}Z`, [0, 266, 0, 307], '#675555', '#282432', INK),
    blocks(x, 261, width, 48, { row: 16, span: 44, color: INK }),
    patch(x, 259, width, 2, '#f3b364'),
    ...Array.from({ length: Math.floor(width / 45) }, (_, i) => {
      const u = x + i * 45;
      return [
        cut(`M${u} 258l5 -6h36l2 7Z`, '#393342'),
        edge(`M${u + 4} 252l31 -1`, GOLD, 1.6),
      ];
    }),
  ]);
}

export default panel([
  night(687, 53, 32),
  cypress(63, 296, 182), cypress(105, 297, 122),
  oliveTree(400, 274, .48, 15), oliveTree(652, 292, .53, 28),
  oliveTree(803, 281, .93, 45),
  rock(235, 296, .765, { closed: true }), boulder(232, 242, 56), cypress(345, 300, 76, true),
  cypress(48, 302, 226, true), cypress(78, 302, 160, true),
  gravel(302, 530, { lit: '#53403b', color: '#131a2a' }),
  oliveTree(518, 287, .875, 1),
  wall(376, 208), wall(725, 118),
  cut('546,296 719,287 711,301 635,312 678,318 557,321', '#302739'),
  cut('575,304 640,301 701,307 638,308 610,317', '#bb7e42'),
  light(669, 301, 56, '#ffac40', .58),
  watchFire(153, 337, .7), watchFire(510, 348, .8),
  scrub(33, 325, .85), scrub(369, 307, .72, true), scrub(776, 418, 1, true),
  olive(-4, -4, .81, 9), vignette(353, .75),
]);

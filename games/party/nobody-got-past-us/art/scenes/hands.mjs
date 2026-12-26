// Luke 24. The hem and both feet stay in the second frame, on the same ground.
import { FRAME, INK, IVORY, edge, light, mask, tone, panel, vignette } from '../print.mjs';
import { palms, pairOfFeet } from '../anatomy.mjs';

const split = '571,-5 842,-5 842,475 498,475';
export default panel([
  tone(FRAME, [232, 146, 401], '#ffbd59', '#c27628', '#351e1f'),
  light(247, 132, 228, '#ffe49e', .64),
  palms(265, 129, .97),
  mask('feet on the stone floor', split, [
    tone(split, [703, 126, 273], '#ffd87d', '#c67821', '#74391e'),
    tone('480,251 842,239 842,480 480,480', [691, 257, 229], '#ffe693', '#c37d36', '#582c20'),
    pairOfFeet(),
  ]),
  vignette(273, .96),
  edge('571,-6 498,477', INK, 7), edge('574,-6 501,477', IVORY, 4),
]);

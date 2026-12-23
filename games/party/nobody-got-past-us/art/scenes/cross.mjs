// The Dossier's hill with three crosses, with its shafts of light put out: the sky went dark.
import { K, P, rect } from '../props.mjs';
import hill from '../../../bethlehem-dossier/art/vector/scenes/comic-17-cross.mjs';
const { C, stipple } = K;
const dark = ['crimson behind the light', 'far shaft, down to the town', 'wide shaft', 'amber shaft', 'pale shaft'].reduce((svg, name) => {
  const at = svg.indexOf(`<g data-name="${name}">`), end = svg.indexOf('</g>\n', at);
  if (at < 0) throw new Error(`The hill has no ${name}.`);
  return svg.slice(0, at) + svg.slice(end + 5);
}, hill);
const cloud = dark.indexOf('<g data-name="torn cloud">'), sprayed = dark.lastIndexOf('<g><defs>', cloud);
export default (dark.slice(0, sprayed) + [P.fade('the dark sky', '-30,-30 1702,-30 1702,640 -30,640', '#231d3d', '#8a4a58', [1010, 60, 1010, 600], 0.5, '#4a3558')].join('') + dark.slice(cloud)).replace(/<\/g><\/svg>$/, `${[
  rect(-30, -30, 1702, 971, C.navy, { op: 0.2 }), stipple('-30,470 1702,470 1702,971 -30,971', C.navy, [0, 720, 0, 480], { k: 0.9 }),
].join('')}</g></svg>`);

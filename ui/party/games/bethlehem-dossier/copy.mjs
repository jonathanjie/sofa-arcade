/** Every line players read, in one place. */
import { PLINTHS, STREETS } from './town-map.mjs';
import { PALACE, inStudy } from './world.mjs';

export const PARTS = [
  null,
  { title: 'Part one: Serve Herod', goal: 'Finish Herod’s report' },
  { title: 'Part two: Escape the palace', goal: 'Open the great door before dawn' },
  { title: 'Part three: Get the family out', goal: 'Get the family out of Bethlehem' },
];
/** One line for each phase but `jobs`, which counts. The goal is always plain. How to reach it is the puzzle. */
export const PHASES = {
  pull: 'Print it. Everyone on the press!',
  keys: 'Find the iron keys. Unchain Herod’s press.',
  rings: 'Work Herod’s press.',
  latch: 'Open Herod’s study.',
  study: 'Take his great keys. Stand still when he stirs.',
  heave: 'Lift the bar together!',
  run: 'Run! Get out through the great door!',
  find: 'Find the house that fits every clue. Knock like a friend.',
  lead: 'Light their way to the Egypt road.',
  away: 'They’re through! Run for the Egypt road!',
};
const COUNT = ['', 'One line is missing.', 'Two lines are missing.', 'Three lines are missing.'];
/** Why the family is not following the lantern. */
const WAITS = {
  light: 'They won’t cross torchlight. Put out the torch.', lost: 'They’ve lost the light. Go back for them.', hiding: 'They’re hiding from the patrol. Wait for them.',
};
/** The goal follows how far the clerks have come, though the phase does not change. */
export function goalLine({ phase, places, reports, lambs, wait }) {
  if (phase === 'jobs') return `${COUNT[reports.filter(report => report < 2).length]} Bring each report to his press.`;
  if (phase === 'find' && (lambs[0] < lambs[1] || lambs[2] < lambs[3])) return 'Bring the lost lambs to the shepherds. They know the house.';
  if (phase === 'lead' && wait) return WAITS[wait];
  if (phase === 'rings' && places.includes('scales')) return `${PHASES.rings} Bring the stones to the scales.`;
  if (phase !== 'study' || places.includes('study')) return PHASES[phase];
  return places.includes('scales') ? 'The study is empty. Open the sealed box.' : 'The study is empty. Take every great key to the great door.';
}
export function alarmLine({ part, open, boots, first, herod }) {
  if (['stir', 'awake'].includes(herod)) return 'Herod stirs. Freeze!';
  if (open) return 'The captain is coming. Run!';
  if (!boots) return 'If he sees you away from a desk, you’re caught';
  return part === 1 && first ? 'Boots! The captain likes busy clerks. Get to a desk!' : 'Boots! The captain is coming. Get to a desk!';
}
export const CARRYING = {
  scroll: 'A finished report. Herod’s press is waiting',
  letter: 'A sealed letter, blank by daylight', bag: 'One bag of nine. Where are the rest?', key: 'An iron key. It belongs in Herod’s press',
  study: 'The key to Herod’s study', great: 'A great key for the great door', box: 'No lock. No hinge. Light shows it and weight opens it',
  shard: 'A piece of a broken mould. The kiln wants it back', stone: 'A weighing stone. The scales miss it', thread: 'Join the pair. Cover every tile.',
  lamb: 'A lost lamb. Walk softly', lantern: 'They follow this light. Don’t go too far ahead',
};
/** Where nobody needs a panel. A stick pushed any way gets them up again. */
const SITTING = { desk: 'All clear. Push the stick to get up.', hay: 'Hidden. Push the stick to come out.', torch: 'Smothering the torch. Stay here…' };
/** The line at the top of a phone: what this clerk is doing now, or what to do next. */
export function clerkLine(state) {
  const { you, act, pull, boots, open, phase, wait } = state;
  if (you.stun) return `Caught! Frozen for ${Math.ceil(you.stun / 1000)}…`;
  if (act?.kind === 'pull') return pull && pull.crew < pull.need ? `Pull! It takes ${pull.need - pull.crew} more of you.` : 'Pull! Stay on the press…';
  // The captain never comes in here, and only the TV shows Herod stir.
  if (phase === 'study' && inStudy(you)) return 'Watch the TV. Stand still when he stirs!';
  if (boots && !open) return act?.kind === 'desk' ? 'Look busy! Stay until he’s gone.' : 'Boots! Get to a desk!';
  if (act?.kind === 'desk' && phase === 'pull') return `${PHASES.pull} Push the stick to get up.`;
  if (SITTING[act?.kind]) return SITTING[act.kind];
  if (you.i === 'lantern' && wait) return WAITS[wait];
  return CARRYING[you.i] ?? sharedJob(state) ?? goalLine(state);
}
/** The arrow only leads to a busy place when every seat is taken. */
function sharedJob({ phase, aim, you, others }) {
  const spot = phase === 'jobs' && PALACE.stations.find(({ id }) => id === aim);
  const busy = spot && !you.b && others.some(({ x, z, b }) => b && Math.hypot(x - spot.x, z - spot.z) < 0.6);
  return busy ? `Put your heads together at the ${STATION_NAMES[aim].toLowerCase()}.` : null;
}
/** The round marks on both screens: what each stands for, and 0 to do, 1 on its way or 2 done. */
export function marksOf({ part, phase, reports, keys, great, lambs }) {
  const row = (icon, [got, need]) => Array.from({ length: need }, (_, n) => [icon, n < got ? 2 : 0]);
  if (part === 1) return ['star', 'spear', 'bag'].map((icon, n) => [icon, reports[n]]);
  if (phase === 'keys') return row('key', keys);
  if (phase === 'study') return row('key', great);
  return phase === 'find' ? [...row('lamb', lambs.slice(0, 2)), ...row('lamb', lambs.slice(2))] : [];
}
const comic = name => `/assets/party/bethlehem-dossier/comic-${name}.webp`;
export const STORY = [
  { image: comic('01-eastern-riders'), text: 'Riders from the east are asking for a newborn king.' },
  { image: comic('02-herods-desk'), text: 'Herod says he wants to honour the child. You’re his best clerks. Finish his report tonight.' },
];
/** What the TV says beside the order. The second line of each is the loud one. */
export const ORDER_SAYS = {
  print: ['Good work, clerks.'], reread: ['He has your report. You remember it too.', 'Get to Bethlehem first.'], burn: ['It still says where they were.', 'Burn it.'],
};
/** Pages turned during the night. A page without an image shows Herod’s order. */
export const PAGES = {
  seal: { image: comic('04-twist-red-seal'), text: 'He never meant to honour him. You told him where to look.' },
  turn: { image: comic('05-defection'), text: 'You won’t help him. Get out of the palace tonight and reach the family first.' },
  orders: { image: comic('09-five-packets'), text: 'Five new orders, sealed tonight and written in code. His own press can read them.' },
  study: { image: comic('10-locked-room'), text: 'The keys to the great door are in here. So is he.' },
  awake: { image: comic('06-magi-beacon'), text: 'Herod is awake. He has lit the signal fire.' },
  reread: { text: ORDER_SAYS.reread.join(' ') },
  found: { image: comic('03-kataluma-night'), text: 'They believe you. They’ll follow your lantern.' },
  egypt: { image: comic('07-flight-to-egypt'), text: 'They took the road to Egypt. The soldiers find nobody.' },
  // Out of time. The same part starts again.
  again1: { image: comic('02-herods-desk'), text: 'Herod is tired of waiting. Finish what’s left.' },
  again2: { image: comic('04-twist-red-seal'), text: 'Dawn came too soon. The great door is still shut. Try again.' },
  again3: { image: comic('06-magi-beacon'), text: 'Dawn came too soon. Go back in from the edge of town. What you finished still counts.' },
};
/** The words wait until the picture has hung in silence for a while. */
export const WON = { image: comic('08-dawn-egypt'), text: 'They’re safe. You changed your minds.' };
/** Only for a night left running until the arcade closes it. Dawn itself never ends the game. */
export const LOST = { image: comic('04-twist-red-seal'), title: 'Dawn came too soon', text: 'The soldiers are on the march. Try the night again.' };

/** When each thing happens at the press, in milliseconds. The host and both screens keep to this. */
export const PRINT_AT = { lines: [1_500, 5_000, 8_500], silence: 12_000, red: 13_500, late: 17_500, gone: 19_000, end: 24_000 };
/** Herod's order, from `order` as the host sends it. Three lines the clerks worked out, and one they did not. */
export const orderLines = ([street, sign, spear, torch, horse]) => [
  { mark: 'star', text: `The star stands over ${STREETS[street].name}.`, by: 'Read by' },
  { mark: 'soldiers', text: `Send ${spear} spears, ${torch} torches, ${horse} horses.`, by: 'Counted by' },
  { mark: sign, text: `Strangers left gold at the sign of the ${sign}.`, by: 'Weighed by' },
  { text: 'Find him before dawn.', red: true },
];
/** What each shepherd knows, from a fact such as ['roof', 'dome', 0]. */
const FACTS = {
  washing: ['There’s no washing on their roof.', 'There’s washing on their roof.'],
  palm: ['No palm leaves shade their roof.', 'Palm leaves shade their roof.'],
  dome: ['Their roof is not a dome.', 'Their roof is a dome.'],
  jars: ['There are no jars in the yard.', 'There are jars in the yard.'],
  cart: ['There’s no cart in the yard.', 'There’s a cart in the yard.'],
  goat: ['There’s no goat in the yard.', 'There’s a goat in the yard.'],
};
export const factText = ([, value, is]) => FACTS[value][is];
export const STATION_NAMES = {
  archive: 'Scrolls', lamp: 'Lamp', dial: 'Star dial', window: 'Window', abacus: 'Abacus', gate: 'Gate', road: 'Road', scales: 'Scales',
  press: 'Herod’s press', pull: 'Herod’s press', study: 'Herod’s study', door: 'Great door', mosaic: 'Mosaic', rim: 'Well', kiln: 'Kiln',
  ladder0: 'Ladder', ladder1: 'Ladder', foldW: 'Shepherd', foldE: 'Shepherd', bell0: 'Bell', bell1: 'Bell',
  ...Object.fromEntries(PLINTHS.map((_, n) => [`torch${n}`, 'Torch'])),
};
export const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

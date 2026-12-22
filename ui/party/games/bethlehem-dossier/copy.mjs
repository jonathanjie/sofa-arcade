/** Every line players read, in one place. */
import { STREETS } from './town-map.mjs';

export const PARTS = [
  null,
  { title: 'Part one: Serve Herod', goal: 'Finish Herod’s report' },
  { title: 'Part two: Escape the palace', goal: 'Open the great door before dawn' },
  { title: 'Part three: Get the family out', goal: 'Get the family out of Bethlehem' },
];
/** One line for each phase. The goal is always plain. How to reach it is the puzzle. */
export const PHASES = {
  jobs: 'Three lines are missing. Bring each report to his press.',
  pull: 'Print it. Everyone on the press!',
  keys: 'Find the iron keys. Unchain Herod’s press.',
  rings: 'Work Herod’s press.',
  latch: 'Open Herod’s study.',
  study: 'Take his great keys. Don’t wake him.',
  heave: 'Lift the bar together!',
  run: 'Run! Get out through the great door!',
  find: 'Find their house. Knock like a friend.',
  lead: 'Light their way to the Egypt road.',
  away: 'They’re through! Run for the Egypt road!',
};
/** The goal changes when weighing stones lie about, and once Herod has no keys left, though the phase does not. */
export function goalLine({ phase, places }) {
  if (phase === 'rings' && places.includes('scales')) return `${PHASES.rings} Bring the stones to the scales.`;
  if (phase !== 'study' || places.includes('study')) return PHASES[phase];
  return places.includes('scales') ? 'The study is empty. Open the sealed box.' : 'The study is empty. Take every great key to the great door.';
}
export function alarmLine({ part, open, boots, first }) {
  if (open) return 'The captain is coming. Run!';
  if (!boots) return 'If he sees you away from a desk, you’re caught';
  return part === 1 && first ? 'Boots! The captain likes busy clerks. Get to a desk!' : 'Boots! The captain is coming. Get to a desk!';
}
export const CARRYING = {
  scroll: 'A finished report. Herod’s press is waiting',
  letter: 'A sealed letter, blank by daylight', bag: 'One bag of nine. Where are the rest?', key: 'An iron key. It belongs in Herod’s press',
  study: 'The key to Herod’s study', great: 'A great key for the great door', box: 'No lock. No hinge. Light shows it and weight opens it',
  shard: 'A piece of a broken mould. The kiln wants it back', stone: 'A weighing stone. The scales miss it', thread: 'A thread. Every tile wants one',
  lamb: 'A lost lamb. Walk softly', lantern: 'They follow this light. Don’t go too far ahead',
};
const comic = name => `/assets/party/bethlehem-dossier/comic-${name}.webp`;
export const STORY = [
  { image: comic('01-eastern-riders'), text: 'Riders from the east are asking for a newborn king.' },
  { image: comic('02-herods-desk'), text: 'Herod says he wants to honour the child. You’re his best clerks. Finish his report tonight.' },
];
/** Pages turned during the night. A page without an image shows Herod’s order. */
export const PAGES = {
  seal: { image: comic('04-twist-red-seal'), text: 'He never meant to honour him. You told him where to look.' },
  turn: { image: comic('05-defection'), text: 'You won’t help him. Get out of the palace tonight and reach the family first.' },
  orders: { image: comic('09-five-packets'), text: 'Five new orders, sealed tonight and written in code. His own press can read them.' },
  study: { image: comic('10-locked-room'), text: 'The keys to the great door are in here. So is he.' },
  awake: { image: comic('06-magi-beacon'), text: 'Herod is awake. He has lit the signal fire.' },
  reread: { text: 'He has your report. You remember it too. Get to Bethlehem first.' },
  found: { image: comic('03-kataluma-night'), text: 'They believe you. They’ll follow your lantern.' },
  egypt: { image: comic('07-flight-to-egypt'), text: 'They took the road to Egypt. The soldiers find nobody.' },
  // Out of time. The same part starts again.
  again1: { image: comic('02-herods-desk'), text: 'Herod is tired of waiting. Finish what’s left.' },
  again2: { image: comic('04-twist-red-seal'), text: 'Dawn came too soon. The great door is still shut. Try again.' },
  again3: { image: comic('06-magi-beacon'), text: 'The signal fire is burning. Go back in from the edge of town.' },
};
/** The words wait until the picture has hung in silence for a while. */
export const WON = { image: comic('08-dawn-egypt'), text: 'They’re safe. You changed your minds.' };
/** Only for a night left running until the arcade closes it. Dawn itself never ends the game. */
export const LOST = { image: comic('04-twist-red-seal'), title: 'Dawn came too soon', text: 'The soldiers are on the march. Try the night again.' };

/** When each thing happens at the press, in milliseconds. The host and both screens keep to this. */
export const PRINT_AT = { lines: [1_500, 5_000, 8_500], silence: 12_000, red: 13_500, late: 17_500, gone: 19_000, end: 24_000 };
/** The three lines the clerks worked out, from `order` as the host sends it. */
export const orderLines = ([street, sign, spear, torch, horse]) => [
  `THE STAR STANDS OVER ${STREETS[street].name.toUpperCase()}.`,
  `SEND ${spear} SPEARS, ${torch} TORCHES, ${horse} HORSES.`,
  `STRANGERS LEFT GOLD AT THE SIGN OF THE ${sign.toUpperCase()}.`,
];
export const RED_LINE = 'FIND HIM BEFORE DAWN.';
/** Up to four names go under each line. */
export function creditLine(line, names) {
  const more = names.length > 4 ? ` +${names.length - 4}` : '';
  return `${['Read', 'Counted', 'Weighed'][line]} by ${names.slice(0, 4).join(', ')}${more}`;
}
/** `mine` has a bit for each line, and 8 for being there when it was printed. Without lines, the phone shows what `text` says. */
export function myLines(order, mine) {
  const lines = orderLines(order).filter((_, n) => mine >> n & 1);
  if (lines.length) return { lines, text: 'You told him this.' };
  return mine & 8 ? { lines, text: 'You pulled the press.' } : { lines: [RED_LINE], text: '' };
}
/** What each shepherd knows, from a fact such as ['roof', 'dome', 0]. */
const FACTS = {
  washing: ['There’s no washing on their roof.', 'There’s washing on their roof.'],
  palm: ['Their roof has no palm leaves.', 'Their roof is shaded with palm leaves.'],
  dome: ['Their roof is not a dome.', 'Their roof is a dome.'],
  jars: ['There are no jars in the yard.', 'There are jars in the yard.'],
  cart: ['There’s no cart in the yard.', 'There’s a cart in the yard.'],
  goat: ['There’s no goat in the yard.', 'There’s a goat in the yard.'],
};
export const factText = ([, value, is]) => FACTS[value][is];
export const PRINTING = { stop: 'STOP THE PRESS', late: 'Too late.', praise: 'Good work, clerks.' };
export const BURNING = { text: 'It still says where they were.', ask: 'Burn it.', hold: 'Hold to burn it' };

export const STATION_NAMES = {
  archive: 'Scrolls', lamp: 'Lamp', dial: 'Star dial', window: 'Window', abacus: 'Abacus', gate: 'Gate', road: 'Road', scales: 'Scales',
  press: 'Herod’s press', pull: 'Herod’s press', study: 'Herod’s study', door: 'Great door', mosaic: 'Mosaic', rim: 'Well', kiln: 'Kiln',
  ladder0: 'Ladder', ladder1: 'Ladder', foldW: 'Shepherd', foldE: 'Shepherd', bell0: 'Bell', bell1: 'Bell',
};
export const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

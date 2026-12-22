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
  keys: 'Find the iron keys. Take each one to Herod’s press.',
  rings: 'Work Herod’s press.',
  latch: 'Take the new key to Herod’s study.',
  study: 'Take his great keys to the great door. Stand still when he stirs.',
  heave: 'Every key fits! Lift the bar on the great door together.',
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
/**
 * Everything a clerk can carry: what it is and where it goes. The goal is always plain, even where the puzzle is not.
 * `to` is a station. A lamb suits either shepherd, a box that has been read goes on to the scales, and two things have no station at all.
 */
export const CARRY = {
  scroll: { name: 'a finished report', to: 'press' },
  letter: { name: 'a sealed letter', to: 'lamp' },
  bag: { name: 'a bag', to: 'scales' },
  key: { name: 'an iron key', to: 'press', card: 'It opens a chain on Herod’s press. Take it there.' },
  study: { name: 'the key to Herod’s study', short: 'this key', to: 'study', card: 'Take it to the study door.' },
  great: { name: 'a great key', to: 'door', card: 'It fits the great door. Take it there.' },
  box: { name: 'Herod’s sealed box', to: 'lamp', why: 'A great key is locked inside.' },
  shard: { name: 'a piece of a mould', to: 'kiln' },
  stone: { name: 'a weighing stone', to: 'scales' },
  thread: { name: 'a thread', line: 'Walk it to the other peg of its colour. Cover every tile.' },
  lamb: { name: 'a lost lamb', to: 'foldW', why: 'Walk softly.' },
  lantern: { name: 'the lantern', line: 'Lead the family to the Egypt road. Don’t go too far ahead.' },
};
/** How a place sounds inside a sentence. */
const PLACE_IN_WORDS = {
  press: 'Herod’s press', lamp: 'the lamp', scales: 'the scales', study: 'the door of Herod’s study', door: 'the great door', kiln: 'the kiln', foldW: 'a shepherd', foldE: 'a shepherd',
};
/** The host's arrow knows best, unless it only leads to a doorway on the way. */
const goesTo = (item, aim) => PLACE_IN_WORDS[aim] ?? PLACE_IN_WORDS[CARRY[item].to];
const capital = text => text[0].toUpperCase() + text.slice(1);
/** The line on the phone of whoever carries it. */
export const carryLine = (item, aim) => CARRY[item].line ?? `Take ${CARRY[item].short ?? CARRY[item].name.replace(/^an? /, 'this ')} to ${goesTo(item, aim)}.${item === 'lamb' ? ' Walk softly.' : ''}`;
/** What a phone says at the moment its clerk picks something up. */
export const carryCard = (item, aim) => ({ title: capital(CARRY[item].name), text: CARRY[item].line ?? CARRY[item].card ?? `${CARRY[item].why ? `${CARRY[item].why} ` : ''}Take it to ${goesTo(item, aim)}.` });
/** Where the thing in this clerk's hands belongs. While the arrow leads to a desk or a doorway, a box that has been read still goes on to the scales. */
export const boundFor = ({ you, aim, box }) => (you.i === 'box' && box?.signs ? 'scales' : aim);
/** What the TV says the first time anyone picks up such a thing. */
export const foundText = (name, item, aim) => `${name} has ${CARRY[item].name}. ${carryCard(item, aim).text}`;
/** The stations on the TV that wait for something in somebody's hands, each with what is on its way. */
export function awaited({ players, places, box }) {
  const waiting = {};
  for (const { i } of players) {
    const ids = i === 'lamb' ? places.filter(id => id.startsWith('fold')) : i === 'box' && box?.signs ? ['scales'] : [CARRY[i]?.to ?? []].flat();
    for (const id of ids) waiting[id] = [...waiting[id] ?? [], i];
  }
  return waiting;
}
/** Where nobody needs a panel. A stick pushed any way gets them up again. */
const SITTING = { desk: 'All clear. Push the stick to get up.', hay: 'Hidden. Push the stick to come out.', torch: 'Smothering the torch. Stay here…' };
/** The line at the top of a phone: what this clerk is doing now, or what to do next. */
export function clerkLine(state) {
  const { you, act, pull, boots, open, phase, wait } = state;
  if (you.stun) return `Caught! Frozen for ${Math.ceil(you.stun / 1000)}…`;
  if (act?.kind === 'pull') return pull && pull.crew < pull.need ? `Pull! It takes ${pull.need - pull.crew} more of you.` : 'Pull! Stay on the press…';
  // The captain never comes in here, and only the TV shows Herod stir.
  const withHerod = phase === 'study' && inStudy(you);
  if (withHerod && !you.i) return 'Watch the TV. Stand still when he stirs!';
  if (boots && !open && !withHerod) return act?.kind === 'desk' ? 'Look busy! Stay until he’s gone.' : 'Boots! Get to a desk!';
  if (act?.kind === 'desk' && phase === 'pull') return `${PHASES.pull} Push the stick to get up.`;
  if (SITTING[act?.kind]) return SITTING[act.kind];
  if (you.i === 'lantern' && wait) return WAITS[wait];
  return you.i ? carryLine(you.i, boundFor(state)) : sharedJob(state) ?? goalLine(state);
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
  {
    image: comic('10-locked-room'), text: 'The palace scrolls say where. Herod’s own scribes read it out to him.',
    verse: 'But you, Bethlehem Ephrathah, being small among the clans of Judah, out of you one will come out to me that is to be ruler in Israel; whose goings out are from of old, from ancient times.', from: 'Micah 5:2',
  },
  { image: comic('02-herods-desk'), text: 'Herod says he wants to honour the child. You’re his best clerks. Finish his report tonight.' },
];
/** For anyone who wants to know more, on every phone beside the last page. */
export const READ_MORE = 'Read more in the Bible: Luke 2 and John 3.';
/** What the TV says beside the order. The second line of each is the loud one. */
export const ORDER_SAYS = {
  print: ['Good work, clerks.'], reread: ['He has your report. You remember it too.', 'Get to Bethlehem first.'], burn: ['It says where they were, and it has your names on it.', 'Burn it.'],
};
/**
 * Pages turned during the night. A page without an image shows Herod’s order, or embers once that is burnt.
 * `verse` is the World English Bible word for word, as it stands at `from`. Everything else is the story’s own telling.
 * `look` zooms into a picture: where to look, in percent, and how close.
 */
export const PAGES = {
  seal: { image: comic('04-twist-red-seal'), text: 'He never meant to honour him. You told him where to look.' },
  turn: { image: comic('05-defection'), text: 'You won’t help him. Get out of the palace tonight and reach the family first.' },
  orders: { image: comic('09-five-packets'), text: 'Five new orders, sealed tonight and written in code. His own press can read them.' },
  study: { image: comic('10-locked-room'), text: 'The keys to the great door are in here. So is he. Carry every key out to the great door, and don’t wake him.' },
  awake: { image: comic('06-magi-beacon'), text: 'Herod is awake. He would kill to keep his throne. He has lit the signal fire.' },
  reread: { text: ORDER_SAYS.reread.join(' ') },
  angel: {
    image: comic('03-kataluma-night'), look: [0, 35, 1.75], text: 'The shepherd whispers what an angel told them, out in the fields.',
    verse: 'Don’t be afraid, for behold, I bring you good news of great joy which will be to all the people. For there is born to you today, in David’s city, a Savior, who is Christ the Lord.', from: 'Luke 2:10–11',
  },
  name: {
    image: comic('03-kataluma-night'), look: [82, 120, 1.5], text: 'Joseph opens the door. “His name is Jesus,” he says. An angel had told him why.',
    verse: 'She shall give birth to a son. You shall call his name Jesus, for it is he who shall save his people from their sins.', from: 'Matthew 1:21',
  },
  found: { image: comic('03-kataluma-night'), text: 'They believe you. They’ll follow your lantern.' },
  egypt: { image: comic('07-flight-to-egypt'), text: 'They took the road to Egypt. The soldiers find nobody.' },
  ash: {
    ember: true, text: 'Your names were on that order. Now it is gone. That is what God’s forgiveness is like.',
    verse: '…having forgiven us all our trespasses, wiping out the handwriting in ordinances which was against us; and he has taken it out of the way, nailing it to the cross…', from: 'Colossians 2:13–14',
  },
  // The words wait until the picture has hung in silence for a while.
  safe: { image: comic('08-dawn-egypt'), text: 'They’re safe. You changed your minds.' },
  king: { image: comic('08-dawn-egypt'), look: [51, 48, 1.7], text: 'Herod would kill to keep his throne. This King came to give up his own life, even for Herod’s clerks.' },
  jesus: {
    image: comic('08-dawn-egypt'), look: [70, 30, 1.25], text: 'The child is Jesus, the Son of God. He died for our sins and rose again. He forgives anyone who turns to him.',
    verse: 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.', from: 'John 3:16',
  },
};
/** The last comic, once the order is ash. Its final page stays up until the TV moves on. */
export const ENDING = ['ash', 'safe', 'king', 'jesus'];
/** Only for a night left running until the arcade closes it. Nothing in the game itself ever runs out. */
export const LOST = { image: comic('01-eastern-riders'), title: 'That’s all for tonight', text: 'You’ve played for hours, so the arcade is closing this night. Well done for getting so far. Come back and finish the story another time.' };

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
const twoDigits = value => String(value).padStart(2, '0');
export function clockText(seconds) {
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  return `${hours ? `${hours}:${twoDigits(minutes)}` : minutes}:${twoDigits(seconds % 60)}`;
}
/** Shown quietly once the story is over: how long they played, in all and part by part. */
export const timesText = ({ time, times }) => `You got them away in ${clockText(time)}.\n${['The report', 'The palace', 'Bethlehem'].map((name, n) => `${name} ${clockText(times[n])}`.replaceAll(' ', '\u00a0')).join(' · ')}`;

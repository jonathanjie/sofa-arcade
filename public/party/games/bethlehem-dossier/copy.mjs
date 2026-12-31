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
  if (phase === 'jobs') return COUNT[reports.filter(report => report < 2).length];
  if (phase === 'find' && (lambs[0] < lambs[1] || lambs[2] < lambs[3])) return 'The shepherds are searching for their lost lambs.';
  if (phase === 'lead' && wait) return WAITS[wait];
  if (phase === 'rings' && places.includes('scales')) return `${PHASES.rings} Bring the stones to the scales.`;
  if (phase !== 'study' || places.includes('study')) return PHASES[phase];
  return places.includes('scales') ? 'The study is empty. Open the sealed box.' : 'The study is empty. Take every great key to the great door.';
}
export function alarmLine({ open, boots, herod }) {
  if (['stir', 'awake'].includes(herod)) return 'Herod stirs. Freeze!';
  if (open) return 'The captain is coming. Run!';
  if (!boots) return 'If he sees you away from a desk, you’re caught';
  return 'Boots! The captain is coming. Get to a desk!';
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
  // The captain never comes in here.
  const withHerod = phase === 'study' && inStudy(you);
  if (withHerod && !you.i) return 'Carry the great keys to the door.';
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
/**
 * Each page holds one idea, short enough to read aloud from a sofa in its ten seconds.
 * `verse` is the World English Bible word for word, as it stands at `from`. Everything else is the story’s own telling.
 * `look` zooms into a picture: where to look, in percent, and how close. A second number over 100 lifts the picture above the words.
 */
export const STORY = [
  { image: comic('01-eastern-riders'), text: 'Wise men arrive in Jerusalem.', verse: 'Where is he who is born King of the Jews? For we saw his star in the east, and have come to worship him.', from: 'Matthew 2:2' },
  { image: comic('02-herods-desk'), look: [15, 10, 1.5], text: 'Herod is king here, and he wants no other.', verse: 'When King Herod heard it, he was troubled, and all Jerusalem with him.', from: 'Matthew 2:3' },
  {
    image: comic('10-locked-room'), text: 'Herod’s scribes know where: Bethlehem.',
    verse: 'But you, Bethlehem Ephrathah, being small among the clans of Judah, out of you one will come out to me that is to be ruler in Israel…', from: 'Micah 5:2',
  },
  {
    image: comic('06-magi-beacon'), look: [96, 105, 2], text: 'Herod sends the wise men to Bethlehem.',
    verse: 'Go and search diligently for the young child. When you have found him, bring me word, so that I also may come and worship him.', from: 'Matthew 2:8',
  },
  { image: comic('02-herods-desk'), text: 'You’re his best clerks. The wise men haven’t come back. Finish Herod’s report tonight, so he can find the child.' },
];
/** For anyone who wants to know more, on every phone beside the last page. */
export const READ_MORE = 'Read more in the Bible: Matthew 2, Luke 2 and John 3.';
/** What the TV says beside the order. The second line of each is the loud one. */
export const ORDER_SAYS = {
  print: ['Good work, clerks.', 'Give it to the soldiers.'], reread: ['Herod has your report. You remember it too.', 'Get to Bethlehem first.'], burn: ['The ink is dry. Your names are still there.', 'Burn it.'],
};
/** Pages turned during the night. A page without an image shows Herod’s order, or embers once that is burnt. `cue` changes the music. */
export const PAGES = {
  gifts: {
    image: comic('12-gifts'), look: [50, 150, 1.06], cue: 'dawn', text: 'The wise men had already found the child, in a house.',
    verse: '…they fell down and worshiped him. Opening their treasures, they offered to him gifts: gold, frankincense, and myrrh.', from: 'Matthew 2:11',
  },
  warned: {
    image: comic('06-magi-beacon'), look: [96, 105, 2], text: 'The wise men never told Herod. That’s why he needed your report.',
    verse: 'Being warned in a dream that they shouldn’t return to Herod, they went back to their own country another way.', from: 'Matthew 2:12',
  },
  turn: { image: comic('05-defection'), text: 'Herod wants the child dead. Your report tells his soldiers where to look. Get out and warn the family.' },
  orders: { image: comic('09-five-packets'), text: 'Five new orders, sealed tonight and written in code. His own press can read them.' },
  study: { image: comic('10-locked-room'), text: 'The keys to the great door are in here. So is Herod. Carry every key out, and don’t wake him.' },
  awake: { image: comic('06-magi-beacon'), text: 'Herod is awake. He would kill to keep his throne. He has lit the signal fire.' },
  reread: { text: ORDER_SAYS.reread.join(' ') },
  // The birth is a memory. Tonight is later, and the family lives in a house.
  road: { image: comic('11-road-to-bethlehem'), look: [50, 170, 1.05], cue: 'dawn', text: 'The child’s parents, Mary and Joseph, came to Bethlehem just before he was born.', verse: '…there was no room for them in the inn.', from: 'Luke 2:7' },
  town: { image: comic('03-kataluma-night'), look: [0, 35, 1.75], text: 'The family lives in a house in Bethlehem. Bring the shepherds their lost lambs, and they’ll help you find it.' },
  angel: {
    image: comic('14-angel-shepherds'), cue: 'dawn', text: 'The shepherds tell of the night he was born. An angel came.',
    verse: 'Don’t be afraid, for behold, I bring you good news of great joy which will be to all the people.', from: 'Luke 2:10',
  },
  born: {
    image: comic('14-angel-shepherds'), look: [72, 0, 1.5], cue: 'dawn', text: 'The angel told them who the child is.',
    verse: 'For there is born to you today, in David’s city, a Savior, who is Christ the Lord.', from: 'Luke 2:11',
  },
  army: { image: comic('15-heavenly-army'), cue: 'dawn', text: 'Then a whole army of angels was there, praising God.', verse: 'Glory to God in the highest, on earth peace, good will toward men.', from: 'Luke 2:14' },
  trough: {
    image: comic('16-manger'), look: [50, 210, 1.06], cue: 'dawn', text: 'The shepherds hurried to Bethlehem that same night.',
    verse: 'They came with haste, and found both Mary and Joseph, and the baby was lying in the feeding trough.', from: 'Luke 2:16',
  },
  name: {
    image: comic('12-gifts'), look: [100, 50, 2.15], cue: 'dawn', text: 'Joseph opens the door. An angel once told him the child’s name.',
    verse: 'You shall call his name Jesus, for it is he who shall save his people from their sins.', from: 'Matthew 1:21',
  },
  dream: {
    image: comic('13-josephs-dream'), cue: 'dawn', text: 'Tonight, just before you knocked, an angel warned Joseph in a dream.',
    verse: 'Arise and take the young child and his mother, and flee into Egypt…', from: 'Matthew 2:13',
  },
  found: { image: comic('07-flight-to-egypt'), look: [40, 130, 1.35], text: 'So they’re ready to go. Light their way past the soldiers, to the Egypt road.' },
  egypt: {
    image: comic('07-flight-to-egypt'), look: [50, 140, 1.15], text: 'Joseph did what the angel said. The soldiers don’t find the child.',
    verse: 'He arose and took the young child and his mother by night, and departed into Egypt…', from: 'Matthew 2:14',
  },
  ash: { ember: true, text: 'The fire took your names off the page. Who can forgive what you did?', verse: '…having forgiven us all our trespasses…', from: 'Colossians 2:13' },
  // The words wait until the picture has hung in silence for a while.
  safe: { image: comic('08-dawn-egypt'), text: 'You spent the night trying to save the child.' },
  king: { image: comic('17-cross'), text: 'He came to save you.' },
  cross: {
    image: comic('17-cross'), look: [62, 15, 1.6], text: 'Jesus died for our sins. His forgiveness is a gift.',
    verse: 'But God commends his own love toward us, in that while we were yet sinners, Christ died for us.', from: 'Romans 5:8',
  },
  risen: { image: comic('18-empty-tomb'), look: [50, 150, 1.06], text: 'On the third day, his friends found his tomb empty. Angels told them why.', verse: 'He isn’t here, but is risen.', from: 'Luke 24:6' },
  jesus: {
    image: comic('08-dawn-egypt'), look: [70, 30, 1.25], text: 'The child is Jesus, the Son of God. He died for our sins and rose again. He forgives anyone who turns to him.',
    verse: 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.', from: 'John 3:16',
    note: 'From the Bible: Jesus’ birth, the angels and the shepherds (Luke 2), and the wise men, Herod and the escape to Egypt (Matthew 2). Herod’s clerks and their adventure are imagined. We gave the shepherds names and voices.',
  },
};
/** The last comic, once the order is ash. Its final page stays up until the TV moves on. */
export const ENDING = ['ash', 'safe', 'king', 'cross', 'risen', 'jesus'];
/** What the shepherds remember of the night Jesus was born. Each shepherd who has his lambs back tells the next part. */
export const TALES = [['angel', 'born', 'army'], ['trough']];
export const SHEPHERDS = ['Amos', 'Uri'];

// The first shepherd remembers the hillside, the second the manger. The Bible
// quotations stay separate. Older saves and untold tales keep the narrator.
const memories = [
  {
    angel: 'I was counting sheep when the angel came.',
    born: 'Then he told us who was born.',
    army: 'I can count sheep in the dark. I couldn’t count the angels.',
    trough: 'After all that singing, such a little face.',
  },
  {
    angel: 'The angel came. I saw my shadow at midnight.',
    born: 'I still hear that angel’s voice.',
    army: 'The whole ridge shone. Then the angels sang.',
    trough: 'I ran all the way. At the feeding trough, I stopped.',
  },
];
export function storyPage(key, { tellers, order } = {}) {
  const page = PAGES[key];
  const speaker = tellers?.[TALES.findIndex(pages => pages.includes(key))];
  const memory = memories[speaker]?.[key];
  if (memory) return { ...page, text: `${SHEPHERDS[speaker]} said, “${memory}”` };
  if (key === 'turn' && order) {
    const street = STREETS[order[0]].name;
    return { ...page, text: `Herod wants the child dead. Your report sends his soldiers to ${street}. Escape and warn the family.` };
  }
  return page;
}

// On the road out, one thing this clerk actually did. Leave the silence at dawn alone.
export const ROAD_MEMORY = {
  lantern: 'I held the light for them.',
  torch: 'I put out a torch so they could pass.',
  bell: 'I rang the bell to draw them away.',
  lamb: 'I still feel the lamb’s weight.',
};

/** Only recall work credited to this clerk. Joining later carries no blame. */
export function pressMemory({ mine, ink, order }) {
  if (!order) return '';
  const [street, sign] = order;
  if (mine & 2) return 'I counted those soldiers.';
  if (mine & 1) return `I gave him ${STREETS[street].name}.`;
  if (mine & 4) return `I gave him the sign of the ${sign}.`;
  return ink ? 'I tried to stop the press.' : '';
}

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

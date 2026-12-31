/** Every word on the screens. The host uses only the lists of pages and talks, and never the words themselves. */
import { LOCKS, PLACES, SIGNS } from './maps.mjs';
import { PAST_AT, QUAKE_AT, ENDING_AT, isDark } from './timeline.mjs';

/** Painted by games/party/nobody-got-past-us/art/render.mjs. */
const picture = name => `/assets/party/nobody-got-past-us/page-${name}.webp`;

/**
 * The story pages. `text` is ours. `verse` is copied from the World English Bible, with its place in `from`, and never retyped from memory.
 * `lines` are spoken, with the speaker first. `small` stands underneath. `then` comes after the verse. `crew` lists the players on the page: `silver` with their pouches, or `broken` with their marks in cracked wax.
 */
export const PAGES = Object.freeze({
  judas: { image: picture('silver'), text: 'Passover week. Judas sells his friend Jesus.', verse: 'They weighed out for him thirty pieces of silver.', from: 'Matthew 26:15' },
  barabbas: { image: picture('barabbas'), text: 'Friday. Pilate, the Roman governor, finds nothing against Jesus. He has him nailed to a cross. Barabbas, a murderer, goes free.', from: 'Mark 15:15; Luke 23:4; Acts 3:14' },
  cross: { image: picture('cross'), verse: 'Father, forgive them, for they don’t know what they are doing.', then: 'The sky goes dark. “It is finished.” Jesus dies.', from: 'Luke 23:34, 44; John 19:30' },
  tomb: { image: picture('tomb'), text: 'Joseph buries him. Jesus had said, “After three days I will rise again.” Some of the leaders fear his friends will steal the body. Pilate lets them post a guard.', from: 'Matthew 27:57-66' },
  bench: { image: picture('bench'), text: 'Saturday, after sunset. The Sabbath is over.', lines: [['Captain', 'Make it as secure as you can.'], ['Tirzah', 'I need the pay. But wasn’t he innocent?'], ['Captain', 'Do you want the work or not?']], from: 'Matthew 27:65' },
  seal: { image: picture('seal'), crew: 'broken', text: 'The knots are still tied. The stone has moved.', small: 'Who got past you?' },
  dawn: {
    image: picture('dawn'), text: 'Sunday at dawn. The angel who rolled the stone away speaks to the two Marys.',
    verse: 'He is not here, for he has risen, just like he said.', from: 'Matthew 28:1-6',
  },
  bargain: {
    image: picture('bargain'), text: 'Some guards report back. The chief priests and elders offer them silver.',
    verse: 'Say that his disciples came by night, and stole him away while we slept.', from: 'Matthew 28:11-14',
  },
  ledger: {
    image: picture('ledger'), text: 'The Captain tears up your night log.',
    lines: [['Captain', 'You were asleep. All of you.'], ['Tirzah', 'I was awake. Who’s got the other half of my seal?']],
  },
  witness: {
    image: picture('witness'), text: 'On the road the women meet Jesus. They clasp his feet and worship him. The guards take the silver and spread the lie.',
    lines: [['Tirzah', 'They paid me to stand watch. I won’t lie. Let’s warn his friends.']], from: 'Matthew 28:8-15',
  },
  evening: {
    image: picture('evening'), text: 'Sunday evening. A door opens a hand’s width.',
    lines: [['A friend', 'Help us lock up. The others know our knocks.'], ['Tirzah', 'From the roof I can see the patrol at each window.']],
  },
  hands: { image: picture('hands'), text: 'They thought he was a ghost.', verse: 'See my hands and my feet, that it is truly me. Touch me and see, for a spirit doesn’t have flesh and bones, as you see that I have.', from: 'Luke 24:37-39; John 20:25' },
  fish: { image: picture('fish'), text: 'They give him broiled fish and a honeycomb.', verse: 'He took them, and ate in front of them.', also: 'The disciples therefore were glad when they saw the Lord.', from: 'Luke 24:42-43; John 20:20' },
  pouch: { image: picture('pouch'), lines: [['Tirzah', 'I took the job guarding his grave. I thought he’d ask me why. He said peace.']] },
  lamb: { image: picture('lamb'), verse: 'Christ, our Passover, has been sacrificed in our place.', from: '1 Corinthians 5:7' },
  paid: { image: picture('paid'), crew: 'silver', verse: 'You were redeemed, not with corruptible things, with silver or gold … but with precious blood.', then: 'He paid. You are forgiven.', from: '1 Peter 1:18-19' },
  thomas: { image: picture('thomas'), text: 'Thomas was not there that night. Eight days later the doors were locked again. Jesus came again.', lines: [['Thomas', '“My Lord and my God!”'], ['Jesus', '“Blessed are those who have not seen, and have believed.”']], from: 'John 20:24-29' },
  offer: { image: picture('offer'), verse: 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.', from: 'John 3:16',
    then: 'He died in our place and rose again. He forgives everyone who comes to him. You cannot earn it. That offer is still open.' },
  credits: { image: '/assets/party/nobody-got-past-us/cover.webp', title: 'Nobody Got Past Us', small: 'Bible words are from the World English Bible.' },
  notes: {
    columns: [
      ['From the Bible', ['The cross and the tomb', 'The seal and the guard', 'The women and the angel', 'The bribe and the lie', 'Locked doors, “Peace be to you”', 'The fish and Thomas']],
      ['We made up', ['Tirzah and the Captain', 'Your pay for the night', 'Your locks, ropes and bells', 'The torn night log', 'The patrol and the knocks', 'You being in that room']],
      ['Nobody knows', ['How did Jesus come in?', 'Was the stone round?', 'Roman or temple guards?']],
    ],
    small: 'Our locks and log are not evidence. The claim comes from people who said they saw Jesus alive.',
  },
});
export const OPENING = Object.freeze(['judas', 'barabbas', 'cross', 'tomb', 'bench']);
export const AFTER_QUAKE = Object.freeze(['seal', 'dawn', 'bargain', 'ledger']);
export const AFTER_GUARD = Object.freeze(['witness', 'evening']);
/** The part whose place a story page can get ready behind it. The host moves on only when the page is turned. */
export const nextPart = ({ part, page }) => (AFTER_QUAKE.includes(page) ? 2 : AFTER_GUARD.includes(page) ? 3 : part);
/** Straight after “Peace be to you”. Nothing skips these. */
export const AFTER_PEACE = Object.freeze(['hands', 'fish', 'pouch', 'lamb', 'paid']);
export const LAST_PAGES = Object.freeze(['thomas', 'offer', 'credits', 'notes']);

/** What the friends say while people work, one line at a time on the TV. The host sends the key of the line. */
export const TALK = Object.freeze({
  lamb0: ['A friend', 'It is Passover week. Do you know what happened on the first Passover?'],
  lamb1: ['A friend', 'A lamb died for each house. Its blood was on the doorposts.'],
  lamb2: ['A friend', 'Everyone inside was safe. It was not the lock that saved them.'],
  peter0: ['Peter', 'I said I didn’t know him. Three times.'],
  peter1: ['Peter', 'And he came to find me.'],
  cleopas0: ['A friend', '“The Lord is risen indeed, and has appeared to Simon!”', 'Simon is Peter. Luke 24:34'],
  cleopas1: ['Cleopas', 'He walked with us. We knew him when he broke the bread.', 'Luke 24:35'],
  cleopas2: ['Tirzah', 'Then why lock the door?'],
  cleopas3: ['A friend', 'We are still afraid.'],
});
export const TALKS = Object.freeze({ lamb: ['lamb0', 'lamb1', 'lamb2'], peter: ['peter0', 'peter1'], cleopas: ['cleopas0', 'cleopas1', 'cleopas2', 'cleopas3'] });

export const PARTS = Object.freeze({ 1: { title: 'Part one: Shut the tomb', stamp: 'Nobody got past.' }, 2: { title: 'Part two: Shut the book', stamp: 'Nobody got past.' }, 3: { title: 'Part three: Shut the house', stamp: 'Nobody got past.' } });
export const LOCK_NAMES = Object.freeze({
  ropes: 'Ropes', seal: 'Seal', bells: 'Bells', fires: 'Fires', gaps: 'Wall', beam: 'Street door', back: 'Back door', shutters: 'Shutters', hatch: 'Roof hatch', bolt: 'Upstairs bolt',
});
export const TAKE_JOB = Object.freeze({ goal: 'Take the job.', button: 'Take the job', done: 'Your pay' });
/** Over the house once the ending is done. The Gospels do not say when Jesus left. */
export const LATER = 'Later that night';
export const LOOK_UP = 'Look up.';
export const LOOK_TV = 'Look at the TV';

const built = ([, , stones]) => stones.reduce((sum, weight) => sum + weight, 0);

/** Public work only. A hanging bell counts once the path actually rang true. */
export function gardenCounts({ part, phase, gaps, ropes, fires, hung }) {
  if (part !== 1 || phase !== 'locks') return {};
  return {
    ropes: `${ropes.ends.filter(pair => !pair.includes(null)).length}/${ropes.ends.length}`,
    bells: `${hung.filter(([, , right]) => right === 1).length}/${hung.length}`,
    fires: `${[...fires].filter(lit => lit === '1').length}/${fires.length}`,
    gaps: `${gaps.filter(gap => built(gap) === gap[1]).length}/${gaps.length}`,
  };
}

export const placeName = (id, view) => {
  if (!id || typeof id !== 'string') return '';
  const [kind, rest] = id.split('-');
  if (/^win[0-3]$/.test(kind)) return `${SIGNS[kind[3]]} window`;
  if (kind === 'post') return `${PLACES[rest].name} post`;
  if (kind === 'gap') {
    const gap = view?.gaps?.find(([place]) => place === rest);
    return `${PLACES[rest].name} gap${gap ? ` ${built(gap)}/${gap[1]}` : ''}`;
  }
  if (kind === 'hand' || kind === 'shut') return LOCK_NAMES[rest];
  return { ropes: 'Ropes', stone: 'The stone', bench: 'Seal', hut: 'Torches', creak: 'Listen', haul: 'Haul', door: 'Street door', lookout: 'Roof', wall: 'Knock wall', back: 'Back door', hatch: 'Ladder',
    block: 'Block the path', lamp: 'Shine the lamp', open: 'Open the gap', feed: 'Low fire', shield: 'Low fire' }[kind]
    ?? (id.startsWith('fire') ? 'Fire' : id.startsWith('win') ? 'Window' : id.startsWith('beam') ? 'The beam' : '');
};

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const shutOf = ({ locks }) => [...locks].filter(lock => lock === '1').length;

/** The one goal, on the TV and on every phone. It always says what to do, in 12 words at most. */
export function goalLine(view) {
  const { stage, phase, part } = view;
  if (stage === 'job') return TAKE_JOB.goal;
  if (stage !== 'play') return '';
  if (part === 1) {
    if (phase === 'locks') return `Shut every way in. ${shutOf(view)} of 5.`;
    if (phase === 'last') return 'Last watch. Put your hand on your lock.';
    return `Guard the tomb until dawn. ${plural(view.left, 'trouble')} to go.`;
  }
  if (part === 2) {
    if (phase === 'shards') return 'Whose half fits yours?';
    if (phase === 'alibi') return 'Which two claims does our log disprove?';
    if (phase === 'oath') return 'Where did the Captain change our words?';
    return 'Which two lines can’t both be true?';
  }
  if (phase === 'count') {
    const { shown, said, done } = view.poll;
    if (shown === null) return 'How many friends did you let in? Say it on your phone.';
    const right = said.filter(n => n === shown).length;
    return done ? `${plural(shown, 'friend')} came in. ${right ? `${right} of ${said.length} got it right.` : 'Nobody got it right!'}` : `Count them together: ${shown}.`;
  }
  if (phase === 'shut') return view.wait ? `Everyone, shut your last lock. ${view.wait} before the bolt.` : 'Everyone, shut your last lock.';
  if (phase === 'home') return 'Open your own lock. Go home.';
  if (view.knocking) return 'Someone is knocking. A friend or a patrol?';
  if (phase === 'work' && !view.left && view.friends?.length && view.ready === '11111') return '“Which way to the stairs? Walk with us.”';
  return `Lock the house. ${[...view.ready].filter(lock => lock === '1').length} of 5 ready.`;
}

const CARRY = { rock: 'Put this rock in a gap that it fits.', bell: 'Match this bell to a post.', torch: 'The watch fires are cold. Watch the trees for wind.', stamp: 'Press your seal on the stone.' };
const JOBS = {
  lookout: 'Which shutters will the patrol reach first?', pin: 'Listen for your window.', jar: 'Clear the bar without a clatter.',
  ropes: 'Tie every rope across the stone.', post: 'Tell the others what you see.', seal: 'Cut the seal. Copy the old stones.', watch: 'Press if your bell is ringing.',
  creak: 'Say which rope creaks.', haul: 'Haul the rope that creaks.', wall: 'Read out the knocks on the wall.', door: 'Do we know that knock?', beam: 'Carry the beam to the street door.',
  ready: 'Pull it tight.', tally: 'How many friends did you let in?', block: 'Hold the path. Someone drive the goat out.', lamp: 'Push the stick. Keep the light on the fox.', open: 'Hold the gap open.', feed: 'Take turns to blow. Shout “You!”',
  hand: 'Stay quiet. Keep your hand there.',
};
/** The same goal, with this player's own part in it. */
export function phoneLine(view) {
  const { stage, phase, act, you, lock } = view;
  if (stage !== 'play') return goalLine(view);
  if (act?.kind === 'shut') return act.wait ? `Hold the door. ${act.wait} still to come.` : act.open ? 'Open your own lock.' : 'Shut it.';
  if (act?.kind === 'post' && view.bell !== undefined) return 'Does your bell match this post?';
  if (you.solo && act?.kind === 'post') return 'Look closely. Your phone remembers it.';
  if (you.solo && you.b === 'feed') return 'Blow, then let Tirzah blow.';
  const doing = JOBS[act?.kind ?? you.b];
  if (doing) return doing;
  if (phase === 'last' && lock) return `Your lock: ${LOCK_NAMES[lock].toLowerCase()}. Put your hand on it.`;
  if (phase === 'shut') return lock ? `Your lock: ${LOCK_NAMES[lock].toLowerCase()}. Shut it.` : 'Go up to the others.';
  if (phase === 'home') return view.free ? 'Go out by the street door.' : `Open your own lock: ${LOCK_NAMES[lock].toLowerCase()}.`;
  if (phase === 'locks' && view.prompt?.id?.startsWith('gap-')) {
    const spot = placeName(view.prompt.id, view);
    return you.i?.startsWith('rock') ? `${spot} · Rock ${you.i.at(-1)}` : spot;
  }
  const held = you.i?.match(/^[a-z]+/)[0];
  return CARRY[held] ?? goalLine(view);
}

/** What the TV says in the moments nobody can hurry, by the same clock as the host. */
export function momentLines({ stage, t, part, tally }) {
  if (stage === 'quake') return t < QUAKE_AT.shake ? ['5 of 5 shut.', PARTS[1].stamp] : [];
  if (stage === 'ending') {
    if (t >= ENDING_AT.peace) return ['“Peace be to you.”'];
    if (t >= ENDING_AT.light) return [];
    if (t >= ENDING_AT.here) return ['Here now: one nobody let in.'];
    if (t >= ENDING_AT.count) return [`Let in through this door: ${tally}.`];
    return t >= ENDING_AT.screen && t < ENDING_AT.locks[0] ? ['5 of 5 shut.', PARTS[part].stamp] : [];
  }
  if (stage !== 'past') return [];
  if (t >= PAST_AT.jesus) return ['Jesus. He was dead, and he is alive.', '“God raised him up the third day.” Acts 10:40'];
  return t >= PAST_AT.who ? ['Who got past you?'] : [];
}
/** Which lock the ending looks at now, or null. */
export const lockShown = ({ stage, t }) => { if (stage === 'ending' && t < ENDING_AT.people) return 'bolt'; const n = stage === 'ending' && t < ENDING_AT.count ? ENDING_AT.locks.findLastIndex(at => t >= at) : -1; return n < 0 ? null : LOCKS[3][n]; };
// One private recollection while the room sees the broken seal or Tirzah's purse.
const MEMORIES = {
  ropes: 'I can still feel the rope in my palm.',
  seal: 'My fingers were on that wax.',
  bells: 'I felt the bell shake in my hand.',
  fires: 'I can still feel the heat on my face.',
  gaps: 'My hand was on that wall.',
  beam: 'I barred the street door. He was there.',
  back: 'I shut the back door. He was there.',
  shutters: 'I closed the shutters. He was there.',
  hatch: 'I shut the roof hatch. He was there.',
  bolt: 'I slid the bolt. He was there.',
};
export const coverText = view => isDark(view) ? LOOK_UP : MEMORIES[view.memory] ?? LOOK_TV;
export const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

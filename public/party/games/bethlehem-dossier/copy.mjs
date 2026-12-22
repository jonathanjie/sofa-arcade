/** Every line players read, in one place. */
export const PARTS = [
  null,
  { title: 'Part one: Serve Herod', goal: 'Finish Herod’s report' },
  { title: 'Part two: Escape the palace', goal: 'Open the great door before dawn' },
  { title: 'Part three: Get the family out', goal: 'Get the family out of Bethlehem' },
];
/** One line for each phase. The goal is always plain. How to reach it is the puzzle. */
export const PHASES = {
  keys: 'Find the iron keys. Unchain Herod’s press.',
  rings: 'Work Herod’s press.',
  latch: 'Open Herod’s study.',
  study: 'Take his great keys. Don’t wake him.',
  heave: 'Lift the bar together!',
  run: 'Run! Get out through the great door!',
};
/** The goal changes once Herod has no keys left, though the phase does not. */
export function goalLine({ phase, places }) {
  if (phase !== 'study' || places.includes('study')) return PHASES[phase];
  return places.includes('scales') ? 'The study is empty. Open the sealed box.' : 'The study is empty. Take every great key to the great door.';
}
export const CARRYING = {
  letter: 'A sealed letter, blank by daylight', bag: 'One bag of nine. Where are the rest?', key: 'An iron key. It belongs in Herod’s press',
  study: 'The key to Herod’s study', great: 'A great key for the great door', box: 'No lock. No hinge. Light shows it and weight opens it',
};
const comic = name => `/assets/party/bethlehem-dossier/comic-${name}.webp`;
export const STORY = [
  { image: comic('02-herods-desk'), text: 'Herod has heard that a new king is born. He orders his clerks to find the child by morning.' },
  { image: comic('04-twist-red-seal'), text: 'You break the red seal and read his real plan. At dawn, his soldiers march on Bethlehem.' },
  { image: comic('05-defection'), text: 'You won’t help him. Get out of the palace tonight and warn the family.' },
];
/** Pages turned during the night. */
export const PAGES = {
  orders: { image: comic('09-five-packets'), text: 'Five new orders, sealed tonight and written in code. His own press can read them.' },
  study: { image: comic('10-locked-room'), text: 'The keys to the great door are in here. So is he.' },
  awake: { image: comic('06-magi-beacon'), text: 'Herod is awake. He has lit the signal fire.' },
  // Out of time. The same part starts again.
  again1: { image: comic('02-herods-desk'), text: 'Herod is tired of waiting. Finish what’s left.' },
  again2: { image: comic('04-twist-red-seal'), text: 'Dawn came too soon. The great door is still shut. Try again.' },
  again3: { image: comic('06-magi-beacon'), text: 'The signal fire is burning. Go back in from the edge of town.' },
};
export const WON = { image: comic('03-kataluma-night'), title: 'You got out!', text: 'You slip away through the dark to Bethlehem, to find the family before the soldiers do.' };
/** Only for a night left running until the arcade closes it. Dawn itself never ends the game. */
export const LOST = { image: comic('04-twist-red-seal'), title: 'Dawn came too soon', text: 'The great door is still locked, and the soldiers are on the march. Try the night again.' };
export const STATION_NAMES = {
  archive: 'Scrolls', lamp: 'Lamp', dial: 'Star dial', window: 'Window', abacus: 'Abacus', gate: 'Gate', road: 'Road', scales: 'Scales',
  press: 'Herod’s press', study: 'Herod’s study', door: 'Great door',
};
export const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

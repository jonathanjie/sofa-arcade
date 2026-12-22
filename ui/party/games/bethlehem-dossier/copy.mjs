/** Every line players read, in one place. */
export const GOAL = 'Open the great door before dawn';
/** One line for each part of the night. The goal is always plain. How to reach it is the puzzle. */
export const PARTS = {
  keys: 'Find the iron keys. Unchain Herod’s press.',
  rings: 'Work Herod’s press.',
  latch: 'Open Herod’s study.',
  study: 'Take his great keys. Don’t wake him.',
  heave: 'Lift the bar together!',
  run: 'Run! Get out through the great door!',
};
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
/** Pages between the parts of the night. */
export const PAGES = {
  orders: { image: comic('09-five-packets'), text: 'Five new orders, sealed tonight and written in code. His own press can read them.' },
  study: { image: comic('10-locked-room'), text: 'The keys to the great door are in here. So is he.' },
  awake: { image: comic('06-magi-beacon'), text: 'Herod is awake. He has lit the signal fire.' },
};
export const WON = { image: comic('03-kataluma-night'), title: 'You got out!', text: 'You slip away through the dark to Bethlehem, to find the family before the soldiers do.' };
export const LOST = { image: comic('04-twist-red-seal'), title: 'Dawn came too soon', text: 'The great door is still locked, and the soldiers are on the march. Try the night again.' };
export const STATION_NAMES = {
  archive: 'Scrolls', lamp: 'Lamp', dial: 'Star dial', window: 'Window', abacus: 'Abacus', gate: 'Gate', road: 'Road', scales: 'Scales',
  press: 'Herod’s press', study: 'Herod’s study',
};
export const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Every line players read, in one place. */
export const GOAL = 'Open the great door before dawn';
export const ESCAPE_GOAL = 'Run! Get out through the great door';
export const LOCKS = [
  { icon: 'bag', name: 'Gold lock', need: 'Bring the one real bag of gold', how: 'Nine bags sit on the scales downstairs. Only the real one is heavier.' },
  { icon: 'scroll', name: 'Scroll lock', need: 'Bring the right scroll', how: 'Find three hidden letters. Hold each one to the lamp to read which scroll it is.' },
  { icon: 'rack', name: 'Rack lock', need: 'Set both racks of tiles', how: 'One rack is up here and one is downstairs. Each has the other one’s clues.' },
];
const comic = name => `/assets/bethlehem-dossier/comic-${name}.webp`;
export const STORY = [
  { image: comic('02-herods-desk'), text: 'Herod has heard that a new king is born. He orders his clerks to find the child by morning.' },
  { image: comic('04-twist-red-seal'), text: 'You break the red seal and read his real plan. At dawn, his soldiers march on Bethlehem.' },
  { image: comic('05-defection'), text: 'You won’t help him. Get out of the palace tonight and warn the family.' },
];
export const WON = { image: comic('03-kataluma-night'), title: 'You got out!', text: 'You slip away through the dark to Bethlehem, to find the family before the soldiers do.' };
export const LOST = { image: comic('04-twist-red-seal'), title: 'Dawn came too soon', text: 'The great door is still locked, and the soldiers are on the march. Try the night again.' };
export const STATION_NAMES = { archive: 'Scrolls', lamp: 'Lamp', rackA: 'Hall rack', rackB: 'Storeroom rack', scales: 'Scales' };
export const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

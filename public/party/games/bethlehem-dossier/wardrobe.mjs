/** What a player can choose for their clerk. The robe colour is the seat's `look`, which stays unique in a room. */
export const WARDROBE = Object.freeze([
  { id: 'figure', name: 'Figure', options: ['Woman', 'Man', 'Older woman', 'Older man'] },
  { id: 'skin', name: 'Skin', options: ['Light olive', 'Olive', 'Tan', 'Brown', 'Deep brown', 'Dark'], swatches: ['#d9a47c', '#c08a60', '#a56f49', '#84563a', '#63402c', '#472c20'] },
  { id: 'hair', name: 'Hair', options: ['Short', 'Curly', 'Long', 'Bun', 'Braids', 'Shaggy', 'Balding', 'Shaved'] },
  { id: 'hairColour', name: 'Hair colour', options: ['Black', 'Dark brown', 'Chestnut', 'Auburn', 'Grey', 'White'], swatches: ['#17120f', '#33211a', '#5c3622', '#7d3a20', '#8b8681', '#ddd6c9'] },
  { id: 'beard', name: 'Beard', options: ['None', 'Stubble', 'Short', 'Full', 'Long', 'Moustache'] },
  { id: 'head', name: 'Headwear', options: ['None', 'Headband', 'Turban', 'Veil', 'Hood', 'Cap', 'Gold circlet'] },
  { id: 'clothes', name: 'Clothes', options: ['Tunic', 'Draped cloak', 'Striped robe', 'Patterned robe', 'Work apron', 'Fine court robe'] },
  { id: 'extra', name: 'Extra', options: ['None', 'Satchel', 'Scroll case', 'Reed pen', 'Shawl', 'Keys', 'Necklace'] },
].map(part => Object.freeze(part)));

// A complete, distinct person for each colour, for anyone who never opens the wardrobe.
const DEFAULTS = [
  '12103101', '01310012', '11013003', '00200211', '02400333', '15104220', '34401400', '03100044',
  '14115010', '23340056', '31640521', '04402203', '05200365', '32503432', '21240324', '13700256',
];
export const STYLE = /^[0-9]{8}$/;

/** Turn a stored style into named choices. Anything missing or out of range falls back to that colour's own person. */
export function readStyle(look, style) {
  const text = STYLE.test(style ?? '') ? style : DEFAULTS[look % DEFAULTS.length];
  return Object.fromEntries(WARDROBE.map(({ id, options }, n) => [id, Math.min(Number(text[n]), options.length - 1)]));
}
export const writeStyle = choices => WARDROBE.map(({ id }) => choices[id]).join('');
/** Beards are not offered to players, so nobody is left with one they cannot take off. */
export const plainStyle = style => writeStyle({ ...readStyle(0, style), beard: 0 });
/** Mix every choice, for the "Surprise me" button. */
export const randomStyle = () => plainStyle(WARDROBE.map(({ options }) => Math.floor(Math.random() * options.length)).join(''));

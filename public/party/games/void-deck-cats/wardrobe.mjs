// The party's unique look still identifies the collar, badge and controller.
// A breed and accessories are personal choices that any number of cats can share.
export const BREEDS = [
  'Domestic Shorthair',
  'Singapura',
  'Japanese Bobtail',
  'British Shorthair',
  'Siamese',
  'Turkish Angora',
  'Maine Coon',
  'Bombay',
];
export const ACCESSORIES = [
  'None',
  'Jingle bell',
  'Gingham scarf',
  'Bow tie',
  'Hibiscus',
  'Pandan leaf',
  'Sun visor',
  'Round glasses',
];

const fur = [0, 15, 2, 3, 4, 5, 6, 8];

// One digit for breed followed by the worn pieces in tray order. A bare cat
// has one zero after its breed. Only accept one spelling of each outfit.
export const isStyle = (value) => typeof value === 'string' && /^[0-7](?:0|[1-3][4-6]?7?|[4-6]7?|7)$/.test(value);

export function writeStyle(breed, neck = 0, head = 0, glasses = false) {
  const pieces = (neck ? String(neck) : '') + (head || '') + (glasses ? '7' : '');
  return String(breed) + (pieces || '0');
}

// Saves and rooms from before the wardrobe keep all sixteen original coats.
export function catStyle(look, style) {
  if (!isStyle(style)) return { breed: 0, coat: look, neck: 0, head: 0, glasses: false, custom: false };
  const breed = Number(style[0]);
  const first = Number(style[1]);
  const neck = first <= 3 ? first : 0;
  const hat = neck ? Number(style[2]) : first;
  const head = hat >= 4 && hat <= 6 ? hat : 0;
  return { breed, coat: fur[breed], neck, head, glasses: style.endsWith('7'), custom: true };
}

export function withBreed(style, breed) {
  const { neck, head, glasses } = catStyle(0, style);
  return writeStyle(breed, neck, head, glasses);
}

export function togglePiece(style, piece) {
  const { breed, neck, head, glasses } = catStyle(0, style);
  if (!piece) return writeStyle(breed);
  if (piece <= 3) return writeStyle(breed, neck === piece ? 0 : piece, head, glasses);
  if (piece <= 6) return writeStyle(breed, neck, head === piece ? 0 : piece, glasses);
  return writeStyle(breed, neck, head, !glasses);
}

export function outfitName(style) {
  return [BREEDS[style[0]], ...Array.from(style.slice(1), (n) => (n === '0' ? '' : ACCESSORIES[n]))]
    .filter(Boolean)
    .join(' · ');
}

// Eight breeds × four neck choices × four head choices × glasses on/off.
// Skip the current cat, even when rolling repeatedly in quick succession.
export function surprise(style, random = Math.random) {
  const { breed, neck, head, glasses } = catStyle(0, style);
  const index = breed * 32 + neck * 8 + (head ? head - 3 : 0) * 2 + Number(glasses);
  const next = (index + 1 + Math.floor(random() * 255)) % 256;
  const hat = Math.floor(next / 2) % 4;
  return writeStyle(Math.floor(next / 32), Math.floor(next / 8) % 4, hat && hat + 3, next % 2 === 1);
}

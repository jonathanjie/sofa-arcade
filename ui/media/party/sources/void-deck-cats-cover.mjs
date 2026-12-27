// Derive the two landscape covers and the phone cover from the retained
// paintings. Use the full canvas so the slipper and the kitten stay in frame.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../covers/void-deck-cats/', import.meta.url));
await mkdir(output, { recursive: true });
for (const [art, name, width, height, quality] of [
  ['void-deck-cats', 'cover', 1280, 720, 87],
  ['void-deck-cats', 'cover-560', 560, 315, 84],
  ['void-deck-cats-portrait', 'cover-portrait', 768, 1152, 85],
]) {
  const source = fileURLToPath(new URL('./raw/' + art + '.webp', import.meta.url));
  await sharp(source)
    .resize(width, height, { fit: 'fill' })
    .webp({ quality, effort: 6 })
    .toFile(output + name + '.webp');
}

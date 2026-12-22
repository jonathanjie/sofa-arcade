/**
 * Paint comics 11 to 18 from their scenes: `npm run render:dossier`, or with scene names to paint only those.
 * Afterwards run `npm run build:dossier`. The same source gives the same pixels on the same version of Chromium.
 */
import { createHash } from 'node:crypto';
import { readdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const [WIDTH, HEIGHT] = [1672, 941];
const scenes = new URL('./scenes/', import.meta.url);
const masters = new URL('../', import.meta.url);

/**
 * Runs in the browser. The SVG is painted in one pass onto a canvas at double size, then averaged two by two.
 * A page screenshot could leave a tile blank on a busy machine.
 */
async function paint([svg, width, height]) {
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await image.decode();
  const large = new OffscreenCanvas(width * 2, height * 2).getContext('2d', { willReadFrequently: true });
  large.drawImage(image, 0, 0, width * 2, height * 2);
  const from = large.getImageData(0, 0, width * 2, height * 2).data;
  const small = new ImageData(width, height);
  const row = width * 8;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [at, to] = [y * 2 * row + x * 8, (y * width + x) * 4];
      for (let c = 0; c < 3; c++) small.data[to + c] = (from[at + c] + from[at + 4 + c] + from[at + row + c] + from[at + row + 4 + c] + 2) >> 2;
      small.data[to + 3] = 255;
    }
  }
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  canvas.getContext('2d', { willReadFrequently: true }).putImageData(small, 0, 0);
  return canvas.toDataURL('image/png').split(',')[1];
}

const asked = process.argv.slice(2);
const names = (await readdir(scenes)).filter(file => file.startsWith('comic-')).map(file => file.replace('.mjs', '')).filter(name => !asked.length || asked.includes(name));
if (!names.length) throw new Error(`No scene is called ${asked.join(' or ')}.`);
const browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--disable-gpu', '--force-color-profile=srgb'] });
try {
  const page = await browser.newPage();
  for (const name of names) {
    const { default: scene } = await import(new URL(`${name}.mjs`, scenes));
    const svg = typeof scene === 'function' ? scene() : scene;
    if (/<image|data:/.test(svg)) throw new Error(`${name} holds a bitmap. These pictures are drawn as shapes only.`);
    const png = Buffer.from(await page.evaluate(paint, [svg, WIDTH, HEIGHT]), 'base64');
    await writeFile(new URL(`${name}.png`, masters), png);
    console.log(name, createHash('sha256').update(png).digest('hex').slice(0, 12));
  }
} finally {
  await browser.close();
}

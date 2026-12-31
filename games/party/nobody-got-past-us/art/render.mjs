/**
 * Paint this story's pages from their scenes: `node games/party/nobody-got-past-us/art/render.mjs`, or with names to paint only those.
 * The Dossier's kit draws them, so both games look like one set of pictures.
 */
import { readdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';

const [WIDTH, HEIGHT] = [1672, 941];
const scenes = new URL('./scenes/', import.meta.url);
const pages = new URL('../../../../ui/media/party/nobody-got-past-us/', import.meta.url);
const covers = new URL('../../../../ui/media/party/covers/nobody-got-past-us/', import.meta.url);
const original = new URL('../../../../ui/media/party/sources/raw/nobody-got-past-us.webp', import.meta.url);

/** Runs in the browser: paint at double size, then halve it. */
async function paint([svg, width, height]) {
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await image.decode();
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: width * 2, height: height * 2 });
  canvas.getContext('2d').drawImage(image, 0, 0, width * 2, height * 2);
  return canvas.toDataURL('image/png').split(',')[1];
}

const asked = process.argv.slice(2);
const names = (await readdir(scenes)).map(file => file.replace('.mjs', '')).filter(name => !asked.length || asked.includes(name));
if (!names.length) throw new Error(`No scene is called ${asked.join(' or ')}.`);
const browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--disable-gpu', '--force-color-profile=srgb'] });
try {
  const page = await browser.newPage();
  for (const name of names) {
    // The delivered dawn plate has a separate facial retouch. Keep its
    // vector study available without overwriting the finished illustration.
    if (name === 'dawn') {
      console.log('dawn (retouched WebP retained)');
      continue;
    }
    const { default: svg } = await import(new URL(`${name}.mjs`, scenes));
    if (/<image|data:/.test(svg)) throw new Error(`${name} holds a bitmap. These pictures are drawn as shapes only.`);
    const large = sharp(Buffer.from(await page.evaluate(paint, [svg, WIDTH, HEIGHT]), 'base64')).removeAlpha();
    if (name === 'cover') {
      await writeFile(original, await large.clone().resize(WIDTH, HEIGHT).webp({ lossless: true }).toBuffer());
      for (const [file, width, height] of [['cover.webp', 1280, 720], ['cover-560.webp', 560, 315]]) await writeFile(new URL(file, covers), await large.clone().resize(width, height).webp({ quality: 86 }).toBuffer());
    } else await writeFile(new URL(`page-${name}.webp`, pages), await large.resize(WIDTH, HEIGHT).webp({ quality: 85 }).toBuffer());
    console.log(name);
  }
} finally {
  await browser.close();
}

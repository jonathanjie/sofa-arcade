/** Offline one-player edition with embedded audio, cover and the same game
 * code as the LAN edition. No server, external URLs or service worker. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { zip } from './zip.mjs';
import { strip } from '../ui/party/games/void-deck-cats/pictures.mjs';
import { icon } from '../ui/party/games/void-deck-cats/phone.mjs';

const base = fileURLToPath(new URL('..', import.meta.url));
const out = resolve(process.argv[2] || 'work/void-deck-cats/Void-Deck-Cats.html');
const src = resolve(base, 'ui/party/games/void-deck-cats');
const data = async (path, mime) =>
  'data:' + mime + ';base64,' + (await readFile(resolve(base, 'ui/media/party', path))).toString('base64');
const css = (await readFile(resolve(src, 'play.css'), 'utf8')).split('/* Host screens */')[0];
const solo = await readFile(resolve(base, 'games/party/void-deck-cats/solo.css'), 'utf8');
const license = await readFile(resolve(base, 'docs/third-party/three-LICENSE.txt'), 'utf8');
const bundle = await build({
  entryPoints: [resolve(base, 'games/party/void-deck-cats/solo.mjs')],
  // Resolve the normal TV mixer's audio requests entirely within this file.
  inject: [resolve(base, 'games/party/void-deck-cats/offline-media.mjs')],
  loader: { '.mp3': 'dataurl' },
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  legalComments: 'inline',
});
const code = bundle.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script');
const title = 'Void Deck Cats';
const body = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title} · Sofa Arcade</title><meta name="theme-color" content="#174b45">
<style>${css}\n${solo}</style></head>
<body>
<main data-solo aria-label="${title}"></main>
<section class="solo-curtain">
  <picture>
    <source media="(max-aspect-ratio: 1/1)" srcset="${await data('covers/void-deck-cats/cover-portrait.webp', 'image/webp')}">
    <img src="${await data('covers/void-deck-cats/cover.webp', 'image/webp')}" alt="A ginger tabby with a hibiscus behind her ear makes off with Uncle Lim’s slipper outside Block 328.">
  </picture>
  <div class="solo-card">
    <h1>Void Deck <em>Cats</em></h1>
    <div class="solo-intro" role="img" aria-label="Help Kaya out of the rain. Light five lanterns.">${strip(['rain', 'arrow', 'kaya', 'arrow', 'lantern'])}</div>
    <p data-line>Bring Kaya home.</p>
    <div class="solo-go">
      <div class="solo-looks">
        <button type="button" data-prev aria-label="Previous breed">‹</button>
        <button type="button" data-dress aria-label="Change your cat"><canvas data-model width="144" height="144" role="img"></canvas><span aria-hidden="true">✎</span></button>
        <button type="button" data-next aria-label="Next breed">›</button>
      </div>
      <button type="button" data-play>${icon('play')}Play</button>
      <button type="button" data-resume hidden>Continue</button>
    </div>
  </div>
</section>
<!--
${license}
-->
<script>${code}</script>
</body></html>`;
await mkdir(dirname(out), { recursive: true });
const dataFile = Buffer.from(body);
const packed = out.replace(/\.html?$/i, '') + '.zip';
const archive = zip([{ name: basename(out), data: dataFile, mode: 0o100644 }]);
await writeFile(out, dataFile);
await writeFile(packed, archive);
console.log('Wrote ' + out + ' (' + Math.round(dataFile.length / 1024) + ' KiB)');
console.log('Wrote ' + packed + ' (' + Math.round(archive.length / 1024) + ' KiB)');

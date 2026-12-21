/** Explicit delivery list. Only the browser bundle, styles and licensed media are public. */
export const DOSSIER_HOST_FILES = Object.freeze([
  'server/bethlehem-delivery.mjs',
  'games/bethlehem-dossier/engine.mjs',
]);

export const DOSSIER_BROWSER_FILES = Object.freeze(['index.mjs', 'phone.mjs', 'style.css'].map(file => Object.freeze({
  source: `ui/games/bethlehem-dossier/${file}`,
  url: `/games/bethlehem-dossier/${file}`,
})));

export const DOSSIER_ASSET_FILES = Object.freeze([
  'cover.webp',
  'cover-560.webp',
  'comic-01-eastern-riders.webp',
  'comic-02-herods-desk.webp',
  'comic-09-five-packets.webp',
  'comic-10-locked-room.webp',
  'comic-03-kataluma-night.webp',
  'comic-04-twist-red-seal.webp',
  'comic-05-defection.webp',
  'comic-06-magi-beacon.webp',
  'comic-07-flight-to-egypt.webp',
  'comic-08-dawn-egypt.webp',
  'cinzel-latin-600-normal.woff2',
  'cinzel-latin-700-normal.woff2',
  'cinzel-latin-900-normal.woff2',
  'newsreader-latin-400-normal.woff2',
  'newsreader-latin-500-normal.woff2',
  'newsreader-latin-600-normal.woff2',
  'newsreader-latin-700-normal.woff2',
  'newsreader-latin-400-italic.woff2',
  'ibm-plex-mono-latin-400-normal.woff2',
  'ibm-plex-mono-latin-500-normal.woff2',
  'ibm-plex-mono-latin-600-normal.woff2',
  'ibm-plex-mono-latin-700-normal.woff2',
  'THIRD-PARTY-LICENSES.txt',
].map(name => `public/assets/bethlehem-dossier/${name}`));


// The join URL never embeds the room code or a seat credential into HTML.
// The phone reads its public join code from location after loading.
export const DOSSIER_PHONE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#070E1A">
  <title>The Bethlehem Dossier — Sofa Arcade</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="/games/bethlehem-dossier/style.css">
  <script type="module" src="/games/bethlehem-dossier/phone.mjs"></script>
</head>
<body style="background:#070E1A;color:#fff2d1">
  <div id="app"><main role="status">Opening the dossier… <a href="">Retry</a></main></div>
  <noscript>Enable JavaScript to join the table.</noscript>
</body>
</html>`;

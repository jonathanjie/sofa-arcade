/**
 * Bake the same scenery and lobby figures for screens without a 3D context.
 * node games/party/nobody-got-past-us/art/render-sets.mjs [garden house barred tomb lane crew friends tirzah]
 */
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { startLanServer } from '../../../../server/lan.mjs';
import { SETS } from '../../../../ui/party/games/nobody-got-past-us/maps.mjs';

const output = new URL('../../../../ui/media/party/nobody-got-past-us/', import.meta.url);
const figures = ['crew', 'friends', 'tirzah'];
const sets = [...Object.keys(SETS), 'barred', 'tomb', ...figures];

// Run in the browser. Capture the WebGL buffer in the same frame as draw().
async function take({ name, centre, tall, figures }) {
  const canvas = document.createElement('canvas');
  const png = () => canvas.toDataURL('image/png').split(',')[1];
  if (figures) {
    const { standing } = await import('/party/games/nobody-got-past-us/lobby.mjs');
    const { STYLES, weather } = await import('/party/games/nobody-got-past-us/house-people.mjs');
    const { dye } = await import('/party/games/nobody-got-past-us/garden-scene.mjs');
    const count = name === 'tirzah' ? 1 : 16;
    const [width, height] = [300, 560];
    canvas.width = width * Math.min(8, count);
    canvas.height = height * Math.ceil(count / 8);
    const pen = canvas.getContext('2d');
    for (let n = 0; n < count; n++) {
      const figure = name === 'friends'
        ? standing(document, (n * 5 + 3) % 16, STYLES[n], group => weather(group, n))
        : name === 'tirzah'
          ? standing(document, 4, '22340315', group => dye(group, 4, '#d8ccb2', 0.9))
          : standing(document, n);
      if (width !== figure.width || height !== figure.height) throw new Error('Update the 2D crew cell dimensions before baking.');
      // Every pair of sandals should meet its floor near the same anchor.
      const feet = figure.getContext('2d').getImageData(0, 540, width, 10).data;
      if (!feet.some((v, i) => i % 4 === 3 && v > 16)) throw new Error(`No feet at y=543 for look ${n}.`);
      pen.drawImage(figure, n % 8 * width, Math.floor(n / 8) * height);
    }
    return png();
  }
  const [width, height] = [2160, 1296];
  const garden = name === 'garden' || name === 'tomb';
  const { GARDEN, houseMap } = await import('/party/games/nobody-got-past-us/maps.mjs');
  if (name === 'house' || name === 'barred') {
    // The doorpost is written in the Dossier hand.
    const hand = new FontFace('NC Hand', 'url("/assets/party/fonts/fondamento.woff2")');
    document.fonts.add(await hand.load());
  }
  const create = garden
    ? (await import('/party/games/nobody-got-past-us/garden-scene.mjs')).createGardenScene
    : (await import('/party/games/nobody-got-past-us/house-scene.mjs')).createHouseScene;
  const scene = create(canvas);
  try {
    scene.resize(width, height, 1);
    scene.setStill(true);
    // The story camera omits HUD offsets, signs, stamps and station rings.
    // The moving beam, people and the shuffled room furniture belong to play.
    const empty = { stage: 'story', t: 0, people: [], room: [], beam: [-50, -50, 0, 0], tirzah: [-50, -50, 0] };
    if (name === 'garden') empty.ropes = { rings: 0, knots: [], ends: [] };
    if (name === 'barred') empty.locks = '11111';
    if (name === 'tomb') Object.assign(empty, { stage: 'quake', t: 12_000, locks: '11111' });
    if (name === 'lane') empty.stage = 'past';
    // The 5:3 garden story shot is 21 units high at normal zoom.
    scene.draw(empty, 0, { zoom: name === 'garden' ? 21 / tall : 1 });
    if (scene.isLost()) throw new Error(`Failed to render ${name}.`);
    if (centre) {
      // Reject a changed camera before the 2D crew can drift off its floor.
      const [x, y, z] = centre;
      const middle = scene.project(x, z, y);
      const right = scene.project(x + Math.SQRT1_2, z - Math.SQRT1_2, y);
      if (Math.hypot(middle.x - width / 2, middle.y - height / 2) > 0.1 || Math.abs(right.x - middle.x - height / tall) > 0.1) {
        throw new Error(`The ${name} projection changed. Update the 2D camera before baking.`);
      }
      if (name !== 'lane') {
        // Keep even the tallest clerk clear of the edges, on both floors.
        const [wide, deep] = (garden ? GARDEN : houseMap()).size;
        for (const u of [0, wide]) for (const v of [0, deep]) for (const lift of [0, 2.2]) {
          const p = scene.project(u, v, lift);
          if (Math.min(p.x, width - p.x, p.y, height - p.y) < height * 0.02) {
            throw new Error(`The ${name} set clips the map at (${u}, ${v}).`);
          }
        }
      }
    }
    return png();
  } finally { scene.dispose(); }
}

const requested = process.argv.slice(2);
const names = requested.length ? requested : sets;
for (const name of names) if (!sets.includes(name)) throw new Error(`Unknown set: ${name}`);
const server = await startLanServer({ host: '127.0.0.1', port: 0, databasePath: ':memory:' });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb'],
  });
  for (const name of names) {
    // Use a fresh page for each set because scene disposal releases shared textures.
    const page = await browser.newPage();
    await page.route('**/render-sets', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html></html>' }));
    await page.goto(server.origin + '/render-sets');
    const png = await page.evaluate(take, { name, ...SETS[name === 'barred' ? 'house' : name], figures: figures.includes(name) });
    await page.close();
    const source = sharp(Buffer.from(png, 'base64'));
    if (!figures.includes(name)) source.removeAlpha();
    const data = await source.webp({ quality: 89, alphaQuality: 100, effort: 5 }).toBuffer();
    await writeFile(new URL(`set-${name}.webp`, output), data);
    console.log(name, data.length);
  }
} finally {
  await browser?.close();
  await server.close();
}

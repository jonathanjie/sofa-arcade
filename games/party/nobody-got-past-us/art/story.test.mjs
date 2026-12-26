import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
import { PARTY_BROWSER_FILES } from '../../../../server/party-delivery.mjs';
import { seenPages } from '../../../../ui/party/games/nobody-got-past-us/book.mjs';
import { AFTER_GUARD, AFTER_PEACE, AFTER_QUAKE, LAST_PAGES, OPENING, PAGES, nextPart } from '../../../../ui/party/games/nobody-got-past-us/copy.mjs';

test('each page has one place in the story and prepares the right scene', () => {
  const chapters = [[OPENING, 1, 1], [AFTER_QUAKE, 1, 2], [AFTER_GUARD, 2, 3], [AFTER_PEACE, 3, 3], [LAST_PAGES, 3, 3]];
  assert.deepEqual(chapters.flatMap(([pages]) => pages).sort(), Object.keys(PAGES).sort());
  for (const [pages, part, expected] of chapters) {
    for (const page of pages) assert.equal(nextPart({ page, part }), expected, page);
  }
});

test('a phone can reread every earlier picture without revealing the next act', () => {
  const read = [];
  for (const [part, phase, pages] of [[1, 'locks', OPENING], [2, 'shards', AFTER_QUAKE], [3, 'work', AFTER_GUARD], [3, 'home', AFTER_PEACE]]) {
    read.push(...pages);
    assert.deepEqual(seenPages({ part, phase }), read, phase);
  }
});

test('the lobby and comic pages have drawn originals and decodable pictures on the host', async () => {
  const files = new Map(PARTY_BROWSER_FILES.map(({ url, source }) => [url, source]));
  const pictures = ['/assets/party/nobody-got-past-us/page-garden.webp'];
  for (const [id, page] of Object.entries(PAGES)) {
    if (page.columns) continue;
    assert.ok(page.image, id);
    pictures.push(page.image);
  }
  for (const url of pictures) {
    const source = files.get(url);
    assert.ok(source, url);
    const name = url.split('/').at(-1).replace(/^page-/, '').replace(/\.webp$/, '');
    const { default: svg } = await import(`./scenes/${name}.mjs`);
    assert.match(svg, /^<svg\b/, name);
    assert.match(svg, /viewBox="0 0 1672 941"/, name);
    assert.doesNotMatch(svg, /<image|data:|undefined|NaN|Infinity/, name);
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    const defined = new Set(ids);
    assert.equal(defined.size, ids.length, name + ' has duplicate SVG definitions');
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(defined.has(id), name + ' is missing ' + id);
    const picture = sharp(await readFile(new URL(`../../../../${source}`, import.meta.url)));
    assert.equal((await picture.metadata()).format, 'webp', source);
    const { info } = await picture.raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], name === 'cover' ? [1280, 720] : [1672, 941], source);
  }
});

test('the illustrations keep the counts, wounds and seals that the story relies on', async () => {
  // Count the objects before the print pass. The same object may have dozens of paths.
  const expect = async (page, subjects) => {
    const { default: svg } = await import(`./scenes/${page}.mjs`);
    const groups = [...svg.matchAll(/<g data-name="([^"]+)"/g)].map(match => match[1]);
    for (const [name, count] of Object.entries(subjects)) {
      assert.equal(groups.filter(label => label === name).length, count, page + ' / ' + name);
    }
  };
  await expect('silver', { 'piece of silver': 30, 'weighing dish': 2 });
  await expect('cross', { 'wooden cross': 3 });
  await expect('tomb', { 'palm seal in close-up': 1, 'crew seal': 0 });
  await expect('cover', { 'tied knot': 3, 'crew seal': 1 });
  await expect('seal', { 'broken seal': 1, 'left shard': 1, 'right shard': 1 });
  await expect('hands', { 'healed mark': 4, thumb: 2, toe: 10 });
  await expect('fish', { 'healed mark': 1, 'broiled fish': 1 });
  await expect('lamb', { 'healed mark': 2, 'Passover lamb': 1 });
  await expect('pouch', { 'broken seal': 1, 'tied purse': 1 });
  await expect('paid', { 'empty purse': 5, 'piece of silver': 0 });
});

test('the two accounts in Matthew and the fictional guardroom remain distinct', () => {
  for (const { verse, also, from } of Object.values(PAGES)) if (verse || also) assert.ok(from, verse);
  assert.match(PAGES.dawn.from, /Matthew 28/);
  assert.match(PAGES.bargain.from, /Matthew 28/);
  assert.doesNotMatch(PAGES.bargain.text, /thirty|30/i);
  assert.equal(PAGES.ledger.verse, undefined);
  const notes = Object.fromEntries(PAGES.notes.columns);
  assert.match(notes['From the Bible'].join(' '), /bribe/i);
  assert.match(notes['We made up'].join(' '), /night log/i);
  assert.match(notes['Nobody knows'].join(' '), /Roman or temple/i);
});

test('the illustrated sets and transparent crew sheets keep the 3D camera and foot positions', async () => {
  const files = new Map(PARTY_BROWSER_FILES.map(({ url, source }) => [url, source]));
  for (const name of ['garden', 'tomb', 'house', 'barred', 'lane', 'crew', 'friends', 'tirzah']) {
    const source = files.get(`/assets/party/nobody-got-past-us/set-${name}.webp`);
    assert.ok(source, name);
    const image = sharp(await readFile(new URL(`../../../../${source}`, import.meta.url)));
    const { format, width, height, hasAlpha } = await image.metadata();
    const count = name === 'tirzah' ? 1 : ['crew', 'friends'].includes(name) ? 16 : 0;
    assert.equal(format, 'webp');
    assert.equal(hasAlpha, count > 0, name);
    assert.deepEqual([width, height], count ? [300 * Math.min(count, 8), 560 * Math.ceil(count / 8)] : [2160, 1296], name);
    if (!count) continue;
    const alpha = await image.extractChannel('alpha').raw().toBuffer();
    for (let n = 0; n < count; n++) {
      const feet = width * (Math.floor(n / 8) * 560 + 540) + n % 8 * 300;
      const visible = Array.from({ length: 10 }, (_, row) => feet + row * width)
        .some(i => alpha.subarray(i, i + 300).some(v => v > 16));
      assert.ok(visible, `${name} cell ${n}`);
    }
  }
});

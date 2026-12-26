import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { nobodyGotPastUs as game, SPILL_MS, startPart } from '../../games/party/nobody-got-past-us/rules.mjs';
import { firstMove } from '../../games/party/nobody-got-past-us/house-puzzles.mjs';
import { houseMap } from '../../ui/party/games/nobody-got-past-us/maps.mjs';
import { ENDING_AT, QUAKE_AT } from '../../ui/party/games/nobody-got-past-us/timeline.mjs';
import { launchPartyHarness } from './harness.mjs';

const gameId = 'nobody-got-past-us';

test('the night log travels from a TV to two touch phones and on to the house', { timeout: 180_000 }, async t => {
  // Advance the long walks and interludes. Every turn at the table goes through
  // the visible controls, the socket and the usual input checks on the host.
  let state;
  const { step } = game;
  const changes = [];
  game.step = (previous, ...rest) => {
    const copy = changes.length ? structuredClone(previous) : previous;
    for (const change of changes.splice(0)) change(copy);
    state = step(copy, ...rest);
    return state;
  };
  t.after(() => { game.step = step; });
  const until = async (check, label) => {
    const end = Date.now() + 20_000;
    while (!state || !check(state)) {
      assert.ok(Date.now() < end, 'waiting for ' + label);
      await new Promise(done => setTimeout(done, 50));
    }
  };
  const { origin } = await launchPartyHarness(t, { gameId, manual: false });
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const issues = [];
  const tracks = new Set();
  const packets = [];
  async function screen(name, width, height) {
    const touch = name !== 'TV';
    const tab = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    tab.setDefaultTimeout(20_000);
    tab.on('pageerror', error => issues.push([name, error.message]));
    tab.on('console', message => { if (message.type() === 'error') issues.push([name, message.text()]); });
    tab.on('response', response => {
      const path = new URL(response.url()).pathname;
      if (!path.startsWith('/assets/party/' + gameId + '/') || !path.endsWith('.mp3')) return;
      if (!response.ok() || touch) issues.push([name, path, response.status()]);
      tracks.add(path.split('/').at(-1));
    });
    if (touch) tab.on('websocket', socket => socket.on('framereceived', ({ payload }) => packets.push(Buffer.byteLength(payload))));
    return tab;
  }

  const tv = await screen('TV', 800, 450);
  await tv.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.played = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (this.buffer) window.played.push({ duration: this.buffer.duration, loop: this.loop });
    };
  });
  // A slow picture must never leave Judas under the next page's caption.
  const release = Promise.withResolvers();
  await tv.route('**/page-barabbas.webp', async route => {
    await release.promise;
    await route.continue();
  });
  await tv.goto(origin + '/?party=host&game=' + gameId);
  await tv.locator('.gp-lobby').waitFor();
  const code = await tv.locator('[data-party-code]').textContent();
  const phones = [];
  for (const [name, width, height] of [['Jon', 568, 270], ['Lydia', 320, 454]]) {
    const phone = await screen(name, width, height);
    await phone.goto(origin + '/?party=join&code=' + code);
    await phone.getByLabel('Your name').fill(name);
    await phone.getByRole('button', { name: name === 'Jon' ? 'Bolt' : 'Heart', exact: true }).tap();
    await phone.getByRole('button', { name: 'Ready', exact: true }).tap();
    phones.push(phone);
  }
  await tv.getByText('2 of 16 ready').waitFor();
  await tv.getByRole('button', { name: 'Start', exact: true }).click();
  await tv.locator('.nc-comic[data-shown="judas"]').waitFor();
  async function skip() {
    const button = tv.locator('.nc-pages [data-skip]');
    await button.hover();
    await tv.mouse.down();
    await button.waitFor({ state: 'hidden' });
    await tv.mouse.up();
  }
  await until(s => s.page === 'judas', 'the first page');
  await tv.locator('.nc-comic img').evaluate(image => image.decode());
  await until(s => s.pageMs > 1_000, 'the first page settling');
  await tv.getByRole('button', { name: 'Next page' }).click();
  const second = tv.locator('.nc-comic[data-shown="barabbas"]');
  try {
    await second.waitFor();
    assert.match(await second.locator('[data-text]').textContent(), /Barabbas/);
    assert.equal(await second.locator('img').evaluate(image => image.naturalWidth), 0);
  } finally {
    release.resolve();
  }
  await second.locator('img').evaluate(image => image.decode());
  await skip();
  await Promise.all(phones.map(phone => phone.locator('[data-take]').tap()));
  await until(s => s.job?.taken.length === 2, 'both pouches');
  changes.push(s => { s.job.spillMs = SPILL_MS; });
  const [jon, lydia] = phones;
  const book = jon.locator('.gp-book');
  await jon.getByRole('button', { name: 'Story so far' }).tap();
  await book.getByText('5 / 5').waitFor();
  await book.getByRole('button', { name: 'Previous picture' }).tap();
  await book.getByText('4 / 5').waitFor();
  assert.equal(await lydia.locator('.gp-book').isVisible(), false);
  assert.equal(state.stage, 'play');
  await book.getByRole('button', { name: 'Return' }).tap();
  changes.push(s => {
    s.kept = { locks: {}, log: [{ watch: 1, kind: 'fox', place: 'well', name: 'Jon' }, { watch: 2, kind: 'rope', place: 'gate', name: 'Lydia' }] };
    s.stage = 'quake';
    s.momentMs = QUAKE_AT.end;
  });
  await tv.locator('.nc-comic[data-shown="seal"]').waitFor();
  await skip();
  await tv.locator('.gr-tv[data-phase="shards"]').waitFor();
  const tap = (phone, op) => phone.locator('[data-guard="' + op + '"]').tap();
  await tap(jon, 'story');
  await book.getByText('9 / 9').waitFor();
  await book.getByText(/tears up your night log/).waitFor();
  await book.getByRole('button', { name: 'Return' }).tap();
  assert.equal(await tv.locator('.gp-scene canvas').count(), 0);
  function slip(index) { return game.projectForPhone(state, state.players[index].id).guard; }
  function rowFor(n) { return state.p2.rows.find((row, i) => i === n || row.right === n); }
  for (const phase of ['shards', 'oath']) {
    for (let count = 0; count < 3; count++) {
      const i = count % 2;
      const phone = phones[i];
      await phone.locator('.gr-phone[data-phase="' + phase + '"]').waitFor();
      const { hand } = slip(i);
      const row = rowFor(hand);
      if (phase === 'shards') {
        const other = hand < 8 ? row.right : state.p2.rows.indexOf(row);
        await tap(phone, 'peek-' + other);
        await tap(phone, 'join');
      } else {
        if ((hand < 8) !== (row.word < 2)) {
          await tap(phone, 'turn');
          await until(() => slip(i).hand !== hand, 'turning a scrap');
        }
        await tap(phone, 'ink-' + row.word);
      }
      await until(() => slip(i).done === count + 1, 'the next entry');
    }
    if (phase === 'shards') await tv.locator('.gr-tv[data-phase="oath"]').waitFor();
  }
  await tv.locator('.gr-tv[data-phase="witness"]').waitFor();
  for (const phone of phones) {
    await phone.locator('.gr-line').filter({ hasText: 'slept' }).tap();
    await phone.locator('.gr-line').filter({ hasText: 'faces' }).tap();
    await tap(phone, 'vote');
  }
  await tv.getByText(/In our sleep/).waitFor();
  await tv.locator('.nc-comic[data-shown="witness"]').waitFor();
  await skip();
  await lydia.getByRole('button', { name: 'Story so far' }).tap();
  await lydia.locator('.gp-book').getByText('11 / 11').waitFor();
  await lydia.locator('.gp-book [data-close]').tap();
  changes.push(s => {
    const { x, z } = houseMap(s.p3.room).stations.find(p => p.id === 'back');
    Object.assign(s.players[1], { x, z, at: 'back' });
  });
  const shelves = lydia.locator('.gp-pot-shelves button');
  await shelves.first().waitFor();
  const before = JSON.stringify(state.p3.jars);
  const move = firstMove(state.p3.jars);
  await shelves.nth(move.from).tap();
  await shelves.nth(move.to).tap();
  await until(s => JSON.stringify(s.p3.jars) !== before, 'moving a jar');
  await tv.locator('.gp-scene canvas').waitFor();
  assert.equal(await lydia.locator('.gr-phone').count(), 0);
  assert.deepEqual([...tracks].sort(), ['morning.mp3', 'night.mp3', 'paper.mp3', 'skin.mp3', 'strike.mp3']);
  const played = await tv.evaluate(() => window.played);
  assert.ok(played.some(({ duration, loop }) => loop && duration > 8 && duration < 10), 'night air started on the TV');
  assert.ok(played.some(({ duration, loop }) => !loop && duration > 1.7 && duration < 1.9), 'the ledger can be heard');
  assert.ok(packets.length > 0 && Math.max(...packets) <= 3_072 + 200, 'phone packet size');
  assert.deepEqual(issues, []);
});

test('a full room without WebGL can see the crew, the five closed locks and the lane', { timeout: 60_000 }, async t => {
  const { origin } = await launchPartyHarness(t, { gameId });
  const browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--disable-webgl'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const issues = [];
  page.on('pageerror', error => issues.push(error.message));
  page.on('response', response => { if (!response.ok()) issues.push(response.url()); });
  await page.route('**/sets', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><main></main>' }));
  await page.goto(origin + '/sets');
  const state = game.createRound(Array.from({ length: 16 }, (_, look) => ({ id: 'g' + look, name: 'Guard ' + look, look, style: '12103101' })), 'dark');
  const scenes = [1, 3].map(part => {
    startPart(state, part);
    Object.assign(state, { stage: 'play', page: null, pages: [], then: null });
    const tv = game.projectForTv(state);
    const phone = game.projectForPhone(state, 'g0');
    return { tv: { ...tv, people: tv.players }, phone: { ...phone, people: [phone.you, ...phone.others] } };
  });
  const result = await page.evaluate(async ({ scenes, quake, ending }) => {
    const { createScenes } = await import('/party/games/nobody-got-past-us/scenes.mjs');
    const { canDrawLobby, portrait } = await import('/party/games/nobody-got-past-us/lobby.mjs');
    if (canDrawLobby(document)) throw new Error('WebGL enabled');
    const holder = document.querySelector('main');
    // Preload exactly the same files the game needs, including the ending.
    await Promise.all(['garden', 'tomb', 'house', 'barred', 'lane', 'crew', 'friends', 'tirzah'].map(async name => {
      const image = new Image();
      image.src = '/assets/party/nobody-got-past-us/set-' + name + '.webp';
      await image.decode();
    }));
    const cards = scenes[0].tv.people.map(({ look, style }) => {
      const canvas = document.createElement('canvas');
      portrait(canvas, look, style);
      return canvas;
    });
    await new Promise(resolve => requestAnimationFrame(resolve));
    const portraits = new Set(cards.map(card => card.toDataURL())).size;
    const frames = new Set();
    for (const follow of [false, true]) {
      const stage = createScenes(holder, { follow });
      stage.resize(...(follow ? [568, 270, 1.5] : [800, 450, 1]));
      stage.setStill(true);
      const draw = async view => {
        for (let attempt = 0; attempt < 80; attempt++) {
          if (stage.draw(view, 0.05, { self: view.you, prompt: view.prompt?.id })) return;
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        throw new Error('No picture for ' + view.stage);
      };
      for (const scene of scenes) {
        const view = follow ? scene.phone : scene.tv;
        stage.prepare(view.part);
        await draw(view);
        const canvas = holder.querySelector('canvas');
        if (!canvas.getContext('2d')) throw new Error('Missing illustrated canvas');
        for (const { look } of view.people) {
          const person = stage.clerkAt(look);
          const { x, y } = stage.project(person.x, person.z);
          if (![x, y].every(Number.isFinite)) throw new Error('Missing crew member ' + look);
        }
        if (view.part === 1) {
          if (!follow) await draw({ ...view, stage: 'quake', t: quake.look, locks: '11111' });
          stage.prepare(2);
          if (holder.childElementCount) throw new Error('The garden remained behind the ledger');
        } else if (!follow) {
          const closed = { ...view, locks: '11111', stage: 'ending', tally: 16, beam: [0.55, 12.5, 0, 1] };
          for (const t of [...ending.locks, ending.count, ending.here, ending.peace]) {
            await draw({ ...closed, t });
            // Each cut should contain its own picture, even with reduced motion.
            const sample = canvas.getContext('2d').getImageData(230, 70, 340, 210).data;
            frames.add(sample.reduce((hash, value) => (Math.imul(31, hash) + value) | 0, 0));
          }
          await draw({ ...closed, stage: 'past', t: 1 });
        }
      }
      stage.dispose();
      if (holder.childElementCount) throw new Error('Retired canvas remained');
    }
    return { portraits, cuts: frames.size };
  }, { scenes, quake: QUAKE_AT, ending: ENDING_AT });
  assert.deepEqual(result, { portraits: 16, cuts: 8 });
  assert.deepEqual(issues, []);
});

test('the phone reader shows each of the sixteen pictures in full with readable text and controls', { timeout: 40_000 }, async t => {
  const { origin } = await launchPartyHarness(t, { gameId });
  const browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--disable-webgl'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ isMobile: true, hasTouch: true });
  await page.route('**/book', route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/party/party.css">
      <link rel="stylesheet" href="/party/games/nobody-got-past-us/past.css">
      <link rel="stylesheet" href="/party/games/nobody-got-past-us/story.css">
      <body class="party"><div class="gp-phone nc-phone" data-stage="play"><button data-book></button></div>`,
  }));
  const release = Promise.withResolvers();
  await page.route('**/page-lamb.webp', async route => {
    await release.promise;
    await route.continue();
  });
  await page.goto(origin + '/book');
  await page.evaluate(async () => {
    const { mountBook } = await import('/party/games/nobody-got-past-us/book.mjs');
    const book = mountBook(document.querySelector('.gp-phone'), () => {});
    book.update({ stage: 'play', you: {}, part: 3, phase: 'home' });
    book.open();
    await document.fonts.ready;
  });
  // Turn back and forward before an adjacent picture has arrived.
  const picture = page.locator('.gp-book img');
  try {
    await picture.evaluate(img => img.decode());
    await page.getByRole('button', { name: 'Previous picture' }).tap();
    await page.locator('.gp-book[data-picture="lamb"]').waitFor();
    assert.equal(await picture.evaluate(img => img.naturalWidth), 0);
    await page.getByRole('button', { name: 'Next picture' }).tap();
  } finally {
    release.resolve();
  }
  await picture.evaluate(img => img.decode());
  assert.match(await picture.evaluate(img => img.currentSrc), /page-paid\.webp$/);
  for (const [width, height] of [[854, 393], [568, 270], [320, 454], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const issues = await page.evaluate(async () => {
      const phone = document.querySelector('.gp-phone');
      phone.toggleAttribute('data-turned', innerHeight > innerWidth);
      const book = phone.querySelector('.gp-book');
      const [back, next] = book.querySelectorAll('button');
      const { PAGES } = await import('/party/games/nobody-got-past-us/copy.mjs');
      const errors = [];
      if (innerWidth === 844) {
        phone.style.setProperty('--left', '44px');
        phone.style.setProperty('--right', '44px');
        phone.style.setProperty('--bottom', '21px');
      }
      const seen = new Set();
      do {
        if (seen.size) back.click();
        const id = book.dataset.picture;
        if (seen.has(id)) throw new Error('Reader stuck on ' + id);
        seen.add(id);
        const image = book.querySelector('img');
        await image.decode();
        if (new URL(image.currentSrc).pathname !== PAGES[id].image) errors.push([id, 'picture']);
        await document.fonts.ready;
        if (getComputedStyle(image).objectFit !== 'contain') errors.push([id, 'cropped']);
        const paper = book.querySelector('article');
        const first = paper.firstElementChild;
        const last = paper.lastElementChild;
        if (paper.scrollWidth > paper.clientWidth + 1 || first.offsetTop < paper.offsetTop - 1 ||
            last.offsetTop + last.offsetHeight > paper.offsetTop + paper.offsetHeight + 1) errors.push([id, 'text']);
        for (const el of book.querySelectorAll('button, img, article')) {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          if (left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1) errors.push([id, el.tagName]);
        }
      } while (!back.disabled);
      if (seen.size !== 16) errors.push(['count', seen.size]);
      for (let i = 1; i < seen.size; i++) next.click();
      return errors;
    });
    assert.deepEqual(issues, [], `Story at ${width}×${height}: ${JSON.stringify(issues)}`);
  }
  await page.getByRole('button', { name: 'Return' }).tap();
  assert.equal(await page.locator('.gp-book').isVisible(), false);
});

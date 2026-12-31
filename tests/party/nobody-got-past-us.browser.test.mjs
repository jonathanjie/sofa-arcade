import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { challenge } from '../../games/party/nobody-got-past-us/guard-crew.mjs';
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
  await tv.locator('.gr-tv[data-phase="alibi"]').waitFor();
  const alibi = challenge(game.projectForTv(state).guard.ledger, slip(0).lines);
  for (const phone of phones) {
    await phone.locator('.gr-phone[data-phase="alibi"]').waitFor();
    await tap(phone, 'line-' + alibi.a);
    await tap(phone, 'line-' + alibi.b);
    await tap(phone, 'vote');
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

test('TV stereo follows the locks without giving away a knock or a bell, and cancels old cues', { timeout: 30_000 }, async t => {
  const { origin } = await launchPartyHarness(t, { gameId });
  const browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--disable-webgl'] });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const issues = [];
  page.on('pageerror', error => issues.push(error.message));
  await page.route('**/mix', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas></canvas>' }));
  await page.goto(origin + '/mix');

  const state = game.createRound([{ id: 'g', name: 'Guard', look: 0, style: '12103101' }], 'rain');
  function scene(part) {
    startPart(state, part);
    Object.assign(state, { stage: 'play', page: null, pages: [], then: null });
    return game.projectForTv(state);
  }
  const garden = scene(1);
  const house = scene(3);
  function knock(friend) {
    state.p3.next = state.p3.visits.findIndex(v => (v.friend !== null) === friend);
    // Fix the rhythms for the listening windows below. Only the public
    // taps reach the TV. Both have a tap at 1.70 s and a group after 2 s.
    state.p3.visits[state.p3.next].groups = friend ? [1, 3, 1] : [2, 2, 3];
    state.p3.knock = { ms: 0, sayMs: 0, say: null, called: false };
    return game.projectForTv(state).knock;
  }
  const results = await page.evaluate(async ({ garden, house, friend, patrol, ending }) => {
    const { mountTv } = await import('/party/games/nobody-got-past-us/tv.mjs');
    const rate = 24000;
    const ac = new OfflineAudioContext(2, 17 * rate, rate);
    const bus = ac.createGain();
    bus.connect(ac.destination);
    const listeners = new Set();
    let enabled = true;
    const sound = {
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      hostEffects: () => enabled ? bus : null,
      setScore() {}, setContext() {}, effect() {},
    };
    const tv = mountTv(document.querySelector('canvas'), { sound, input() {} });
    const push = (scene, paused = false) => tv.push({ phase: 'playing', scene, paused });
    const news = (n, kind, extra) => push({ ...house, news: { n, kind }, ...extra });
    // Leave night ambience out of the measurement. All the actions below
    // use the same TV, fader, panners and clock that play in the room.
    const ring = (rings, paused) => push({ ...garden, rings, hush: 5000 }, paused);
    const visit = (knock, t) => push({ ...house, knocking: 1, knock: { ...knock, t } });
    ring([0, 3]);
    const program = [
      [1.4, () => ring([2, 1, 0])],
      [2.55, () => ring([2, 1, 0], true)],
      [3, () => visit(friend, 0)],
      [5.1, () => push(house)], // The door was answered before the last group.
      [6, () => visit(patrol, 0)],
      [6.6, () => { enabled = false; listeners.forEach(fn => fn()); }],
      [7.6, () => { enabled = true; listeners.forEach(fn => fn()); visit(patrol, 1600); }],
      [8.2, () => push(house)],
      [9, () => news(1, 'shut', { stamp: { n: 1, lock: 'beam' } })],
      [10.25, () => news(2, 'shut', { stamp: { n: 2, lock: 'hatch' } })],
      [11.5, () => news(3, 'pin')],
      [12, () => news(4, 'cloth')],
      [12.5, () => news(5, 'chalk')],
      [12.8, () => news(6, 'bolted', { stage: 'ending', t: 50 })],
      [14.2, () => news(7, 'silence', { stage: 'ending', t: ending.here })],
      [15.4, () => news(8, 'breathe', { stage: 'ending', t: ending.end - 500 })],
      [15.9, () => tv.dispose()],
    ];
    const pauses = program.map(([at]) => ac.suspend(at));
    const rendering = ac.startRendering();
    for (const [i, [, apply]] of program.entries()) {
      await pauses[i];
      apply();
      await ac.resume();
    }
    const audio = await rendering;
    const [l, r] = [audio.getChannelData(0), audio.getChannelData(1)];
    function sample(start, end) {
      let left = 0, right = 0, side = 0;
      for (let i = Math.round(start * rate); i < end * rate; i++) {
        left += l[i] ** 2;
        right += r[i] ** 2;
        side += (l[i] - r[i]) ** 2;
      }
      const rms = power => Math.sqrt(power / ((end - start) * rate));
      return { left: rms(left), right: rms(right), side: rms(side) };
    }
    return {
      bells: [sample(.03, .25), sample(.95, 1.12), sample(1.45, 1.65), sample(2.35, 2.5)],
      paused: sample(2.7, 2.97), staleBell: sample(3.19, 3.28),
      friend: sample(3.3, 3.38), answered: sample(5.4, 5.9), patrol: sample(6.3, 6.38),
      muted: sample(6.8, 7.55), resumed: sample(7.7, 7.8),
      beam: sample(9.03, 9.35), hatch: sample(10.3, 10.6), pin: sample(11.52, 11.73),
      cloth: sample(12.02, 12.25), chalk: sample(12.52, 12.73), bolt: sample(12.83, 13.1),
      quiet: sample(15, 15.35), breath: sample(15.45, 15.8), disposed: sample(16, 16.8),
      listeners: listeners.size,
    };
  }, { garden, house, friend: knock(true), patrol: knock(false), ending: ENDING_AT });
  const { bells, friend, patrol, resumed, answered, beam, hatch, bolt, pin } = results;
  const ratio = cue => cue.left / cue.right;
  for (const bell of bells) {
    assert.ok(bell.right > .005 && ratio(bell) > 1.1);
    assert.ok(Math.abs(ratio(bell) - ratio(bells[0])) < .01, 'one position for every pitch');
  }
  assert.ok(ratio(friend) > 1.6 && ratio(patrol) > 1.6 && ratio(resumed) > 1.6);
  assert.ok(Math.abs(friend.side - patrol.side) < .001, 'one position for both visits');
  assert.equal(results.staleBell.side, 0, 'no bell tails after leaving the garden');
  assert.equal(answered.side, 0, 'only the centred room bed after answering');
  assert.ok(ratio(beam) > 1.6 && ratio(hatch) < .7 && ratio(bolt) < .8 && ratio(pin) < .9);
  for (const key of ['cloth', 'chalk', 'breath']) {
    assert.ok(results[key].left > .0005 && results[key].side === 0, key + ' is centred');
  }
  for (const key of ['paused', 'muted', 'quiet', 'disposed']) {
    assert.ok(results[key].left + results[key].right < .0001, key + ' is silent');
  }
  assert.equal(results.listeners, 0);
  assert.deepEqual(issues, []);
});

test('puzzle sounds are audible once per change, and mute cancels a queued stroke', async t => {
  const { origin } = await launchPartyHarness(t, { gameId });
  const browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--disable-webgl'] });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route('**/materials', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(origin + '/materials');
  const peaks = await page.evaluate(async () => {
    const { puzzleSound } = await import('/party/kit/puzzle-sound.mjs');
    const ctx = new OfflineAudioContext(2, 48000, 24000);
    const bus = ctx.createGain();
    bus.connect(ctx.destination);
    let sync, enabled = true;
    const foley = puzzleSound({
      hostEffects: () => enabled ? bus : null,
      subscribe(fn) { sync = fn; return () => {}; },
    });
    await foley.ready();
    foley.play('seal', .25, 1, -.6);
    foley.play('seal', .25, 1, .6);
    foley.play('rubble', .25, 1, .6, .45);
    foley.play('bead', .35, 1, 0, 1.6);
    ctx.suspend(1.25).then(() => {
      enabled = false;
      sync();
      foley.play('cord', .4);
      ctx.resume();
    });
    const audio = await ctx.startRendering();
    foley.dispose();
    return [0, 1].map(side => {
      const data = audio.getChannelData(side);
      const peak = (start, end) => data.subarray(start, end).reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      return [peak(0, 9000), peak(10800, 28000), peak(31000, 48000)];
    });
  });
  const [left, right] = peaks;
  assert.ok(left[0] > .01 && left[0] > right[0] * 2);
  assert.ok(right[1] > .01 && right[1] > left[1] * 2);
  assert.equal(left[2] + right[2], 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { bethlehemDossier as game, finishPart, startPart } from '../../games/party/bethlehem-dossier/rules.mjs';
import { stationOf } from '../../games/party/bethlehem-dossier/core.mjs';
import { launchPartyHarness } from './harness.mjs';

/** Every button a thumb could reach on this phone, by name. */
const reachable = phone => phone.evaluate(() => [...document.querySelectorAll('button')].filter(node => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return width && node.contains(document.elementFromPoint(left + width / 2, top + height / 2));
}).map(node => node.textContent));

/** A host, a browser and the pages opened in it. Software rendering is slow, so the tests keep the TV small. */
async function launch(t) {
  const fixture = await launchPartyHarness(t, { gameId: 'bethlehem-dossier', manual: false });
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => browser.close());
  const issues = [];
  const packets = [];
  async function page(options, name) {
    const tab = await (await browser.newContext(options)).newPage();
    tab.setDefaultTimeout(20_000);
    tab.on('console', message => { if (message.type() === 'error') issues.push(`${name}: ${message.text()}`); });
    tab.on('pageerror', error => issues.push(`${name}: ${error.message}`));
    if (name !== 'TV') tab.on('websocket', socket => socket.on('framereceived', ({ payload }) => packets.push(payload.length)));
    return tab;
  }
  return { fixture, page, issues, packets };
}

test('a TV and two phones start the night, walk sideways or upright, and open an activity', { timeout: 240_000 }, async t => {
  const { fixture, page, issues, packets } = await launch(t);
  const tv = await page({ viewport: { width: 640, height: 360 } }, 'TV');
  await tv.goto(`${fixture.origin}/?party=host&game=bethlehem-dossier`);
  await tv.locator('.party-lobby-scene canvas').waitFor();
  // The settings open over the lobby, so every box in them takes a click.
  await tv.locator('.party-settings summary').click();
  for (const label of ['Music', 'Sound effects', 'Reduce motion']) {
    const box = tv.getByRole('checkbox', { name: label });
    const before = await box.isChecked();
    for (const on of [!before, before]) {
      await box.click({ timeout: 4_000 });
      assert.equal(await box.isChecked(), on, label);
    }
  }
  await tv.locator('.party-settings summary').click();
  const code = await tv.locator('[data-party-code]').textContent();
  const phones = [];
  for (const [name, width, height] of [['Jon', 568, 320], ['Lydia', 320, 568]]) {
    const phone = await page({ viewport: { width, height }, hasTouch: true, isMobile: true }, name);
    await phone.goto(`${fixture.origin}/?party=join&code=${code}`);
    await phone.getByLabel('Your name').fill(name);
    // One clerk to build, piece by piece, rather than a row of people to choose from.
    await phone.getByRole('button', { name: name === 'Jon' ? 'Bolt' : 'Heart', exact: true }).click();
    await phone.getByRole('button', { name: 'Hair', exact: true }).click();
    await phone.getByRole('button', { name: 'Braids', exact: true }).click();
    assert.equal(await phone.getByText('Pick your look').isVisible(), false);
    // Nothing to scroll to, and no way out to the shelf by mistake.
    const outside = await phone.evaluate(() => [...document.querySelectorAll('button, input, a')].filter(node => {
      const box = node.getBoundingClientRect();
      return node.checkVisibility() && box.width && (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1);
    }).map(node => node.getAttribute('aria-label') ?? node.textContent));
    assert.deepEqual(outside, []);
    assert.equal(await phone.getByRole('link').count(), 0);
    await phone.getByRole('button', { name: 'Ready', exact: true }).click();
    phones.push(phone);
  }
  await tv.getByText('2 of 16 ready').waitFor();
  assert.deepEqual(await phones[0].evaluate(() => localStorage.getItem('sofa-night-clerk')[2]), '4');
  await tv.getByRole('button', { name: 'Start', exact: true }).click();

  await tv.getByText('Wise men arrive in Jerusalem.').waitFor();
  assert.equal(await tv.locator('.nc-comic img').evaluate(image => image.complete && image.naturalWidth > 0), true);
  // Only the TV has buttons for the story. It turns one page by mouse, one by keyboard, and skips the rest with a long press.
  const next = tv.getByRole('button', { name: 'Next page' });
  await tv.waitForTimeout(800);
  await next.click();
  await tv.getByText('Matthew 2:3').waitFor();
  for (const phone of phones) {
    await phone.getByRole('heading', { name: 'Look at the TV' }).waitFor();
    assert.deepEqual(await reachable(phone), [], 'a phone has nothing to press');
  }
  await tv.waitForTimeout(800);
  await tv.keyboard.press('Enter');
  await tv.getByText('Micah 5:2').waitFor();
  const skip = tv.getByRole('button', { name: 'Hold to skip' });
  await skip.hover();
  await tv.mouse.down();
  await tv.waitForTimeout(700);
  await tv.mouse.up();
  await tv.waitForTimeout(1_600);
  assert.equal(await skip.isVisible(), true, 'a short press skips nothing');
  // The press left the focus on that button. An arrow goes to the other one, and a second comes back.
  await tv.keyboard.press('ArrowRight');
  await tv.keyboard.press('ArrowRight');
  assert.equal(await skip.evaluate(node => node === document.activeElement), true);
  // All three WebGL views start drawing at once. On a software GPU the
  // last phone can take over 40 seconds to render its first playable frame.
  const firstFrame = 60_000;
  await tv.keyboard.down(' ');
  try {
    await skip.waitFor({ state: 'hidden', timeout: firstFrame });
  } finally {
    await tv.keyboard.up(' ');
  }
  // Measure the stick with the first playable frame while the other views load.
  const [, landscape, portrait, pad] = await Promise.all([
    tv.getByRole('heading', { name: 'Finish Herod’s report' }).waitFor({ timeout: firstFrame }),
    ...phones.map(phone => phone.locator('.nc-phone[data-stage=play]').getAttribute('data-turned', { timeout: firstFrame })),
    phones[1].locator('.nc-phone[data-stage=play] .nc-stick').boundingBox({ timeout: firstFrame }),
  ]);
  assert.equal(landscape, null);
  assert.equal(portrait, '');

  // Walk the upright phone's clerk up and left to the star dial. Its page lies on its side, so "up" is to the glass's right.
  assert.ok(pad?.width > 0 && pad.height > 0, 'The upright phone has a visible thumbstick');
  const middle = [pad.x + pad.width / 2, pad.y + pad.height / 2];
  const dial = phones[1].getByRole('button', { name: 'Turn the star dial' });
  // Walk in short steps, so a slow machine does not carry the clerk past the dial.
  for (let steps = 0; steps < 30 && !await dial.isVisible(); steps++) {
    await phones[1].mouse.move(...middle);
    await phones[1].mouse.down();
    await phones[1].mouse.move(middle[0] + 60, middle[1] - 38);
    await phones[1].waitForTimeout(150);
    await phones[1].mouse.up();
    // A slow machine may show the button long after she has stopped beside the dial.
    await dial.waitFor({ timeout: 2_000 }).catch(() => {});
  }
  // Software rendering can take many seconds to draw the first close-up, and can swallow a tap.
  const away = phones[1].getByRole('button', { name: 'Step away' });
  for (let taps = 0; taps < 3 && !await away.isVisible(); taps++) {
    if (await dial.isVisible()) await dial.dispatchEvent('pointerdown', {}, { timeout: 2_000 }).catch(() => {});
    await away.waitFor({ timeout: 15_000 }).catch(() => {});
  }
  await away.waitFor();
  // Nobody is at the window to tell her what the star does, so the TV shows a raised hand over the dial.
  await tv.locator('.nc-clerk i[data-badge="help"]').waitFor();
  await phones[1].getByRole('button', { name: 'Step away' }).click();
  await tv.locator('.nc-clerk i[data-badge="help"]').waitFor({ state: 'detached' });

  assert.ok(Math.max(...packets) <= 3_072 + 200, `largest phone packet ${Math.max(...packets)}`);
  assert.deepEqual(issues, []);
});

const storyTimeout = 170_000;
test('the press prints the order, nobody can stop it, and the clerks reach Bethlehem', { timeout: storyTimeout }, async t => {
  // The night is long, so the host skips to the moments that matter.
  const { step } = game;
  let state;
  const changes = [];
  game.step = (previous, ...rest) => {
    state = structuredClone(previous);
    for (const change of changes.splice(0)) change(state);
    state = step(state, ...rest);
    return state;
  };
  t.after(() => { game.step = step; });
  const sit = (n, id) => changes.push(next => { const { x, z } = stationOf(id); Object.assign(next.players[n], { x, z, at: id, release: false }); });
  const until = async (check, what) => {
    for (const end = Date.now() + 30_000; !(state && check(state)); await new Promise(done => { setTimeout(done, 50); })) assert.ok(Date.now() < end, `waited too long for ${what}`);
  };

  const { fixture, page, issues } = await launch(t);
  const tv = await page({ viewport: { width: 480, height: 270 } }, 'TV');
  await tv.goto(`${fixture.origin}/?party=host&game=bethlehem-dossier`);
  const code = await tv.locator('[data-party-code]').textContent();
  const phone = await page({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true }, 'Lydia');
  await phone.goto(`${fixture.origin}/?party=join&code=${code}`);
  await phone.getByLabel('Your name').fill('Lydia');
  await phone.getByRole('button', { name: 'Ready', exact: true }).click();
  await tv.getByText('1 of 16 ready').waitFor();
  await tv.getByRole('button', { name: 'Start', exact: true }).click();
  const button = name => phone.getByRole('button', { name, exact: true });

  // The report is finished, so all that is left of part one is the press.
  await until(({ stage }) => stage === 'intro', 'the round');
  changes.push(next => { Object.assign(next, { stage: 'play', phase: 'pull', floor: [] }); next.p1.reports = [2, 2, 2]; });
  await tv.getByText('Everyone on the press!').waitFor();
  changes.push(next => { next.work.star = [{ id: next.players[0].id, name: 'Lydia', look: next.players[0].look }]; finishPart(next); });
  await tv.getByRole('img', { name: /The star stands over .* Read by Lydia.*Find him before dawn/ }).waitFor();
  await phone.getByRole('img', { name: /^The star stands over/ }).waitFor();
  assert.equal(await button('Step away').isVisible(), false);
  await button('Stop the press').waitFor();
  assert.equal(await button('Step away').isVisible(), false);
  await button('Stop the press').tap();
  await until(({ print }) => print?.taps > 0, 'the tap');
  await phone.getByText('Too late.').waitFor();
  await phone.locator('.no-stop .no-hand').waitFor();
  await until(({ page: turned }) => turned === 'gifts', 'the gifts');
  await tv.getByText('Matthew 2:11').waitFor();

  // Out of the palace. Both screens show the order again, and the TV turns the page.
  changes.push(next => {
    Object.assign(next, { stage: 'play', page: null, pages: [], print: null });
    startPart(next, 2);
    finishPart(next);
    // Keep Lydia's arrival protection while checking the journal, hint and
    // delivery marker. The bell draws a patrol that can take her lamb
    // between the phone and TV frames on a slow renderer.
    next.players[0].freeMs = storyTimeout;
  });
  await tv.getByText('Get to Bethlehem first.').waitFor();
  await phone.getByText('You told him this.').waitFor();
  await tv.getByRole('img', { name: /Handprints from the press. Lydia/ }).waitFor();
  await phone.getByRole('img', { name: /Your handprint from the press/ }).waitFor();
  assert.deepEqual(await reachable(phone), []);
  await phone.waitForTimeout(1_000);
  for (const line of ['there was no room for them', 'Bring the shepherds their lost lambs']) {
    await tv.getByRole('button', { name: 'Next page' }).click();
    await tv.getByText(line).waitFor();
    await tv.waitForTimeout(1_000);
  }
  await tv.getByRole('button', { name: 'Next page' }).click();
  await tv.getByRole('heading', { name: 'Get the family out of Bethlehem' }).waitFor();
  await tv.locator('.nc-street').first().waitFor();
  assert.deepEqual(await tv.locator('.nc-street').allTextContents(), ['Palm Street', 'Well Street', 'Tower Street']);
  await button('Order').click();
  await phone.locator('.nc-order-sheet .no-hand').waitFor();
  assert.match(await phone.locator('.nc-order-sheet').textContent(), /(Palm|Well|Tower) Street.*The sign of the (fish|jar|sun)/s);
  // Only this phone rewinds. The TV keeps playing.
  await button('Journal').click();
  const journal = phone.getByRole('dialog', { name: 'Clerk’s journal' });
  await journal.getByText('Bring the shepherds their lost lambs').waitFor();
  assert.equal(await button('Next scene').isDisabled(), true);
  await button('Previous scene').click();
  await journal.getByText('Luke 2:7').waitFor();
  await journal.locator('img').evaluate(image => image.decode());
  assert.equal(state.stage, 'play');
  await button('Close').click();

  // Two hours in, both screens show it, and the last hint says plainly what to do.
  changes.push(next => { next.elapsedMs = 2 * 3_600_000; next.stuckMs = { find: 240_000 }; });
  await tv.locator('.nc-clock').getByText(/^2:00:\d\d$/).waitFor();
  await phone.locator('[data-left]').getByText(/^2:00:\d\d$/).waitFor();
  assert.deepEqual(state.hints, [0, 0, 0]);
  await button('Hint').click();
  await phone.getByText(/^The shepherds still want/).waitFor();
  await until(({ hints }) => hints[2] === 1, 'the hint to be counted');
  await button('Hint').click();

  // Lydia rings a bell as the soldiers would.
  sit(0, 'bell0');
  const rope = await phone.getByRole('button', { name: 'Pull the rope to ring the bell' }).boundingBox();
  await phone.waitForTimeout(500);
  await phone.mouse.move(rope.x + rope.width / 2, rope.y + rope.height / 2);
  await phone.mouse.down();
  await phone.mouse.move(rope.x + rope.width / 2, rope.y + rope.height / 2 + 90, { steps: 4 });
  await phone.mouse.up();
  await until(({ players }) => players[0].rings === 1, 'the bell');
  await tv.locator('.nc-clerk i[data-badge="bell"]').waitFor();
  await button('Step away').click();
  await until(({ players }) => players[0].at === null, 'her to step away');

  // Whatever is picked up says where it goes, and the TV marks the place.
  changes.push(next => { const { x, z } = next.players[0]; next.floor = [{ id: 'lamb0', x, z }]; });
  await button('Pick up the lamb').dispatchEvent('pointerdown');
  await phone.getByText('A lost lamb').waitFor();
  await phone.getByText('Take this lost lamb to a shepherd. Walk softly.').waitFor();
  await tv.locator('.nc-bring', { hasText: 'Shepherd' }).first().waitFor();

  // The ending says who the child is, and stays until the TV moves on.
  changes.push(next => { finishPart(next); });
  await tv.getByText('Joseph did what the angel said.').waitFor();
  await until(({ stage }) => stage === 'story', 'the last page');
  changes.push(next => { Object.assign(next, { stage: 'end', page: 'jesus', pages: [], cardMs: 0 }); });
  await tv.getByText('He died for our sins and rose again.').waitFor();
  await tv.getByText('John 3:16').waitFor();
  await tv.getByText('Herod’s clerks and their adventure are imagined.').waitFor();
  await phone.getByText('Read more in the Bible').waitFor();
  await tv.waitForTimeout(1_000);
  assert.equal(await tv.getByRole('button', { name: 'Hold to skip' }).isVisible(), false);
  assert.equal(state.over, false);
  // Phones are put away at the end. The page stays clean, and its button still works.
  await phone.close();
  await tv.locator('.party-stage-waiting:not([hidden])').waitFor({ state: 'attached' });
  assert.equal(await tv.locator('.party-stage-waiting').isVisible(), false);
  await tv.getByRole('button', { name: 'Finish' }).click();
  await until(({ over }) => over, 'the end');
  // The times wait until the ending has been read.
  await tv.locator('.party-play-hint').getByText(/You got them away in 2:0\d:\d\d\.\s+The\sreport\s\d+:\d\d\s·\sThe\spalace\s\d+:\d\d\s·\sBethlehem\s\d+:\d\d/).waitFor();
  assert.deepEqual(issues, []);
});

test('Dossier foley shares the host effects bus, survives mute and stops on exit', async t => {
  const { fixture, page, issues } = await launch(t);
  const tab = await page({}, 'TV');
  await tab.route(fixture.origin + '/listen', route => route.fulfill({ contentType: 'text/html', body: '<button>Listen</button>' }));
  await tab.goto(fixture.origin + '/listen');
  await tab.evaluate(async () => {
    const { audio } = await import('/audio.js');
    const { mountFoley } = await import('/party/games/bethlehem-dossier/foley.mjs');
    const decode = AudioContext.prototype.decodeAudioData;
    window.decoded = 0;
    AudioContext.prototype.decodeAudioData = async function (bytes) {
      const clip = await decode.call(this, bytes);
      window.decoded++;
      return clip;
    };
    const play = AudioBufferSourceNode.prototype.start;
    window.heard = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      const entry = { loop: this.loop, ended: false };
      window.heard.push(entry);
      this.addEventListener('ended', () => { entry.ended = true; });
      return play.apply(this, args);
    };
    window.sound = audio;
    audio.setContext({ role: 'host', view: 'waiting' });
    document.querySelector('button').onclick = async () => {
      await audio.unlock();
      window.foley = mountFoley(audio);
      window.foley.update({ stage: 'play', part: 3, news: { n: 0 } }, null);
    };
  });
  await tab.getByText('Listen').click();
  await tab.waitForFunction(() => window.decoded === 7 && window.heard.some(v => v.loop));
  await tab.evaluate(() => window.sound.setEffects(false));
  await tab.waitForFunction(() => window.heard.every(v => v.ended));
  await tab.evaluate(() => window.sound.setEffects(true));
  await tab.waitForFunction(() => window.heard.length === 2);
  await tab.evaluate(() => {
    const before = { stage: 'play', part: 3, news: { n: 0 } };
    const panner = AudioContext.prototype.createStereoPanner;
    window.channels = [];
    AudioContext.prototype.createStereoPanner = function () {
      const node = panner.call(this);
      window.channels.push(node);
      return node;
    };
    const after = { ...before, news: { n: 1, kind: 'noise', source: 'lamb', spot: { x: 3, z: 12 } } };
    window.foley.update(after, before);
    window.foley.update(after, after);
    const bell = { ...after, news: { n: 2, kind: 'ring', spot: { x: 22, z: 2 } } };
    window.foley.update(bell, after);
    window.foley.update({ ...bell, news: { ...bell.news, n: 3, kind: 'noise', source: 'bell' } }, bell);
    window.foley.dispose();
  });
  await tab.waitForFunction(() => window.heard.every(v => v.ended));
  assert.deepEqual(await tab.evaluate(() => window.heard.map(v => v.loop)), [true, true, false, false, false]);
  const pans = await tab.evaluate(() => window.channels.map(c => c.pan.value));
  assert.equal(pans.length, 3);
  assert.equal(pans[1], pans[2], 'the extra clang comes from the bell the player rang');
  assert.ok(pans[0] < -0.3 && pans[1] > 0.3);
  assert.deepEqual(issues, []);
});

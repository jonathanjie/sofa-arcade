import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startLanServer } from '../../server/lan.mjs';

test('Bethlehem Dossier shares one TV case with two phones from the shelf through reload and the debrief', { timeout: 60_000 }, async t => {
  const host = await startLanServer({ host: '127.0.0.1', port: 0, databasePath: ':memory:' });
  let browser;
  t.after(async () => {
    await browser?.close();
    await host.close();
  });
  browser = await chromium.launch({ executablePath: process.env.SOFA_CHROMIUM_EXECUTABLE });
  const errors = [];
  const writes = [];
  async function screen(label, width, height, mobile = false) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${label}: ${response.status()} ${new URL(response.url()).pathname}`);
    });
    page.on('request', request => {
      const url = new URL(request.url());
      if (request.method() === 'POST') writes.push(url.pathname);
      if (url.pathname.startsWith('/api/') && url.search && url.search !== '?lookup=1') errors.push(`${label}: unexpected API query`);
    });
    return page;
  }

  const tv = await screen('TV', 1440, 900);
  await tv.goto(host.origin + '/#party');
  const card = tv.locator('.game-card[data-game="bethlehem-dossier"]');
  await card.click();
  await tv.getByRole('link', { name: 'Host on the TV' }).click();
  const qr = tv.getByRole('link', { name: 'Open phone link' });
  const link = new URL(await qr.getAttribute('href'));
  const code = link.searchParams.get('code');
  assert.match(code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
  const joinOrigin = await tv.locator('meta[name="sofa-join-origin"]').getAttribute('content');
  assert.equal(link.href, `${joinOrigin}/?dossier=join&code=${code}`);
  assert.equal(tv.url(), `${host.origin}/?dossier=host&code=${code}`);
  const start = tv.getByRole('button', { name: /open the dossier/i });

  async function join(name, width, height, manual = false) {
    const phone = await screen(name, width, height, true);
    if (manual) {
      await phone.goto(host.origin + '/?party=join');
      await phone.getByLabel('Room code').fill(code);
      await phone.getByRole('button', { name: 'Find party' }).tap();
      await phone.waitForURL(host.origin + link.pathname + link.search);
    } else {
      // Keep the fixture on loopback while exercising the exact QR path and code.
      await phone.goto(host.origin + link.pathname + link.search);
    }
    assert.equal(await phone.getByLabel('Case Code').inputValue(), code);
    await phone.getByLabel('Clerk Name').fill(name);
    await phone.getByRole('button', { name: /sit down/i }).tap();
    await phone.getByText('Seated at the Desk', { exact: true }).waitFor();
    await tv.getByText(name, { exact: true }).waitFor();
    return phone;
  }
  const ada = await join('Ada', 360, 800);
  assert.equal(await start.isDisabled(), true);
  const grace = await join('Grace', 320, 568, true);
  await start.click();
  for (const page of [tv, ada, grace]) {
    const plate = page.getByAltText('The Eastern Riders');
    await plate.waitFor();
    await plate.evaluate(image => image.decode());
  }
  await tv.getByRole('button', { name: /^skip$/i }).click();
  await ada.getByRole('heading', { name: /gate watch shift ledger/i }).waitFor();
  await grace.getByRole('heading', { name: /chancery wax standard/i }).waitFor();
  assert.equal(await ada.getByRole('heading', { name: /chancery wax standard/i }).count(), 0);
  assert.equal(await grace.getByRole('heading', { name: /gate watch shift ledger/i }).count(), 0);
  await ada.getByRole('button', { name: 'DISP-53', exact: true }).tap();
  await ada.getByRole('button', { name: /log dispatch.*DISP-53/i }).tap();
  await tv.getByText('Astrolabe Offset', { exact: true }).waitFor();
  await ada.getByRole('button', { name: /take desk/i }).waitFor();
  await grace.getByRole('button', { name: /take desk/i }).tap();
  await ada.getByText(/with Grace \(reading\)/i).waitFor();

  await Promise.all([tv.reload(), grace.reload()]);
  await tv.getByText('Astrolabe Offset', { exact: true }).waitFor();
  await grace.getByRole('button', { name: /set down/i }).tap();
  await ada.getByRole('button', { name: /take desk/i }).waitFor();

  // Use the actual controls for every puzzle, including the narrowest phone.
  // A long native select used to push the Log button off screen.
  const button = (page, name) => page.getByRole('button', { name });
  const skipPanel = () => button(tv, /^skip$/i).click();
  for (const [page, desk, answer] of [
    [ada, 'A', 'F-47'], [grace, 'B', 'B-31'], [ada, 'C', 'CAVE-06'], [grace, 'D', 'F-13'],
  ]) {
    await button(page, new RegExp(desk + ' Open', 'i')).tap();
    await button(page, /take desk/i).tap();
    await button(page, /set down/i).waitFor();
    await page.getByRole('combobox').selectOption(answer);
    const log = button(page, /^Log$/i);
    const bounds = await log.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width, 'Log fits beside the selector');
    await log.tap();
    if (desk !== 'D') await button(page, new RegExp(desk + ' Logged', 'i')).waitFor();
  }
  await skipPanel();
  for (const [ring, steps] of [['A', -3], ['B', 1], ['C', -4], ['D', 3]]) {
    for (let i = 0; i < Math.abs(steps); i++) {
      const old = await button(ada, /break red seal/i).innerText();
      await button(ada, (steps > 0 ? 'Increase' : 'Decrease') + ' Ring ' + ring).tap();
      await ada.getByText(old, { exact: true }).waitFor({ state: 'hidden' });
    }
  }
  await button(ada, /break red seal.*seize child/i).tap();
  await skipPanel();
  await button(grace, /II\. Route/i).tap();
  for (const node of ['N3', 'N5', 'N8', 'N9']) {
    const preview = grace.waitForResponse(response => response.request().method() === 'POST'
      && response.url().endsWith('/action'));
    await button(grace, new RegExp(node + ' ', 'i')).tap();
    assert.equal((await preview).status(), 200);
  }
  await button(grace, /send escape route/i).tap();
  await button(grace, /route locked/i).waitFor();
  await ada.getByRole('combobox').selectOption('RD-3');
  await button(ada, /amber/i).tap();
  await ada.getByPlaceholder('2 digits').fill('13');
  await button(ada, /light ridge beacon/i).tap();
  await skipPanel();
  await button(grace, /III\. Seal/i).tap();
  for (const [index, amount] of ['34', '13', '26'].entries()) {
    await grace.getByRole('spinbutton').nth(index).fill(amount);
  }
  await button(grace, /open border crossing/i).tap();
  await skipPanel();
  await button(tv, /Next \(1\//i).click();
  await button(tv, /Next \(2\//i).waitFor();
  assert.equal(writes.filter(path => path === '/api/rooms').length, 1);
  assert.equal(writes.filter(path => path === `/api/rooms/${code}/join`).length, 2);
  assert.ok(writes.every(path => path === '/api/rooms' || path === `/api/rooms/${code}/join`
    || path === `/api/rooms/${code}/action`), 'Every write must use the shared room service');
  await tv.getByRole('link', { name: /back to sofa arcade/i }).click();
  await card.waitFor();
  assert.equal(tv.url(), host.origin + '/#party');
  assert.deepEqual(errors, []);
});

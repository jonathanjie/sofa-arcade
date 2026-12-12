import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startLanServer } from '../../server/lan.mjs';

test('Bethlehem Dossier shares one TV case with two phones from the shelf through Act II and reload', { timeout: 60_000 }, async t => {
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
  const grace = await join('Grace', 390, 844, true);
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
  assert.equal(writes.filter(path => path === '/api/rooms').length, 1);
  assert.equal(writes.filter(path => path === `/api/rooms/${code}/join`).length, 2);
  assert.ok(writes.every(path => path === '/api/rooms' || path === `/api/rooms/${code}/join`
    || path === `/api/rooms/${code}/action`), 'Every write must use the shared room service');
  await tv.getByRole('link', { name: /back to sofa arcade/i }).click();
  await card.waitFor();
  assert.equal(tv.url(), host.origin + '/#party');
  assert.deepEqual(errors, []);
});

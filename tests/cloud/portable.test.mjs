import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { startWorker } from './worker.mjs';

test('the hosted portable download matches the local ZIP byte for byte', async t => {
  const { origin } = await startWorker(t);
  const file = await readFile(new URL('../../public/downloads/sofa-arcade-local.zip', import.meta.url));
  const url = origin + '/downloads/sofa-arcade-local.zip';
  const head = await fetch(url, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), String(file.length));
  assert.equal(head.body, null);
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/zip\b/);
  assert.equal(response.headers.get('content-length'), String(file.length));
  assert.ok(Buffer.from(await response.arrayBuffer()).equals(file), 'The hosted ZIP must be identical to the portable build');
});

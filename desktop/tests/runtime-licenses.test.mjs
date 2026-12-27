import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { collectLicenses } from '../scripts/licenses.mjs';

test('packaged notices share only exact texts and keep each package and author', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'arcade-licenses-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const output = path.join(root, 'out');
  const shared = 'Copyright holder A\nPermission\n';
  const packages = [];
  for (const [i, text] of [shared, shared, shared.replace('A', 'B'), shared.replaceAll('\n', '\r\n')].entries()) {
    const id = 'lib' + i;
    const dir = path.join(root, id);
    await mkdir(dir);
    await writeFile(path.join(dir, 'LICENSE'), text);
    packages.push({
      id, name: id, authors: ['Author ' + i], version: '1', license: 'MIT',
      manifest_path: path.join(dir, 'Cargo.toml'),
    });
  }
  const deps = packages.map(({ id }) => ({ pkg: id, dep_kinds: [{ kind: null }] }));
  const nodes = [{ id: 'app', deps }, ...packages.map(({ id }) => ({ id, deps: [] }))];
  const metadata = { packages, resolve: { root: 'app', nodes } };
  await collectLicenses({ metadata, output, target: 'aarch64-apple-darwin' });
  const file = await readFile(path.join(output, 'RUST-THIRD-PARTY-NOTICES.txt'), 'utf8');
  const index = JSON.parse(await readFile(path.join(output, 'RUST-LICENSE-INDEX.json')));
  assert.equal(index.packages.length, packages.length);
  const [contents, ...texts] = file.slice(0, -1).split(/\n\n--- Full text \[\d+\] ---\n/);
  const refs = Array.from(contents.matchAll(/See full text \[(\d+)\]/g), (m) => Number(m[1]));
  assert.equal(texts.length, 3);
  assert.equal(refs.length, packages.length);
  for (const [i, pkg] of packages.entries()) {
    const original = await readFile(path.join(path.dirname(pkg.manifest_path), 'LICENSE'), 'utf8');
    assert.equal(texts[refs[i] - 1], original);
    assert.ok(contents.includes(pkg.name + ' ' + pkg.version));
    assert.ok(contents.includes(pkg.authors[0]));
  }
});

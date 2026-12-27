import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { compactImage } from '../scripts/compact-dmg.mjs';

test('installers keep the original until a smaller disk image mounts with the same signed app', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sofa-dmg-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const image = path.join(dir, 'Sofa Arcade.dmg');
  const app = path.join(dir, 'Sofa Arcade.app');
  for (const fault of ['convert', 'verify', 'attach', 'codesign', 'diff', 'detach', 'larger', null]) {
    await writeFile(image, 'original');
    const calls = [];
    function execute(tool, args) {
      const command = tool.endsWith('/hdiutil') ? args[0] : path.basename(tool);
      calls.push(command);
      if (command === fault) throw new Error('simulated packaging failure');
      if (command === 'convert') writeFileSync(args.at(-1), fault === 'larger' ? 'much larger' : 'small');
      if (command === 'diff') {
        assert.equal(args.at(-2), app);
        assert.equal(path.basename(args.at(-1)), path.basename(app));
        assert.notEqual(args.at(-1), app);
      }
    }
    const build = compactImage({ image, app, execute });
    if (fault && fault !== 'larger') await assert.rejects(build, /simulated packaging failure/);
    else assert.deepEqual(await build, { before: 8, after: fault ? 8 : 5 });
    if (!fault) assert.deepEqual(calls, ['convert', 'verify', 'attach', 'codesign', 'diff', 'detach']);
    if (calls.includes('codesign')) assert.equal(calls.at(-1), 'detach', 'release even on verification failure');
    assert.equal(await readFile(image, 'utf8'), fault ? 'original' : 'small');
    assert.deepEqual(await readdir(dir), [path.basename(image)]);
  }
});

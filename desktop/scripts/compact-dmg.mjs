#!/usr/bin/env node
/** Repack only the local, unsigned disk image. Never edit the app or its updater. */
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, rmdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function run(command, args) {
  execFileSync(command, args, { stdio: ['ignore', 'inherit', 'inherit'], timeout: 180_000 });
}

// All supported versions of macOS can read ULMO. Keep Tauri's original until
// the converted volume opens and its signed contents match the built app.
export async function compactImage({ image, app, execute = run }) {
  const before = (await stat(image)).size;
  const temporary = await mkdtemp(path.join(path.dirname(image), '.compact-'));
  const output = path.join(temporary, 'compressed.dmg');
  const volume = path.join(temporary, 'volume');
  const mounted = path.join(volume, path.basename(app));
  const disk = (...args) => execute('/usr/bin/hdiutil', args);
  try {
    disk('convert', image, '-format', 'ULMO', '-o', output);
    disk('verify', output);
    const bytes = (await stat(output)).size;
    if (!bytes) throw new Error('The converted disk image is empty.');
    if (bytes >= before) return { before, after: before };
    await mkdir(volume);
    disk('attach', '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', volume, output);
    try {
      execute('/usr/bin/codesign', ['--verify', '--deep', '--strict', mounted]);
      execute('/usr/bin/diff', ['-qr', app, mounted]);
    } finally {
      disk('detach', volume);
    }
    await rename(output, image);
    return { before, after: bytes };
  } finally {
    await rm(output, { force: true });
    // Never recursively remove anything at or under the mount point.
    await rmdir(volume).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(temporary);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [target] = process.argv.slice(2);
  const arch = { 'aarch64-apple-darwin': 'aarch64', 'x86_64-apple-darwin': 'x64' }[target];
  if (process.platform !== 'darwin' || !arch) throw new Error('Use a native Mac target to compact its disk image.');
  const src = fileURLToPath(new URL('../src-tauri/', import.meta.url));
  const { productName, version } = JSON.parse(await readFile(path.join(src, 'tauri.conf.json'), 'utf8'));
  const bundle = path.join(src, 'target', target, 'release', 'bundle');
  const app = path.join(bundle, 'macos', productName + '.app');
  const image = path.join(bundle, 'dmg', productName + '_' + version + '_' + arch + '.dmg');
  if (process.env.APPLE_SIGNING_IDENTITY !== '-') {
    console.log('Keeping the original disk image outside the ad-hoc build.');
  } else {
    const { before, after } = await compactImage({ image, app });
    console.log('Disk image bytes', { before, after, saved: before - after });
  }
}

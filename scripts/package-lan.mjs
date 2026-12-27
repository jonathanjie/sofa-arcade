#!/usr/bin/env node
/** Reproducible, dependency-free local-play ZIP. Only named runtime files enter it. */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runtimeFiles } from './runtime-files.mjs';
import { zip } from './zip.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const prefix = 'sofa-arcade-local/';
const output = path.join(root, 'public/downloads/sofa-arcade-local.zip');
const runtime = await runtimeFiles(root);

const readme = `SOFA ARCADE — LOCAL PLAY

One Mac and one TV. Party games support up to sixteen phones. Keep the devices on the same home Wi-Fi.

1. Install Node.js 22.13 or newer if needed: https://nodejs.org/
2. Open start-sofa.command, or open Terminal in this folder and run:

   bash start-sofa.command

3. Open the local address printed in Terminal on your Mac.
4. Choose an available game, then Host on the TV.
5. Scan the room QR with each phone. Cast the Mac browser to your TV.

Keep Terminal open while playing. Press Control+C to stop.
No npm install, build, account, or internet connection is needed during play.

If you prefer to start it directly:
   node scripts/lan-server.mjs

Two-seat rooms last 24 hours. Party rooms last 12 hours. Keep .sofa-lan/rooms.sqlite to resume.
The Bethlehem Dossier, Nobody Got Past Us and Void Deck Cats resume where you stopped.
Short arcade games return to the lobby. Use End party on the TV to close the room.
Local rooms are separate from the public website's rooms.
See docs/LAN.md for connection help and technical details.

Artwork and music were created for Jon, Lydia, and Lala.
The QR-code library's MIT license is in public/assets/qrcode-LICENSE.txt.
`;

const files = await Promise.all(runtime.map(async name => ({
  name: prefix + name,
  data: await readFile(path.join(root, name)),
  mode: name === 'start-sofa.command' ? 0o100755 : 0o100644,
})));
files.push({ name: prefix + 'README.txt', data: Buffer.from(readme), mode: 0o100644 });
// The archive can be audited after extraction without Git or a build tool.
const artifactManifest = {
  schemaVersion: 1,
  artifact: 'sofa-arcade-local',
  requires: { node: '>=22.13.0' },
  files: files.map(file => ({
    path: file.name.slice(prefix.length),
    bytes: file.data.length,
    mode: (file.mode & 0o777).toString(8),
    sha256: createHash('sha256').update(file.data).digest('hex'),
  })).sort((a, b) => a.path.localeCompare(b.path, 'en')),
};
files.push({ name: prefix + 'artifact-manifest.json', data: Buffer.from(JSON.stringify(artifactManifest, null, 2) + '\n'), mode: 0o100644 });
files.sort((left, right) => left.name.localeCompare(right.name, 'en'));
const directories = new Set([prefix]);
for (const file of files) {
  const parts = file.name.split('/');
  for (let index = 1; index < parts.length; index++) directories.add(parts.slice(0, index).join('/') + '/');
}
const entries = [...directories].sort().map(name => ({ name, data: Buffer.alloc(0), mode: 0o40755, directory: true })).concat(files);

const archive = zip(entries);
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, archive);
console.log(JSON.stringify({ archive: output, files: files.length, bytes: archive.length, sha256: createHash('sha256').update(archive).digest('hex') }));

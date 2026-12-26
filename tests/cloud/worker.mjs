import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { unstable_getMiniflareWorkerOptions } from 'wrangler';

const configPath = fileURLToPath(new URL('../../dist/server/wrangler.json', import.meta.url));
const migrations = new URL('../../drizzle/', import.meta.url);

export async function startWorker(t) {
  const { main, workerOptions } = unstable_getMiniflareWorkerOptions(configPath);
  const modulesRoot = path.dirname(main);
  const files = await readdir(modulesRoot, { recursive: true });
  // The built server loads route chunks dynamically. Register the entry first.
  const modules = [{ type: 'ESModule', path: main }];
  for (const name of files) {
    const file = path.resolve(modulesRoot, name);
    if (name.endsWith('.js') && file !== main) modules.push({ type: 'ESModule', path: file });
  }
  const runtime = new Miniflare({
    ...workerOptions, modulesRoot, modules, host: '127.0.0.1', port: 0, cf: false,
  });
  t.after(() => runtime.dispose());
  const db = await runtime.getD1Database('DB');
  for (const file of (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort()) {
    const sql = await readFile(new URL(file, migrations), 'utf8');
    const statements = sql.split('--> statement-breakpoint').map(statement => db.prepare(statement.trim()));
    await db.batch(statements);
  }
  return { origin: (await runtime.ready).origin };
}

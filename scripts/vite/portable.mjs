/** Keep the local ZIP intact. Cloudflare serves at most 25 MiB per static asset. */
import { createHash } from 'node:crypto';

export const archiveName = 'downloads/sofa-arcade-local.zip';
export const assetLimit = 25 * 1024 * 1024;
const chunkSize = 16 * 1024 * 1024;

/** The part names change together when any byte changes. A small ZIP stays a static file. */
export function archiveParts(bytes) {
  if (bytes.length <= assetLimit) return [];
  const id = createHash('sha256').update(bytes).digest('hex').slice(0, 20);
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const data = bytes.subarray(offset, offset + chunkSize);
    parts.push({ name: `${archiveName}.${id}.${parts.length}.bin`, data });
  }
  return parts;
}

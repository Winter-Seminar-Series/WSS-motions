import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const IMAGE = /^https?:\/\/[^\s]+\.(?:webp|png|jpe?g|svg|gif|avif)(?:\?[^\s]*)?$/i;

/**
 * Downloads every remote image in `content` into public/cache/ and returns a copy whose URLs point there
 * (paths under public/, which the components load with staticFile). Remotion then reads each image from disk
 * instead of fetching it over the network in every render worker. A file is keyed by its URL without the query,
 * so signed URLs that change between runs reuse the same download.
 */
export async function cacheImages(content, root) {
  const dir = join(root, 'public', 'cache');
  mkdirSync(dir, { recursive: true });
  const urls = new Set();
  JSON.stringify(content, (_, v) => (typeof v === 'string' && IMAGE.test(v) && urls.add(v), v));

  const local = new Map();
  const queue = [...urls];
  let fetched = 0;
  async function worker() {
    for (let url; (url = queue.shift()); ) {
      const bare = url.split('?')[0];
      const name = createHash('sha1').update(bare).digest('hex').slice(0, 16) + extname(new URL(bare).pathname).toLowerCase();
      const file = join(dir, name);
      if (!existsSync(file)) {
        const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
        if (!response.ok) throw new Error(`Could not cache ${bare}: HTTP ${response.status}`);
        writeFileSync(`${file}.tmp`, Buffer.from(await response.arrayBuffer()));
        renameSync(`${file}.tmp`, file);
        fetched++;
      }
      local.set(url, `cache/${name}`);
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`Images: ${urls.size} cached locally (${fetched} downloaded)`);
  return JSON.parse(JSON.stringify(content, (_, v) => (typeof v === 'string' && local.has(v) ? local.get(v) : v)));
}

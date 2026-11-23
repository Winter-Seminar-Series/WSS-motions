import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The archive's signed image URLs can exceed Windows' process argument limit.
export async function withRemotionInput(content, run) {
  const directory = await mkdtemp(join(tmpdir(), 'wss-remotion-'));
  const file = join(directory, 'props.json');
  try {
    await writeFile(file, JSON.stringify(content));
    return await run(file);
  } finally {
    await unlink(file).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    await rmdir(directory);
  }
}

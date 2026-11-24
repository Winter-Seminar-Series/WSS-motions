#!/usr/bin/env node
/**
 * Renders the templates to out/: one MP4 per template and format, plus a JPEG cover from the frame where the
 * template's title is fully on screen.
 *
 *   node scripts/render.mjs              every template, both formats
 *   node scripts/render.mjs Speaker      one template (Speakers | Speaker | Poster | Discount)
 *   node scripts/render.mjs Poster-Post  one composition
 *   node scripts/render.mjs PosterReveal the poster coming together, at the poster's own size
 *
 * H.264 + AAC, yuv420p and faststart: what Instagram and Telegram take without re-encoding the picture badly.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withRemotionInput } from './remotion-input.mjs';
import { loadWssContent } from './wss-api.mjs';
import sources from '../data/sources.json' with { type: 'json' };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = { Speakers: 105, Speaker: 100, Poster: 105, Discount: 230, PosterReveal: 337 }; // cover frame of each
const FORMATS = ['Story', 'Post'];
/** Templates rendered at one fixed size (the poster's own shape) rather than in both formats. */
const SINGLE = new Set(['PosterReveal']);
const kebab = (name) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

const filter = process.argv[2];
const ids = Object.keys(TEMPLATES)
  .flatMap((t) => (SINGLE.has(t) ? [t] : FORMATS.map((f) => `${t}-${f}`)))
  .filter((id) => !filter || id === filter || id.startsWith(`${filter}-`));

if (ids.length === 0) {
  console.error(`No composition matches "${filter}". Templates: ${Object.keys(TEMPLATES).join(', ')}`);
  process.exit(1);
}

for (const template of new Set(ids.map((id) => id.split('-')[0]))) {
  const music = join(ROOT, 'public', 'music', `${kebab(template)}.wav`);
  if (!existsSync(music)) console.warn(`! public/music/${kebab(template)}.wav is missing: run npm run music first`);
}

const remotion = join(ROOT, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
let content;
try {
  content = await loadWssContent(sources);
} catch (error) {
  console.error(`Could not load WSS API content: ${error.message}`);
  process.exit(1);
}
mkdirSync(join(ROOT, 'out'), { recursive: true });

process.exitCode = await withRemotionInput(content, (props) => {
  function run(args) {
    const result = spawnSync(process.execPath, [remotion, ...args, '--props', props], { cwd: ROOT, stdio: 'inherit' });
    if (result.error) console.error(result.error.message);
    return result.status ?? 1;
  }

  for (const id of ids) {
    const name = id.toLowerCase();
    console.log(`\n▶ ${id}`);
    const renderStatus = run([
      'render', id, `out/${name}.mp4`,
      '--codec=h264', '--crf=17', '--pixel-format=yuv420p',
      '--audio-codec=aac', '--audio-bitrate=320k',
    ]);
    if (renderStatus !== 0) return renderStatus;
    const coverStatus = run(['still', id, `out/${name}-cover.jpg`, `--frame=${TEMPLATES[id.split('-')[0]]}`, '--image-format=jpeg', '--jpeg-quality=92']);
    if (coverStatus !== 0) return coverStatus;
  }
  console.log(`\nDone: ${ids.map((id) => `out/${id.toLowerCase()}.mp4`).join(', ')}`);
  return 0;
});

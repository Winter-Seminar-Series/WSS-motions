#!/usr/bin/env node
/**
 * Renders the templates to out/: one MP4 per template and format, plus a JPEG cover from the frame where the
 * template's title is fully on screen.
 *
 *   node scripts/render.mjs              every template, both formats
 *   node scripts/render.mjs Speaker      one template (Speakers | Speaker | Poster | Discount); Speaker renders every featured speaker
 *   node scripts/render.mjs Speaker-karl-friston   one featured speaker, both formats
 *   node scripts/render.mjs Roundtable-ai-revolution   one round table: the whole panel and every panelist
 *   node scripts/render.mjs Poster-Post  one composition
 *   node scripts/render.mjs PosterReveal the posters coming together, at the poster's own size (discount and Telegram channel)
 *   node scripts/render.mjs PosterReveal-Channel   the Telegram channel poster only (and its story)
 *   node scripts/render.mjs PosterReveal-Channel-Story   the channel poster as a registration story (1080×1920)
 *
 * H.264 + AAC, yuv420p and faststart: what Instagram and Telegram take without re-encoding the picture badly.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withRemotionInput } from './remotion-input.mjs';
import { loadWssContent } from './wss-api.mjs';
import sources from '../data/sources.json' with { type: 'json' };
import roles from '../data/roles.json' with { type: 'json' };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = { Speakers: 105, Speaker: 100, Roundtable: 100, Poster: 105, Discount: 230, PosterReveal: 337 }; // cover frame of each
const FORMATS = ['Story', 'Post'];
/** Templates rendered at one fixed size (the poster's own shape) rather than in both formats. */
const SINGLE = new Set(['PosterReveal']);
/** The channel poster's registration story: its own soundtrack, its cover the finished poster at its end. */
const STORY = 'PosterReveal-Channel-Story';
const kebab = (name) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

const args = process.argv.slice(2);
const hd = args.includes('--720p'); // 720p: 2/3 of the 1080-wide compositions, files get a -720p suffix
const filter = args.find((a) => !a.startsWith('--'));
const remotion = join(ROOT, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
let content;
try {
  content = await loadWssContent(sources, { roles });
} catch (error) {
  console.error(`Could not load WSS API content: ${error.message}`);
  process.exit(1);
}
// Speaker has one pair per featured speaker (data/sources.json → featured), named Speaker-<slug>-<format>.
// Roundtable has, per table, a whole-panel pair (Roundtable-<slug>) and one per panelist (Roundtable-<slug>-<panelist>).
const compositions = (t) =>
  t === 'Speaker' ? content.featured.map((f) => `Speaker-${f.slug}`)
    : t === 'Roundtable' ? content.roundTables.flatMap((r) => [`Roundtable-${r.slug}`, ...r.panelists.map((p) => `Roundtable-${r.slug}-${p.slug}`)])
      : t === 'PosterReveal' ? ['PosterReveal', 'PosterReveal-Channel', 'PosterReveal-Channel-Story'] // discount poster, channel poster, its story
        : [t];
const ids = Object.keys(TEMPLATES)
  .flatMap((t) => compositions(t).flatMap((c) => (SINGLE.has(t) ? [c] : FORMATS.map((f) => `${c}-${f}`))))
  .filter((id) => !filter || id === filter || id.startsWith(`${filter}-`));

if (ids.length === 0) {
  console.error(`No composition matches "${filter}". Templates: ${Object.keys(TEMPLATES).join(', ')}; speakers: ${content.featured.map((f) => `Speaker-${f.slug}`).join(', ')}`);
  process.exit(1);
}

// Speakers with their own durations have their own soundtrack (music/speaker.py).
const trackOf = (id) => {
  const f = id.startsWith('Speaker-') && content.featured.find((s) => id.startsWith(`Speaker-${s.slug}-`));
  if (id === STORY) return 'poster-story';
  return f?.durations ? `speaker-${f.slug}` : kebab(id.split('-')[0]);
};
for (const track of new Set(ids.map(trackOf))) {
  if (!existsSync(join(ROOT, 'public', 'music', `${track}.wav`))) console.warn(`! public/music/${track}.wav is missing: run npm run music first`);
}

mkdirSync(join(ROOT, 'out'), { recursive: true });

process.exitCode = await withRemotionInput(content, (props) => {
  function run(args) {
    const result = spawnSync(process.execPath, [remotion, ...args, '--props', props], { cwd: ROOT, stdio: 'inherit' });
    if (result.error) console.error(result.error.message);
    return result.status ?? 1;
  }

  for (const id of ids) {
    const name = id.toLowerCase() + (hd ? '-720p' : '');
    console.log(`\n▶ ${id}`);
    const target = `out/${name}.mp4`;
    const full = hd ? `out/${name}.full.tmp.mp4` : target;
    rmSync(join(ROOT, target), { force: true }); // never leave a stale file that looks like a fresh render
    const renderStatus = run([
      'render', id, full,
      '--codec=h264', '--crf=17', '--pixel-format=yuv420p',
      '--audio-codec=aac', '--audio-bitrate=320k',
    ]);
    if (renderStatus !== 0) return renderStatus;
    if (hd) {
      // Remotion's --scale gives fractional heights (1920 * 2/3), so render full size and downscale to exactly 720 wide.
      const scaled = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', full, '-vf', 'scale=720:-2:flags=lanczos', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', target], { cwd: ROOT, stdio: 'inherit' });
      rmSync(join(ROOT, full), { force: true });
      if (scaled.status !== 0) { console.error('ffmpeg could not scale the render to 720p'); return scaled.status ?? 1; }
    }
    const coverStatus = run(['still', id, `out/${name}-cover.jpg`, `--frame=${id === STORY ? 1192 : TEMPLATES[id.split('-')[0]]}`, '--image-format=jpeg', '--jpeg-quality=92']);
    if (coverStatus !== 0) return coverStatus;
  }
  console.log(`\nDone: ${ids.map((id) => `out/${id.toLowerCase()}${hd ? '-720p' : ''}.mp4`).join(', ')}`);
  return 0;
});

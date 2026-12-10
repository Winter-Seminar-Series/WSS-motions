#!/usr/bin/env node
/**
 * Renders the templates to out/: one MP4 per template and format, plus a JPEG cover from the frame where the
 * template's title is fully on screen.
 *
 *   node scripts/render.mjs              every template, both formats
 *   node scripts/render.mjs Speaker      one template (Speakers | Speaker | Poster | Discount); Speaker renders every featured speaker
 *   node scripts/render.mjs Speaker-karl-friston   one featured speaker, both formats
 *   node scripts/render.mjs Roundtable-ai-revolution   one round table: the whole panel and every panelist
 *                                     (a panelist's file is roundtable-<panelist>-<format>.mp4, without the table)
 *   node scripts/render.mjs Poster-Post  one composition
 *   --cpu                                software rendering, no GPU (if the GPU path misbehaves)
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
import { cpus } from 'node:os';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { loadWssContent } from './wss-api.mjs';
import { cacheImages } from './image-cache.mjs';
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
// GPU by default: Chrome draws through ANGLE (the GPU on Windows, Metal on macOS), and the encoder uses the hardware
// one where Remotion has it (falls back to software otherwise). --cpu renders the old software way.
const cpuOnly = args.includes('--cpu');
const chromiumOptions = cpuOnly ? {} : { gl: 'angle' };
const hardwareAcceleration = cpuOnly ? 'disable' : 'if-possible';
const filter = args.find((a) => !a.startsWith('--'));
let content;
try {
  content = await loadWssContent(sources, { roles });
} catch (error) {
  console.error(`Could not load WSS API content: ${error.message}`);
  process.exit(1);
}
// Remote images go to public/cache/ first, so render workers read them from disk instead of the network.
try {
  content = await cacheImages(content, ROOT);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
// Speaker has one pair per featured speaker (data/sources.json → featured), named Speaker-<slug>-<format>.
// Roundtable has, per table, a whole-panel pair (Roundtable-<slug>) and one per panelist (Roundtable-<slug>-<panelist>).
const compositions = (t) =>
  t === 'Speaker' ? content.featured.map((f) => `Speaker-${f.slug}`)
    : t === 'Roundtable' ? content.roundTables.flatMap((r) => [`Roundtable-${r.slug}`, ...r.panelists.filter((p) => !p.unannounced).map((p) => `Roundtable-${r.slug}-${p.slug}`)])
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
  const table = id.startsWith('Roundtable-') && content.roundTables.find((r) => id.startsWith(`Roundtable-${r.slug}-`));
  if (table) {
    const panelist = table.panelists.some((p) => id.startsWith(`Roundtable-${table.slug}-${p.slug}-`));
    return `roundtable${table.durations ? `-${table.slug}` : ''}${panelist ? '-panelist' : ''}`;
  }
  return f?.durations ? `speaker-${f.slug}` : kebab(id.split('-')[0]);
};
for (const track of new Set(ids.map(trackOf))) {
  if (!existsSync(join(ROOT, 'public', 'music', `${track}.wav`))) console.warn(`! public/music/${track}.wav is missing: run npm run music first`);
}

// A panelist's video is named for the panelist alone, without the round table: roundtable-<panelist>-<format>.
const fileName = (id) => {
  const table = id.startsWith('Roundtable-') && content.roundTables.find((r) => r.panelists.some((p) => !p.unannounced && id.startsWith(`Roundtable-${r.slug}-${p.slug}-`)));
  return (table ? id.replace(`Roundtable-${table.slug}-`, 'Roundtable-') : id).toLowerCase();
};

mkdirSync(join(ROOT, 'out'), { recursive: true });

// One webpack bundle (cached in node_modules/.cache between runs) and one Chrome for the whole run, instead of
// a CLI process per video and cover that rebundled and relaunched Chrome each time. Videos render PARALLEL at a
// time (Story and Post side by side), the CPU's render workers split between them.
const PARALLEL = 2;
const concurrency = Math.max(1, Math.floor(Math.min(16, cpus().length) / Math.min(PARALLEL, ids.length)));
const t0 = Date.now();
console.log('Bundling…');
const serveUrl = await bundle({ entryPoint: join(ROOT, 'src', 'index.ts'), enableCaching: true });
const browser = await openBrowser('chrome', { chromiumOptions });
const inputProps = content;

async function renderOne(id) {
  const name = fileName(id) + (hd ? '-720p' : '');
  const target = join(ROOT, 'out', `${name}.mp4`);
  const full = hd ? join(ROOT, 'out', `${name}.full.tmp.mp4`) : target;
  rmSync(target, { force: true }); // never leave a stale file that looks like a fresh render
  const composition = await selectComposition({ serveUrl, id, inputProps, puppeteerInstance: browser });
  let shown = -1;
  await renderMedia({
    serveUrl, composition, inputProps, puppeteerInstance: browser, outputLocation: full, concurrency,
    codec: 'h264', crf: 17, hardwareAcceleration, chromiumOptions, pixelFormat: 'yuv420p', audioCodec: 'aac', audioBitrate: '320k',
    imageFormat: 'jpeg', jpegQuality: 95, overwrite: true,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct > shown) { shown = pct; console.log(`  ${id}: ${pct}%`); }
    },
  });
  if (hd) {
    // Remotion's scale gives fractional heights (1920 * 2/3), so render full size and downscale to exactly 720 wide.
    const scaled = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', full, '-vf', 'scale=720:-2:flags=lanczos', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', target], { cwd: ROOT, stdio: 'inherit' });
    rmSync(full, { force: true });
    if (scaled.status !== 0) throw new Error('ffmpeg could not scale the render to 720p');
  }
  await renderStill({
    serveUrl, composition, chromiumOptions, inputProps, puppeteerInstance: browser, output: join(ROOT, 'out', `${name}-cover.jpg`),
    frame: id === STORY ? 1192 : TEMPLATES[id.split('-')[0]], imageFormat: 'jpeg', jpegQuality: 92, overwrite: true,
  });
  console.log(`✔ ${id}`);
}

try {
  const queue = [...ids];
  await Promise.all(Array.from({ length: Math.min(PARALLEL, ids.length) }, async () => {
    while (queue.length) await renderOne(queue.shift());
  }));
  console.log(`\nDone in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${ids.map((id) => `out/${fileName(id)}${hd ? '-720p' : ''}.mp4`).join(', ')}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await browser.close({ silent: true });
}

#!/usr/bin/env node
/**
 * Renders the YouTube intro on its own: no API content, no network.
 *
 *   npm run render:youtube-intro            out/WSS11-YouTube-Intro.mp4, -Silent.mp4, -Final.png, -ContactSheet.png
 *   npm run render:youtube-intro-bright     the bright version, the same four files as WSS11-YouTube-Intro-Bright*
 *   npm run render:youtube-intro-modern     Contour, Slices and Flight, four files each, in out/WSS11-YouTube-Intro-Modern/
 *   npm run render:youtube-intro -- --contour | --slices | --flight    one of them
 *   npm run render:youtube-intro -- video   the two videos only; `stills` for the lockup and contact sheet only
 *   npm run render:youtube-intro -- --cpu   software drawing, if the GPU path misbehaves
 *
 * H.264 High, BT.709, yuv420p, AAC 48 kHz. x264 on the CPU rather than the hardware encoder of scripts/render.mjs: the
 * long dark gradients need it. The silent cut is the same picture stream with the sound left out.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import timing from '../data/templates/youtube-intro.json' with { type: 'json' };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Each version has its own composition and files; rendering one never touches the other's.
const SHEET_ID = 'WSS11-YouTube-Intro-ContactSheet';
const flag = (name) => process.argv.includes(`--${name}`);
const modern = ['Contour', 'Slices', 'Flight'].filter((name) => flag('modern') || flag(name.toLowerCase()));
const versions = modern.length
  ? modern.map((version) => ({ ID: `WSS11-YouTube-Intro-${version}`, dir: 'out/WSS11-YouTube-Intro-Modern', inputProps: { version, music: `music/youtube-intro-${version.toLowerCase()}.wav` } }))
  : [{ ID: flag('bright') ? 'WSS11-YouTube-Intro-Bright' : 'WSS11-YouTube-Intro', dir: 'out', inputProps: { music: 'music/youtube-intro.wav', look: flag('bright') ? 'bright' : 'dusk' } }];
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const parts = asked.length ? asked : ['video', 'stills'];

for (const { dir, inputProps: { music } } of versions) {
  if (!existsSync(join(ROOT, 'public', music))) {
    console.error(`public/${music} is missing: run npm run music:youtube-intro first`);
    process.exit(1);
  }
  mkdirSync(join(ROOT, dir), { recursive: true });
}

// An installed Chrome saves Remotion its browser download; without one Remotion fetches its own.
const installed = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((path) => existsSync(path));
const chromiumOptions = process.argv.includes('--cpu') ? {} : { gl: 'angle' };
const engine = { chromiumOptions, ...(installed ? { browserExecutable: installed, chromeMode: 'chrome-for-testing' } : {}) };

/** The ffmpeg that ships with Remotion. */
const ffmpeg = (...args) => {
  const run = spawnSync(process.execPath, [join(ROOT, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'), 'ffmpeg', '-v', 'error', '-y', ...args], { cwd: ROOT, stdio: 'inherit' });
  if (run.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
};

const { durationInFrames, fps } = timing.video;
/** Sixteen moments: the beats, and even steps between them. */
const SHEET = modern.length ? [0, 15, 30, 45, 55, 62, 70, 80, 90, 98, 106, 116, 123, 131, 145, durationInFrames - 1] : [0, 24, 44, 60, 74, 88, 96, 104, 112, 120, 128, 135, 141, 147, 156, durationInFrames - 1];

const t0 = Date.now();
const lap = (what) => console.log(`${what} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
// Several processes may render at once; each bundles for itself.
const serveUrl = await bundle({ entryPoint: join(ROOT, 'src', 'index.ts'), enableCaching: true });
const browser = await openBrowser('chrome', engine);
try {
 for (const { ID, dir, inputProps } of versions) {
  const out = (suffix) => join(ROOT, dir, `${ID}${suffix}`);
  const common = { serveUrl, inputProps, puppeteerInstance: browser, ...engine };
  const composition = await selectComposition({ ...common, id: ID });

  if (parts.includes('video')) {
    await renderMedia({
      ...common, composition, outputLocation: out('.mp4'), overwrite: true, concurrency: Math.min(8, Math.max(1, cpus().length - 2)),
      codec: 'h264', crf: 13, x264Preset: 'slow', pixelFormat: 'yuv420p', colorSpace: 'bt709', hardwareAcceleration: 'disable',
      imageFormat: 'png', audioCodec: 'aac', audioBitrate: '320k',
    });
    lap('✔ video');
    ffmpeg('-i', out('.mp4'), '-map', '0:v', '-c', 'copy', '-movflags', '+faststart', out('-Silent.mp4'));
    lap('✔ silent video');
  }
  if (parts.includes('stills')) {
    // The lockup at twice the size (3840 × 2160): type and mark are vector.
    await renderStill({ ...common, composition, frame: durationInFrames - 1, output: out('-Final.png'), scale: 2, overwrite: true });
    lap('✔ lockup');
    const shots = [];
    const queue = SHEET.map((frame, index) => ({ frame, index }));
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const { frame, index } = queue.shift();
        const { buffer } = await renderStill({ ...common, composition, frame, scale: 0.5, imageFormat: 'jpeg', jpegQuality: 95, output: null });
        shots[index] = { src: `data:image/jpeg;base64,${buffer.toString('base64')}`, label: `${(frame / fps).toFixed(2)}s  ·  ${frame}` };
      }
    }));
    const sheet = { ...common, inputProps: { shots } };
    await renderStill({ ...sheet, composition: await selectComposition({ ...sheet, id: SHEET_ID }), output: out('-ContactSheet.png'), overwrite: true });
    lap('✔ contact sheet');
  }
 }
} finally {
  await browser.close({ silent: true });
}

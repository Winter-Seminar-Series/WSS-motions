#!/usr/bin/env node
/**
 * Splits the event poster (Figma export) into the layers the PosterReveal template animates, under
 * public/poster-reveal/: the two raster plates (sky, mountain cut-out) as PNG and every other group as a full-canvas
 * SVG in the poster's own 2187×3094 coordinates, so stacking them back up gives the poster exactly.
 *
 *   node scripts/poster-layers.mjs [path/to/poster.svg]     (default: ../../../poster.svg, the main checkout)
 *
 * Layers are cut by the poster's element order. Re-run after re-exporting the poster; if the export's structure
 * changed, the anchors below fail loudly instead of cutting in the wrong place.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(process.argv[2] ?? join(ROOT, '..', '..', '..', 'poster.svg'));
const out = join(ROOT, 'public', 'poster-reveal');
mkdirSync(out, { recursive: true });

const svg = readFileSync(src, 'utf8');
const lines = svg.split(/\r?\n/);
const defsAt = lines.findIndex((l) => l.startsWith('<defs>'));
const defsEnd = lines.findIndex((l) => l.startsWith('</defs>'));
const body = lines.slice(0, defsAt);
const defs = lines.slice(defsAt + 1, defsEnd);

/** Index of the first body line matching `re` (after `from`); throws when the export changed shape. */
const at = (re, from = 0) => {
  const i = body.findIndex((l, j) => j >= from && re.test(l));
  if (i < 0) throw new Error(`poster.svg: no line matches ${re}`);
  return i;
};

// --- Raster plates -----------------------------------------------------------------------------------------------
for (const [id, name] of [['image0', 'sky'], ['image1', 'mountain']]) {
  const line = defs.find((l) => l.includes(`id="${id}_`));
  const b64 = line?.match(/base64,([^"]+)/)?.[1];
  if (!b64) throw new Error(`poster.svg: ${id} not found`);
  writeFileSync(join(out, `${name}.png`), Buffer.from(b64, 'base64'));
}

// --- Vector layers ------------------------------------------------------------------------------------------------
const sky = at(/fill="url\(#pattern0_/);
const markEnd = at(/^<\/g>/, sky);
const plate = at(/fill="url\(#pattern1_/);
const panel = at(/^<foreignObject/);
const mainPill = at(/^<rect x="417" y="2212"/);
const datePill = at(/^<rect x="1170.6" y="2478"/);
const modePill = at(/^<use xlink:href="#stroke3_/);
const register = modePill + 6; // the cream url pill, then its "wss-sharif.com" and "Register & More Info"
const shade = at(/fill="url\(#paint1_radial_/);
const titleGroup = at(/filter="url\(#filter4_d_/);
const th = at(/^<use xlink:href="#stroke11_/);
const vignettes = at(/filter="url\(#filter5_f_/);
const footer = at(/^<mask id="mask0_/);
const footerEnd = at(/^<\/g>$/, at(/clip-path="url\(#clip8_/) + 1); // closes clip8
const header = at(/filter="url\(#filter7_f_/);
if (!(sky < markEnd && markEnd < plate && plate < panel && panel < mainPill && mainPill < datePill && datePill < modePill && modePill < shade && shade < titleGroup && titleGroup < th && th < vignettes && vignettes < footer && footer < header)) {
  throw new Error('poster.svg: layers are not in the expected order');
}

const slice = (a, b) => body.slice(a, b).join('\n');
// The title group's lines, one per word: <use> fill, its outline mask, then the outline path.
const titleLines = (word) => {
  const i = at(new RegExp(`^<use xlink:href="#${word}_`), titleGroup);
  return slice(i, i + 6);
};
const filterOpen = body[titleGroup];

const smallDefs = defs.filter((l) => !/^<style>|id="image[0-4]_/.test(l)).join('\n');
const font = defs.find((l) => l.startsWith('<style>')) ?? '';
const footerImages = defs.filter((l) => /id="image[2-4]_/.test(l)).join('\n');
const open = lines[0];

const layer = (name, content, { withFont = false, withImages = false } = {}) => {
  const doc = [
    open,
    `<g clip-path="url(#clip0_2827_5489)">`,
    content,
    `</g>`,
    `<defs>`,
    withFont ? font : '',
    smallDefs,
    withImages ? footerImages : '',
    `</defs>`,
    `</svg>`,
  ].join('\n');
  writeFileSync(join(out, `${name}.svg`), doc);
};

layer('panel', slice(panel, panel + 1).replace(/^<foreignObject[^]*?<\/foreignObject>/, ''));
layer('shade', slice(shade, shade + 1));
layer('title-th', slice(th, vignettes));
layer('title-winter', `${filterOpen}\n${titleLines('stroke9')}\n</g>`);
layer('title-seminar', `${filterOpen}\n${titleLines('stroke7')}\n</g>`);
layer('title-series', `${filterOpen}\n${titleLines('stroke5')}\n</g>`);
layer('pill-discount', slice(mainPill, mainPill + 2)); // the pill alone; its two lines are set live in the video
layer('pill-date', slice(datePill, modePill));
layer('pill-mode', slice(modePill, register));
layer('register', slice(register, shade));
layer('vignettes', slice(vignettes, footer) + '\n' + slice(header, header + 3));
layer('footer', slice(footer, footerEnd + 2), { withImages: true }); // + the </g> that closes clip3
layer('header', slice(header + 3, at(/^<\/g>$/, header + 3)), { withFont: true });

// The W's paths (drawn live, like the other templates) and the pill's text, so the video sets exactly the poster's words.
const text = body.slice(mainPill + 2, datePill).filter((l) => l.startsWith('<text'));
const words = text.map((l) => l.replace(/^.*?>|<\/text>$/g, ''));
const mark = body.slice(sky + 2, markEnd).map((l) => l.match(/ d="([^"]+)"/)[1]);
writeFileSync(join(out, 'layout.json'), JSON.stringify({ mark, discount: text.map((l, i) => ({
  text: words[i],
  x: +l.match(/ x="([\d.]+)"/)[1],
  y: +l.match(/ y="([\d.]+)"/)[1],
  weight: +l.match(/font-weight="(\d+)"/)[1],
  size: +l.match(/font-size="([\d.]+)"/)[1],
})) }, null, 2) + '\n');

console.log(`poster layers -> ${out}`);

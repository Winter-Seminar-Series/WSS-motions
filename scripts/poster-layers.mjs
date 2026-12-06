#!/usr/bin/env node
/**
 * Splits an event poster (Figma export) into the layers the PosterReveal template animates, under public/<out>/:
 * the two raster plates (sky, mountain cut-out) as PNG and every other group as a full-canvas SVG in the poster's
 * own coordinates, so stacking them back up gives the poster exactly.
 *
 *   node scripts/poster-layers.mjs [path/to/poster.svg] [out]
 *     default: references/poster.svg of the main checkout -> public/poster-reveal (the discount poster)
 *   npm run poster:layers:channel   the Telegram channel poster -> public/poster-channel
 *
 * The main pill holds either live text (the discount poster: its two <text> lines go to layout.json and the code is
 * typed in the video) or outlined text (the channel poster's theme: one `pill-text` layer, its two lines' boxes in
 * layout.json so the video can write them on).
 *
 * Layers are cut by the poster's element order. Re-run after re-exporting the poster; if the export's structure
 * changed, the anchors below fail loudly instead of cutting in the wrong place.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(process.argv[2] ?? join(ROOT, '..', '..', '..', 'references', 'poster.svg'));
const out = join(ROOT, 'public', process.argv[3] ?? 'poster-reveal');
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
  if (i < 0) throw new Error(`${src}: no line matches ${re}`);
  return i;
};

// --- Raster plates -----------------------------------------------------------------------------------------------
for (const [id, name] of [['image0', 'sky'], ['image1', 'mountain']]) {
  const line = defs.find((l) => l.includes(`id="${id}_`));
  const b64 = line?.match(/base64,([^"]+)/)?.[1];
  if (!b64) throw new Error(`${src}: ${id} not found`);
  writeFileSync(join(out, `${name}.png`), Buffer.from(b64, 'base64'));
}

// --- Vector layers ------------------------------------------------------------------------------------------------
const sky = at(/fill="url\(#pattern0_/);
const markEnd = at(/^<\/g>/, sky);
const plate = at(/fill="url\(#pattern1_/);
const panel = at(/^<foreignObject/);
const mainPill = at(/^<rect x="417" y="2212"/);
const datePill = at(/^<rect x="1170.6" y="2478"/);
const modePill = at(/^<use xlink:href="#stroke\d+_/, datePill); // the mode pill's outline, after the date pill's text
const register = modePill + 6; // the cream url pill, then its "wss-sharif.com" and "Register & More Info"
const shade = at(/fill="url\(#paint1_radial_/);
const titleGroup = at(/filter="url\(#filter4_d_/);
const titleEnd = at(/^<\/g>$/, titleGroup);
const th = at(/^<use xlink:href="#stroke\d+_/, titleEnd);
const vignettes = at(/filter="url\(#filter5_f_/);
const footer = at(/^<mask id="mask0_/);
const footerEnd = at(/^<\/g>$/, at(/clip-path="url\(#clip8_/) + 1); // closes clip8
const header = at(/filter="url\(#filter7_f_/);
if (!(sky < markEnd && markEnd < plate && plate < panel && panel < mainPill && mainPill < datePill && datePill < modePill && modePill < shade && shade < titleGroup && titleGroup < th && th < vignettes && vignettes < footer && footer < header)) {
  throw new Error(`${src}: layers are not in the expected order`);
}

const slice = (a, b) => body.slice(a, b).join('\n');
// The title group's lines, one per word, in the export's order (Series, Seminar, Winter): <use> fill, its outline
// mask, then the outline path.
const titleUses = body.map((l, i) => i).filter((i) => i > titleGroup && i < titleEnd && /^<use .* fill=/.test(body[i])); // not the masks' own <use>
if (titleUses.length !== 3) throw new Error(`${src}: expected three title lines, found ${titleUses.length}`);
const [series, seminar, winter] = titleUses.map((i) => slice(i, i + 6));
const filterOpen = body[titleGroup];

const smallDefs = defs.filter((l) => !/^<style>|id="image\d+_/.test(l)).join('\n');
const font = defs.find((l) => l.startsWith('<style>')) ?? '';
const footerImages = defs.filter((l) => /id="image([2-9]|\d\d+)_/.test(l)).join('\n');
const open = lines[0];
const clip = lines[1]; // the canvas clip every layer sits in

const layer = (name, content, { withFont = false, withImages = false } = {}) => {
  const doc = [
    open,
    clip,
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
layer('title-winter', `${filterOpen}\n${winter}\n</g>`);
layer('title-seminar', `${filterOpen}\n${seminar}\n</g>`);
layer('title-series', `${filterOpen}\n${series}\n</g>`);
layer('pill-date', slice(datePill, modePill));
layer('pill-mode', slice(modePill, register));
layer('register', slice(register, shade));
layer('vignettes', slice(vignettes, footer) + '\n' + slice(header, header + 3));
// The bottom vignette alone, for the story cut, which draws its own top edge over the sky it extends upwards.
layer('vignette-bottom', slice(vignettes, vignettes + 3));
layer('footer', slice(footer, footerEnd + 2), { withImages: true }); // + the </g> that closes clip3
layer('header', slice(header + 3, at(/^<\/g>$/, header + 3)), { withFont: true });

// The W's paths, drawn live like the other templates.
const mark = body.slice(sky + 2, markEnd).map((l) => l.match(/ d="([^"]+)"/)[1]);
const size = { width: +open.match(/ width="([\d.]+)"/)[1], height: +open.match(/ height="([\d.]+)"/)[1] };
const pillBox = (() => {
  const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((k) => +body[mainPill].match(new RegExp(` ${k}="([\\d.]+)"`))[1]);
  return { x, y, width, height };
})();

const pillLines = body.slice(mainPill + 2, datePill);
const text = pillLines.filter((l) => l.startsWith('<text'));
let layout;
if (text.length) {
  // Live text: the pill alone as a layer, its words in layout.json so the video sets exactly the poster's words.
  layer('pill-discount', slice(mainPill, mainPill + 2));
  layout = {
    size, pill: pillBox, mark, discount: text.map((l) => ({
      text: l.replace(/^.*?>|<\/text>$/g, ''),
      x: +l.match(/ x="([\d.]+)"/)[1],
      y: +l.match(/ y="([\d.]+)"/)[1],
      weight: +l.match(/font-weight="(\d+)"/)[1],
      size: +l.match(/font-size="([\d.]+)"/)[1],
    })),
  };
} else {
  // Outlined text: the pill and its text as two layers, and each text line's box for the write-on.
  layer('pill-discount', slice(mainPill, mainPill + 2));
  layer('pill-text', pillLines.join('\n'));
  const id = pillLines.find((l) => /^<use .* fill=/.test(l))?.match(/#(stroke\d+_[\d_]+)/)?.[1];
  const d = defs.find((l) => l.includes(`id="${id}"`))?.match(/ d="([^"]+)"/)?.[1];
  if (!d) throw new Error(`${src}: the pill's text outline (${id}) not found`);
  layout = { size, pill: pillBox, mark, text: textLines(d, pillBox.y + pillBox.height / 2) };
}
writeFileSync(join(out, 'layout.json'), JSON.stringify(layout, null, 2) + '\n');

console.log(`poster layers -> ${out}`);

/**
 * Boxes of an outlined text's lines: every subpath's bounding box (absolute M L H V C Z, as Figma writes them),
 * grouped into lines by whether its middle sits above or below `mid`.
 */
function textLines(d, mid) {
  const boxes = [];
  let box = null;
  let cx = 0;
  let cy = 0;
  const add = (x, y) => {
    box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
  };
  for (const [, cmd, args] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
    const n = (args.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    if (/[a-z]/.test(cmd)) throw new Error('relative path commands are not handled');
    if (cmd === 'M') { box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }; boxes.push(box); }
    if (cmd === 'H') for (const x of n) { cx = x; add(cx, cy); }
    else if (cmd === 'V') for (const y of n) { cy = y; add(cx, cy); }
    else for (let i = 0; i + 1 < n.length; i += 2) { cx = n[i]; cy = n[i + 1]; add(cx, cy); }
  }
  const lines = [[], []];
  for (const b of boxes) lines[(b.y0 + b.y1) / 2 < mid ? 0 : 1].push(b);
  return lines.filter((l) => l.length).map((l) => {
    const r = (v) => Math.round(v * 10) / 10;
    const x0 = Math.min(...l.map((b) => b.x0)); const x1 = Math.max(...l.map((b) => b.x1));
    const y0 = Math.min(...l.map((b) => b.y0)); const y1 = Math.max(...l.map((b) => b.y1));
    return { x: r(x0), y: r(y0), width: r(x1 - x0), height: r(y1 - y0) };
  });
}

#!/usr/bin/env node
/**
 * The registration story's words as a small JSON file to send someone to fill in, and back.
 *
 *   npm run story:form                   writes out/poster-story-text.json from data/templates/poster-story.json
 *   npm run story:form -- my-text.json   ... to another file
 *   npm run story:import -- filled.json  reads a filled-in file into data/templates/poster-story.json
 *
 * Only the words travel: scene order, types and durations stay in poster-story.json (so the music still fits).
 * Each part is matched by its name ("What is WSS", "Lab Lounge", ...); the fields it has replace that scene's, so a
 * longer or shorter list adds or removes lines; each bullet is { "icon": a name from Icons.tsx, "text": ... }. Broken files and missing parts are refused; over-long rows, which
 * would run off the story's frame, are reported.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = join(ROOT, 'data', 'templates', 'poster-story.json');
/** The icon names a bullet can take: the IconName union of src/components/Icons.tsx. */
const ICONS = [...readFileSync(join(ROOT, 'src', 'components', 'Icons.tsx'), 'utf8').match(/type IconName =([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);

/** The fields with words, and the longest text that fits the frame (the ** markers not counted). */
const FIELDS = {
  label: { max: 26 },
  heading: { max: 13 },
  amount: { number: true },
  unit: { max: 28 },
  lines: { list: true, max: 34 },
  bullets: { list: true, max: 38 },
  text: { max: 46 },
  items: { list: true, max: 26 },
  // One box per speaker: { name, role, organization, photo, orgLogo }, the pictures as URLs or paths under public/.
  people: { list: true, max: 22 }, // a long name is set smaller to fit its box
};

const HELP = [
  'WSS registration story: its words. Change only the text in quotes on the right; keep the names on the left.',
  'Put **double stars** around words that should be bold.',
  'Keep text short so it fits the story, roughly: heading 13 letters, label 26, lines 34, bullets 38, items 26.',
  'Add or remove a line in a list to add or remove it in the video (mind the commas between lines).',
  `Each bullet has an icon; pick one of: ${ICONS.join(', ')}.`,
  '"Poster date" is the date pill on the finished poster at the end (about 18 letters).',
  'The speakers page heading may be two lines: "First line & Second line" breaks before the &.',
  'Speakers: one entry per box with name, role, organization, photo and orgLogo (a link to the picture, or null), best known first. Two to a row; the page scrolls to show them all.',
  'راهنما: فقط متن داخل کوتیشن سمت راست را عوض کنید. کلمه‌های بولد را بین **دو ستاره** بگذارید. خط‌ها کوتاه بمانند (حدود ۳۴ حرف).',
];

const config = () => JSON.parse(readFileSync(CONFIG, 'utf8'));
/** The date pill on the poster the story ends on (config.date). */
const DATE = 'Poster date';
/** The scenes with words: everything but the poster's own build (intro, title, offer, outro). */
const editable = (scenes) => scenes.filter((s) => Object.keys(FIELDS).some((k) => s[k] !== undefined));
const nameOf = (s) => s.name ?? s.heading ?? s.label ?? s.type;
const visible = (text) => text.replaceAll('**', '').length;

function exportForm(file) {
  const cfg = config();
  const form = { $help: HELP };
  if (cfg.date !== undefined) form[DATE] = cfg.date;
  for (const s of editable(cfg.scenes)) {
    form[nameOf(s)] = Object.fromEntries(Object.keys(FIELDS).filter((k) => s[k] !== undefined).map((k) => [k, s[k]]));
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(form, null, 2) + '\n');
  console.log(`story text -> ${file}`);
}

function importForm(file) {
  let form;
  try {
    form = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch (error) {
    console.error(`✗ ${file} is not valid JSON (${error.message}): often a missing comma or quote.\nNothing was changed.`);
    process.exit(1);
  }
  const cfg = config();
  const errors = [];
  const warnings = [];
  if (form[DATE] !== undefined) {
    if (typeof form[DATE] !== 'string' || !form[DATE].trim()) errors.push(`"${DATE}" should be text in quotes`);
    else {
      if (form[DATE].length > 18) warnings.push(`"${DATE}": "${form[DATE]}" is ${form[DATE].length} letters; the pill fits about 18`);
      cfg.date = form[DATE];
    }
  }
  for (const s of editable(cfg.scenes)) {
    const name = nameOf(s);
    const part = form[name];
    if (!part || typeof part !== 'object') {
      errors.push(`"${name}" is missing`);
      continue;
    }
    for (const [key, value] of Object.entries(part)) {
      const f = FIELDS[key];
      const at = `"${name}" → ${key}`;
      if (!f) {
        errors.push(`${at}: unknown field`);
        continue;
      }
      if (f.number) {
        if (typeof value !== 'number' && !(typeof value === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(value))) errors.push(`${at}: should be a number`);
        else s[key] = Number(value);
        continue;
      }
      const values = f.list ? value : [value];
      if (!Array.isArray(values)) {
        errors.push(`${at}: should be a list ["…", "…"]`);
        continue;
      }
      for (const v of values) {
        const text = typeof v === 'object' && v ? (key === 'items' ? v.title : key === 'people' ? v.name : v.text) : v;
        if (key === 'people' && (typeof v !== 'object' || ['role', 'organization'].some((k) => typeof v[k] !== 'string'))) { errors.push(`${at}: each speaker needs "name", "role" and "organization" in quotes`); continue; }
        if (typeof text !== 'string') { errors.push(`${at}: ${JSON.stringify(v)} should be text in quotes`); continue; }
        if (key === 'bullets' && typeof v === 'object' && !ICONS.includes(v.icon)) errors.push(`${at}: icon "${v.icon}" for "${text}" is not one of: ${ICONS.join(', ')}`);
        if ((text.split('**').length - 1) % 2) errors.push(`${at}: "${text}" has a ** with no closing **`);
        // The speakers page breaks a long heading before its " & " into two lines, each fitted to the frame.
        const twoLines = key === 'heading' && s.type === 'speakers' && text.includes(' & ');
        const longest = twoLines ? Math.max(...text.split(/ (?=& )/).map(visible)) : visible(text);
        const max = twoLines ? 24 : f.max;
        if (max && longest > max) warnings.push(`${at}: "${text}" is ${longest} letters${twoLines ? ' on its longer line' : ''}; it fits about ${max}`);
      }
      if (f.list) s[key] = value.filter((v) => v !== '');
      else if (value === '') delete s[key];
      else s[key] = value;
    }
  }
  for (const w of warnings) console.warn(`! ${w}`);
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`);
    console.error('Nothing was changed.');
    process.exit(1);
  }
  writeFileSync(CONFIG, JSON.stringify(cfg, null, 2) + '\n');
  console.log(`${file} -> data/templates/poster-story.json${warnings.length ? ' (check the long rows above in the preview)' : ''}`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'export') exportForm(resolve(arg ?? join(ROOT, 'out', 'poster-story-text.json')));
else if (cmd === 'import' && arg) importForm(resolve(arg));
else {
  console.error('usage: node scripts/story-form.mjs export [text.json] | import <filled.json>');
  process.exit(1);
}

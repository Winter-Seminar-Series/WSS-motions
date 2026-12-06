import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lookAt } from '../src/anim.ts';
import { buildTimeline } from '../src/timeline.ts';
import { previousOrganizations } from '../src/career.ts';

const looks = {
  hero: { blur: 0, dim: 0.15, push: 0, mark: 1 },
  glass: { blur: 16, dim: 0.75, push: 0.6, mark: 0.85 },
  focus: { blur: 10, dim: 0.6, push: 0.35, mark: 1 },
  close: { blur: 0, dim: 0.35, push: 1, mark: 1 },
};
const sceneLooks = {
  speakers: { intro: 'hero', pages: 'glass', panels: 'glass', institutions: 'glass', outro: 'close' },
  speaker: { intro: 'hero', reveal: 'focus', about: 'glass', career: 'glass', talk: 'glass', cta: 'close' },
  poster: { intro: 'hero', footage: 'focus', audience: 'glass', prizes: 'glass', judging: 'glass', dates: 'glass', cta: 'close' },
  discount: { intro: 'hero', offer: 'focus', details: 'glass', cta: 'close' },
};

for (const template of Object.keys(sceneLooks)) {
  test(`${template}: background remains continuous across every scene boundary`, () => {
    const config = JSON.parse(readFileSync(new URL(`../data/templates/${template}.json`, import.meta.url)));
    const timeline = buildTimeline(config.scenes, config.video.fps, () => 6);
    const getLook = (scene) => looks[sceneLooks[template][scene.type]];
    for (let i = 1; i < timeline.slots.length; i++) {
      const cut = timeline.slots[i].from;
      const before = getLook(timeline.slots[i - 1].scene);
      const after = getLook(timeline.slots[i].scene);
      const left = lookAt(cut - 0.0001, timeline, getLook);
      const right = lookAt(cut + 0.0001, timeline, getLook);
      assert.deepEqual(lookAt(cut - 13, timeline, getLook), before);
      assert.deepEqual(lookAt(cut + 13, timeline, getLook), after);
      for (const key of Object.keys(before)) {
        assert.ok(Math.abs(left[key] - right[key]) < 0.001, `${template} ${cut}: ${key} jumps at the cut`);
        let previous = before[key];
        for (let frame = cut - 12; frame <= cut + 13; frame++) {
          const value = lookAt(frame, timeline, getLook)[key];
          assert.ok(Math.abs(value - previous) <= Math.abs(after[key] - before[key]) * 0.12 + 1e-8,
            `${template} ${frame}: ${key} changes too much in one frame`);
          previous = value;
        }
      }
    }
  });
}

test('a single scene holds its background look', () => {
  const timeline = buildTimeline([{ type: 'hero', duration: 3 }], 30);
  for (const frame of [0, 45, 89]) assert.deepEqual(lookAt(frame, timeline, (scene) => looks[scene.type]), looks.hero);
});

test('each round table occupies one frame composition regardless of its speaker count', () => {
  const config = JSON.parse(readFileSync(new URL('../data/templates/speakers.json', import.meta.url)));
  const timeline = buildTimeline(config.scenes, config.video.fps, (scene) => scene.type === 'panels' ? 2 : 6);
  assert.equal(timeline.slots.find((slot) => slot.scene.type === 'panels').frames, 2 * Math.round(8.75 * 30));
  assert.equal(timeline.total, 169 + 6 * 131 + 526 + 169 + 169);
});

test('career logos preserve API order and omit repeated/current organizations', () => {
  const previous = previousOrganizations({ institution: 'Microsoft', organization: 'Microsoft Research', career: [
    {name: 'Mila', logo: 'https://example.org/mila.svg'},
    {name: 'Google', logo: null},
    {name: 'mila', logo: null},
    {name: 'Microsoft', logo: null},
  ]});
  assert.deepEqual(previous.map((org) => org.name), ['Mila', 'Google']);
  assert.equal(previous[0].logo, 'https://example.org/mila.svg');
});

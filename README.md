# WSS Motion

Motion templates for the Winter Seminar Series at Sharif University of Technology, built with Remotion.
Each template has Story (1080×1920) and Post (1080×1350) compositions at 30 fps.

| Template | Content | Compositions |
| --- | --- | --- |
| Speakers | A look back at the 10th WSS: seminar speakers, round tables, institutions | `Speakers-Story`, `Speakers-Post` |
| Speaker | Featured speaker, biography, career, talk, registration. One pair per featured speaker | `Speaker-<slug>-Story`, `Speaker-<slug>-Post` (e.g. `Speaker-karl-friston-Story`) |
| Poster | Poster competition promotional scenes | `Poster-Story`, `Poster-Post` |
| Discount | Special-discount promo with the registration code | `Discount-Story`, `Discount-Post` |
| PosterReveal | The event poster building itself up, ending on the poster (1080×1528): the discount poster (code typed in) and the Telegram channel poster (theme written on). Layers from `npm run poster:layers` and `npm run poster:layers:channel` | `PosterReveal`, `PosterReveal-Channel` |
| PosterReveal story | The channel poster as a registration story (1080×1920, ~29s): it opens on the poster's landscape, introduces WSS and its parts (seminars, Poster Session prize, Lab Lounge, dates) in the poster's own style, then builds the poster; content in `data/templates/poster-story.json`. To have someone else write the words: `npm run story:form` makes `out/poster-story-text.json` (just the words) to send them, `npm run story:import -- <filled.json>` reads it back | `PosterReveal-Channel-Story` |
| YouTube intro | "First light", the 7-second opening of every WSS11 seminar recording (1920×1080): dawn climbs the ridge, the rays behind the summit become the W. Needs no API content | `WSS11-YouTube-Intro` (burgundy dawn, cream W), `WSS11-YouTube-Intro-Bright` (the key art's own daylight, maroon W) |

## Setup

Node.js 22+ and Python 3 are required.

```bash
npm ci
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r music/requirements.txt
```

Activate `.venv` in each shell before running music/build commands. JavaScript versions are locked in
`package-lock.json`.

```bash
npm run studio            # fetch API content into memory, then open Studio
npm run render            # fetch fresh API content, render all videos and covers
npm run render:speaker    # one template, both formats (also :speakers, :poster, :discount, :poster-reveal); Speaker renders every featured speaker
node scripts/render.mjs Speaker-karl-friston   # one featured speaker, both formats
node scripts/render.mjs Poster-Post   # one composition
npm run music             # synthesize all soundtracks (also :speakers, :speaker, :poster, :discount, :poster-reveal)
npm run build             # synthesize music, then render all videos
npm run typecheck
npm test                  # API and animation regression checks; no external network needed
```

Rendering is multicore by default: `remotion.config.ts` starts one render worker per logical CPU, capped at 8 (Remotion's own
default is about half of them). Each worker is a headless Chrome tab, so on machines with little memory lower the
`Config.setConcurrency(...)` value in `remotion.config.ts`. `--concurrency=<n>` overrides it for direct `remotion`
CLI runs; `scripts/render.mjs` does not forward flags.

Output videos and covers go into `out/`. On macOS, `remotion.config.ts` uses installed Google Chrome when
available; elsewhere Remotion uses its default browser. Direct Remotion CLI commands require API props;
use the npm scripts to load them automatically.

## Live API content

Speaker names, biographies, careers, organizations, sessions, dates, photos, and logos come from the WSS API.
Studio and rendering fetch fresh content at startup and pass it to Remotion through a temporary props file.
Images use the remote URLs returned by the API. No API responses or downloaded speaker media are saved to the project.

Node fetches the API because the backend's CORS policy permits the website but excludes localhost. This needs
no backend change. Invalid responses and failed requests stop the command instead of using stale data.
Restart Studio to refresh content and signed image URLs after they expire. Rendering requires internet access.
The music generator also queries the API for seminar and round-table page counts to calculate the Speakers timeline.

| Configuration | Purpose |
| --- | --- |
| `data/sources.json` | API base, event IDs, featured speakers, career logo corrections |
| `data/edition.json` | Branding and unpublished promotional edition details |
| `data/roles.json` | Career roles the API lacks, each with its source |
| `data/templates/*.json` | Scene timing and editorial copy |

The API base defaults to `https://api.wss-sharif.com/api`; override it with `WSS_API` for another backend.
Event IDs are `core_event.id`, not edition numbers. Each talk uses its actual API schedule. To announce another
speaker, publish them and their seminar in the backend, add an entry to `featured` in `data/sources.json`, then
restart Studio or render.
The introduction uses the first two sentences of the API biography. There are two local corrections. `careers` in
`data/sources.json` replaces a person's career logos, in order. Each organization uses the API logo of any
organization with that name, else a path under `public/` given in `logos` (such as `brand/orgs/netflix.svg`).
`data/roles.json` adds the role a person held at each career organization, which the API does not publish yet:
by person, then by organization as named in their career, with a `source` URL for each so it can be checked.
The Speaker career scene shows it under the organization. A person or organization missing from the API content
stops the command. Confirm roles with the speaker before publishing. Fix the backend too, then remove the correction.

The API currently publishes editions 1–10 and has no endpoint for poster competition rules, awards, eligibility,
or submission deadlines. The 11th-edition branding and poster promotional copy remain local editorial
configuration until backend support exists. Confirm those facts before publishing; select a published 11th-edition
speaker before using this template as an announcement for that edition.

## Timing and assets

Durations are in seconds in `data/templates/*.json`. Keep them multiples of 0.5 seconds (one beat at 120 BPM),
then regenerate music. Speakers pages follow the live seminar count. To feature another edition, change
`speakers.eventId` in `data/sources.json` and update the editorial labels in `data/templates/speakers.json`.
Regenerate music after seminar or round-table page counts change so the score matches the video.

The Speakers recap presents the previous edition in Raleway with the current edition's layered mountain art and
maroon, terracotta and cream presenter-card palette. Its opening draws in the W before the title settles.
The slash masthead and diamond Presentations heading come from `references/presenter.svg`. Seminar cards place the
institution seal on the portrait and group the role and organization in an inset below the speaker's name.
Career logos wrap in API order. Each round table shows all its panelists together, followed by the
institutions scene. The opening and closing use the event date from the API.

Brand artwork, fonts, footage, and generated music are project assets. API speaker images and logos are remote.

```text
scripts/wss-api.mjs         validates API content, maps it to in-memory props
scripts/studio.mjs          fetches content and launches Studio
scripts/render.mjs          fetches content and renders MP4s/covers
music/compose.py            synthesizes the Speakers and Poster music (Speakers uses the live seminar count)
music/speaker.py            synthesizes the Speaker music (its own score and engine)
src/Root.tsx                every template × format
src/timeline.ts             scene timing (both music scripts mirror it)
src/templates/              Speakers, Speaker, Roundtable, Poster, Discount, PosterReveal
src/components/             shared scenery, typography, glass panels, portraits
src/youtube-intro/          the YouTube intro (its own README)
public/brand/               artwork extracted from references/this_year_background_theme.svg
references/                 picture and design references (only the key art and palette are tracked)
public/clips/               poster-session footage
```

**Design.** Palette from `references/pallete.pdf`: maroon `#62281E`, cream `#F9EFD1`, terracotta `#A2614A`, ice `#BBCCD9`.
Type is Manrope (the website's face) with JetBrains Mono for labels; both are SIL OFL. The background is the real
key art taken apart, so the W draws itself between the sky and the mountain, and the art blurs and darkens behind the
glass scenes. On a story, everything important sits between y = 340 and 1580, clear of Instagram's own overlays.

**Glass rule.** `backdrop-filter` only blurs what is behind it inside the same *backdrop root*. Never put
`opacity`, `filter` or `mix-blend-mode` on an ancestor of a `<Glass>` panel: the panel turns clear. Animate the
panel itself (`enterExit()` returns styles for exactly that).

**Music.** `music/compose.py` (Speakers, Poster) and `music/speaker.py` (Speaker) are separate, self-contained
scripts, so changing one score never touches the other. Both (numpy/scipy) build each track from felt piano, pads, sub bass, drums, plucks and
bells, with risers into reveals, impacts on key cuts, whooshes on the others, a bell as each card lands, sidechain
pumping, a convolution reverb, and mastering to −15 LUFS with a −1 dBFS ceiling. It is all original synthesis: no
samples, so nothing to license.

## YouTube intro

```bash
npm run studio:youtube-intro   # preview without the API: open WSS11-YouTube-Intro
npm run music:youtube-intro    # synthesize public/music/youtube-intro.wav
npm run render:youtube-intro   # out/WSS11-YouTube-Intro.mp4, -Silent.mp4, -Final.png, -ContactSheet.png
npm run render:youtube-intro-bright   # the same four files for the bright version, WSS11-YouTube-Intro-Bright*
npm run render:youtube-intro-modern   # Contour, Slices and Flight, four files each, in out/WSS11-YouTube-Intro-Modern/
```

Five versions, their timing, music and files are described in [src/youtube-intro/README.md](src/youtube-intro/README.md).

## Editing the featured speakers

`data/sources.json` → `featured` is a list. Each entry picks a person (`eventId` + `name`) from the WSS API and gets its
own folder under Speaker in Studio, named after the person (`Karl Friston` → `karl-friston`). Each folder holds a Story
and a Post composition. Speakers share the 60-second Speaker timeline and `speaker.wav`, unless an entry sets `durations` (seconds by scene type, multiples of 0.625). Then that speaker gets their own timing and `public/music/speaker-<slug>.wav`, which `npm run music:speaker` generates. Add an `edits` object to an entry to override
anything: `role`, `organization`, `institution`, `bio`, `intro`, `photo`, `orgLogo` (URL or path under `public/`),
`highlights`, `career` (names or `{name, logo}`) and `talk` (`title`, `date`, `start`, `end`, `mode`, `abstract`).
Set `"manual": true` to define a speaker that is not in the API at all (name + `edits.talk.title` are required).

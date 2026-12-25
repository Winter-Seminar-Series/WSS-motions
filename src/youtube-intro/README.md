# WSS11 YouTube intro

The 7-second opening of every WSS11 seminar recording: this year's mountain, the W rising from behind it, then the
lockup *11th Winter Seminar Series, Sharif University of Technology*.

1920×1080, 30 fps, 210 frames. It needs no API content and no network. Every version ends at rest, so an editor can cut
on the last frame, hold it, or dissolve into the talk.

## Versions

| Composition | What it is |
| --- | --- |
| `WSS11-YouTube-Intro` | "First light": a burgundy night turns to dawn, the W in cream |
| `WSS11-YouTube-Intro-Bright` | The same film in the key art's daylight, the W in maroon |
| `WSS11-YouTube-Intro-Contour` | The mountain surveyed in ink, stations 01 to 11, then painted in by slanted bands |
| `WSS11-YouTube-Intro-Slices` | Windows cut into paper, a pass through the letter, the W assembled from slabs |
| `WSS11-YouTube-Intro-Flight` | A flight over the wood, the W rising as a solid |

`WSS11-YouTube-Intro-ContactSheet` is a still with the key frames of any version on one page.

## Commands

```bash
npm run studio:youtube-intro          # preview in Remotion Studio
npm run music:youtube-intro           # synthesize the four soundtracks into public/music/
npm run render:youtube-intro          # out/WSS11-YouTube-Intro*
npm run render:youtube-intro-bright   # out/WSS11-YouTube-Intro-Bright*
npm run render:youtube-intro-modern   # Contour, Slices and Flight into out/WSS11-YouTube-Intro-Modern/
```

Make the music before rendering. The npm script calls `python3`; on Windows, if that is not found, activate `.venv` and
run `python music/youtube_intro.py` and `python music/youtube_intro_modern.py` instead.

Each version renders four files: the video (`.mp4`, H.264 High, BT.709, AAC 48 kHz), the same picture without sound
(`-Silent.mp4`), the last frame at twice the size (`-Final.png`) and the contact sheet (`-ContactSheet.png`).

Options go after `--`: `--contour`, `--slices` or `--flight` for one modern version, `video` or `stills` for part of the
output, `--cpu` if GPU drawing misbehaves.

## Changing the timing

All timing is in frames, in two files that both the picture and the music read:

- `data/templates/youtube-intro.json`: the first intro and its bright version
- `data/templates/youtube-intro-modern.json`: Contour, Slices and Flight

The tempo is 120 BPM, so a beat is 15 frames. Keep hits on a beat, half or quarter, and after any change regenerate the
music and render again.

## Where things are

```text
src/templates/YouTubeIntro.tsx     the first intro, both looks
src/templates/ModernIntro.tsx      the three modern versions
src/youtube-intro/camera.ts        the camera move, the summit's place, plane depths
src/youtube-intro/look.ts          light and colour of the dusk and bright looks
src/youtube-intro/Landscape.tsx    sky, ranges, mountain, mist, forest
src/youtube-intro/Emblem.tsx       the W: rays, bars, hairlines; also used by Contour
src/youtube-intro/feet.ts          the strokes carried on behind the ridge, so no foot ends in the sky
src/youtube-intro/Lockup.tsx       the title, drawn from the outlines in title.ts
src/youtube-intro/ridge.json       the mountain's skyline, written by the plate script
src/youtube-intro/modern/          Contour, Slices, Flight and what they share
public/youtube-intro/              landscape plates (ink/ and bright/ for the other looks)
music/youtube_intro.py             soundtrack of the first intro
music/youtube_intro_modern.py      soundtracks of the modern versions
scripts/render-youtube-intro.mjs   renderer
```

The W is the official mark from `src/brand/mark.ts`; only the hidden part below the ridge is added.

## Music

All sound is synthesized by the two scripts, on the engine of `music/compose.py`: no samples, nothing to license. The
key is D major and the W carries the motif A, D, F♯, E, resolving to D as it locks. The first intro is mastered to
−20 LUFS, so the speaker's first word does not feel small after it; the modern versions to −17 LUFS.

Slices and Flight still use an earlier set of instruments (glassier bells, a low hit that slides in pitch); the first
intro and Contour use the tuned ones.

## Landscape plates

The plates are committed, so rendering needs no image tools. The committed files are the ones the intro was made with:
a rebuild does not reproduce them exactly (film grain and the shape of the mist come out differently), so compare the
result by eye before replacing them. To rebuild from the key art in `public/brand/` (needs `music/requirements.txt` and
`pillow`):

```bash
python scripts/youtube-intro-plates.py          # also writes src/youtube-intro/ridge.json
python scripts/youtube-intro-modern-plates.py   # run after the first: ink plates and the wide forest
```

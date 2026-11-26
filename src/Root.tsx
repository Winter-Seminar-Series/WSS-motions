import React from "react";
import { Composition, Folder, getInputProps } from "remotion";
import type { NewSpeakerData } from "./templates/types";
import { loadFonts } from "./fonts";
import { FORMATS, FormatName } from "./format";
import { Poster, posterDefaults, posterTimeline } from "./templates/Poster";
import { Speaker, SpeakerProps, speakerDefaults, speakerTimeline } from "./templates/Speaker";
import { Speakers, speakersDefaults, speakersTimeline } from "./templates/Speakers";

loadFonts();

const formats = Object.keys(FORMATS) as FormatName[];

/** Featured speakers from data/sources.json, loaded by the studio/render scripts. Without them, one empty pair shows the "API content is missing" error. */
type Featured = NewSpeakerData & { slug: string; durations: Record<string, number> | null };
const featured: { slug: string; props: SpeakerProps }[] =
  (getInputProps() as { featured?: Featured[] }).featured?.map(({ slug, durations, ...data }) => ({ slug, props: speakerProps(data, slug, durations) })) ??
  [{ slug: "missing", props: speakerDefaults }];

/** A speaker's props: their data, and with `durations` their own scene lengths and soundtrack (see music/speaker.py). */
function speakerProps(data: NewSpeakerData, slug: string, durations: Record<string, number> | null): SpeakerProps {
  if (!durations) return { ...speakerDefaults, speakerData: data };
  const { config } = speakerDefaults;
  const scenes = config.scenes.map((s) => (durations[s.type] ? { ...s, duration: durations[s.type] } : s));
  return { config: { ...config, scenes }, speakerData: data, music: `music/speaker-${slug}.wav` };
}

/**
 * Every template in both formats: `<Template>-Story` (1080×1920) and `<Template>-Post` (1080×1350).
 * Speaker has one pair per featured speaker: `Speaker-<slug>-Story` and `Speaker-<slug>-Post`.
 */
export const RemotionRoot: React.FC = () => (
  <>
    <Folder name="Speakers">
      {formats.map((f) => (
        <Composition
          key={f}
          id={`Speakers-${f}`}
          component={Speakers}
          defaultProps={speakersDefaults}
          calculateMetadata={({ props }) => ({ durationInFrames: speakersTimeline(props).total })}
          durationInFrames={speakersTimeline(speakersDefaults).total}
          fps={speakersDefaults.config.video.fps}
          {...FORMATS[f]}
        />
      ))}
    </Folder>
    <Folder name="Speaker">
      {featured.map(({ slug, props }) => (
        <Folder key={slug} name={slug}>
          {formats.map((f) => (
            <Composition
              key={f}
              id={`Speaker-${slug}-${f}`}
              component={Speaker}
              defaultProps={props}
              calculateMetadata={({ props }) => ({ durationInFrames: speakerTimeline(props).total })}
              durationInFrames={speakerTimeline(props).total}
              fps={speakerDefaults.config.video.fps}
              {...FORMATS[f]}
            />
          ))}
        </Folder>
      ))}
    </Folder>
    <Folder name="Poster">
      {formats.map((f) => (
        <Composition
          key={f}
          id={`Poster-${f}`}
          component={Poster}
          defaultProps={posterDefaults}
          calculateMetadata={({ props }) => ({ durationInFrames: posterTimeline(props).total })}
          durationInFrames={posterTimeline(posterDefaults).total}
          fps={posterDefaults.config.video.fps}
          {...FORMATS[f]}
        />
      ))}
    </Folder>
  </>
);

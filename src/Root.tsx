import React from "react";
import { Composition, Folder, getInputProps, Still } from "remotion";
import type { NewSpeakerData, RoundtableData } from "./templates/types";
import { Roundtable, RoundtableProps, roundtableDefaults, roundtableTimeline } from "./templates/Roundtable";
import { loadFonts } from "./fonts";
import { FORMATS, FormatName } from "./format";
import { Discount, discountDefaults, discountTimeline } from "./templates/Discount";
import { POSTER_FORMAT, PosterReveal, posterRevealDefaults, posterRevealTimeline, posterStoryDefaults } from "./templates/PosterReveal";
import { Poster, posterDefaults, posterTimeline } from "./templates/Poster";
import { Speaker, SpeakerProps, speakerDefaults, speakerTimeline } from "./templates/Speaker";
import { Speakers, speakersDefaults, speakersTimeline } from "./templates/Speakers";
import { MODERN_VERSIONS, ModernIntro, modernMusic } from "./templates/ModernIntro";
import { YouTubeIntro, youTubeIntroDefaults } from "./templates/YouTubeIntro";
import { CONTACT_SHEET_FORMAT, ContactSheet } from "./youtube-intro/ContactSheet";
import { YOUTUBE_FORMAT, video as youTubeVideo } from "./youtube-intro/camera";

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
 * Round tables from data/sources.json → roundTables: per table one whole-panel pair and one pair per panelist.
 * With `durations` (seconds by scene type) a table takes its own scene lengths in both cuts.
 */
type Table = RoundtableData & { durations: Record<string, number> | null };
const roundTables: { slug: string; cuts: { id: string; name: string; props: RoundtableProps }[] }[] =
  (getInputProps() as { roundTables?: Table[] }).roundTables?.map(({ durations, ...table }) => {
    const { config } = roundtableDefaults;
    const retime = (scenes: typeof config.overall) => scenes.map((s) => (durations?.[s.type] ? { ...s, duration: durations[s.type] } : s));
    const props = (focus: string | null): RoundtableProps => ({
      ...roundtableDefaults,
      config: { ...config, overall: retime(config.overall), individual: retime(config.individual) },
      table,
      focus,
      // music/roundtable.py: one track for the whole panel, one for a panelist; a retimed table has its own pair.
      music: `music/roundtable${durations ? `-${table.slug}` : ""}${focus ? "-panelist" : ""}.wav`,
    });
    return {
      slug: table.slug,
      cuts: [{ id: `Roundtable-${table.slug}`, name: "Overall", props: props(null) }, ...table.panelists.filter((p) => !p.unannounced).map((p) => ({ id: `Roundtable-${table.slug}-${p.slug}`, name: p.slug, props: props(p.slug) }))],
    };
  }) ?? [{ slug: "missing", cuts: [{ id: "Roundtable-missing", name: "Overall", props: roundtableDefaults }] }];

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
    <Folder name="Roundtable">
      {roundTables.map(({ slug, cuts }) => (
        <Folder key={slug} name={slug}>
          {cuts.map(({ id, name, props }) => (
            <Folder key={id} name={name}>
              {formats.map((f) => (
                <Composition
                  key={f}
                  id={`${id}-${f}`}
                  component={Roundtable}
                  defaultProps={props}
                  calculateMetadata={({ props }) => ({ durationInFrames: roundtableTimeline(props).total })}
                  durationInFrames={roundtableTimeline(props).total}
                  fps={roundtableDefaults.config.video.fps}
                  {...FORMATS[f]}
                />
              ))}
            </Folder>
          ))}
        </Folder>
      ))}
    </Folder>
    <Folder name="PosterReveal">
      <Composition
        id="PosterReveal"
        component={PosterReveal}
        defaultProps={posterRevealDefaults}
        calculateMetadata={({ props }) => ({ durationInFrames: posterRevealTimeline(props).total })}
        durationInFrames={posterRevealTimeline(posterRevealDefaults).total}
        fps={posterRevealDefaults.config.video.fps}
        {...POSTER_FORMAT}
      />
      <Composition
        id="PosterReveal-Channel"
        component={PosterReveal}
        defaultProps={{ ...posterRevealDefaults, variant: "channel" as const }}
        calculateMetadata={({ props }) => ({ durationInFrames: posterRevealTimeline(props).total })}
        durationInFrames={posterRevealTimeline(posterRevealDefaults).total}
        fps={posterRevealDefaults.config.video.fps}
        {...POSTER_FORMAT}
      />
      {/* The channel poster as an Instagram story: the same build, then the event in the poster's own style. */}
      <Composition
        id="PosterReveal-Channel-Story"
        component={PosterReveal}
        defaultProps={posterStoryDefaults}
        calculateMetadata={({ props }) => ({ durationInFrames: posterRevealTimeline(props).total })}
        durationInFrames={posterRevealTimeline(posterStoryDefaults).total}
        fps={posterStoryDefaults.config.video.fps}
        {...FORMATS.Story}
      />
    </Folder>
    <Folder name="Discount">
      {formats.map((f) => (
        <Composition
          key={f}
          id={`Discount-${f}`}
          component={Discount}
          defaultProps={discountDefaults}
          calculateMetadata={({ props }) => ({ durationInFrames: discountTimeline(props).total })}
          durationInFrames={discountTimeline(discountDefaults).total}
          fps={discountDefaults.config.video.fps}
          {...FORMATS[f]}
        />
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
    {/* The opening of every seminar recording on YouTube. Needs no API content. */}
    <Folder name="YouTube">
      <Composition id="WSS11-YouTube-Intro" component={YouTubeIntro} defaultProps={youTubeIntroDefaults} {...youTubeVideo} {...YOUTUBE_FORMAT} />
      <Composition id="WSS11-YouTube-Intro-Bright" component={YouTubeIntro} defaultProps={{ ...youTubeIntroDefaults, look: "bright" as const }} {...youTubeVideo} {...YOUTUBE_FORMAT} />
      {MODERN_VERSIONS.map((version) => (
        <Composition key={version} id={`WSS11-YouTube-Intro-${version}`} component={ModernIntro} defaultProps={{ version, music: modernMusic(version) }} {...youTubeVideo} {...YOUTUBE_FORMAT} />
      ))}
      <Still id="WSS11-YouTube-Intro-ContactSheet" component={ContactSheet} defaultProps={{ shots: [] }} {...CONTACT_SHEET_FORMAT} />
    </Folder>
  </>
);

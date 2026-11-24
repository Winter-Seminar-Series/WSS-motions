import React from "react";
import { Composition, Folder } from "remotion";
import { loadFonts } from "./fonts";
import { FORMATS, FormatName } from "./format";
import { Discount, discountDefaults, discountTimeline } from "./templates/Discount";
import { POSTER_FORMAT, PosterReveal, posterRevealDefaults, posterRevealTimeline } from "./templates/PosterReveal";
import { Poster, posterDefaults, posterTimeline } from "./templates/Poster";
import { Speaker, speakerDefaults, speakerTimeline } from "./templates/Speaker";
import { Speakers, speakersDefaults, speakersTimeline } from "./templates/Speakers";

loadFonts();

const formats = Object.keys(FORMATS) as FormatName[];

/** Every template in both formats: `<Template>-Story` (1080×1920) and `<Template>-Post` (1080×1350). */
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
      {formats.map((f) => (
        <Composition
          key={f}
          id={`Speaker-${f}`}
          component={Speaker}
          defaultProps={speakerDefaults}
          calculateMetadata={({ props }) => ({ durationInFrames: speakerTimeline(props).total })}
          durationInFrames={speakerTimeline(speakerDefaults).total}
          fps={speakerDefaults.config.video.fps}
          {...FORMATS[f]}
        />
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
  </>
);

import React from "react";
import { Composition, Folder } from "remotion";
import { loadFonts } from "./fonts";
import { FORMATS, FormatName } from "./format";
import { Poster, posterDefaults, posterTimeline } from "./templates/Poster";
import { Speaker, speakerDefaults, speakerTimeline } from "./templates/Speaker";

loadFonts();

const formats = Object.keys(FORMATS) as FormatName[];

/** Every template in both formats: `<Template>-Story` (1080×1920) and `<Template>-Post` (1080×1350). */
export const RemotionRoot: React.FC = () => (
  <>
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

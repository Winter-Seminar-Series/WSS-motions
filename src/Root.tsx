import React from "react";
import { Composition, Folder } from "remotion";
import { loadFonts } from "./fonts";
import { FORMATS, FormatName } from "./format";
import { Poster, posterDefaults, posterTimeline } from "./templates/Poster";

loadFonts();

const formats = Object.keys(FORMATS) as FormatName[];

/** Every template in both formats: `<Template>-Story` (1080×1920) and `<Template>-Post` (1080×1350). */
export const RemotionRoot: React.FC = () => (
  <>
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

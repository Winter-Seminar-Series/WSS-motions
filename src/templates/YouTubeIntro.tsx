import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Grain } from "../components/Atmosphere";
import { ink } from "../theme";
import { cameraAt } from "../youtube-intro/camera";
import { Emblem, RidgeLight } from "../youtube-intro/Emblem";
import { Distance, Foreground, Grade, TitleSky } from "../youtube-intro/Landscape";
import { Lockup } from "../youtube-intro/Lockup";
import { LOOKS, LookContext, type LookName } from "../youtube-intro/look";

export type YouTubeIntroProps = {
  /** Path under public/, or null for the silent cut. */
  music: string | null;
  /** dusk: burgundy into first light, cream W. bright: the key art's own daylight, maroon W. */
  look: LookName;
};

export const youTubeIntroDefaults: YouTubeIntroProps = { music: "music/youtube-intro.wav", look: "dusk" };

/**
 * "First light": the opening of every WSS11 seminar recording. Dawn climbs the ridge of this year's mountain, the
 * rays behind the summit stand at the angles of the W, and the W comes to rest with its notch on the peak.
 *
 * Beats live in data/templates/youtube-intro.json, the camera in youtube-intro/camera.ts, the two versions' light and
 * colour in youtube-intro/look.ts.
 */
export const YouTubeIntro: React.FC<YouTubeIntroProps> = ({ music, look }) => {
  const frame = useCurrentFrame();
  const camera = cameraAt(frame);
  return (
    <AbsoluteFill style={{ background: ink.deep, overflow: "hidden" }}>
      <LookContext.Provider value={LOOKS[look]}>
        <Distance camera={camera} />
        <TitleSky />
        <Emblem camera={camera} />
        <Foreground camera={camera} />
        <RidgeLight camera={camera} />
        <Grade />
        <Grain opacity={0.07} />
        <Lockup />
      </LookContext.Provider>
      {music && <Audio src={staticFile(music)} />}
    </AbsoluteFill>
  );
};

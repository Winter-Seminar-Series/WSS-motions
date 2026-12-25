import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { Grain } from "../components/Atmosphere";
import { Contour } from "../youtube-intro/modern/Contour";
import { Flight } from "../youtube-intro/modern/Flight";
import { Slices } from "../youtube-intro/modern/Slices";

const VERSIONS = { Contour, Slices, Flight };
export type ModernVersion = keyof typeof VERSIONS;
export const MODERN_VERSIONS = Object.keys(VERSIONS) as ModernVersion[];

export type ModernIntroProps = {
  version: ModernVersion;
  /** Path under public/, or null for the silent cut. */
  music: string | null;
};

export const modernMusic = (version: ModernVersion) => `music/youtube-intro-${version.toLowerCase()}.wav`;

/**
 * Three modern openings in the bright theme, all ending on the same lockup. Their hits live in
 * data/templates/youtube-intro-modern.json, which the soundtrack reads too.
 */
export const ModernIntro: React.FC<ModernIntroProps> = ({ version, music }) => {
  const Version = VERSIONS[version];
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Version />
      <AbsoluteFill style={{ background: "radial-gradient(84% 92% at 50% 46%, rgba(42,15,11,0) 66%, rgba(42,15,11,0.18) 100%)" }} />
      <Grain opacity={0.06} />
      {music && <Audio src={staticFile(music)} />}
    </AbsoluteFill>
  );
};

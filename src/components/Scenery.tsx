import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { MARK_PATHS, MARK_VIEWBOX } from "../brand/mark";
import { cream, deep, ink, maroon } from "../theme";

/** How the key art sits behind a scene. Templates keyframe this per scene type. */
export interface Look {
  /** Background blur in px: 0 on title scenes, high behind glass. */
  blur: number;
  /** 0 → art as is, 1 → darkened for legible text. */
  dim: number;
  /** Camera push into the art, 0..1. */
  push: number;
  /** Visibility of the W, 0..1. */
  mark: number;
}

const { width: ART_W, height: ART_H } = MARK_VIEWBOX;

/**
 * The 11th-edition key art (this_year_background_theme.svg) rebuilt from its three layers so they can move apart:
 * sky, the W blended hard-light over it, and the mountain cut-out in front. Archive editions use their supplied image.
 */
export const Scenery: React.FC<{ look: Look; draw: number; image?: string; contrast?: number; still?: boolean }> = ({ look, draw, image, contrast = 1, still = false }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;

  // A post (4:5) covers with the 3:4 art. A story (9:16) is width-bound instead, so the W keeps its sides: the art
  // sits high and the frame below it falls into the dark ground the text stands on.
  const story = height / width > 1.5;
  // `still` keeps the art at its opening framing: nothing drifts, moves or scales between scene changes.
  const push = still ? 0 : look.push;
  const zoom = 1.04 + 0.08 * push + (still ? 0 : 0.03 * t);
  const scale = (story ? (width / ART_W) * 1.11 : Math.max(width / ART_W, height / ART_H)) * zoom;
  const artW = ART_W * scale;
  const artH = ART_H * scale;
  const left = (width - artW) / 2;
  const top = (story ? height * 0.075 : (height - artH) / 2) - 0.03 * artH * push;

  const skyDrift = still ? 0 : -t * 0.035 * artH;
  const mountainLift = still ? 0 : -0.02 * artH * look.push - t * 0.012 * artH;
  const markLift = still ? 0 : -0.008 * artH * look.push - t * 0.02 * artH;

  const box: React.CSSProperties = { position: "absolute", left: 0, width: artW, height: artH };
  const blur = image ? look.blur * 0.22 : look.blur;
  const filter = `blur(${blur}px)${contrast === 1 ? "" : ` contrast(${contrast})`}`;

  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, #7F9DBB 0%, #F2B57E 60%, ${maroon(1)} 100%)` }}>
      {image ? (
        <Img src={staticFile(image)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${still ? 1.02 : 1.02 + t * 0.025 + look.push * 0.015})`, filter }} />
      ) : <div
        style={{
          position: "absolute",
          left,
          top,
          width: artW,
          height: artH,
          filter,
        }}
      >
        <Img src={staticFile("brand/sky.jpg")} style={{ ...box, top: -140 * scale + skyDrift, height: artH * 1.06 }} />
        <svg
          viewBox={`0 0 ${ART_W} ${ART_H}`}
          style={{ ...box, top: markLift, mixBlendMode: "hard-light", opacity: look.mark }}
        >
          {MARK_PATHS.map((d, i) => (
            <path key={i} d={d} fill={ink.mark} fillRule="evenodd" fillOpacity={Math.min(1, draw * 1.6 - 0.4 - i * 0.05)} />
          ))}
        </svg>
        <svg viewBox={`0 0 ${ART_W} ${ART_H}`} style={{ ...box, top: markLift, opacity: look.mark }}>
          {MARK_PATHS.map((d, i) => {
            const p = Math.min(1, Math.max(0, draw * 1.25 - i * 0.12));
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={cream(0.95 * (1 - Math.max(0, draw - 0.75) * 3.2))}
                strokeWidth={1.1}
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - p}
                style={{ filter: `drop-shadow(0 0 4px ${cream(0.8)})` }}
              />
            );
          })}
        </svg>
        <Img src={staticFile("brand/mountain.png")} style={{ ...box, top: mountainLift }} />
        <div style={{ ...box, top: artH * 0.7, height: artH * 0.3 + 2, background: `linear-gradient(180deg, transparent, ${deep(1)})` }} />
      </div>}
      {!image && <div style={{ position: "absolute", left: 0, right: 0, top: top + artH * 0.99, bottom: 0, background: deep(1) }} />}
      {/* Grade: maroon shadows, darker toward the edges and wherever text sits. */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${deep(0.3 + 0.3 * look.dim)} 0%, ${deep(0.04 + 0.34 * look.dim)} 30%, ${deep(0.3 + 0.36 * look.dim)} 55%, ${deep(0.72 + 0.2 * look.dim)} 78%, ${deep(0.9 + 0.08 * look.dim)} 100%)`,
        }}
      />
      <AbsoluteFill
        style={{ background: `radial-gradient(120% 80% at 50% 35%, transparent 45%, ${deep(0.55)} 100%)` }}
      />
    </AbsoluteFill>
  );
};

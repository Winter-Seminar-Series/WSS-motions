import React from "react";
import { AbsoluteFill, Audio, getStaticFiles, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import defaultConfig from "../../data/templates/poster-reveal.json";
import layout from "../../public/poster-reveal/layout.json";
import { clamp, easeInOut, easeOut, land, mix, pop, ramp } from "../anim";
import { Snow } from "../components/Atmosphere";
import { cream, ink } from "../theme";
import { buildTimeline } from "../timeline";

interface Scene {
  type: "intro" | "title" | "offer" | "outro";
  duration: number;
}

export interface PosterRevealConfig {
  video: { fps: number; bpm: number };
  scenes: Scene[];
}

export type PosterRevealProps = { config: PosterRevealConfig };

export const posterRevealDefaults: PosterRevealProps = { config: defaultConfig as PosterRevealConfig };

export const posterRevealTimeline = ({ config }: PosterRevealProps) => buildTimeline(config.scenes, config.video.fps);

/** The poster's own canvas; the video is the same shape, so its last frame is the poster. */
export const POSTER = { width: 2187, height: 3094 };
export const POSTER_FORMAT = { width: 1080, height: Math.round((1080 * POSTER.height) / POSTER.width / 2) * 2 };

const layer = (name: string) => staticFile(`poster-reveal/${name}`);

/** A full-canvas layer of the poster, in poster coordinates. */
const Layer: React.FC<{ name: string; style?: React.CSSProperties }> = ({ name, style }) => (
  <Img src={layer(`${name}.svg`)} style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height, ...style }} />
);

/** Rises into place: translate, fade and a blur that settles to exactly nothing. */
const rise = (p: number, distance = 70, blur = 10): React.CSSProperties => ({
  opacity: Math.min(1, p * 1.4),
  transform: p >= 1 ? undefined : `translateY(${mix(p, distance, 0)}px)`,
  filter: p >= 1 ? undefined : `blur(${mix(p, blur, 0)}px)`,
});

/** Scale about a point of the poster (a pill's centre), settling to no transform at all. */
const popAt = (p: number, x: number, y: number, from = 0.82): React.CSSProperties => ({
  opacity: Math.min(1, p * 1.6),
  transformOrigin: `${x}px ${y}px`,
  transform: p >= 1 ? undefined : `scale(${mix(Math.min(p, 1.2), from, 1)})`,
});

export const PosterReveal: React.FC<PosterRevealProps> = (props) => {
  const frame = useCurrentFrame();
  const { width, durationInFrames } = useVideoConfig();
  const { slots } = posterRevealTimeline(props);
  const start = Object.fromEntries(slots.map((s) => [s.scene.type, s.from])) as Record<Scene["type"], number>;
  const k = width / POSTER.width;
  const music = "music/poster-reveal.wav";
  const hasMusic = getStaticFiles().some((f) => f.name === music);

  // --- Landscape: camera settles back from a close push while the W draws itself, as in the other templates ------
  const settle = interpolate(frame, [0, start.title + 40], [0, 1], { ...clamp, easing: easeInOut });
  const zoom = mix(settle, 1.16, 1);
  const skyY = mix(settle, -50, 0);
  const mountainY = mix(settle, 140, 0);
  const draw = interpolate(frame, [6, 81], [0, 1], { ...clamp, easing: easeInOut });

  // --- Typography and pills -------------------------------------------------------------------------------------
  const t = start.title;
  const o = start.offer;
  const end = start.outro;
  const code = layout.discount[1]?.text ?? "";
  const typeStart = o + 14;
  const typed = interpolate(frame, [typeStart, typeStart + code.length * 2], [0, code.length], clamp);
  const pillSheen = ramp(frame, typeStart + code.length * 2, 26);
  const glow = interpolate(frame, [typeStart + code.length * 2, typeStart + code.length * 2 + 8, end + 30], [0, 1, 0], clamp);

  return (
    <AbsoluteFill style={{ background: ink.deep, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height, transform: `scale(${k})`, transformOrigin: "0 0", overflow: "hidden" }}>
        {/* Landscape plates and the W, under one camera */}
        <div style={{ position: "absolute", inset: 0, transformOrigin: "1093px 1250px", transform: settle >= 1 ? undefined : `scale(${zoom})` }}>
          <Img src={layer("sky.png")} style={{ position: "absolute", left: 0, top: -504.133 + skyY, width: 2188.7, height: 2918.27 }} />
          <svg viewBox={`0 0 ${POSTER.width} ${POSTER.height}`} style={{ position: "absolute", inset: 0, width: POSTER.width, height: POSTER.height, mixBlendMode: "hard-light" }}>
            {layout.mark.map((d, i) => (
              <path key={i} d={d} fill="#4A3530" fillRule="evenodd" clipRule="evenodd" fillOpacity={Math.min(1, Math.max(0, draw * 1.6 - 0.4 - i * 0.05))} />
            ))}
          </svg>
          <svg viewBox={`0 0 ${POSTER.width} ${POSTER.height}`} style={{ position: "absolute", inset: 0, width: POSTER.width, height: POSTER.height }}>
            {layout.mark.map((d, i) => {
              const p = Math.min(1, Math.max(0, draw * 1.25 - i * 0.12));
              const alpha = 0.95 * (1 - Math.max(0, draw - 0.75) * 3.2);
              return alpha <= 0 ? null : (
                <path key={i} d={d} fill="none" stroke={cream(alpha)} strokeWidth={4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} style={{ filter: `drop-shadow(0 0 10px ${cream(0.8)})` }} />
              );
            })}
          </svg>
          <div style={{ position: "absolute", left: -151.965, top: 932.434 + mountainY, width: 2490.31, height: 2160.27, overflow: "hidden" }}>
            <Img src={layer("mountain.png")} style={{ position: "absolute", left: 0, top: -1162.64, width: 2490.31, height: 3322.94 }} />
          </div>
        </div>

        {/* Lower panel: the maroon gradient. The export's frosted backdrop is left out, as the poster renders it. */}
        <Layer name="panel" style={rise(ramp(frame, o - 26, 30, easeOut), 120, 0)} />

        {/* Discount pill, its two lines set live, the code typed in */}
        <Layer name="pill-discount" style={popAt(pop(frame, o, 13, 140), 1093.6, 2328.9)} />
        <svg viewBox={`0 0 ${POSTER.width} ${POSTER.height}`} style={{ position: "absolute", inset: 0, width: POSTER.width, height: POSTER.height, overflow: "visible" }}>
          <text
            x={layout.discount[0].x}
            y={layout.discount[0].y}
            textAnchor="middle"
            fontFamily="Raleway"
            fontWeight={layout.discount[0].weight}
            fontSize={layout.discount[0].size}
            fill="#F9EFD1"
            opacity={ramp(frame, o + 6, 14)}
          >
            {layout.discount[0].text}
          </text>
          <text
            x={layout.discount[1].x}
            y={layout.discount[1].y}
            textAnchor="middle"
            fontFamily="Raleway"
            fontWeight={layout.discount[1].weight}
            fontSize={layout.discount[1].size}
            fill="#F9EFD1"
            style={glow > 0 ? { filter: `drop-shadow(0 0 ${18 * glow}px rgba(249,239,209,${0.8 * glow}))` } : undefined}
          >
            {code.split("").map((ch, i) => (
              <tspan key={i} fillOpacity={Math.min(1, Math.max(0, typed - i))}>
                {ch}
              </tspan>
            ))}
          </text>
        </svg>
        {pillSheen > 0 && pillSheen < 1 && (
          <div style={{ position: "absolute", left: 417, top: 2212, width: 1353.21, height: 233.8, borderRadius: 117, overflow: "hidden", pointerEvents: "none" }}>
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.22) 50%, transparent 62%)", transform: `translateX(${mix(pillSheen, -110, 110)}%)` }} />
          </div>
        )}

        <Layer name="pill-mode" style={rise(land(frame, o + 34), 60, 8)} />
        <Layer name="pill-date" style={rise(land(frame, o + 39), 60, 8)} />
        <Layer name="register" style={rise(land(frame, o + 46), 60, 8)} />

        {/* Title */}
        <Layer name="shade" style={{ opacity: ramp(frame, t - 14, 30) }} />
        <Layer name="title-winter" style={rise(land(frame, t, 110), 90, 14)} />
        <Layer name="title-seminar" style={rise(land(frame, t + 6, 110), 90, 14)} />
        <Layer name="title-series" style={rise(land(frame, t + 12, 110), 90, 14)} />
        <Layer name="title-th" style={popAt(pop(frame, t + 22, 11, 170), 1094, 1454, 0.4)} />

        <Layer name="vignettes" />
        <Layer name="footer" style={rise(land(frame, end - 2), 50, 6)} />
        <Layer name="header" style={rise(land(frame, start.intro + 62), -40, 6)} />
      </div>

      {/* Snow over the build, gone before the poster settles */}
      <div style={{ position: "absolute", inset: 0, opacity: interpolate(frame, [end, end + 40], [1, 0], clamp) }}>
        <Snow intensity={0.8} />
      </div>
      {/* In from black */}
      <AbsoluteFill style={{ background: ink.deep, opacity: interpolate(frame, [0, 12], [1, 0], clamp), pointerEvents: "none" }} />
      {hasMusic && (
        <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 4, durationInFrames - 20, durationInFrames - 1], [0, 1, 1, 0], clamp)} />
      )}
    </AbsoluteFill>
  );
};

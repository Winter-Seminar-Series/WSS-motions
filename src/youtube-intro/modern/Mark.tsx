import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { clamp, mix, ramp } from "../../anim";
import { MARK_PATHS } from "../../brand/mark";
import { DEPTH, MARK_REST, type Camera } from "../camera";
import { ALL_FEET } from "../feet";
import { Plane } from "../Plane";
import { soft } from "./score";

export const MAROON = "#62281E";
/** The Λ between the feet of the W closes over the real summit. */
export const NOTCH = { x: 297.54, y: 344.11 };
export const MARK_SCALE = 1.5;
export const markTransform = `translate(${MARK_REST.x} ${MARK_REST.y}) scale(${MARK_SCALE}) translate(${-NOTCH.x} ${-NOTCH.y})`;

type Edge = [x0: number, x1: number, y: number];
export const BARS: { from: Edge; to: Edge; frames: number }[] = [
  { from: [208.4, 262.7, 418], to: [81, 134, 162], frames: 20 },
  { from: [333.9, 389.4, 418], to: [185.8, 239.1, 120], frames: 20 },
  { from: [207, 261.3, 418], to: [334.5, 390.3, 162], frames: 14 },
  { from: [332.7, 389, 162], to: [399, 452.5, 292], frames: 9 },
];
export const barPath = ({ from, to }: { from: Edge; to: Edge }, p: number) => {
  const [x0, x1, y] = [0, 1, 2].map((i) => mix(p, from[i], to[i]));
  return `M${from[0]} ${from[2]}L${from[1]} ${from[2]}L${x1} ${y}L${x0} ${y}Z`;
};
/** Pen strokes that uncover the two hairlines. */
export const PEN = ["M394.5 420L522.5 189L508.5 169L390 385.5L376 358.5L498.5 117", "M405 420L534 189L519.5 168L400.5 386L386.5 358L510.5 115"];

/** The whole mark, its feet carried on behind the ridge. */
const All: React.FC = () => <>{[...MARK_PATHS, ...ALL_FEET].map((d) => <path key={d} d={d} fillRule="evenodd" />)}</>;

/** A band of light that crosses the face of the W once, along its own slant. */
export const Gleam: React.FC<{ id: string; at: number; frames?: number }> = ({ id, at, frames = 34 }) => {
  const p = ramp(useCurrentFrame(), at, frames, soft);
  if (p <= 0 || p >= 1) return null;
  const x = mix(p, -140, 620);
  return (
    <>
      <clipPath id={id}>{MARK_PATHS.map((d) => <path key={d} d={d} clipRule="evenodd" />)}</clipPath>
      <g clipPath={`url(#${id})`}>
        <path d={`M${x} 110H${x + 26}L${x - 128} 425H${x - 154}Z`} fill="#FFE7C2" opacity={0.28} />
        <path d={`M${x + 38} 110H${x + 46}L${x - 108} 425H${x - 116}Z`} fill="#FFE7C2" opacity={0.36} />
      </g>
    </>
  );
};

const Stage: React.FC<{ camera: Camera; children: React.ReactNode }> = ({ camera, children }) => (
  <Plane camera={camera} depth={DEPTH.emblem}>
    <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible" }}>
      <g transform={markTransform} fill={MAROON}>{children}</g>
    </svg>
  </Plane>
);

/** The light that crosses the W after the lock, for a mark drawn elsewhere. */
export const MarkGleam: React.FC<{ camera: Camera; id: string; at: number }> = ({ camera, id, at }) => (
  <Stage camera={camera}><Gleam id={id} at={at} /></Stage>
);

const CUTS = [480, 362, 300, 238, 176, 110];
/** The W in five level slices that fly in from both sides, feet first; each stops dead on its hit. */
export const MarkSlices: React.FC<{ camera: Camera; hits: number[]; lock: number }> = ({ camera, hits, lock }) => {
  const frame = useCurrentFrame();
  const whole = frame >= lock;
  return (
    <Stage camera={camera}>
      {whole ? <All /> : hits.map((at, i) => {
        const start = at - 11;
        if (frame < start) return null;
        const p = interpolate(frame, [start, at], [0, 1], { ...clamp, easing: (t) => 1 - (1 - t) ** 2.6 });
        const side = i % 2 ? -1 : 1;
        return (
          <g key={at}>
            <clipPath id={`slice-${i}`}><rect x={-1400} y={CUTS[i + 1]} width={3400} height={CUTS[i] - CUTS[i + 1] + 0.4} /></clipPath>
            <g clipPath={`url(#slice-${i})`}>
              {/* Echoes trail the slice while it is fast. */}
              {[0.1, 0.05].map((lag, k) => <g key={lag} opacity={0.16 + k * 0.1} transform={`translate(${side * 1150 * Math.min(1, 1 - p + lag * (1 - p) * 4)} 0)`}><All /></g>)}
              <g transform={`translate(${side * 1150 * (1 - p)} 0)`}><All /></g>
            </g>
          </g>
        );
      })}
      <Gleam id="slices-gleam" at={lock + 2} />
    </Stage>
  );
};

const LAYERS = 30;
/** The W as a solid body: the official face in front, its thickness running back toward the vanishing point. */
export const MarkSolid: React.FC<{ camera: Camera; rise: number; lock: number }> = ({ camera, rise, lock }) => {
  const frame = useCurrentFrame();
  const p = ramp(frame, rise, lock - rise, (t) => 1 - (1 - t) ** 3);
  if (frame < rise) return null;
  const lift = mix(p, 520, 0);
  // Deep while it rises, a fine edge of light at rest.
  const depth = mix(ramp(frame, lock - 12, 60, soft), 0.15, 0.05);
  const eye = { x: 960 - camera.x, y: 540 - camera.y - lift };
  return (
    <Plane camera={camera} depth={DEPTH.emblem}>
      <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible" }}>
        <defs>
          <linearGradient id="solid-face" gradientUnits="userSpaceOnUse" x1={0} y1={420} x2={0} y2={118}><stop stopColor="#743426" /><stop offset="0.6" stopColor={MAROON} /></linearGradient>
        </defs>
        <g transform={`translate(0 ${lift})`}>
          {Array.from({ length: LAYERS }, (_, i) => {
            const back = 1 - i / LAYERS;
            const s = 1 / (1 + depth * back);
            const tone = (a: number, b: number) => Math.round(mix(back, a, b));
            return (
              <g key={i} transform={`translate(${eye.x} ${eye.y}) scale(${s}) translate(${-eye.x} ${-eye.y})`} fill={`rgb(${tone(214, 128)},${tone(140, 66)},${tone(98, 48)})`}>
                <g transform={markTransform}><All /></g>
              </g>
            );
          })}
          <g transform={markTransform} fill="url(#solid-face)"><All /><Gleam id="solid-gleam" at={lock + 2} frames={40} /></g>
        </g>
      </svg>
    </Plane>
  );
};

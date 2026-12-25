import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { clamp, mix, ramp } from "../anim";
import { MARK_PATHS } from "../brand/mark";
import { DEPTH, MARK_REST, beats, type Camera } from "./camera";
import { FEET } from "./feet";
import { ART_SCALE, artLeft, artTop } from "./Landscape";
import { useLook } from "./look";
import { Plane } from "./Plane";
import ridge from "./ridge.json";

const CREAM = "#F9EFD1";

/** The W's own geometry, in the coordinates of MARK_PATHS. Its notch, the Λ between its feet, is a small summit. */
const NOTCH = { x: 297.54, y: 344.11 };
const MARK_SCALE = 1.5;

/**
 * The W is four bars at one angle and its mirror image, plus the pair of hairlines. Each bar is [the edge it grows
 * from, the edge it grows to], close to the outline so it uncovers nothing of the bars it crosses; both are level, so a growing bar always ends in the logo's own horizontal cut.
 */
type Edge = [x0: number, x1: number, y: number];
const BARS: { key: "left" | "middle" | "right" | "fold"; from: Edge; to: Edge; frames: number }[] = [
  { key: "left", from: [208.4, 262.7, 418], to: [81, 134, 162], frames: 28 },
  { key: "middle", from: [333.9, 389.4, 418], to: [185.8, 239.1, 120], frames: 26 },
  { key: "right", from: [207, 261.3, 418], to: [334.5, 390.3, 162], frames: 17 },
  { key: "fold", from: [332.7, 389, 162], to: [399, 452.5, 292], frames: 11 },
];
const grow = ({ from, to }: { from: Edge; to: Edge }, p: number) => {
  const [x0, x1, y] = [0, 1, 2].map((i) => mix(p, from[i], to[i]));
  return `M${from[0]} ${from[2]}L${from[1]} ${from[2]}L${x1} ${y}L${x0} ${y}Z`;
};

/** The hairlines as one stroke of the pen each, from behind the mountain up, around and back up to their tips. */
const LINES = ["M394.5 420L522.5 189L508.5 169L390 385.5L376 358.5L498.5 117", "M405 420L534 189L519.5 168L400.5 386L386.5 358L510.5 115"];

/** The first two bars glide into place; the third arrives with purpose, because the fourth folds out of its end. */
const glide = Easing.bezier(0.25, 0.6, 0.15, 1);
const arrive = Easing.bezier(0.3, 0.45, 0.5, 1);
const pen = Easing.bezier(0.45, 0.05, 0.15, 1);

/** Sunrays behind the summit, already at the angles the bars will take, reaching past them into the sky. */
const Rays: React.FC<{ frame: number }> = ({ frame }) => {
  const strength = useLook().rays.power;
  const { summit, lock } = beats;
  const rays = [
    { edge: [207, 262.5, 418], to: [-43, 12, -86], at: summit - 14, power: 0.9 },
    { edge: [332, 390.5, 418], to: [82, 140.5, -86], at: summit - 8, power: 0.75 },
    { edge: [206, 263, 418], to: [456, 513, -86], at: summit - 11, power: 1 },
    { edge: [376, 404, 418], to: [626, 654, -86], at: summit - 5, power: 0.8 },
  ];
  const fade = 1 - ramp(frame, lock - 16, 30, Easing.inOut(Easing.quad));
  if (fade <= 0) return null;
  return (
    <g style={{ filter: "blur(5px)", mixBlendMode: "screen" }}>
      {rays.map(({ edge, to, at, power }, i) => {
        const p = ramp(frame, at, 34, Easing.bezier(0.3, 0.2, 0.2, 1));
        return <path key={i} d={`M${edge[0]} ${edge[2]}L${edge[1]} ${edge[2]}L${to[1]} ${to[2]}L${to[0]} ${to[2]}Z`} fill="url(#yt-ray)" opacity={p * fade * power * strength} />;
      })}
    </g>
  );
};

/**
 * The official mark, risen out of the landscape with the light and settled as a solid. `lockAt` moves the whole entrance,
 * so that it locks on another frame than this intro's own.
 */
export const Emblem: React.FC<{ camera: Camera; lockAt?: number }> = ({ camera, lockAt = beats.lock }) => {
  const frame = useCurrentFrame() + beats.lock - lockAt;
  const { strokes, summit, lock } = beats;
  const { rays, mark } = useLook();
  // It climbs from behind the ridge and comes to rest exactly on the lock.
  const lift = mix(ramp(frame, summit - 6, lock - summit + 6, Easing.bezier(0.3, 0.3, 0.12, 1)), 92, 0);
  const solid = ramp(frame, summit + 8, lock - summit, Easing.inOut(Easing.quad));
  return (
    <Plane camera={camera} depth={DEPTH.emblem}>
      <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible" }}>
        <defs>
          <linearGradient id="yt-ray" gradientUnits="userSpaceOnUse" x1={0} y1={400} x2={0} y2={-86}>
            <stop stopColor={rays.near} stopOpacity={0.95} />
            <stop offset="0.45" stopColor={rays.middle} stopOpacity={0.5} />
            <stop offset="1" stopColor={rays.far} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="yt-light" gradientUnits="userSpaceOnUse" x1={0} y1={418} x2={0} y2={118}>
            <stop stopColor={mark.foot} />
            <stop offset="0.55" stopColor={mark.body} />
            <stop offset="1" stopColor={mark.body} />
          </linearGradient>
          <clipPath id="yt-bars">
            {BARS.map((bar) => (
              <path key={bar.key} d={grow(bar, ramp(frame, strokes[bar.key], bar.frames, bar.frames < 20 ? arrive : glide))} />
            ))}
          </clipPath>
          {LINES.map((d, i) => (
            <mask key={i} id={`yt-line-${i}`} maskUnits="userSpaceOnUse" x={360} y={100} width={190} height={330}>
              <path d={d} fill="none" stroke="#fff" strokeWidth={9.6} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(frame, strokes.lines + i * 3, lock - strokes.lines, pen)} />
            </mask>
          ))}
        </defs>
        <g transform={`translate(${MARK_REST.x} ${MARK_REST.y + lift}) scale(${MARK_SCALE}) translate(${-NOTCH.x} ${-NOTCH.y})`}>
          <Rays frame={frame} />
          {/* One opacity for the whole mark, so its parts never show through each other. */}
          <g fill="url(#yt-light)" opacity={mix(solid, ...mark.opacity)}>
            <path d={MARK_PATHS[2]} fillRule="evenodd" clipPath={frame >= lock ? undefined : "url(#yt-bars)"} />
            {/* Behind the ridge every stroke goes on, so no foot ends above the rock. */}
            {frame > strokes.left && <path d={FEET.left} />}
            {frame > strokes.middle && <path d={FEET.right} />}
            {FEET.lines.map((d, i) => frame > strokes.lines + i * 3 && <path key={d} d={d} />)}
            {/* Once drawn, the bars and the hairlines are the untouched official outlines. */}
            {LINES.map((_, i) => (
              <path key={i} d={MARK_PATHS[i]} fillRule="evenodd" mask={frame >= lock + 4 ? undefined : `url(#yt-line-${i})`} />
            ))}
          </g>
        </g>
      </svg>
    </Plane>
  );
};

const skyline = ridge.points.map(([x, y]) => [artLeft + x * ART_SCALE, artTop + y * ART_SCALE] as const);
const peakIndex = ridge.points.findIndex(([x]) => x === ridge.peak[0]);
const toPath = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
/** The mountain's real skyline, from each side up to the summit. */
const SLOPES = [toPath(skyline.slice(0, peakIndex + 1)), toPath(skyline.slice(peakIndex).reverse())];

/** First light climbing the ridge from both sides until it meets at the summit. */
export const RidgeLight: React.FC<{ camera: Camera }> = ({ camera }) => {
  const frame = useCurrentFrame();
  const { ridge: start, summit } = beats;
  const head = interpolate(frame, [start, summit], [0.12, 1], { ...clamp, easing: Easing.bezier(0.5, 0.05, 0.45, 1) });
  const leave = 1 - ramp(frame, summit - 2, 20, Easing.inOut(Easing.quad));
  const appear = ramp(frame, start, 16, Easing.out(Easing.quad));
  if (appear <= 0 || leave <= 0) return null;
  // A tapering trail: the same light, shorter and brighter toward its head.
  const trail = [
    { length: 0.42, width: 1.4, opacity: 0.22 },
    { length: 0.24, width: 1.7, opacity: 0.35 },
    { length: 0.11, width: 2, opacity: 0.65 },
    { length: 0.035, width: 2.3, opacity: 1 },
  ];
  return (
    <Plane camera={camera} depth={DEPTH.summit}>
      <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible", opacity: appear * leave, filter: `drop-shadow(0 0 5px rgba(255,214,150,0.75))` }}>
        {SLOPES.map((d, side) => (
          <g key={side} fill="none" stroke={CREAM} strokeLinejoin="round" strokeLinecap="round">
            {trail.map(({ length, width, opacity }) => {
              const from = Math.max(0, head - length);
              return <path key={length} d={d} pathLength={1} strokeWidth={width} opacity={opacity} strokeDasharray={`${head - from} 2`} strokeDashoffset={-from} />;
            })}
          </g>
        ))}
      </svg>
    </Plane>
  );
};

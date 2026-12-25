import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { mix, ramp } from "../../anim";
import { DEPTH, type Camera } from "../camera";
import { Emblem } from "../Emblem";
import { LOOKS, LookContext } from "../look";
import { Plane } from "../Plane";
import { Birds } from "./Life";
import { MAROON, MarkGleam } from "./Mark";
import { contour, cruise, hit, snap, soft, track } from "./score";
import { Eleven, Title } from "./Title";
import { World, leftSlope, rightSlope, toPath } from "./World";

const LEAN = 126.1 / 253.3;
const PAPER = "#F9EFD1";

/** Points at even steps along the slope, and how much of it lies below each. */
const stations = (() => {
  const lengths = [0];
  for (let i = 1; i < leftSlope.length; i++) lengths.push(lengths[i - 1] + Math.hypot(leftSlope[i][0] - leftSlope[i - 1][0], leftSlope[i][1] - leftSlope[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const along = (share: number) => Math.max(1, lengths.findIndex((l) => l >= share * total - 1e-6));
  const at = Array.from({ length: 11 }, (_, n) => {
    const share = 0.2 + 0.8 * (n / 10);
    return { point: leftSlope[along(share)], share };
  });
  return Object.assign(at, { head: (share: number) => leftSlope[along(share)] });
})();
/** How much of the slope the pen has climbed. */
const climbedAt = (frame: number) => track(frame, [0, ...contour.ticks, contour.summit], [0.08, ...stations.map((s) => s.share), 1], soft);

/** The ascent: a pen follows the real ridge, and marks eleven stations on its way to the summit. */
const Ascent: React.FC<{ camera: Camera }> = ({ camera }) => {
  const frame = useCurrentFrame();
  const { ticks, summit, bands } = contour;
  const climbed = climbedAt(frame);
  const down = ramp(frame, 36, summit - 34, cruise);
  const leave = 1 - ramp(frame, bands[1] - 2, 8, soft);
  if (leave <= 0) return null;
  const head = stations.head(climbed);
  return (
    <Plane camera={camera} depth={DEPTH.summit}>
      <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible", opacity: leave }}>
        <g fill="none" stroke={MAROON} strokeLinejoin="round" strokeLinecap="round">
          <path d={toPath(leftSlope)} strokeWidth={4} pathLength={1} strokeDasharray={`${climbed} 2`} />
          <path d={toPath(rightSlope)} strokeWidth={2.4} pathLength={1} strokeDasharray={`${down} 2`} opacity={down > 0 ? 1 : 0} />
        </g>
        {stations.map(({ point: [x, y] }, i) => {
          const p = ramp(frame, ticks[i] - 1, 10, snap);
          if (p <= 0) return null;
          const last = i === 10;
          const reach = (last ? 150 : 58) * p;
          const tone = last ? "#C4552F" : MAROON;
          return (
            <g key={i}>
              {/* Every flag leans like the W. */}
              <path d={`M${x} ${y - 6}l${-reach * LEAN} ${-reach}`} stroke={tone} strokeWidth={last ? 4 : 2.2} />
              <circle cx={x} cy={y} r={(last ? 9 : 5.5) * p} fill={PAPER} stroke={tone} strokeWidth={last ? 4 : 2.4} />
              <text x={x - reach * LEAN - (last ? 14 : 8)} y={y - reach - 12} textAnchor="middle" fill={tone} opacity={p} fontFamily="Raleway" fontWeight={700} fontSize={last ? 68 : 26} style={{ fontVariantNumeric: "lining-nums tabular-nums" }}>{String(i + 1).padStart(2, "0")}</text>
              {frame < ticks[i] + 16 && <circle cx={x} cy={y} r={mix(ramp(frame, ticks[i], 16), 8, last ? 90 : 38)} fill="none" stroke={tone} strokeWidth={2} opacity={1 - ramp(frame, ticks[i], 16)} />}
            </g>
          );
        })}
        {frame < summit && <circle cx={head[0]} cy={head[1]} r={6} fill="#C4552F" />}
      </svg>
    </Plane>
  );
};

/** The bright look, with a W that ends fully solid. */
const LOOK = { ...LOOKS.bright, mark: { ...LOOKS.bright.mark, opacity: [0.86, 1] as [number, number] } };

const COUNT = 8;
const REACH = 1080 * LEAN;
const STEP = (1920 + REACH) / COUNT;
/** Which band opens on which hit; the one under the 11 waits until it has been read. */
const ORDER = [5, 1, 6, 3, 0, 4, 2, 7];

/** "Contour": the mountain is surveyed in ink, eleven stations to the top, and the painting slides in over its drawing. */
export const Contour: React.FC = () => {
  const frame = useCurrentFrame();
  const { bands, lock, title, summit } = contour;
  const push = 14 * hit(frame, summit, 7) + 18 * hit(frame, lock, 8);
  const go = track(frame, [0, 150], [1, 0], cruise);
  const camera: Camera = { forward: 250 * go + push, x: 210 * go, y: -20 * go };
  // The W enters as in the first intro: rays, then bar after bar gliding up out of the mountain.
  const mark = <LookContext.Provider value={LOOK}><Emblem camera={camera} lockAt={lock} /></LookContext.Provider>;
  const open = bands.map((at) => ramp(frame, at - 1, 15, snap));
  const band = (n: number, p: number) => {
    // Alternate bands open from the top and from the bottom, along their own slant.
    const x = n * STEP - REACH;
    const [y0, y1] = n % 2 ? [1080 * (1 - p), 1080] : [0, 1080 * p];
    return `M${x + y0 * LEAN} ${y0}L${x + STEP + 1 + y0 * LEAN} ${y0}L${x + STEP + 1 + y1 * LEAN} ${y1}L${x + y1 * LEAN} ${y1}Z`;
  };
  const all = frame >= bands[7] + 14;
  // The engraving follows the pen up, then runs down the far side.
  const wipe = stations.head(climbedAt(frame))[0] - 130 + 1500 * ramp(frame, 38, summit - 36, soft);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      {!all && (
        <>
          <World
            camera={camera} plates="ink"
            heroStyle={{ maskImage: `linear-gradient(100deg, #000 ${wipe}px, transparent ${wipe + 260}px)` }}
            restStyle={{ opacity: ramp(frame, 0, 40, soft) }}
          >
            {mark}
          </World>
          <Ascent camera={camera} />
        </>
      )}
      {frame >= bands[0] && (
        <AbsoluteFill style={{ clipPath: all ? undefined : `path("${bands.map((_, i) => band(ORDER[i], open[i])).join("")}")` }}>
          <World camera={camera} contours={0.34 * ramp(frame, lock, 40, soft)} sky={<Birds from={128} x={1390} y={128} scale={0.85} speed={1.7} />}>
            {mark}
            <MarkGleam camera={camera} id="contour-gleam" at={lock + 4} />
          </World>
        </AbsoluteFill>
      )}
      {/* The seams between the bands: cut paper, gone once the picture is whole. */}
      {frame < lock + 14 && (
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: 1 - ramp(frame, lock, 14, soft) }}>
          {bands.map((at, i) => {
            const p = open[i];
            if (p <= 0) return null;
            const x = ORDER[i] * STEP - REACH;
            const [y0, y1] = ORDER[i] % 2 ? [1080 * (1 - p), 1080] : [0, 1080 * p];
            return [0, STEP].map((dx) => <path key={`${at}-${dx}`} d={`M${x + dx + y0 * LEAN} ${y0}L${x + dx + y1 * LEAN} ${y1}`} stroke={PAPER} strokeWidth={5} />);
          })}
        </svg>
      )}
      <Title kind="ink" hits={title} />
      <Eleven from={title[4]} step={15 / 8} />
    </AbsoluteFill>
  );
};

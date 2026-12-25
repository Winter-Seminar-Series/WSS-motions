import React from "react";
import { useCurrentFrame } from "remotion";
import edition from "../../../data/edition.json";
import { mix, ramp } from "../../anim";
import { TITLE } from "../title";
import { MAROON } from "./Mark";
import { snap, soft } from "./score";

const SCALE = 0.56;
const LEFT = 1098;
const WIDTH = 909 * SCALE;
const TOP = 301;
const LEAN = 126.1 / 253.3;

/** ink: outlined by the pen, then filled. slice: two halves meet. rise: each line climbs out from behind an edge. */
export type TitleStyle = "ink" | "slice" | "rise";

const Line: React.FC<{ id: string; at: number; kind: TitleStyle; top: number; height: number; index: number; children: React.ReactNode }> = ({ id, at: hit, kind, top, height, index, children }) => {
  const frame = useCurrentFrame();
  const at = hit - 1; // so it is already there on the hit
  if (frame <= at) return null;
  const box = { x: LEFT - 30, width: WIDTH + 60 };
  if (kind === "ink") {
    const draw = ramp(frame, at, 20, soft);
    const fill = ramp(frame, at + 7, 18, soft);
    if (fill >= 1) return <g>{children}</g>;
    const run = height * LEAN + 60;
    const edge = mix(fill, box.x - run, box.x + box.width + run);
    return (
      <>
        <clipPath id={id}><path d={`M${box.x - 400} ${top - 10}H${edge}L${edge + height * LEAN} ${top + height + 10}H${box.x - 400}Z`} /></clipPath>
        <g fill="none" stroke={MAROON} strokeWidth={2.4} strokeDasharray={`${draw * 900} 900`}>{children}</g>
        <g clipPath={`url(#${id})`}>{children}</g>
      </>
    );
  }
  const p = ramp(frame, at, 16, snap);
  if (p >= 0.9995) return <g>{children}</g>;
  if (kind === "slice") {
    const half = top + height * 0.52;
    const way = (index % 2 ? -1 : 1) * (1 - p) * 420;
    return (
      <>
        <clipPath id={`${id}-a`}><rect x={box.x - 500} y={top - 14} width={2200} height={half - top + 14} /></clipPath>
        <clipPath id={`${id}-b`}><rect x={box.x - 500} y={half} width={2200} height={height} /></clipPath>
        <g opacity={Math.min(1, p * 1.5)}>
          <g clipPath={`url(#${id}-a)`}><g transform={`translate(${way} 0)`}>{children}</g></g>
          <g clipPath={`url(#${id}-b)`}><g transform={`translate(${-way} 0)`}>{children}</g></g>
        </g>
      </>
    );
  }
  return (
    <>
      <clipPath id={id}><rect x={box.x - 40} y={top - 12} width={box.width + 120} height={height + 14} /></clipPath>
      <g clipPath={`url(#${id})`}><g transform={`translate(0 ${(1 - p) * (height + 20)})`}>{children}</g></g>
    </>
  );
};

const line = (d: string) => <path d={d} vectorEffect="non-scaling-stroke" transform={`translate(${LEFT} ${TOP}) scale(${SCALE}) translate(-637 -1540)`} />;

/** "11th / Winter / Seminar / Series" in the poster's lettering and the host, one line on each hit. */
export const Title: React.FC<{ kind: TitleStyle; hits: number[] }> = ({ kind, hits }) => (
  <svg width={1920} height={1080} fill={MAROON} style={{ position: "absolute", inset: 0 }}>
    <Line id="mt-11" kind={kind} at={hits[0]} index={0} top={228} height={50}>
      <path d={TITLE.th} vectorEffect="non-scaling-stroke" transform={`translate(${LEFT + 1} 230) scale(0.66) translate(-1014.7 -1424)`} />
    </Line>
    <Line id="mt-winter" kind={kind} at={hits[0]} index={1} top={TOP} height={92}>{line(TITLE.winter)}</Line>
    <Line id="mt-seminar" kind={kind} at={hits[1]} index={2} top={TOP + 108} height={95}>{line(TITLE.seminar)}</Line>
    <Line id="mt-series" kind={kind} at={hits[2]} index={3} top={TOP + 220} height={95}>{line(TITLE.series)}</Line>
    <Line id="mt-host" kind={kind === "ink" ? "rise" : kind} at={hits[3]} index={4} top={650} height={40}>
      <text x={LEFT + 1} y={677} fontFamily="Raleway" fontSize={31} textLength={WIDTH - 2} style={{ fontVariantNumeric: "lining-nums" }}>
        <tspan fontWeight={700}>{edition.university.replace(/ of .*/, "")}</tspan>
        <tspan fontWeight={450}>{edition.university.match(/ of .*/)?.[0]}</tspan>
      </text>
    </Line>
  </svg>
);

/** Eleven strokes at the angle of the W, one for every edition; the eleventh is this one. */
export const Eleven: React.FC<{ from: number; step?: number }> = ({ from, step = 1.5 }) => {
  const frame = useCurrentFrame();
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      {Array.from({ length: 11 }, (_, i) => {
        const p = ramp(frame, from - 1 + i * step, 12, snap);
        const last = i === 10;
        const x = LEFT + 3 + i * 24;
        const h = (last ? 30 : 20) * p;
        return <path key={i} d={`M${x} 742l${h * LEAN} ${-h}`} stroke={last ? "#C4552F" : MAROON} strokeWidth={last ? 5 : 3} opacity={p > 0 ? (last ? 1 : 0.75) : 0} />;
      })}
    </svg>
  );
};

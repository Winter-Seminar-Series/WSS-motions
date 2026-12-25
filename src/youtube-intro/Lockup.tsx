import React from "react";
import { Easing, useCurrentFrame } from "remotion";
import { mix, ramp } from "../anim";
import edition from "../../data/edition.json";
import { beats } from "./camera";
import { useLook } from "./look";
import { TITLE } from "./title";

/** Poster units to pixels, and where the title block stands: its foot level with the feet of the W. */
const SCALE = 0.56;
const LEFT = 1098;
const WIDTH = 909 * SCALE;
const BOX = { x: 637, top: 1540 };
const TITLE_TOP = 301;
/** Run over rise of the W's bars: the title is uncovered along the same slant. */
const SLANT = 126.1 / 253.3;

const sweep = Easing.bezier(0.3, 0.1, 0.1, 1);

/** Uncovers its children left to right behind a soft edge that leans like the W, while they glide the last few pixels. */
const Uncover: React.FC<{ id: string; delay: number; frames?: number; children: React.ReactNode; top: number; height: number }> = ({ id, delay, frames = 24, children, top, height }) => {
  const frame = useCurrentFrame();
  const p = ramp(frame, delay, frames, sweep);
  if (p <= 0) return null;
  if (p >= 1) return <g>{children}</g>;
  const soft = 130;
  const run = height * SLANT;
  const edge = mix(p, LEFT - soft - run, LEFT + WIDTH + run + 20);
  return (
    <>
      <defs>
        {/* Perpendicular to the slant, so the edge itself lies along it. */}
        <linearGradient id={`${id}-edge`} gradientUnits="userSpaceOnUse" x1={edge} y1={top + height} x2={edge + soft} y2={top + height + soft * SLANT}>
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id={id} maskUnits="userSpaceOnUse" x={LEFT - 80} y={top - 20} width={WIDTH + 200} height={height + 40}>
          <rect x={LEFT - 80} y={top - 20} width={WIDTH + 200} height={height + 40} fill={`url(#${id}-edge)`} />
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <g transform={`translate(${mix(p, -22, 0)} 0)`}>{children}</g>
      </g>
    </>
  );
};

const line = (d: string) => <path d={d} transform={`translate(${LEFT} ${TITLE_TOP}) scale(${SCALE}) translate(${-BOX.x} ${-BOX.top})`} />;

/** "11th / Winter / Seminar / Series", in the poster's own lettering, and the host below it. */
export const Lockup: React.FC = () => {
  const t = beats.title;
  return (
    <svg width={1920} height={1080} fill={useLook().title} style={{ position: "absolute", inset: 0 }}>
      <Uncover id="yt-11" delay={t} top={225} height={50} frames={20}>
        {/* Centred on the poster; here it hangs from the left edge like the lines below. */}
        <path d={TITLE.th} transform={`translate(${LEFT + 1} 230) scale(0.66) translate(-1014.7 -1424)`} />
      </Uncover>
      <Uncover id="yt-winter" delay={t + 2} top={TITLE_TOP} height={95}>{line(TITLE.winter)}</Uncover>
      <Uncover id="yt-seminar" delay={t + 5} top={TITLE_TOP + 110} height={95}>{line(TITLE.seminar)}</Uncover>
      <Uncover id="yt-series" delay={t + 8} top={TITLE_TOP + 220} height={95}>{line(TITLE.series)}</Uncover>
      <Uncover id="yt-host" delay={t + 13} top={650} height={40}>
        <text x={LEFT + 1} y={677} fontFamily="Raleway" fontSize={31} textLength={WIDTH - 2} style={{ fontVariantNumeric: "lining-nums" }}>
          <tspan fontWeight={700}>{edition.university.replace(/ of .*/, "")}</tspan>
          <tspan fontWeight={450}>{edition.university.match(/ of .*/)?.[0]}</tspan>
        </text>
      </Uncover>
    </svg>
  );
};

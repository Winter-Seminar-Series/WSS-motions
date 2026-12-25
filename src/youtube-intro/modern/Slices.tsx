import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { mix, ramp } from "../../anim";
import { MARK_PATHS } from "../../brand/mark";
import type { Camera } from "../camera";
import { Birds, Leaves } from "./Life";
import { BARS, MarkSlices, PEN, barPath } from "./Mark";
import { cruise, hit, slam, slices, snap, track } from "./score";
import { Eleven, Title } from "./Title";
import { World } from "./World";

const GROUND = "#4A1A13";
/** The W fills the screen, centred, before the camera goes through it. */
const CENTRE = { x: 303, y: 268 };
const CROSSING = { x: 297.5, y: 253 };

/** What each bar looks at; every row is a cut. [forward, x, y] of its own camera. */
const SHOTS: [number, number, number][][] = [
  [[430, 640, -40], [250, 420, -470], [560, 330, -90], [180, -330, -260]],
  [[120, 60, -400], [600, 360, -40], [60, -420, -270], [420, 300, -130]],
  [[60, -260, 420], [330, 120, -330], [420, 250, -60], [500, 480, -200]],
];

/** "Slices": five views of the landscape inside the bars of a giant W, cut on the beat; then through the letter. */
export const Slices: React.FC = () => {
  const frame = useCurrentFrame();
  const { windows, cuts, through, slices: hits, lock, title } = slices;
  const inside = frame < through;
  const row = cuts.filter((c) => frame >= c).length;
  const since = frame - (row ? cuts[row - 1] : 0);

  // Out of the letter and back to the resting place, with a jolt from every slice that lands.
  const back = track(frame, [through - 24, through + 50], [1, 0], cruise);
  const jolt = hits.reduce((sum, at, i) => sum + (i === hits.length - 1 ? 24 : 9) * hit(frame, at, 5), 0);
  const camera: Camera = { forward: 520 * back + jolt, x: 330 * back, y: -80 * back };

  const zoom = ramp(frame, cuts[1] + 5, through - cuts[1] - 5, slam);
  const size = 3.3 * (1 + 0.05 * (frame / through)) * Math.exp(zoom * 3.6) * (1 + 0.035 * hit(frame, cuts[0], 5) + 0.035 * hit(frame, cuts[1], 5));
  const eye = { x: mix(Math.min(1, zoom * 3), CENTRE.x, CROSSING.x), y: mix(Math.min(1, zoom * 3), CENTRE.y, CROSSING.y) };
  const px = (d: string) => d.replace(/([ML])\s*([\d.-]+)[ ,]([\d.-]+)/g, (_, c, x, y) => `${c}${(960 + (x - eye.x) * size).toFixed(2)} ${(540 + (y - eye.y) * size).toFixed(2)}`);
  return (
    <AbsoluteFill style={{ background: GROUND }}>
      {inside ? (
        <>
          <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
            {/* The ground: the letter's own two angles, ruled fine. */}
            <defs>
              <pattern id="rule" width={34} height={68.3} patternUnits="userSpaceOnUse" patternTransform={`translate(${-frame * 1.1} 0)`}>
                <path d="M0 0L34 68.3M34 0L0 68.3" stroke="#7A3527" strokeWidth={1.3} opacity={0.55} />
              </pattern>
            </defs>
            <rect width={1920} height={1080} fill="url(#rule)" />
          </svg>
          {BARS.map((bar, i) => {
            const p = ramp(frame, windows[i] - (i ? 1 : 6), 15, snap);
            if (p <= 0) return null;
            const [f, x, y] = SHOTS[row][i];
            // All views have become one before the letter's edge crosses the middle of the screen.
            const own = 1 - ramp(frame, cuts[1] + 7, 15, cruise);
            const creep = since * 1.5;
            const view: Camera = { forward: mix(own, camera.forward, f + creep * 1.4), x: mix(own, camera.x, x - creep * (i % 2 ? 1 : -1)), y: mix(own, camera.y, y) };
            return (
              <AbsoluteFill key={i} style={{ clipPath: `path("${px(barPath(bar, p))}")` }}>
                <AbsoluteFill style={{ clipPath: `path("${px(HULLS[i])}")` }}><World camera={view} /></AbsoluteFill>
              </AbsoluteFill>
            );
          })}
          <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
            <g transform={`translate(960 540) scale(${size}) translate(${-eye.x} ${-eye.y})`}>
              {PEN.map((d, i) => (
                <React.Fragment key={i}>
                  <mask id={`win-pen-${i}`} maskUnits="userSpaceOnUse" x={360} y={100} width={190} height={330}>
                    <path d={d} fill="none" stroke="#fff" strokeWidth={9.6} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(frame, windows[3] + i * 3, 18, cruise)} />
                  </mask>
                  <path d={MARK_PATHS[i]} fill="#F9EFD1" fillRule="evenodd" mask={`url(#win-pen-${i})`} />
                </React.Fragment>
              ))}
            </g>
          </svg>
          {[...windows.slice(4), cuts[1]].map((at) => <AbsoluteFill key={at} style={{ background: "#FFF3D6", opacity: 0.2 * hit(frame, at, 2) }} />)}
        </>
      ) : (
        <>
          <World camera={camera} contours={0.22 * ramp(frame, lock, 40)} sky={<Birds from={through} x={1230} y={132} scale={0.85} speed={2.9} />}>
            <MarkSlices camera={camera} hits={hits} lock={lock} />
          </World>
          <Leaves count={16} from={lock - 10} />
          <AbsoluteFill style={{ background: "#FFF3D6", opacity: 0.45 * hit(frame, through, 3.5) + 0.12 * hit(frame, lock, 4) }} />
        </>
      )}
      <Title kind="slice" hits={title} />
      <Eleven from={title[4]} />
    </AbsoluteFill>
  );
};

/** The true outline of each bar, so a window never shows more than its part of the letter. */
const HULLS = [
  "M82 163.27L134.23 163.27L261.6 416.56L208.1 416.56Z",
  "M239.14 120.92L388.22 416.56L334.71 416.56L207.69 163.27Z",
  "M334.3 163.27L389.04 163.27L261.6 416.56L208.1 416.56Z",
  "M334.3 163.27L389.04 163.27L424.56 236L398.84 290.79L361.67 217.97Z",
];

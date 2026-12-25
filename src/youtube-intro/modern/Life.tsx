import React from "react";
import { random, useCurrentFrame } from "remotion";
import { mix, ramp } from "../../anim";
import { airAt } from "./score";

/** Eleven birds in a loose wedge, crossing the sky behind the W. */
export const Birds: React.FC<{ from: number; x: number; y: number; scale?: number; speed?: number }> = ({ from, x, y, scale = 1, speed = 2.6 }) => {
  const frame = useCurrentFrame();
  const air = airAt(frame) - airAt(from);
  const seen = ramp(frame, from, 20);
  if (seen <= 0) return null;
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible", opacity: seen * 0.85 }}>
      {Array.from({ length: 11 }, (_, i) => {
        const arm = i % 2 ? 1 : -1;
        const rank = Math.ceil(i / 2);
        const bx = x + (air * speed - rank * 34 - random(`bx${i}`) * 16) * scale;
        const by = y + (arm * rank * 17 + (random(`by${i}`) - 0.5) * 16 - air * 0.35 + Math.sin(frame / 17 + i) * 3) * scale;
        // Wings beat for a while, then glide.
        const phase = frame / 2.6 + random(`bp${i}`) * 6;
        const flap = Math.sin(phase) * (0.35 + 0.65 * Math.max(0, Math.sin(frame / 21 + i * 1.7)));
        const s = (0.8 + random(`bs${i}`) * 0.35) * scale;
        return (
          <path key={i} transform={`translate(${bx} ${by}) scale(${s})`} fill="none" stroke="#3B1710" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round"
            d={`M-13 ${-3 - flap * 8}Q-6 ${-6 - flap * 4} 0 0Q6 ${-6 - flap * 4} 13 ${-3 - flap * 8}`} />
        );
      })}
    </svg>
  );
};

const LEAF = "M0 -10C5 -7 7 -2 5 3C3 7 1 9 0 12C-1 9 -3 7 -5 3C-7 -2 -5 -7 0 -10Z";
const TONES = ["#C4552F", "#E08A45", "#8E2F22", "#D8A047", "#A2452C"];

/** Leaves of the autumn wood on the wind, in real depth: they stream past a moving camera and drift past a still one. */
export const Leaves: React.FC<{ count?: number; forward?: number; from?: number; drift?: number; clearFrom?: number }> = ({ count = 34, forward = 0, from = 0, drift = 1, clearFrom = 110 }) => {
  const frame = useCurrentFrame();
  const air = airAt(frame);
  const seen = ramp(frame, from, 24);
  const deep = 1700;
  // None in front of the W or the title once they are read.
  const clear = ramp(frame, clearFrom, 18);
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible", opacity: seen }}>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`leaf-${k}-${i}`);
        // Distance wraps around, so there is always a leaf to come.
        const z = 220 + ((((r("z") * deep - forward) % deep) + deep) % deep);
        const k = 700 / z;
        const wx = ((r("x") * 3600 + air * (3 + r("v") * 4) * drift) % 3600) - 1800;
        const wy = r("y") * 1300 - 420 + Math.sin(air / 19 + r("p") * 6) * 34 + air * 0.6;
        const turn = r("a") * 360 + air * (2 + r("w") * 5) * (r("d") > 0.5 ? 1 : -1);
        const tilt = Math.cos(air / 7 + r("t") * 6);
        const near = Math.min(1, (z - 220) / 120) * Math.min(1, (220 + deep - z) / 400);
        const size = k * (1 + r("s") * 0.8);
        const [sx, sy] = [960 + wx * k, 560 + wy * k];
        const away = Math.min(1, Math.max(0, Math.max(250 - sx, sx - 1660, 140 - sy, sy - 780) / 60));
        return (
          <path key={i} d={LEAF} fill={TONES[i % TONES.length]} opacity={near * 0.92 * mix(clear, 1, away)}
            transform={`translate(${sx} ${sy}) rotate(${turn}) scale(${size * mix(Math.abs(tilt), 0.25, 1)} ${size})`} style={{ filter: k > 1.7 ? `blur(${(k - 1.7) * 2.6}px)` : undefined }} />
        );
      })}
    </svg>
  );
};

/** Warm shafts from behind the summit, at the angles of the W. */
export const Shafts: React.FC<{ power: number }> = ({ power }) => {
  if (power <= 0) return null;
  const beams = [[-1, -130, 60], [-1, 30, 34], [1, -110, 64], [1, 50, 36], [1, 130, 20], [-1, 110, 26]];
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", overflow: "visible", opacity: power, filter: "blur(7px)" }}>
      <defs>
        <linearGradient id="shaft" gradientUnits="userSpaceOnUse" x1={0} y1={660} x2={0} y2={-160}><stop stopColor="#FFF1CC" stopOpacity={0.85} /><stop offset="0.5" stopColor="#FFE3AE" stopOpacity={0.4} /><stop offset="1" stopColor="#FFDDA6" stopOpacity={0} /></linearGradient>
      </defs>
      {beams.map(([side, off, w], i) => <path key={i} d={`M${600 + off} 680h${w}l${side * 438 + w * 0.7} -880h${-w * 2.4}Z`} fill="url(#shaft)" />)}
    </svg>
  );
};

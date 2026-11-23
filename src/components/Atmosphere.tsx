import React from "react";
import { AbsoluteFill, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { cream } from "../theme";

const FLAKES = 64;

/** Slow snowfall in three depths: winter over the autumn art. Deterministic per frame. */
export const Snow: React.FC<{ intensity?: number }> = ({ intensity = 1 }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: FLAKES }, (_, i) => {
        const depth = random(`depth-${i}`); // 0 far … 1 near
        const size = 3 + depth * depth * 16;
        const speed = 0.6 + depth * 2.2;
        const y = ((random(`y-${i}`) * (height + 80) + frame * speed) % (height + 80)) - 40;
        const sway = Math.sin(frame / (40 + depth * 30) + random(`p-${i}`) * 6.28) * (10 + depth * 26);
        const x = random(`x-${i}`) * width + sway + frame * 0.25 * depth;
        const alpha = (0.18 + 0.5 * (1 - depth)) * intensity;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x % width,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${cream(alpha)} 0%, ${cream(alpha * 0.5)} 40%, transparent 72%)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Stable film grain: changing the noise pattern between frames causes visible shimmer. */
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.07 }) => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      backgroundImage: `url(${staticFile("brand/grain.png")})`,
      backgroundSize: "320px 320px",
      mixBlendMode: "overlay",
      opacity,
    }}
  />
);

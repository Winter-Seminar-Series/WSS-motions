import React from "react";
import { mix } from "../anim";
import { glassSurface } from "../theme";

/**
 * A frosted panel. Animate it through `style` (opacity, transform) on the panel itself: opacity or filter on an
 * ancestor would cut the panel off from the backdrop it blurs.
 */
export const Glass: React.FC<{
  children?: React.ReactNode;
  radius?: number;
  /** 0→1 drives a light sweep across the surface; omit for none. */
  sheen?: number;
  strength?: number;
  style?: React.CSSProperties;
}> = ({ children, radius = 36, sheen, strength = 1, style }) => (
  <div style={{ position: "relative", borderRadius: radius, overflow: "hidden", ...glassSurface(strength), ...style }}>
    {children}
    {sheen !== undefined && sheen > 0 && sheen < 1 && (
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: "linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.24) 50%, transparent 62%)",
          transform: `translateX(${mix(sheen, -110, 110)}%)`,
        }}
      />
    )}
  </div>
);

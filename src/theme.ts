import type { CSSProperties } from "react";

/** The 11th edition defaults; archive compositions override the CSS tokens with their own palette. */
export const palette = {
  maroon: "var(--wss-primary, #62281E)",
  cream: "var(--wss-text, #F9EFD1)",
  terracotta: "var(--wss-accent, #A2614A)",
  ice: "var(--wss-highlight, #BBCCD9)",
} as const;

/** Derived tones: shadows and the dark ground under text, all from the maroon. */
export const ink = {
  deep: "var(--wss-deep, #2A0F0B)",
  shadow: "rgba(var(--wss-shadow-rgb, 30, 8, 5), 0.55)",
  /** Fill of the W in the key art; it is blended hard-light over the sky. */
  mark: "#4A3530",
} as const;

export const cream = (alpha: number) => `rgba(var(--wss-text-rgb, 249, 239, 209), ${alpha})`;
export const maroon = (alpha: number) => `rgba(var(--wss-primary-rgb, 98, 40, 30), ${alpha})`;
export const deep = (alpha: number) => `rgba(var(--wss-deep-rgb, 42, 15, 11), ${alpha})`;
export const ice = (alpha: number) => `rgba(var(--wss-highlight-rgb, 187, 204, 217), ${alpha})`;

export const fonts = {
  sans: "var(--wss-sans, Manrope, sans-serif)",
  mono: "'JetBrains Mono', monospace",
} as const;

/** Small uppercase label used above headings and on chips. */
export const kickerStyle: CSSProperties = {
  fontFamily: fonts.mono,
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.22em",
  color: cream(0.92),
  textShadow: "0 2px 14px rgba(30, 8, 5, 0.55)",
};

export const headingStyle: CSSProperties = {
  fontFamily: fonts.sans,
  fontWeight: 800,
  letterSpacing: "-0.035em",
  lineHeight: 0.98,
  color: palette.cream,
  // A filter, not text-shadow: the word masks of <Rise> would clip a shadow into boxes.
  filter: "drop-shadow(0 6px 26px rgba(30, 8, 5, 0.5))",
};

/** Frosted surface. backdrop-filter only reads what is behind it inside the same backdrop root, so never put
 * opacity, filter or mix-blend-mode on an ancestor of a glass panel: fade the panel itself instead. */
export const glassSurface = (strength = 1): CSSProperties => ({
  background: `linear-gradient(145deg, ${cream(0.2 * strength)} 0%, ${cream(0.07 * strength)} 55%, ${ice(0.1 * strength)} 100%)`,
  backdropFilter: `blur(${30 * strength}px) saturate(155%)`,
  WebkitBackdropFilter: `blur(${30 * strength}px) saturate(155%)`,
  border: `1.5px solid ${cream(0.34)}`,
  boxShadow: `0 40px 90px -30px ${ink.shadow}, inset 0 1.5px 0 rgba(255,255,255,0.42), inset 0 -1px 0 rgba(255,255,255,0.08)`,
});

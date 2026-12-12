import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, ramp } from "../anim";
import { MARK_PATHS } from "../brand/mark";
import { useFrameLayout } from "../format";
import { cream, fonts, kickerStyle, palette } from "../theme";
import { Glass } from "./Glass";
import { Icon, IconName } from "./Icons";

/** The W alone, cropped to its bounds. */
export const Mark: React.FC<{ height: number; color?: string }> = ({ height, color = palette.cream }) => (
  <svg viewBox="78 112 466 316" height={height} width={(height * 466) / 316} style={{ display: "block" }}>
    {MARK_PATHS.map((d, i) => (
      <path key={i} d={d} fill={color} fillRule="evenodd" />
    ))}
  </svg>
);

/** Edition lockup and site link along the top, a progress line along the bottom. Persistent over every scene. */
export const Frame: React.FC<{ edition: string; label: string; website: string }> = ({ edition, label, website }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const L = useFrameLayout();
  const inP = ramp(frame, 8, 24);
  const out = interpolate(frame, [durationInFrames - 12, durationInFrames - 1], [1, 0], clamp);
  const progress = frame / (durationInFrames - 1);

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: L.side,
          right: L.side,
          top: L.headerTop,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          transform: `translateY(${(1 - inP) * -24}px)`,
        }}
      >
        <Glass radius={999} strength={0.8} style={{ opacity: inP * out, padding: "14px 26px 14px 22px", display: "flex", alignItems: "center", gap: 16 }}>
          <Mark height={30} />
          <div style={{ width: 1.5, height: 30, background: cream(0.35) }} />
          <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: 26, color: palette.cream, letterSpacing: "-0.01em" }}>
            {edition} WSS
          </div>
        </Glass>
        <div style={{ ...kickerStyle, fontSize: 21, opacity: inP * out * 0.9, letterSpacing: "0.16em" }}>{label}</div>
      </div>
      <div
        style={{
          position: "absolute",
          left: L.side,
          right: L.side,
          top: L.footer,
          display: "flex",
          alignItems: "center",
          gap: 22,
          opacity: inP * out,
        }}
      >
        <div style={{ ...kickerStyle, fontSize: 20, letterSpacing: "0.12em", textTransform: "none", color: cream(0.85) }}>{website}</div>
        <div style={{ flex: 1, height: 3, borderRadius: 2, background: cream(0.18), overflow: "hidden" }}>
          <div style={{ width: `${progress * 100}%`, height: "100%", background: `linear-gradient(90deg, ${palette.terracotta}, ${palette.cream})` }} />
        </div>
      </div>
    </>
  );
};

/** Organization logo on a cream tile: the logos are drawn for light backgrounds. */
export const LogoTile: React.FC<{ src: string | null; name: string; size: number; style?: React.CSSProperties }> = ({
  src,
  name,
  size,
  style,
}) => (
  <div
    style={{
      width: size,
      height: size,
      flexShrink: 0,
      borderRadius: size * 0.26,
      background: palette.cream,
      boxShadow: `0 10px 26px -10px rgba(30,8,5,0.6), inset 0 0 0 1px rgba(98,40,30,0.08)`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      ...style,
    }}
  >
    {src ? (
      // API logos are remote URLs; editorial logos are paths under public/.
      <Img src={/^https?:/.test(src) ? src : staticFile(src)} style={{ width: "74%", height: "74%", objectFit: "contain" }} />
    ) : (
      <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: size * 0.34, color: palette.maroon }}>{initials(name)}</span>
    )}
  </div>
);

const MINOR = new Set(["of", "the", "and", "for", "at", "in"]);
/** Same fallback as the website: `University of Tehran` → `UT`. */
export const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, "")
    .split(/[\s,-]+/)
    .filter((w) => w && !MINOR.has(w.toLowerCase()))
    .slice(0, 3)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

/** Speaker photo in a soft square with a cream rim; `zoom` > 1 for a slow push. */
export const Portrait: React.FC<{ src: string | null; name: string; size: number; radius?: number; zoom?: number; top?: boolean; style?: React.CSSProperties }> = ({
  src,
  name,
  size,
  radius = size * 0.24,
  zoom = 1,
  top = false,
  style,
}) => (
  <div
    style={{
      width: size,
      height: size,
      flexShrink: 0,
      borderRadius: radius,
      overflow: "hidden",
      background: `linear-gradient(145deg, ${palette.terracotta}, ${palette.maroon})`,
      boxShadow: `0 0 0 3px ${cream(0.55)}, 0 22px 50px -18px rgba(30,8,5,0.7)`,
      ...style,
    }}
  >
    {src ? (
      <Img src={/^https?:/.test(src) ? src : staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: top ? "center top" : "center", transform: `scale(${zoom})`, transformOrigin: top ? "center top" : "center" }} />
    ) : (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fonts.sans, fontWeight: 800, fontSize: size * 0.32, color: palette.cream }}>
        {initials(name)}
      </div>
    )}
  </div>
);

/** Glass pill with an optional icon. */
export const Pill: React.FC<{ icon?: IconName; text: string; size?: number; style?: React.CSSProperties }> = ({ icon, text, size = 28, style }) => (
  <Glass
    radius={999}
    strength={0.85}
    style={{ display: "inline-flex", alignItems: "center", gap: size * 0.45, padding: `${size * 0.5}px ${size * 0.85}px`, ...style }}
  >
    {icon && <Icon name={icon} size={size * 1.1} color={palette.cream} />}
    <span style={{ fontFamily: fonts.sans, fontWeight: 700, fontSize: size, color: palette.cream, whiteSpace: "nowrap" }}>{text}</span>
  </Glass>
);

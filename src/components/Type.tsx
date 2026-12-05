import React from "react";
import { interpolate } from "remotion";
import { clamp, exitOut, mix, ramp } from "../anim";
import { cream, fonts, headingStyle, kickerStyle, palette } from "../theme";

/** Words rising out of a mask, one after another. */
export const Rise: React.FC<{
  text: string;
  frame: number;
  delay?: number;
  stagger?: number;
  /** Scene length: words leave over its last frames when given. */
  duration?: number;
  style?: React.CSSProperties;
}> = ({ text, frame, delay = 0, stagger = 3, duration, style }) => {
  const words = text.split(" ");
  const out = duration ? exitOut(frame, duration, 9) : 1;
  return (
    <span style={{ display: "inline", ...style }}>
      {words.map((word, i) => {
        const p = ramp(frame, delay + i * stagger, 22);
        return (
          <React.Fragment key={i}>
            <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", padding: "0.04em 0 0.12em" }}>
              <span
                style={{
                  display: "inline-block",
                  transform: `translateY(${mix(p, 105, 0) + mix(out, -40, 0)}%)`,
                  opacity: Math.min(1, p * 2) * out,
                }}
              >
                {word}
              </span>
            </span>
            {i < words.length - 1 ? " " : null}
          </React.Fragment>
        );
      })}
    </span>
  );
};

/** A heading of one or more lines; the line at `accent` takes the palette's ice blue. */
export const Title: React.FC<{
  lines: string[];
  frame: number;
  delay?: number;
  size: number;
  duration?: number;
  accent?: number;
  align?: React.CSSProperties["textAlign"];
}> = ({ lines, frame, delay = 0, size, duration, accent, align = "left" }) => (
  <div style={{ ...headingStyle, fontSize: size, textAlign: align }}>
    {lines.map((line, i) => (
      <div key={i} style={{ color: i === accent ? palette.ice : undefined }}>
        <Rise text={line} frame={frame} delay={delay + i * 6} duration={duration} />
      </div>
    ))}
  </div>
);

/** Uppercase mono label led by a short drawn rule. */
export const Kicker: React.FC<{
  text: string;
  frame: number;
  delay?: number;
  size?: number;
  duration?: number;
  style?: React.CSSProperties;
}> = ({ text, frame, delay = 0, size = 24, duration, style }) => {
  const p = ramp(frame, delay, 20);
  const out = duration ? exitOut(frame, duration, 9) : 1;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: out, ...style }}>
      <div style={{ width: 56 * p, height: 3, borderRadius: 2, background: palette.terracotta, boxShadow: `0 0 12px ${palette.terracotta}` }} />
      <div
        style={{
          ...kickerStyle,
          fontSize: size,
          opacity: p,
          letterSpacing: `${interpolate(p, [0, 1], [0.45, 0.22], clamp)}em`,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** Body copy read in: each word brightens as the reading point passes it. */
export const ReadAlong: React.FC<{
  text: string;
  frame: number;
  start: number;
  /** Frames to read the whole text. */
  length: number;
  /** Text colour at a given alpha: cream over the art, maroon on the light presenter panels. */
  ink?: (alpha: number) => string;
  style?: React.CSSProperties;
}> = ({ text, frame, start, length, ink = cream, style }) => {
  // **key phrase** renders bolder; the markers never show.
  let bold = false;
  const words = text.split(" ").map((raw) => {
    const opens = raw.startsWith("**");
    const closes = raw.lastIndexOf("**") > (opens ? 0 : -1); // a closing marker, maybe followed by punctuation
    if (opens) bold = true;
    const word = { text: raw.replace(/\*\*/g, ""), bold };
    if (closes) bold = false;
    return word;
  });
  // A word reaches full strength once the reading point is FADE words past it: run on past the end so the last
  // words finish too.
  const FADE = 2.5;
  const head = interpolate(frame, [start, start + length], [0, words.length + FADE], clamp);
  return (
    <p style={{ margin: 0, fontFamily: fonts.sans, fontWeight: 600, color: ink(1), ...style }}>
      {words.map((word, i) => (
        <span
          key={i}
          style={
            // Key phrases stand out before the reading point reaches them: full strength, bolder, in the accent colour.
            word.bold
              ? { color: palette.terracotta, fontWeight: 800 }
              : { opacity: interpolate(head - i, [0, FADE], [0.22, 1], clamp), color: ink(interpolate(head - i, [0, FADE], [0.6, 1], clamp)) }
          }
        >
          {word.text}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </p>
  );
};

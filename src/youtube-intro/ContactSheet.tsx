import React from "react";
import { AbsoluteFill, Img } from "remotion";
import { cream, fonts, ink } from "../theme";

/** Moments of the intro side by side; scripts/render-youtube-intro.mjs renders the frames and passes them in. */
export type ContactSheetProps = { shots: { src: string; label: string }[] };

const COLUMNS = 4;
const CELL = { width: 912, height: 513 };
const GAP = 32;
const LABEL = 40;

export const CONTACT_SHEET_FORMAT = { width: COLUMNS * CELL.width + (COLUMNS + 1) * GAP, height: 4 * (CELL.height + LABEL) + 5 * GAP } as const;

export const ContactSheet: React.FC<ContactSheetProps> = ({ shots }) => (
  <AbsoluteFill style={{ background: ink.deep, display: "grid", gridTemplateColumns: `repeat(${COLUMNS}, ${CELL.width}px)`, gap: GAP, padding: GAP, alignContent: "start" }}>
    {shots.map(({ src, label }) => (
      <div key={label}>
        <Img src={src} style={{ ...CELL, display: "block" }} />
        <div style={{ height: LABEL, paddingTop: 12, fontFamily: fonts.mono, fontSize: 21, color: cream(0.7) }}>{label}</div>
      </div>
    ))}
  </AbsoluteFill>
);

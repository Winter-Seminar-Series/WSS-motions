import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, mix, ramp } from "../anim";
import { useFrameLayout } from "../format";
import { fonts } from "../theme";

// Headline, accent and chip colors from the 11th-edition presenter SVG.
export const presenterColors = {
  maroon: "#62281E",
  terracotta: "#A2614A",
  cream: "#F9EFD1",
  details: "#62281E24",
  divider: "#A2614A65",
};

export const presenterTheme = {
  "--wss-blurred-sky": "#BBCCD9",
  "--wss-sans": "Raleway, Manrope, sans-serif",
  // Raleway defaults to old-style figures; the presenter artwork sets numbers as proportional lining figures.
  fontVariantNumeric: "lining-nums proportional-nums",
  fontFeatureSettings: '"lnum" 1, "pnum" 1',
} as React.CSSProperties;

/** The milky glass panels of the 11th-edition announcement artwork: white 38% under cream 30%, no rim or shadow. */
export const presenterSurface: React.CSSProperties = {
  background: "linear-gradient(#F9EFD14D, #F9EFD14D), #FFFFFF61",
  borderRadius: 27,
};

export const presenterTitle: React.CSSProperties = {
  fontFamily: fonts.sans,
  fontWeight: 800,
  letterSpacing: "-0.035em",
  color: presenterColors.maroon,
};

export const presenterChip: React.CSSProperties = {
  display: "inline-flex",
  width: "fit-content",
  alignItems: "center",
  gap: 9,
  borderRadius: 999,
  padding: "7px 15px",
  background: presenterColors.maroon,
  border: `1px solid ${presenterColors.terracotta}`,
  color: presenterColors.cream,
  fontFamily: fonts.sans,
  fontSize: 21,
  fontWeight: 750,
};

const PresentationRule: React.FC<{ mirror?: boolean }> = ({ mirror = false }) => (
  <svg viewBox="550 710 910 112" width="100%" height={34} preserveAspectRatio="none" aria-hidden="true" style={{ display: "block", transform: mirror ? "scaleX(-1)" : undefined }}>
    <path
      d="M1223.5 726L1254 757.144H556L576.004 777.147M1254.36 757L1272 774.644H574L616.504 817.147"
      fill="none"
      stroke="currentColor"
      strokeWidth={14}
    />
    <path d="M1275 754.5l27.5-27.5 27.5 27.5-27.5 27.5zM1320 752.25l27.5-27.5 55 55-27.5 27.5zM1377.5 755l27.5-27.5 55 55-27.5 27.5z" fill="currentColor" />
  </svg>
);

/** The double rules and diamond strokes above the illustration in presenter.svg. */
export const PresenterSectionHeading: React.FC<{ text: string; style?: React.CSSProperties }> = ({ text, style }) => {
  const L = useFrameLayout();
  return (
    <div style={{ minHeight: L.pick(56, 48), display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)", alignItems: "center", gap: 9, color: presenterColors.maroon, ...style }}>
      <PresentationRule />
      <span style={{ ...presenterTitle, fontSize: 36, lineHeight: 1.1 }}>{text}</span>
      <PresentationRule mirror />
    </div>
  );
};

// Geometry of the keyline frame and masthead in the 11th-edition announcement artwork (a 3629-unit square),
// in pixels of a 1080-wide frame.
const ART = 1080 / 3629;
const keylines = [
  // Inset from the sides, top and bottom; corner radius; end of the top line beside the masthead; stroke width.
  { inset: 157.84 * ART, radius: 85.61 * ART, gapEnd: 1229.25 * ART, stroke: 7.62 * ART },
  { inset: 178.31 * ART, radius: 84.56 * ART, gapEnd: 1240.77 * ART, stroke: 7.53 * ART },
];
/** The bottom lines stop short of the sponsor row on the closing scene. */
const sponsorGapEnd = 527.5 * ART;
/** The two slashes either side of the masthead, relative to the outer top line. */
const slashes = { x: [1209.67 * ART, 1231.75 * ART], top: (124.42 - 156.95) * ART, dx: 43.17 * ART, dy: 74.78 * ART, stroke: 6.67 * ART };
/** The sponsor row (presenter-sponsors.svg spans x 560-3070, y 3340-3560 of the artwork). */
const sponsorRow = { width: 2510 * ART, height: 220 * ART, above: (3469.92 - 3340) * ART };

// The mountain edge of the website's headers (wss-sharif.ir `.edge-bottom` / `.edge-top`): one tile is
// 1121.5 × 466.9 units, laid 2.4018 times as wide as it is tall. Drawn as unfilled cream lines: the mountain
// ridge and, inside it, the site's diamond weave.
const EDGE_TILE = { w: 1121.5, h: 466.9 };
const EDGE_RIDGE = "M0 0L275.7 325.2L360.4 225.2L563.9 466.9L758.6 231.8L839.5 325.2L1121.5 0";
const EDGE_MOUNTAINS = `${EDGE_RIDGE}V466.9H0Z`;
const EDGE_WEAVE =
  "M-557.6 466.9L-281.9 141.7L-117.6 335.6L0 466.9L116.5 332.6L281.9 141.7L563.9 466.9M-386.7 466.9L6.3 0L393 466.9" +
  "M-117.6 335.6L0 198L116.5 332.6M563.9 466.9L839.6 141.7L1003.9 335.6L1121.5 466.9L1238 332.6L1403.4 141.7L1685.4 466.9" +
  "M734.8 466.9L1127.8 0L1514.5 466.9M1003.9 335.6L1121.5 198L1238 332.6";
/**
 * Tile width and peak height of each band, centred on the frame like the site's. A story fits nine tiles
 * across 1080; a post's are 80% the size, so 25% more of them fit across the same width.
 */
export const mountainEdges = {
  story: { tile: 120, peaks: 50 },
  post: { tile: 96, peaks: 40 },
};
type MountainEdge = (typeof mountainEdges)["story"];

/** One band in local coordinates: peaks pointing up, valleys along the bottom (y = peaks). */
const MountainBand: React.FC<{ id: string; width: number; edge: MountainEdge }> = ({ id, width, edge }) => (
  <>
    <defs>
      <clipPath id={`${id}-clip`}>
        <path d={EDGE_MOUNTAINS} />
      </clipPath>
      <pattern id={id} patternUnits="userSpaceOnUse" x={(width - edge.tile) / 2} width={edge.tile} height={edge.peaks}>
        <svg viewBox={`0 0 ${EDGE_TILE.w} ${EDGE_TILE.h}`} width={edge.tile} height={edge.peaks} preserveAspectRatio="none">
          <path d={EDGE_WEAVE} clipPath={`url(#${id}-clip)`} fill="none" stroke={presenterColors.cream} strokeWidth={14.45} />
          <path d={EDGE_RIDGE} fill="none" stroke={presenterColors.cream} strokeWidth={20} strokeLinejoin="miter" />
        </svg>
      </pattern>
    </defs>
    <rect width={width} height={edge.peaks} fill={`url(#${id})`} />
  </>
);

/**
 * The double keyline frame, masthead and closing sponsor row from the 11th-edition announcement artwork.
 * Outside the closing scene the bottom gap holds the website; from `sponsorsFrom` it opens to the sponsor row.
 */
export const PresenterFrame: React.FC<{ edition: string; website: string; sponsorsFrom?: number }> = ({ edition, website, sponsorsFrom }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const L = useFrameLayout();
  const enter = ramp(frame, 5, 26);
  const leave = interpolate(frame, [durationInFrames - 14, durationInFrames - 1], [1, 0], clamp);
  const sponsors = sponsorsFrom === undefined ? 0 : ramp(frame, sponsorsFrom + 6, 24);
  // The outer top line: as in the artwork on a post, below Instagram's own overlays on a story. On a post the lines
  // step in to clear the mountain edges; a story has room to spare.
  const postInset = 156.95 * ART + 50;
  const top = L.pick(L.headerTop + 42, postInset);
  const bottom = L.pick(L.footer - 9, L.height - postInset);
  const edge = L.pick(mountainEdges.story, mountainEdges.post);
  const edgeHeight = edge.peaks;
  const edgeIn = mix(ramp(frame, 0, 30), edgeHeight, 0);
  const middle = L.width / 2;
  const editionNumber = edition.replace(/[a-z]+$/i, "");
  const bottomGap = mix(sponsors, middle - 138, sponsorGapEnd);

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: enter * leave }}>
      <svg width={L.width} height={L.height} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
        <defs>
          {/* Maroon at the top, gone by 60%, terracotta at the bottom. */}
          <linearGradient id="presenter-border" gradientUnits="userSpaceOnUse" x1={0} y1={top} x2={0} y2={bottom}>
            <stop stopColor={presenterColors.maroon} stopOpacity={0.9} />
            <stop offset="0.6" stopColor="#953D2E" stopOpacity={0} />
            <stop offset="1" stopColor={presenterColors.terracotta} stopOpacity={0.7} />
          </linearGradient>
        </defs>
        <g transform={`translate(0 ${edgeHeight - edgeIn}) scale(1 -1)`}>
          <MountainBand id="mountain-edge-top" width={L.width} edge={edge} />
        </g>
        <g transform={`translate(0 ${L.height - edgeHeight + edgeIn})`}>
          <MountainBand id="mountain-edge-bottom" width={L.width} edge={edge} />
        </g>
        {keylines.map(({ inset, radius, gapEnd, stroke }, line) => {
          const shift = inset - keylines[0].inset;
          const y1 = top + shift;
          const y2 = bottom - shift;
          const x = (side: number) => L.width / 2 + side * (L.width / 2 - inset);
          const r = radius;
          const path = (side: 1 | -1) => [
            `M ${middle + side * (middle - gapEnd)} ${y1}`,
            `H ${x(side) - side * r}`,
            `A ${r} ${r} 0 0 ${side === 1 ? 1 : 0} ${x(side)} ${y1 + r}`,
            `V ${y2 - r}`,
            `A ${r} ${r} 0 0 ${side === 1 ? 1 : 0} ${x(side) - side * r} ${y2}`,
            `H ${middle + side * (middle - bottomGap)}`,
          ].join(" ");
          return (
            <g key={line} stroke="url(#presenter-border)" strokeWidth={stroke} fill="none">
              <path d={path(-1)} />
              <path d={path(1)} />
            </g>
          );
        })}
        <g fill="none" stroke={presenterColors.maroon} strokeWidth={slashes.stroke}>
          {slashes.x.map((x) => (
            <React.Fragment key={x}>
              <path d={`M${x} ${top + slashes.top}l${slashes.dx} ${slashes.dy}`} />
              <path d={`M${L.width - x} ${top + slashes.top}l-${slashes.dx} ${slashes.dy}`} />
            </React.Fragment>
          ))}
        </g>
      </svg>
      <div style={{ position: "absolute", top: top - 30.8, width: "100%", color: presenterColors.maroon, textAlign: "center", fontFamily: fonts.sans, fontSize: 21, lineHeight: 1, fontWeight: 700 }}>
        {editionNumber}<sup style={{ fontSize: "0.62em", verticalAlign: "0.62em", lineHeight: 0 }}>{edition.slice(editionNumber.length)}</sup>
      </div>
      <div style={{ position: "absolute", top: top - 14.1, width: "100%", color: presenterColors.maroon, textAlign: "center", fontFamily: fonts.sans, fontSize: 31, lineHeight: 1, fontWeight: 400 }}>
        <b style={{ fontWeight: 700 }}>W</b>inter <b style={{ fontWeight: 700 }}>S</b>eminar <b style={{ fontWeight: 700 }}>S</b>eries
      </div>
      <div style={{ position: "absolute", top: bottom - 17, width: "100%", color: presenterColors.cream, textAlign: "center", fontFamily: fonts.sans, fontSize: 24, fontWeight: 650, opacity: 1 - sponsors }}>
        {website}
      </div>
      {sponsors > 0 && (
        <Img
          src={staticFile("brand/presenter-sponsors.svg")}
          alt="WSS organizers, social links and sponsors"
          style={{
            position: "absolute",
            left: middle - sponsorRow.width / 2,
            top: bottom - sponsorRow.above,
            width: sponsorRow.width,
            height: sponsorRow.height,
            opacity: sponsors,
            transform: `translateY(${mix(sponsors, 14, 0)}px)`,
          }}
        />
      )}
    </div>
  );
};

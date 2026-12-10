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

/**
 * Frosted glass, as in the speaker design: the same milk over a strong blur of whatever is behind (the W and sky
 * melt into soft colour), a faint sheen toward the top-left, a thin bright rim and a soft inner glow, no outer
 * shadow. It covers about 59% of the scene behind, as the design's PNG does. Keep opacity, filter and blend modes
 * off its ancestors, or the blur has nothing to read.
 */
export const presenterGlass: React.CSSProperties = {
  borderRadius: 27,
  background: [
    "linear-gradient(160deg, #FFFFFF14 0%, #FFFFFF00 45%)",
    "linear-gradient(#F9EFD14D, #F9EFD14D)",
    "#FFFFFF61",
  ].join(", "),
  backdropFilter: "blur(28px) saturate(1.1)",
  boxShadow: [
    "inset 0 1.5px 0 #FFFFFF66", // the bright top edge
    "inset 0 0 0 1.5px #FFFFFF26", // the rim all round
    "inset 0 0 28px #FFFFFF1A", // glow inside the edges
  ].join(", "),
};

/**
 * A box over the frosted panel, as in the speaker design's details box: maroon at 20% in the SVG, 25% here to land on the PNG's brown, 53-unit radius (16px). No
 * blur of its own: inside the glass a backdrop filter only sees the panel's milk, so it would wash the maroon out.
 * Its type: terracotta icons, regular dark-slate lines, the highlighted line SemiBold maroon.
 */
export const presenterInset: React.CSSProperties = {
  background: "#62281E40",
  borderRadius: 16,
};
export const presenterInk = { text: "#1F2D30", icon: "#A2614A" };

/**
 * The section divider of the speaker design: a 24-unit (7px) terracotta bar under the talk title, solid at the left
 * and fading out by the right edge of the column. `grow` (0..1) draws it in from the left.
 */
export const PresenterRule: React.FC<{ grow?: number; style?: React.CSSProperties }> = ({ grow = 1, style }) => (
  <div
    style={{
      height: 7,
      width: `${grow * 100}%`,
      background: "linear-gradient(90deg, #A2614A, #A2614A00)",
      flexShrink: 0,
      ...style,
    }}
  />
);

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

// The heading ornament of presenter.svg, in its own coordinates. Its two sides are the same strokes turned half a
// turn, not mirrored: each double rule ends in an arrowhead on the right and a rising tail on the left.
const RULE_Y = { top: 719, height: 105 };
/** Units to pixels: the 105-unit band is 32px tall. */
const RULE_SCALE = 32 / RULE_Y.height;
const RULES = {
  left: { x: 549, width: 731, d: "M1223.5 726L1254 757.144H556L576.004 777.147M1254.36 757L1272 774.644H574L616.504 817.147" },
  right: { x: 2312, width: 731, d: "M2986.5 817.148L3017 786.005H2319L2339 766.001M3017.36 786.148L3035 768.505H2337L2379.5 726.001" },
};
// Two long rhombi and a small square either side of the title (38.9 × 77.8 and 38.9 × 38.9 rects turned 45°).
const DIAMONDS = {
  left: {
    x: 1272,
    rects: [
      { w: 38.8909, h: 77.7818, transform: "matrix(-0.707107 -0.707107 -0.707107 0.707107 1444.5 755)" },
      { w: 38.8909, h: 77.7818, transform: "matrix(-0.707107 -0.707107 -0.707107 0.707107 1386.75 752.25)" },
      { w: 38.8909, h: 38.8909, transform: "matrix(-0.707107 -0.707107 -0.707107 0.707107 1329 749.5)" },
    ],
  },
  right: {
    x: 2145,
    rects: [
      { w: 38.8909, h: 77.7818, transform: "rotate(-45 2147 760) translate(2147 760)" },
      { w: 38.8909, h: 77.7818, transform: "rotate(-45 2204.75 757.25) translate(2204.75 757.25)" },
      { w: 38.8909, h: 38.8909, transform: "rotate(-45 2262.49 754.5) translate(2262.49 754.5)" },
    ],
  },
};
const DIAMONDS_WIDTH = 176;

/** The double rule: it stretches to fill its side of the heading. */
const PresentationRule: React.FC<{ side: "left" | "right" }> = ({ side }) => {
  const rule = RULES[side];
  return (
    <svg viewBox={`${rule.x} ${RULE_Y.top} ${rule.width} ${RULE_Y.height}`} width="100%" height={RULE_Y.height * RULE_SCALE} preserveAspectRatio="none" aria-hidden="true" style={{ display: "block", minWidth: 0 }}>
      <path d={rule.d} fill="none" stroke="currentColor" strokeWidth={14} />
    </svg>
  );
};

/** The diamonds at their true proportions, each with the artwork's 20% black overlay. */
const PresentationDiamonds: React.FC<{ side: "left" | "right" }> = ({ side }) => {
  const { x, rects } = DIAMONDS[side];
  return (
    <svg viewBox={`${x} ${RULE_Y.top} ${DIAMONDS_WIDTH} ${RULE_Y.height}`} width={DIAMONDS_WIDTH * RULE_SCALE} height={RULE_Y.height * RULE_SCALE} aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>
      {rects.map((r, i) => (
        <g key={i} transform={r.transform}>
          <rect width={r.w} height={r.h} fill="currentColor" />
          <rect width={r.w} height={r.h} fill="black" fillOpacity={0.2} />
        </g>
      ))}
    </svg>
  );
};

/** The double rules and diamonds either side of a section title, as in presenter.svg. */
export const PresenterSectionHeading: React.FC<{ text: string; style?: React.CSSProperties }> = ({ text, style }) => {
  const L = useFrameLayout();
  return (
    <div style={{ minHeight: L.pick(56, 48), display: "flex", alignItems: "center", color: presenterColors.maroon, ...style }}>
      <div style={{ flex: 1, minWidth: 0 }}><PresentationRule side="left" /></div>
      <PresentationDiamonds side="left" />
      <span style={{ ...presenterTitle, fontSize: 36, lineHeight: 1.1, margin: "0 8px", whiteSpace: "nowrap" }}>{text}</span>
      <PresentationDiamonds side="right" />
      <div style={{ flex: 1, minWidth: 0 }}><PresentationRule side="right" /></div>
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
const sponsorGapEnd = 311 * ART;
/** The two slashes either side of the masthead, relative to the outer top line. */
const slashes = { x: [1209.67 * ART, 1231.75 * ART], top: (124.42 - 156.95) * ART, dx: 43.17 * ART, dy: 74.78 * ART, stroke: 6.67 * ART };
/**
 * The sponsor row, Quera, APK and TAPSI included (presenter-sponsors.svg, widened by 175 for Quera, is the footer of Speackers.svg, x 1837-4650,
 * y 3364.29-3584.29; the same row as اطلاع رسانی-1.svg's x 440-3190 footer, shifted by 1400, 24.29).
 */
const sponsorRow = { width: 2988 * ART, height: 220 * ART, above: (3469.92 - 3340) * ART };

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
/**
 * The frosted tab over the panel in the speaker design: 1104 × 302 units of the 3629-unit artwork with the panel's
 * corner radius, its lower 121 units tucked under the panel, the title centred in the 181 that show. It grows past
 * 1104 for a longer title. Put it directly before the panel it heads, with no gap, so the panel overlaps it.
 */
const tab = { width: 1104 * ART, height: 302 * ART, under: 121 * ART, radius: 90.31 * ART, fontSize: 103 * ART, pad: 120 * ART };

export const PresenterTab: React.FC<{ text: string; style?: React.CSSProperties }> = ({ text, style }) => (
  <div
    style={{
      ...presenterGlass,
      borderRadius: tab.radius,
      alignSelf: "center",
      minWidth: tab.width,
      height: tab.height,
      marginBottom: -tab.under,
      padding: `0 ${tab.pad}px`,
      display: "flex",
      justifyContent: "center",
      ...style,
    }}
  >
    {/* Maroon under the design's 20% black. */}
    <div style={{ height: tab.height - tab.under, display: "flex", alignItems: "center", fontFamily: fonts.sans, fontWeight: 700, fontSize: tab.fontSize, lineHeight: 1, color: "#4E2018", whiteSpace: "nowrap" }}>{text}</div>
  </div>
);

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

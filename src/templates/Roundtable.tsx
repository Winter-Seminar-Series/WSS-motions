import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import defaultConfig from "../../data/templates/roundtable.json";
import edition from "../../data/edition.json";
import { easeInOut, enterExit, land, mix, ramp } from "../anim";
import { PresenterFrame, PresenterTab, presenterChip, presenterColors, presenterGlass, presenterInk, presenterInset, PresenterRule, presenterTheme, presenterTitle } from "../brand/presentations";
import { LogoTile } from "../components/Brand";
import { Affiliations } from "../components/Affiliations";
import { previousOrganizations } from "../career";
import { Icon, IconName } from "../components/Icons";
import { LOOKS, Shell } from "../components/Shell";
import { SpeakerIdentity } from "../components/SpeakerIdentity";
import { Rise, Title } from "../components/Type";
import { Frame, useFrameLayout } from "../format";
import { cream, fonts, maroon, palette } from "../theme";
import { buildTimeline } from "../timeline";
import type { BackgroundEntry, Panelist, RoundtableData } from "./types";

type SceneType = "intro" | "panel" | "reveal" | "background" | "topic" | "cta";

interface Scene {
  type: SceneType;
  duration: number;
  kicker?: string;
  title?: string[];
}

export interface RoundtableConfig {
  video: { fps: number; bpm: number };
  backgroundOverlayOpacity?: number;
  /** The frosted tab over the panel, as in the artwork. */
  heading: string;
  sections: { scientific: string; industrial: string };
  /** The whole panel. */
  overall: Scene[];
  /** One panelist in the spotlight. */
  individual: Scene[];
}

export type RoundtableProps = {
  config: RoundtableConfig;
  table: RoundtableData | null;
  /** Slug of the panelist in the spotlight; null for the whole panel. */
  focus: string | null;
  /** Soundtrack under public/; silent until it exists. */
  music: string;
};

export const roundtableDefaults: RoundtableProps = {
  config: defaultConfig as RoundtableConfig,
  table: null,
  focus: null,
  music: "music/roundtable.wav",
};

const scenesOf = ({ config, focus }: RoundtableProps) => (focus ? config.individual : config.overall);

export const roundtableTimeline = (props: RoundtableProps) => buildTimeline(scenesOf(props), props.config.video.fps);

/**
 * The round-table announcement, after the Round Table artwork (references/Round Table - Overall.svg and
 * - Individual.svg): the presenter frame, a "Round Table" tab over one frosted panel, a row of panelist cards (portrait
 * with its seal band, then name, role and organization against a terracotta bar), and below them a lighter panel
 * headed by a cap icon: the topic on the whole-panel video, the panelist's two backgrounds on their own.
 */
export const Roundtable: React.FC<RoundtableProps> = (props) => {
  const { config, focus } = props;
  if (!props.table) throw new Error('WSS API content is missing. Start Studio with npm run studio or render with npm run render.');
  // Round-table crests are 80% of the Speaker videos' size, on top of any panelist's own sealScale.
  const table = { ...props.table, panelists: props.table.panelists.map((p) => ({ ...p, sealScale: (p.sealScale ?? 1) * 0.8 })) };
  const person = focus ? table.panelists.find((p) => p.slug === focus) ?? null : null;
  if (focus && !person) throw new Error(`No panelist "${focus}" in round table ${table.slug}`);
  const timeline = roundtableTimeline(props);
  return (
    <Shell
      timeline={timeline}
      label="Round table"
      blurredBackgroundOverlayOpacity={config.backgroundOverlayOpacity}
      style={presenterTheme}
      brandFrame={<PresenterFrame edition={edition.number} website={edition.website} sponsorsFrom={timeline.slots.find((slot) => slot.scene.type === "cta")?.from} />}
      stillBackground
      backgroundBlurScale={0.1}
      music={props.music}
      looks={(s) => (s.type === "intro" ? LOOKS.hero : s.type === "cta" ? LOOKS.close : { ...LOOKS.glass, dim: 0.18 })}
      render={(scene, frames) => {
        switch (scene.type) {
          case "intro":
            return <Intro scene={scene} frames={frames} table={table} />;
          case "panel":
            return <Panel config={config} frames={frames} table={table} person={person} />;
          case "reveal":
            return person && <Reveal scene={scene} frames={frames} person={person} />;
          case "background":
            return person && <Background config={config} frames={frames} person={person} />;
          case "topic":
            return <Topic config={config} frames={frames} table={table} />;
          case "cta":
            return <Cta scene={scene} frames={frames} table={table} person={person} />;
        }
      }}
    />
  );
};

const Column: React.FC<{ L: Frame; children: React.ReactNode; justify?: React.CSSProperties["justifyContent"]; gap?: number }> = ({ L, children, justify = "flex-start", gap = 0 }) => (
  <div style={{ position: "absolute", left: L.side, right: L.side, top: L.top, bottom: L.height - L.bottom, display: "flex", flexDirection: "column", justifyContent: justify, gap }}>
    {children}
  </div>
);

/** The board of the artwork: the tab, then one frosted panel. */
const Board: React.FC<{ heading: string; motion: React.CSSProperties; children: React.ReactNode }> = ({ heading, motion, children }) => {
  const L = useFrameLayout();
  return (
    <>
      <PresenterTab text={heading} style={motion} />
      <div style={{ ...presenterGlass, padding: L.pick(30, 26), display: "flex", flexDirection: "column", gap: L.pick(28, 22), ...motion }}>{children}</div>
    </>
  );
};


/**
 * The whole panel: the "Round Table" tab over the frosted board, the title (on the whole-panel video only: a
 * panelist's video comes out before the topic is announced), then the Speakers video's grid of centred cards
 * (portrait, name, role, organization in bold, and the other affiliations). On a panelist's video their card takes a
 * maroon keyline and the others fall back.
 */
const Panel: React.FC<{ config: RoundtableConfig; frames: number; table: RoundtableData; person: Panelist | null }> = ({ config, frames, table, person }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const n = table.panelists.length;
  // Three columns past four panelists.
  const columns = n > 4 ? 3 : 2;
  // A short last row is centred: its first card starts as far in as the row is short.
  const short = n % columns;
  const column = (i: number) => (short && i === n - short ? `${columns - short + 1} / span 2` : "span 2");
  const avatar = columns === 3 ? L.pick(160, 142) : L.pick(188, 166);
  // Logos keep to one line on every card, so a long career doesn't stretch its row: the card's inner width over the
  // most logos anyone has.
  const pad = L.pick(30, 25);
  const gridGap = L.pick(23, 18);
  const cardPad = L.pick(14, 11);
  const inner = (L.width - L.side * 2 - pad * 2 - gridGap * (columns - 1)) / columns - cardPad * 2;
  const most = Math.max(1, ...table.panelists.map((p) => previousOrganizations(p).length));
  const logo = Math.floor(Math.min(L.pick(52, 44), (inner - 8 * (most - 1)) / most));
  const motion = enterExit(frame, frames, { delay: 2, distance: 90 });
  const spot = person ? ramp(frame, 22, 20, easeInOut) : 0;
  return (
    <Column L={L} justify="center">
      <PresenterTab text={config.heading} style={motion} />
      <div style={{ ...presenterGlass, padding: pad, ...motion }}>
        {!person && (
          <div style={{ ...presenterTitle, fontSize: L.pick(44, 36) * (table.title.length > 70 ? 0.85 : 1), lineHeight: 1.12, paddingBottom: 18, marginBottom: 20, borderBottom: `1px solid ${presenterColors.divider}` }}>
            {table.title}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns * 2}, minmax(0, 1fr))`, alignContent: "center", gap: gridGap }}>
          {table.panelists.map((p, i) => {
            const lit = p.slug === person?.slug;
            const delay = 8 + i * 4;
            const move = enterExit(frame, frames, { delay, distance: 26 });
            // Panelists are announced in their order in the data: on a panelist's video the ones before are shown,
            // the ones after are still an unknown silhouette (as in the artwork), over their card laid out but hidden,
            // so the grid keeps its size.
            const unknown = p.unannounced || (person !== null && i > table.panelists.indexOf(person));
            return (
              <div
                key={p.slug}
                style={{
                  background: presenterColors.details,
                  borderRadius: 18,
                  padding: cardPad,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  minWidth: 0,
                  gridColumn: column(i),
                  boxShadow: lit ? `inset 0 0 0 ${3 * spot}px ${presenterColors.maroon}` : undefined,
                  position: "relative",
                  ...(unknown && { background: "none", padding: 0 }),
                  ...move,
                }}
              >
                {unknown ? (
                  <>
                    <div style={{ visibility: "hidden", padding: cardPad, display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <div style={{ width: avatar, height: avatar }} />
                      <div style={{ ...presenterTitle, minHeight: L.pick(62, 55), marginTop: 10, fontSize: columns === 3 ? L.pick(30, 27) : L.pick(35, 32) }}>{p.name}</div>
                      <div style={{ minHeight: L.pick(66, 60), margin: "3px 0 9px" }} />
                      <div style={{ marginTop: "auto" }}><Affiliations speaker={p} compact size={logo} /></div>
                    </div>
                    <div style={{ position: "absolute", inset: 0, display: "flex" }}>
                      <Unknown zoom={mix(ramp(frame, delay, 30), 1.06, 1)} />
                    </div>
                  </>
                ) : (
                  <>
                <SpeakerIdentity speaker={p} size={avatar} zoom={mix(ramp(frame, delay, 30), 1.06, 1)} />
                <div style={{ ...presenterTitle, minHeight: L.pick(62, 55), marginTop: 10, display: "flex", alignItems: "center", fontSize: columns === 3 ? L.pick(30, 27) : L.pick(35, 32), lineHeight: 1.05 }}>{p.name}</div>
                <div style={{ minHeight: L.pick(66, 60), margin: "3px 0 9px", fontFamily: fonts.sans, fontSize: L.pick(20, 18), lineHeight: 1.18, fontWeight: 650, color: presenterColors.maroon }}>
                  <div>{p.role}</div>
                  <div style={{ fontWeight: 800, marginTop: 3 }}>{p.organization || p.institution}</div>
                </div>
                <div style={{ marginTop: "auto" }}><Affiliations speaker={p} compact size={logo} /></div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Column>
  );
};

/**
 * A panelist still to be revealed, as in the Individual artwork: the question-mark silhouette (its own image, at half
 * opacity with an inner shadow) over a maroon-tinted card with a terracotta keyline.
 */
const Unknown: React.FC<{ zoom: number }> = ({ zoom }) => (
  <div style={{ flex: 1, position: "relative", borderRadius: 18, overflow: "hidden", background: "#62281E33", boxShadow: `inset 0 0 0 2px ${presenterColors.terracotta}` }}>
    {/* The figure's white ground is keyed out (the question mark with it), so it sits smaller than the card. */}
    <Img src={staticFile("roundtable/unknown.webp")} style={{ position: "absolute", inset: 0, margin: "auto", height: "78%", objectFit: "contain", opacity: 0.55, transform: `scale(${zoom})` }} />
    <div style={{ position: "absolute", inset: 0, borderRadius: 18, boxShadow: `inset 0 0 0 2px ${presenterColors.terracotta}, inset 0 6px 18px #62281E40` }} />
  </div>
);

/** The lighter panel inside the board, under the cards. */
const TopicBox: React.FC<{ frame: number; delay: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ frame, delay, children, style }) => (
  <div
    style={{
      borderRadius: 24,
      background: "linear-gradient(#F9EFD166, #F9EFD14D)",
      boxShadow: "inset 0 1.5px 0 #FFFFFF55",
      opacity: ramp(frame, delay, 18),
      transform: `translateY(${mix(ramp(frame, delay, 22), 24, 0)}px)`,
      ...style,
    }}
  >
    {children}
  </div>
);

/** A panel heading of the artwork: the cap icon and the heading in Bold maroon over a terracotta hairline. */
const TopicHeader: React.FC<{ title: string; frame: number; delay: number; size?: number; icon?: IconName; rule?: boolean }> = ({ title, frame, delay, size, icon = "cap", rule = true }) => {
  const L = useFrameLayout();
  const s = size ?? L.pick(36, 31) * (title.length > 70 ? 0.86 : 1);
  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", gap: s * 0.55, padding: L.pick("22px 28px 18px", "18px 24px 15px") }}>
        <Icon name={icon} size={s * 1.15} color={presenterColors.maroon} stroke={2.2} style={{ marginTop: s * 0.04 }} />
        <div style={{ ...presenterTitle, fontWeight: 700, letterSpacing: "-0.01em", fontSize: s, lineHeight: 1.12 }}>
          <Rise text={title} frame={frame} delay={delay + 4} stagger={1.5} />
        </div>
      </div>
      {rule && <div style={{ height: 2, background: presenterColors.divider, width: `${ramp(frame, delay + 6, 26) * 100}%` }} />}
    </div>
  );
};

/**
 * A panelist box as in last year's Speakers video: the maroon-tinted details panel, the portrait with its seal
 * centred, then the name in ExtraBold maroon over the role and, in bold, the organization.
 */
const PanelistCard: React.FC<{ person: Panelist; width: number; zoom?: number; style?: React.CSSProperties }> = ({ person, width, zoom = 1, style }) => {
  const L = useFrameLayout();
  const pad = L.pick(12, 11);
  const avatar = width - pad * 2;
  return (
    <div style={{ width, flexShrink: 0, background: presenterColors.details, borderRadius: 18, padding: pad, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", ...style }}>
      <SpeakerIdentity speaker={person} size={avatar} zoom={zoom} />
      <div style={{ ...presenterTitle, minHeight: L.pick(54, 50), marginTop: 10, display: "flex", alignItems: "center", fontSize: Math.min(L.pick(27, 25), width * 0.125) * (person.name.length > 17 ? 0.9 : 1), lineHeight: 1.05 }}>{person.name}</div>
      <div style={{ margin: "3px 0 4px", fontFamily: fonts.sans, fontSize: L.pick(17, 16), lineHeight: 1.18, fontWeight: 650, color: presenterColors.maroon }}>
        <div>{person.role}</div>
        <div style={{ fontWeight: 800, marginTop: 3 }}>{person.organization || person.institution}</div>
      </div>
    </div>
  );
};

const POINT_ICONS: IconName[] = ["search", "people", "spark", "star", "globe"];

/**
 * The topic, as in the Overall artwork: the row of panelist cards, then the lighter box headed by the cap icon and the
 * title, holding the abstract as points, laid out like the Speaker
 * video's About: an icon tile per point popping in, with a connector drawing down to the next tile.
 */
const Topic: React.FC<{ config: RoundtableConfig; frames: number; table: RoundtableData }> = ({ config, frames, table }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const motion = enterExit(frame, frames, { delay: 2, distance: 90 });
  const points = table.points.length ? table.points : table.abstract.split(/(?<=[.!?])\s+/).filter(Boolean);
  const spacing = Math.min(18, Math.floor((frames - 60) / (points.length + 3)));
  // Shrink type, tiles and spacing together once the points would outgrow the panel: by count, and by length.
  const chars = points.reduce((n, p) => n + p.length, 0);
  const fit = Math.max(0.68, Math.min(1, L.pick(6, 4) / Math.max(L.pick(6, 4), points.length), L.pick(420, 300) / Math.max(L.pick(420, 300), chars)) ** 0.6);
  const tile = Math.round(L.pick(64, 54) * fit);
  const pad = Math.round(L.pick(16, 12) * fit);
  const gap = Math.round(L.pick(14, 10) * fit);
  const n = table.panelists.length;
  const cardGap = n > 4 ? 12 : L.pick(18, 16);
  const card = Math.floor((L.width - L.side * 2 - L.pick(30, 26) * 2 - cardGap * (n - 1)) / n);
  return (
    <Column L={L} justify="center">
      <Board heading={config.heading} motion={motion}>
        {/* The panel as the artwork's row of cards, then the topic in the lighter box under it. */}
        <div style={{ display: "flex", justifyContent: "center", gap: cardGap }}>
          {table.panelists.map((p, i) => (
            // A flex wrapper, so every card stretches to the row's tallest, as in the artwork.
            <div key={p.slug} style={{ display: "flex", ...enterExit(frame, frames, { delay: 4 + i * 3, exitLead: (n - 1 - i) * 2, distance: 40 }) }}>
              {p.unannounced ? (
                <div style={{ width: card, display: "flex" }}>
                  <Unknown zoom={mix(ramp(frame, 4 + i * 3, 30), 1.08, 1)} />
                </div>
              ) : (
                <PanelistCard person={p} width={card} zoom={mix(ramp(frame, 4 + i * 3, 30), 1.08, 1)} />
              )}
            </div>
          ))}
        </div>
        <TopicBox frame={frame} delay={10}>
          <TopicHeader title={table.title} frame={frame} delay={10} />
          <ul style={{ listStyle: "none", padding: L.pick("20px 22px 24px", "16px 18px 20px"), margin: 0, display: "grid", gap }}>
          {points.map((point, i) => {
            const at = 30 + i * spacing;
            const p = land(frame, at + 2, 140);
            const grow = ramp(frame, at + 8, spacing + 4, easeInOut);
            return (
              <li key={i} style={{ ...presenterInset, position: "relative", zIndex: points.length - i, padding: pad, display: "flex", alignItems: "flex-start", gap: 20, ...enterExit(frame, frames, { delay: at, exitLead: (points.length - 1 - i) * 2, distance: 60 }) }}>
                {i < points.length - 1 && (
                  <div style={{ position: "absolute", left: pad + tile / 2 - 1.5, top: pad + tile, bottom: -(gap + pad), width: 3, borderRadius: 2, background: `linear-gradient(180deg, ${presenterColors.maroon}, ${presenterColors.terracotta})`, transformOrigin: "top", transform: `scaleY(${grow})` }} />
                )}
                <div style={{ width: tile, height: tile, flexShrink: 0, borderRadius: 15, background: palette.cream, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${mix(p, 0.6, 1)}) rotate(${mix(p, -12, 0)}deg)` }}>
                  <Icon name={POINT_ICONS[i % POINT_ICONS.length]} size={tile * 0.55} color={presenterColors.maroon} stroke={2.3} />
                </div>
                <span style={{ flex: 1, minWidth: 0, alignSelf: "center", fontFamily: fonts.sans, fontWeight: 600, color: presenterInk.text, fontSize: Math.round(L.pick(32, 26) * fit), lineHeight: 1.2, opacity: ramp(frame, at + 6, 14), transform: `translateX(${mix(ramp(frame, at + 6, 16), 24, 0)}px)` }}>{point}</span>
              </li>
            );
          })}
          </ul>
        </TopicBox>
      </Board>
    </Column>
  );
};

/** The intro's chip is the table's own kicker (data/sources.json), else the template's. */
const Intro: React.FC<{ scene: Scene; frames: number; table: RoundtableData }> = ({ scene, frames, table }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  return (
    <Column L={L} justify="flex-end" gap={L.pick(27, 22)}>
      <div style={{ ...presenterChip, textTransform: "uppercase", letterSpacing: "0.12em", ...enterExit(frame, frames, { delay: 14, distance: 24 }) }}>{table.kicker ?? scene.kicker}</div>
      <Title lines={scene.title ?? []} frame={frame} delay={20} size={L.pick(146, 120)} duration={frames} accent={1} />
      <div style={{ fontFamily: fonts.sans, fontSize: L.pick(36, 31), fontWeight: 650, color: cream(0.92), textShadow: `0 2px 10px ${palette.maroon}`, marginBottom: L.pick(0, 50) }}>
        <div><Rise text={`${edition.number} ${edition.name}`} frame={frame} delay={38} stagger={2} duration={frames} /></div>
        <div><Rise text={edition.university} frame={frame} delay={44} stagger={2} duration={frames} /></div>
      </div>
    </Column>
  );
};

/** One icon-led fact per line on a maroon inset, as in the Speaker template's details box. */
const Details: React.FC<{ rows: { icon: IconName; text: string }[]; size: number; style?: React.CSSProperties }> = ({ rows, size, style }) => (
  <div style={{ ...presenterInset, borderRadius: size * 0.95, padding: `${size * 0.15}px ${size * 0.57}px`, fontFamily: fonts.sans, fontWeight: 500, fontSize: size, color: presenterInk.text, lineHeight: 1.18, ...style }}>
    {rows.filter((r) => r.text).map((row) => (
      <div key={row.icon} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: size * 0.66, minHeight: size * 1.78 }}>
        <Icon name={row.icon} size={size * 1.05} color={presenterColors.maroon} stroke={2.3} style={{ flexShrink: 0 }} /> <span>{row.text}</span>
      </div>
    ))}
  </div>
);

/** The panelist alone: their spotlit card, large. */
const Reveal: React.FC<{ scene: Scene; frames: number; person: Panelist }> = ({ scene, frames, person }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const size = L.pick(440, 420);
  const width = L.pick(Math.round(size * 0.95), Math.round(size * 1.05));
  const wipe = ramp(frame, 6, 34, easeInOut);
  const motion = enterExit(frame, frames, { delay: 2, distance: 90 });
  const inner = ramp(frame, 22, 26);
  return (
    <Column L={L} justify="center">
      <PresenterTab text={scene.kicker ?? "Panelist"} style={motion} />
      <div style={{ ...presenterGlass, padding: L.pick(36, 30), display: "flex", flexDirection: "column", alignItems: "center", gap: L.pick(26, 20), ...motion }}>
        <div style={{ clipPath: `inset(${(1 - wipe) * 100}% 0 0 0 round 24px)` }}>
          <SpeakerIdentity speaker={person} size={size} width={width} zoom={mix(ramp(frame, 0, frames), 1.16, 1.02)} sealScale={L.pick(0.8, 0.85)} />
        </div>
        <div style={{ ...presenterTitle, fontSize: L.pick(84, 70) * (person.name.length > 18 ? 0.82 : 1), lineHeight: 1.02, textAlign: "center" }}>
          <Rise text={person.name} frame={frame} delay={20} stagger={5} duration={frames} />
        </div>
        <Details
          rows={[{ icon: "quill", text: person.role }, { icon: "building", text: person.organization || person.institution }]}
          size={L.pick(29, 26)}
          style={{ opacity: inner, transform: `translateY(${mix(inner, 16, 0)}px)` }}
        />
      </div>
    </Column>
  );
};

/**
 * A background line of the artwork: a terracotta keyline round the quill, "Label:" in terracotta then the title in
 * maroon, the place below in slate, and the place's logo on a taller tile that closes the line's right end. Title and
 * place each keep to one line: a long one is set smaller to fit the line's width.
 */
const EntryRow: React.FC<{ entry: BackgroundEntry; size: number; tile: number; lengths: { title: number; place: number }; style?: React.CSSProperties }> = ({ entry, size, tile, lengths, style }) => {
  // Every row of a list shares one size, set by its longest line: Raleway runs about 0.55em a character, and cqw is
  // the text column's width.
  const fit = (base: number, chars: number) => `min(${base}px, ${(100 / (Math.max(1, chars) * 0.55)).toFixed(2)}cqw)`;
  const line: React.CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  return (
    <div style={{ display: "flex", alignItems: "center", ...style }}>
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          gap: size * 0.55,
          // As in the artwork the outline is open on the right: its top and bottom lines run on under the logo box.
          marginRight: -tile * 0.04,
          padding: `${size * 0.38}px ${size * 0.5}px ${size * 0.38}px ${size * 0.55}px`,
          borderRadius: `${size * 0.6}px 0 0 ${size * 0.6}px`,
          border: `1.5px solid ${presenterColors.terracotta}`,
          borderRight: "none",
          fontFamily: fonts.sans,
          lineHeight: 1.2,
        }}
      >
        <Icon name="quill" size={size * 1.3} color={presenterColors.terracotta} stroke={2} />
        <div style={{ flex: 1, minWidth: 0, containerType: "inline-size" }}>
          <div style={{ ...line, fontSize: fit(size, lengths.title), fontWeight: 500, color: presenterColors.maroon }}>
            {entry.label && <span style={{ fontWeight: 700, color: presenterColors.terracotta }}>{entry.label}: </span>}
            {entry.title}
          </div>
          {entry.place && <div style={{ ...line, fontSize: fit(size * 0.76, lengths.place), fontWeight: 500, color: presenterColors.maroon, marginTop: size * 0.1 }}>{entry.place}</div>}
        </div>
      </div>
      {/* The artwork's logo box: maroon at 20%, corners a quarter of its size, the logo about three quarters across. */}
      <div style={{ position: "relative", flexShrink: 0, width: tile, height: tile, borderRadius: tile * 0.24, background: "#62281E33", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* No disc of its own: the logo sits straight on the box (LogoTile draws its image at 74% of its size). */}
        <LogoTile src={entry.logo} name={entry.place ?? entry.title} size={Math.round((tile * 0.72) / 0.74)} style={{ background: "none", boxShadow: "none" }} />
      </div>
    </div>
  );
};

/** The panelist's two backgrounds, side by side on a post as in the artwork, one above the other on a story. */
const Background: React.FC<{ config: RoundtableConfig; frames: number; person: Panelist }> = ({ config, frames, person }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const motion = enterExit(frame, frames, { delay: 2, distance: 90 });
  const sections = [
    { title: config.sections.scientific, entries: person.scientific },
    { title: config.sections.industrial, entries: person.industrial },
  ].filter((s) => s.entries.length);
  if (person.industrialFirst) sections.reverse();
  // Lines keep to one line, so the Post sets the two lists side by side only while their longest lines fit a half
  // width at a readable size; otherwise it stacks them as the Story does.
  const titleLength = (e: BackgroundEntry) => (e.label ? e.label.length + 2 : 0) + e.title.length;
  const placeLength = (e: BackgroundEntry) => e.place?.length ?? 0;
  const longest = (length: (e: BackgroundEntry) => number, entries = sections.flatMap((s) => s.entries)) => Math.max(0, ...entries.map(length));
  // A short background (four lines or fewer) stacks in one column on the Post too, rather than leaving half-empty boxes.
  const sideBySide = !L.story && sections.length === 2 && sections.reduce((n, s) => n + s.entries.length, 0) > 4 && longest(titleLength) <= 34 && longest(placeLength) <= 44;
  // Shrink rows and type together once the lists would outgrow the panel.
  const rows = sideBySide ? Math.max(...sections.map((s) => s.entries.length)) : sections.reduce((n, s) => n + s.entries.length, 0);
  const room = L.pick(8.5, sideBySide ? 6 : 6.5);
  const fit = Math.max(0.62, Math.min(1, (room / Math.max(room, rows + (sideBySide ? 0 : sections.length * 0.9))) ** 0.75));
  const size = Math.round(L.pick(25, sideBySide ? 21 : 23) * fit);
  const tile = Math.round(L.pick(80, sideBySide ? 68 : 74) * fit);
  const gap = Math.round(L.pick(16, 12) * fit);
  const photo = L.pick(128, 120);
  let order = 0;
  return (
    <Column L={L} justify="center">
      <Board heading={config.heading} motion={motion}>
        <div style={{ display: "flex", alignItems: "center", gap: L.pick(26, 22) }}>
          <div style={{ borderRadius: 22, padding: 3, background: presenterColors.maroon }}>
            <SpeakerIdentity speaker={person} size={photo} width={Math.round(photo * 1.05)} radius={20} zoom={mix(ramp(frame, 4, 30), 1.1, 1)} sealScale={0.9} />
          </div>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: L.pick(10, 8), opacity: ramp(frame, 8, 22) }}>
            <div style={{ ...presenterTitle, fontSize: L.pick(50, 44), lineHeight: 1.03 }}>{person.name}</div>
            <div style={{ fontFamily: fonts.sans, fontWeight: 650, fontSize: L.pick(25, 22), lineHeight: 1.2, color: maroon(0.8) }}>
              {person.role}
              {(person.organization || person.institution) && <span style={{ fontWeight: 800 }}> · {person.organization || person.institution}</span>}
            </div>
            <PresenterRule grow={ramp(frame, 12, 26)} style={{ marginTop: 4 }} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: sideBySide ? "row" : "column", gap: L.pick(22, 18), alignItems: "stretch" }}>
          {sections.map((section, s) => (
            <TopicBox key={section.title} frame={frame} delay={10 + s * 6} style={{ flex: 1, minWidth: 0 }}>
              <TopicHeader title={section.title} frame={frame} delay={10 + s * 6} size={Math.round(L.pick(32, sideBySide ? 25 : 28) * Math.max(0.85, fit))} />
              <div style={{ display: "flex", flexDirection: "column", gap, padding: L.pick("20px 22px 24px", sideBySide ? "16px 14px 18px" : "16px 18px 18px") }}>
                {section.entries.map((entry, i) => {
                  const at = 22 + order++ * 5;
                  const p = land(frame, at, 140);
                  return (
                    <EntryRow
                      key={i}
                      entry={entry}
                      lengths={{ title: longest(titleLength, section.entries), place: longest(placeLength, section.entries) }}
                      size={size}
                      tile={tile}
                      style={{ opacity: Math.min(1, p * 1.4), transform: `translateX(${mix(p, 40, 0)}px)` }}
                    />
                  );
                })}
              </div>
            </TopicBox>
          ))}
        </div>
      </Board>
    </Column>
  );
};

const Cta: React.FC<{ scene: Scene; frames: number; table: RoundtableData; person: Panelist | null }> = ({ scene, frames, table, person }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const motion = enterExit(frame, frames + 24, { delay: 6, distance: 44 });
  const pulse = 0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 0.9);
  // A panelist's video closes on the call alone: no faces, and no title before the topic is announced.
  const faces = person ? [] : table.panelists.filter((p) => !p.unannounced);
  const photo = L.pick(80, 68);
  return (
    <Column L={L} justify="flex-end" gap={L.pick(24, 20)}>
      {/* Clear of the sponsor row, which on a post sits 50px higher to clear the mountain edge. */}
      <div style={{ ...presenterGlass, display: "flex", flexDirection: "column", gap: 20, padding: L.pick(48, 38), marginBottom: L.pick(36, 86), ...motion }}>
        {!person && (
          <>
            <div style={{ display: "flex", opacity: ramp(frame, 10, 20) }}>
              {faces.map((p, i) => (
                <div key={p.slug} style={{ marginLeft: i ? -photo * 0.22 : 0, borderRadius: Math.round(photo * 0.14) + 3, padding: 3, background: presenterColors.cream, zIndex: faces.length - i }}>
                  <SpeakerIdentity speaker={p} size={photo} radius={Math.round(photo * 0.14)} sealScale={0} />
                </div>
              ))}
            </div>
            <div style={{ ...presenterTitle, fontWeight: 700, letterSpacing: "-0.01em", fontSize: L.pick(30, 26) * (table.title.length > 70 ? 0.85 : 1), lineHeight: 1.15, opacity: ramp(frame, 12, 20) }}>{table.title}</div>
            <PresenterRule grow={ramp(frame, 12, 26)} />
          </>
        )}
        <div style={{ ...presenterChip, textTransform: "uppercase", letterSpacing: "0.12em", opacity: ramp(frame, 14, 18) }}>{scene.kicker}</div>
        <div style={{ ...presenterTitle, fontSize: L.pick(110, 92), lineHeight: 1 }}>
          {(scene.title ?? []).map((line, i) => <div key={line}><Rise text={line} frame={frame} delay={18 + 6 * i} /></div>)}
        </div>
        <div style={{ fontFamily: fonts.sans, fontWeight: 700, fontSize: L.pick(30, 27), color: presenterColors.maroon }}>
          <Rise text={`${edition.number} ${edition.name} · ${edition.dates}`} frame={frame} delay={30} stagger={2} />
        </div>
        <div
          style={{
            ...presenterChip,
            gap: 16,
            padding: L.pick("20px 34px", "17px 28px"),
            fontSize: L.pick(34, 30),
            fontWeight: 800,
            background: `linear-gradient(135deg, ${presenterColors.terracotta}, ${presenterColors.maroon})`,
            boxShadow: `0 0 ${18 + pulse * 22}px ${presenterColors.terracotta}88`,
            ...enterExit(frame, frames + 24, { delay: 40, distance: 30 }),
          }}
        >
          {edition.website}
          <Icon name="arrow" size={L.pick(36, 32)} color={presenterColors.cream} stroke={2.4} style={{ transform: `translateX(${pulse * 6}px)` }} />
        </div>
      </div>
    </Column>
  );
};

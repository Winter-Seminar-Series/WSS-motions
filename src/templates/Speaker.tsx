import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import defaultConfig from "../../data/templates/speaker.json";
import edition from "../../data/edition.json";
import { clamp, easeInOut, enterExit, exitOut, land, mix, ramp } from "../anim";
import { PresenterFrame, PresenterTab, presenterChip, presenterColors, presenterGlass, presenterInk, presenterInset, PresenterRule, presenterTheme, presenterTitle } from "../brand/presentations";
import { LogoTile } from "../components/Brand";
import { Icon, IconName } from "../components/Icons";
import { LOOKS, Shell } from "../components/Shell";
import { SpeakerIdentity } from "../components/SpeakerIdentity";
import { Rise, Title } from "../components/Type";
import { Frame, useFrameLayout } from "../format";
import { cream, fonts, maroon, palette } from "../theme";
import { buildTimeline } from "../timeline";
import type { NewSpeakerData, SpeakerSummary } from "./types";

interface Scene {
  type: "intro" | "reveal" | "about" | "career" | "talk" | "cta";
  duration: number;
  kicker?: string;
  title?: string[];
  max?: number;
  format?: string;
}

export interface SpeakerConfig {
  video: { fps: number; bpm: number };
  backgroundOverlayOpacity?: number;
  scenes: Scene[];
}

export type SpeakerProps = {
  config: SpeakerConfig;
  speakerData: NewSpeakerData | null;
  /** Soundtrack under public/: music/speaker.wav, or music/speaker-<slug>.wav for a speaker with their own timing. */
  music: string;
};

export const speakerDefaults: SpeakerProps = {
  config: defaultConfig as SpeakerConfig,
  speakerData: null,
  music: "music/speaker.wav",
};

export const speakerTimeline = ({ config }: SpeakerProps) => buildTimeline(config.scenes, config.video.fps);

/**
 * Styled like the Speakers recap: Raleway, the presenter keyline frame and masthead, a still background, and
 * milky presenter panels with maroon type behind diamond-ruled section headings.
 */
export const Speaker: React.FC<SpeakerProps> = (props) => {
  const { config, speakerData: data } = props;
  if (!data) throw new Error('WSS API content is missing. Start Studio with npm run studio or render with npm run render.');
  const timeline = speakerTimeline(props);
  return (
    <Shell
      timeline={timeline}
      label="New speaker"
      blurredBackgroundOverlayOpacity={config.backgroundOverlayOpacity}
      style={presenterTheme}
      brandFrame={<PresenterFrame edition={edition.number} website={edition.website} sponsorsFrom={timeline.slots.find((slot) => slot.scene.type === "cta")?.from} />}
      stillBackground
      // The frosted panels do the blurring; the art behind stays nearly sharp.
      backgroundBlurScale={0.1}
      music={props.music}
      looks={(s) => (s.type === "intro" ? LOOKS.hero : s.type === "cta" ? LOOKS.close : { ...LOOKS.glass, dim: 0.18 })}
      render={(scene, frames) => {
        switch (scene.type) {
          case "intro":
            return <Intro scene={scene} frames={frames} />;
          case "reveal":
            return <Reveal scene={scene} frames={frames} data={data} />;
          case "about":
            return <About scene={scene} frames={frames} data={data} />;
          case "career":
            return <Career scene={scene} frames={frames} data={data} />;
          case "talk":
            return <Talk scene={scene} frames={frames} data={data} />;
          case "cta":
            return <Cta scene={scene} frames={frames} data={data} />;
        }
      }}
    />
  );
};

const Column: React.FC<{ L: Frame; children: React.ReactNode; justify?: React.CSSProperties["justifyContent"]; gap?: number }> = ({
  L,
  children,
  justify = "flex-start",
  gap = 0,
}) => (
  <div style={{ position: "absolute", left: L.side, right: L.side, top: L.top, bottom: L.height - L.bottom, display: "flex", flexDirection: "column", justifyContent: justify, gap }}>
    {children}
  </div>
);

/**
 * The details box of the speaker SVG, in proportion to its type size (16.7px there): one icon-led line per fact on a
 * 1.78× pitch, Raleway Medium in dark slate (Regular in the SVG; Medium reads like its PNG at video size), icons at 1.05× in maroon with a heavier stroke (terracotta at 0.86× in the SVG, too faint on the box) with a 0.66× gap, 0.57× side padding and a
 * 0.95× corner radius. A highlighted line is SemiBold maroon.
 */
const Details: React.FC<{ rows: { icon: IconName; text: string; strong?: boolean }[]; size: number; center?: boolean; style?: React.CSSProperties }> = ({ rows, size, center, style }) => (
  <div style={{ ...presenterInset, borderRadius: size * 0.95, padding: `${size * 0.15}px ${size * 0.57}px`, fontFamily: fonts.sans, fontWeight: 500, fontSize: size, color: presenterInk.text, lineHeight: 1.18, ...style }}>
    {rows.map((row) => (
      <div key={row.text} style={{ display: "flex", alignItems: "center", justifyContent: center ? "center" : undefined, gap: size * 0.66, minHeight: size * 1.78, ...(row.strong ? { fontWeight: 600, color: presenterColors.maroon } : {}) }}>
        <Icon name={row.icon} size={size * 1.05} color={presenterColors.maroon} stroke={2.3} style={{ flexShrink: 0 }} /> <span>{row.text}</span>
      </div>
    ))}
  </div>
);


const roleRows = (speaker: SpeakerSummary) => [
  { icon: "spark" as const, text: speaker.role },
  { icon: "building" as const, text: speaker.organization || speaker.institution },
].filter((row) => row.text);

const Intro: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  return (
    // On a post the content area ends just above the website line; lift the text clear of it, as the closing panel does.
    <Column L={L} justify="flex-end" gap={L.pick(27, 22)}>
      <div style={{ ...presenterChip, textTransform: "uppercase", letterSpacing: "0.12em", ...enterExit(frame, frames, { delay: 14, distance: 24 }) }}>{scene.kicker}</div>
      <Title lines={scene.title ?? []} frame={frame} delay={20} size={L.pick(146, 120)} duration={frames} accent={1} />
      <div style={{ fontFamily: fonts.sans, fontSize: L.pick(36, 31), fontWeight: 650, color: cream(0.92), textShadow: `0 2px 10px ${palette.maroon}`, marginBottom: L.pick(0, 50) }}>
        <div><Rise text={`${edition.number} ${edition.name}`} frame={frame} delay={38} stagger={2} duration={frames} /></div>
        <div><Rise text={edition.university} frame={frame} delay={44} stagger={2} duration={frames} /></div>
      </div>
    </Column>
  );
};

/** The face, the name, the organization, on one presenter card. */
const Reveal: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  const size = L.pick(420, 476);
  const revealPhoto = L.story ? speaker.storyRevealPhoto : undefined;
  const width = L.pick(size, Math.round(size * 0.84));
  const zoom = revealPhoto ? 1 : mix(ramp(frame, 0, frames), 1.16, 1.02);
  const wipe = ramp(frame, 6, 34, easeInOut);
  const motion = enterExit(frame, frames, { delay: 2, distance: 90 });
  const inner = ramp(frame, 22, 26);
  return (
    <Column L={L} justify="center">
      <PresenterTab text={scene.kicker ?? "Featured speaker"} style={motion} />
      <div style={{ ...presenterGlass, padding: L.pick(36, 34), display: "flex", flexDirection: "column", alignItems: "center", gap: L.pick(26, 20), ...motion }}>
        <div style={{ clipPath: `inset(${(1 - wipe) * 100}% 0 0 0 round 24px)` }}>
          <SpeakerIdentity speaker={revealPhoto ? { ...speaker, photo: revealPhoto } : speaker} size={size} width={width} zoom={zoom} top={L.story && !!speaker.storyPhotoTop} sealScale={L.pick(0.8, speaker.postSealScale ?? 1)} />
        </div>
        <div style={{ ...presenterTitle, fontSize: L.pick(84, 70) * (speaker.name.length > 18 ? 0.82 : 1), lineHeight: 1.02, textAlign: "center" }}>
          <Rise text={speaker.name} frame={frame} delay={20} stagger={5} duration={frames} />
        </div>
        <Details rows={roleRows(speaker)} size={L.pick(29, 26)} center style={{ opacity: inner, transform: `translateY(${mix(inner, 16, 0)}px)` }} />
      </div>
    </Column>
  );
};

const ABOUT_ICONS: IconName[] = ["star", "search", "spark", "globe", "people"];

/** Who they are, read in on the panel. */
const About: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  const motion = enterExit(frame, frames, { delay: 2, distance: 90 });
  const photo = L.pick(176, 164);
  const points = speaker.highlights.length ? speaker.highlights : speaker.intro.split(/(?<=[.!?])\s+/).filter(Boolean);
  const spacing = Math.min(16, Math.floor(frames / (points.length + 4)));
  // Shrink type, tiles and spacing together once the points would outgrow the panel: by count past four, and by
  // total length past about 400 characters.
  const chars = points.reduce((n, p) => n + p.length, 0);
  const fit = Math.max(0.68, Math.min(1, 4 / Math.max(4, points.length), 400 / Math.max(400, chars)) ** 0.6);
  const tile = Math.round(L.pick(64, 56) * fit);
  const pad = Math.round(L.pick(18, 14) * fit);
  const gap = Math.round(L.pick(16, 12) * fit);
  return (
    <Column L={L} justify="center">
      <PresenterTab text={scene.kicker ?? "About"} style={motion} />
      <div style={{ ...presenterGlass, padding: 34, ...motion }}>
        <div style={{ display: "flex", alignItems: "center", gap: L.pick(26, 22), paddingBottom: L.pick(24, 22) }}>
          <SpeakerIdentity speaker={speaker} size={photo} width={Math.round(photo * 0.84)} zoom={mix(ramp(frame, 4, 30), 1.12, 1)} sealScale={L.pick(1, speaker.postSealScale ?? 1)} />
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: L.pick(12, 10), opacity: ramp(frame, 8, 22) }}>
            <div style={{ ...presenterTitle, fontSize: L.pick(49, 46), lineHeight: 1.03 }}>{speaker.name}</div>
            <Details rows={roleRows(speaker)} size={L.pick(25, 24)} />
          </div>
        </div>
        <PresenterRule grow={ramp(frame, 12, 26)} />
        {/* Laid out like the career path: an icon tile per point, popping in, with a connector drawing down to the next
            tile. Each row stacks above the next so its connector runs over the next row's panel to that row's tile. */}
        <ul style={{ listStyle: "none", padding: 0, margin: "22px 0 0", display: "grid", gap }}>
          {points.map((point, i) => {
            const at = 14 + i * spacing;
            const p = land(frame, at + 2, 140);
            const grow = ramp(frame, at + 8, spacing + 4, easeInOut);
            return (
              <li key={i} style={{ ...presenterInset, position: "relative", zIndex: points.length - i, padding: pad, display: "flex", alignItems: "flex-start", gap: 22, ...enterExit(frame, frames, { delay: at, exitLead: (points.length - 1 - i) * 2, distance: 60 }) }}>
                {i < points.length - 1 && (
                  <div style={{ position: "absolute", left: pad + tile / 2 - 1.5, top: pad + tile, bottom: -(gap + pad), width: 3, borderRadius: 2, background: `linear-gradient(180deg, ${presenterColors.maroon}, ${presenterColors.terracotta})`, transformOrigin: "top", transform: `scaleY(${grow})` }} />
                )}
                <div style={{ width: tile, height: tile, flexShrink: 0, borderRadius: 15, background: palette.cream, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${mix(p, 0.6, 1)}) rotate(${mix(p, -12, 0)}deg)` }}>
                  <Icon name={ABOUT_ICONS[i % ABOUT_ICONS.length]} size={tile * 0.55} color={presenterColors.maroon} stroke={2.3} />
                </div>
                <span style={{ flex: 1, minWidth: 0, alignSelf: "center", fontFamily: fonts.sans, fontWeight: 600, color: presenterInk.text, fontSize: Math.round(L.pick(34, 30) * fit), lineHeight: 1.2, opacity: ramp(frame, at + 6, 14), transform: `translateX(${mix(ramp(frame, at + 6, 16), 24, 0)}px)` }}>{point}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </Column>
  );
};

const firstName = (name: string) => name.split(" ")[0];
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

const Career: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  const steps = speaker.career.slice(-(scene.max ?? 5));
  // Past five steps, rows, logos and type shrink together so the whole path still fits.
  const fit = Math.min(1, 5 / Math.max(5, steps.length)) ** 0.8;
  const tile = Math.round(L.pick(104, 80) * fit);
  const rowGap = Math.round(L.pick(22, 16) * fit);
  const pad = Math.round(L.pick(20, 16) * fit);
  // A role with a line break (a title, then a unit) stays in the same row, with its type set smaller to fit.
  const twoRow = (role?: string) => !!role && role.includes(String.fromCharCode(10));
  const rowH = tile + pad * 2;
  const line = interpolate(frame, [8, 8 + steps.length * 7 + 10], [0, 1], { ...clamp, easing: easeInOut });
  const current = (name: string) => name === speaker.institution || speaker.organization.startsWith(name);
  const heading = enterExit(frame, frames, { delay: 2, distance: 36 });
  return (
    <Column L={L} justify="center">
      <PresenterTab text={scene.kicker ?? `${firstName(speaker.name)}’s path`} style={heading} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: rowGap }}>
        {/* Connectors from each logo down to the next, drawing in turn. They span only the space between tiles:
            each row's motion transform is its own stacking context, so a line across the rows would cover the logos. */}
        {steps.slice(1).map((step, i) => {
          const grow = clamp01(line * (steps.length - 1) - i);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: pad + tile / 2 - 1.5,
                top: i * (rowH + rowGap) + pad + tile,
                width: 3,
                height: (pad * 2 + rowGap) * grow,
                background: `linear-gradient(180deg, ${presenterColors.maroon}, ${presenterColors.terracotta})`,
                borderRadius: 2,
                // Leaves with the row above it (rows leave top first), not after the whole list is gone.
                opacity: exitOut(frame, frames, 6, (steps.length - 1 - i) * 2 + 4),
                zIndex: 2,
              }}
            />
          );
        })}
        {steps.map((step, i) => {
          const now = step.current ?? current(step.name);
          const p = land(frame, 10 + i * 7, 140);
          return (
            <div key={i} style={{ ...presenterGlass, height: rowH, padding: pad, display: "flex", alignItems: "center", gap: 26, ...enterExit(frame, frames, { delay: 8 + i * 7, exitLead: (steps.length - 1 - i) * 2, distance: 60 }) }}>
              <LogoTile src={step.logo} name={step.name} size={tile} style={{ zIndex: 3, borderRadius: 15, boxShadow: "none", background: palette.cream, transform: `scale(${mix(p, 0.85, 1)})` }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ ...presenterTitle, fontSize: Math.round(L.pick(38, 32) * Math.max(0.85, fit)), letterSpacing: "-0.015em", lineHeight: 1.1 }}>{step.name}</div>
                {(step.role ?? (now ? speaker.role : undefined)) && (
                  <div style={{ fontFamily: fonts.sans, fontWeight: 650, fontSize: Math.round(L.pick(24, 21) * Math.max(0.9, fit) * (twoRow(step.role) ? 0.85 : 1)), lineHeight: 1.15, color: maroon(0.75), marginTop: 4, ...(twoRow(step.role) ? { whiteSpace: "pre-line" } : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }), opacity: ramp(frame, 14 + i * 7, 18) }}>{step.role ?? speaker.role}</div>
                )}
              </div>
              {now && <div style={{ ...presenterChip, textTransform: "uppercase", letterSpacing: "0.14em", fontSize: 18, opacity: ramp(frame, 36, 18) }}>Now</div>}
            </div>
          );
        })}
      </div>
    </Column>
  );
};

const formatDate = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
};

const Talk: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { talk, speaker } = data;
  const titleSize = L.pick(58, 48) * (talk.title.length > 70 ? 0.85 : 1);
  const motion = enterExit(frame, frames, { delay: 2, distance: 90 });
  const photo = L.pick(96, 80);
  const meta: { icon: IconName; text: string }[] = [
    { icon: "calendar", text: formatDate(talk.date) },
    { icon: talk.mode === "Online" ? "screen" : "pin", text: talk.mode },
  ];
  return (
    <Column L={L} justify="center">
      <PresenterTab text={scene.kicker ?? "The talk"} style={motion} />
      <div style={{ ...presenterGlass, padding: L.pick(36, 34), ...motion }}>
        {scene.format && (
          <div style={{ ...presenterChip, textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: L.pick(22, 16), opacity: ramp(frame, 8, 18) }}>
            <Icon name="mic" size={22} color={presenterColors.cream} /> {scene.format}
          </div>
        )}
        <div style={{ ...presenterTitle, fontSize: titleSize, lineHeight: 1.08 }}>
          <Rise text={talk.title} frame={frame} delay={10} stagger={2} />
        </div>
        <PresenterRule grow={ramp(frame, 34, 30)} style={{ marginTop: L.pick(26, 18) }} />
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: L.pick(24, 18), opacity: ramp(frame, 38, 20) }}>
          <SpeakerIdentity speaker={speaker} size={photo} radius={Math.round(photo * 0.14)} sealScale={L.pick(1, speaker.postSealScale ?? 1)} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...presenterTitle, fontSize: L.pick(34, 30), lineHeight: 1.05 }}>{speaker.name}</div>
            <div style={{ fontFamily: fonts.sans, fontWeight: 650, fontSize: L.pick(23, 21), color: maroon(0.75), marginTop: 4 }}>{[speaker.role, speaker.organization].filter(Boolean).join(' · ')}</div>
          </div>
        </div>
        {talk.keywords.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: L.pick(22, 16) }}>
            {talk.keywords.map((k, i) => (
              <div key={k} style={{ ...presenterChip, fontSize: L.pick(20, 20), ...enterExit(frame, frames, { delay: 40 + i * 6, distance: 24 }) }}>{k}</div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: L.pick(talk.keywords.length ? 14 : 22, talk.keywords.length ? 12 : 16) }}>
          {meta.map((m, i) => (
            <Details key={m.text} rows={[{ ...m, strong: i === 0 }]} size={L.pick(25, 22)} style={{ opacity: ramp(frame, 42 + i * 5, 18) }} />
          ))}
        </div>
      </div>
    </Column>
  );
};

const Cta: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  const motion = enterExit(frame, frames + 24, { delay: 6, distance: 44 });
  const pulse = 0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 0.9);
  const photo = L.pick(88, 76);
  return (
    <Column L={L} justify="flex-end" gap={L.pick(24, 20)}>
      {/* Clear of the sponsor row, which on a post sits 50px higher to clear the mountain edge. */}
      <div style={{ ...presenterGlass, display: "flex", flexDirection: "column", gap: 20, padding: L.pick(48, 38), marginBottom: L.pick(36, 86), ...motion }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: ramp(frame, 10, 20) }}>
          <SpeakerIdentity speaker={speaker} size={photo} radius={Math.round(photo * 0.14)} sealScale={L.pick(1, speaker.postSealScale ?? 1)} />
          <div>
            <div style={{ ...presenterTitle, fontSize: L.pick(32, 28), lineHeight: 1.05 }}>{speaker.name}</div>
            <div style={{ fontFamily: fonts.sans, fontWeight: 650, fontSize: L.pick(22, 20), color: maroon(0.75), marginTop: 3 }}>{speaker.organization}</div>
          </div>
        </div>
        <PresenterRule grow={ramp(frame, 12, 26)} />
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

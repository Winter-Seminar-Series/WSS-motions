import React from "react";
import { Sequence, useCurrentFrame } from "remotion";
import defaultConfig from "../../data/templates/speakers.json";
import edition from "../../data/edition.json";
import { enterExit, land, mix, ramp } from "../anim";
import { PresenterFrame, PresenterSectionHeading, presenterChip, presenterColors, presenterSurface, presenterTheme, presenterTitle } from "../brand/presentations";
import { LogoTile } from "../components/Brand";
import { Affiliations } from "../components/Affiliations";
import { Icon } from "../components/Icons";
import { SpeakerIdentity } from "../components/SpeakerIdentity";
import { LOOKS, Shell } from "../components/Shell";
import { Rise, Title } from "../components/Type";
import { Frame, useFrameLayout } from "../format";
import { cream, fonts, palette } from "../theme";
import { buildTimeline, paginate } from "../timeline";
import type { SpeakerSummary, SpeakersData } from "./types";

interface Scene {
  type: "intro" | "pages" | "panels" | "institutions" | "outro";
  duration?: number;
  pageDuration?: number;
  perPage?: number;
  kicker?: string;
  title?: string[];
  /** Institutions scene: names in display order; unlisted ones follow in order of first appearance. */
  order?: string[];
}

export interface SpeakersConfig {
  video: { fps: number; bpm: number };
  edition: string;
  backgroundImage?: string;
  backgroundOverlayOpacity?: number;
  scenes: Scene[];
}

// A type alias, not an interface: Composition props must be assignable to Record<string, unknown>.
export type SpeakersProps = {
  config: SpeakersConfig;
  speakersData: SpeakersData | null;
};

export const speakersDefaults: SpeakersProps = {
  config: defaultConfig as SpeakersConfig,
  speakersData: null,
};

export const speakersTimeline = ({ config, speakersData }: SpeakersProps) =>
  buildTimeline(config.scenes, config.video.fps, (s) => s.type === "panels"
    ? Math.max(1, speakersData?.roundTables.length ?? 0)
    : Math.max(1, Math.ceil((speakersData?.speakers.length ?? 0) / (s.perPage ?? 3))));

const eventDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** One entry per institution with the first logo found for it, in `order`, then in order of first appearance. */
const institutionsOf = (speakers: SpeakerSummary[], order: string[] = []) => {
  const seen = new Map<string, { name: string; logo: string | null }>();
  for (const s of speakers) {
    const name = s.institution || s.organization;
    if (!seen.has(name)) seen.set(name, { name, logo: s.orgLogo });
  }
  const key = (name: string) => name.trim().toLowerCase();
  const rank = new Map(order.map((name, i) => [key(name), i]));
  const at = (name: string) => rank.get(key(name)) ?? order.length;
  // Array sort is stable, so unlisted institutions keep their order of first appearance.
  return [...seen.values()].sort((a, b) => at(a.name) - at(b.name));
};

export const Speakers: React.FC<SpeakersProps> = (props) => {
  const { config, speakersData: data } = props;
  if (!data) throw new Error('WSS API content is missing. Start Studio with npm run studio or render with npm run render.');
  const timeline = speakersTimeline(props);
  return (
    <Shell
      timeline={timeline}
      editionLabel={config.edition}
      label="Previous edition"
      backgroundImage={config.backgroundImage}
      blurredBackgroundContrast={0.9}
      blurredBackgroundOverlayOpacity={config.backgroundOverlayOpacity}
      style={presenterTheme}
      brandFrame={<PresenterFrame edition={edition.number} website={edition.website} sponsorsFrom={timeline.slots.find((slot) => slot.scene.type === "outro")?.from} />}
      stillBackground
      music="music/speakers.wav"
      looks={(s) => (s.type === "intro" ? LOOKS.hero : s.type === "outro" ? LOOKS.close : { ...LOOKS.glass, dim: 0.18 })}
      render={(scene, frames) => {
        switch (scene.type) {
          case "intro":
            return <Intro scene={scene} frames={frames} data={data} archiveEdition={config.edition} />;
          case "pages":
            return <Pages scene={scene} speakers={data.speakers} fps={config.video.fps} />;
          case "panels":
            return <Panels scene={scene} frames={frames} data={data} fps={config.video.fps} />;
          case "institutions":
            return <Institutions scene={scene} frames={frames} speakers={[...data.speakers, ...data.roundTables.flatMap((r) => r.speakers)]} />;
          case "outro":
            return <Outro scene={scene} frames={frames} data={data} />;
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
  <div
    style={{
      position: "absolute",
      left: L.side,
      right: L.side,
      top: L.top,
      bottom: L.height - L.bottom,
      display: "flex",
      flexDirection: "column",
      justifyContent: justify,
      gap,
    }}
  >
    {children}
  </div>
);

const Intro: React.FC<{ scene: Scene; frames: number; data: SpeakersData; archiveEdition: string }> = ({ scene, frames, data, archiveEdition }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  return (
    <Column L={L} justify="flex-end" gap={L.pick(27, 22)}>
      <div style={{ ...presenterChip, textTransform: "uppercase", letterSpacing: "0.12em", ...enterExit(frame, frames, { delay: 14, distance: 24 }) }}>
        A look back at the {archiveEdition} WSS
      </div>
      <Title lines={scene.title ?? []} frame={frame} delay={20} size={L.pick(146, 120)} duration={frames} accent={1} />
      <div style={{ fontFamily: fonts.sans, fontSize: L.pick(36, 31), fontWeight: 650, color: cream(0.92), textShadow: `0 2px 10px ${palette.maroon}` }}>
        <Rise text={`${eventDate(data.event.startDate)} · ${edition.university}`} frame={frame} delay={38} stagger={2} duration={frames} />
      </div>
    </Column>
  );
};

const Pages: React.FC<{ scene: Scene; speakers: SpeakerSummary[]; fps: number }> = ({ scene, speakers, fps }) => {
  const L = useFrameLayout();
  const perPage = scene.perPage ?? 3;
  const pages = paginate(speakers, perPage);
  const pageFrames = Math.round((scene.pageDuration ?? 3) * fps);
  const headerH = L.pick(76, 68);
  const gap = L.pick(28, 22);
  const cardH = Math.min(L.pick(366, 300), (L.bottom - L.top - headerH - gap * (perPage - 1)) / perPage);
  return (
    <>
      {pages.map((page, p) => (
        <Sequence key={p} from={p * pageFrames} durationInFrames={pageFrames} layout="none">
          <SpeakerPage heading={scene.kicker ?? "Presentations"} speakers={page} frames={pageFrames} cardH={cardH} gap={gap} headerH={headerH} />
        </Sequence>
      ))}
    </>
  );
};

const SpeakerPage: React.FC<{ heading: string; speakers: SpeakerSummary[]; frames: number; cardH: number; gap: number; headerH: number }> = ({
  heading,
  speakers,
  frames,
  cardH,
  gap,
  headerH,
}) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const cards = speakers.map((speaker, index) => {
    const delay = 2 + index * 5;
    const motion = enterExit(frame, frames, { delay, exitLead: (speakers.length - 1 - index) * 2, distance: 90 });
    return { speaker, delay, motion };
  });

  return (
    <div style={{ position: "absolute", left: L.side, right: L.side, top: L.top + headerH, display: "flex", flexDirection: "column", gap }}>
      <PresenterSectionHeading text={heading} style={{ position: "absolute", left: 0, right: 0, top: -headerH, ...cards[0]?.motion }} />
      {cards.map((card) => (
        <SpeakerCard key={card.speaker.id} frame={frame} frames={frames} height={cardH} {...card} />
      ))}
    </div>
  );
};

const SpeakerCard: React.FC<{ speaker: SpeakerSummary; frame: number; frames: number; delay: number; motion: ReturnType<typeof enterExit>; height: number }> = ({
  speaker,
  frame,
  frames,
  delay,
  motion,
  height,
}) => {
  const L = useFrameLayout();
  const pad = L.pick(22, 20);
  const photo = height - pad * 2;
  const photoWidth = Math.round(photo * 0.84);
  const nameSize = L.pick(49, 46) * (speaker.name.length > 23 ? 0.87 : 1);
  const inner = ramp(frame, delay + 4, 26);
  return (
    <div style={{ ...presenterSurface, height, padding: pad, display: "flex", gap: L.pick(26, 22), alignItems: "center", ...motion }}>
      <SpeakerIdentity speaker={speaker} size={photo} width={photoWidth} zoom={mix(ramp(frame, delay, 30), 1.12, 1)} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: L.pick(13, 10) }}>
        <div style={{ ...presenterTitle, fontSize: nameSize, lineHeight: 1.03, transform: `translateX(${mix(inner, 24, 0)}px)`, opacity: inner }}>
          {speaker.name}
        </div>
        <div style={{ borderRadius: 12, padding: "9px 13px", background: presenterColors.details, fontFamily: fonts.sans, fontWeight: 650, fontSize: L.pick(25, 23), color: presenterColors.maroon, lineHeight: 1.18, opacity: ramp(frame, delay + 8, 20) }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <Icon name="spark" size={22} color={presenterColors.terracotta} /> <span>{speaker.role}</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 5, fontWeight: 800 }}>
            <Icon name="building" size={22} color={presenterColors.terracotta} /> <span>{speaker.organization || speaker.institution}</span>
          </div>
        </div>
        <div style={{ opacity: ramp(frame, delay + 12, 20) }}>
          <Affiliations speaker={speaker} />
        </div>
      </div>
    </div>
  );
};

const Panels: React.FC<{ scene: Scene; frames: number; data: SpeakersData; fps: number }> = ({ scene, frames, data, fps }) => {
  const tableFrames = Math.round((scene.pageDuration ?? 3) * fps);
  return <>{data.roundTables.map((table, i) => (
    <Sequence key={i} from={i * tableFrames} durationInFrames={tableFrames} layout="none">
      <RoundTable table={table} heading={scene.kicker ?? "Round tables"} frames={tableFrames} />
    </Sequence>
  ))}</>;
};

const RoundTable: React.FC<{ table: SpeakersData["roundTables"][number]; heading: string; frames: number }> = ({ table, heading, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const columns = table.speakers.length > 4 ? 3 : 2;
  const avatar = columns === 3 ? L.pick(160, 142) : L.pick(188, 166);
  const motion = enterExit(frame, frames, { delay: 4, distance: 36 });
  return (
    <Column L={L} gap={20}>
      <PresenterSectionHeading text={heading} style={motion} />
      <div style={{ ...presenterSurface, padding: L.pick(30, 25), ...motion }}>
        <div style={{ ...presenterTitle, fontSize: L.pick(48, 42), lineHeight: 1.12, paddingBottom: 18, borderBottom: `1px solid ${presenterColors.divider}` }}>
          {table.title}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns * 2}, minmax(0, 1fr))`, alignContent: "center", gap: L.pick(23, 18), marginTop: 20 }}>
          {table.speakers.map((person, i) => (
            <div key={person.id} style={{ background: presenterColors.details, borderRadius: 18, padding: L.pick(14, 11), display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", minWidth: 0, gridColumn: table.speakers.length === 5 && i >= 3 ? `${i === 3 ? 2 : 4} / span 2` : "span 2", ...enterExit(frame, frames, { delay: 8 + i * 4, distance: 26 }) }}>
              <SpeakerIdentity speaker={person} size={avatar} zoom={mix(ramp(frame, 8 + i * 4, 30), 1.06, 1)} />
              <div style={{ ...presenterTitle, minHeight: L.pick(62, 55), marginTop: 10, display: "flex", alignItems: "center", fontSize: columns === 3 ? L.pick(30, 27) : L.pick(35, 32), lineHeight: 1.05 }}>{person.name}</div>
              <div style={{ minHeight: L.pick(66, 60), margin: "3px 0 9px", fontFamily: fonts.sans, fontSize: L.pick(20, 18), lineHeight: 1.18, fontWeight: 650, color: presenterColors.maroon }}>
                <div>{person.role}</div>
                <div style={{ fontWeight: 800, marginTop: 3 }}>{person.organization || person.institution}</div>
              </div>
              <Affiliations speaker={person} compact />
            </div>
          ))}
        </div>
      </div>
    </Column>
  );
};

const Institutions: React.FC<{ scene: Scene; frames: number; speakers: SpeakerSummary[] }> = ({ scene, frames, speakers }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const list = institutionsOf(speakers, scene.order);
  const columns = L.pick(4, 5);
  const rows = paginate(list, columns);
  const rowGap = 14;
  const columnGap = L.pick(26, 14);
  const padding = L.pick(28, 18);
  const captionGap = L.pick(18, 14);
  const captionHeight = 28;
  // Leave room for the heading, count and entrance motion above the footer.
  const availableWidth = L.width - L.side * 2 - padding * 2 - 3;
  const headingSpace = L.pick(56, 48) + 20;
  const availableHeight = L.bottom - L.top - headingSpace - padding * 2 - captionGap - captionHeight - 23;
  const squareSize = Math.floor(Math.min(
    (availableWidth - columnGap * (columns - 1)) / columns,
    (availableHeight - rowGap * (rows.length - 1)) / rows.length,
  ));
  const motion = enterExit(frame, frames, { delay: 4, distance: 36 });
  return (
    <Column L={L} gap={20}>
      <PresenterSectionHeading text={scene.kicker ?? "Institutions"} style={motion} />
      <div style={{ ...presenterSurface, padding, ...motion }}>
        <div style={{ display: "flex", flexDirection: "column", gap: rowGap }}>
          {rows.map((row, rowIndex) => (
            <div key={rowIndex} style={{ display: "flex", justifyContent: "center", gap: columnGap }}>
              {row.map((org, col) => {
                const p = land(frame, 12 + (rowIndex + Math.abs(col - (row.length - 1) / 2)) * 3, 140);
                return (
                  <LogoTile
                    key={org.name}
                    src={org.logo}
                    name={org.name}
                    size={squareSize}
                    style={{
                      borderRadius: 15,
                      background: presenterColors.details,
                      boxShadow: "none",
                      opacity: Math.min(1, p * 1.5),
                      transform: `translateY(${mix(p, 28, 0)}px) scale(${mix(p, 0.85, 1)})`,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div style={{ marginTop: captionGap, color: presenterColors.maroon, fontFamily: fonts.sans, fontSize: 24, lineHeight: `${captionHeight}px`, fontWeight: 700, textAlign: "center", opacity: ramp(frame, 28, 18) }}>
          {list.length} represented
        </div>
      </div>
    </Column>
  );
};

const Outro: React.FC<{ scene: Scene; frames: number; data: SpeakersData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const motion = enterExit(frame, frames + 24, { delay: 6, distance: 44 });
  return (
    <Column L={L} justify="flex-end" gap={L.pick(24, 20)}>
      {/* On a post the sponsor row sits 50px higher to clear the mountain edge; the panel lifts with it. */}
      <div style={{ ...presenterSurface, display: "flex", flexDirection: "column", gap: 20, padding: L.pick(52, 44), marginBottom: L.pick(0, 50), ...motion }}>
        <div style={{ ...presenterTitle, fontSize: L.pick(101, 92), lineHeight: 1 }}>
          {(scene.title ?? []).map((line, i) => <div key={line}><Rise text={line} frame={frame} delay={12 + 6 * i} /></div>)}
        </div>
        <div style={{ fontFamily: fonts.sans, fontWeight: 700, fontSize: L.pick(30, 27), color: presenterColors.maroon }}>
          <Rise text={eventDate(data.event.startDate)} frame={frame} delay={32} stagger={2} />
        </div>
      </div>
    </Column>
  );
};

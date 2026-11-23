import React from "react";
import { interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import defaultConfig from "../../data/templates/poster.json";
import edition from "../../data/edition.json";
import { clamp, easeInOut, easeOut, enterExit, exitOut, mix, pop, ramp } from "../anim";
import { Pill } from "../components/Brand";
import { Glass } from "../components/Glass";
import { Icon, IconName } from "../components/Icons";
import { LOOKS, Shell } from "../components/Shell";
import { Kicker, Rise, Title } from "../components/Type";
import { Frame, useFrameLayout } from "../format";
import { cream, fonts, kickerStyle, palette } from "../theme";
import { buildTimeline } from "../timeline";

type Tone = "gold" | "silver" | "bronze" | "choice";

interface Scene {
  type: "intro" | "footage" | "audience" | "prizes" | "judging" | "dates" | "cta";
  duration: number;
  kicker?: string;
  title?: string[] | string;
  subtitle?: string;
  clip?: string;
  caption?: string;
  tag?: string;
  levels?: string[];
  fields?: string[];
  unit?: string;
  items?: { rank: string; label: string; amount: number; tone: Tone }[];
  note?: string;
  steps?: { title: string; text: string }[];
  criteria?: string[];
  milestones?: { label: string; date: string }[];
  specs?: string[];
  url?: string;
}

export interface PosterConfig {
  video: { fps: number; bpm: number };
  scenes: Scene[];
}

export type PosterProps = { config: PosterConfig };

export const posterDefaults: PosterProps = { config: defaultConfig as PosterConfig };

export const posterTimeline = ({ config }: PosterProps) => buildTimeline(config.scenes, config.video.fps);

const LOOK_BY_SCENE: Record<Scene["type"], keyof typeof LOOKS> = {
  intro: "hero",
  footage: "focus",
  audience: "glass",
  prizes: "glass",
  judging: "glass",
  dates: "glass",
  cta: "close",
};

export const Poster: React.FC<PosterProps> = (props) => (
  <Shell
    timeline={posterTimeline(props)}
    label="Poster session"
    music="music/poster.wav"
    looks={(s) => LOOKS[LOOK_BY_SCENE[s.type]]}
    render={(scene, frames) => {
      switch (scene.type) {
        case "intro":
          return <Intro scene={scene} frames={frames} />;
        case "footage":
          return <Footage scene={scene} frames={frames} />;
        case "audience":
          return <Audience scene={scene} frames={frames} />;
        case "prizes":
          return <Prizes scene={scene} frames={frames} />;
        case "judging":
          return <Judging scene={scene} frames={frames} />;
        case "dates":
          return <Dates scene={scene} frames={frames} />;
        case "cta":
          return <Cta scene={scene} frames={frames} />;
      }
    }}
  />
);

const Column: React.FC<{ L: Frame; children: React.ReactNode; justify?: React.CSSProperties["justifyContent"]; gap?: number; align?: React.CSSProperties["alignItems"] }> = ({
  L,
  children,
  justify = "center",
  gap = 0,
  align,
}) => (
  <div style={{ position: "absolute", left: L.side, right: L.side, top: L.top, bottom: L.height - L.bottom, display: "flex", flexDirection: "column", justifyContent: justify, alignItems: align, gap }}>
    {children}
  </div>
);

const lines = (title: Scene["title"]) => (Array.isArray(title) ? title : title ? [title] : []);

const Heading: React.FC<{ text: string; frame: number; frames: number; delay?: number }> = ({ text, frame, frames, delay = 4 }) => {
  const L = useFrameLayout();
  return (
    <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(84, 70), lineHeight: 1.02, letterSpacing: "-0.035em", color: palette.cream, filter: "drop-shadow(0 6px 26px rgba(30,8,5,0.45))" }}>
      <Rise text={text} frame={frame} delay={delay} duration={frames} />
    </div>
  );
};

const Intro: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  return (
    <Column L={L} justify="flex-end" gap={L.pick(30, 22)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={14} duration={frames} />
      <Title lines={lines(scene.title)} frame={frame} delay={20} size={L.pick(140, 118)} duration={frames} accent={1} />
      {scene.subtitle && (
        <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(38, 33), color: cream(0.86), lineHeight: 1.25 }}>
          <Rise text={scene.subtitle} frame={frame} delay={38} stagger={2} duration={frames} />
        </div>
      )}
    </Column>
  );
};

/** Last edition's poster session, framed in glass. */
const Footage: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const size = L.pick(880, 700);
  const p = pop(frame, 0, 16, 90);
  const out = exitOut(frame, frames, 10);
  return (
    <Column L={L} align="center" gap={L.pick(34, 24)}>
      <div style={{ transform: `translateY(${mix(p, 90, 0) + mix(out, -40, 0)}px) scale(${mix(p, 0.92, 1)})` }}>
        <Glass radius={56} sheen={ramp(frame, 24, 40)} style={{ padding: 16, opacity: Math.min(1, p * 1.5) * out }}>
          <div style={{ width: size, height: size, borderRadius: 42, overflow: "hidden", position: "relative", clipPath: `inset(${(1 - ramp(frame, 2, 30, easeInOut)) * 50}% 0 round 42px)` }}>
            {scene.clip && (
              <OffthreadVideo src={staticFile(scene.clip)} muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${mix(frame / frames, 1.04, 1.14)})`, filter: "sepia(0.18) saturate(1.05) contrast(1.04)" }} />
            )}
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, transparent 55%, rgba(42,15,11,0.75) 100%)` }} />
            {scene.tag && (
              <div style={{ position: "absolute", left: 32, bottom: 30, display: "flex", alignItems: "center", gap: 12, ...kickerStyle, fontSize: 20, letterSpacing: "0.16em", opacity: ramp(frame, 22, 18) }}>
                <div style={{ width: 12, height: 12, borderRadius: 6, background: palette.terracotta, boxShadow: `0 0 12px ${palette.terracotta}` }} />
                {scene.tag}
              </div>
            )}
          </div>
        </Glass>
      </div>
      {scene.caption && (
        <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(52, 44), lineHeight: 1.1, letterSpacing: "-0.025em", color: palette.cream, textAlign: "center", maxWidth: size, filter: "drop-shadow(0 6px 26px rgba(30,8,5,0.5))" }}>
          <Rise text={scene.caption} frame={frame} delay={16} stagger={3} duration={frames} />
        </div>
      )}
    </Column>
  );
};

const LEVEL_ICONS: IconName[] = ["cap", "file", "search"];

const Audience: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const levels = scene.levels ?? [];
  return (
    <Column L={L} gap={L.pick(28, 20)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
      <Heading text={lines(scene.title)[0] ?? ""} frame={frame} frames={frames} />
      <div style={{ display: "flex", flexDirection: "column", gap: L.pick(20, 14), marginTop: L.pick(20, 10) }}>
        {levels.map((level, i) => (
          <Glass key={level} radius={36} sheen={ramp(frame, 18 + i * 6, 30)} style={{ display: "flex", alignItems: "center", gap: 28, padding: L.pick("30px 34px", "22px 28px"), ...enterExit(frame, frames, { delay: 10 + i * 6, exitLead: (levels.length - 1 - i) * 2, distance: 70 }) }}>
            <div style={{ width: L.pick(84, 70), height: L.pick(84, 70), borderRadius: 24, background: `linear-gradient(145deg, ${palette.terracotta}, ${palette.maroon})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `inset 0 1px 0 rgba(255,255,255,0.3)` }}>
              <Icon name={LEVEL_ICONS[i % LEVEL_ICONS.length]} size={L.pick(44, 36)} color={palette.cream} />
            </div>
            <div style={{ flex: 1, fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(46, 38), letterSpacing: "-0.02em", color: palette.cream }}>{level}</div>
            <Icon name="check" size={L.pick(40, 34)} color={palette.ice} stroke={2.4} style={{ opacity: ramp(frame, 22 + i * 6, 12), transform: `scale(${pop(frame, 22 + i * 6, 10, 180)})` }} />
          </Glass>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: L.pick(14, 6) }}>
        {(scene.fields ?? []).map((field, i) => (
          <Pill key={field} text={field} size={L.pick(26, 23)} style={enterExit(frame, frames, { delay: 34 + i * 5, distance: 30 })} />
        ))}
      </div>
    </Column>
  );
};

const TONES: Record<Tone, [string, string]> = {
  gold: ["#F9EFD1", "#D9A86C"],
  silver: ["#E9F0F5", "#BBCCD9"],
  bronze: ["#E3A585", "#A2614A"],
  choice: ["#F9EFD1", "#A2614A"],
};

const Medal: React.FC<{ tone: Tone; rank: string; size: number }> = ({ tone, rank, size }) => {
  const [a, b] = TONES[tone];
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        flexShrink: 0,
        background: `radial-gradient(circle at 32% 28%, ${a}, ${b} 70%)`,
        boxShadow: `0 10px 28px -8px rgba(30,8,5,0.7), inset 0 -4px 10px rgba(98,40,30,0.35), inset 0 3px 6px rgba(255,255,255,0.6)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {tone === "choice" ? (
        <Icon name="star" size={size * 0.5} color={palette.maroon} stroke={2.2} />
      ) : (
        <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: size * 0.32, color: palette.maroon, letterSpacing: "-0.03em" }}>{rank}</span>
      )}
    </div>
  );
};

const Prizes: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const items = scene.items ?? [];
  const total = items.reduce((n, i) => n + i.amount, 0);
  const counted = Math.round(interpolate(frame, [6, 50], [0, total], { ...clamp, easing: easeOut }));
  const out = exitOut(frame, frames, 9);
  return (
    <Column L={L} gap={L.pick(24, 16)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
      <div style={{ display: "flex", alignItems: "baseline", gap: 22, opacity: out }}>
        <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(200, 160), lineHeight: 0.9, letterSpacing: "-0.05em", color: palette.cream, filter: "drop-shadow(0 8px 26px rgba(30,8,5,0.5))", fontVariantNumeric: "tabular-nums" }}>{counted}</span>
        <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(44, 38), lineHeight: 1.05, color: palette.ice, letterSpacing: "-0.02em", opacity: ramp(frame, 12, 20) }}>
          {scene.unit}
          <br />
          <span style={{ color: cream(0.85) }}>in awards</span>
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: L.pick(18, 14), marginTop: L.pick(18, 8) }}>
        {items.map((item, i) => {
          const d = 16 + i * 6;
          const amount = Math.round(interpolate(frame, [d, d + 30], [0, item.amount], { ...clamp, easing: easeOut }));
          return (
            <Glass key={item.label} radius={36} sheen={ramp(frame, d + 14, 30)} style={{ padding: L.pick("30px 30px 28px", "22px 24px 20px"), ...enterExit(frame, frames, { delay: d, exitLead: (items.length - 1 - i) * 2, distance: 70 }) }}>
              <div style={{ transform: `scale(${mix(pop(frame, d + 4, 10, 170), 0.4, 1)}) rotate(${mix(pop(frame, d + 4, 10, 170), -30, 0)}deg)`, transformOrigin: "left center", width: "fit-content" }}>
                <Medal tone={item.tone} rank={item.rank} size={L.pick(92, 72)} />
              </div>
              <div style={{ ...kickerStyle, fontSize: L.pick(19, 17), letterSpacing: "0.14em", marginTop: L.pick(22, 14) }}>{item.label}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 8 }}>
                <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(80, 64), lineHeight: 1, letterSpacing: "-0.04em", color: palette.cream, fontVariantNumeric: "tabular-nums" }}>{amount}M</span>
                <span style={{ fontFamily: fonts.sans, fontWeight: 700, fontSize: L.pick(24, 21), color: cream(0.7) }}>Tomans</span>
              </div>
            </Glass>
          );
        })}
      </div>
      {scene.note && (
        <div style={{ alignSelf: "flex-start", marginTop: L.pick(10, 4) }}>
          <Pill icon="file" text={scene.note} size={L.pick(25, 22)} style={enterExit(frame, frames, { delay: 46, distance: 30 })} />
        </div>
      )}
    </Column>
  );
};

const Judging: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const steps = scene.steps ?? [];
  const link = ramp(frame, 20, 24, easeInOut);
  return (
    <Column L={L} gap={L.pick(26, 18)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
      <Heading text="Two rounds of review" frame={frame} frames={frames} />
      <div style={{ display: "flex", flexDirection: "column", gap: L.pick(54, 36), marginTop: L.pick(16, 8), position: "relative" }}>
        <div style={{ position: "absolute", left: L.pick(58, 50), top: L.pick(90, 70), width: 3, height: `calc(${link * 100}% - ${L.pick(140, 110)}px)`, background: `linear-gradient(180deg, ${palette.terracotta}, ${palette.ice})`, borderRadius: 2, opacity: exitOut(frame, frames, 9) }} />
        {steps.map((step, i) => (
          <Glass key={step.title} radius={38} sheen={ramp(frame, 16 + i * 14, 30)} style={{ display: "flex", gap: 28, alignItems: "flex-start", padding: L.pick("32px 34px", "24px 28px"), ...enterExit(frame, frames, { delay: 8 + i * 14, exitLead: (steps.length - 1 - i) * 3, distance: 70 }) }}>
            <div style={{ fontFamily: fonts.mono, fontWeight: 700, fontSize: L.pick(30, 26), color: palette.maroon, background: palette.cream, width: L.pick(52, 44), height: L.pick(52, 44), borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {String(i + 1).padStart(2, "0")}
            </div>
            <div>
              <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(46, 38), letterSpacing: "-0.02em", color: palette.cream, lineHeight: 1.05 }}>{step.title}</div>
              <div style={{ fontFamily: fonts.sans, fontWeight: 500, fontSize: L.pick(29, 25), lineHeight: 1.38, color: cream(0.78), marginTop: 10 }}>{step.text}</div>
            </div>
          </Glass>
        ))}
      </div>
      <div style={{ ...kickerStyle, fontSize: L.pick(20, 18), marginTop: L.pick(18, 8), opacity: ramp(frame, 40, 16) * exitOut(frame, frames, 9) }}>Judged on</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {(scene.criteria ?? []).map((c, i) => (
          <Pill key={c} icon="check" text={c} size={L.pick(26, 23)} style={enterExit(frame, frames, { delay: 44 + i * 5, distance: 30 })} />
        ))}
      </div>
    </Column>
  );
};

const Dates: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const milestones = scene.milestones ?? [];
  return (
    <Column L={L} gap={L.pick(26, 18)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
      <Heading text="Mark your calendar" frame={frame} frames={frames} />
      <Glass radius={44} sheen={ramp(frame, 20, 34)} style={{ padding: L.pick("20px 38px", "12px 32px"), marginTop: L.pick(16, 8), ...enterExit(frame, frames, { delay: 6, distance: 80 }) }}>
        {milestones.map((m, i) => {
          const d = 14 + i * 7;
          return (
            <div key={m.label} style={{ display: "flex", alignItems: "center", gap: 26, padding: L.pick("30px 0", "22px 0"), borderTop: i ? `1.5px solid ${cream(0.16)}` : undefined, opacity: ramp(frame, d, 16), transform: `translateX(${mix(ramp(frame, d, 22), 40, 0)}px)` }}>
              <div style={{ width: L.pick(66, 56), height: L.pick(66, 56), borderRadius: 20, background: cream(0.14), border: `1.5px solid ${cream(0.3)}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name="calendar" size={L.pick(32, 28)} color={palette.cream} />
              </div>
              <div style={{ flex: 1, fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(40, 34), letterSpacing: "-0.02em", color: palette.cream }}>{m.label}</div>
              <div style={{ ...kickerStyle, fontSize: L.pick(24, 21), color: palette.ice, letterSpacing: "0.12em" }}>{m.date}</div>
            </div>
          );
        })}
      </Glass>
      <div style={{ ...kickerStyle, fontSize: L.pick(20, 18), marginTop: L.pick(18, 8), opacity: ramp(frame, 36, 16) * exitOut(frame, frames, 9) }}>Poster format</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {(scene.specs ?? []).map((s, i) => (
          <Pill key={s} icon={(["file", "arrow", "globe"] as IconName[])[i % 3]} text={s} size={L.pick(26, 23)} style={enterExit(frame, frames, { delay: 40 + i * 5, distance: 30 })} />
        ))}
      </div>
    </Column>
  );
};

const Cta: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const pulse = 0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 0.9);
  return (
    <Column L={L} justify="flex-end" gap={L.pick(28, 20)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={14} />
      <Title lines={lines(scene.title)} frame={frame} delay={18} size={L.pick(150, 124)} accent={1} />
      <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(34, 30), color: cream(0.85) }}>
        <Rise text={`${edition.number} ${edition.name} · ${edition.dates}`} frame={frame} delay={30} stagger={2} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 8, flexWrap: "wrap" }}>
        <Glass
          radius={999}
          strength={1.2}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: L.pick("26px 38px", "22px 32px"),
            background: `linear-gradient(135deg, ${palette.terracotta}, ${palette.maroon})`,
            boxShadow: `0 0 ${30 + pulse * 30}px ${palette.terracotta}88, inset 0 1.5px 0 rgba(255,255,255,0.4)`,
            ...enterExit(frame, frames + 60, { delay: 40, distance: 50 }),
          }}
        >
          <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(34, 30), color: palette.cream }}>{scene.url ?? edition.website}</span>
          <Icon name="arrow" size={L.pick(38, 32)} color={palette.cream} stroke={2.4} style={{ transform: `translateX(${pulse * 6}px)` }} />
        </Glass>
      </div>
      <div style={{ alignSelf: "flex-start" }}>
        <Pill icon="people" text={`Questions? ${edition.social}`} size={L.pick(24, 22)} style={enterExit(frame, frames + 60, { delay: 50, distance: 40 })} />
      </div>
    </Column>
  );
};

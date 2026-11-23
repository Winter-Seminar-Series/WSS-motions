import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import defaultConfig from "../../data/templates/speaker.json";
import edition from "../../data/edition.json";
import { clamp, easeInOut, enterExit, exitOut, mix, pop, ramp } from "../anim";
import { LogoTile, Pill, Portrait } from "../components/Brand";
import { Glass } from "../components/Glass";
import { Icon } from "../components/Icons";
import { LOOKS, Shell } from "../components/Shell";
import { Kicker, ReadAlong, Rise, Title } from "../components/Type";
import { Frame, useFrameLayout } from "../format";
import { cream, fonts, kickerStyle, palette } from "../theme";
import { buildTimeline } from "../timeline";
import type { NewSpeakerData } from "./types";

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
  scenes: Scene[];
}

export type SpeakerProps = {
  config: SpeakerConfig;
  speakerData: NewSpeakerData | null;
};

export const speakerDefaults: SpeakerProps = {
  config: defaultConfig as SpeakerConfig,
  speakerData: null,
};

export const speakerTimeline = ({ config }: SpeakerProps) => buildTimeline(config.scenes, config.video.fps);

const LOOK_BY_SCENE: Record<Scene["type"], keyof typeof LOOKS> = {
  intro: "hero",
  reveal: "focus",
  about: "glass",
  career: "glass",
  talk: "glass",
  cta: "close",
};

export const Speaker: React.FC<SpeakerProps> = (props) => {
  const { speakerData: data } = props;
  if (!data) throw new Error('WSS API content is missing. Start Studio with npm run studio or render with npm run render.');
  return (
    <Shell
      timeline={speakerTimeline(props)}
      label="New speaker"
      music="music/speaker.wav"
      looks={(s) => LOOKS[LOOK_BY_SCENE[s.type]]}
      render={(scene, frames) => {
        switch (scene.type) {
          case "intro":
            return <Intro scene={scene} frames={frames} />;
          case "reveal":
            return <Reveal frames={frames} data={data} />;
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

const Column: React.FC<{ L: Frame; children: React.ReactNode; justify?: React.CSSProperties["justifyContent"]; gap?: number; align?: React.CSSProperties["alignItems"] }> = ({
  L,
  children,
  justify = "flex-start",
  gap = 0,
  align,
}) => (
  <div style={{ position: "absolute", left: L.side, right: L.side, top: L.top, bottom: L.height - L.bottom, display: "flex", flexDirection: "column", justifyContent: justify, alignItems: align, gap }}>
    {children}
  </div>
);

const firstName = (name: string) => name.split(" ")[0];

const Intro: React.FC<{ scene: Scene; frames: number }> = ({ scene, frames }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  return (
    <Column L={L} justify="flex-end" gap={L.pick(30, 24)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={14} duration={frames} />
      <Title lines={scene.title ?? []} frame={frame} delay={20} size={L.pick(150, 128)} duration={frames} accent={1} />
      <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(36, 32), color: cream(0.85) }}>
        <Rise text={`${edition.number} ${edition.name}`} frame={frame} delay={36} stagger={2} duration={frames} />
      </div>
    </Column>
  );
};

/** The face, the name, the organization. */
const Reveal: React.FC<{ frames: number; data: NewSpeakerData }> = ({ frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  const size = L.pick(600, 430);
  const pad = L.pick(20, 16);
  const frameIn = pop(frame, 0, 16, 90);
  const wipe = ramp(frame, 4, 34, easeInOut);
  const out = exitOut(frame, frames, 10);
  const outline = ramp(frame, 10, 40);
  const box = size + pad * 2;
  const perimeter = 4 * (box - 2 * 64) + 2 * Math.PI * 64;
  return (
    <Column L={L} align="center" gap={L.pick(44, 30)} justify="center">
      <div style={{ position: "relative", transform: `translateY(${mix(frameIn, 80, 0) + mix(out, -40, 0)}px) scale(${mix(frameIn, 0.9, 1)})` }}>
        <Glass radius={64} sheen={ramp(frame, 30, 40)} style={{ padding: pad, opacity: Math.min(1, frameIn * 1.5) * out }}>
          <div style={{ clipPath: `inset(${(1 - wipe) * 100}% 0 0 0 round 48px)` }}>
            <Portrait src={speaker.photo} name={speaker.name} size={size} radius={48} zoom={mix(ramp(frame, 0, frames), 1.18, 1.03)} style={{ boxShadow: "none" }} />
          </div>
        </Glass>
        <svg width={box + 16} height={box + 16} style={{ position: "absolute", left: -8, top: -8, overflow: "visible", opacity: out }}>
          <defs>
            <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={palette.cream} />
              <stop offset="0.5" stopColor={palette.terracotta} />
              <stop offset="1" stopColor={palette.ice} />
            </linearGradient>
          </defs>
          <rect x={2} y={2} width={box + 12} height={box + 12} rx={70} fill="none" stroke="url(#rim)" strokeWidth={3} strokeDasharray={perimeter} strokeDashoffset={perimeter * (1 - outline)} />
        </svg>
      </div>
      <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: L.pick(18, 12) }}>
        <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(100, 84) * (speaker.name.length > 18 ? 0.82 : 1), letterSpacing: "-0.035em", lineHeight: 1, color: palette.cream, filter: "drop-shadow(0 6px 26px rgba(30,8,5,0.5))" }}>
          <Rise text={speaker.name} frame={frame} delay={22} stagger={5} duration={frames} />
        </div>
        <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(34, 30), color: cream(0.82), opacity: ramp(frame, 34, 20) * out }}>{speaker.role}</div>
        <Glass radius={999} strength={0.9} style={{ display: "flex", alignItems: "center", gap: 16, padding: "10px 28px 10px 10px", marginTop: 6, ...enterExit(frame, frames, { delay: 40, distance: 40 }) }}>
          <LogoTile src={speaker.orgLogo} name={speaker.organization} size={L.pick(64, 56)} style={{ borderRadius: 999 }} />
          <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(32, 28), color: palette.cream }}>{speaker.organization}</span>
        </Glass>
      </div>
    </Column>
  );
};

/** Who they are, read in, then the highlights. */
const About: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  return (
    <Column L={L} gap={L.pick(30, 22)} justify="center">
      <div style={{ display: "flex", alignItems: "center", gap: 24, ...enterExit(frame, frames, { delay: 0, distance: 40, exitLead: 4 }) }}>
        <Portrait src={speaker.photo} name={speaker.name} size={L.pick(112, 92)} radius={L.pick(112, 92) / 2} />
        <div>
          <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(46, 40), color: palette.cream, letterSpacing: "-0.02em" }}>{speaker.name}</div>
          <div style={{ ...kickerStyle, fontSize: 19, marginTop: 6, letterSpacing: "0.14em" }}>{speaker.organization}</div>
        </div>
      </div>
      <Glass radius={44} sheen={ramp(frame, 16, 36)} style={{ padding: L.pick("48px 46px", "38px 40px"), ...enterExit(frame, frames, { delay: 5, exitLead: 2, distance: 90 }) }}>
        <Kicker text={scene.kicker ?? "About"} frame={frame} delay={10} size={21} />
        <ReadAlong text={speaker.intro} frame={frame} start={16} length={Math.round(frames * 0.5)} style={{ fontSize: L.pick(44, 37), lineHeight: 1.32, letterSpacing: "-0.01em", marginTop: L.pick(26, 20) }} />
      </Glass>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        {speaker.highlights.map((h, i) => (
          <Pill key={h} icon="spark" text={h} size={L.pick(27, 24)} style={enterExit(frame, frames, { delay: 30 + i * 8, distance: 40, exitLead: 0 })} />
        ))}
      </div>
    </Column>
  );
};

const Career: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  const steps = speaker.career.slice(-(scene.max ?? 5));
  const tile = L.pick(104, 84);
  const rowGap = L.pick(26, 18);
  const pad = L.pick(22, 18);
  const rowH = tile + pad * 2;
  const line = interpolate(frame, [8, 8 + steps.length * 7 + 10], [0, 1], { ...clamp, easing: easeInOut });
  const current = (name: string) => name === speaker.institution || speaker.organization.startsWith(name);
  return (
    <Column L={L} gap={L.pick(26, 18)} justify="center">
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
      <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(84, 70), letterSpacing: "-0.035em", lineHeight: 1, color: palette.cream, marginBottom: L.pick(18, 8) }}>
        <Rise text={`${firstName(speaker.name)}’s path`} frame={frame} delay={4} duration={frames} />
      </div>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: rowGap }}>
        <div
          style={{
            position: "absolute",
            left: pad + tile / 2 - 1.5,
            top: rowH / 2,
            width: 3,
            height: (steps.length - 1) * (rowH + rowGap) * line,
            background: `linear-gradient(180deg, ${palette.cream}, ${palette.terracotta})`,
            borderRadius: 2,
            opacity: exitOut(frame, frames, 10),
            zIndex: 2,
          }}
        />
        {steps.map((step, i) => {
          const now = current(step.name);
          return (
            <Glass key={step.name} radius={34} strength={now ? 1.15 : 0.9} sheen={now ? ramp(frame, 40, 30) : undefined} style={{ height: rowH, padding: pad, display: "flex", alignItems: "center", gap: 28, ...enterExit(frame, frames, { delay: 8 + i * 7, exitLead: (steps.length - 1 - i) * 2, distance: 60 }) }}>
              <LogoTile src={step.logo} name={step.name} size={tile} style={{ zIndex: 3 }} />
              <div style={{ flex: 1, fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(38, 32), color: palette.cream, letterSpacing: "-0.015em", lineHeight: 1.1 }}>{step.name}</div>
              {now && (
                <div style={{ ...kickerStyle, fontSize: 18, padding: "10px 16px", borderRadius: 999, background: palette.terracotta, color: palette.cream, letterSpacing: "0.16em", textShadow: "none" }}>Now</div>
              )}
            </Glass>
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
  const titleSize = L.pick(64, 54) * (talk.title.length > 70 ? 0.85 : 1);
  const meta = [
    { icon: "calendar" as const, text: formatDate(talk.date) },
    { icon: "clock" as const, text: `${talk.start}–${talk.end} Tehran` },
    { icon: talk.mode === "Online" ? ("screen" as const) : ("pin" as const), text: talk.mode },
  ];
  return (
    <Column L={L} gap={L.pick(28, 20)} justify="center">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
        {scene.format && <Pill icon="mic" text={scene.format} size={22} style={enterExit(frame, frames, { delay: 6, distance: 30 })} />}
      </div>
      <Glass radius={44} sheen={ramp(frame, 18, 36)} style={{ padding: L.pick("50px 46px", "38px 40px"), ...enterExit(frame, frames, { delay: 4, distance: 90 }) }}>
        <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: titleSize, lineHeight: 1.06, letterSpacing: "-0.03em", color: palette.cream }}>
          <Rise text={talk.title} frame={frame} delay={10} stagger={2} />
        </div>
        <div style={{ height: 2, margin: L.pick("34px 0 30px", "26px 0 22px"), background: `linear-gradient(90deg, ${palette.terracotta}, ${cream(0.1)})`, width: `${ramp(frame, 24, 30) * 100}%` }} />
        <div style={{ fontFamily: fonts.sans, fontWeight: 500, fontSize: L.pick(31, 27), lineHeight: 1.42, color: cream(0.8), opacity: ramp(frame, 30, 24) }}>
          {talk.abstract}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: L.pick(36, 26), opacity: ramp(frame, 40, 20) }}>
          <Portrait src={speaker.photo} name={speaker.name} size={L.pick(76, 64)} radius={L.pick(76, 64) / 2} />
          <div>
            <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(30, 27), color: palette.cream }}>{speaker.name}</div>
            <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(23, 21), color: cream(0.65) }}>{speaker.role} · {speaker.organization}</div>
          </div>
        </div>
      </Glass>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        {meta.map((m, i) => (
          <Pill key={m.text} icon={m.icon} text={m.text} size={L.pick(27, 24)} style={enterExit(frame, frames, { delay: 36 + i * 6, distance: 40 })} />
        ))}
      </div>
    </Column>
  );
};

const Cta: React.FC<{ scene: Scene; frames: number; data: NewSpeakerData }> = ({ scene, frames, data }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const { speaker } = data;
  const pulse = 0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 0.9);
  return (
    <Column L={L} justify="flex-end" gap={L.pick(28, 20)}>
      <Glass radius={999} strength={0.9} style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 18, padding: "10px 30px 10px 10px", ...enterExit(frame, frames + 60, { delay: 6, distance: 40 }) }}>
        <Portrait src={speaker.photo} name={speaker.name} size={L.pick(78, 66)} radius={999} />
        <div>
          <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(28, 25), color: palette.cream }}>{speaker.name}</div>
          <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(21, 19), color: cream(0.7) }}>{speaker.organization}</div>
        </div>
      </Glass>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={14} />
      <Title lines={scene.title ?? []} frame={frame} delay={18} size={L.pick(150, 124)} />
      <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(34, 30), color: cream(0.85) }}>
        <Rise text={`${edition.number} ${edition.name} · ${edition.dates}`} frame={frame} delay={30} stagger={2} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 8 }}>
        <Glass
          radius={999}
          strength={1.2}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: L.pick("26px 40px", "22px 34px"),
            background: `linear-gradient(135deg, ${palette.terracotta}, ${palette.maroon})`,
            boxShadow: `0 0 ${30 + pulse * 30}px ${palette.terracotta}88, inset 0 1.5px 0 rgba(255,255,255,0.4)`,
            ...enterExit(frame, frames + 60, { delay: 40, distance: 50 }),
          }}
        >
          <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(38, 32), color: palette.cream }}>{edition.website}</span>
          <Icon name="arrow" size={L.pick(40, 34)} color={palette.cream} stroke={2.4} style={{ transform: `translateX(${pulse * 6}px)` }} />
        </Glass>
        <Pill icon="people" text={edition.social} size={L.pick(26, 23)} style={enterExit(frame, frames + 60, { delay: 48, distance: 50 })} />
      </div>
    </Column>
  );
};

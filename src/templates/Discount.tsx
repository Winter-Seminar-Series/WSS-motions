import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import defaultConfig from "../../data/templates/discount.json";
import edition from "../../data/edition.json";
import { clamp, enterExit, exitOut, mix, pop, ramp } from "../anim";
import { Pill } from "../components/Brand";
import { Glass } from "../components/Glass";
import { Icon } from "../components/Icons";
import { LOOKS, Shell } from "../components/Shell";
import { Kicker, Rise, Title } from "../components/Type";
import { Frame, useFrameLayout } from "../format";
import { cream, fonts, kickerStyle, palette } from "../theme";
import { buildTimeline } from "../timeline";

interface Scene {
  type: "intro" | "offer" | "details" | "cta";
  duration: number;
  kicker?: string;
  title?: string[] | string;
  subtitle?: string;
  note?: string;
}

export interface DiscountConfig {
  video: { fps: number; bpm: number };
  /** The discount code, shown exactly as typed at registration. */
  code: string;
  dates: string;
  mode: string;
  scenes: Scene[];
}

export type DiscountProps = { config: DiscountConfig };

export const discountDefaults: DiscountProps = { config: defaultConfig as DiscountConfig };

export const discountTimeline = ({ config }: DiscountProps) => buildTimeline(config.scenes, config.video.fps);

const LOOK_BY_SCENE: Record<Scene["type"], keyof typeof LOOKS> = {
  intro: "hero",
  offer: "focus",
  details: "glass",
  cta: "close",
};

export const Discount: React.FC<DiscountProps> = (props) => {
  const { config } = props;
  return (
    <Shell
      timeline={discountTimeline(props)}
      label="Special discount"
      music="music/discount.wav"
      looks={(s) => LOOKS[LOOK_BY_SCENE[s.type]]}
      render={(scene, frames) => {
        switch (scene.type) {
          case "intro":
            return <Intro scene={scene} frames={frames} config={config} />;
          case "offer":
            return <Offer scene={scene} frames={frames} config={config} />;
          case "details":
            return <Details scene={scene} frames={frames} config={config} />;
          case "cta":
            return <Cta scene={scene} frames={frames} config={config} />;
        }
      }}
    />
  );
};

type SceneProps = { scene: Scene; frames: number; config: DiscountConfig };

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

const Heading: React.FC<{ text: string; frame: number; frames: number; delay?: number; align?: React.CSSProperties["textAlign"] }> = ({ text, frame, frames, delay = 4, align }) => {
  const L = useFrameLayout();
  return (
    <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(84, 70), lineHeight: 1.02, letterSpacing: "-0.035em", color: palette.cream, textAlign: align, filter: "drop-shadow(0 6px 26px rgba(30,8,5,0.45))" }}>
      <Rise text={text} frame={frame} delay={delay} duration={frames} />
    </div>
  );
};

const Intro: React.FC<SceneProps> = ({ scene, frames, config }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  return (
    <Column L={L} justify="flex-end" gap={L.pick(30, 22)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={14} duration={frames} />
      <Title lines={lines(scene.title)} frame={frame} delay={20} size={L.pick(128, 108)} duration={frames} accent={1} />
      {scene.subtitle && (
        <div style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: L.pick(36, 31), color: cream(0.86), lineHeight: 1.25, maxWidth: 820 }}>
          <Rise text={scene.subtitle} frame={frame} delay={36} stagger={2} duration={frames} />
        </div>
      )}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: L.pick(8, 2) }}>
        <Pill icon="calendar" text={config.dates} size={L.pick(26, 23)} style={enterExit(frame, frames, { delay: 46, distance: 30 })} />
        <Pill icon="globe" text={config.mode} size={L.pick(26, 23)} style={enterExit(frame, frames, { delay: 51, distance: 30 })} />
      </div>
    </Column>
  );
};

/** The code typed onto a ticket, letter by letter, with a caret. Untyped letters keep their space so nothing shifts. */
const TypedCode: React.FC<{ code: string; frame: number; start: number; size: number }> = ({ code, frame, start, size }) => {
  const typed = Math.floor(interpolate(frame, [start, start + code.length * 2.2], [0, code.length], clamp));
  const done = typed >= code.length;
  const caretOn = !done || Math.floor((frame - start) / 9) % 2 === 0;
  return (
    <div style={{ position: "relative", fontFamily: fonts.sans, fontWeight: 800, fontSize: size, letterSpacing: "0.01em", lineHeight: 1, color: palette.cream, whiteSpace: "nowrap", textShadow: "0 4px 22px rgba(30,8,5,0.45)" }}>
      {code.split("").map((ch, i) => (
        <span key={i} style={{ opacity: i < typed ? 1 : 0, display: "inline-block", transform: `translateY(${i === typed - 1 ? -4 : 0}px)` }}>
          {ch}
        </span>
      ))}
      <span
        style={{
          position: "absolute",
          top: "8%",
          bottom: "2%",
          width: Math.max(4, size * 0.06),
          borderRadius: 3,
          background: palette.ice,
          boxShadow: `0 0 14px ${palette.ice}`,
          left: `${(typed / code.length) * 100}%`,
          marginLeft: 4,
          opacity: frame >= start - 6 && caretOn ? 1 : 0,
        }}
      />
    </div>
  );
};

/** A coupon: maroon ticket with a perforation between the code and the note. */
const Ticket: React.FC<{ code: string; note?: string; frame: number; frames: number; width: number }> = ({ code, note, frame, frames, width }) => {
  const L = useFrameLayout();
  const p = pop(frame, 8, 14, 110);
  const out = exitOut(frame, frames, 10);
  const codeHeight = L.pick(232, 200);
  const sheen = ramp(frame, 26 + code.length * 2.2, 34);
  return (
    <div
      style={{
        position: "relative",
        width,
        opacity: Math.min(1, p * 1.5) * out,
        transform: `translateY(${mix(p, 120, 0) + mix(out, -40, 0)}px) rotate(${mix(p, -6, 0)}deg) scale(${mix(p, 0.9, 1)})`,
        filter: "drop-shadow(0 40px 60px rgba(30,8,5,0.6))",
      }}
    >
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 44,
          background: `linear-gradient(150deg, #B4705A 0%, ${palette.terracotta} 30%, ${palette.maroon} 100%)`,
          boxShadow: `inset 0 2px 0 rgba(255,255,255,0.35), inset 0 0 0 2px ${cream(0.25)}`,
        }}
      >
        <div style={{ height: codeHeight, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: L.pick(26, 20) }}>
          <div style={{ ...kickerStyle, fontSize: L.pick(22, 20), letterSpacing: "0.3em", color: cream(0.85) }}>Discount code</div>
          <TypedCode code={code} frame={frame} start={24} size={L.pick(98, 88)} />
        </div>
        <div style={{ margin: "0 40px", borderTop: `3px dashed ${cream(0.35)}` }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, padding: L.pick("34px 40px 38px", "26px 36px 30px"), opacity: ramp(frame, 30 + code.length * 2.2, 16) }}>
          <Icon name="check" size={L.pick(34, 30)} color={palette.ice} stroke={2.6} />
          <span style={{ fontFamily: fonts.sans, fontWeight: 700, fontSize: L.pick(32, 28), color: palette.cream }}>{note}</span>
        </div>
        {sheen > 0 && sheen < 1 && (
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.28) 50%, transparent 62%)", transform: `translateX(${mix(sheen, -110, 110)}%)` }} />
        )}
      </div>
    </div>
  );
};

/** Round cream badge that stamps onto the ticket's corner. */
const Badge: React.FC<{ frame: number; frames: number; delay: number; size: number }> = ({ frame, frames, delay, size }) => {
  const p = pop(frame, delay, 9, 200);
  const out = exitOut(frame, frames, 10);
  return (
    <div
      style={{
        position: "absolute",
        right: -size * 0.28,
        top: -size * 0.38,
        width: size,
        height: size,
        borderRadius: "50%",
        background: `radial-gradient(circle at 32% 28%, #FFF8E4, ${palette.cream} 55%, #D9A86C 100%)`,
        boxShadow: `0 14px 30px -10px rgba(30,8,5,0.75), inset 0 -4px 10px rgba(98,40,30,0.3), inset 0 3px 6px rgba(255,255,255,0.7)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: Math.min(1, p * 2) * out,
        transform: `scale(${mix(p, 2.2, 1)}) rotate(${mix(p, -40, 12)}deg)`,
        fontFamily: fonts.sans,
        fontWeight: 800,
        fontSize: size * 0.5,
        color: palette.maroon,
      }}
    >
      %
    </div>
  );
};

const Offer: React.FC<SceneProps> = ({ scene, frames, config }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const width = L.width - L.side * 2;
  return (
    <Column L={L} gap={L.pick(30, 22)} align="center">
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
      <Heading text={lines(scene.title)[0] ?? ""} frame={frame} frames={frames} align="center" />
      <div style={{ position: "relative", marginTop: L.pick(50, 26) }}>
        <Ticket code={config.code} note={scene.note} frame={frame} frames={frames} width={width} />
        <Badge frame={frame} frames={frames} delay={26 + config.code.length * 2.2} size={L.pick(150, 124)} />
      </div>
    </Column>
  );
};

const Details: React.FC<SceneProps> = ({ scene, frames, config }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const rows = [
    { icon: "calendar" as const, label: "When", value: config.dates },
    { icon: "globe" as const, label: "Where", value: config.mode },
  ];
  return (
    <Column L={L} gap={L.pick(26, 18)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={2} duration={frames} />
      <Heading text={lines(scene.title)[0] ?? ""} frame={frame} frames={frames} />
      <div style={{ display: "flex", flexDirection: "column", gap: L.pick(20, 14), marginTop: L.pick(22, 10) }}>
        {rows.map((row, i) => (
          <Glass key={row.label} radius={38} sheen={ramp(frame, 18 + i * 7, 30)} style={{ display: "flex", alignItems: "center", gap: 28, padding: L.pick("32px 34px", "24px 28px"), ...enterExit(frame, frames, { delay: 10 + i * 7, exitLead: (rows.length - 1 - i) * 2, distance: 70 }) }}>
            <div style={{ width: L.pick(88, 72), height: L.pick(88, 72), borderRadius: 26, background: `linear-gradient(145deg, ${palette.terracotta}, ${palette.maroon})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3)" }}>
              <Icon name={row.icon} size={L.pick(44, 36)} color={palette.cream} />
            </div>
            <div>
              <div style={{ ...kickerStyle, fontSize: L.pick(19, 17), letterSpacing: "0.16em", color: palette.ice }}>{row.label}</div>
              <div style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(50, 42), letterSpacing: "-0.02em", color: palette.cream, marginTop: 6 }}>{row.value}</div>
            </div>
          </Glass>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: L.pick(14, 6) }}>
        {["Talks", "Round tables", "Poster session"].map((t, i) => (
          <Pill key={t} icon={(["mic", "people", "file"] as const)[i]} text={t} size={L.pick(26, 23)} style={enterExit(frame, frames, { delay: 30 + i * 5, distance: 30 })} />
        ))}
      </div>
    </Column>
  );
};

const Cta: React.FC<SceneProps> = ({ scene, frames, config }) => {
  const frame = useCurrentFrame();
  const L = useFrameLayout();
  const pulse = 0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 0.9);
  return (
    <Column L={L} justify="flex-end" gap={L.pick(28, 20)}>
      <Kicker text={scene.kicker ?? ""} frame={frame} delay={14} />
      <Title lines={lines(scene.title)} frame={frame} delay={18} size={L.pick(140, 116)} accent={1} />
      <Glass
        radius={999}
        strength={0.9}
        style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 20, padding: L.pick("20px 34px 20px 28px", "16px 30px 16px 24px"), marginTop: 6, ...enterExit(frame, frames + 60, { delay: 32, distance: 50 }) }}
      >
        <span style={{ ...kickerStyle, fontSize: L.pick(20, 18), color: palette.ice, letterSpacing: "0.2em" }}>Code</span>
        <div style={{ width: 1.5, height: L.pick(36, 30), background: cream(0.35) }} />
        <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(44, 38), color: palette.cream, letterSpacing: "0.01em" }}>{config.code}</span>
      </Glass>
      <Glass
        radius={999}
        strength={1.2}
        style={{
          alignSelf: "flex-start",
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: L.pick("26px 38px", "22px 32px"),
          background: `linear-gradient(135deg, ${palette.terracotta}, ${palette.maroon})`,
          boxShadow: `0 0 ${30 + pulse * 30}px ${palette.terracotta}88, inset 0 1.5px 0 rgba(255,255,255,0.4)`,
          ...enterExit(frame, frames + 60, { delay: 40, distance: 50 }),
        }}
      >
        <span style={{ fontFamily: fonts.sans, fontWeight: 800, fontSize: L.pick(36, 31), color: palette.cream }}>{edition.website}</span>
        <Icon name="arrow" size={L.pick(38, 32)} color={palette.cream} stroke={2.4} style={{ transform: `translateX(${pulse * 6}px)` }} />
      </Glass>
      <div style={{ alignSelf: "flex-start" }}>
        <Pill icon="calendar" text={`${config.dates} · ${config.mode}`} size={L.pick(24, 22)} style={enterExit(frame, frames + 60, { delay: 50, distance: 40 })} />
      </div>
    </Column>
  );
};

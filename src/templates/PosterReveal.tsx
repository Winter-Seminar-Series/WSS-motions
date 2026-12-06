import React from "react";
import { AbsoluteFill, Audio, getStaticFiles, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import discountConfig from "../../data/templates/discount.json";
import defaultConfig from "../../data/templates/poster-reveal.json";
import storyConfig from "../../data/templates/poster-story.json";
import channelLayout from "../../public/poster-channel/layout.json";
import discountLayout from "../../public/poster-reveal/layout.json";
import { clamp, easeInOut, easeOut, exitOut, land, mix, pop, ramp } from "../anim";
import { Snow } from "../components/Atmosphere";
import { Icon, IconName } from "../components/Icons";
import { SpeakerIdentity } from "../components/SpeakerIdentity";
import { cream, ink } from "../theme";
import { buildTimeline } from "../timeline";

/**
 * intro, title, offer and outro build the poster. The story cut (poster-story.json) opens on the landscape alone,
 * plays the event over it (about, program, prize, details, each in the poster's own style) and then builds the
 * poster as its finale: the scenes' order in the config is the order on screen.
 */
interface Scene {
  type: "intro" | "title" | "offer" | "about" | "program" | "speakers" | "prize" | "details" | "outro";
  duration: number;
  label?: string;
  heading?: string;
  lines?: string[];
  /** A bulleted list (about and prize beats): what a part of the event is, point by point, each with its icon. */
  bullets?: (string | { icon: IconName; text: string })[];
  /** The speakers beat's people, one box each: photo and orgLogo are URLs or paths under public/. */
  people?: { name: string; role: string; organization: string; photo: string | null; orgLogo: string | null; sealScale?: number }[];
  items?: (string | { title: string; text: string; badge?: string })[];
  amount?: number;
  unit?: string;
  text?: string;
}

export interface PosterRevealConfig {
  video: { fps: number; bpm: number };
  /** The date pill's words, set live in the poster's own type in place of its outlined date ("26-27 Azar"). */
  date?: string;
  scenes: Scene[];
}

/** The channel poster's date pill (pill-date.svg): its box and its text's centre and baseline, in poster px. */
const DATE_PILL = { x: 1170.6, y: 2478, width: 518.566, height: 110.307, cx: 1429.9, baseline: 2551, size: 48.7 };

/**
 * Which poster builds itself up, each from its own layers (scripts/poster-layers.mjs):
 * discount, the special-discount poster, its code typed into the pill; channel, the Telegram channel poster, its
 * theme written onto the pill line by line.
 */
export type PosterVariant = "discount" | "channel";

export type PosterRevealProps = { config: PosterRevealConfig; variant?: PosterVariant };

export const posterRevealDefaults: PosterRevealProps = { config: defaultConfig as PosterRevealConfig, variant: "discount" };

export const posterStoryDefaults: PosterRevealProps = { config: storyConfig as PosterRevealConfig, variant: "channel" };

export const posterRevealTimeline = ({ config }: PosterRevealProps) => buildTimeline(config.scenes, config.video.fps);

const POSTERS = {
  discount: { dir: "poster-reveal", layout: discountLayout },
  channel: { dir: "poster-channel", layout: channelLayout },
} as const;

/** The poster's own canvas (both posters are 3094 tall, ±1px wide); the video is the same shape, so its last frame is the poster. */
export const POSTER = { width: 2187, height: 3094 };
export const POSTER_FORMAT = { width: 1080, height: Math.round((1080 * POSTER.height) / POSTER.width / 2) * 2 };

/** A full-canvas layer of the poster, in poster coordinates. */
const Layer: React.FC<{ dir: string; name: string; style?: React.CSSProperties }> = ({ dir, name, style }) => (
  <Img src={staticFile(`${dir}/${name}.svg`)} style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height, ...style }} />
);

type Box = { x: number; y: number; width: number; height: number };

/**
 * One line of the pill's outlined text written on left to right: the pill-text layer seen through its line's band
 * (top..bottom), behind a soft edge with a glowing caret. Finished, it is the layer itself with nothing over it.
 */
const WriteOn: React.FC<{ dir: string; p: number; line: Box; top: number; bottom: number }> = ({ dir, p, line, top, bottom }) => {
  if (p <= 0) return null;
  const pad = 24;
  const edge = line.x - pad + (line.width + pad * 2) * p;
  const soft = 60;
  const mask = p >= 1 ? undefined : `linear-gradient(90deg, #000 ${edge - soft}px, transparent ${edge}px)`;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top, width: POSTER.width, height: bottom - top, overflow: "hidden", maskImage: mask, WebkitMaskImage: mask }}>
        <Img src={staticFile(`${dir}/pill-text.svg`)} style={{ position: "absolute", left: 0, top: -top, width: POSTER.width, height: POSTER.height }} />
      </div>
      {p < 1 && (
        <div
          style={{
            position: "absolute",
            left: edge - soft / 2,
            top: line.y - 6,
            width: 6,
            height: line.height + 12,
            borderRadius: 3,
            background: "#F9EFD1",
            boxShadow: "0 0 18px rgba(249,239,209,0.9)",
          }}
        />
      )}
    </>
  );
};

/** Rises into place: translate, fade and a blur that settles to exactly nothing. */
const rise = (p: number, distance = 70, blur = 10): React.CSSProperties => ({
  opacity: Math.min(1, p * 1.4),
  transform: p >= 1 ? undefined : `translateY(${mix(p, distance, 0)}px)`,
  filter: p >= 1 ? undefined : `blur(${mix(p, blur, 0)}px)`,
});

// --- The story's beats, in the poster's own vocabulary and coordinates --------------------------------------------
// Raleway in cream, light words with bold ones; the theme pill's dark glass, the date pills' maroon, the url's cream
// pill; headings tracked wide like "Winter Seminar Series", with its drop shadow.
const CREAM = "#F9EFD1";
/** The story's words: the poster's cream, a touch lighter so they read over the landscape. */
const LIGHT = "#FFF9EE";
const MAROON = "#62281E";
const CX = 1093; // the poster's centre line
const titleShadow = "drop-shadow(0 15px 18px rgba(31,45,48,0.9))";
const pillStyle = (kind: "glass" | "maroon" | "cream", height: number): React.CSSProperties => ({
  borderRadius: height / 2,
  background: kind === "glass" ? "rgba(0,0,0,0.2)" : kind === "maroon" ? "rgba(98,40,30,0.6)" : CREAM,
  border: kind === "cream" ? undefined : "3.5px solid rgba(255,255,255,0.3)",
  boxSizing: "border-box",
});

/** "students meet **leading researchers**": light words, bold marked ones. */
const Marked: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split("**").map((run, i) => (
      <span key={i} style={{ fontWeight: i % 2 ? 700 : 300 }}>
        {run}
      </span>
    ))}
  </>
);

/** A centred block in poster coordinates, rising in at its delay and leaving with the beat. */
const Enter: React.FC<{ f: number; frames: number; delay: number; y: number; children: React.ReactNode; lead?: number }> = ({ f, frames, delay, y, children, lead = 0 }) => {
  const p = land(f, delay, 110);
  const out = exitOut(f, frames, 10, lead);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        width: POSTER.width,
        top: y,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: Math.min(1, p * 1.4) * out,
        transform: `translateY(${mix(p, 70, 0) + mix(out, -50, 0)}px)`,
        filter: p >= 1 && out >= 1 ? undefined : `blur(${mix(Math.min(p, out), 10, 0)}px)`,
      }}
    >
      {children}
    </div>
  );
};

/** Tracked wide like the title; a longer heading is set smaller so it stays inside the story's crop. */
const Heading: React.FC<{ text: string; size?: number }> = ({ text, size = Math.min(190, 1560 / (text.length * 0.66)) }) => (
  <div style={{ fontFamily: "Raleway", fontWeight: 600, fontSize: size, lineHeight: 1, letterSpacing: "0.04em", marginRight: "-0.04em", color: LIGHT, filter: titleShadow, whiteSpace: "nowrap" }}>
    {/* "11th": the ordinal raised and small at the number's top right, as on the poster's title */}
    {text.split(/(?<=\d)(st|nd|rd|th)\b/).map((run, i) =>
      i % 2 ? (
        <span key={i} style={{ fontSize: "0.42em", letterSpacing: "0.04em", verticalAlign: "0.95em", marginLeft: "-0.06em" }}>
          {run}
        </span>
      ) : (
        run
      ),
    )}
  </div>
);

const Label: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ fontFamily: "Raleway", fontWeight: 700, fontSize: 68, letterSpacing: "0.26em", marginRight: "-0.26em", textTransform: "uppercase", color: LIGHT, textShadow: "0 3px 18px rgba(20,10,8,0.75), 0 0 4px rgba(20,10,8,0.4)" }}>{text}</div>
);

/**
 * Points, each in its own dark-glass pill, laid out like the Speaker videos' about points: a cream disc with the
 * point's maroon icon pops in, a cream connector draws down to the next disc, then the words slide in.
 */
const PILL = 140;
const DISC = 108;
const Bullets: React.FC<{ f: number; items: NonNullable<Scene["bullets"]>; delay: number }> = ({ f, items, delay }) => {
  const gap = 28;
  const inset = (PILL - DISC) / 2;
  const spacing = 7;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap, fontFamily: "Raleway", fontSize: 70, lineHeight: 1, color: LIGHT }}>
      {items.map((item, i) => {
        const { icon, text } = typeof item === "string" ? { icon: "check" as IconName, text: item } : item;
        const at = delay + i * spacing;
        const pill = ramp(f, at, 14);
        const disc = land(f, at + 3, 150);
        const words = ramp(f, at + 8, 16);
        const grow = ramp(f, at + 9, spacing + 4, easeInOut);
        return (
          <div
            key={i}
            style={{
              ...pillStyle("glass", PILL),
              background: "rgba(20,10,8,0.38)",
              border: "3.5px solid rgba(255,255,255,0.4)",
              position: "relative",
              zIndex: items.length - i,
              width: 1640,
              height: PILL,
              padding: `0 70px 0 ${inset - 3.5}px`,
              display: "flex",
              alignItems: "center",
              gap: 38,
              whiteSpace: "nowrap",
              opacity: pill,
              transform: `translateY(${mix(pill, 30, 0)}px)`,
            }}
          >
            {i < items.length - 1 && (
              <div style={{ position: "absolute", left: inset - 3.5 + DISC / 2 - 3, top: inset - 3.5 + DISC, height: inset * 2 + gap, width: 6, borderRadius: 3, background: CREAM, opacity: 0.85, transformOrigin: "top", transform: `scaleY(${grow})` }} />
            )}
            <div
              style={{
                flex: "none",
                width: DISC,
                height: DISC,
                borderRadius: DISC / 2,
                background: CREAM,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 0 ${30 * Math.min(1, disc)}px rgba(249,239,209,0.45)`,
                transform: `scale(${mix(disc, 0.5, 1)}) rotate(${mix(disc, -20, 0)}deg)`,
              }}
            >
              <Icon name={icon} size={DISC * 0.56} color={MAROON} stroke={2.2} />
            </div>
            <span style={{ opacity: words, transform: `translateX(${mix(words, 30, 0)}px)` }}>
              <Marked text={text} />
            </span>
          </div>
        );
      })}
    </div>
  );
};

const Beat: React.FC<{ scene: Scene; f: number; frames: number }> = ({ scene, f, frames }) => {
  const items = scene.items ?? [];
  switch (scene.type) {
    case "about":
      return (
        <>
          <Enter f={f} frames={frames} delay={0} y={1455}>
            {scene.label && <Label text={scene.label} />}
          </Enter>
          <Enter f={f} frames={frames} delay={4} y={1600}>
            <Heading text={scene.heading ?? ""} />
          </Enter>
          {scene.bullets ? (
            <Enter f={f} frames={frames} delay={12} y={1880}>
              <Bullets f={f} items={scene.bullets} delay={16} />
            </Enter>
          ) : (
          <Enter f={f} frames={frames} delay={12} y={1880}>
            <div style={{ ...pillStyle("glass", 300), padding: "56px 90px", textAlign: "center", fontFamily: "Raleway", fontSize: 84, lineHeight: 1.32, color: LIGHT }}>
              {(scene.lines ?? []).map((line, i) => (
                <div key={i} style={{ opacity: ramp(f, 16 + i * 7, 14), transform: `translateY(${mix(ramp(f, 16 + i * 7, 18), 24, 0)}px)` }}>
                  <Marked text={line} />
                </div>
              ))}
            </div>
          </Enter>
          )}
        </>
      );
    case "speakers": {
      // A page of speakers: the title pinned at the top, under it the round-table panelist boxes in the story's dark
      // glass (portrait with its institution seal, the name in bold, the role and the institution bold), two to a row,
      // filling the page. The boxes on screen come in one after the other and hold a moment, then the page scrolls
      // down through the rest and rests on the last row. The people are in the order given (the best known first).
      const people = scene.people ?? [];
      const gap = 36;
      const card = 720;
      const cardH = 580;
      const pad = 22;
      const photo = 310;
      const top = 600; // the page under the title, to the frame's foot
      const view = POSTER.height - top;
      const rows = Math.ceil(people.length / 2);
      const pageH = rows * cardH + (rows - 1) * gap + 60 + 170; // the last row ends clear of the foot's fade
      const firstScreen = Math.ceil(view / (cardH + gap)) * 2; // the boxes the page opens on, part-shown included
      const landed = 10 + (Math.min(people.length, firstScreen) - 1) * 5 + 20;
      const scrollFrom = landed + 15; // half a second on the first screen
      const scrollTo = frames - 40;
      const scrollY = Math.max(0, pageH - view) * interpolate(f, [scrollFrom, scrollTo], [0, 1], { ...clamp, easing: easeInOut });
      const out = exitOut(f, frames, 10);
      const dim = ramp(f, 0, 14) * out;
      // A long title ("World-Class Researchers & Speakers") breaks before its "&": the first line fitted to the frame,
      // the second larger, as the heading under a label.
      const [titleTop, titleMain] = (scene.heading ?? "").includes(" & ") ? (scene.heading ?? "").split(/ (?=& )/) : [undefined, scene.heading ?? ""];
      return (
        <>
          {/* A darker page, so the boxes and the title read over the sky */}
          <div style={{ position: "absolute", inset: 0, opacity: dim, background: "linear-gradient(to bottom, rgba(20,10,8,0.62), rgba(20,10,8,0.4) 30%, rgba(20,10,8,0.45))" }} />
          {titleTop ? (
            <>
              <Enter f={f} frames={frames} delay={0} y={285}>
                <Heading text={titleTop} />
              </Enter>
              <Enter f={f} frames={frames} delay={4} y={410}>
                <Heading text={titleMain} size={150} />
              </Enter>
            </>
          ) : (
            <>
              <Enter f={f} frames={frames} delay={0} y={300}>
                {scene.label && <Label text={scene.label} />}
              </Enter>
              <Enter f={f} frames={frames} delay={4} y={410}>
                <Heading text={titleMain} />
              </Enter>
            </>
          )}
          <div
            style={{
              position: "absolute",
              left: 0,
              top,
              width: POSTER.width,
              height: view,
              overflow: "hidden",
              opacity: out,
              WebkitMaskImage: "linear-gradient(to bottom, transparent 0, black 70px, black calc(100% - 200px), transparent 100%)",
              maskImage: "linear-gradient(to bottom, transparent 0, black 70px, black calc(100% - 200px), transparent 100%)",
            }}
          >
            <div style={{ position: "absolute", left: (POSTER.width - card * 2 - gap) / 2, top: 60 - scrollY, width: card * 2 + gap, display: "flex", flexWrap: "wrap", justifyContent: "center", gap }}>
              {people.map((person, i) => {
                const at = 10 + Math.min(i, firstScreen) * 5;
                const p = land(f, at, 120);
                return (
                  <div
                    key={person.name}
                    style={{
                      width: card,
                      height: cardH,
                      flexShrink: 0,
                      boxSizing: "border-box",
                      padding: pad,
                      borderRadius: 40,
                      background: "rgba(20,10,8,0.42)",
                      border: "3.5px solid rgba(255,255,255,0.4)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                      fontFamily: "Raleway",
                      color: LIGHT,
                      opacity: Math.min(1, p * 1.4),
                      transform: p >= 1 ? undefined : `translateY(${mix(p, 80, 0)}px)`,
                    }}
                  >
                    <SpeakerIdentity
                      speaker={{ id: i + 1, institution: person.organization, career: [], ...person }}
                      size={photo}
                      radius={30}
                      zoom={mix(ramp(f, at, 40), 1.1, 1)}
                    />
                    <div style={{ marginTop: 20, fontWeight: 700, fontSize: Math.min(60, (card - 2 * pad - 30) / (person.name.length * 0.56)), lineHeight: 1.05, whiteSpace: "nowrap" }}>{person.name}</div>
                    <div style={{ marginTop: 10, fontWeight: 400, fontSize: 38, lineHeight: 1.18 }}>{person.role}</div>
                    <div style={{ marginTop: 6, fontWeight: 700, fontSize: 38, lineHeight: 1.18 }}>{person.organization}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      );
    }
    case "program":
      return (
        <>
          <Enter f={f} frames={frames} delay={0} y={1480}>
            <Heading text={scene.heading ?? ""} />
          </Enter>
          {items.map((item, i) => {
            const it = typeof item === "string" ? { title: item, text: "" } : item;
            const badge = pop(f, 22 + i * 6, 9, 200);
            return (
              <Enter key={i} f={f} frames={frames} delay={8 + i * 6} y={1740 + i * 214} lead={(items.length - 1 - i) * 2}>
                <div style={{ ...pillStyle("maroon", 180), width: 1360, height: 180, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "Raleway", color: LIGHT }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 26, fontSize: 74, fontWeight: 700, lineHeight: 1.05 }}>
                    {it.title}
                    {it.badge && (
                      <span style={{ ...pillStyle("cream", 64), height: 64, padding: "0 26px", display: "inline-flex", alignItems: "center", fontSize: 38, fontWeight: 800, letterSpacing: "0.12em", color: MAROON, textTransform: "uppercase", opacity: Math.min(1, badge * 2), transform: `scale(${mix(badge, 1.8, 1)}) rotate(${mix(badge, -12, 0)}deg)`, boxShadow: `0 0 ${36 * badge}px rgba(249,239,209,0.6)` }}>
                        {it.badge}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 50, fontWeight: 300, marginTop: 6 }}>{it.text}</div>
                </div>
              </Enter>
            );
          })}
        </>
      );
    case "prize": {
      const counted = Math.round(interpolate(f, [8, 44], [0, scene.amount ?? 0], { ...clamp, easing: easeOut }));
      const flash = interpolate(f, [42, 48, 80], [0, 1, 0.3], clamp);
      // With bullets under it the figure is set smaller, to leave them the room.
      const list = scene.bullets;
      return (
        <>
          <Enter f={f} frames={frames} delay={0} y={1455}>
            {scene.label && <Label text={scene.label} />}
          </Enter>
          <Enter f={f} frames={frames} delay={4} y={list ? 1550 : 1570}>
            <div style={{ position: "relative", fontFamily: "Raleway", fontWeight: 700, fontSize: list ? 440 : 560, lineHeight: 1, letterSpacing: "0.02em", color: LIGHT, filter: titleShadow, fontVariantNumeric: "lining-nums tabular-nums" }}>
              <div style={{ position: "absolute", left: "50%", top: "50%", width: 1400, height: 700, transform: "translate(-50%,-50%)", borderRadius: "50%", background: `radial-gradient(closest-side, rgba(249,239,209,${0.3 * flash}), transparent)` }} />
              <span style={{ position: "relative" }}>{counted}</span>
            </div>
          </Enter>
          <Enter f={f} frames={frames} delay={12} y={list ? 1995 : 2150}>
            <div style={{ fontFamily: "Raleway", fontSize: list ? 112 : 130, lineHeight: 1, color: LIGHT, filter: titleShadow }}>
              <Marked text={scene.unit ?? ""} />
            </div>
          </Enter>
          {list ? (
            <Enter f={f} frames={frames} delay={20} y={2180}>
              <Bullets f={f} items={list} delay={24} />
            </Enter>
          ) : (
          <Enter f={f} frames={frames} delay={20} y={2380}>
            <div style={{ ...pillStyle("glass", 150), height: 150, padding: "0 70px", display: "flex", alignItems: "center", fontFamily: "Raleway", fontWeight: 300, fontSize: 66, color: LIGHT }}>{scene.text}</div>
          </Enter>
          )}
        </>
      );
    }
    case "details":
      return (
        <>
          <Enter f={f} frames={frames} delay={0} y={1520}>
            <Heading text={scene.heading ?? ""} />
          </Enter>
          {items.map((item, i) => (
            <Enter key={i} f={f} frames={frames} delay={8 + i * 6} y={1830 + i * 230} lead={(items.length - 1 - i) * 2}>
              <div style={{ ...pillStyle("maroon", 180), height: 180, padding: "0 110px", display: "flex", alignItems: "center", fontFamily: "Raleway", fontWeight: 600, fontSize: 86, color: LIGHT }}>{typeof item === "string" ? item : item.title}</div>
            </Enter>
          ))}
        </>
      );
    default:
      return null;
  }
};

/** Scale about a point of the poster (a pill's centre), settling to no transform at all. */
const popAt = (p: number, x: number, y: number, from = 0.82): React.CSSProperties => ({
  opacity: Math.min(1, p * 1.6),
  transformOrigin: `${x}px ${y}px`,
  transform: p >= 1 ? undefined : `scale(${mix(Math.min(p, 1.2), from, 1)})`,
});

export const PosterReveal: React.FC<PosterRevealProps> = (props) => {
  const frame = useCurrentFrame();
  const { width, durationInFrames } = useVideoConfig();
  const { slots } = posterRevealTimeline(props);
  // Each type's first scene (the story repeats `about`): where the poster's panel and shade come in.
  const start = Object.fromEntries([...slots].reverse().map((s) => [s.scene.type, s.from])) as Record<Scene["type"], number>;
  const k = width / POSTER.width;
  const variant = props.variant ?? "discount";
  const { dir, layout } = POSTERS[variant];
  const sky = staticFile(`${dir}/sky.png`);
  const mountain = staticFile(`${dir}/mountain.png`);
  const pill: Box = "pill" in layout ? layout.pill : { x: 417, y: 2212, width: 1353.21, height: 233.797 };
  const pillCentre = { x: pill.x + pill.width / 2, y: pill.y + pill.height / 2 };
  // The story cut: the poster scaled to fill the 9:16 frame top to bottom, its sides (only sky and forest) cropped;
  // the frame's top is the poster's own top, its bottom the poster's own bottom.
  const story = start.about !== undefined;
  const { height } = useVideoConfig();
  const scale = story ? height / POSTER.height : k;
  const offset = 0;
  const left = story ? (width - POSTER.width * scale) / 2 : 0;
  /** The header line is the one thing wider than the cropped frame: drawn a touch smaller about its centre. */
  const headerFit = story ? Math.min(1, (width / scale - 2 * 60) / 1760) : 1;
  const music = story ? "music/poster-story.wav" : "music/poster-reveal.wav";
  const hasMusic = getStaticFiles().some((f) => f.name === music);

  // --- Landscape: camera settles back from a close push while the W draws itself, as in the other templates ------
  // (In the story the landscape opens it and the poster builds at the end, so the camera settles over the intro.)
  const settle = interpolate(frame, [0, story ? start.about : start.title + 40], [0, 1], { ...clamp, easing: easeInOut });
  const zoom = mix(settle, 1.16, 1);
  const skyY = mix(settle, -50, 0);
  const mountainY = mix(settle, 140, 0);
  const draw = interpolate(frame, [6, 81], [0, 1], { ...clamp, easing: easeInOut });

  // --- Typography and pills -------------------------------------------------------------------------------------
  const t = start.title;
  const o = start.offer;
  const end = start.outro;
  const code = discountConfig.code;
  const typeStart = o + 14;
  const typed = interpolate(frame, [typeStart, typeStart + code.length * 2], [0, code.length], clamp);
  // The channel poster's theme: each line written on left to right, the second starting as the first ends.
  const themeLines = "text" in layout ? layout.text : [];
  const lineFrames = themeLines.map((l) => Math.round(l.width / 45)); // ~45 poster px a frame
  const lineStarts = lineFrames.map((_, i) => typeStart + 4 + lineFrames.slice(0, i).reduce((a, b) => a + b, 0));
  const written = "text" in layout ? typeStart + 4 + lineFrames.reduce((a, b) => a + b, 0) : typeStart + code.length * 2;
  const pillSheen = ramp(frame, written, 26);
  const glow = interpolate(frame, [written, written + 8, end + 30], [0, 1, 0], clamp);
  const glowFilter = glow > 0 ? `drop-shadow(0 0 ${18 * glow}px rgba(249,239,209,${0.8 * glow}))` : undefined;

  // --- Story: the url pill breathes once the poster has built ------------------------------------------------------
  const cta = 0.5 + 0.5 * Math.sin(((frame - end) / 30) * Math.PI * 2 * 0.8);
  const ctaOn = story ? ramp(frame, end + 40, 16) : 0;

  return (
    <AbsoluteFill style={{ background: story ? "rgb(50,25,19)" : ink.deep, overflow: "hidden" }}>
      <div style={{ position: "absolute", left, top: offset, width: POSTER.width, height: POSTER.height, transform: `scale(${scale})`, transformOrigin: "0 0", overflow: story ? "visible" : "hidden" }}>
        {/* Landscape plates and the W, under one camera */}
        <div style={{ position: "absolute", inset: 0, transformOrigin: "1093px 1250px", transform: settle >= 1 ? undefined : `scale(${zoom})` }}>
          <Img src={sky} style={{ position: "absolute", left: 0, top: -504.133 + skyY, width: 2188.7, height: 2918.27 }} />
          <svg viewBox={`0 0 ${POSTER.width} ${POSTER.height}`} style={{ position: "absolute", inset: 0, width: POSTER.width, height: POSTER.height, mixBlendMode: "hard-light" }}>
            {layout.mark.map((d, i) => (
              <path key={i} d={d} fill="#4A3530" fillRule="evenodd" clipRule="evenodd" fillOpacity={Math.min(1, Math.max(0, draw * 1.6 - 0.4 - i * 0.05))} />
            ))}
          </svg>
          <svg viewBox={`0 0 ${POSTER.width} ${POSTER.height}`} style={{ position: "absolute", inset: 0, width: POSTER.width, height: POSTER.height }}>
            {layout.mark.map((d, i) => {
              const p = Math.min(1, Math.max(0, draw * 1.25 - i * 0.12));
              const alpha = 0.95 * (1 - Math.max(0, draw - 0.75) * 3.2);
              return alpha <= 0 ? null : (
                <path key={i} d={d} fill="none" stroke={cream(alpha)} strokeWidth={4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} style={{ filter: `drop-shadow(0 0 10px ${cream(0.8)})` }} />
              );
            })}
          </svg>
          <div style={{ position: "absolute", left: -151.965, top: 932.434 + mountainY, width: 2490.31, height: 2160.27, overflow: "hidden" }}>
            <Img src={mountain} style={{ position: "absolute", left: 0, top: -1162.64, width: 2490.31, height: 3322.94 }} />
          </div>
        </div>

        {/* Lower panel: the maroon gradient. The export's frosted backdrop is left out, as the poster renders it. */}
        <Layer dir={dir} name="panel" style={rise(ramp(frame, story ? start.about - 16 : o - 26, 30, easeOut), 120, 0)} />

        <div style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height }}>
        <Layer dir={dir} name="pill-discount" style={popAt(pop(frame, o, 13, 140), pillCentre.x, pillCentre.y)} />
        {"discount" in layout ? (
          /* Discount pill: its two lines set live, the code typed in */
          <svg viewBox={`0 0 ${POSTER.width} ${POSTER.height}`} style={{ position: "absolute", inset: 0, width: POSTER.width, height: POSTER.height, overflow: "visible" }}>
            <text
              x={layout.discount[0].x}
              y={layout.discount[0].y}
              textAnchor="middle"
              fontFamily="Raleway"
              fontWeight={layout.discount[0].weight}
              fontSize={layout.discount[0].size}
              fill="#F9EFD1"
              opacity={ramp(frame, o + 6, 14)}
            >
              {layout.discount[0].text}
            </text>
            <text
              x={layout.discount[1].x}
              y={layout.discount[1].y}
              textAnchor="middle"
              fontFamily="Raleway"
              fontWeight={layout.discount[1].weight}
              fontSize={layout.discount[1].size}
              fill="#F9EFD1"
              style={glowFilter ? { filter: glowFilter } : undefined}
            >
              {code.split("").map((ch, i) => (
                <tspan key={i} fillOpacity={Math.min(1, Math.max(0, typed - i))}>
                  {ch}
                </tspan>
              ))}
            </text>
          </svg>
        ) : (
          /* Channel pill: the theme written on line by line behind a glowing caret */
          <div style={{ position: "absolute", inset: 0, filter: glowFilter }}>
            {themeLines.map((line, i) => (
              <WriteOn
                key={i}
                dir={dir}
                p={interpolate(frame, [lineStarts[i], lineStarts[i] + lineFrames[i]], [0, 1], { ...clamp, easing: easeInOut })}
                line={line}
                top={i === 0 ? pill.y : (themeLines[i - 1].y + themeLines[i - 1].height + line.y) / 2}
                bottom={i === themeLines.length - 1 ? pill.y + pill.height : (line.y + line.height + themeLines[i + 1].y) / 2}
              />
            ))}
          </div>
        )}
        {pillSheen > 0 && pillSheen < 1 && (
          <div style={{ position: "absolute", left: pill.x, top: pill.y, width: pill.width, height: pill.height, borderRadius: pill.height / 2, overflow: "hidden", pointerEvents: "none" }}>
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.22) 50%, transparent 62%)", transform: `translateX(${mix(pillSheen, -110, 110)}%)` }} />
          </div>
        )}

        <Layer dir={dir} name="pill-mode" style={rise(land(frame, o + 34), 60, 8)} />
        {props.config.date && variant === "channel" ? (
          /* The date pill drawn as the poster draws it, its words from the config */
          <svg viewBox={`0 0 ${POSTER.width} ${POSTER.height}`} style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height, ...rise(land(frame, o + 39), 60, 8) }}>
            <rect x={DATE_PILL.x} y={DATE_PILL.y} width={DATE_PILL.width} height={DATE_PILL.height} rx={DATE_PILL.height / 2} fill="#62281E" fillOpacity={0.6} />
            <rect x={DATE_PILL.x + 1.77} y={DATE_PILL.y + 1.77} width={DATE_PILL.width - 3.53} height={DATE_PILL.height - 3.53} rx={(DATE_PILL.height - 3.53) / 2} fill="none" stroke="white" strokeOpacity={0.3} strokeWidth={3.53} />
            <text x={DATE_PILL.cx} y={DATE_PILL.baseline} textAnchor="middle" fontFamily="Raleway" fontWeight={700} fontSize={DATE_PILL.size} fill="#F9EFD1" style={{ fontVariantNumeric: "lining-nums proportional-nums" }}>
              {props.config.date}
            </text>
          </svg>
        ) : (
          <Layer dir={dir} name="pill-date" style={rise(land(frame, o + 39), 60, 8)} />
        )}
        {/* The story ends by calling to the link: the url pill breathes a cream glow */}
        {ctaOn > 0 && (
          <div style={{ position: "absolute", left: 768, top: 2706, width: 655, height: 108, borderRadius: 54, boxShadow: `0 0 ${50 + 60 * cta}px ${14 + 14 * cta}px rgba(249,239,209,${0.8 * ctaOn})` }} />
        )}
        <Layer dir={dir} name="register" style={rise(land(frame, o + 46), 60, 8)} />
        </div>

        {/* Title */}
        <Layer dir={dir} name="shade" style={{ opacity: ramp(frame, (story ? start.about : t) - 14, 30) }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height }}>
          <Layer dir={dir} name="title-winter" style={rise(land(frame, t, 110), 90, 14)} />
          <Layer dir={dir} name="title-seminar" style={rise(land(frame, t + 6, 110), 90, 14)} />
          <Layer dir={dir} name="title-series" style={rise(land(frame, t + 12, 110), 90, 14)} />
          <Layer dir={dir} name="title-th" style={popAt(pop(frame, t + 22, 11, 170), 1094, 1454, 0.4)} />
        </div>

        {/* Story beats, between the poster's build and its return */}
        {/* Raleway's default digits are old-style; the poster sets lining figures */}
        {story && (
          <div style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height, fontVariantNumeric: "lining-nums proportional-nums" }}>
            {slots.map((s) =>
              frame >= s.from && frame < s.from + s.frames ? <Beat key={s.index} scene={s.scene} f={frame - s.from} frames={s.frames} /> : null,
            )}
          </div>
        )}

        <Layer dir={dir} name="vignettes" />
        <Layer dir={dir} name="footer" style={rise(land(frame, story ? o + 50 : end - 2), 50, 6)} />
        <div style={{ position: "absolute", left: 0, top: 0, width: POSTER.width, height: POSTER.height, transformOrigin: "1093px 80px", transform: headerFit < 1 ? `scale(${headerFit})` : undefined }}>
          <Layer dir={dir} name="header" style={rise(land(frame, start.intro + 62), -40, 6)} />
        </div>
      </div>

      {/* Snow over the build, gone before the poster settles */}
      <div style={{ position: "absolute", inset: 0, opacity: interpolate(frame, [end, end + 40], [1, 0], clamp) }}>
        <Snow intensity={0.8} />
      </div>
      {/* In from black */}
      <AbsoluteFill style={{ background: ink.deep, opacity: interpolate(frame, [0, 12], [1, 0], clamp), pointerEvents: "none" }} />
      {hasMusic && (
        <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 4, durationInFrames - 20, durationInFrames - 1], [0, 1, 1, 0], clamp)} />
      )}
    </AbsoluteFill>
  );
};

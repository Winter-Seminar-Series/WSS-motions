import React from "react";
import { AbsoluteFill, Audio, getStaticFiles, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, easeInOut, lookAt } from "../anim";
import edition from "../../data/edition.json";
import { palette } from "../theme";
import { SceneBase, Timeline } from "../timeline";
import { Grain, Snow } from "./Atmosphere";
import { Frame } from "./Brand";
import { Look, Scenery } from "./Scenery";

export const LOOKS = {
  /** Title scenes: the art in full. */
  hero: { blur: 0, dim: 0.15, push: 0, mark: 1 },
  /** Behind glass content. */
  glass: { blur: 16, dim: 0.75, push: 0.6, mark: 0.85 },
  /** Behind a single focal card: a little more of the art shows through. */
  focus: { blur: 10, dim: 0.6, push: 0.35, mark: 1 },
  /** Closing: back to the art, pushed in. */
  close: { blur: 0, dim: 0.35, push: 1, mark: 1 },
} satisfies Record<string, Look>;

/**
 * Everything a template shares: the key art behind, snow and grain, the edition frame on top, the soundtrack,
 * and one Sequence per scene.
 */
export function Shell<S extends SceneBase>({
  timeline,
  looks,
  render,
  editionLabel = edition.number,
  label,
  music,
  /** Frames over which the W draws itself at the start. */
  drawFrames = 75,
  backgroundImage,
  blurredBackgroundContrast = 1,
  blurredBackgroundOverlayOpacity = 0.21,
  style,
  brandFrame,
  stillBackground = false,
  backgroundBlurScale = 1,
}: {
  timeline: Timeline<S>;
  looks: (scene: S) => Look;
  render: (scene: S, frames: number, index: number) => React.ReactNode;
  editionLabel?: string;
  label: string;
  music: string;
  drawFrames?: number;
  backgroundImage?: string;
  blurredBackgroundContrast?: number;
  blurredBackgroundOverlayOpacity?: number;
  style?: React.CSSProperties;
  brandFrame?: React.ReactNode;
  /** Hold the mountain and the W at one size and place: no camera push or drift. */
  stillBackground?: boolean;
  /** Scales only the key art's blur; the sky tint and contrast still follow the scene's look. */
  backgroundBlurScale?: number;
}) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const look = lookAt(frame, timeline, looks);
  const contrast = interpolate(look.blur, [0, LOOKS.glass.blur], [1, blurredBackgroundContrast], clamp);
  const draw = interpolate(frame, [6, 6 + drawFrames], [0, 1], { ...clamp, easing: easeInOut });
  const hasMusic = getStaticFiles().some((f) => f.name === music);

  return (
    <AbsoluteFill style={{ background: palette.maroon, overflow: "hidden", ...style }}>
      <Scenery look={{ ...look, blur: look.blur * backgroundBlurScale }} draw={draw} image={backgroundImage} contrast={contrast} still={stillBackground} />
      <AbsoluteFill style={{ background: "var(--wss-blurred-sky, transparent)", opacity: interpolate(look.blur, [0, LOOKS.glass.blur], [0, blurredBackgroundOverlayOpacity], clamp), pointerEvents: "none" }} />
      <Snow intensity={0.6 + 0.4 * (1 - look.dim)} />
      {timeline.slots.map((slot) => (
        <Sequence key={slot.index} from={slot.from} durationInFrames={slot.frames} premountFor={30} name={slot.scene.type}>
          {render(slot.scene, slot.frames, slot.index)}
        </Sequence>
      ))}
      {brandFrame ?? <Frame edition={editionLabel} label={label} website={edition.website} />}
      <Grain />
      {/* Fade in from black and out to the deep maroon. */}
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background: "var(--wss-deep, #140705)",
          opacity: Math.max(
            interpolate(frame, [0, 10], [1, 0], clamp),
            interpolate(frame, [durationInFrames - 14, durationInFrames - 1], [0, 1], clamp),
          ),
        }}
      />
      {hasMusic && (
        <Audio
          src={staticFile(music)}
          volume={(f) => interpolate(f, [0, 4, durationInFrames - 20, durationInFrames - 1], [0, 1, 1, 0], clamp)}
        />
      )}
    </AbsoluteFill>
  );
}

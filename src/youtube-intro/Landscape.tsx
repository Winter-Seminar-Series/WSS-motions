import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { clamp, mix, ramp } from "../anim";
import { DEPTH, SUMMIT, beats, video, type Camera } from "./camera";
import { useLook } from "./look";
import { Plane } from "./Plane";
import ridge from "./ridge.json";

/** Final pixels per pixel of the key art. */
export const ART_SCALE = 1.15;
/** The hero plate: the art's 1086 pixels and the 426 it was carried on to the right (EXTEND in the plates script). */
const SUMMIT_WIDTH = 1086 + 426;
export const artLeft = SUMMIT.x - ridge.peak[0] * ART_SCALE;
export const artTop = SUMMIT.y - ridge.peak[1] * ART_SCALE;

const plate = (name: string) => staticFile(`youtube-intro/${name}`);
const at = (left: number, top: number, width: number): React.CSSProperties => ({ position: "absolute", left, top, width, maxWidth: "none" });

/** 0 before sunrise → 1 in full first light. */
export const dawnAt = (frame: number) => interpolate(frame, [30, beats.lock], [0, 1], { ...clamp, easing: Easing.bezier(0.45, 0.05, 0.4, 1) });

/** Drift of clouds and mist, in frames of full speed: it slackens after the lock and is still at the end. */
export const airAt = (frame: number) => {
  const ease = video.durationInFrames - 1 - beats.lock;
  const late = Math.min(Math.max(0, frame - beats.lock), ease);
  return Math.min(frame, beats.lock) + late - (late * late) / (2 * ease);
};
/** Moved by transform, never by `left`, which Chrome rounds to whole pixels: slow clouds would tick. */
const slide = (px: number, flip = false) => `translateX(${px}px)${flip ? " scaleX(-1)" : ""}`;

/** Two passes of the same mist sliding at different speeds, so it never reads as one moving picture. */
const Mist: React.FC<{ top: number; width: number; opacity: number; speed: number }> = ({ top, width, opacity, speed }) => {
  const air = airAt(useCurrentFrame());
  return (
    <>
      <Img src={plate("mist.webp")} style={{ ...at(-520, top, width), opacity, transform: slide(air * speed) }} />
      <Img src={plate("mist.webp")} style={{ ...at(-260, top + 46, width * 1.1), opacity: opacity * 0.6, transform: slide(-air * speed * 0.6, true) }} />
    </>
  );
};

/** Everything behind the W: the sky before and after sunrise, and the two farther ranges. */
export const Distance: React.FC<{ camera: Camera }> = ({ camera }) => {
  const frame = useCurrentFrame();
  const dawn = dawnAt(frame);
  const look = useLook();
  // The light swells a little as the W locks, then rests.
  const swell = ramp(frame, beats.lock - 8, 10, Easing.inOut(Easing.quad)) * (1 - ramp(frame, beats.lock + 2, 40, Easing.inOut(Easing.quad)));
  const clouds = slide(-airAt(frame) * 0.09);
  return (
    <>
      <Plane camera={camera} depth={DEPTH.sky}>
        <Img src={plate(look.plates.skyBefore)} style={{ ...at(-160, -90, 2240), transform: clouds }} />
        <Img src={plate(look.plates.sky)} style={{ ...at(-160, -90, 2240), opacity: dawn, transform: clouds }} />
        <div
          style={{
            position: "absolute",
            left: SUMMIT.x - 900,
            top: SUMMIT.y - 420,
            width: 1800,
            height: 1100,
            background: look.glow.background,
            opacity: dawn * look.glow.rest + swell * look.glow.swell,
          }}
        />
      </Plane>
      <Plane camera={camera} depth={DEPTH.far} style={{ filter: `brightness(${mix(dawn, ...look.light.far)})` }}>
        <Img src={plate(look.plates.far)} style={at(-240, 500, 2400)} />
      </Plane>
      <Plane camera={camera} depth={DEPTH.mid} style={{ filter: `brightness(${mix(dawn, ...look.light.mid)})` }}>
        <Img src={plate(look.plates.mid)} style={at(-240, 600, 2400)} />
      </Plane>
      <Plane camera={camera} depth={DEPTH.backMist} style={{ opacity: mix(dawn, ...look.mist.back), filter: look.mist.filter }}>
        <Mist top={760} width={2700} opacity={0.8} speed={0.35} />
      </Plane>
    </>
  );
};

/** The hero mountain, its mist and the dark wood in front: it hides the foot of the W. */
export const Foreground: React.FC<{ camera: Camera }> = ({ camera }) => {
  const frame = useCurrentFrame();
  const dawn = dawnAt(frame);
  const look = useLook();
  return (
    <>
      <Plane camera={camera} depth={DEPTH.summit}>
        <Img src={plate(look.plates.summit)} style={{ ...at(artLeft, artTop, SUMMIT_WIDTH * ART_SCALE), filter: `brightness(${mix(dawn, ...look.light.summit)}) contrast(${mix(dawn, ...look.light.contrast)})` }} />
      </Plane>
      <Plane camera={camera} depth={DEPTH.mist} style={{ opacity: mix(dawn, ...look.mist.front), filter: look.mist.filter }}>
        <Mist top={830} width={2900} opacity={0.75} speed={0.6} />
      </Plane>
      <Plane camera={camera} depth={DEPTH.forest} style={{ filter: `brightness(${mix(dawn, ...look.light.forest)})` }}>
        <Img src={plate(look.plates.forest)} style={at(-70, 1066 - 238 * 1.9, 1086 * 1.9)} />
      </Plane>
    </>
  );
};

/** A calmer sky where the title will stand. It lies behind the W, which keeps its pure colour. */
export const TitleSky: React.FC = () => {
  const frame = useCurrentFrame();
  const look = useLook();
  return (
    <AbsoluteFill
      style={{
        background: look.titleSky,
        opacity: ramp(frame, beats.title - 30, 54, Easing.inOut(Easing.quad)),
      }}
    />
  );
};

/** Lens and print: the edges fall off into burgundy. */
export const Grade: React.FC = () => {
  const frame = useCurrentFrame();
  const dawn = dawnAt(frame);
  const { rgb, inner, edge, foot } = useLook().vignette;
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(84% 92% at 50% 46%, rgba(${rgb},0) ${mix(dawn, ...inner)}%, rgba(${rgb},${mix(dawn, ...edge)}) 100%)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(${rgb},0) 80%, rgba(${rgb},${foot}) 100%)` }} />
    </>
  );
};

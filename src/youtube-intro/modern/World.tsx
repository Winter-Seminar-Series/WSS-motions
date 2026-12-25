import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { DEPTH, SUMMIT, type Camera } from "../camera";
import { ART_SCALE, artLeft, artTop } from "../Landscape";
import { Plane } from "../Plane";
import ridge from "../ridge.json";
import { airAt } from "./score";

const plate = (set: string, name: string) => staticFile(`youtube-intro/${set}/${name}`);
const at = (left: number, top: number, width: number): React.CSSProperties => ({ position: "absolute", left, top, width, maxWidth: "none" });
const slide = (px: number, flip = false) => `translateX(${px}px)${flip ? " scaleX(-1)" : ""}`;

/** bright: the painting. ink: the same landscape engraved, laid out on exactly the same pixels. */
export type PlateSet = "bright" | "ink";

/** A strip of the horizon, and its mirror images on both sides for a camera that stands far back. */
const Strip: React.FC<{ src: string; left: number; top: number; width: number; wide: boolean; overlap?: number }> = ({ src, left, top, width, wide, overlap = 0 }) => (
  <>
    {wide && <Img src={src} style={{ ...at(left - width + overlap, top, width), transform: "scaleX(-1)" }} />}
    {wide && <Img src={src} style={{ ...at(left + width - overlap, top, width), transform: "scaleX(-1)" }} />}
    <Img src={src} style={at(left, top, width)} />
  </>
);

const Mist: React.FC<{ top: number; width: number; opacity: number; speed: number }> = ({ top, width, opacity, speed }) => {
  const air = airAt(useCurrentFrame());
  return (
    <div style={{ filter: "brightness(1.12) saturate(0.45)" }}>
      <Img src={staticFile("youtube-intro/mist.webp")} style={{ ...at(-520, top, width), opacity, transform: slide(air * speed) }} />
      <Img src={staticFile("youtube-intro/mist.webp")} style={{ ...at(-260, top + 46, width * 1.1), opacity: opacity * 0.6, transform: slide(-air * speed * 0.6, true) }} />
    </div>
  );
};

type WorldProps = {
  camera: Camera;
  plates?: PlateSet;
  /** Copies of the horizon to both sides. */
  wide?: boolean;
  /** Contour lines of the clouds, drawn over the painted sky. */
  contours?: number;
  /** Things that stand in the sky, behind the W. */
  sky?: React.ReactNode;
  /** What stands behind the hero mountain: the W. */
  children?: React.ReactNode;
  /** Reveals the hero mountain (ink drawing). */
  heroStyle?: React.CSSProperties;
  restStyle?: React.CSSProperties;
};

/** The whole landscape in full light, seen by any camera. Its resting place is the final frame of all versions. */
export const World: React.FC<WorldProps> = ({ camera, plates = "bright", wide = false, contours = 0, sky, children, heroStyle, restStyle }) => {
  const frame = useCurrentFrame();
  const painted = plates === "bright";
  const clouds = slide(-airAt(frame) * 0.12);
  const near = DEPTH.forest - camera.forward;
  return (
    <>
      {/* The sky fills the frame however far back the camera stands. */}
      <Plane camera={{ ...camera, forward: Math.max(camera.forward, -600) }} depth={DEPTH.sky}>
        <Img src={plate(plates, "sky.jpg")} style={{ ...at(-160, -90, 2240), transform: clouds }} />
        {contours > 0 && <Img src={plate("ink", "contours.webp")} style={{ ...at(-160, -90, 2240), transform: clouds, opacity: contours }} />}
        {painted && (
          <div
            style={{
              position: "absolute", left: SUMMIT.x - 900, top: SUMMIT.y - 420, width: 1800, height: 1100, opacity: 0.45,
              background: "radial-gradient(closest-side, rgba(255,244,214,0.95), rgba(255,226,170,0.45) 40%, rgba(255,214,150,0) 100%)",
            }}
          />
        )}
      </Plane>
      {sky}
      <Plane camera={camera} depth={DEPTH.far} style={restStyle}>
        <Strip src={plate(plates, "range-far.webp")} left={-240} top={500} width={2400} wide={wide} />
      </Plane>
      <Plane camera={camera} depth={DEPTH.mid} style={restStyle}>
        <Strip src={plate(plates, "range-mid.webp")} left={-240} top={600} width={2400} wide={wide} overlap={300} />
      </Plane>
      {painted && (
        <Plane camera={camera} depth={DEPTH.backMist} style={{ opacity: 0.6 }}>
          <Mist top={760} width={2700} opacity={0.8} speed={0.45} />
        </Plane>
      )}
      {children}
      <Plane camera={camera} depth={DEPTH.summit} style={heroStyle}>
        <Img src={plate(plates, "summit.webp")} style={{ ...at(artLeft, artTop, 1512 * ART_SCALE), filter: painted ? "brightness(1.05)" : undefined }} />
      </Plane>
      {painted && (
        <Plane camera={camera} depth={DEPTH.mist} style={{ opacity: 0.5 }}>
          <Mist top={830} width={2900} opacity={0.75} speed={0.75} />
        </Plane>
      )}
      {/* Out of the shot once the camera stands in front of it. */}
      {near > 90 && (
        <Plane camera={camera} depth={DEPTH.forest} style={restStyle}>
          {wide ? <Img src={plate("bright", "forest-wide.webp")} style={at(-70 - 1400 * 0.95, 1066 - 238 * 1.9, (2172 + 2800) * 0.95)} /> : <Img src={plate(plates, "forest.webp")} style={at(-70, 1066 - 238 * 1.9, 1086 * 1.9)} />}
        </Plane>
      )}
    </>
  );
};

/** The skyline of the hero mountain in final pixels, and its left slope from the valley up to the summit. */
export const skyline = ridge.points.map(([x, y]) => [artLeft + x * ART_SCALE, artTop + y * ART_SCALE] as [number, number]);
const peak = ridge.points.findIndex(([x]) => x === ridge.peak[0]);
export const leftSlope = skyline.slice(0, peak + 1);
export const rightSlope = skyline.slice(peak);
export const toPath = (points: [number, number][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

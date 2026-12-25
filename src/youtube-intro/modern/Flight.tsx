import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { ramp } from "../../anim";
import type { Camera } from "../camera";
import { Birds, Leaves, Shafts } from "./Life";
import { MarkSolid } from "./Mark";
import { flight, hit, soft } from "./score";
import { Eleven, Title } from "./Title";
import { World } from "./World";

const { passes, rise, lock, title } = flight;
/** Pixels flown per frame, at the summit's depth, until the last pass. */
const SPEED = 20;
const LAST = -300;
const forwardAt = (frame: number) => {
  const end = passes[passes.length - 1];
  if (frame <= end) return LAST - SPEED * (end - frame);
  const u = Math.min(1, (frame - end) / 45);
  return LAST * (1 - u) ** 3;
};

/** Wooded valleys the camera skims, one to a beat: [sideways, treetops below the horizon, mirrored]. */
const CRESTS: [number, number, boolean][] = [[-120, 330, false], [200, 300, true], [-240, 340, false], [180, 310, true], [-60, 330, false]];

const Crest: React.FC<{ index: number; camera: Camera }> = ({ index, camera }) => {
  const distance = forwardAt(passes[index]) - camera.forward;
  if (distance < 34 || distance > 1950) return null;
  const [x, drop, flip] = CRESTS[index];
  const k = 640 / distance;
  const blur = Math.max(0, k - 1.6) * 1.9;
  const width = 5400;
  return (
    <div
      style={{
        position: "absolute", left: 960, top: 540, transformOrigin: "0 0",
        transform: `scale(${k}) translate(${x + camera.x - width / 2}px, ${drop + camera.y - 560 * (width / 4972)}px)`,
        opacity: Math.min(1, (1950 - distance) / 350) * Math.min(1, (distance - 34) / 40), filter: blur > 0.3 ? `blur(${Math.min(9, blur) / k}px)` : undefined,
      }}
    >
      <Img src={staticFile("youtube-intro/bright/forest-wide.webp")} style={{ width, maxWidth: "none", transform: flip ? "scaleX(-1)" : undefined }} />
    </div>
  );
};

/** Banks of cloud between the crests; the camera goes straight through them. */
const Bank: React.FC<{ z: number; y: number; camera: Camera }> = ({ z, y, camera }) => {
  const distance = z - camera.forward;
  if (distance < 40 || distance > 1500) return null;
  const k = 700 / distance;
  return (
    <Img
      src={staticFile("youtube-intro/mist.webp")}
      style={{
        position: "absolute", left: 960, top: 540, width: 3400, maxWidth: "none", transformOrigin: "0 0", filter: "brightness(1.2) saturate(0.35)",
        transform: `scale(${k}) translate(${-1700 + camera.x}px, ${y + camera.y}px)`, opacity: 0.6 * Math.min(1, (1500 - distance) / 500) * Math.min(1, (distance - 40) / 240),
      }}
    />
  );
};

/** "Flight": low over the autumn wood, crest after crest on the beat, until the W stands up behind the mountain. */
export const Flight: React.FC = () => {
  const frame = useCurrentFrame();
  const calm = 1 - ramp(frame, 60, 60, soft);
  const camera: Camera = {
    forward: forwardAt(frame) + 26 * hit(frame, lock, 9),
    x: 210 * Math.sin(frame / 21 + 0.5) * calm,
    y: (-30 + 34 * Math.sin(frame / 15 + 1)) * calm,
  };
  // It leans into its turns like anything that flies.
  const bank = -3.4 * Math.cos(frame / 21 + 0.5) * calm;
  const sun = ramp(frame, rise - 18, 34, soft) * (1 - 0.72 * ramp(frame, lock + 4, 46, soft));
  return (
    <AbsoluteFill style={{ background: "#E9D3BC" }}>
      <AbsoluteFill style={{ transform: `rotate(${bank}deg) scale(${1 + Math.abs(bank) * 0.032})` }}>
        <World
          camera={camera} wide={frame < lock}
          contours={0.2 * ramp(frame, lock, 40, soft)}
          sky={<><Birds from={0} x={640} y={160} scale={0.95} speed={5.4} /><Shafts power={sun * 0.75} /></>}
        >
          <MarkSolid camera={camera} rise={rise} lock={lock} />
        </World>
        {passes.map((_, i) => i).reverse().map((i) => (
          <React.Fragment key={i}>
            <Bank z={forwardAt(passes[i]) + 170} y={-60 + (i % 2) * 60} camera={camera} />
            <Crest index={i} camera={camera} />
          </React.Fragment>
        ))}
        <Leaves count={44} forward={camera.forward} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#FFF3D6", opacity: 0.3 * hit(frame, lock, 4) }} />
      <Title kind="rise" hits={title} />
      <Eleven from={title[4]} />
    </AbsoluteFill>
  );
};

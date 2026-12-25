import { Easing, interpolate } from "remotion";
import { clamp } from "../anim";
import config from "../../data/templates/youtube-intro.json";

/** Frames of every beat. music/youtube_intro.py reads the same file, so picture and sound stay in step. */
export const { video, beats } = config;
export const YOUTUBE_FORMAT = { width: 1920, height: 1080 } as const;

/** Where the hero summit comes to rest: the whole final frame is laid out from this point. */
export const SUMMIT = { x: 600, y: 514 };
/** Where the notch in the middle of the W rests: just below the tip of the summit, so that the rock fills it. */
export const MARK_REST = { x: SUMMIT.x, y: SUMMIT.y + 7 };

/** Distance of each plane from the final camera position, the hero mountain being 1000. */
export const DEPTH = { sky: 9000, far: 2600, mid: 1750, backMist: 1300, emblem: 1090, summit: 1000, mist: 840, forest: 640 } as const;

const centre = { x: YOUTUBE_FORMAT.width / 2, y: YOUTUBE_FORMAT.height / 2 };

/** Leaves rest slowly, travels, and takes most of its length to arrive. */
const dolly = Easing.bezier(0.52, 0, 0.12, 1);
const settle = Easing.bezier(0.3, 0.3, 0.6, 1);

/**
 * One unbroken move: the camera starts close to the summit, drifts, draws back and aside to open the sky for the
 * title, and has come fully to rest by the last frame, so an editor can cut, hold or dissolve from it.
 */
export function cameraAt(frame: number) {
  const travel = interpolate(frame, [14, 160], [1, 0], { ...clamp, easing: dolly });
  const drift = interpolate(frame, [0, video.durationInFrames - 4], [1, 0], { ...clamp, easing: settle });
  return {
    /** How far the camera stands in front of its resting place. */
    forward: 452 * travel + 48 * drift,
    /** Sideways and vertical offset, in final pixels at the summit's depth. */
    x: 384 * travel + 10 * drift,
    y: -58 * travel,
  };
}

export type Camera = ReturnType<typeof cameraAt>;

/** True perspective for a plane laid out in final-frame pixels: near planes grow and slide more than far ones. */
export function planeTransform(camera: Camera, depth: number): string {
  const scale = depth / (depth - camera.forward);
  const parallax = DEPTH.summit / depth;
  return `translate(${centre.x}px, ${centre.y}px) scale(${scale}) translate(${camera.x * parallax - centre.x}px, ${camera.y * parallax - centre.y}px)`;
}

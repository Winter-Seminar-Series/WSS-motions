import { Easing, interpolate } from "remotion";
import { clamp } from "../../anim";
import score from "../../../data/templates/youtube-intro-modern.json";

/**
 * Every hit of the three modern intros, in frames. music/youtube_intro_modern.py plays the same file: at 120 bpm a beat
 * is exactly 15 frames, so whatever lands here is heard on the beat.
 */
export const { video, contour, slices, flight } = score;

/** Snaps into place: most of the way in the first frame, then a long settle. Start it one frame early (`at - 1`) and
    the jump itself is seen on the hit. */
export const snap = Easing.bezier(0.12, 0.85, 0.12, 1);
/** Accelerates into a hit, so the picture lands exactly on the beat it is given. */
export const slam = Easing.bezier(0.55, 0, 0.85, 0.35);
export const soft = Easing.inOut(Easing.quad);
export const cruise = Easing.bezier(0.45, 0, 0.15, 1);

/** A small push that a beat gives the camera: 1 on the hit, gone soon after. */
export const hit = (frame: number, at: number, decay = 5) => (frame < at ? 0 : Math.exp(-(frame - at) / decay));

/** Clouds, mist and leaves: at full speed until the lock, at rest on the last frame. */
export const airAt = (frame: number, lock = 120) => {
  const ease = video.durationInFrames - 1 - lock;
  const late = Math.min(Math.max(0, frame - lock), ease);
  return Math.min(frame, lock) + late - (late * late) / (2 * ease);
};

export const track = (frame: number, frames: number[], values: number[], easing: (t: number) => number = cruise) => interpolate(frame, frames, values, { ...clamp, easing });

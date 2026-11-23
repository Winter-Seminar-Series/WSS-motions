import { Easing, interpolate, spring } from "remotion";
import type { Look } from "./components/Scenery";
import type { SceneBase, Timeline } from "./timeline";

export const FPS = 30;

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0);

/** Springy 0→1 starting at `delay` frames. */
export const pop = (frame: number, delay = 0, damping = 15, stiffness = 120) =>
  spring({ frame: frame - delay, fps: FPS, config: { damping, stiffness, mass: 0.9 } });

/**
 * 0→1 that glides in and then holds exactly still: a critically damped spring (no overshoot to wobble back from)
 * whose last fraction of a pixel snaps to rest. Chrome draws text on whole pixels, so any sub-pixel motion left
 * over while a slide holds would show as 1px jumps.
 */
export const land = (frame: number, delay = 0, stiffness = 120) => {
  const p = pop(frame, delay, 2 * Math.sqrt(stiffness * 0.9), stiffness);
  return p > 0.999 ? 1 : p;
};

/** Smooth 0→1 over `len` frames starting at `delay`. */
export const ramp = (frame: number, delay: number, len: number, easing = easeOut) =>
  interpolate(frame, [delay, delay + len], [0, 1], { ...clamp, easing });

/** 1 during the scene, falling to 0 over its last `len` frames, `lead` frames early. */
export const exitOut = (frame: number, duration: number, len = 10, lead = 0) =>
  interpolate(frame, [duration - len - lead, duration - lead], [1, 0], { ...clamp, easing: easeIn });

export const mix = (t: number, a: number, b: number) => a + (b - a) * t;

/** Keep the same pair of looks for the entire blend, including after the scene boundary. */
export function lookAt<S extends SceneBase>(frame: number, timeline: Timeline<S>, looks: (scene: S) => Look): Look {
  const blend = 26;
  const { slots } = timeline;
  const nextIndex = slots.findIndex((slot, i) => i > 0 && frame < slot.from + blend / 2);
  if (nextIndex < 0) return looks(slots[slots.length - 1].scene);
  const current = looks(slots[nextIndex - 1].scene);
  const next = slots[nextIndex];
  const target = looks(next.scene);
  const t = interpolate(frame, [next.from - blend / 2, next.from + blend / 2], [0, 1], { ...clamp, easing: easeInOut });
  return {
    blur: mix(t, current.blur, target.blur),
    dim: mix(t, current.dim, target.dim),
    push: mix(t, current.push, target.push),
    mark: mix(t, current.mark, target.mark),
  };
}

/** Entrance (spring) and exit (ease-in) of one element, as opacity/translate/scale. */
export const enterExit = (
  frame: number,
  duration: number,
  { delay = 0, exitLead = 0, distance = 70, exitDistance = -40 } = {},
) => {
  // Moves only while entering and leaving: a landed panel holds perfectly still for the rest of its slide.
  const inP = land(frame, delay);
  const outP = exitOut(frame, duration, 10, exitLead);
  return {
    opacity: Math.min(1, inP * 1.4) * outP,
    transform: `translate3d(0, ${mix(inP, distance, 0) + mix(outP, exitDistance, 0)}px, 0) scale(${mix(inP, 0.96, 1)})`,
    // Rasterise the panel once and move the layer, which can sit between pixels, instead of re-snapping its text.
    willChange: "transform",
  } as const;
};

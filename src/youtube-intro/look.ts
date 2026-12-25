import { createContext, useContext } from "react";

/**
 * The two versions of the intro. They share the camera, the beats, the geometry and the music; a look only holds light
 * and colour. Pairs are [before sunrise, in full light].
 */
export interface Look {
  plates: { skyBefore: string; sky: string; far: string; mid: string; summit: string; forest: string };
  light: { far: [number, number]; mid: [number, number]; summit: [number, number]; contrast: [number, number]; forest: [number, number] };
  /** The sun's glow behind the summit. */
  glow: { background: string; rest: number; swell: number };
  mist: { back: [number, number]; front: [number, number]; filter?: string };
  /** The patch of sky the title stands on. */
  titleSky: string;
  vignette: { rgb: string; inner: [number, number]; edge: [number, number]; foot: number };
  rays: { near: string; middle: string; far: string; power: number };
  /** Foot and body of the W, and how solid it is while it rises and once it stands. */
  mark: { foot: string; body: string; opacity: [number, number] };
  title: string;
}

/** The first version: a burgundy night turning to first light, the W in cream. */
const dusk: Look = {
  plates: { skyBefore: "sky-dusk.jpg", sky: "sky-dawn.jpg", far: "range-far.webp", mid: "range-mid.webp", summit: "summit.webp", forest: "forest.webp" },
  light: { far: [0.4, 1], mid: [0.36, 0.94], summit: [0.74, 1], contrast: [1.12, 1], forest: [0.45, 0.8] },
  glow: { background: "radial-gradient(closest-side, rgba(249,226,184,0.5), rgba(226,160,112,0.2) 45%, rgba(162,97,74,0) 100%)", rest: 0.42, swell: 0.36 },
  mist: { back: [0.4, 0.6], front: [0.34, 0.62] },
  titleSky: "radial-gradient(50% 44% at 70% 43%, rgba(58,20,14,0.62), rgba(58,20,14,0.34) 55%, rgba(58,20,14,0) 100%)",
  vignette: { rgb: "26,8,6", inner: [40, 56], edge: [0.78, 0.6], foot: 0.62 },
  rays: { near: "#FBE3B8", middle: "#E9B88A", far: "#A2614A", power: 0.5 },
  mark: { foot: "#FFE9BF", body: "#F9EFD1", opacity: [0.72, 1] },
  title: "#F9EFD1",
};

/** The bright version: the key art in its own colours (this_year_background_theme.svg), the W in its maroon. */
const bright: Look = {
  plates: { skyBefore: "bright/sky-early.jpg", sky: "bright/sky.jpg", far: "bright/range-far.webp", mid: "bright/range-mid.webp", summit: "bright/summit.webp", forest: "bright/forest.webp" },
  light: { far: [0.92, 1], mid: [0.9, 1], summit: [0.94, 1.05], contrast: [1.04, 1], forest: [0.8, 1] },
  glow: { background: "radial-gradient(closest-side, rgba(255,244,214,0.95), rgba(255,226,170,0.45) 40%, rgba(255,214,150,0) 100%)", rest: 0.42, swell: 0.4 },
  mist: { back: [0.5, 0.6], front: [0.4, 0.5], filter: "brightness(1.12) saturate(0.45)" },
  titleSky: "radial-gradient(46% 42% at 70% 43%, rgba(255,247,232,0.5), rgba(255,247,232,0.26) 55%, rgba(255,247,232,0) 100%)",
  vignette: { rgb: "42,15,11", inner: [62, 66], edge: [0.24, 0.2], foot: 0.22 },
  rays: { near: "#FFF6DC", middle: "#FFE7B8", far: "#FFDDA6", power: 0.95 },
  mark: { foot: "#6E3022", body: "#62281E", opacity: [0.8, 0.93] },
  title: "#62281E",
};

export const LOOKS = { dusk, bright };
export type LookName = keyof typeof LOOKS;

export const LookContext = createContext<Look>(dusk);
export const useLook = () => useContext(LookContext);

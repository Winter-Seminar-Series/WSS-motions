import { useVideoConfig } from "remotion";

/** Instagram story and the Telegram channel post. Both are 1080 wide, so type sizes carry over. */
export const FORMATS = {
  Story: { width: 1080, height: 1920 },
  Post: { width: 1080, height: 1350 },
} as const;

export type FormatName = keyof typeof FORMATS;

export interface Frame {
  story: boolean;
  width: number;
  height: number;
  /** Side margin. */
  side: number;
  /** Top of the header lockup. */
  headerTop: number;
  /** Content area, clear of the header and footer and, on a story, of Instagram's own overlays. */
  top: number;
  bottom: number;
  /** Baseline of the footer row. */
  footer: number;
  /** Pick by format. */
  pick: <T>(story: T, post: T) => T;
}

export const useFrameLayout = (): Frame => {
  const { width, height } = useVideoConfig();
  const story = height / width > 1.5;
  // A story loses ~200px at the top (progress bar, profile) and ~280px at the bottom (reply bar) to the app.
  return story
    ? { story, width, height, side: 72, headerTop: 214, top: 340, bottom: 1580, footer: 1636, pick: (s) => s }
    : { story, width, height, side: 72, headerTop: 64, top: 180, bottom: 1240, footer: 1290, pick: (_s, p) => p };
};

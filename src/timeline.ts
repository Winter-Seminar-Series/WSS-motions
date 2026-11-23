/**
 * Scene timeline of a template, from the `scenes` of its JSON. music/compose.py mirrors these rules (frame
 * rounding, one cut per page) so every hit lands on a cut: keep the two in step.
 */
export interface SceneBase {
  type: string;
  duration?: number;
  pageDuration?: number;
  perPage?: number;
}

export interface Slot<S extends SceneBase> {
  scene: S;
  index: number;
  from: number;
  frames: number;
}

export interface Timeline<S extends SceneBase> {
  slots: Slot<S>[];
  total: number;
}

/** Speaker and panel pages take `pageCount(scene)` pages of `pageDuration`; other scenes take `duration`. */
export function buildTimeline<S extends SceneBase>(
  scenes: S[],
  fps: number,
  pageCount: (scene: S) => number = () => 1,
): Timeline<S> {
  let from = 0;
  const slots = scenes.map((scene, index) => {
    const frames =
      scene.type === "pages" || scene.type === "panels"
        ? pageCount(scene) * Math.round((scene.pageDuration ?? 3) * fps)
        : Math.round((scene.duration ?? 3) * fps);
    const slot = { scene, index, from, frames };
    from += frames;
    return slot;
  });
  return { slots, total: from };
}

/** Splits `items` into `pages` runs of near-equal length (7 over 3 pages → 3, 2, 2). */
export function paginate<T>(items: T[], perPage: number): T[][] {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const base = Math.floor(items.length / pages);
  const extra = items.length % pages;
  const out: T[][] = [];
  let i = 0;
  for (let p = 0; p < pages; p++) {
    const size = base + (p < extra ? 1 : 0);
    out.push(items.slice(i, i + size));
    i += size;
  }
  return out;
}

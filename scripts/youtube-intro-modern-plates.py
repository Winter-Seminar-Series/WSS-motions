#!/usr/bin/env python3
"""
The extra layers of the modern YouTube intros: the bright landscape plates as an engraving, maroon ink on cream paper,
the contour lines of the key art's own clouds, and the wood in the foreground carried on to both sides for the flight.

Every ink plate has the size and the outline of the bright plate it is made from, so the two lie exactly on each other
and a picture can be uncovered over its drawing.

    python scripts/youtube-intro-modern-plates.py   ->  public/youtube-intro/ink/*  and  bright/forest-wide.webp

The results are committed, so rendering needs none of this. Needs numpy, scipy (music/requirements.txt) and pillow.
"""
import os
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRIGHT = os.path.join(ROOT, "public", "youtube-intro", "bright")
OUT = os.path.join(ROOT, "public", "youtube-intro", "ink")
# Rise over run of the W's bars: the hatching leans like the letter.
LEAN = 126.1 / 253.3


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255


PAPER, MAROON, TERRACOTTA = rgb("#F9EFD1"), rgb("#62281E"), rgb("#A2614A")


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def read(name):
    a = np.asarray(Image.open(os.path.join(BRIGHT, name)).convert("RGBA"), np.float32) / 255
    return a[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32), a[..., 3]


def save(name, color, alpha=None):
    a = color if alpha is None else np.concatenate([color, alpha[..., None]], axis=-1)
    path = os.path.join(OUT, name)
    img = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    img.save(path, quality=92, method=4) if name.endswith("webp") else img.save(path, quality=95, subsampling=0)
    print(f"{name}: {img.size[0]}x{img.size[1]}, {os.path.getsize(path) // 1024} KB")


def engrave(source, name, ink, strength, sigma=1.5, pitch=9.0, tone=0.3):
    """Pen lines where the picture has edges, hatching where it lies in shadow, bare paper where there is snow."""
    l, alpha = read(source)
    fine, broad = gaussian_filter(l, sigma), gaussian_filter(l, sigma * 1.7)
    line = smooth(broad * 1.0 - fine, 0.004, 0.034)
    yy, xx = np.mgrid[0 : l.shape[0], 0 : l.shape[1]].astype(np.float32)
    across = (xx - yy * LEAN) / np.hypot(1, LEAN)
    wave = np.abs(((across / pitch) % 1) - 0.5) * 2  # 0 on a hatch line, 1 between two
    shade = np.clip((tone - gaussian_filter(l, 5)) / tone, 0, 1)
    width = shade * 0.62
    hatch = smooth(width + 0.12 - wave, 0, 0.24) * smooth(shade, 0.05, 0.3)
    gy, gx = np.gradient(gaussian_filter(alpha, 1.0))
    edge = smooth(np.hypot(gx, gy), 0.05, 0.2)  # the outline itself, but not where a plate melts away
    amount = np.clip(np.maximum(np.maximum(line * 0.95, hatch * 0.72), edge), 0, 1)[..., None] * strength
    save(name, PAPER + (ink - PAPER) * amount, alpha)


def isolines(field, levels, width):
    """Lines of equal height of a smooth field, all of the same width in pixels."""
    v = field * levels
    gy, gx = np.gradient(v)
    distance = np.abs(v - np.round(v)) / (np.hypot(gx, gy) + 1e-4)
    # Flat ground has no contour worth drawing.
    return smooth(width + 0.7 - distance, 0, 1.4) * smooth(np.hypot(gx, gy), 0.002, 0.008)


def sky():
    l, _ = read("sky.jpg")
    field = gaussian_filter(l - gaussian_filter(l, 160), 15)
    field = (field - field.min()) / (field.max() - field.min())
    thin, bold = isolines(field, 17, 0.75), isolines(field, 17 / 4, 1.2)
    amount = np.clip(thin * 0.4 + bold * 0.45, 0, 1)
    save("sky.jpg", PAPER + (TERRACOTTA - PAPER) * amount[..., None])
    save("contours.webp", np.ones(l.shape + (3,), np.float32) * rgb("#FFFAEC"), amount)


# How far the wood runs on past each side of its plate, and how far it overlaps to blend in, in plate pixels.
SIDE, JOIN = 1400, 150


def wide_forest():
    """The foreground wood, untouched in the middle. Outside it other trees of the same wood follow, never a mirror image,
    every column moved up or down so the treetops run along a line that rounds over and comes down again."""
    a = np.asarray(Image.open(os.path.join(BRIGHT, "forest.webp")).convert("RGBA"), np.float32) / 255
    H, W = a.shape[:2]
    top = gaussian_filter1d(np.argmax(a[..., 3] > 0.5, axis=0).astype(np.float32), 30)
    out = np.zeros((H, W + 2 * SIDE, 4), np.float32)
    out[:, SIDE : SIDE + W] = a
    n = SIDE + JOIN
    x = np.arange(n, dtype=np.float32)
    # Below the plate its trees turned over, so no column runs out where it is moved up.
    tall = np.concatenate([a, a[::-1]])
    for right in (True, False):
        src = np.arange(W - n, W) if right else np.arange(0, n)
        far = x if right else x[::-1]  # distance travelled outward from the join
        edge = top[-1] if right else top[0]
        slope = -0.32 if right else -0.26
        line = edge + slope * (far - JOIN) + 0.00034 * np.clip(far - JOIN, 0, None) ** 2
        shift = np.round(line - top[src]).astype(int)
        rows = np.arange(H)[:, None] - shift[None, :]
        piece = np.where((rows < 0)[..., None], 0, tall[np.clip(rows, 0, 2 * H - 1), src[None, :]])
        blend = smooth(far, 0, JOIN)[None, :, None]
        at = slice(SIDE + W - JOIN, SIDE + W + SIDE) if right else slice(0, n)
        under = out[:, at]
        alpha = under[..., 3:] * (1 - blend) + piece[..., 3:] * blend
        rgb_ = (under[..., :3] * under[..., 3:] * (1 - blend) + piece[..., :3] * piece[..., 3:] * blend) / np.maximum(alpha, 1e-3)
        out[:, at] = np.concatenate([rgb_, alpha], axis=-1)
    path = os.path.join(BRIGHT, "forest-wide.webp")
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=88, method=4)
    print(f"forest-wide.webp: {out.shape[1]}x{H}, {os.path.getsize(path) // 1024} KB")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with ThreadPoolExecutor(5) as pool:
        for job in [
            pool.submit(sky),
            pool.submit(wide_forest),
            pool.submit(engrave, "summit.webp", "summit.webp", MAROON, 1.0),
            pool.submit(engrave, "forest.webp", "forest.webp", MAROON, 0.95),
            pool.submit(engrave, "range-far.webp", "range-far.webp", TERRACOTTA, 0.6, 1.2, 8.0, 0.75),
            pool.submit(engrave, "range-mid.webp", "range-mid.webp", TERRACOTTA, 0.85, 1.2, 8.0, 0.55),
        ]:
            job.result()

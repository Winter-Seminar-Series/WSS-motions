#!/usr/bin/env python3
"""
The landscape plates of the YouTube intro, made from the 11th-edition key art (public/brand/sky.jpg, mountain.png).

The key art is a 3:4 portrait. For a 16:9 frame it is recomposed, never stretched: the sky is enlarged uniformly, the
summit keeps its proportions, and more ranges, cut from the same mountain at other sizes and turned around, stand
behind it to carry the horizon to both sides. Everything is regraded into the edition's palette: burgundy shadows,
terracotta and cream light, ice-blue snow.

    python scripts/youtube-intro-plates.py   ->  public/youtube-intro/*  and  src/youtube-intro/ridge.json

The results are committed, so rendering needs none of this. Needs numpy, scipy (music/requirements.txt) and pillow.
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, label, zoom

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRAND = os.path.join(ROOT, "public", "brand")
OUT = os.path.join(ROOT, "public", "youtube-intro")
rng = np.random.default_rng(11)

DEEP, MAROON, TERRACOTTA, CREAM, ICE = ("#2A0F0B", "#62281E", "#A2614A", "#F9EFD1", "#BBCCD9")


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255


def ramp(x, stops):
    """Colour ramp: stops are (position, hex or rgb)."""
    xs = [s[0] for s in stops]
    cs = np.array([rgb(s[1]) if isinstance(s[1], str) else s[1] for s in stops])
    return np.stack([np.interp(x, xs, cs[:, c]) for c in range(3)], axis=-1).astype(np.float32)


def lum(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def dither(a, amount=0.006):
    """Fine noise baked into the plate: it keeps long dark gradients from banding in 8-bit H.264."""
    n = rng.standard_normal(a.shape[:2] + (1,)).astype(np.float32)
    return a + n * amount


def save(name, a, alpha=None, quality=93):
    a = np.clip(dither(a), 0, 1)
    if alpha is not None:
        a = np.concatenate([a, np.clip(alpha, 0, 1)[..., None]], axis=-1)
    img = Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGBA" if alpha is not None else "RGB")
    path = os.path.join(OUT, name)
    img.save(path, quality=quality, method=5) if name.endswith("webp") else img.save(path, quality=95, subsampling=0)
    print(f"{name}: {img.size[0]}x{img.size[1]}, {os.path.getsize(path) // 1024} KB")


# ---------------------------------------------------------------------------------------------------------------
# Sky: the key art's clouds as light over a palette gradient, before and after sunrise
# ---------------------------------------------------------------------------------------------------------------
SKY = (2240, 1260)  # drawn at (-160, -90) of the 1920x1080 frame


def sky():
    src = Image.open(os.path.join(BRAND, "sky.jpg")).convert("RGB")
    w = src.width
    h = round(w * SKY[1] / SKY[0])
    crop = src.crop((0, 470, w, 470 + h)).resize(SKY, Image.LANCZOS)
    l = lum(np.asarray(crop, dtype=np.float32) / 255)
    detail = l - gaussian_filter(l, 90)
    detail = gaussian_filter(detail / (np.abs(detail).max() + 1e-6), 1.2)
    yy, xx = np.mgrid[0 : SKY[1], 0 : SKY[0]].astype(np.float32)
    x, y = xx - 160, yy - 90  # frame coordinates

    lit = np.clip(detail, 0, 1)[..., None]
    shade = np.clip(-detail, 0, 1)[..., None]

    dusk = ramp(y, [(0, "#1D0A08"), (300, "#2A0F0B"), (560, "#4E1E16"), (760, "#7A3D2D"), (940, "#A2614A")])
    dusk = dusk + lit * (ramp(y, [(0, "#4B2A28"), (500, "#7A4334"), (900, "#A2614A")])) * 0.42 - shade * 0.035
    save("sky-dusk.jpg", dusk)

    dawn = ramp(y, [(-90, "#2C100C"), (180, "#471A13"), (430, "#6A2D21"), (640, "#A2614A"), (800, "#D39A74"), (960, "#EBC79C")])
    # The sun stands behind the summit.
    d = np.hypot((x - 600) / 1.5, (y - 640))
    dawn = dawn + (rgb(CREAM) - dawn) * (np.exp(-((d / 250) ** 2)) * 0.3)[..., None]
    # Clouds away from the glow lift toward ice, near it toward cream.
    tint = ramp(y, [(0, "#8E7F86"), (260, "#C08D78"), (620, "#F2CFA4"), (900, CREAM)])
    # Quieter where the title stands.
    calm = 1 - 0.45 * np.exp(-(((x - 1330) / 420) ** 2 + ((y - 420) / 190) ** 2) ** 2)[..., None]
    lit, shade = lit * calm, shade * calm
    dawn = dawn + lit * tint * 0.5 - shade * np.array([0.16, 0.15, 0.13], dtype=np.float32)
    save("sky-dawn.jpg", dawn)


def bright_sky():
    """The key art's sky as it is. Its clouds are enlarged evenly; only the soft colour behind them, blue down to gold, is
    fitted to the wider frame."""
    src = np.asarray(Image.open(os.path.join(BRAND, "sky.jpg")).convert("RGB"), np.float32) / 255
    soft = np.stack([gaussian_filter(src[..., c], 70, mode="nearest") for c in range(3)], axis=-1)
    fit = lambda a: np.stack([np.asarray(Image.fromarray(a[..., c]).resize(SKY, Image.BICUBIC)) for c in range(3)], axis=-1)
    h = round(src.shape[1] * SKY[1] / SKY[0])
    clouds = fit((src - soft)[330 : 330 + h])
    colour = fit(soft[215:1230])
    day = np.clip(colour + clouds * 1.05, 0, 1) ** 0.94
    save("bright/sky.jpg", day)
    # The same sky a few minutes earlier: cooler and softer, never dark.
    early = day * np.array([0.86, 0.89, 0.95], np.float32)
    save("bright/sky-early.jpg", early + (rgb("#A9BCD6") - early) * 0.1)


# ---------------------------------------------------------------------------------------------------------------
# Mountains
# ---------------------------------------------------------------------------------------------------------------
def load_mountain():
    im = Image.open(os.path.join(BRAND, "mountain.png")).convert("RGBA")
    a = np.asarray(im, dtype=np.float32) / 255
    # Straight alpha: bleed the edge colour outward so enlarging does not pull black into the ridge.
    alpha = a[..., 3]
    weight = gaussian_filter(alpha, 2) + 1e-4
    bled = np.stack([gaussian_filter(a[..., c] * alpha, 2) / weight for c in range(3)], axis=-1)
    col = a[..., :3] * alpha[..., None] + bled * (1 - alpha[..., None])
    return col, alpha


def grade(col, haze=0.0, haze_color=MAROON, contrast=1.15, keep=0.4):
    """Split tone: burgundy shadows, terracotta forest, ice snow. `keep` holds on to the painting's own colour."""
    l = np.clip(lum(col), 0, 1)
    l = np.clip((l - 0.32) * contrast + 0.32, 0, 1)
    cool = smooth(col[..., 2] - col[..., 0], -0.02, 0.16)[..., None]  # snow and rock against foliage
    warm_map = ramp(l, [(0, "#150605"), (0.14, DEEP), (0.34, MAROON), (0.6, TERRACOTTA), (1, "#F0D2A6")])
    cool_map = ramp(l, [(0, "#150808"), (0.16, "#2B1517"), (0.36, "#5B4448"), (0.62, "#A3AEBB"), (0.8, ICE), (1, "#EEF1EE")])
    toned = warm_map * (1 - cool) + cool_map * cool
    grey = l[..., None]
    own = grey + (col - grey) * 0.75
    out = toned * (1 - keep) + own * keep * np.array([1.0, 0.86, 0.82], dtype=np.float32)
    return out + (rgb(haze_color) - out) * haze


def enlarge(a, k):
    return np.clip(zoom(a, (k, k) + (1,) * (a.ndim - 2), order=3), 0, 1)


def sharpen(a, sigma=1.6, amount=0.7):
    return np.clip(a + (a - np.stack([gaussian_filter(a[..., c], sigma) for c in range(3)], axis=-1)) * amount, 0, 1)


def natural(col, contrast=1.0, keep=None):
    """The bright version: the painting's own colours, its deepest shadows opened a little."""
    return np.clip(col, 0, 1) ** 0.92 * 0.98 + 0.012


# The middle of the mist that separates the foreground trees from the mountain, in art pixels.
MIST_LINE = [(0, 975), (100, 1010), (250, 1070), (400, 1096), (560, 1098), (700, 1070), (820, 1020), (950, 960), (1085, 918)]
HILL_TOP = 860


def hill_matte(col):
    """The wooded hills at the foot of the art, cut free along the mist. Returns the matte from row HILL_TOP down, and the
    height of every pixel below the mist line."""
    c = col[HILL_TOP:]
    H, W = c.shape[:2]
    line = np.interp(np.arange(W), *zip(*MIST_LINE))
    line = gaussian_filter1d(line, 20)[None, :] - HILL_TOP
    l = lum(c)
    sat = c.max(-1) - c.min(-1)
    clear = smooth(l - sat * 0.8, 0.12, 0.3)  # 1 where it is mist
    below = np.arange(H, dtype=np.float32)[:, None] - line
    a = (1 - clear) * smooth(below, 0, 14)
    a = np.maximum(a, smooth(below, 62, 120))
    # Only what grows out of the ground: loose specks of the matte go.
    parts, _ = label(a > 0.25)
    return a * (gaussian_filter((parts == parts[-1, 0]).astype(np.float32), 0.7) > 0.2), below


# How far the hero plate runs on past the right edge of the art, in art pixels.
EXTEND = 426
JOIN = 70  # and how far it overlaps the art, to blend in


def lower(a, by):
    """Every column moved down (or, negative, up) by its own whole number of pixels."""
    rows = np.arange(a.shape[0])[:, None] - np.round(by).astype(int)[None, :]
    out = a[np.clip(rows, 0, a.shape[0] - 1), np.arange(a.shape[1])[None, :]]
    return np.where((rows < 0).reshape(rows.shape + (1,) * (a.ndim - 2)), 0, out)


def summit(col, alpha, tone=grade, folder=""):
    """
    The hero mountain and its wooded valley, solid from edge to edge, at twice the art's resolution. The art stops while
    the ridge is still in the air, so it is carried on: rock from the mountain's own right flank under a ridge line that
    keeps falling, then mist, then other trees of the same wood under a crest that rounds over. Nothing is mirrored.
    """
    h, k = 1240, 2
    H, W = alpha.shape
    n = EXTEND + JOIN
    first = W - n  # both pieces come from the last n columns, set down again further right
    x = np.arange(n, dtype=np.float32)
    past = np.clip(x - JOIN, 0, None)
    blend = smooth(x, 0, JOIN - 10)[None, :]
    yy = np.arange(H, dtype=np.float32)[:, None]
    # Continues past the foot of the art, turned over: far under the frame, only there so no column runs out.
    piece = lambda a, down: lower(np.concatenate([a, a[::-1]])[:, first:], down)[:H]

    edge = lambda a: np.concatenate([a, np.repeat(a[:, -1:], EXTEND, axis=1)], axis=1)
    c, a = edge(col), edge(alpha)
    part = slice(W - JOIN, W + EXTEND)

    skyline = gaussian_filter1d(np.argmax(alpha > 0.5, axis=0).astype(np.float32), 9)
    fall = skyline[np.minimum(W - JOIN + np.arange(n), W - 12)] + 0.3 * past + 0.0007 * past * past
    down = fall - skyline[first:]
    rock, rock_a = piece(col, down), piece(alpha, down)

    line = lambda at: np.interp(at, *zip(*MIST_LINE))
    crest = line(W - JOIN + x) + 0.05 * past + 0.0011 * past * past
    mist = col[960:1010, 900:960].reshape(-1, 3)  # the valley's own mist: the paler half of a patch of it
    fog = mist[lum(mist) >= np.median(lum(mist))].mean(0)
    # The valley's mist thins out along the treeline, so the ridge above it stays as dark and crisp as the art's own.
    away = smooth(x, 10, 150)
    wisp = gaussian_filter1d(np.random.default_rng(11).standard_normal(n), 16)
    reach = 24 - 14 * away + 4 * wisp / np.abs(wisp).max()
    deep = (smooth(yy, crest[None, :] - reach[None, :], crest[None, :] + 8) * (0.75 - 0.6 * away)[None, :])[..., None]
    rock = rock + (fog - rock) * deep

    matte = np.zeros_like(alpha)
    matte[HILL_TOP:] = hill_matte(col)[0]
    down = crest - line(first + x)
    hill, hill_a = piece(col, down), piece(matte, down)

    # Rock first, blended into the art's own; then the art's hill back over it, blended into its new far side.
    own, own_hill = c[:, part].copy(), edge(matte)[:, part]
    own_hill = own_hill * (np.arange(n) < JOIN)[None, :]
    c[:, part] = own + (rock - own) * blend[..., None]
    a[:, part] = a[:, part] + (rock_a - a[:, part]) * blend
    keep = own_hill * (1 - blend)
    c[:, part] = c[:, part] + (own - c[:, part]) * keep[..., None]
    cover = hill_a * blend
    c[:, part] = c[:, part] + (hill - c[:, part]) * np.maximum(cover, 0)[..., None]
    a[:, part] = np.maximum(a[:, part], np.maximum(keep, cover))
    save(folder + "summit.webp", sharpen(enlarge(tone(c[:h]), k)), smooth(enlarge(a[:h], k), 0.18, 0.86))


def ranges(col, alpha, tone=grade, folder="", hazes=((0.66, "#B8765A"), (0.36, "#7E4030"))):
    """Two farther ranges: the same mountain, turned around and at other sizes, sinking into the haze."""

    fade = 1 - smooth(np.arange(1010), 850, 1005)[:, None]  # every copy melts away before its own cut

    def layer(name, size, items, haze, color, foot, ground):
        canvas = np.zeros((size[1], size[0], 3), np.float32)
        cover = np.zeros((size[1], size[0]), np.float32)
        for x, y, s, flip in items:  # summit position in the plate, size, mirrored
            c, al = tone(col[:1010], contrast=1.05, keep=0.25), alpha[:1010].copy()
            ends = smooth(np.arange(1086), 0, 260) * (1 - smooth(np.arange(1086), 800, 1080))  # no upright sides in the haze
            al = al * ends[None, :] * fade
            if flip:
                c, al = c[:, ::-1], al[:, ::-1]
            c = np.asarray(Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).resize((int(1086 * s), int(1010 * s)), Image.LANCZOS), np.float32) / 255
            al = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).resize((int(1086 * s), int(1010 * s)), Image.LANCZOS), np.float32) / 255
            px = int(x - (546 if flip else 540) * s)
            py = int(y - 544 * s)
            x0, y0, x1, y1 = max(0, px), max(0, py), min(size[0], px + c.shape[1]), min(size[1], py + c.shape[0])
            cs, als = c[y0 - py : y1 - py, x0 - px : x1 - px], al[y0 - py : y1 - py, x0 - px : x1 - px]
            canvas[y0:y1, x0:x1] = canvas[y0:y1, x0:x1] * (1 - als[..., None]) + cs * als[..., None]
            cover[y0:y1, x0:x1] = cover[y0:y1, x0:x1] * (1 - als) + als
        yy = np.arange(size[1], dtype=np.float32)[:, None]
        # Haze deepens toward the valley.
        hz = np.clip(haze + (1 - haze) * smooth(yy, foot - 260, foot) * 0.8, 0, 1)[..., None]
        out = canvas / np.maximum(cover, 1e-3)[..., None]
        out = out + (rgb(color) - out) * hz
        if ground:  # the valley floor: haze, down past the bottom of the frame
            floor = smooth(yy, foot - 230, foot - 90)
            total = cover + floor * (1 - cover)  # the ranges stand in front of it and melt into it
            mixed = out * cover[..., None] + rgb(color) * (floor * (1 - cover))[..., None]
            save(name, mixed / np.maximum(total, 1e-3)[..., None], total)
        else:
            save(name, out, cover * (1 - smooth(yy, foot - 90, foot)))

    # Plates are 2400 wide, drawn from x = -240; summit positions below are plate pixels.
    layer(folder + "range-far.webp", (2400, 860), [(120, 300, 0.5, True), (420, 330, 0.42, False), (1130, 330, 0.4, True), (1690, 330, 0.42, True), (2010, 262, 0.5, True), (1420, 290, 0.5, False), (2330, 300, 0.52, False)], *hazes[0], 600, True)
    layer(folder + "range-mid.webp", (2400, 620), [(150, 250, 0.62, False), (2260, 215, 0.74, False), (1700, 300, 0.62, True)], *hazes[1], 600, False)


def forest(col, alpha, tone=grade, folder="", light=0.5, crown=0.16):
    """The same hills, larger and nearer: a V of trees that frames the bottom of the shot."""
    k = 2
    c = col[HILL_TOP:]
    l = lum(c)
    a, below = hill_matte(col)
    a[: 1125 - HILL_TOP, 262:362] = 0  # the lone pine whose foot is out of frame
    toned = tone(c, contrast=0.9, keep=0.12) * light
    lift = np.clip(1 - below / 260, 0, 1)[..., None] * smooth(l, 0.2, 0.7)[..., None]
    toned = toned + lift * rgb(TERRACOTTA) * crown  # a last trace of light on the crowns nearest the mist
    save(folder + "forest.webp", sharpen(enlarge(toned, k)), enlarge(a, k), quality=90)


# ---------------------------------------------------------------------------------------------------------------
# Mist: tileable fractal noise, stretched along the valley
# ---------------------------------------------------------------------------------------------------------------
def mist():
    W, H = 2048, 420
    out = np.zeros((H, W))
    fy = np.fft.fftfreq(H)[:, None] * H
    fx = np.fft.fftfreq(W)[None, :] * W
    r = np.hypot(fx / 5.5, fy / 1.6) + 1e-3
    spec = np.fft.fft2(rng.standard_normal((H, W))) / r ** 1.55 * (r > 0.5)
    out = np.real(np.fft.ifft2(spec))
    out = (out - out.mean()) / out.std()
    a = smooth(out, -0.9, 2.1)
    y = np.linspace(0, 1, H)[:, None]
    a = a * smooth(y, 0, 0.45) * (1 - smooth(y, 0.62, 1.0))
    save("mist.webp", np.ones((H, W, 3), np.float32) * ramp(np.full((H, W), 0.5), [(0, "#E9C9A8"), (1, "#E9C9A8")]), a * 0.9, quality=86)


def ridge(alpha):
    """The skyline of the hero mountain in art pixels, so light can travel on the real rock."""
    top = np.argmax(alpha > 0.5, axis=0).astype(np.float64)
    xs = np.arange(len(top))
    s = gaussian_filter1d(top, 0.7)
    peak = int(np.argmin(top))
    pick = [int(x) for x in range(40, 1080, 3) if abs(x - peak) > 2] + [peak]
    pts = [[x, round(float(top[x] if x == peak else s[x]), 1)] for x in sorted(pick)]
    path = os.path.join(ROOT, "src", "youtube-intro", "ridge.json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"peak": [peak, float(top[peak])], "points": pts}, f, separators=(",", ":"))
        f.write("\n")
    print("ridge.json: peak", peak, top[peak], len(pts), "points")


if __name__ == "__main__":
    os.makedirs(os.path.join(OUT, "bright"), exist_ok=True)
    col, alpha = load_mountain()
    ridge(alpha)
    only = sys.argv[1:]
    jobs = {"sky": sky, "summit": lambda: summit(col, alpha), "ranges": lambda: ranges(col, alpha), "forest": lambda: forest(col, alpha), "mist": mist,
            "bright-sky": bright_sky,
            "bright-summit": lambda: summit(col, alpha, natural, "bright/"),
            "bright-ranges": lambda: ranges(col, alpha, natural, "bright/", ((0.56, "#CDBFC8"), (0.3, "#A7A9B8"))),
            "bright-forest": lambda: forest(col, alpha, natural, "bright/", 0.92, 0)}
    with ThreadPoolExecutor(4) as pool:
        for f in [pool.submit(fn) for n, fn in jobs.items() if not only or n in only]:
            f.result()

#!/usr/bin/env python3
"""
Original soundtracks for the WSS templates, synthesized from scratch: no samples, no voices, nothing to license.

Each score reads its template's JSON (and, for the speakers template, the speaker list) and rebuilds the same scene
timeline as src/timeline.ts, so risers end on cuts, impacts land on reveals and the drums stop for the closing
scene. Re-run after changing durations, scenes or the number of speakers.

    python3 music/compose.py all | speakers | poster | discount | poster-reveal | poster-story   ->  public/music/<name>.wav
    python3 music/compose.py featured                  ->  public/music/speaker-<slug>.wav for every featured speaker
                                                           in data/sources.json with a `music` style ({style, bpm})

The Speaker template has its own score and engine in music/speaker.py.

Four characters over one engine:
    speakers  warm four-on-the-floor drive, G major (vi-IV-I-V)
    poster    bright and bouncy, A major, the drop on the prize reveal
    discount  bright and bouncy, D major, the drop as the code types in
    poster-reveal  cinematic, B minor, a hit as the title lands
    poster-story   the discount groove (bright, D major) under the registration story, drops on WSS, the speakers, the prize and the title
"""
import json
import math
import os
import sys
from urllib.request import Request, urlopen

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000

SCORES = {
    "speakers": {
        "config": "data/templates/speakers.json",
        "style": "drive",
        # Em7 – Cmaj7 – G/D – D, one chord per bar
        "chords": [[52, 55, 59, 62], [48, 55, 59, 64], [50, 55, 59, 62], [50, 54, 57, 62]],
        "roots": [40, 36, 43, 38],
        "energy": {"intro": 0.3, "pages": 0.9, "panels": 0.75, "institutions": 1.0, "outro": 0.3},
        "impacts": ["pages", "outro"],
        "motif": [0, 2, 3, 2, 1, 2],
    },
    "poster": {
        "config": "data/templates/poster.json",
        "style": "bright",
        # A – E – F#m – D
        "chords": [[49, 52, 57, 61], [52, 56, 59, 64], [54, 57, 61, 66], [50, 54, 57, 62]],
        "roots": [45, 40, 42, 38],
        "energy": {"intro": 0.35, "footage": 0.55, "audience": 0.8, "prizes": 1.0, "judging": 0.8, "dates": 0.85, "cta": 0.3},
        "impacts": ["footage", "prizes", "cta"],
        "motif": [0, 1, 2, 3, 2, 1],
    },
    "discount": {
        "config": "data/templates/discount.json",
        "style": "bright",
        # D – A – Bm – G
        "chords": [[50, 54, 57, 62], [49, 52, 57, 61], [50, 54, 59, 62], [50, 55, 59, 62]],
        "roots": [38, 33, 35, 43],
        "energy": {"intro": 0.4, "offer": 1.0, "details": 0.85, "cta": 0.3},
        "impacts": ["offer", "cta"],
        "motif": [0, 2, 1, 3, 2, 1],
    },
    "poster-story": {
        "config": "data/templates/poster-story.json",
        "style": "bright",
        # D – A – Bm – G and the bouncy groove of the discount-code promo; the drop as WSS is introduced, again on the
        # prize and on the poster's title, home on the finished poster
        "chords": [[50, 54, 57, 62], [49, 52, 57, 61], [50, 54, 59, 62], [50, 55, 59, 62]],
        "roots": [38, 33, 35, 43],
        "energy": {"intro": 0.4, "about": 0.85, "program": 0.85, "speakers": 0.9, "prize": 1.0, "details": 0.9, "title": 0.95, "offer": 1.0, "outro": 0.3},
        "impacts": ["about", "speakers", "prize", "title", "outro"],
        "motif": [0, 2, 1, 3, 2, 1],
    },
    "poster-reveal": {
        "config": "data/templates/poster-reveal.json",
        "style": "cinematic",
        # Bm – G – D – A
        "chords": [[47, 50, 54, 59], [43, 50, 55, 59], [50, 54, 57, 62], [45, 49, 52, 57]],
        "roots": [35, 31, 38, 33],
        "energy": {"intro": 0.25, "title": 0.7, "offer": 0.95, "outro": 0.3},
        "impacts": ["title", "outro"],
        "motif": [0, 1, 2, 3, 2, 0],
    },
}


# ---------------------------------------------------------------------------------------------------------------
# Timeline: mirrors src/timeline.ts (Math.round on frames, one cut per page)
# ---------------------------------------------------------------------------------------------------------------
def js_round(x):
    return math.floor(x + 0.5)


def timeline(score):
    cfg = json.load(open(os.path.join(ROOT, score["config"]), encoding="utf-8"))
    for sc in cfg["scenes"]:  # a featured speaker's own scene lengths
        if sc["type"] in score.get("durations", {}):
            sc["duration"] = score["durations"][sc["type"]]
    fps = cfg["video"]["fps"]
    cuts, t = [], 0.0
    for s in cfg["scenes"]:
        if s["type"] in ("pages", "panels"):
            with open(os.path.join(ROOT, "data/sources.json"), encoding="utf-8") as source_file:
                sources = json.load(source_file)
            api = os.environ.get("WSS_API", sources["apiBase"]).rstrip("/")
            endpoint = "seminar" if s["type"] == "pages" else "round-table"
            request = Request(f"{api}/{endpoint}/{sources['speakers']['eventId']}/", headers={"Accept": "application/json", "User-Agent": "WSS-Motion/1.0"})
            with urlopen(request, timeout=30) as response:
                sessions = json.load(response)
            field = "speaker" if s["type"] == "pages" else "speakers"
            if not isinstance(sessions, list) or any(not isinstance(item, dict) or field not in item for item in sessions):
                raise ValueError("Invalid session response from WSS API")
            if s["type"] == "pages" and not sessions:
                raise ValueError("Empty seminar response from WSS API")
            groups = [sessions] if s["type"] == "pages" else [item["speakers"] for item in sessions]
            per = js_round(s.get("pageDuration", 3) * fps) / fps
            page = 0
            for group in groups or [[]]:
                pages = 1 if s["type"] == "panels" else max(1, math.ceil(len(group) / s.get("perPage", 3)))
                for p in range(pages):
                    cuts.append({"type": s["type"], "page": page, "start": t, "end": t + per, "count": len(group) if s["type"] == "panels" else per_page_count(len(group), s.get("perPage", 3), p)})
                    t += per
                    page += 1
            continue
        d = js_round(s.get("duration", 3) * fps) / fps
        cuts.append({"type": s["type"], "start": t, "end": t + d})
        t += d
    return cfg, cuts, t


def per_page_count(n, per_page, page):
    """Same split as paginate() in src/timeline.ts."""
    pages = max(1, math.ceil(n / per_page))
    return n // pages + (1 if page < n % pages else 0)


# ---------------------------------------------------------------------------------------------------------------
# DSP helpers
# ---------------------------------------------------------------------------------------------------------------
rng = np.random.default_rng(11)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def axis(dur):
    return np.arange(max(1, int(dur * SR))) / SR


def lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR / 2.2), "low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, "high", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, SR / 2.2)], "band", fs=SR, output="sos"), x)


def adsr(n, a=0.005, r=0.05):
    t = np.arange(n) / SR
    total = n / SR
    e = np.minimum(1.0, t / max(a, 1e-4))
    e *= np.clip((total - t) / max(r, 1e-4), 0, 1)
    return e


def norm(x):
    p = np.max(np.abs(x))
    return x / p if p > 0 else x


def saw(f, dur, max_hz=8000, phase=None):
    t = axis(dur)
    out = np.zeros_like(t)
    k_max = int(min(max_hz, SR / 2.3) // f)
    ph = rng.uniform(0, 2 * np.pi) if phase is None else phase
    for k in range(1, max(2, k_max + 1)):
        out += np.sin(2 * np.pi * f * k * t + ph * k) / k
    return out


# ---------------------------------------------------------------------------------------------------------------
# Instruments (each returns a mono signal peaking near 1)
# ---------------------------------------------------------------------------------------------------------------
def felt_piano(m, dur=2.4, vel=0.7):
    f = hz(m)
    t = axis(dur)
    out = np.zeros_like(t)
    inharm = 0.0003
    for k in range(1, 11):
        fk = k * f * math.sqrt(1 + inharm * k * k)
        if fk > 7000:
            break
        amp = (vel ** (0.4 * k)) / k ** 1.25
        out += amp * np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) * np.exp(-t * (0.6 + 0.55 * k) * (0.6 + f / 900))
    body = 0.55 * np.exp(-t * 5.5) + 0.45 * np.exp(-t * 0.8)
    hammer = lp(rng.standard_normal(len(t)), 1800) * np.exp(-t * 90) * 0.05
    sig = lp(out * body + hammer, 1800 + 2600 * vel) * adsr(len(t), 0.003, 0.25)
    return norm(sig)


def pad(notes, dur, bright=1500):
    out = np.zeros(int(dur * SR))
    for n in notes:
        for cents in (-9, 0, 8):
            out += saw(hz(n) * 2 ** (cents / 1200), dur, max_hz=bright * 1.8)[: len(out)]
    out = lp(lp(out, bright), bright * 1.3)
    t = axis(dur)[: len(out)]
    out *= 1 + 0.06 * np.sin(2 * np.pi * 0.35 * t + rng.uniform(0, 6))  # slow breath
    return norm(out) * adsr(len(out), 0.7, 0.9)


def pluck(m, dur=0.45, bright=5200):
    f = hz(m)
    t = axis(dur)
    out = np.zeros_like(t)
    for k in range(1, 18):
        if f * k > bright:
            break
        out += np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (7 + 2.6 * k))
    return norm(out * adsr(len(t), 0.002, 0.08))


def bell(m, dur=2.2):
    f = hz(m)
    t = axis(dur)
    index = 2.4 * np.exp(-t * 3.5)
    sig = np.sin(2 * np.pi * f * t + index * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t * 2.0)
    sig += 0.25 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 3.5)
    return norm(sig * adsr(len(t), 0.002, 0.3))


def sub_bass(m, dur):
    f = hz(m)
    t = axis(dur)
    s = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * lp(saw(f, dur, 900), 420)[: len(t)]
    s = np.tanh(1.6 * s)
    return norm(s * adsr(len(t), 0.006, 0.05))


def kick(punch=1.0):
    t = axis(0.5)
    f = 46 + 120 * np.exp(-t * 30)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (6.5 / punch))
    click = lp(rng.standard_normal(len(t)), 5000) * np.exp(-t * 400) * 0.35
    return norm(np.tanh(1.4 * (body + click)))


def clap():
    t = axis(0.35)
    noise = bp(rng.standard_normal(len(t)), 900, 4200)
    e = 0.7 * np.exp(-t * 16)
    for off in (0.0, 0.011, 0.022):
        e += np.exp(-np.maximum(t - off, 0) * 150) * (t >= off)
    return norm(noise * e)


def snare():
    t = axis(0.45)
    tone = np.sin(2 * np.pi * (185 + 40 * np.exp(-t * 40)) * t) * np.exp(-t * 18)
    noise = bp(rng.standard_normal(len(t)), 1200, 7500) * np.exp(-t * 11)
    return norm(0.6 * tone + noise)


def hat(open_=False):
    t = axis(0.32 if open_ else 0.07)
    return norm(hp(rng.standard_normal(len(t)), 7500, 3) * np.exp(-t * (11 if open_ else 75)))


def shaker():
    t = axis(0.09)
    return norm(bp(rng.standard_normal(len(t)), 5000, 12000) * np.sin(np.pi * np.clip(t / 0.09, 0, 1)) ** 2)


def tom(m=45):
    t = axis(0.6)
    f = hz(m) * (1 + 0.6 * np.exp(-t * 18))
    return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) + 0.15 * lp(rng.standard_normal(len(t)), 2000) * np.exp(-t * 40))


def riser(dur):
    """Filtered noise sweeping up plus a rising tone, ending exactly at its end."""
    n = int(dur * SR)
    noise = rng.standard_normal(n)
    chunks = 48
    out = np.zeros(n)
    for c in range(chunks):
        a, b = c * n // chunks, (c + 1) * n // chunks
        p = c / chunks
        centre = 400 * (16 ** p)
        out[a:b] = bp(noise[max(0, a - 2000) : b], centre * 0.7, centre * 1.5)[-(b - a) :]
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * np.cumsum(220 * (4 ** (t / dur))) / SR) * 0.25
    env = (t / dur) ** 2.2
    return norm((out + tone) * env)


def whoosh(dur=0.7):
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    chunks = 24
    for c in range(chunks):
        a, b = c * n // chunks, (c + 1) * n // chunks
        centre = 3500 * (0.18 ** (c / chunks))
        out[a:b] = bp(noise[max(0, a - 1500) : b], centre * 0.6, centre * 1.6)[-(b - a) :]
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2.5
    return norm(out * env)


def impact():
    t = axis(2.6)
    f = 58 * np.exp(-t * 0.9) + 30
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    crack = lp(rng.standard_normal(len(t)), 1400) * np.exp(-t * 9)
    air = hp(rng.standard_normal(len(t)), 3000) * np.exp(-t * 4) * 0.25
    return norm(np.tanh(1.3 * boom) + 0.45 * crack + air)


# ---------------------------------------------------------------------------------------------------------------
# Mixer
# ---------------------------------------------------------------------------------------------------------------
class Mix:
    def __init__(self, total):
        self.n = int(total * SR) + 1
        self.buses = {name: np.zeros((2, self.n)) for name in ("drums", "bass", "pad", "keys", "fx")}
        self.send = np.zeros((2, self.n))
        self.kicks = []

    def add(self, bus, sig, at, gain=1.0, pan=0.0, send=0.0):
        i = int(round(at * SR))
        if i >= self.n or i + len(sig) <= 0:
            return
        if i < 0:
            sig, i = sig[-i:], 0
        sig = sig[: self.n - i] * gain
        l, r = math.sqrt(0.5 * (1 - pan)), math.sqrt(0.5 * (1 + pan))
        self.buses[bus][0, i : i + len(sig)] += sig * l
        self.buses[bus][1, i : i + len(sig)] += sig * r
        if send:
            self.send[0, i : i + len(sig)] += sig * l * send
            self.send[1, i : i + len(sig)] += sig * r * send

    def render(self):
        # Sidechain: pad and bass breathe with the kick.
        duck = np.ones(self.n)
        t = np.arange(int(0.32 * SR)) / SR
        shape = 1 - 0.55 * np.exp(-t / 0.09)
        for k in self.kicks:
            i = int(k * SR)
            seg = shape[: max(0, self.n - i)]
            duck[i : i + len(seg)] = np.minimum(duck[i : i + len(seg)], seg)
        for bus in ("pad", "bass"):
            self.buses[bus] *= duck

        reverb = self.reverb(self.send)
        out = sum(self.buses.values()) + reverb * 0.55
        out = np.stack([hp(out[0], 28), hp(out[1], 28)])
        return master(out)

    @staticmethod
    def reverb(x, decay=2.6):
        n = int(decay * SR)
        t = np.arange(n) / SR
        irs = []
        for ch in range(2):
            ir = rng.standard_normal(n) * np.exp(-t * 6.9 / decay)
            ir = lp(ir, 5200) * np.minimum(1, t / 0.02)
            ir[: int(0.018 * SR)] = 0  # pre-delay
            irs.append(ir / np.sqrt(np.sum(ir ** 2)))
        wet = np.stack([fftconvolve(x[0], irs[0])[: x.shape[1]], fftconvolve(x[1], irs[1])[: x.shape[1]]])
        return np.stack([hp(wet[0], 180), hp(wet[1], 180)])


def lufs(x):
    """Integrated loudness (ITU-R BS.1770, gated), enough to land on a target."""
    def k_weight(ch):
        shelf = sosfilt(butter(1, 1500, "high", fs=SR, output="sos"), ch)
        return hp(ch + shelf * 0.58, 38)

    w = np.stack([k_weight(c) for c in x])
    block, hop = int(0.4 * SR), int(0.1 * SR)
    powers = np.array([np.mean(w[:, i : i + block] ** 2, axis=1).sum() for i in range(0, w.shape[1] - block, hop)])
    loud = -0.691 + 10 * np.log10(powers + 1e-12)
    gated = powers[loud > -70]
    rel = -0.691 + 10 * np.log10(gated.mean() + 1e-12) - 10
    gated = powers[(loud > -70) & (loud > rel)]
    return -0.691 + 10 * np.log10(gated.mean() + 1e-12)


def master(x, target=-15.0, ceiling_db=-1.0):
    # Gentle glue: slow RMS compression above a threshold.
    mono = np.abs(x).max(axis=0)
    rms = np.sqrt(uniform_filter1d(mono ** 2, int(0.05 * SR)) + 1e-12)
    thresh = 0.35
    gain = np.where(rms > thresh, (thresh / rms) ** (1 - 1 / 2.2), 1.0)
    x = x * uniform_filter1d(gain, int(0.03 * SR))
    x = x * 10 ** ((target - lufs(x)) / 20)
    # Look-ahead peak limiter.
    ceiling = 10 ** (ceiling_db / 20)
    look = int(0.005 * SR)
    peak = maximum_filter1d(np.abs(x).max(axis=0), size=2 * look + 1)
    g = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    # Smooth the gain curve, then never let a sample through above the ceiling.
    g = np.minimum(uniform_filter1d(g, look), ceiling / np.maximum(np.abs(x).max(axis=0), 1e-9))
    return x * g


# ---------------------------------------------------------------------------------------------------------------
# Arrangement
# ---------------------------------------------------------------------------------------------------------------
def compose(name):
    score = SCORES[name]
    cfg, cuts, total = timeline(score)
    bpm = score.get("bpm", cfg["video"]["bpm"])
    beat = 60 / bpm
    bar = beat * 4
    style = score["style"]
    chords, roots = score["chords"], score["roots"]
    mix = Mix(total)

    def cut_at(t):
        for c in cuts:
            if c["start"] <= t < c["end"]:
                return c
        return cuts[-1]

    def energy(t):
        return score["energy"].get(cut_at(t)["type"], 0.6)

    chord_of = lambda t: int(t // bar) % len(chords)
    final = cuts[-1]["start"]

    # --- Pads, one chord per bar, brighter with energy -----------------------------------------------------------
    t = 0.0
    while t < total:
        e = energy(t + 0.01)
        dur = min(bar + 1.2, total - t + 0.05)
        brightness = (900 if style == "cinematic" else 1100) + 2600 * e
        # Two independently phased layers, hard-ish left and right: a wide pad that still sums to mono cleanly.
        for side in (-0.7, 0.7):
            mix.add("pad", pad(chords[chord_of(t)], dur, brightness), t, gain=0.12 if t < final else 0.14, pan=side, send=0.35)
        if style == "cinematic" or e > 0.7:  # an octave-up layer for air
            mix.add("pad", pad([n + 12 for n in chords[chord_of(t)][1:]], dur, brightness * 1.2), t, gain=0.05, pan=0.4, send=0.5)
        t += bar

    # --- Keys: felt-piano arpeggio, motif in the opening and the closing --------------------------------------------
    step = beat / 2 if style != "cinematic" else beat
    k = 0
    t = 0.0
    while t < total - 0.3:
        c = chord_of(t)
        e = energy(t)
        notes = chords[c]
        idx = [0, 1, 2, 3, 2, 1, 3, 2][k % 8]
        m = notes[idx % len(notes)] + 12 + (12 if (k % 16) >= 12 and e > 0.6 else 0)
        vel = (0.5 + 0.3 * (k % 4 == 0)) * (0.7 + 0.3 * e) * rng.uniform(0.9, 1.05)
        if t >= final:
            vel *= 0.8
        jitter = rng.uniform(-0.004, 0.006)
        mix.add("keys", felt_piano(m, 2.2, vel), t + jitter, gain=0.22 * (0.8 + 0.3 * e), pan=-0.25 if k % 2 else 0.25, send=0.4)
        t += step
        k += 1

    def motif(at, octave=24, gain=0.3, span=None):
        notes = chords[chord_of(at)]
        for j, deg in enumerate(score["motif"]):
            when = at + j * beat * (0.5 if style == "bright" else 0.75)
            if span and when > at + span:
                break
            mix.add("keys", felt_piano(notes[deg] + octave, 3.0, 0.75), when, gain=gain, send=0.55)
            mix.add("fx", bell(notes[deg] + octave + 12, 2.0), when, gain=0.05, send=0.7)

    motif(beat * 1.5, span=cuts[0]["end"] - beat * 2)
    motif(final + beat, gain=0.32, span=total - final - beat * 2)

    # --- Bass and drums -------------------------------------------------------------------------------------------
    K, CL, SN, HC, HO, SH, TOM = kick(), clap(), snare(), hat(), hat(True), shaker(), tom()
    t = 0.0
    eighth = beat / 2
    i = 0
    while t < final - 0.01:
        e = energy(t)
        pos = i % 8  # eighth within the bar
        c = chord_of(t)
        root = roots[c]
        if style == "drive":
            if e >= 0.55 and pos % 2 == 0:
                mix.add("drums", K, t, gain=0.8)
                mix.kicks.append(t)
            if e >= 0.7 and pos in (2, 6):
                mix.add("drums", CL, t, gain=0.3, pan=-0.05, send=0.25)
            if e >= 0.45 and pos % 2 == 1:
                mix.add("drums", HC, t, gain=0.1, pan=0.3)
            if e >= 0.9:
                mix.add("drums", SH, t + eighth / 2, gain=0.05, pan=-0.35)
            if e >= 0.5 and pos % 2 == 1:
                mix.add("bass", sub_bass(root, eighth * 0.9), t, gain=0.4)
            if e >= 0.8 and pos == 0:
                mix.add("bass", sub_bass(root, eighth * 0.9), t, gain=0.3)
        elif style == "cinematic":
            if e >= 0.55 and pos in (0, 5):
                mix.add("drums", K, t, gain=0.85)
                mix.kicks.append(t)
            if e >= 0.6 and pos == 4:
                mix.add("drums", SN, t, gain=0.32, send=0.4)
                mix.add("drums", CL, t, gain=0.12, send=0.3)
            if e >= 0.8 and pos % 2 == 1:
                mix.add("drums", HC, t, gain=0.08, pan=0.3)
            if e >= 0.9:
                mix.add("drums", SH, t, gain=0.04, pan=-0.3)
            if e >= 0.5 and pos == 0:
                mix.add("bass", sub_bass(root, bar * 0.48), t, gain=0.42)
            if e >= 0.5 and pos == 4:
                mix.add("bass", sub_bass(root, bar * 0.24), t, gain=0.32)
            if e >= 0.5 and pos == 6:
                mix.add("bass", sub_bass(root + 12, bar * 0.2), t, gain=0.2)
        else:  # bright
            if e >= 0.55 and pos % 2 == 0:
                mix.add("drums", K, t, gain=0.8)
                mix.kicks.append(t)
            if e >= 0.65 and pos in (2, 6):
                mix.add("drums", CL, t, gain=0.32, send=0.25)
            if e >= 0.5:
                mix.add("drums", SH, t, gain=0.05, pan=-0.3)
                mix.add("drums", SH, t + eighth / 2, gain=0.035, pan=-0.3)
            if e >= 0.85 and pos % 2 == 1:
                mix.add("drums", HO, t, gain=0.07, pan=0.3)
            elif e >= 0.45 and pos % 2 == 1:
                mix.add("drums", HC, t, gain=0.1, pan=0.3)
            if e >= 0.5 and pos in (0, 3, 6):
                mix.add("bass", sub_bass(root, eighth * 1.4), t, gain=0.42)
            # Plucky ping-pong sixteenths on top.
            if e >= 0.5:
                for s16 in (0, 1):
                    n = chords[c][[0, 2, 1, 3][(2 * i + s16) % 4]] + 24
                    mix.add("fx", pluck(n), t + s16 * eighth / 2, gain=0.08 * (0.7 + 0.3 * e), pan=0.45 if s16 else -0.45, send=0.35)
                    mix.add("fx", pluck(n), t + s16 * eighth / 2 + beat * 0.75, gain=0.025, pan=-0.45 if s16 else 0.45, send=0.4)
        t += eighth
        i += 1

    # --- Transitions: riser into every impact, a whoosh on every cut, an impact where it matters ----------------------
    impacts = set()
    for c in cuts[1:]:
        if c["type"] in score["impacts"] and c["type"] not in impacts:
            impacts.add(c["type"])
            length = min(bar, c["start"] - 0.2)
            mix.add("fx", riser(length), c["start"] - length, gain=0.22, send=0.3)
            mix.add("fx", impact(), c["start"], gain=0.75 if c["start"] >= final else 0.6, send=0.5)
            if style == "cinematic":
                for j, m in enumerate((50, 47, 43)):
                    mix.add("drums", tom(m), c["start"] - beat + j * beat / 3, gain=0.28, send=0.3)
        else:
            mix.add("fx", whoosh(0.7), c["start"] - 0.4, gain=0.14, pan=rng.uniform(-0.3, 0.3), send=0.3)

    # --- Accents: a soft bell as each element lands -------------------------------------------------------------------
    for c in cuts:
        notes = chords[chord_of(c["start"])]
        if c["type"] == "pages":
            for j in range(c["count"]):
                at = c["start"] + (2 + j * 5 + 6) / cfg["video"]["fps"]
                mix.add("fx", bell(notes[(j + c["page"]) % len(notes)] + 24, 1.4), at, gain=0.06, pan=(-0.4, 0, 0.4)[j % 3], send=0.6)
        elif c["start"] > 0:
            mix.add("fx", bell(notes[0] + 24, 2.0), c["start"] + 0.25, gain=0.07, send=0.6)

    # --- Ending: tonic held to the last frame -------------------------------------------------------------------------
    end_len = total - final
    tonic = chords[0]
    mix.add("pad", pad(tonic, end_len + 0.05, 1600), final, gain=0.16, send=0.5)
    mix.add("bass", sub_bass(roots[0], min(end_len, 2.5)) * np.exp(-axis(min(end_len, 2.5)) * 1.2), final, gain=0.4)
    for j, n in enumerate(tonic + [tonic[0] + 12]):
        mix.add("keys", felt_piano(n + 12, end_len, 0.6), final + 1.6 + j * 0.06, gain=0.18, send=0.5)

    out = mix.render()
    fade = int(0.5 * SR)
    out[:, -fade:] *= np.linspace(1, 0, fade) ** 1.5
    path = os.path.join(ROOT, "public", "music", f"{name}.wav")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wavfile.write(path, SR, (np.clip(out.T, -1, 1) * 32767).astype(np.int16))
    print(f"{name}: {total:.2f}s, {len(cuts)} cuts, {lufs(out):.1f} LUFS, peak {20 * np.log10(np.abs(out).max()):.1f} dBFS -> {os.path.relpath(path, ROOT)}")


def featured_scores():
    """Featured speakers with a `music` style: the Speakers chords and groove over their own Speaker timeline."""
    import re
    import unicodedata
    sources = json.load(open(os.path.join(ROOT, "data", "sources.json"), encoding="utf-8"))
    names = []
    for pick in sources.get("featured", []):
        music = pick.get("music")
        if not music:
            continue
        slug = re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", pick["name"]).encode("ascii", "ignore").decode().lower()))
        name = f"speaker-{slug}"
        SCORES[name] = {
            **SCORES["speakers"],
            "config": "data/templates/speaker.json",
            "style": music.get("style", "drive"),
            "bpm": music.get("bpm", 120),
            "durations": pick.get("durations") or {},
            # Full drive (kick, clap, hats, offbeat bass) from the reveal hit; shaker and downbeat bass on the talk.
            "energy": {"intro": 0.35, "reveal": 0.85, "career": 0.85, "about": 0.8, "talk": 1.0, "cta": 0.3},
            "impacts": ["reveal", "talk", "cta"],
        }
        names.append(name)
    return names


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    featured = featured_scores()
    names = [n for n in SCORES if n not in featured] + featured if which == "all" else featured if which == "featured" else [which]
    for name in names:
        compose(name)

#!/usr/bin/env python3
"""
Original soundtrack for the Speaker template, synthesized from scratch: no samples, no voices, nothing to license.

Kept apart from music/compose.py (Speakers and Poster) so the two can change without touching each other. It reads
data/templates/speaker.json and rebuilds the same scene timeline as src/timeline.ts, so chords change on the cuts,
risers end on them and the drums stop for the closing scene. Re-run after changing durations or scenes.

    python3 music/speaker.py   ->  public/music/speaker.wav, plus public/music/speaker-<slug>.wav for every featured
                                   speaker in data/sources.json with their own `durations`

With `durations`, a retimed scene shorter than its progression still ends on the progression's last chord (the dominant into the next cut),
and an energy step past a short scene's end moves to its last bar, so a shorter timeline keeps the same shape.
VARIANTS adjusts the score for one speaker (energy, progressions) without touching anyone else's soundtrack.

Editorial pulse in B minor, resolving to D major on "Register now":
    intro    pads and the felt-piano motif
    reveal   a riser and hit on the cut, then the full groove (kick, snare, hats, sixteenth pluck arpeggio), a bell as
             the name rises
    career   the same groove lifted: a snare fill and a softer riser and hit into the cut, brighter pads and plucks,
             keys an octave up; F#7 in the last bar into About
    about    the same bed under the read-along, driving eighth-note bass in the last two bars, F#7 into the talk
    talk     half-time groove, four-on-the-floor from bar 4, A major into the close
    cta      drums out, D major held to the last frame
"""
import json
import math
import os
import re
import unicodedata

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000

# (voicing, bass root) pairs, in B minor / D major.
BM9 = ([50, 54, 57, 61], 35)     # Bm9    D F# A C# over B
GMAJ7 = ([50, 54, 55, 59], 43)   # Gmaj7  D F# G B
DMAJ = ([50, 54, 57, 62], 38)    # D      D F# A D
AADD9 = ([49, 52, 57, 59], 33)   # Aadd9  C# E A B
EM7 = ([50, 52, 55, 59], 40)     # Em7    D E G B
FS7 = ([49, 52, 54, 58], 42)     # F#7    C# E F# A#

SCORE = {
    "config": "data/templates/speaker.json",
    # Each scene restarts its own progression on its first frame, one chord per bar, so harmony moves on the cuts.
    # Scenes that end mid-bar cut the last chord short: career's F#7 is a one-beat dominant into About's Bm9, and
    # About closes on a full bar of F#7 that resolves into the talk.
    "sections": {
        "intro": [BM9, GMAJ7],
        "reveal": [GMAJ7, DMAJ],
        "career": [EM7, FS7],
        "about": [BM9, GMAJ7, EM7, AADD9, BM9, GMAJ7, DMAJ, AADD9, BM9, GMAJ7, EM7, FS7],
        "talk": [BM9, GMAJ7, DMAJ, EM7, AADD9],
        "cta": [DMAJ, GMAJ7, DMAJ],
    },
    # The closing chord, held to the last frame.
    "end": DMAJ,
    # A number, or [[bar within the scene, value], ...] for an arc inside one scene.
    "energy": {
        "intro": 0.25,
        # Reveal and Career are one 4-bar passage: the full groove (kick, snare, hats, pluck arpeggio, held bass roots)
        # from the reveal hit on, G -> D -> Em7 -> F#7. Career lifts it (see "lifts"), staying below the 0.75
        # driving-bass gate; About carries on, and its last bar switches to driving eighths into the talk.
        "reveal": 0.62,
        "career": 0.72,
        "about": [[0, 0.62], [10, 0.8]],
        "talk": [[0, 0.82], [3, 1.0]],
        "cta": 0.3,
    },
    "impacts": ["reveal", "talk", "cta"],
    # Scenes that step up the groove without a new texture: a one-beat snare fill into the cut, keys an octave up.
    "lifts": ["career"],
    # [scene, bar]: a riser, snare roll and hit inside a scene. None: the talk is too short for a breakdown.
    "drops": [],
    "motif": [2, 3, 1, 0, 1, 2],
}

# Per-speaker score changes, merged over SCORE (only for speakers with their own durations), e.g.
# {"some-speaker": {"energy": {"talk": 0.9}, "sections": {"talk": [BM9, GMAJ7, DMAJ]}}}.
VARIANTS = {}


# ---------------------------------------------------------------------------------------------------------------
# Timeline: mirrors src/timeline.ts (Math.round on frames)
# ---------------------------------------------------------------------------------------------------------------
def js_round(x):
    return math.floor(x + 0.5)


def timeline(score, durations=None):
    cfg = json.load(open(os.path.join(ROOT, score["config"]), encoding="utf-8"))
    fps = cfg["video"]["fps"]
    cuts, t = [], 0.0
    for s in cfg[score.get("scenes", "scenes")]:  # music/roundtable.py scores its "overall" and "individual" lists
        d = js_round((durations or {}).get(s["type"], s.get("duration", 3)) * fps) / fps
        cuts.append({"type": s["type"], "start": t, "end": t + d})
        t += d
    return cfg, cuts, t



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
def compose(score=SCORE, name="speaker", durations=None):
    cfg, cuts, total = timeline(score, durations)
    fps = cfg["video"]["fps"]
    beat = 60 / cfg["video"]["bpm"]
    bar = beat * 4
    eighth = beat / 2
    sections = score["sections"]
    mix = Mix(total)

    def cut_at(t):
        for c in cuts:
            if c["start"] <= t < c["end"]:
                return c
        return cuts[-1]

    def into_scene(t):
        """Seconds since the cut that is on screen at t."""
        return t - cut_at(t)["start"]

    def energy(t):
        spec = score["energy"].get(cut_at(t)["type"], 0.6)
        if not isinstance(spec, list):
            return spec
        c = cut_at(t)
        last = math.ceil((c["end"] - c["start"]) / bar - 1e-6) - 1
        spec = [(min(b, last), v) for b, v in spec]
        at = into_scene(t) / bar + 1e-6
        return [v for b, v in spec if at >= b][-1] if at >= spec[0][0] else spec[0][1]

    def chord_at(t):
        """(voicing, bass root) sounding at t; each scene's progression restarts on its cut."""
        c = cut_at(t)
        prog = sections[c["type"]]
        k = int(into_scene(t) / bar + 1e-6)
        if durations and c["type"] in durations and k == math.ceil((c["end"] - c["start"]) / bar - 1e-6) - 1 and k < len(prog) - 1:
            return prog[-1]
        return prog[k % len(prog)]

    changes = [c["start"] + k * bar for c in cuts for k in range(math.ceil((c["end"] - c["start"]) / bar - 1e-6))]
    final = cuts[-1]["start"]

    # --- Pads, one chord per bar from each cut, brighter with energy ----------------------------------------------
    for j, t in enumerate(changes):
        e = energy(t + 0.01)
        nxt = changes[j + 1] if j + 1 < len(changes) else total
        dur = min(nxt - t + 1.2, total - t + 0.05)
        notes = chord_at(t + 0.01)[0]
        brightness = 900 + 2600 * e
        # Two independently phased layers, hard-ish left and right: a wide pad that still sums to mono cleanly.
        for side in (-0.7, 0.7):
            mix.add("pad", pad(notes, dur, brightness), t, gain=0.12 if t < final else 0.14, pan=side, send=0.35)
        mix.add("pad", pad([n + 12 for n in notes[1:]], dur, brightness * 1.2), t, gain=0.05, pan=0.4, send=0.5)  # air

    # --- Keys: felt-piano arpeggio, motif in the opening and the closing --------------------------------------------
    k = 0
    t = 0.0
    while t < total - 0.3:
        e = energy(t)
        notes = chord_at(t)[0]
        step = beat / 2 if 0.5 <= e < 0.9 else beat  # quarters when sparse or when the plucks carry the sixteenths
        idx = [0, 1, 2, 3, 2, 1, 3, 2][k % 8]
        lift = cut_at(t)["type"] in score.get("lifts", [])
        m = notes[idx % len(notes)] + (24 if lift else 12) + (12 if (k % 16) >= 12 and e > 0.6 and not lift else 0)
        vel = (0.5 + 0.3 * (k % 4 == 0)) * (0.7 + 0.3 * e) * rng.uniform(0.9, 1.05)
        if t >= final:
            vel *= 0.8
        jitter = rng.uniform(-0.004, 0.006)
        mix.add("keys", felt_piano(m, 2.2, vel), t + jitter, gain=0.22 * (0.8 + 0.3 * e), pan=-0.25 if k % 2 else 0.25, send=0.4)
        t += step
        k += 1

    def motif(at, octave=24, gain=0.3, span=None):
        notes = chord_at(at)[0]
        for j, deg in enumerate(score["motif"]):
            when = at + j * beat * 0.75
            if span and when > at + span:
                break
            mix.add("keys", felt_piano(notes[deg] + octave, 3.0, 0.75), when, gain=gain, send=0.55)
            mix.add("fx", bell(notes[deg] + octave + 12, 2.0), when, gain=0.05, send=0.7)

    motif(beat * 1.5, span=cuts[0]["end"] - beat * 2)
    motif(final + beat, gain=0.32, span=total - final - beat * 2)

    # --- Bass and drums -------------------------------------------------------------------------------------------
    # Every instrument is built once up front (tom included, though unused) so the random sequence, and therefore
    # the output, stays the same from run to run.
    K, CL, SN, HC, HO, SH, _TOM = kick(), clap(), snare(), hat(), hat(True), shaker(), tom()
    # Stepped from each cut, not from 0: cuts sit on whole frames, a few ms off the global eighth grid, and a global
    # grid would give the scene's first downbeat (kick and bass root) to the scene before.
    grid = [(c["start"] + i * eighth, i) for c in cuts if c["start"] < final for i in range(math.ceil((c["end"] - c["start"]) / eighth - 1e-6))]
    for t, i in grid:
        if t >= final - 0.01:
            break
        e = energy(t)
        pos = i % 8  # eighth within the bar, counted from the cut
        notes_now, root = chord_at(t)
        four = e >= 0.9  # four-on-the-floor at the peak, a syncopated half-time below it
        if e >= 0.55 and (pos % 2 == 0 if four else pos in (0, 3)):
            mix.add("drums", K, t, gain=0.82)
            mix.kicks.append(t)
        if e >= 0.6 and (pos in (2, 6) if four else pos == 4):
            mix.add("drums", SN, t, gain=0.24 if four else 0.3, send=0.35)
            mix.add("drums", CL, t, gain=0.18 if four else 0.1, pan=-0.05, send=0.25)
        if four and pos % 2 == 1:
            mix.add("drums", HO, t, gain=0.06, pan=0.3)
        elif e >= 0.6 and pos % 2 == 1:
            mix.add("drums", HC, t, gain=0.09, pan=0.3)
        if four:
            mix.add("drums", SH, t, gain=0.045, pan=-0.35)
            mix.add("drums", SH, t + eighth / 2, gain=0.03, pan=-0.35)
        if e >= 0.75:  # driving eighths, octave pops on the and-of-2 and the and-of-4
            mix.add("bass", sub_bass(root + (12 if pos in (3, 7) else 0), eighth * 0.85), t, gain=0.36 if pos % 2 == 0 else 0.3)
        elif e >= 0.45 and pos == 0:  # one held root per bar, never past the cut
            mix.add("bass", sub_bass(root, max(0.1, min(bar * 0.9, cut_at(t)["end"] - t - 0.05))), t, gain=0.4)
        if e >= 0.6:  # ping-pong sixteenth arpeggio
            for s16 in (0, 1):
                n = notes_now[[0, 2, 3, 1][(2 * pos + s16) % 4]] + 24
                mix.add("fx", pluck(n, bright=3200 + 2600 * e), t + s16 * eighth / 2, gain=0.065 * (0.6 + 0.4 * e), pan=0.4 if s16 else -0.4, send=0.4)

    # --- Transitions: riser and hit into every cut (softer into and out of Career), drops inside scenes ----------------
    def roll(at, beats=2):
        """Sixteenth snares building into `at`."""
        n = int(beats * 4)
        for j in range(n):
            mix.add("drums", SN, at - (n - j) * beat / 4, gain=0.04 + 0.2 * (j / n) ** 2, pan=(-0.2, 0.2)[j % 2], send=0.3)

    impacts = set()
    for c in cuts[1:]:
        big = c["type"] in score["impacts"] and c["type"] not in impacts
        impacts.add(c["type"])
        # Every cut gets the same transition: a riser sweeping up into the cut and a hit on it. Impacts are the big
        # ones (full hit, snare roll); the cuts into and out of Career use the same sounds at a lower level.
        length = min(bar, c["start"] - 0.2)
        mix.add("fx", riser(length), c["start"] - length, gain=0.22 if big else 0.16, send=0.3)
        mix.add("fx", impact(), c["start"], gain=(0.75 if c["start"] >= final else 0.6) if big else 0.35, send=0.5)
        if big and c["start"] < final or c["type"] in score.get("lifts", []):
            roll(c["start"], beats=1)

    for kind, at_bar in score.get("drops", []):
        for c in cuts:
            if c["type"] == kind:
                at = c["start"] + at_bar * bar
                mix.add("fx", riser(bar), at - bar, gain=0.2, send=0.3)
                mix.add("fx", impact(), at, gain=0.45, send=0.5)
                roll(at)

    # --- Accents: a soft bell as each scene lands ---------------------------------------------------------------------
    for c in cuts:
        notes = chord_at(c["start"] + 0.01)[0]
        if c["type"] == "reveal":  # the speaker's name rises at frame 20
            mix.add("fx", bell(notes[2] + 24, 2.4), c["start"] + 20 / fps, gain=0.08, send=0.6)
        if c["start"] > 0:
            mix.add("fx", bell(notes[0] + 24, 2.0), c["start"] + 0.25, gain=0.07, send=0.6)

    # --- Ending: the closing chord held to the last frame -------------------------------------------------------------
    end_len = total - final
    tonic, end_root = score["end"]
    mix.add("pad", pad(tonic, end_len + 0.05, 1600), final, gain=0.16, send=0.5)
    mix.add("bass", sub_bass(end_root, min(end_len, 2.5)) * np.exp(-axis(min(end_len, 2.5)) * 1.2), final, gain=0.4)
    for j, n in enumerate(tonic + [tonic[0] + 12]):
        mix.add("keys", felt_piano(n + 12, end_len, 0.6), final + 1.6 + j * 0.06, gain=0.18, send=0.5)

    out = mix.render()
    fade = int(0.5 * SR)
    out[:, -fade:] *= np.linspace(1, 0, fade) ** 1.5
    path = os.path.join(ROOT, "public", "music", f"{name}.wav")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wavfile.write(path, SR, (np.clip(out.T, -1, 1) * 32767).astype(np.int16))
    print(f"{name}: {total:.2f}s, {len(cuts)} cuts, {lufs(out):.1f} LUFS, peak {20 * np.log10(np.abs(out).max()):.1f} dBFS -> {os.path.relpath(path, ROOT)}")


if __name__ == "__main__":
    compose()
    sources = json.load(open(os.path.join(ROOT, "data", "sources.json"), encoding="utf-8"))
    for pick in sources.get("featured", []):
        if pick.get("durations") and not pick.get("music"):  # a `music` style is scored by music/compose.py
            slug = re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", pick["name"]).encode("ascii", "ignore").decode().lower()))
            v = VARIANTS.get(slug, {})
            score = {**SCORE, **{k: {**SCORE[k], **v.get(k, {})} for k in ("energy", "sections")}}
            compose(score=score, name=f"speaker-{slug}", durations=pick["durations"])

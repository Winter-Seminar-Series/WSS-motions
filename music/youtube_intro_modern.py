#!/usr/bin/env python3
"""
The soundtracks of the three modern YouTube intros, synthesized from scratch with the engine of compose.py: no samples,
nothing to license.

They play the hits of data/templates/youtube-intro-modern.json, the file the pictures are cut to. At 120 bpm a beat is
exactly 15 frames; hits that fall on an eighth, half a frame off the grid, are played on the true eighth. All three share
the motif of the first intro (A D F# E, landing on D) under the strokes of the W, so they sound like one family.

    python music/youtube_intro_modern.py [contour slices flight]   ->  public/music/youtube-intro-<version>.wav
"""
import json
import os
import sys

import numpy as np
from scipy.io import wavfile

import compose as c
from compose import ROOT, SR, Mix, axis, bell, bp, clap, felt_piano, hat, hp, hz, impact, kick, lp, master, norm, pad, pluck, saw, shaker, sub_bass, tom
from youtube_intro import breath_in, chord, ice, n, strike, swell

TARGET_LUFS = -17.0
CEILING_DB = -2.0

with open(os.path.join(ROOT, "data/templates/youtube-intro-modern.json"), encoding="utf-8") as f:
    CFG = json.load(f)
FPS = CFG["video"]["fps"]
BEAT = 60 / CFG["bpm"]
TOTAL = CFG["video"]["durationInFrames"] / FPS
MOTIF = ["A5", "D5", "F#5", "E5"]


def at(frame):
    """Seconds of a hit; one within half a frame of an eighth is played on the eighth."""
    eighth = round(frame / FPS / (BEAT / 2)) * BEAT / 2
    return eighth if abs(eighth - frame / FPS) <= 0.51 / FPS else frame / FPS


# ---------------------------------------------------------------------------------------------------------------
# Instruments
# ---------------------------------------------------------------------------------------------------------------
# Slices and Flight are scored with these. Contour, and the first intro, use the tuned instruments of youtube_intro.py.
def bed(notes, length, bright, attack, release):
    """A pad with its own long fade in and out."""
    s = pad(notes, length, bright)
    return s * swell(length, attack, release)[: len(s)]


def glint(m, length=1.4):
    """A small piece of ice: three glassy partials, no attack to speak of."""
    t = axis(length)
    s = sum(a * np.sin(2 * np.pi * hz(m) * r * t + p) * np.exp(-t * d) for r, a, d, p in ((1, 1, 4.2, 0), (2.76, 0.34, 7, 1), (5.4, 0.1, 12, 2)))
    return norm(s * np.minimum(1, t / 0.006))


def reverse_swell(notes, length):
    """The arrival heard backwards: a struck chord with its hall, reversed, so it grows into the lock."""
    s = sum(felt_piano(m, length, 0.8)[: int(length * SR)] for m in notes)
    air = hp(c.rng.standard_normal(len(s)), 2600) * np.exp(-axis(length)[: len(s)] * 2.6) * 0.16
    s = lp(norm(s) + air, 5200)[::-1]
    return norm(s * np.linspace(0, 1, len(s)) ** 1.7)


def landing():
    """The lock: weight without a crack. A low D settling, felt more than heard."""
    t = axis(2.4)
    f = hz(n("D2")) * (1 + 0.35 * np.exp(-t * 22))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.3)
    over = 0.3 * np.sin(2 * np.pi * np.cumsum(2 * f) / SR) * np.exp(-t * 3.4)
    felt = lp(c.rng.standard_normal(len(t)), 420) * np.exp(-t * 16) * 0.5
    return norm((body + over + felt) * np.minimum(1, t / 0.008))


def pass_by(before=0.35, after=0.4, low=300, high=5200):
    """Air rushing past: it brightens up to the moment itself, `before` seconds in, and falls away darker."""
    size = int((before + after) * SR)
    t = np.arange(size) / SR - before
    near = np.where(t < 0, np.exp(t / (before * 0.3)), np.exp(-t / (after * 0.26)))
    noise = c.rng.standard_normal(size)
    out = bp(noise, low, low * 3) * near ** 0.7 + 0.8 * bp(noise, 900, high) * near ** 1.6
    return norm(out * np.minimum(1, (np.arange(size) / SR) / 0.02) * np.clip((after - t) / 0.05, 0, 1))


def climb(length, low=300, high=7000, tone_level=0.25):
    """A riser of noise and tone that stops dead at its end."""
    t = axis(length)
    p = t / length
    noise = c.rng.standard_normal(len(t))
    out = np.zeros(len(t))
    for lo, hi, a, b in ((low, 900, 0, 0.6), (900, 2600, 0.25, 0.85), (2600, high, 0.55, 1.2)):
        out += bp(noise, lo, hi) * np.clip((p - a) / (b - a), 0, 1) ** 1.5
    tone = np.sin(2 * np.pi * np.cumsum(hz(n("D4")) * 2 ** (p ** 2 * 2)) / SR) * p ** 2 * tone_level
    return norm((out + tone) * np.clip((length - t) / 0.012, 0, 1))


def stab(notes, length=0.5, bright=4200):
    """A short, wide chord."""
    s = sum(saw(hz(m) * 2 ** (d / 1200), length, bright * 1.4) for m in notes for d in (-11, 0, 12))
    t = axis(length)
    return norm(lp(s[: len(t)], bright) * np.minimum(1, t / 0.003) * np.exp(-t * 6.5) * np.clip((length - t) / 0.04, 0, 1))


def snip():
    """A blade through paper: two tiny clicks and a breath."""
    t = axis(0.16)
    noise = hp(c.rng.standard_normal(len(t)), 3200)
    return norm(noise * (np.exp(-t * 120) + 0.7 * np.exp(-np.maximum(t - 0.026, 0) * 60) * (t >= 0.026)))


def tuned_kick(m, punch=1.0):
    """The kick of compose.py, settling on a note of the harmony."""
    t = axis(0.5)
    f = hz(m) + 120 * np.exp(-t * 42)
    click = lp(c.rng.standard_normal(len(t)), 5000) * np.exp(-t * 400) * 0.35
    return norm(np.tanh(1.4 * (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (6.5 / punch)) + click)) * np.clip((0.5 - t) / 0.05, 0, 1))


def wood(m):
    """A small bar of wood, tuned as a marimba is: its overtone two octaves up."""
    t = axis(0.2)
    f = hz(m)
    return norm((np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 40)) * np.exp(-t * 26) * np.minimum(1, t / 0.0015) * np.clip((0.2 - t) / 0.02, 0, 1))


def knock(m):
    """A small wooden tick with a pitch."""
    t = axis(0.22)
    f = hz(m)
    return norm((np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 40)) * np.exp(-t * 26) * np.minimum(1, t / 0.0015))


def slab():
    """Something heavy sliding home and stopping: a low thud with an edge."""
    t = axis(0.4)
    f = 92 * np.exp(-t * 14) + 52
    return norm(np.tanh(1.6 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t * 11) + bp(c.rng.standard_normal(len(t)), 1100, 5200) * np.exp(-t * 70) * 0.6)


def pen(length):
    """A nib on paper: thin noise, a stroke to every quarter of the beat."""
    t = axis(length)
    strokes = 0.35 + 0.65 * np.abs(np.cos(np.pi * t / (BEAT / 4))) ** 0.6
    return norm(bp(c.rng.standard_normal(len(t)), 2600, 6800) * strokes * np.clip(t / 0.08, 0, 1) * np.clip((length - t) / 0.1, 0, 1))


# ---------------------------------------------------------------------------------------------------------------
# Shared passages
# ---------------------------------------------------------------------------------------------------------------
def beat(mix, frame, gain=0.5, punch=1.0):
    mix.add("drums", kick(punch), at(frame), gain=gain)
    mix.kicks.append(at(frame))


def motif(mix, frames, gain=0.2):
    for i, (frame, name) in enumerate(zip(frames, MOTIF)):
        pan = -0.35 + 0.22 * i
        mix.add("keys", felt_piano(n(name), 2.0, 0.75), at(frame), gain=gain, pan=pan, send=0.4)
        mix.add("keys", pluck(n(name), 0.5), at(frame), gain=gain * 0.6, pan=-pan, send=0.35)


def home(mix, lock, title, weight=1.0):
    """The lock: one D major chord with a floor under it. Then a rising note for every line of the title."""
    t = at(lock)
    ring = TOTAL - t
    mix.add("fx", impact(), t, gain=0.34 * weight, send=0.2)
    beat(mix, lock, 0.6 * weight, 1.3)
    mix.add("bass", landing(), t, gain=0.4, send=0.05)
    mix.add("pad", bed([n("D3"), n("A3"), n("E4"), n("F#4")], ring, 2600, 0.03, ring * 0.55), t, gain=0.3, pan=-0.3, send=0.45)
    mix.add("pad", bed([n("D2"), n("A2"), n("D4"), n("A4")], ring, 1900, 0.03, ring * 0.55), t, gain=0.27, pan=0.3, send=0.35)
    for name, gain, pan in (("D4", 0.16, -0.2), ("A4", 0.15, 0.2), ("D5", 0.15, -0.1), ("A5", 0.17, 0.05)):
        mix.add("keys", felt_piano(n(name), ring, 0.8), t, gain=gain, pan=pan, send=0.45)
    mix.add("keys", bell(n("D6"), ring), t, gain=0.05, pan=0.2, send=0.6)
    for i, (frame, name) in enumerate(zip(title[1:], ("F#5", "A5", "B5", "D6"))):
        mix.add("keys", pluck(n(name), 0.7), at(frame), gain=0.24 - 0.012 * i, pan=0.25 + 0.1 * i, send=0.5)
        mix.add("keys", glint(n(name) + 12), at(frame), gain=0.05, pan=0.4 + 0.1 * i, send=0.7)
        mix.add("drums", shaker(), at(frame), gain=0.08, pan=0.4)
    # Eleven light ticks: the eleven strokes under the title.
    for i in range(11):
        mix.add("keys", knock(n("D6") + (12 if i == 10 else 0)), at(title[4]) + i * 1.5 / FPS, gain=0.03 + (0.03 if i == 10 else 0), pan=0.25 + 0.03 * i, send=0.3)


def finish(mix):
    duck = np.ones(mix.n)
    t = np.arange(int(0.3 * SR)) / SR
    shape = 1 - 0.5 * np.exp(-t / 0.085)
    for k in mix.kicks:
        i = int(k * SR)
        m = min(len(shape), mix.n - i)
        duck[i : i + m] = np.minimum(duck[i : i + m], shape[:m])
    for bus in ("pad", "bass"):
        mix.buses[bus] *= duck
    out = sum(mix.buses.values()) + mix.reverb(mix.send) * 0.5
    out = np.stack([hp(ch, 30) for ch in out])
    out = master(out, target=TARGET_LUFS, ceiling_db=CEILING_DB)
    t = np.arange(out.shape[1]) / SR
    # Silent at both ends, so the file can be butted against anything.
    return (out * np.clip(t / 0.004, 0, 1) * np.clip((TOTAL - 0.02 - t) / 1.1, 0, 1) ** 1.3)[:, : int(TOTAL * SR)]


# ---------------------------------------------------------------------------------------------------------------
# The three tracks
# ---------------------------------------------------------------------------------------------------------------
def contour():
    """Pen and wood, all of it on one straight pulse. Eleven rising ticks up the ridge: three on the half beats, then eight
    on the quarters, a breath, and the groove. A band of colour on every half beat; the W on the beats, as in the first
    intro. Bm for the ascent, then D/F#, G, A, and D at the lock. Only tuned instruments."""
    s = CFG["contour"]
    mix = Mix(TOTAL)
    grid = lambda frame: round(frame / FPS / (BEAT / 4)) * BEAT / 4
    summit, lock = grid(s["summit"]), grid(s["lock"])
    ticks = [grid(frame) for frame in s["ticks"]]
    mix.add("fx", pen(summit), 0, gain=0.06, pan=-0.35, send=0.12)
    mix.add("pad", chord(("B2", "F#3", "B3", "D4"), summit + 0.06, 1100, 0.4), 0, gain=0.18, pan=0.1, send=0.25)
    for i in range(4):
        mix.add("bass", strike(n("B1"), 0.45, 8, 0.4), i * BEAT, gain=0.2 + 0.03 * i, send=0.03)
    for i, (t, name) in enumerate(zip(ticks, ("B3", "D4", "F#4", "B4", "D5", "F#4", "B4", "D5", "F#5", "A5", "B5"))):
        p = i / 10
        mix.add("keys", wood(n(name) + 12), t, gain=0.15 + 0.06 * p, pan=-0.6 + 0.45 * p, send=0.2)
        mix.add("keys", pluck(n(name), 0.3), t, gain=0.2 + 0.08 * p, pan=-0.5 + 0.4 * p, send=0.25)
    mix.add("keys", ice(n("B5"), 0.8), ticks[10], gain=0.08, send=0.4)
    mix.add("fx", climb(BEAT, tone_level=0), summit - BEAT, gain=0.07, send=0.15)

    # Every band is cut, then rushes in from its own side of the picture.
    side = [0.45, -0.5, 0.7, -0.1, -0.75, 0.2, -0.3, 0.9]
    for i, frame in enumerate(s["bands"]):
        t = grid(frame)
        mix.add("fx", pass_by(0.1, 0.2, 500), t - 0.1, gain=0.1, pan=side[i], send=0.12)
        mix.add("drums", snip(), t, gain=0.12, pan=side[i] * 0.7, send=0.08)
    for i in range(4):
        t = summit + i * BEAT
        mix.add("drums", tuned_kick(n(("F#1", "F#1", "G1", "A1")[i])), t, gain=0.5 if i else 0.6)
        mix.kicks.append(t)
        if i % 2:
            mix.add("drums", clap(), t, gain=0.14, send=0.15)
    for i in range(16):
        mix.add("drums", hat(i % 4 == 2), summit + i * BEAT / 4, gain=(0.055, 0.025, 0.045, 0.025)[i % 4], pan=0.3)
    for start, beats, root, notes in ((0, 2, "F#2", ("F#3", "A3", "D4")), (2, 1, "G2", ("G3", "B3", "D4")), (3, 1, "A2", ("A3", "C#4", "E4"))):
        t = summit + start * BEAT
        mix.add("pad", chord(notes, beats * BEAT + 0.06, 2300, 0.03, 0.08), t, gain=0.24, pan=-0.2, send=0.25)
        for k in range(beats * 2):
            mix.add("bass", sub_bass(n(root), BEAT * 0.4), t + k * BEAT / 2, gain=0.28)
    mix.add("fx", strike(n("D2"), 1.2, 4, 0.8), summit, gain=0.2, send=0.12)

    times = [grid(frame) for frame in s["strokes"]] + [lock]
    for i, name in enumerate(MOTIF):
        t, pan = times[i], -0.3 + 0.2 * i
        mix.add("keys", felt_piano(n(name), times[i + 1] - t + 0.12, 0.78), t, gain=0.26, pan=pan, send=0.3)
        mix.add("keys", pluck(n(name), 0.4), t, gain=0.15, pan=-pan, send=0.25)
    mix.add("fx", climb(2 * BEAT, tone_level=0), lock - 2 * BEAT, gain=0.09, send=0.15)
    mix.add("fx", breath_in(("A3", "A4"), BEAT), lock - BEAT, gain=0.2, send=0.15)

    # Home: D major and nothing else, then a rising note on each half beat for every line of the title.
    ring = TOTAL - lock
    mix.add("drums", tuned_kick(n("D1"), 1.2), lock, gain=0.55)
    mix.kicks.append(lock)
    mix.add("bass", strike(n("D2"), ring, 1.9, 0.6), lock, gain=0.42, send=0.08)
    mix.add("pad", chord(("D3", "A3", "D4", "F#4"), ring, 2600, 0.03, ring * 0.55), lock, gain=0.3, pan=-0.3, send=0.35)
    mix.add("pad", chord(("D2", "A2", "D3", "A3"), ring, 1900, 0.03, ring * 0.55), lock, gain=0.26, pan=0.3, send=0.3)
    for name, gain, pan in (("D5", 0.26, 0.0), ("D4", 0.16, -0.2), ("A4", 0.15, 0.2), ("F#4", 0.12, -0.1)):
        mix.add("keys", felt_piano(n(name), ring, 0.8), lock, gain=gain, pan=pan, send=0.35)
    mix.add("keys", ice(n("D6"), 2.0), lock, gain=0.05, pan=0.2, send=0.45)
    for i, (frame, name) in enumerate(zip(s["title"][1:], ("F#5", "A5", "D6", "F#6"))):
        mix.add("keys", pluck(n(name), 0.6), grid(frame), gain=0.23 - 0.02 * i, pan=0.25 + 0.1 * i, send=0.35)
        mix.add("keys", ice(n(name) + 12), grid(frame), gain=0.04, pan=0.4 + 0.1 * i, send=0.45)
        mix.add("drums", shaker(), grid(frame), gain=0.07, pan=0.4)
    # The eleven strokes under the title, eight to a beat.
    for i in range(11):
        mix.add("keys", wood(n("D6") + (12 if i == 10 else 0)), grid(s["title"][4]) + i * BEAT / 8, gain=0.03 + (0.03 if i == 10 else 0), pan=0.25 + 0.03 * i, send=0.25)
    return finish(mix)


def slices():
    """Electronic and square: a chord for every window, a breath, the rush through the letter, then slab on slab."""
    s = CFG["slices"]
    mix = Mix(TOTAL)
    through, lock = at(s["through"]), at(s["lock"])
    chords = [("B3", "D4", "F#4"), ("B3", "D4", "F#4", "A4"), ("D4", "F#4", "A4"), ("E4", "F#4", "A4", "B4"), ("G3", "D4", "F#4", "B4")]
    for i, frame in enumerate(s["windows"]):
        t = at(frame)
        mix.add("keys", stab([n(x) for x in chords[i]], 0.55, 3600 + 500 * i), t, gain=0.27, pan=(-0.5, -0.15, 0.1, 0.35, 0.6)[i], send=0.3)
        mix.add("drums", slab(), t, gain=0.22)
        mix.add("fx", pass_by(0.08, 0.2, 700), t - 0.08, gain=0.1, pan=(-0.6, -0.2, 0.1, 0.4, 0.7)[i], send=0.15)
    for frame in (0, 15, 30, 45):
        beat(mix, frame, 0.6)
    for frame in s["cuts"]:
        mix.add("drums", clap(), at(frame), gain=0.24, send=0.25)
        mix.add("drums", snip(), at(frame), gain=0.16)
    mix.add("keys", stab([n(x) for x in ("A3", "E4", "A4", "C#5")], 0.6, 5600), at(s["cuts"][1]), gain=0.3, send=0.35)
    for i in range(14):
        mix.add("drums", hat(i % 4 == 2), i * BEAT / 4, gain=0.06 if i % 2 else 0.04, pan=-0.3 + 0.6 * (i % 2))
    for i, name in enumerate(("B1", "B1", "D2", "B1", "G1", "G1", "A1", "A1")):
        mix.add("bass", sub_bass(n(name) + 12, BEAT * 0.4), i * BEAT / 2, gain=0.3)
    # Everything is drawn in, a gap, and out on the other side.
    rush = at(75) - at(45) - 0.06
    mix.add("fx", climb(rush), at(45), gain=0.62, send=0.1)
    for i in range(8):
        mix.add("drums", clap(), at(60) + i * BEAT / 8, gain=0.06 + 0.022 * i)
    mix.add("pad", bed([n("A2"), n("E3"), n("B3"), n("C#4")], rush, 2400, 0.3, 0.02), at(45), gain=0.24, send=0.1)
    mix.add("fx", pass_by(0.3, 1.1, 220), through - 0.3, gain=0.34, send=0.35)
    mix.add("fx", impact(), through, gain=0.32, send=0.3)
    beat(mix, s["through"], 0.55, 1.3)
    mix.add("pad", bed([n("G2"), n("D3"), n("B3"), n("F#4")], lock - through - BEAT / 2, 1900, 0.05, 0.3), through, gain=0.26, pan=-0.2, send=0.5)
    mix.add("pad", bed([n("A2"), n("E3"), n("C#4"), n("B4")], BEAT * 1.2, 2600, 0.2, 0.08), lock - BEAT * 1.2, gain=0.24, pan=0.2, send=0.4)

    for i, frame in enumerate(s["slices"][:4]):
        t, side = at(frame), -0.7 if i % 2 else 0.7
        mix.add("fx", pass_by(0.32, 0.08, 600), t - 0.32, gain=0.2, pan=side, send=0.1)
        mix.add("drums", slab(), t, gain=0.36, pan=side * 0.25, send=0.12)
        mix.add("bass", sub_bass(n(("G2", "G2", "A2", "A2")[i]), BEAT * 0.4), t, gain=0.26)
    motif(mix, s["slices"][:4], 0.22)
    mix.add("fx", pass_by(0.32, 0.1, 600), lock - 0.32, gain=0.2, pan=0.6, send=0.1)
    mix.add("fx", climb(0.7), lock - 0.7, gain=0.09, send=0.1)
    home(mix, s["lock"], s["title"], 1.1)
    return finish(mix)


def flight():
    """Drums and air: a running figure over the wood, a rush for every crest, and the W rising on a swell."""
    s = CFG["flight"]
    mix = Mix(TOTAL)
    rise, lock = at(s["rise"]), at(s["lock"])
    wind_t = axis(lock + 0.3)
    wind = bp(c.rng.standard_normal(len(wind_t)), 260, 1500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.5 * wind_t)) * np.clip(wind_t / 0.2, 0, 1) * np.clip((lock + 0.3 - wind_t) / 0.7, 0, 1)
    mix.add("fx", norm(wind), 0, gain=0.07, send=0.2)
    harmony = [(0, "B1", ("B2", "F#3", "D4"), ("B4", "F#4", "D5", "F#4")), (2, "G1", ("G2", "D3", "B3", "F#4"), ("B4", "G4", "D5", "F#5")),
               (4, "D2", ("D3", "A3", "F#4"), ("A4", "F#4", "D5", "F#5")), (6, "A1", ("A2", "E3", "C#4", "B4"), ("A4", "E4", "C#5", "E5"))]
    for bar, root, chord, figure in harmony:
        t = bar * BEAT
        p = bar / 6
        mix.add("pad", bed([n(x) for x in chord], 2 * BEAT + 0.06, 1100 + 1500 * p, 0.06 if bar else 0.02, 0.1), t, gain=0.2 + 0.08 * p, pan=0.25 if bar % 4 else -0.25, send=0.45)
        for i in range(8):
            accent = 1.25 if i % 4 == 0 else 1
            mix.add("keys", pluck(n(figure[i % 4]), 0.34, 3200 + 2600 * p), t + i * BEAT / 4, gain=(0.1 + 0.03 * p) * accent, pan=0.45 if i % 2 else -0.45, send=0.3)
        for i in range(4):
            mix.add("bass", sub_bass(n(root) + 12, BEAT * 0.38), t + i * BEAT / 2, gain=0.2 + 0.07 * p)
    # Deep drums; the crest goes by on the beat, on the side the camera leans away from.
    mix.add("fx", impact(), 0, gain=0.2, send=0.3)
    beat(mix, 0, 0.5)
    for i, frame in enumerate(s["passes"]):
        t, side = at(frame), -0.65 if i % 2 else 0.65
        mix.add("fx", pass_by(0.42, 0.42, 260), t - 0.42, gain=0.3, pan=side, send=0.25)
        beat(mix, frame, 0.5)
        mix.add("drums", tom(n("D2")), t, gain=0.27, pan=side * 0.4, send=0.3)
        for k, m in ((0.75, "A2"), (0.5, "F#2")):
            mix.add("drums", tom(n(m)), t + k * BEAT, gain=0.12, pan=-side * 0.5, send=0.3)
    for i in range(24):
        mix.add("drums", shaker(), i * BEAT / 4, gain=0.03 + (0.02 if i % 2 else 0), pan=0.3)
    # The rise.
    for i, frame in enumerate((90, 98, 105, 113)):
        mix.add("drums", tom(n("D2") + i), at(frame), gain=0.24 + 0.03 * i, pan=(-0.3, 0.3)[i % 2], send=0.3)
    for i in range(4):
        mix.add("drums", tom(n("A2")), lock - BEAT / 2 + i * BEAT / 8, gain=0.1 + 0.04 * i, pan=0.1, send=0.2)
    motif(mix, (90, 98, 105, 113), 0.21)
    mix.add("fx", climb(lock - rise), rise, gain=0.17, send=0.2)
    mix.add("fx", reverse_swell([n("D4"), n("A4"), n("E5")], 1.4), lock - 1.4, gain=0.26, send=0.2)
    home(mix, s["lock"], s["title"], 1.1)
    return finish(mix)


if __name__ == "__main__":
    tracks = {"contour": contour, "slices": slices, "flight": flight}
    for name in sys.argv[1:] or tracks:
        c.rng = np.random.default_rng(11)
        out = tracks[name]()
        path = os.path.join(ROOT, "public", "music", f"youtube-intro-{name}.wav")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        wavfile.write(path, SR, (np.clip(out, -1, 1).T * 32767).astype(np.int16))
        print(f"youtube-intro-{name}.wav: {out.shape[1] / SR:.2f}s, {c.lufs(out):.1f} LUFS, peak {20 * np.log10(np.abs(out).max()):.1f} dBFS")

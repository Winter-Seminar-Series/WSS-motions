#!/usr/bin/env python3
"""
The sonic identity of the YouTube intro ("First light"), synthesized from scratch with the engine of compose.py: no
samples, nothing to license.

It reads data/templates/youtube-intro.json, as the picture does, and keeps one pulse from the first frame to the last:
120 bpm, a beat every 15 frames. Everything that sounds starts on that beat, its half or its quarter. The key is D major:

    beat   0    2             6      7    8    9
           Bm   G             D/F#   G    A    D
           night, first light the W: A D F#E   the lock

Every instrument is tuned: overtones are whole multiples of the note, and nothing slides in pitch under a chord.

    python music/youtube_intro.py   ->  public/music/youtube-intro.wav
"""
import json
import os

import numpy as np
from scipy.io import wavfile

import compose as c
from compose import ROOT, SR, Mix, axis, bp, felt_piano, hp, hz, lp, master, norm, pluck, saw

# Quieter than the promos (-15): it opens a talk, and the first word must not feel small after it.
TARGET_LUFS = -20.0
CEILING_DB = -3.0
STEP = {"C": 0, "C#": 1, "D": 2, "E": 4, "F#": 6, "G": 7, "A": 9, "B": 11}


def n(name):
    return 12 * (int(name[-1]) + 1) + STEP[name[:-1]]


def swell(length, attack, release):
    t = axis(length)
    return np.clip(t / attack, 0, 1) ** 1.6 * np.clip((length - t) / release, 0, 1) ** 1.2


# ---------------------------------------------------------------------------------------------------------------
# Tuned instruments
# ---------------------------------------------------------------------------------------------------------------
def chord(names, length, bright, attack=0.08, release=0.12):
    """A warm sustained chord. Its voices are only 3 cents apart: width, without sounding out of tune."""
    s = sum(saw(hz(n(name)) * 2 ** (cents / 1200), length, bright * 1.8) for name in names for cents in (-3, 0, 3))
    return norm(lp(lp(s, bright), bright * 1.3)) * swell(length, attack, release)


def ice(m, length=1.2):
    """A small piece of ice: a pure note with its octave and double octave."""
    t = axis(length)
    s = sum(a * np.sin(2 * np.pi * hz(m) * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 4.2), (2, 0.26, 7), (4, 0.09, 14)))
    return norm(s * np.minimum(1, t / 0.004) * np.clip((length - t) / 0.1, 0, 1))


def strike(m, length=2.2, decay=2.2, noise=0.4):
    """A deep drum tuned to a note: the blow is noise, the body stands on its pitch at once."""
    t = axis(length)
    f = hz(m) * (1 + 0.5 * np.exp(-t * 70))
    phase = 2 * np.pi * np.cumsum(f) / SR
    body = (np.sin(phase) + 0.35 * np.sin(2 * phase) * np.exp(-t * 1.5)) * np.exp(-t * decay)
    blow = lp(c.rng.standard_normal(len(t)), 900) * np.exp(-t * 26)
    return norm((body + noise * blow) * np.minimum(1, t / 0.003) * np.clip((length - t) / 0.2, 0, 1))


def breath_in(names, length):
    """The arrival heard backwards: struck notes with their air, reversed, growing into the beat."""
    s = sum(felt_piano(n(name), length, 0.8)[: int(length * SR)] for name in names)
    air = hp(c.rng.standard_normal(len(s)), 2600) * np.exp(-axis(length)[: len(s)] * 2.6) * 0.16
    s = lp(norm(s) + air, 5200)[::-1]
    return norm(s * np.linspace(0, 1, len(s)) ** 1.7 * np.minimum(1, (len(s) - np.arange(len(s))) / (0.004 * SR)))


def wind(length):
    t = axis(length)
    noise = c.rng.standard_normal(len(t))
    low, high = bp(noise, 240, 620), bp(noise, 900, 2100)
    gust = 0.5 + 0.5 * np.sin(2 * np.pi * 0.25 * t - 1.2)
    return norm(low * (1 - 0.4 * gust) + 0.5 * high * gust) * swell(length, 0.9, 1.6)


# The motif of the W, a note to a stroke; the last one leans on the lock, where D answers it.
MOTIF = ("A5", "D5", "F#5", "E5")


def compose():
    with open(os.path.join(ROOT, "data/templates/youtube-intro.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    fps, beats, beat = cfg["video"]["fps"], cfg["beats"], 60 / cfg["bpm"]
    total = cfg["video"]["durationInFrames"] / fps
    # A half beat is 7.5 frames: the picture takes the nearest frame, the sound the true half.
    at = lambda frame: round(frame / fps / (beat / 2)) * beat / 2
    ridge, summit, lock = at(beats["ridge"]), at(beats["summit"]), at(beats["lock"])
    mix = Mix(total)

    # One chord after another, each ending as the next begins.
    harmony = [
        (0, ridge, "B1", ("B2", "F#3", "D4"), 760, 0.3),
        (ridge, summit, "G1", ("G2", "D3", "B3", "D4"), 1150, 0.12),
        (summit, summit + beat, "F#1", ("F#2", "D3", "A3", "D4"), 1500, 0.06),
        (summit + beat, summit + 2 * beat, "G1", ("G2", "D3", "B3", "D4"), 1700, 0.05),
        (summit + 2 * beat, lock, "A1", ("A2", "E3", "A3", "C#4"), 1900, 0.05),
    ]
    for i, (start, end, root, notes, bright, attack) in enumerate(harmony):
        gain = 0.2 + 0.02 * i
        mix.add("pad", chord(notes, end - start + 0.1, bright, attack), start, gain=gain, pan=-0.3, send=0.3)
        mix.add("pad", chord(notes[1:], end - start + 0.1, bright * 1.2, attack), start, gain=gain * 0.8, pan=0.35, send=0.3)
        # The pulse: a soft drum and a felted low note on every beat.
        for k in range(round((end - start) / beat)):
            t = start + k * beat
            p = t / lock
            mix.add("bass", strike(n(root) + 12, 0.7, 6, 0.25), t, gain=0.13 + 0.13 * p, send=0.04)
            mix.add("keys", felt_piano(n(root) + 24, 0.6, 0.45), t, gain=0.09 + 0.05 * p, pan=-0.1, send=0.25)
    mix.add("fx", wind(lock + 0.4), 0, gain=0.05, pan=0.15, send=0.3)

    # Ice on the ridge, on the half beats: from the far left and far right, meeting in the middle at the summit.
    climb = ("G4", "B4", "D5", "G5", "B4", "D5", "G5", "B5")
    for i, name in enumerate(climb):
        p = i / len(climb)
        mix.add("keys", ice(n(name) + 12), ridge + i * beat / 2, gain=0.045 + 0.04 * p, pan=(-1 if i % 2 else 1) * 0.8 * (1 - p), send=0.45)

    # The W, stroke by stroke: on the beat, on the beat, then two halves into the lock.
    times = [at(frame) for frame in beats["notes"]] + [lock]
    for i, (name, pan) in enumerate(zip(MOTIF, (-0.35, -0.12, 0.1, 0.25))):
        t, hold = times[i], times[i + 1] - times[i] + 0.16
        mix.add("keys", felt_piano(n(name), hold, 0.66 + 0.04 * i), t, gain=0.27, pan=pan, send=0.35)
        mix.add("keys", ice(n(name) + 12, 0.8), t, gain=0.05, pan=pan, send=0.4)
    for i, name in enumerate(("D4", "A4", "D4", "B4", "E4", "A4")):
        mix.add("keys", pluck(n(name), 0.28, 2600), summit + i * beat / 2, gain=0.05, pan=0.4 if i % 2 else -0.4, send=0.3)
    mix.add("fx", breath_in(("A3", "A4"), 2 * beat), lock - 2 * beat, gain=0.26, send=0.2)

    # Home: D major and nothing else.
    ring = total - lock
    mix.add("bass", strike(n("D2"), ring, 1.9, 0.35), lock, gain=0.42, send=0.06)
    mix.add("pad", chord(("D3", "A3", "D4", "F#4"), ring, 2100, 0.04, ring * 0.5), lock, gain=0.27, pan=-0.3, send=0.4)
    mix.add("pad", chord(("D2", "A2", "D3", "A3"), ring, 1500, 0.04, ring * 0.5), lock, gain=0.24, pan=0.3, send=0.3)
    for name, gain, pan in (("D5", 0.28, 0.0), ("D4", 0.17, -0.2), ("A4", 0.15, 0.2), ("F#4", 0.12, -0.1)):
        mix.add("keys", felt_piano(n(name), ring, 0.7), lock, gain=gain, pan=pan, send=0.4)
    mix.add("keys", ice(n("D6"), 2.0), lock, gain=0.05, pan=0.2, send=0.5)
    # A last piece of ice on each of the next beats, as the title is uncovered.
    for k, name in enumerate(("F#6", "A6", "D7")):
        mix.add("keys", ice(n(name)), lock + (k + 1) * beat, gain=0.045 - 0.008 * k, pan=0.3 + 0.15 * k, send=0.5)

    # Mix.render() masters for the feed; here the buses go to a lower target. Same reverb, same limiter.
    out = sum(mix.buses.values()) + mix.reverb(mix.send) * 0.6
    out = np.stack([hp(ch, 30) for ch in out])
    out = master(out, target=TARGET_LUFS, ceiling_db=CEILING_DB)
    t = np.arange(out.shape[1]) / SR
    # Silent at both ends, so the file can be butted against anything.
    out = out * np.clip(t / 0.03, 0, 1) * np.clip((total - 0.02 - t) / 1.1, 0, 1) ** 1.3
    return out[:, : int(total * SR)]


if __name__ == "__main__":
    out = compose()
    path = os.path.join(ROOT, "public", "music", "youtube-intro.wav")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wavfile.write(path, SR, (np.clip(out, -1, 1).T * 32767).astype(np.int16))
    print(f"youtube-intro.wav: {out.shape[1] / SR:.2f}s, {c.lufs(out):.1f} LUFS, peak {20 * np.log10(np.abs(out).max()):.1f} dBFS")

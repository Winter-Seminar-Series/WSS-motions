#!/usr/bin/env python3
"""
Soundtrack for the Roundtable template: the Speaker soundtrack (music/speaker.py) scored to the round table's own cuts.
Same instruments, key, groove, risers and hits; only the scenes, their progressions and their energy change. It reads
data/templates/roundtable.json, so re-run after changing durations or scenes.

    python3 music/roundtable.py  ->  public/music/roundtable.wav            the whole panel ("overall")
                                     public/music/roundtable-panelist.wav   one panelist ("individual")
                                     public/music/roundtable-<slug>[-panelist].wav for a table with its own `durations`

Whole panel, B minor resolving to D major on "Register now":
    intro    pads and the felt-piano motif
    panel    a riser and hit on the cut, then the full groove under the cards
    topic    the groove lifted to four-on-the-floor from bar 3, F#7 into the close
    cta      drums out, D major held to the last frame

One panelist:
    intro    pads and the motif
    panel    riser and hit, the full groove under the cards
    reveal   the groove lifted (snare fill, keys an octave up), a bell as the name rises, F#7 into the background
    background  hit on the cut, driving bass, four-on-the-floor from bar 3, F#7 into the close
    cta      drums out, D major held to the last frame
"""
import json
import os

import speaker
from speaker import AADD9, BM9, DMAJ, EM7, FS7, GMAJ7

ROOT = speaker.ROOT

OVERALL = {
    "config": "data/templates/roundtable.json",
    "scenes": "overall",
    # One chord per bar from each cut, as in the Speaker score; each scene ends on the chord that leads into the next.
    "sections": {
        "intro": [BM9, GMAJ7],
        "panel": [GMAJ7, DMAJ, EM7],
        "topic": [BM9, GMAJ7, AADD9, FS7],
        "cta": [DMAJ, GMAJ7, DMAJ],
    },
    "end": DMAJ,
    "energy": {
        "intro": 0.25,
        "panel": 0.62,
        "topic": [[0, 0.82], [2, 1.0]],
        "cta": 0.3,
    },
    "impacts": ["panel", "topic", "cta"],
    "lifts": [],
    "drops": [],
    "motif": [2, 3, 1, 0, 1, 2],
}

PANELIST = {
    **OVERALL,
    "scenes": "individual",
    "sections": {
        "intro": [BM9, GMAJ7],
        "panel": [GMAJ7, DMAJ],
        "reveal": [EM7, FS7],
        "background": [BM9, GMAJ7, EM7, AADD9, FS7],
        "cta": [DMAJ, GMAJ7, DMAJ],
    },
    "energy": {
        "intro": 0.25,
        "panel": 0.62,
        "reveal": 0.72,
        "background": [[0, 0.82], [2, 1.0]],
        "cta": 0.3,
    },
    "impacts": ["panel", "background", "cta"],
    # The reveal steps the groove up like the Speaker's Career scene: snare fill into the cut, keys an octave up.
    "lifts": ["reveal"],
}

if __name__ == "__main__":
    speaker.compose(score=OVERALL, name="roundtable")
    speaker.compose(score=PANELIST, name="roundtable-panelist")
    sources = json.load(open(os.path.join(ROOT, "data", "sources.json"), encoding="utf-8"))
    for pick in sources.get("roundTables", []):
        if pick.get("durations") and pick.get("slug"):
            speaker.compose(score=OVERALL, name=f"roundtable-{pick['slug']}", durations=pick["durations"])
            speaker.compose(score=PANELIST, name=f"roundtable-{pick['slug']}-panelist", durations=pick["durations"])

"""Writes the SFX <audio> tags into index.html between <!--SFX--> markers.
Each cue: (film time the picture hits, file, volume, duration, media_start offset so the transient lands 1 frame late)."""
import re
ONSET = {"impact-bass-1": .045, "impact-bass-2": 1.986, "dent": .045, "crash": .045, "stamp": .045,
         "whoosh": .065, "whoosh-short": .065, "whoosh-lo": .08, "click": .045, "key-press": .07, "pop": .03,
         "typing": 0.0, "tick-bed": 0.0, "numbers-bed": 0.0}
F = 1 / 30
# All sounds are the bundled Pixabay library or edits of it (no Freesound samples, no music bed).
cues = [  # (picture hit time, file, volume, duration)
    (0.0, "impact-bass-1", .5, 1.6),
    (1.85, "crash", .55, 2.0),
    (3.2, "key-press", .35, .3), (3.75, "key-press", .35, .3), (4.3, "key-press", .35, .3),
    (6.42, "whoosh", .6, .5), (6.54, "impact-bass-1", .5, 1.6),
    (7.3, "whoosh-short", .5, .5),
    (10.55, "dent", .5, 1.2),
    ("riser", 11.47, .4),
    (11.47, "stamp", .55, 1.2),
    (12.72, "whoosh-lo", .55, .6),
    (13.1, "whoosh", .45, .5),
    (15.77, "click", .6, .3), (15.80, "dent", .45, 1.2),
    (17.77, "click", .6, .3), (17.80, "dent", .55, 1.2),
    (20.41, "click", .6, .3), (20.62, "whoosh-short", .45, .5),
    (22.03, "click", .6, .3), (22.06, "dent", .45, 1.2),
    (24.63, "click", .6, .3), (24.75, "whoosh", .5, .5),
    (27.85, "click", .6, .3), (28.3, "whoosh-lo", .5, .6),
    (30.59, "pop", .3, .3), (33.25, "whoosh-short", .45, .5),
    (33.45, "whoosh-lo", .45, .6), ("bed", 33.6, "tick-bed", .22, 4.4),
    (34.4, "pop", .3, .3),
    (37.76, "click", .65, .3),
    (38.42, "impact-bass-2", .5, 2.6), (38.42, "stamp", .6, 1.2),
    (39.65, "whoosh-short", .45, .5), (42.3, "click", .6, .3), (44.65, "whoosh-lo", .45, .6),
    (46.0, "crash", .45, 2.0),
    (50.05, "whoosh-short", .45, .5), (55.2, "whoosh", .45, .5), (62.7, "whoosh-lo", .45, .6), (68.9, "whoosh-short", .45, .5),
    ("bed", 55.6, "typing", .2, 1.3),
    (58.1, "pop", .35, .3), (58.6, "pop", .35, .3), (59.1, "pop", .4, .3), (65.0, "key-press", .35, .3),
    ("bed", 75.0, "numbers-bed", .09, 20),
    (79.33, "stamp", .4, 1.2),
    ("bed", 84.0, "typing", .18, 1.5),
    (88.42, "stamp", .55, 1.2), (89.12, "stamp", .55, 1.2), (89.82, "stamp", .55, 1.2), (89.82, "impact-bass-1", .35, 1.6),
    (99.1, "crash", .55, 2.0),
    (101.85, "pop", .35, .3),
    (105.7, "whoosh", .5, .5),
    (106.82, "stamp", .55, 1.2), (106.82, "impact-bass-1", .45, 1.8),
    (108.45, "whoosh-short", .4, .5), (108.65, "pop", .3, .3),
]
# v4: a 10 s real-claim scene was inserted at 13 s; everything from 13 s on moves 10 s later.
SHIFT_AT, SHIFT = 13.0, 10.0
def _sh(c):
    if c[0] == "riser": return ("riser", c[1] + SHIFT if c[1] >= SHIFT_AT else c[1], c[2])
    if c[0] == "bed": return ("bed", c[1] + SHIFT if c[1] >= SHIFT_AT else c[1], *c[2:])
    return (c[0] + SHIFT if c[0] >= SHIFT_AT else c[0], *c[1:])
cues = [_sh(c) for c in cues] + [
    (13.1, "whoosh-lo", .45, .6),
    (15.7, "pop", .35, .3), (16.3, "pop", .35, .3), (16.9, "pop", .4, .3),
    (18.5, "whoosh-short", .45, .5),
    (21.0, "impact-bass-1", .45, 1.6), (21.0, "stamp", .5, 1.2),
    (22.85, "whoosh-short", .4, .5),
]
cues.sort(key=lambda c: c[1] if c[0] in ("riser", "bed") else c[0])
tags, lanes = [], []
n = 0
for c in cues:
    if c[0] == "riser":
        hit, vol = c[1], c[2]
        start, ms, dur, f = hit - 3.47, 0, 3.5, "riser"
    elif c[0] == "bed":
        _, start, f, vol, dur = c
        ms = 0
    else:
        hit, f, vol, dur = c
        ms = 0.0
        start = hit + F - ONSET[f]
        if start < 0:
            ms, start = -start, 0.0
    lane = next((i for i, end in enumerate(lanes) if end <= start), None)
    if lane is None:
        lanes.append(0); lane = len(lanes) - 1
    lanes[lane] = start + dur
    n += 1
    tags.append(f'      <audio id="sfx{n:02d}" class="clip" src="assets/sfx/{f}.mp3" data-start="{start:.3f}" data-duration="{dur}"'
                + (f' data-media-start="{ms:.3f}"' if ms else "") + f' data-volume="{vol}" data-fade-out="0.12" data-track-index="{20 + lane}"></audio>')
p = "index.html"
s = open(p, encoding="utf-8").read()
s = re.sub(r"<!--SFX-->.*?<!--/SFX-->|<!--SFX-->", "<!--SFX-->\n" + "\n".join(tags) + "\n      <!--/SFX-->", s, flags=re.S)
open(p, "w", encoding="utf-8").write(s)
print(n, "cues,", len(lanes), "lanes")

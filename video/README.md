# Dent demo film (HyperFrames)

2:00.5, 1920x1080, 30 fps. HTML scenes in `compositions/`, mounted by `index.html`. No people on camera: every product shot is a recording of the real app.

## Run it (no AI needed)
All commands from this folder. `HF` = `npx hyperframes` (or `node ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs`).
- Preview and edit: `npx hyperframes preview` (opens Studio in the browser).
- Check: `npx hyperframes check`
- Render: put a full FFmpeg (with ffprobe and libx264) first on PATH, then
  `npx hyperframes render --quality looks -o renders/dent.mp4`
  (the FFmpeg in Python311\Scripts is a 2013 build and breaks the render; a portable build from gyan.dev works).

## Drop in the voice-over
Six silent placeholders live in `assets/vo/`. Replace them with the recordings, same names:
| File | Line | Starts at |
|---|---|---|
| vo1.m4a | Two cars. Two stories. One set of dents. | 0:07.1 |
| vo2.m4a | Tap where each car is dented. Put them where they stopped. | 0:15.5 |
| vo3.m4a | A neural network trained on two hundred thousand crashes gives a first read. | 0:33.9 |
| vo4.m4a | Then Dent replays thousands of 3D crashes for each story, right on your phone. | 0:44.6 |
| vo5.m4a | When it's close, Dent says so. Blaming an honest driver is worse than missing a lie. | 1:28.2 |
| vo6.m4a | Dent. Which story fits the dents? | 1:46.6 |
Each `<audio id="voN">` in `index.html` has a `data-duration` slot (4, 5, 4.3, 5, 5, 3.5 s). If a take runs longer, raise its `data-duration`; to nudge timing, change its `data-start`. Captions stay on either way, so the film reads with the sound off.

## Re-record the app
The app must run at http://localhost:5250. Then:
```
bash tools/record_all.sh   # both takes (wide 1280x720@2x, phone 430x932@2x), retries if Chrome crashes
bash tools/crops.sh        # stills for the "under the hood" scene
```
The recorder opens the app at `?slow=4` and halves the page clock on top (8x slower in total), then re-times the frames to 30 fps, so the footage is smooth on a slow laptop. The flow is: hand-tapped dents and a drag in the normal flow, then Home, "Try an example", Red's claim, the verdict, and "Why?". It draws a touch cursor and tap ring into the page. After a re-record, compare the new `*.events.json` times with the `data-media-start` values in `compositions/dents.html`, `stops.html`, `claim.html`, `verdict.html`, `replay.html` (each scene's comments say which marker it follows), and check that the verdict stamp text in `verdict.html` and the first-read percentages in `claim.html` match the new run.

## Sound
`python tools/sfx_cues.py` rewrites every sound-effect tag in `index.html` from its cue list (picture time, file, level). Licences in `CREDITS.md`.

## TL;DR
- Preview `npx hyperframes preview`, render `npx hyperframes render -o renders/dent.mp4` with a full FFmpeg on PATH.
- VO: overwrite `assets/vo/vo1..6.m4a`; captions carry the film without it.
- New app look: re-run `tools/record_app.py wide` and `phone`, then re-check media-start times.
- No music; all SFX are Pixabay-licence (see `CREDITS.md`).

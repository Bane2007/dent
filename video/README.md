# Dent demo film (HyperFrames)

2:10.5, 1920x1080, 30 fps. HTML scenes in `compositions/`, mounted by `index.html`. No people on camera: every product shot is a recording of the real app.

## Run it (no AI needed)
All commands from this folder. `HF` = `npx hyperframes` (or `node ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs`).
- Preview and edit: `npx hyperframes preview` (opens Studio in the browser).
- Check: `npx hyperframes check`
- Render (Windows): point HyperFrames at an FFmpeg with libx264 and a modern ffprobe, then render:
  ```
  export HYPERFRAMES_FFMPEG_PATH='C:\path\to\ffmpeg.exe'    # e.g. pip install imageio-ffmpeg ships one with libx264
  export HYPERFRAMES_FFPROBE_PATH='C:\path\to\ffprobe.exe'  # e.g. the gyan.dev build (npm @ffprobe-installer/win32-x64)
  npx hyperframes render --quality looks -o renders/dent.mp4
  ```
  A 2013 FFmpeg (as in some Python installs) fails with VIDEO_SOURCE_UNRENDERABLE.

## No voice
The film is captions-only by design: no voice-over, no music, no people. Sound is designed effects only.

## Re-record the app
The app must run at http://localhost:5250. Then:
```
bash tools/record_all.sh   # both takes (wide 1280x720@2x, phone 430x932@2x), retries if Chrome crashes
bash tools/crops.sh        # stills for the "under the hood" scene
```
The recorder opens the app at `?slow=4` and halves the page clock on top (8x slower in total), then re-times the frames to 30 fps, so the footage is smooth on a slow laptop. The flow is: hand-tapped dents and a drag in the normal flow, then Home (clearing the kept crash with New crash, then Home again), "Try an example", Red's claim, the verdict, and "Why?". It draws a touch cursor and tap ring into the page. After a re-record, compare the new `*.events.json` times with the `data-media-start` values in `compositions/dents.html`, `stops.html`, `claim.html`, `verdict.html`, `replay.html` (each scene's comments say which marker it follows), and check that the verdict stamp text in `verdict.html` and the first-read percentages in `claim.html` match the new run.

## Sound
`python tools/sfx_cues.py` rewrites every sound-effect tag in `index.html` from its cue list (picture time, file, level). Licences in `CREDITS.md`.

## TL;DR
- Preview `npx hyperframes preview`; render with the two FFmpeg variables above.
- Captions only: no voice, no music, no people.
- New app look: re-run `tools/record_app.py wide` and `phone`, then re-check media-start times.
- No music; all SFX are Pixabay-licence (see `CREDITS.md`).

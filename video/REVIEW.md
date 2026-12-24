# REVIEW: Dent demo film, v2

Made as a motion designer at a product-film studio; reviewed as a festival programmer who stops at second 10.

## What changed from the draft
- **Footage**: every app clip was re-recorded from the frozen realism build at 2560x1440, with the app in its own `?slow=4` mode plus the recorder's half-speed page clock (8x slower in total), then re-timed to 30 fps. That gives about 60 captured frames per second for the wide take and 150 for the phone take. Of 20 consecutive frames sampled in each take, all 20 differ: no duplicates and no stutter. `tools/record_all.sh` retries a take if Chrome crashes, and the recorder now keeps whatever frames it caught.
- **Payoff**: the claim and verdict use the app's built-in example crash. Red says "I was stopped"; the network's first read is Red 0%, Yellow 93%, Both 7%; then STORY DOESN'T FIT, "The dents don't back red up. No crash with red stopped can make these dents."; the finger opens "Why?" (the fit bars); then the crash replay, cropped tight. In the frozen build the decisive verdict is on **Red's** claim; Yellow's claim gives "Too close to call". So the film taps Red. The coordinator's note expected Yellow, but the film shows what the app actually does.
- **Copy**: "Which story fits the dents?" replaces "The dents know who's right" everywhere. "Built not to blame honest drivers." replaces "Honest by design." The numbers are 1 of 116, 91 of 284, tested on 200 new simulated crashes, and the grids have exactly 116 and 284 tiles. The network line is "Picks the right story out of three, on 40,000 crashes it never saw" (33% guessing, 76% network, 89% above 80% sure).
- **Sound**: the "Cipher" music bed is gone. One of the Freesound crash files had a spoken library slate in it (the voice saying "15"), so every Freesound/Openverse sample has been removed. All sound is now the bundled Pixabay library or FFmpeg edits of it (dent, crash, stamp, low whoosh, a soft tick bed under the claim). Every hit is about 6 dB lower than in the draft.
- **End card**: the right half now holds a QR code (inline SVG, generated locally) for dent-green.vercel.app, with "Try it on your phone". The team line sits under the claim on the left.
- **Length**: the claim beat is shorter now that the verdict is instant, so the film is 2:00.5.

## Beat list
0:00 cold open, two bubbles crash · 0:07 title, "dents." buckles, DENT stamp · 0:13 halves part onto the red car, two taps crumple the bonnet · 0:20 yellow car tap · 0:25 2 Stops: grid, pick, drag · 0:33.4 3 Claim on the phone (first read lifted out at 2.5x, "Red says I was stopped") · 0:38 4 Verdict: STORY DOESN'T FIT lands, flies home; headline; Why? bars; tight crash replay · 0:50 under the hood rail (200,000 / 33-76-89% / thousands, 21 unknowns / in your browser, nothing uploaded, ~0.1 ms) · 1:15 "Built not to blame honest drivers." 1 of 116 · 91 of 284 · three stamps · "Blaming an honest driver is worse than missing a lie." · 1:35 the close crash replay at half speed, "Just the dents." · 1:46 end card with QR.

## Measured
- `hyperframes check`: ok, 0 errors. The only warnings are contrast during the 0.3 s red/amber wipe at 6.7 s, where the text is covered on purpose.
- Snapshot review, two passes. Fixed: the "Red says" line under the step pill, the 116/284 numbers colliding with their grids, the end-card link overflowing its card, the team line wrapping, a blank final half-second, and the app panel edge showing during the yellow-car punch-in.
- Audio: see "After render".

## Weakest moments
1. 0:38–0:40: the big STORY DOESN'T FIT stamp lands while the app's own stamp is already on screen behind it, so for a second there are two stamps.
2. 1:15–1:35: with no music bed, the numbers section runs on ticks and stamps alone. It is restrained on purpose, but it is the quietest stretch of the film.
3. 0:13–0:15: the first dent on the realism build is a soft bonnet dent, less dramatic than the old crushed nose. It reads, but it does not shock.

## After render
- renders/dent-v2.mp4: 120.5 s, 1920x1080, 30 fps, H.264 + AAC, 62 MB.
- 18 decoded frames checked, all beats present, final frame is the end card (no blank tail). 20 consecutive frames at 0:16 are all distinct.
- Audio measured, not heard: -12.1 LUFS integrated, true peak -1.0 dBTP, loudness range 20 LU (hits over near-silence, by design). Sources in the mix: bundled Pixabay SFX and edits of them, plus silent VO placeholders; no Freesound file and no music.

## TL;DR
- v2: frozen realism build, smooth 30 fps footage, decisive "Story doesn't fit" payoff, new copy and numbers, QR end card.
- No music, no Freesound samples (one had a voice); designed sound only, about 6 dB quieter hits.
- Weakest: double stamp at 0:38, quiet numbers stretch, soft first dent.

## v3 (renders/dent-v3.mp4, 120.5 s)
- 0:38-0:40: a panel-coloured mask covers the app's own stamp until the big overlay lands on it (both crossfade at 40.0), so only one stamp is ever on screen. Checked in 8 frames from 38.05 s to 40.3 s.
- 1:15-1:35: added numbers-bed.mp3, a low pulse (bass hit low-passed to 320 Hz, once a second) under a pitched-down, low-passed riser drone, all made from the bundled Pixabay SFX. Measured: the bed averages about -27 dB and the stamp hits about -10 dB, so the bed sits roughly 17 dB under the hits. No music, no voice.
- Lint: 0 errors. Render: -12.1 LUFS, true peak -1.0 dB.

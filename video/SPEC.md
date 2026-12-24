# DENT — demo film spec

Working as: motion designer at a top product-film studio. Reviewing as: a festival programmer who stops at second 10.

GOAL:    a judge on a phone understands in 10 s that two drivers both claim "I was stopped", and by 2:10 believes Dent can read who is telling the truth from the dents alone, and that it says so honestly when it can't.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps.
TIME:    124.7 s x 30 = 3741 frames. No people on camera (owner's call): every shot is type, the app's own UI, or a recording of the real app. Music: Kevin MacLeod "Cipher" (CC BY 4.0).

## LOOK
- Two-sided world. Every frame is a conversation between RED (#e3241b, driver A) and AMBER (#f2a900, driver B). Ink #0e1116 carries every word; white #ffffff panels; green #137a45 = "fits", slate #3d5a80 = "too close to call". Accent is never decorative: red/amber only ever mean one of the two drivers.
- Grounds: INK (#0e1116) only for the argument (night, before the truth); PAPER (#ffffff with the app's #eef0f3 track) for type, numbers and the diagram; the APP's own 3D street (asphalt, pavement) for the product. No gradients, no glow, no particles.
- Type: Archivo variable. Display 900, width 125%, -1% tracking, 150-260 px for hero words (14-24% of height); secondary 64-80 px at 750/115%; captions 52 px 750 on a white pill, ink text. Nothing readable under 48 px.
- Stamps: the app's verdict stamp, scaled: 6-10 px border, radius 18 px, uppercase 900/125%, +8% tracking, rotated -3 deg. They land from scale 1.6 to 1 in 0.22 s (expo.out) with 3-frame camera shake of 6 px and a thud.
- Shadow for panels: 0 2px 4px #0b0e1324, 0 24px 60px #0b0e1322 (the app's own, scaled).
- Logo: the app's own mark (#home::before: red/amber 135deg split square with a clipped corner) + "DENT" 900/125%.

## OBJECTS
- Two speech bubbles: the app's .say bubbles (red, left tail; amber, right tail).
- The two cars, always the app's real 3D cars (recorded), never redrawn.
- The phone: the app at 430 x 932 in a plain ink device frame (radius 64, 18 px bezel), upright, never tilted.
- Step pills: the app's own "1 Dents 2 Stops 3 Claim 4 Verdict" pills, scaled to 2.4x.

## MOTION
- enter: expo.out 0.5-0.7 s; move/camera: power2.inOut 0.6 s; exit/zoom-through: power3.in 0.3 s; stamps: expo.out 0.22 s + shake.
- Words: per-word blur 8->0 + opacity, 0.13 s each, 0.08 s stagger. Landed titles hold dead still.
- Punch-ins on the app: wrapper scale 1 -> 1.35-1.8 over 0.6 s power2.inOut, settle, hold while the UI acts.
- Speed ramps: waiting segments in the recordings play at 2-3x via data-playback-rate, payoff at 1x.

## SHOTS (s)
1. 0-7 COLD OPEN (ink): A bubble slams in left "I was stopped." (crash hit), B bubble slams in right "No, I was stopped." (crash 2), red/amber split flash -> white.
2. 7-13 TITLE (paper): "Two cars." / "Two stories." / "One set of dents." one line at a time, 160 px; then DENT wordmark stamps down full-width; the mark's split square grows into the next shot (object becomes world, iris).
3. 13-25 DENTS: the logo halves part onto the app's red car; slow push-in, the finger taps twice, the panel crumples; pull back to the panel; cut on "Next car" into the yellow car, one tap.
4. 25-55.7 HOW IT WORKS (stops 25-35.2, claim on the phone 35.2-43.7, verdict 43.7-55.7): four beats, each opened by its step pill landing big (1 Dents, 2 Stops, 3 Claim, 4 Verdict). Dents: taps + crumple, punch-in on the depth pills. Stops: picture grid zoom, pick, drag. Claim: phone frame, "Who says I was stopped?", NN first read bars. Verdict: counter, stamp lands (scaled stamp overlay echoes it), crash replay.
5. 55.7-80.7 UNDER THE HOOD (paper): Evidence -> Neural network -> Physics search -> Verdict, one node at a time, the line draws the cause; counters: 200,000 simulated crashes; 76% (chance 33%) / 89% when sure; thousands of 3D crashes per story; runs in your browser, nothing uploaded.
6. 80.7-100.7 HONEST BY DESIGN: "1 of 63" honest drivers wrongly doubted; "54 of 153" false stories caught; the three stamps STORY FITS / STORY DOESN'T FIT / TOO CLOSE TO CALL; line "Blaming an honest driver is worse than missing a lie."
7. 100.7-110.7 REPLAY: the app's close crash replay at half speed, panel cropped away; "Just the dents." callback to the cold open; white-out.
8. 110.7-124.7 END CARD: mark lands, "Which story fits the dents?", fine print, team; right half: QR code + live link dent-green.vercel.app + repo.

## SOUND
Music bed Cipher from its strongest bar, ducked to ~0.12 under VO slots; crash hits on the bubbles, whooshes rotate 3 takes, clicks on real taps, crunch on dents, key ticks on counters, thud on every stamp, riser into the DENT stamp only.

## BANNED
dark void with floating small UI; glow/bloom/particles; purple/blue gradients; glass cards; cream+serif; everything centred AND fading up; text moving while read; corner labels/HUD; three cards in a row; logo docked in corner; tilted 3D UI mockups; click rings that aren't on a real tap; generic stock "tech" visuals; any number not in DEVPOST.md.

## QA frames
0.3 (thumbnail: bubble readable), 3.5, 9.0 (title), 12.5 (DENT stamp), 17 (match cut), 26, 34, 42, 52, 56 (stamp), 66, 75, 90, 98, 110, 122, 128.

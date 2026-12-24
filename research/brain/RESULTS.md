# Dent's brain: results

A small neural network that reads the evidence a person enters (dents on both cars, where each car stopped, how it lies, car types, road) and guesses who was stopped at impact and how fast each car was going. It runs in the browser in about 0.1 ms. The physics search (`src/infer3d.ts`) still makes the final call; the network is a fast first opinion and a second, independent check.

## How to reproduce

```
N=200000 W=10 SEED=1 node research/brain/make-data.mjs   # 208 s on 10 worker threads
python research/brain/train.py                           # numpy only, ~10 min on CPU, writes public/brain.json
N=3000 node research/brain/check.mjs                     # brand-new crashes through src/brain.ts, times guess()
python research/brain/parity.py                          # TS forward pass vs numpy forward pass
```

## Data

- 200,000 simulated crashes kept (589,151 simulated in total; unsettled, untouched or barely-dented crashes are dropped). Generation took 208 s.
- Stories balanced: 66,670 "red car stopped", 66,670 "yellow car stopped", 66,660 "both moving". Car types Car / SUV / Van (Van is the high-roof 5.2 x 2.0 x 2.5 m, 2,400 kg; see below), roads dry / wet / sandy, all drawn at random.
- Evidence is blurred the way a person would give it (same approach as `research/trust.mjs`): up to 4 dents tapped from the real crush with position noise and depth snapped to Scraped / Dented / Crushed, rest positions blurred by 0.3 m and headings by 0.14 rad.
- Each crash is stored four times: as is, mirrored left-right, with the two cars swapped, and both. Physics is symmetric under both, so this is free extra data.
- Features (`src/features.ts`, 156 numbers, shared by the data generator and the browser): dent depth on all 66 shell points of each car, where B stopped seen from A and A from B, heading difference, how each car lies, both car specs, road grip.
- Label "stopped" = speed 0 at impact; "both moving" = both cars at least 2.5 m/s (9 km/h), the same rule `infer3d.ts` uses.

## Model

156 inputs → 128 ReLU → 128 ReLU → 3 story logits + 2 speeds. Hand-written Adam, cosine learning-rate decay, 40 epochs, batch 512. Best epoch (26) picked on a validation split; softmax temperature 1.15 fitted on validation. `public/brain.json` is 289 KB (weights rounded to 4 significant digits).

## Test set

20% of crashes, chosen by a fixed hash of the crash id, so every mirrored or swapped copy of a test crash is also in test. Never used for training, epoch choice or temperature. Metrics use one copy per crash: 40,000 test crashes.

- Story accuracy: **75.8%** (chance is 33%). Log loss 0.538.
- Confusion (rows = truth, columns = guess: red stopped / yellow stopped / both moving):
  - red stopped: 11,563 / 534 / 1,237
  - yellow stopped: 501 / 11,528 / 1,303
  - both moving: 3,091 / 3,027 / 7,216
- Calibration (top probability bin: crashes, mean predicted probability, observed accuracy):
  - 0.20-0.36: 66, 0.352, 0.318
  - 0.36-0.52: 3,092, 0.469, 0.463
  - 0.52-0.68: 9,146, 0.602, 0.607
  - 0.68-0.84: 14,122, 0.767, 0.775
  - 0.84-1.00: 13,574, 0.913, 0.910
- When it is confident (top probability above 0.8): 44.3% of crashes, 89.1% correct. Above 0.9: 18.3% of crashes, 94.6% correct.
- Impact speed error: 10.2 km/h mean absolute error per car (median 6.9 km/h). Moving cars 10.8 km/h, stopped cars 8.9 km/h. Always guessing the average speed would be 26.1 km/h.

Where it goes wrong: almost all errors are "both moving" crashes where the slower car was barely moving. Accuracy on "both moving" by the slower car's speed: 9-18 km/h 27.9%, 18-29 km/h 59.2%, 29-43 km/h 80.1%, above 43 km/h 87.2%. A car rolling at walking-to-jogging pace leaves almost the same dents and rest positions as a stopped one. Leaving out those 9-18 km/h cases, accuracy is 84.0%.

## Fresh crashes through the shipped code

`check.mjs` makes 3,000 new crashes from a seed never used in training and runs them through `src/brain.ts` exactly as the app does: 76.3% story accuracy, 45.7% confident (> 0.8) at 88.8% accuracy, speed MAE 9.9 km/h, `guess()` 0.059 ms on average. `parity.py` shows the TypeScript and numpy forward passes agree to 2e-14.

## First attempt

With 120,000 crashes the same network reached 75.2% test accuracy and 10.2 km/h speed error. Going to 200,000 crashes gave 76.3% and 9.9 km/h with the old 2.1 m tall van.

## Van height change (24 Dec 2026)

The app's Van became a high-roof van: `{ L: 5.2, W: 2, H: 2.5, m: 2400 }` (was H 2.1). `research/brain/gen.mjs` SPECS was updated to match, the 200,000-crash dataset regenerated with the same seed and command, and the network retrained with the same recipe. Features are normalised by the training data's own mean and spread, so no fixed range needed changing. Every number above is from this retrain. Old (H 2.1) vs new (H 2.5): test accuracy 76.3% vs 75.8%; confident > 0.8 44.1% at 89.1% vs 44.3% at 89.1%; speed MAE 9.9 vs 10.2 km/h; fresh-crash check 75.9% / 43.5% at 89.5% / 9.8 km/h vs 76.3% / 45.7% at 88.8% / 9.9 km/h. The network size is capped by the 300 KB file budget.

## Sparse evidence: the plan, fixed before looking at any result

The first training set always reported up to 4 dents per car, carefully placed. Real people may tap one dent and place the cars roughly.

- Tool: `research/brain/sparse.mjs`. 20,000 fresh crashes, seed 910000, 9 workers, stories balanced. The same crashes are blurred seven ways: careful (the first training recipe); only the deepest dent on each car; 2 dents; a random 1 to 4 per car; cars placed loosely (0.8 m and 0.35 rad instead of 0.3 m and 0.14 rad); dents placed roughly (0.35 m along, 0.25 m across and up, instead of 0.12 and 0.08); 1 dent with everything loose.
- Measured for each: accuracy, log loss, mean claimed probability, and share, accuracy and claimed probability of reads above 80%.
- Retrain if, on 1 dent or random 1 to 4 dents, reads above 80% are right at least 3 points less often than claimed, or accuracy is at least 3 points below careful.
- Retraining: 200,000 new crashes (seed 2), same network, same recipe. Each of the four mirrored or swapped copies gets its own random reporter: half careful, half with 1 to 4 dents per car and noise anywhere from careful to 0.9 m, 0.40 rad, 0.40 m, 0.28 m.
- Ship the new weights only if, on the same 20,000 crashes, log loss is better on both 1 dent and random 1 to 4 dents (95% range of the paired difference excludes zero), accuracy there is not worse, and careful accuracy drops by at most 1 point.
- Physics: 300 other fresh crashes (seed 91000, 9 workers), with the app's own settings (find 300 and 6, gap 1.0; gap 0.75 is printed for comparison only), careful and 1-dent evidence from the same crashes. The result is reported whatever it is; the search is not changed.

## Limits

- Trained only on Dent's own simulator. Real crashes have crumple zones, braking, kerbs, bounces, people moving cars after the crash and messy memories, so real-world accuracy will be lower than these numbers. It has never been tested on a real crash.
- It knows only the three car types and three road types it was trained on.
- "Stopped" means exactly 0 m/s in training. A car creeping at a few km/h is in a grey zone and the network cannot tell it from stopped (see above).
- It gives a guess with a probability, not a verdict. The physics search is what checks a story against the evidence.

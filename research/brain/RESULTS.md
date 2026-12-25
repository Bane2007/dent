# Dent's brain: results

A small neural network that reads the evidence a person enters (dents on both cars, where each car stopped, how it lies, car types, road) and guesses who was stopped at impact and how fast each car was going. It runs in the browser in about 0.1 ms. The physics search (`src/infer3d.ts`) still makes the final call; the network is a fast first opinion and a second, independent check.

## How to reproduce

```
CAREFUL=1 N=200000 W=10 SEED=1 node research/brain/make-data.mjs   # 208 s on 10 worker threads; CAREFUL=1 is the recipe of the shipped weights
python research/brain/train.py                           # numpy only, ~10 min on CPU, writes public/brain.json
N=3000 node research/brain/check.mjs                     # brand-new crashes through src/brain.ts, times guess()
python research/brain/parity.py                          # TS forward pass vs numpy forward pass
python research/brain/train.py check                     # hand-written gradients vs finite differences
node research/brain/heldout.mjs                          # rebuilds the 40,000 held-out crashes from the seed and scores the shipped weights
node research/brain/sparse.mjs [weights.json ...]        # fewer dents and looser placement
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

## Sparse evidence: results (25 Dec 2026)

`public/brain.json` holds the first weights ("shipped" below). The retrained weights ("retrained") are a candidate in a separate commit.

Checks on the shipped weights: `heldout.mjs` rebuilds the 40,000 held-out crashes from the seed and gets the published 75.8%, 44% and 89.1% again. `N=3000 SEED=4242 node research/brain/check.mjs`, a new seed: 76.0% right, 44.6% of crashes above 80% sure, 89.6% of those right. The largest gradient error in `train.py check` is 2.7e-8.

20,007 fresh crashes (seed 910000, 9 workers), the same crashes in every row. "Sure" means above 80%. "Claims" is the average probability the network gives on its sure reads, so right should be close to claims.

| Evidence | Weights | Right | Sure | Right when sure | Claims when sure | Sure but wrong, of all crashes | Log loss |
|---|---|---|---|---|---|---|---|
| Careful, up to 4 dents | shipped | 75.8% | 44.0% | 88.7% | 89.1% | 5.0% | 0.542 |
| | retrained | 75.2% | 38.6% | 89.3% | 88.3% | 4.1% | 0.553 |
| 1 dent per car | shipped | 68.5% | 42.5% | 80.7% | 89.3% | 8.2% | 0.699 |
| | retrained | 70.7% | 35.6% | 85.8% | 88.2% | 5.1% | 0.628 |
| 2 dents | shipped | 73.6% | 41.8% | 86.8% | 89.1% | 5.5% | 0.581 |
| | retrained | 73.7% | 36.9% | 88.8% | 88.3% | 4.1% | 0.574 |
| Random 1 to 4 dents | shipped | 72.8% | 42.9% | 85.7% | 89.2% | 6.1% | 0.606 |
| | retrained | 73.6% | 37.4% | 88.4% | 88.2% | 4.3% | 0.579 |
| Cars placed loosely | shipped | 73.9% | 41.4% | 87.0% | 89.1% | 5.4% | 0.577 |
| | retrained | 73.9% | 36.0% | 88.3% | 88.4% | 4.2% | 0.576 |
| Dents placed roughly | shipped | 72.7% | 41.0% | 86.3% | 88.9% | 5.6% | 0.598 |
| | retrained | 73.1% | 36.8% | 87.9% | 88.1% | 4.4% | 0.587 |
| 1 dent, everything loose | shipped | 62.7% | 39.0% | 73.9% | 89.5% | 10.2% | 0.825 |
| | retrained | 66.6% | 30.6% | 82.0% | 88.2% | 5.5% | 0.704 |

- The shipped network is overconfident on thin evidence. With 1 dent per car, its sure reads claim 89.3% and are right 80.7% of the time. That met the plan's rule for retraining.
- Retrained minus shipped, right answers: 1 dent +2.3 points (95% range 1.8 to 2.8), random 1 to 4 dents +0.8 (0.3 to 1.3), careful -0.6 (-1.0 to -0.1). Log loss: 1 dent -0.071 (-0.078 to -0.064), random -0.027 (-0.033 to -0.021), careful +0.011 (0.006 to 0.016). It passes every condition in the plan. It is still somewhat overconfident with 1 dent.
- Retrained data: `N=200000 W=9 SEED=2 node research/brain/make-data.mjs` (200,007 crashes), then `train.py` with its defaults; best epoch 22, temperature 1.125. On its own 40,002 held-out crashes, reported in the mixed way it was trained on: 73.5% right, 37.2% above 80% sure, 87.9% of those right (`node research/brain/heldout.mjs varied <weights>`). This is not the same test as the 75.8%, because the reports are poorer.
- The 20,007-crash test was first run by mistake with 3 workers, which draws a partly different set of crashes. It gave the same conclusions (1 dent, sure reads right: 81.1% shipped, 85.5% retrained). The table is the run the plan asked for.

### Physics search with only 1 dent per car

`FIND=1 N=300 SEED=91000 node research/brain/sparse.mjs`: 306 fresh crashes, all vehicles and roads, the app's settings (300 x 6, reject above 1.0). Both columns use the same crashes.

| | Full evidence | Deepest dent only |
|---|---|---|
| Honest "I was stopped" claims rejected | 5 of 207 (2.4%, 95% range 0.8 to 5.5%) | 5 of 207 (2.4%, 0.8 to 5.5%) |
| False claims caught | 148 of 405 (36.5%) | 151 of 405 (37.3%) |
| Honest rejected, as the app words it | 4 of 207 | 2 of 207 |
| False caught, as the app words it | 143 of 405 | 137 of 405 |
| Best fit is the true story | 198 of 306 | 197 of 306 |

"As the app words it" leaves out crashes where no story fits (best misfit above 3.2): there the app says so and rejects nobody. Three honest claims were rejected with both kinds of evidence, two only with full evidence and two only with 1 dent. So in this test tapping one dent did not make honest drivers more likely to be rejected, though a small difference would not show with 207 claims. In 50 of the 306 crashes the full evidence was already one dent per car.

## Limits

- Trained only on Dent's own simulator. Real crashes have crumple zones, braking, kerbs, bounces, people moving cars after the crash and messy memories, so real-world accuracy will be lower than these numbers. It has never been tested on a real crash.
- It knows only the three car types and three road types it was trained on.
- "Stopped" means exactly 0 m/s in training. A car creeping at a few km/h is in a grey zone and the network cannot tell it from stopped (see above).
- It gives a guess with a probability, not a verdict. The physics search is what checks a story against the evidence.

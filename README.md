# Dent

Two cars, two stories, one set of dents. Dent checks which story the metal supports.

![Dent](docs/hero.gif)

<!-- TODO: replace the Live demo URL once the site is deployed, and add the video link. -->
[**Live demo**](https://dent.vercel.app) | **Video** (coming) | [MIT licence](LICENSE)

## The problem
Many minor collisions have no witness and no camera. Both drivers can say "I was stopped". What is left is bent metal and the places where the cars came to rest.

## How it works
![Evidence goes to a neural network, then a physics search, then a verdict](docs/how-it-works.svg)

1. You tap the dents on two 3D cars and drag both cars to where they stopped.
2. A neural network gives an instant first read of each story (`src/brain.ts`). It was trained on 200,000 simulated crashes and runs on the phone in about 0.1 ms.
3. The physics search simulates thousands of 3D crashes for each of three stories: red was stopped, yellow was stopped, both were moving. It searches 21 unknowns (speeds, angle, steering, braking, grip, weight, stiffness and more).
4. The app says whether the dents back the driver up, do not back them up, or are too close to call. A story is rejected only if it fits clearly worse than the best one (gap over 0.75). If no crash it tries ends like the evidence, it asks you to check the dents and stopping places.

## Try it
Live demo: https://dent.vercel.app <!-- TODO: confirm URL -->

Run it yourself:

```
npm install
npm run dev
```

Then open http://localhost:5230.

`npm run build` writes static files to `dist`, which any static host can serve. No API key and no server are needed.

## What's inside
| Path | What it does |
|---|---|
| `src/crash3d.ts` | 3D crash engine. Each car is a rigid body with a shell of about 80 points that crush and stay crushed, four sprung tyres, wheels that jam when metal bends into them, a roof that can hit the road, second hits, and rolling when a wheel catches a kerb or soft ground. |
| `src/infer3d.ts` | Searches for crashes with the same dents and stopping places, once per story, and scores them. |
| `src/features.ts` | Turns the evidence into the fixed list of numbers the network reads. |
| `src/brain.ts` | The neural network: 156 inputs, two hidden layers of 128, story probabilities and impact speeds. Weights in `public/brain.json` (290 KB). |
| `src/worker.ts` | Runs the search in Web Workers, one per story, so the page stays responsive. |
| `src/main.ts` | The app: the steps, the tapping and dragging, and the wording of the result. |
| `src/stage.ts` | Three.js scene: night street, lights and camera. |
| `src/car.ts` | Loads the car model, shapes it into car, SUV or van, and draws the dents. |
| [`research/`](research/README.md) | Test scripts and earlier prototypes. |

## How we tested it
- `node research/real3d.mjs`: three real staged crashes (RICSAC, 1978, US DOT). The true story fit best in tests 8 and 12. In test 4 it came first in one run and a close second (2.44 against 2.33) after a later timing change. No true story would be rejected. Positions and dents were read by eye off published figures, and the engine was developed while looking at these tests, so this is not an independent check.
- `SEED=20000 MS=330000 N=20 node research/trust.mjs`: 108 new simulated crashes with blurred human-like input, not used to choose any setting: 1 of 63 honest "I was stopped" claims rejected, 54 of 153 false ones caught. Only 8 of the crashes included a flip. The same physics made and judged the crashes, so real life will be harder.
- `node research/flip.mjs`, `flipfind.mjs`: cars can end on their side or roof, and the search can find such crashes.
- Speeds are rough, so the app uses words, not numbers.
- Neural network (`research/brain/RESULTS.md`): on 40,000 held-out simulated crashes it names who was stopped 75.8% of the time (chance is 33%). When it is above 80% sure (44% of crashes) it is right 89.1% of the time. Most misses are crashes where the slower car was barely moving. It has never seen a real crash, so the physics search makes the final call.

## Responsible by design
- Runs on your device. Crash evidence is not uploaded.
- Shows speed as words, not numbers.
- Rejects a story only on a large gap. Close calls are reported as too close to call.
- False blame is measured: 1 of 63 honest "I was stopped" claims was rejected in simulated tests.
- It does not decide fault and is not evidence for a court. The result screen says it is an estimate, not proof of fault.

## Limits
Not covered: more than two vehicles, walls, poles, slopes, motorbikes, people, airborne crashes, drivers steering on purpose after the hit. It does not decide fault and is not evidence for a court.

## Earlier version
`src/engine.ts` and `src/cases.ts` come from the first, flat version. The 3D code still uses a few helpers from `engine.ts`, and `real3d.mjs` reads the test data in `cases.ts`.

## Team
Sumedh (lead), Aaron, Evan, Sunaina, Tanvi.

## Credits
- Car: "Car" by Quaternius, CC0. https://poly.pizza/m/unqqkULtRU
- SUV: "SUV" by Quaternius, CC0. https://poly.pizza/m/xsMtZhBkxL
- Van: "Generic Van" by PuKkBuMXDD, CC BY (Creative Commons Attribution, via Poly Pizza). https://poly.pizza/m/BbRojf2v3H
  All three changed: merged per part, bodywork smoothed with crease-aware Loop subdivision (panels smooth, feature lines crisp), re-materialed, subdivided so they dent (`research/pack-vehicles.mjs`, `src/car.ts`).
- Sky light: "Wide Street 02" HDRI by Sergej Majboroda, Poly Haven, CC0 (sun disc clipped in code). https://polyhaven.com/a/wide_street_02
- Asphalt: Poly Haven, CC0 (lightened for daylight). Trees, kerbs, lines and bollards are made in code.
- Older night assets still in `public/`, unused: "Car Concept" (Khronos glTF Sample Assets, CC BY 4.0, from a CC0 model by Unity Fan), Hansaplatz HDRI (Poly Haven, CC0).
- Font: Archivo, OFL. Sounds are generated in code.

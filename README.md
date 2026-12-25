# Dent

Which story fits the dents? Two drivers both say "I was stopped". Dent checks which story fits the damage.

![Dent](docs/hero.gif)

<!-- TODO: add the video link. -->
[**Live demo**](https://dent-green.vercel.app) | **Video** (coming) | [MIT licence](LICENSE)

## The problem
After a small crash, both drivers may say "I was stopped". Sometimes there is no camera and no witness. What is left is the damage and the places where the cars came to rest.

This happens in real claims. After a collision in the UK in May 2025, a driver sent their insurer damage photos, a map and a diagram of both cars; the other side told a different story, nothing had filmed it, and the insurer split the blame 50/50 ([Financial Ombudsman Service, DRN-5934579](https://www.financial-ombudsman.org.uk/decision/DRN-5934579.pdf)).

## How it works
![Evidence goes to a neural network, then a physics search, then a verdict](docs/how-it-works.svg)

1. You tap the dents on two 3D cars and drag both cars to where they ended up.
2. A neural network gives an instant first read of each story (`src/brain.ts`). It was trained on 200,000 simulated crashes. Each guess takes about 0.06 to 0.1 ms in our Node tests.
3. The physics search simulates thousands of 3D crashes for each of three stories: red was stopped, yellow was stopped, both were moving. It looks for crashes that leave similar dents and end in similar places. It searches 21 unknowns (speeds, angle, steering, braking, grip, weight, stiffness and more).
4. The app says whether the dents back the driver up, do not back them up, or are too close to call. A story is rejected only if it fits more than 1.0 worse than the best one (lower fit score is better). If two stories fit about as well, it suggests adding missed dents or placing the cars more exactly. If no crash it tries ends like the evidence, it says "Something doesn't add up" and asks you to check the dents and positions.

## Try it
Live demo: https://dent-green.vercel.app

Run it yourself:

```
npm install
npm run dev
```

Then open http://localhost:5230. The "Try an example" button on the first screen loads a simulated crash and shows its result at once. Pick Red to see a clear answer.

`npm run build` writes static files to `dist`, which any static host can serve. No API key and no server are needed.

## What's inside
| Path | What it does |
|---|---|
| `src/crash3d.ts` | 3D crash engine. Each car has a shell of 66 points that crush and stay crushed. It also models four sprung tyres, wheels that jam when metal bends into them, a roof that can hit the road, second hits and rollovers. |
| `src/infer3d.ts` | Searches for crashes with similar dents and stopping places, once per story, and scores how close each gets. |
| `src/features.ts` | Turns the evidence into the fixed list of numbers the network reads. |
| `src/brain.ts` | The neural network: 156 inputs, two hidden layers of 128, story probabilities and impact speeds. Weights in `public/brain.json` (290 KB). |
| `src/worker.ts` | Runs the search in Web Workers, one per story, so the page stays responsive. |
| `src/main.ts` | The app: the steps, the tapping and dragging, and the wording of the result. |
| `src/overlap.ts` | Warns when the two cars are placed on top of each other. |
| `src/stage.ts` | Three.js scene: sunny daytime crossroads, lights and camera. |
| `src/car.ts` | Loads the car model, shapes it into car, SUV or van, and draws the dents. |
| [`research/`](research/README.md) | Test scripts and earlier prototypes. |

## How we tested it
- **Overall:** in three fresh simulated tests with the shipped settings (seeds 30000, 90000 and 91000, below), 8 of 423 honest "I was stopped" claims were wrongly rejected and 316 of 889 false claims were caught.
- `node research/real3d.mjs`: three real staged crashes (RICSAC, 1978, US DOT). The true story fit best in tests 8 and 12. In test 4 it came second (2.83 against 1.91, lower is better), just inside the 1.0 limit. No true story was rejected. This script uses a longer search (900 x 9) than the app (300 x 6). Positions and dents were read by eye off published figures, and the engine was developed while looking at these tests, so this is not an independent check.
- `SEED=30000 MS=330000 N=20 FN=300 FR=6 node research/trust.mjs`: 200 new simulated crashes with blurred human-like input, from a seed not used for any choice. With the shipped settings (search population 300, 6 rounds, reject when more than 1.0 worse than the best): 1 of 116 honest "I was stopped" claims wrongly rejected, 91 of 284 false claims caught. The other 193 false claims were not caught. This is deliberate: we would rather miss a false claim than reject an honest driver. Only cars and SUVs on one road type were used here. 14 of the 200 crashes included a flip. The same physics made and judged the crashes, so real life will be harder.
- The 1.0 threshold and the 300 x 6 search size were chosen on a separate earlier run (`SEED=20000`, 182 crashes: 2 of 111 honest claims rejected, 94 of 253 false claims caught at 1.0). An older version (population 600, 8 rounds, threshold 0.75) scored 1 of 63 honest rejected and 54 of 153 false caught on 108 crashes.
- `node research/agree.mjs`: 150 more simulated crashes with cars, SUVs and vans on dry, wet and sandy roads, with the shipped settings (seed 90000): 2 of 100 honest claims wrongly rejected, 77 of 200 false claims caught. With a van involved: 1 of 59 and 41 of 97. Wet: 1 of 34 and 22 of 64. Sandy: 0 of 36 and 30 of 76. On the same crashes the network picked the right story 117 times and the best physics fit was right 97 times. The network learned from this same crash generator, so that comparison favours it.
- What the honest drivers in that run would see on screen: 97 of 100 "Too close to call", 1 "Story doesn't fit", 2 "Something doesn't add up" and none "Story fits", because "both moving" nearly always fits about as well. The useful result is about the other driver: the other driver's claim was ruled out in 49 of those 100 crashes.
- `node research/edge.mjs`: 24 simulated crashes where one car reversed into a stopped one. The search only tries cars driving forwards, so the honest stopped driver got "Story doesn't fit" 15 times and "Something doesn't add up" 9 times. Do not use Dent when a car was reversing.
- `node research/selftest.mjs`: checks the crash engine (momentum, energy, symmetry, braking distance, time step). One known fault: metal pushed in deeper than 1.1 m springs back too much. 499 of 3,000 generated crashes got that deep (seed 777), 431 of them above 66 km/h closing speed. Fixing it means retraining the network and rerunning every test, so it is left for later.
- `FIND=1 N=300 SEED=91000 node research/brain/sparse.mjs`: 306 more simulated crashes with the shipped search, once with all dents and once with only the deepest dent on each car. 5 of 207 honest claims were rejected both times. False claims caught: 148 of 405 with all dents, 151 of 405 with one.
- `node research/glass.mjs`: an idea for later, not in the app. On 150 simulated crashes (seed 93000) we also gave the search the spot where the cars hit, which broken glass can show, blurred by 0.5 m. It ruled out the other driver's false claim in 56 of 100 crashes instead of 42, and rejected no honest driver either way. Honest drivers still mostly got "Too close to call" (96 of 100 instead of 97).
- `node research/flip.mjs`, `flipfind.mjs`: cars can end on their side or roof, and the search can find such crashes.
- Speeds are rough, so the app uses words, not numbers.
- Neural network (`research/brain/RESULTS.md`): on 40,000 held-out simulated crashes it picks the right story out of three 75.8% of the time (chance is 33%). When it is above 80% sure, which is 44% of crashes, it is right 89.1% of the time. With only one dent per car it is right 68.5% of the time, and 80.7% when it is above 80% sure, so it is too confident on thin evidence. Most misses are crashes where the slower car was barely moving. It has never seen a real crash, so the physics search makes the final call.

## Responsible by design
- Runs on your device. Crash evidence is not uploaded.
- Shows speed as words, not numbers.
- Rejects a story only when it fits clearly worse than the best one. Close calls are reported as too close to call.
- Wrong rejections are measured: across three fresh simulated tests, 8 of 423 honest "I was stopped" claims were wrongly rejected.
- The team used Claude (Anthropic) as an AI coding assistant to help write code and docs. Dent itself runs no chatbot or cloud model.
- It does not decide fault and is not evidence for a court. The result screen says it is an estimate, not proof of fault.

## Limits
Not covered: reversing cars, more than two vehicles, walls, poles, slopes, motorbikes, people, airborne crashes, drivers steering on purpose after the hit. It does not decide fault and is not evidence for a court.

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
- Older model still in `public/`, unused: "Car Concept" (Khronos glTF Sample Assets, CC BY 4.0, from a CC0 model by Unity Fan).
- Font: Archivo, OFL. Sounds are made in code.

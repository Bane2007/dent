# Dent
Two cars crash, two drivers tell two stories. Tap the dents, put the cars where they stopped, and Dent simulates thousands of 3D crashes to see which story could leave that evidence. Runs in the browser: no key, no server, nothing uploaded.

- Run: `npm install`, `npm run dev`, open http://localhost:5230
- Build: `npm run build` (static files in `dist`, any free host)

## How it works
- `src/crash3d.ts`: 3D crash engine. Each car is a rigid body with a shell of about 80 points that crush and stay crushed, four sprung tyres, wheels that jam when metal bends into them, a roof that can hit the road, second hits, and rolling when a wheel catches a kerb or soft ground.
- `src/infer3d.ts`: searches 21 unknowns (speeds, angle, steering, braking, grip, weight, stiffness and more) for crashes with the same dents and stopping places, once per story.
- A story is rejected only if it fits clearly worse than the best one (gap over 0.75).

## Tests
- `node research/real3d.mjs`: three real staged crashes (RICSAC, 1978, US DOT). The true story fit best in tests 8 and 12. In test 4 it came first in one run and a close second (2.44 against 2.33) after a later timing change. No true story would be rejected. Positions and dents were read by eye off published figures, and the engine was developed while looking at these tests, so this is not an independent check.
- `SEED=20000 MS=330000 N=20 node research/trust.mjs`: 108 new simulated crashes with blurred human-like input, not used to choose any setting: 1 of 63 honest "I was stopped" claims rejected, 54 of 153 false ones caught. Only 8 of the crashes included a flip. The same physics made and judged the crashes, so real life will be harder.
- `node research/flip.mjs`, `flipfind.mjs`: cars can end on their side or roof, and the search can find such crashes.
- Speeds are rough, so the app uses words, not numbers.

## Not covered
More than two vehicles, walls, poles, slopes, motorbikes, people, airborne crashes, drivers steering on purpose after the hit. It does not decide fault and is not evidence for a court.

## Older version
`src/engine.ts`, `src/cases.ts`, `research/check.mjs`, `picks.mjs`: the first, flat version, kept for comparison.

## Credits
- Car: "Car Concept", Khronos glTF Sample Assets, CC BY 4.0, from a CC0 model by Unity Fan. Changed: logos, interior and textures removed, simplified, stretched for SUV and van.
- Night street (Hansaplatz) and asphalt: Poly Haven, CC0. Font: Archivo, OFL. Sounds are generated in code.

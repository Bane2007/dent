# Dent: Devpost story (draft for Tanvi to check)

Every claim below must match the app or the README. Tanvi: cut anything you cannot see working.

## Name
Dent

## Tagline
Two cars, two stories, one set of dents. Dent checks which story the metal agrees with.

## Inspiration
After a small crash, both drivers often say the same thing: "I was stopped." There is no camera and no witness. What is left is bent metal and where the cars ended up. Insurers and police read that by eye. We wanted a tool anyone could use on a phone at the roadside to check whether a story is even possible.

## What it does
- You tap where each car is dented and drag both cars to where they stopped.
- Each driver picks a story, such as "I was stopped" or "I was turning left".
- Dent simulates thousands of 3D crashes for each story and finds the ones that leave the same dents and the same stopping places.
- If a story fits clearly worse than the best one, Dent says "The dents don’t back you up." If two stories fit about as well, it says "Too close to call", shows how well each of the three stories fits, and says what would settle it. If no crash it tries ends like the evidence, it asks you to check the dents and stopping places.
- It does not decide fault. It tells you which stories the physics can and cannot support.

## How we built it
- A 3D crash engine written for this project (`src/crash3d.ts`). Each car is a rigid body with a shell of about 80 points that crush and stay crushed, four sprung tyres, wheels that jam when metal bends into them, a roof that can hit the road, second hits, and rolling when a wheel catches a kerb or soft ground.
- A search over 21 unknowns (speeds, angle, steering, braking, grip, weight, stiffness and more) that runs once per story (`src/infer3d.ts`), in a Web Worker so the page stays smooth.
- Three.js for the scene, TypeScript and Vite for the app. It runs fully in the browser: no key, no server, nothing uploaded.

## How AI is used, and how we keep it responsible
- A neural network trained on 200,000 crashes from our own simulator gives an instant first read: how likely each story is, and rough impact speeds. On 40,000 held-out crashes it names who was stopped 75.8% of the time (chance is 33%), and 89.1% of the time when it is above 80% sure. It runs on the phone in about 0.1 ms.
- Then Dent uses simulation-based inference: instead of guessing from photos, it searches for crashes that could have produced the evidence and compares how well each story can explain it.
- We do not use a chatbot or send anyone's data to a model. Crash evidence never leaves the phone.
- It only rejects a story when the gap is large (over 0.75 in fit score). Close calls are reported as "Too close to call", never as a verdict.
- Speeds are rough, so the app shows words, not numbers, to avoid false precision.
- It states plainly that it is not evidence for a court.

## How we tested it
- 108 new simulated crashes with blurred, human-like input, none used to tune any setting: 1 of 63 honest "I was stopped" claims was wrongly rejected, and 54 of 153 false claims were caught.
- Three real staged crashes from a 1978 US DOT study (RICSAC). The true story fit best in two of them and came a close second in the third. No true story was rejected. These positions were read by eye from published figures and we looked at these tests while building, so we treat them as a sanity check, not proof.
- [Aaron: results from 10 people trying it go here.]
- [Evan: phone test results go here.]

## Challenges
- Making dents that stay dented and wheels that jam, without a full physics library, fast enough to run thousands of times on a phone.
- Being honest about uncertainty. We added the "clearly worse" rule and measured how often honest drivers get wrongly blamed.

## What we are proud of
- It runs in the browser with no server. [Evan: add measured time per check on a phone.]
- An honest driver is very rarely rejected (1 in 63 in our test).
- It can handle cars ending on their side or roof.

## What we learned
- A fair tool often has to say "the dents alone can’t settle it". Catching every lie would mean wrongly blaming honest people.
- Testing on crashes the model never saw changed our numbers more than any feature did.

## What's next
- Walls, poles and slopes.
- Photo input for dents.
- Testing on more real crash data with someone who reconstructs crashes for a living.

## Limits
More than two vehicles, walls, poles, slopes, motorbikes, people, airborne crashes and drivers steering on purpose after the hit are not covered. The same physics made and judged the simulated test crashes, so real life will be harder.

## Built with
TypeScript, Three.js, Vite, Web Workers, WebGL

## Credits
Car model "Car Concept" (Khronos glTF Sample Assets, CC BY 4.0, from a CC0 model by Unity Fan), Poly Haven night street and asphalt (CC0), Archivo font (OFL). Sounds are generated in code.

## TL;DR
- Draft Devpost text for Dent, ready for Tanvi's 18:00 check.
- All numbers come from the README tests. Aaron and Evan's results still need adding.
- AI is described honestly as simulation-based inference, not a chatbot.

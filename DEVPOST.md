# Dent

## Tagline
Which story fits the dents? Two drivers both say "I was stopped". Dent checks which story fits the damage.

## Links
- Live demo: https://dent-green.vercel.app
- Code: https://github.com/Bane2007/dent

## Inspiration
After a small crash, both drivers may say the same thing: "I was stopped." Sometimes there is no camera and no witness. What is left is the damage and the places where the cars ended up.

This happens in real claims. After a collision in the UK in May 2025, a driver sent their insurer photos of the damage, a map and a diagram of where both cars were. The other side told a different story and nothing had filmed the hit. The insurer split the blame 50/50 (Financial Ombudsman Service, decision DRN-5934579: https://www.financial-ombudsman.org.uk/decision/DRN-5934579.pdf). We have not tested Dent on that case, but it uses the same kind of evidence.

We wanted a tool anyone could use on a phone at the roadside to check which story fits the damage.

## What it does
Dent checks the claim "I was stopped" against the damage to two cars.

1. Tap where each car is dented.
2. Drag both cars to where they ended up.
3. Choose which driver says "I was stopped."
4. Read the result: "Story fits", "Story doesn't fit" or "Too close to call". A replay shows the crash.

A neural network gives a quick first read. Then a physics search simulates thousands of 3D crashes for each of three stories: red was stopped, yellow was stopped, or both were moving. It looks for crashes that leave similar dents and end in similar places. The physics search makes the final call.

Dent rejects a story only when it fits clearly worse than the best one. If two stories fit about as well, it says "Too close to call", shows how well each of the three stories fits, and suggests adding missed dents or placing the cars more exactly. If no crash it tries ends like the evidence, it says "Something doesn't add up" and asks you to check the dents and positions.

A "See an example" button on the first screen loads a simulated crash and shows its result at once. Pick Red to see a clear answer.

Dent does not decide fault. The result is an estimate, not proof.

## How we built it
- A 3D crash engine written for this project (`src/crash3d.ts`). Each car has a shell of 66 points that crush and stay crushed. It also models tyres, jammed wheels, second hits and rollovers.
- A search over 21 unknowns (speeds, angle, steering, braking, grip, weight, stiffness and more) that runs once per story (`src/infer3d.ts`). It runs in the background of the browser so the page stays smooth.
- Three.js for the scene, TypeScript and Vite for the app. It runs fully in the browser: no key, no server, nothing uploaded.

## How AI is used, and how we keep it responsible
- A neural network trained on 200,000 crashes from our own simulator gives a quick first read: how likely each story is, and rough impact speeds. On 40,000 held-out simulated crashes it picks the right story out of three 75.8% of the time (chance is 33%). When it is above 80% sure, which is 44% of crashes, it is right 89.1% of the time. With only one dent per car it is less reliable: 68.5% right, and 80.7% when it is above 80% sure. Each guess takes about 0.06 to 0.1 ms in our Node tests.
- Then a physics search looks for crashes that could have left this damage and compares the three stories. This is called simulation-based inference. The search works from the evidence, not from the network's guess.
- We do not use a chatbot or send anyone's data to a model. Crash evidence never leaves the phone.
- It rejects a story only when it fits clearly worse than the best one. Close calls are reported as "Too close to call", never as a verdict.
- Speeds are rough, so the app shows words, not numbers.
- The result screen always says "Not proof of fault". Dent is not evidence for a court.
- The team used Claude (Anthropic) as an AI coding assistant to help write code and docs. Dent itself runs no chatbot or cloud model.

## How we tested it
- **Overall:** in three fresh simulated tests with the shipped settings, 8 of 423 honest "I was stopped" claims were wrongly rejected, and 316 of 889 false claims were caught.
- **Test 1:** 200 new simulated crashes with blurred, human-like input, from a seed not used for any choice. 1 of 116 honest "I was stopped" claims was wrongly rejected. 91 of 284 false claims were caught. The other 193 were not. We chose to miss a false claim rather than reject an honest driver.
- The reject rule and the search size were chosen on a separate earlier run of 182 crashes (2 of 111 honest claims rejected, 94 of 253 false claims caught).
- Test 1 covered cars and SUVs on one road type. 14 of the 200 crashes included a flip.
- **Test 2:** 150 more simulated crashes with cars, SUVs and vans on dry, wet and sandy roads. 2 of 100 honest claims were wrongly rejected. 77 of 200 false claims were caught.
- In test 2, 97 of 100 honest drivers would see "Too close to call", because "both moving" often fits about as well. Dent helps most by ruling out the other driver's claim, which it did in 49 of those 100 crashes.
- **Test 3:** 306 more simulated crashes. 5 of 207 honest claims were wrongly rejected and 148 of 405 false claims were caught. With only one dent per car reported, it was again 5 of 207.
- Dent does not work when a car was reversing. The search only tries cars driving forwards. In 24 simulated crashes where one car backed into a stopped one, it never gave the stopped driver a fair answer.
- The same physics made and judged all of these crashes, so real life will be harder.
- Three real staged crashes from a 1978 US DOT study (RICSAC). The true story fit best in two of them and came second in the third. No true story was rejected. These positions were read by eye from published figures and we looked at these tests while building, so we treat them as a sanity check, not proof.

## Challenges
- Making dents that stay dented and wheels that jam, without a full physics library, fast enough to run thousands of times in a browser.
- Deciding when to say "Too close to call". We added the "clearly worse" rule and measured how often honest drivers get wrongly rejected.

## What we are proud of
- It runs in the browser with no server.
- Across three fresh simulated tests, 8 of 423 honest claims were wrongly rejected.
- It accepts cars that end on their side or roof.

## What we learned
- A fair tool often has to say "the dents alone can't settle it". Catching every false claim would mean wrongly rejecting honest drivers.

## What's next
- Asking where the broken glass landed, which shows where the cars hit. In a separate first test on 150 other simulated crashes, this ruled out the other driver's false claim in 56 of 100 cases, against 42 of 100 without it on the same crashes, with no honest driver rejected. It is not in the app yet.
- Reversing cars, then walls, poles and slopes.
- Photo input for dents.
- Testing on more real crash data with someone who reconstructs crashes for a living.

## Limits
Reversing cars, more than two vehicles, walls, poles, slopes, motorbikes, people, airborne crashes and drivers steering on purpose after the hit are not covered. The same physics made and judged the simulated test crashes, so real life will be harder.

## Built with
TypeScript, Three.js, Vite, Web Workers, WebGL

## Credits
- Car: "Car" by Quaternius, CC0. https://poly.pizza/m/unqqkULtRU
- SUV: "SUV" by Quaternius, CC0. https://poly.pizza/m/xsMtZhBkxL
- Van: "Generic Van" by PuKkBuMXDD, CC BY (Creative Commons Attribution, via Poly Pizza). https://poly.pizza/m/BbRojf2v3H
- Sky light: "Wide Street 02" HDRI by Sergej Majboroda, Poly Haven, CC0. https://polyhaven.com/a/wide_street_02
- Asphalt: Poly Haven, CC0. Trees, kerbs, lines and bollards are made in code.
- Font: Archivo, OFL. Sounds are made in code.

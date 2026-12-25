# Dent

## Tagline
Two drivers both say "I was stopped". Dent checks which story the dents support. In simulated tests it ruled out the false story in 49 of 100 crashes while rejecting only 2 of 100 honest claims.

## Links
- Live demo: https://dent-green.vercel.app
- Code: https://github.com/Bane2007/dent
- Video: VIDEO_URL

## Inspiration
After a small crash, both drivers may say the same thing: "I was stopped." Sometimes there is no camera and no witness. What is left is the damage and the places where the cars ended up.

This happens in real claims. After a collision in the UK in May 2025, a driver sent their insurer photos of the damage, a map and a diagram of where both cars were. The other side told a different story and nothing had filmed the hit. The insurer split the blame 50/50 (Financial Ombudsman Service, decision DRN-5934579: https://www.financial-ombudsman.org.uk/decision/DRN-5934579.pdf). We have not tested Dent on that case, but it uses the same kind of evidence.

We wanted a tool anyone could use on a phone at the roadside to check which story fits the damage.

## What it does
Dent checks the claim "I was stopped" against the damage to two cars. When both drivers say it, Dent can often rule out the false story: in simulated tests it did so in 49 of 100 crashes while wrongly rejecting only 2 of 100 honest drivers. Without a camera or witness, that is a fairer starting point than a 50/50 split.

1. Tap where each car is dented.
2. Drag both cars to where they ended up.
3. Choose which driver says "I was stopped."
4. Read the result: "Story fits", "Story doesn't fit" or "Too close to call". A replay shows the crash.

A neural network gives a quick first read. Then a physics search simulates thousands of 3D crashes for each of three stories: red was stopped, yellow was stopped, or both were moving. It looks for crashes that leave similar dents and end in similar places. The physics search makes the final call.

The numbers behind it: the network was trained on 200,000 simulated crashes; one check replays a few thousand 3D crashes in the browser (2,906 in the example); Dent was tested on 656 fresh simulated crashes.

Dent rejects a story only when it fits clearly worse than the best one. If two stories fit about as well, it says "Too close to call", shows how well each of the three stories fits, and suggests adding missed dents or placing the cars more exactly. If no crash it tries ends like the evidence, it says "Something doesn't add up" and asks you to check the dents and positions.

A "See an example" button on the first screen loads a simulated crash and shows its result at once. Choose Red as the stopped driver to see a clear answer.

Dent does not decide fault. The result is an estimate, not proof.

## How we built it
- A 3D crash engine written for this project (`src/crash3d.ts`). Each car has a shell of 66 points that crush and stay crushed. It also models tyres, jammed wheels, second hits and rollovers.
- A search over 21 unknowns (speeds, angle, steering, braking, grip, weight, stiffness and more) that runs once per story (`src/infer3d.ts`). It runs in the background of the browser so the page stays smooth.
- Three.js for the scene, TypeScript and Vite for the app. It runs fully in the browser: no key, no server, nothing uploaded.

## How AI is used, and how we keep it responsible
- A neural network trained on 200,000 crashes from our own simulator gives a quick first read: how likely each story is, and rough impact speeds. On 40,000 held-out simulated crashes it picks the right story out of three 75.8% of the time (chance is 33%). When it is above 80% sure, which is 44% of crashes, it is right 89.1% of the time. With only one dent per car it is less reliable: 68.5% right, and 80.7% when it is above 80% sure. Each guess takes about 0.06 to 0.1 ms in our Node tests.
- Then a physics search looks for crashes that could have left this damage and compares the three stories. The search works from the evidence, not from the network's guess.
- On 150 test crashes the network picked the right story 117 times and the best physics fit 97. The network learned from the same simulator that made these test crashes, so that comparison favours it, and it has never seen a real crash. The physics makes the final call.
- We do not use a chatbot or send anyone's data to a model. Crash evidence never leaves the phone.
- It rejects a story only when it fits clearly worse than the best one. Close calls are reported as "Too close to call", never as a verdict.
- Speeds are rough, so the app shows words, not numbers.
- The result screen always says "Not proof of fault". Dent is not evidence for a court.
- The team used Claude (Anthropic) as an AI coding assistant to help write code and docs. Dent itself runs no chatbot or cloud model.

## How we tested it
- **Overall:** in three fresh simulated tests (656 crashes) with the shipped settings, 8 of 423 honest "I was stopped" claims were wrongly rejected and 316 of 889 false claims were caught. We chose to miss a false claim rather than reject an honest driver. The reject rule was tuned on a separate earlier run.
- **Honest driver's view:** in test 2, 97 of 100 honest drivers saw "Too close to call", because "both moving" often fits about as well. Dent still ruled out the other driver's false claim in 49 of those 100 crashes.
- **Reversing:** Dent only tries cars driving forwards. In 24 crashes where one car backed into a stopped one, it never gave the stopped driver a fair answer.
- **Real crashes:** three staged crashes from a 1978 US DOT study (RICSAC). The true story fit best in two and came second in the third. None was rejected. Positions were read by eye from published figures, and the engine was built while looking at these tests, so this is a sanity check, not an independent test.
- The same physics made and judged the simulated crashes, so real life will be harder. Full figures and the commands to rerun them are in the README.

## Challenges
- Making dents that stay dented and wheels that jam, without a full physics library, fast enough to run thousands of times in a browser.
- Deciding when to say "Too close to call". We added the "clearly worse" rule and measured how often honest drivers get wrongly rejected.

## What we are proud of
- It runs in the browser with no server.
- A crash engine written from scratch, with lasting dents, jammed wheels and rollovers, fast enough to run thousands of crashes per check in a browser.
- Every test figure, including the failures (reversing, the 1.1 m dent fault), is published with the command to rerun it.

## What we learned
- A fair tool often has to say "the dents alone can't settle it". Catching every false claim would mean wrongly rejecting honest drivers.
- Most honest drivers get "Too close to call" because "both moving" fits about as well. The useful output is ruling out the other driver's false claim.

## What's next
- Asking where the broken glass landed, which shows where the cars hit. In a separate first test on 150 other simulated crashes, this ruled out the other driver's false claim in 56 of 100 cases, against 42 of 100 without it on the same crashes, with no honest driver rejected. It is not in the app yet.
- Reversing cars, then walls, poles and slopes.
- Photo input for dents.
- Testing on more real crash data with someone who reconstructs crashes for a living.

## Limits
Reversing cars, more than two vehicles, walls, poles, slopes, motorbikes, people, airborne crashes and drivers steering on purpose after the hit are not covered. The same physics made and judged the simulated test crashes, so real life will be harder. One known engine fault: dents deeper than 1.1 m spring back too much (499 of 3,000 generated crashes, mostly above 66 km/h).

## Built with
TypeScript, Three.js, Vite, Web Workers, WebGL. Python and NumPy to train the network.

## Team
Sumedh (lead), Aaron, Evan, Sunaina, Tanvi.

## Credits
- Car: "Car" by Quaternius, CC0. https://poly.pizza/m/unqqkULtRU
- SUV: "SUV" by Quaternius, CC0. https://poly.pizza/m/xsMtZhBkxL
- Van: "Generic Van" by PuKkBuMXDD, CC BY (Creative Commons Attribution, via Poly Pizza). https://poly.pizza/m/BbRojf2v3H
- Sky light: "Wide Street 02" HDRI by Sergej Majboroda, Poly Haven, CC0. https://polyhaven.com/a/wide_street_02
- Asphalt: Poly Haven, CC0. Trees, kerbs, lines and bollards are made in code.
- Font: Archivo, OFL. Sounds are made in code.

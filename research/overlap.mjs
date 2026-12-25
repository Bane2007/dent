// How deep do the cars' outlines overlap where simulated crashes really end? Checks the 1 m limit in src/overlap.ts.
// Run: SEED=40000 N=200 node research/overlap.mjs
import { random } from '../src/engine.ts'; import { overlap, stacked } from '../src/overlap.ts'; import { makeCase } from './brain/gen.mjs'
const N = +(process.env.N ?? 200), r = random(+(process.env.SEED ?? 40000)), D = []; let flat = 0, blocked = 0
const at = (x, y, h) => overlap({ a: { L: 4, W: 2, H: 1 }, b: { L: 4, W: 2, H: 1 }, restA: { x: 0, y: 0, h: 0, lie: 'wheels' }, restB: { x, y, h, lie: 'wheels' } })
for (const [got, want] of [[at(0, 0, 0), 2], [at(4, 0, 0), 0], [at(3.5, 0, 0), .5], [at(2.5, 0, Math.PI / 2), .5], [at(9, 0, 1), -1]]) if (want < 0 ? got >= 0 : Math.abs(got - want) > 1e-9) throw new Error(`overlap: ${got}, expected ${want}`)
for (let k = 0; D.length < N; k++) { const c = makeCase(r, k % 3); if (!c) continue; D.push(overlap(c.e)); flat += +(c.e.restA.lie === 'wheels' && c.e.restB.lie === 'wheels'); blocked += +stacked(c.e) }
D.sort((a, b) => a - b); const q = p => D[Math.min(N - 1, Math.floor(p * N))].toFixed(2)
console.log(`${N} endings, as a person would report them. Overlap in metres: median ${q(.5)}, 90% ${q(.9)}, 95% ${q(.95)}, 99% ${q(.99)}, most ${q(1)}`)
console.log(`the app would block ${blocked} of ${N} (${flat} had both cars on their wheels; only those can be blocked)`)

// Two kinds of crash the three stories do not cover. What does the app tell each driver?
//   reverse: A backs into B at 1 to 4 m/s, B is really stopped.   creep: A rolls at 0.3 to 2.4 m/s (below the 2.5 "both moving" needs) and is hit by B.
// node research/edge.mjs     3 threads, a few minutes. Shipped search (300 x 6) and shipped limits.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { makeCase } from './brain/gen.mjs'; import { find } from '../src/infer3d.ts'; import { random } from '../src/engine.ts'
const K = ['A', 'B', 'both'], GAP = 1, POOR = 3.2, N = 24
if (isMainThread) { const jobs = []
  for (const [set, seed, truth, speed] of [['reverse', 4545, 1, r => -(1 + 3 * r())], ['creep', 4343, 0, r => .3 + 2.1 * r()]]) { const r = random(seed); for (let n = 0; n < N;) { const c = makeCase(r, truth, undefined, p => { p[0] = speed(r) }); if (c) { jobs.push({ set, e: c.e }); n++ } } }
  let next = 0; await Promise.all([0, 1, 2].map(() => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url)), go = () => { if (next >= jobs.length) return w.terminate().then(ok); const j = jobs[next++]; w.once('message', m => { j.m = m; go() }); w.postMessage(j.e) }; w.on('error', no); go() })))
  // the same rules as answer() in src/main.ts
  const verdict = (m, i) => { const b = Math.min(...m); return b > POOR ? 'does not add up' : m[i] - b > GAP ? 'story does not fit' : m.some((v, k) => k !== i && v - b <= GAP) ? 'too close to call' : 'story fits' }
  for (const [set, who] of [['reverse', ['A, who backed into B', 'B, really stopped']], ['creep', ['A, who was creeping', 'B, who drove into A']]]) for (const i of [0, 1]) { const c = {}; for (const j of jobs) if (j.set === set) { const v = verdict(j.m, i); c[v] = (c[v] ?? 0) + 1 }
    console.log(set.padEnd(8), (who[i] + ', says "I was stopped":').padEnd(46), Object.entries(c).map(([v, n]) => `${v} ${n}`).join(', ')) } }
else parentPort.on('message', e => parentPort.postMessage(K.map(k => find(e, k, 1, 300, 6).misfit)))

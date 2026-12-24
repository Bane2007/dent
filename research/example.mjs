// Builds the "Try an example" crash: a simulated crash where yellow was stopped (red was moving), blurred like a person would
// report it, that the app's own search (300 x 6) answers clearly. Saves the evidence and all three answers, so the
// example shows its verdict at once. Run: node research/example.mjs
import { find, film } from '../src/infer3d.ts'; import { random } from '../src/engine.ts'; import { makeCase, SPECS } from './brain/gen.mjs'
import { writeFileSync } from 'node:fs'
const GAP = 1, r = random(+(process.env.SEED ?? 77)), rd = v => Math.round(v * 1e4) / 1e4
for (let k = 0; k < 60; k++) { const c = makeCase(r, 1); if (!c) continue; const e = c.e
  if (e.restA.lie !== 'wheels' || e.restB.lie !== 'wheels' || e.a === e.b) continue   // keep it easy to read: on wheels, two different vehicles
  const A = ['A', 'B', 'both'].map(s => find(e, s, 1, 300, 6)), best = Math.min(...A.map(a => a.misfit))
  console.log(k, A.map(a => a.misfit.toFixed(2)).join(' '))
  if (A[1].misfit !== best || A[0].misfit - best <= GAP || best > 1.2) continue   // red's "I was stopped" must clearly not fit: most people tap Red first
  const out = A.map(a => ({ story: a.story, misfit: a.misfit, parts: a.parts, va: a.va, vb: a.vb, sims: a.sims, film: a.misfit >= 90 ? null : (({ frames, rest, hitAt, hitFrame }) => ({ frames: frames.map(f => f.map(q => q.map(rd))), rest: rest.map(q => ({ x: rd(q.x), y: rd(q.y), h: rd(q.h) })), hitAt: hitAt.map(rd), hitFrame }))(film(a.best, e)) }))
  writeFileSync('public/example.json', JSON.stringify({ e, type: [SPECS.indexOf(e.a), SPECS.indexOf(e.b)], answers: out, truth: { va: c.va, vb: c.vb } }))
  console.log('saved case', k, 'true speeds', c.va.toFixed(1), c.vb.toFixed(1)); process.exit(0) }
console.log('no clear case found'); process.exit(1)

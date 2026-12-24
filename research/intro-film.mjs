// Precomputes the opening crash so the first screen plays at once instead of waiting for a search.
// Same evidence as intro() in src/main.ts and the same search the app runs. Run: node research/intro-film.mjs
import { find, film } from '../src/infer3d.ts'
import { writeFileSync } from 'node:fs'
const car = { L: 4.5, W: 1.85, H: 1.42, m: 1500 }
const e = { a: { ...car }, b: { ...car }, dentsA: [{ x: 2.25, y: -.3, z: .55, d: .35 }], dentsB: [{ x: .6, y: .92, z: .6, d: .4 }], restA: { x: 0, y: 0, h: .2, lie: 'wheels' }, restB: { x: 4.6, y: -2.2, h: 1.1, lie: 'wheels' }, mu: [.6, .85], loose: 1.3 }
const f = find(e, 'both', 1, 600, 8), F = film(f.best, e), r = (v) => Math.round(v * 1e4) / 1e4
writeFileSync('public/intro.json', JSON.stringify({ frames: F.frames.map(fr => fr.map(c => c.map(r))), rest: F.rest.map(q => ({ x: r(q.x), y: r(q.y), h: r(q.h) })), hitAt: F.hitAt.map(r), hitFrame: F.hitFrame }))
console.log('misfit', f.misfit.toFixed(2), 'frames', F.frames.length)

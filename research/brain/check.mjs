// Checks the shipped brain end to end through src/brain.ts on brand-new crashes (seed never used in training), and times guess().
// node research/brain/check.mjs     env: N (default 1500), SEED (default 7)
import { makeCase } from './gen.mjs'; import { random } from '../../src/engine.ts'; import { loadBrain, guess } from '../../src/brain.ts'; import { features } from '../../src/features.ts'; import fs from 'node:fs'
const N = +(process.env.N ?? 1500), r = random(+(process.env.SEED ?? 7) * 1000 + 77), K = ['A', 'B', 'both']
globalThis.fetch = async () => ({ json: async () => JSON.parse(fs.readFileSync(new URL('../../public/brain.json', import.meta.url), 'utf8')) }); await loadBrain()
let ok = 0, n = 0, conf = 0, confOk = 0, mae = 0, ms = 0; const cm = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], dump = []
while (n < N) { const si = n % 3, c = makeCase(r, si); if (!c) continue; const t = performance.now(), q = guess(c.e); ms += performance.now() - t
  const p = K.map(k => q.p[k]), k = p.indexOf(Math.max(...p)); cm[si][k]++; ok += +(k === si); if (p[k] > .8) { conf++; confOk += +(k === si) } mae += (Math.abs(q.va - c.va) + Math.abs(q.vb - c.vb)) / 2 * 3.6
  if (dump.length < 50) dump.push({ f: [...features(c.e)], p, va: q.va, vb: q.vb }); n++ }
console.log(`fresh crashes ${n}: accuracy ${(ok / n).toFixed(4)}, confident>0.8 share ${(conf / n).toFixed(3)} acc ${(confOk / conf).toFixed(4)}, speed MAE ${(mae / n).toFixed(2)} km/h, guess() ${(ms / n).toFixed(3)} ms avg`)
console.log('confusion rows=truth', JSON.stringify(cm)); fs.writeFileSync(new URL('./data/parity.json', import.meta.url), JSON.stringify(dump))

// Rebuilds the held-out 20% of the training crashes from their seed (no data file needed) and scores a weight file through src/brain.ts, as the app runs it.
// node research/brain/heldout.mjs [careful|varied] [weights.json]     careful = the shipped weights' data (seed 1, 10 streams), varied = the retrained candidate's (seed 2, 9 streams)
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'
import { makeCase, CAREFUL, anyone } from './gen.mjs'; import { random } from '../../src/engine.ts'
const [mode = 'careful', file = fileURLToPath(new URL('../../public/brain.json', import.meta.url))] = process.argv.slice(2), old = mode === 'careful', SEED = old ? 1 : 2, WK = old ? 10 : 9, n = Math.ceil(200000 / WK), K = ['A','B','both']
if (isMainThread) { const R = []; let next = 0; const one = async () => { while (next < WK) { const w = next++; R.push(...await new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: w, argv: [mode, file] }).on('message', ok).on('error', no))) } }
  await Promise.all(Array.from({ length: 9 }, one)); const cm = [[0,0,0],[0,0,0],[0,0,0]]; let ok = 0, s = 0, so = 0, err = 0, ce = 0
  for (const [t, p, e] of R) { const k = p.indexOf(Math.max(...p)); cm[t][k]++; ok += k === t; err += e; ce -= Math.log(p[t] + 1e-12); if (p[k] > .8) { s++; so += k === t } }
  console.log(mode, 'held-out crashes', R.length, 'accuracy', (ok/R.length).toFixed(4), 'log loss', (ce/R.length).toFixed(4), 'above 80%', (s/R.length).toFixed(4), 'right', (so/s).toFixed(4), 'speed', (3.6*err/R.length).toFixed(2), JSON.stringify(cm), 'stored in weights', JSON.stringify(JSON.parse(fs.readFileSync(file)).test))
} else { globalThis.fetch = async () => ({ json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) }); const { loadBrain, guess } = await import('../../src/brain.ts'); await loadBrain()
  const w = workerData, r = random(SEED * 1000 + w), out = []; let k = 0
  while (k < n) { const si = k % 3, c = makeCase(r, si, old ? CAREFUL : anyone(r)); if (!c) continue; if (!old) for (let i = 0; i < 3; i++) c.report(anyone(r))
    const id = Math.fround(SEED * 1e6 + w * 1e5 + k); k++; if (id * 2654435761 % 2**32 / 2**32 >= .2) continue
    const g = guess(c.e); out.push([si, K.map(x => g.p[x]), (Math.abs(g.va - c.va) + Math.abs(g.vb - c.vb)) / 2]) }
  parentPort.postMessage(out) }

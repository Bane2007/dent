// Wider fairness test: all three vehicle types and road types. Also compares the network's first read with the physics search on the same crashes.
// node research/agree.mjs     env: N crashes per worker (default 15, 10 workers), SEED (default 90000). FN, FR, GAP default to what the app ships.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'
import { makeCase, SPECS, ROADS } from './brain/gen.mjs'; import { find } from '../src/infer3d.ts'; import { random } from '../src/engine.ts'; import { loadBrain, guess } from '../src/brain.ts'
const W = 10, K = ['A', 'B', 'both'], GAP = +(process.env.GAP ?? 1), FN = +(process.env.FN ?? 300), FR = +(process.env.FR ?? 6)
if (isMainThread) {
  const R = (await Promise.all(Array.from({ length: W }, (_, i) => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: i }).on('message', ok).on('error', no))))).flat()
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(R))
  const of = (a, f) => `${a.filter(f).length}/${a.length}`, claims = R.flatMap(c => [0, 1].map(s => ({ ...c, honest: c.truth === s, out: c.m[s] - Math.min(...c.m) > GAP })))
  for (const [n, f] of [['all', () => true], ['no van', c => !c.van], ['with a van', c => c.van], ['dry', c => c.road === 0], ['wet', c => c.road === 1], ['sandy', c => c.road === 2]]) { const c = claims.filter(f); console.log(`${n}: honest rejected ${of(c.filter(x => x.honest), x => x.out)}, false caught ${of(c.filter(x => !x.honest), x => x.out)}`) }
  const top = a => a.indexOf(Math.max(...a)), best = c => c.m.indexOf(Math.min(...c.m)), sure = R.filter(c => Math.max(...c.p) > .8), split = sure.filter(c => top(c.p) !== best(c)), clash = sure.filter(c => c.m[top(c.p)] - Math.min(...c.m) > GAP)
  console.log(`right story, network ${of(R, c => top(c.p) === c.truth)}, physics best fit ${of(R, c => best(c) === c.truth)}`)
  console.log(`network above 80% sure: ${of(R, c => sure.includes(c))}, right ${of(sure, c => top(c.p) === c.truth)}`)
  console.log(`of those, physics ranks another story first ${split.length}/${sure.length} (network right ${of(split, c => top(c.p) === c.truth)}), physics rejects the network's story ${clash.length}/${sure.length} (network right ${of(clash, c => top(c.p) === c.truth)})`)
  console.log('seconds per story', (R.reduce((a, c) => a + c.sec, 0) / R.length / 3).toFixed(1))
} else {
  globalThis.fetch = async () => ({ json: async () => JSON.parse(fs.readFileSync(new URL('../public/brain.json', import.meta.url), 'utf8')) }); await loadBrain()
  const r = random(+(process.env.SEED ?? 90000) + workerData), N = +(process.env.N ?? 15), out = []
  while (out.length < N) { const truth = out.length % 3, c = makeCase(r, truth); if (!c) continue; const e = c.e, t = Date.now(), q = guess(e)
    out.push({ truth, van: e.a.L === SPECS[2].L || e.b.L === SPECS[2].L, road: ROADS.indexOf(e.mu), p: K.map(k => q.p[k]), m: K.map(k => find(e, k, 1, FN, FR).misfit), sec: (Date.now() - t) / 1000 }) }
  parentPort.postMessage(out) }

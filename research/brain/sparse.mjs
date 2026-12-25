// How does the network cope when people report less, or less carefully? Same fresh crashes, blurred seven ways, read by one or more weight files.
// node research/brain/sparse.mjs [weights.json ...]     env: N crashes (default 20000), SEED (default 910000), W workers (default 9)
// FIND=1 also runs the physics search (as the app does) on careful and 1-dent evidence: slow, use N=300 SEED=91000. OUT saves the raw cases.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import path from 'node:path'
import { makeCase, CAREFUL } from './gen.mjs'; import { random } from '../../src/engine.ts'; import { find } from '../../src/infer3d.ts'
const W = +(process.env.W ?? 9), N = +(process.env.N ?? 20000), SEED = +(process.env.SEED ?? 910000), FIND = !!process.env.FIND, K = ['A', 'B', 'both'], GAPS = [1, .75], POOR = 3.2   // the app uses gap 1 and search 300 x 6; .75 is the old gap, for comparison only
const files = process.argv.length > 2 ? process.argv.slice(2) : [fileURLToPath(new URL('../../public/brain.json', import.meta.url))], loose = { pos: .8, head: .35 }, rough = { dx: .35, dy: .25 }, n4 = r => 1 + (r() * 4 | 0)
const WAYS = { careful: () => CAREFUL, '1 dent': () => ({ ...CAREFUL, dents: [1, 1] }), '2 dents': () => ({ ...CAREFUL, dents: [2, 2] }), '1 to 4 dents': r => ({ ...CAREFUL, dents: [n4(r), n4(r)] }), 'cars placed loosely': () => ({ ...CAREFUL, ...loose }), 'dents placed roughly': () => ({ ...CAREFUL, ...rough }), '1 dent, all loose': () => ({ dents: [1, 1], ...loose, ...rough }) }
const ways = Object.keys(WAYS).filter((_, i) => !FIND || i < 2), top = a => a.indexOf(Math.max(...a)), mean = a => a.reduce((x, y) => x + y, 0) / a.length, pc = v => (100 * v).toFixed(1).padStart(5)
if (isMainThread) {
  const R = (await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: w, argv: files }).on('message', ok).on('error', no))))).flat()
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(R))
  console.log(`${R.length} fresh crashes, seed ${SEED}, ${W} workers`)
  ways.forEach((way, j) => { console.log(`\n${way}`); const right = files.map((f, i) => { const P = R.map(c => c.p[j][i]), ok = P.map((p, k) => +(top(p) === R[k].truth)), sure = P.map(p => Math.max(...p) > .8), pick = a => a.filter((_, k) => sure[k])
      const ce = P.map((p, k) => -Math.log(p[R[k].truth] + 1e-12)), conf = P.map(p => Math.max(...p))
      console.log(`  ${path.basename(f).padEnd(14)} right ${pc(mean(ok))}%  claims ${pc(mean(conf))}%  log loss ${mean(ce).toFixed(3)} | above 80% sure: ${pc(mean(sure.map(Number)))}% of crashes, right ${pc(mean(pick(ok)))}%, claims ${pc(mean(pick(conf)))}%, sure but wrong ${pc(mean(sure.map((s, k) => +(s && !ok[k]))))}% of crashes | speed off by ${(3.6 * mean(R.map(c => c.v[j][i]))).toFixed(1)} km/h`); return { ok, ce } })
    right.slice(1).forEach((q, i) => { for (const [n, k, s] of [['right, points', 'ok', 100], ['log loss', 'ce', 1]]) { const d = q[k].map((v, z) => s * (v - right[0][k][z])), m = mean(d), se = Math.sqrt(mean(d.map(v => (v - m) ** 2)) / d.length); console.log(`    ${path.basename(files[i + 1])} minus ${path.basename(files[0])}, ${n}: ${m.toFixed(3)} (95% range ${(m - 1.96 * se).toFixed(3)} to ${(m + 1.96 * se).toFixed(3)})`) } })
    if (FIND) { const claims = R.flatMap(c => [0, 1].map(s => { const m = c.m[j], b = Math.min(...m); return { honest: c.truth === s, gap: m[s] - b, fits: b <= POOR } })), of = (a, f) => `${a.filter(f).length}/${a.length}`, H = claims.filter(c => c.honest), F = claims.filter(c => !c.honest), best = c => c.m[j].indexOf(Math.min(...c.m[j]))
      for (const g of GAPS) console.log(`  physics, gap ${g}: honest rejected ${of(H, c => c.gap > g)}, false caught ${of(F, c => c.gap > g)} (as the app words it, where 'does not add up' is no rejection: ${of(H, c => c.fits && c.gap > g)}, ${of(F, c => c.fits && c.gap > g)})`)
      console.log(`  physics: best fit is the true story ${of(R, c => best(c) === c.truth)}; nothing fits ${of(R, c => Math.min(...c.m[j]) > POOR)}`)
      files.forEach((f, i) => { const s = R.filter(c => Math.max(...c.p[j][i]) > .8), x = s.filter(c => best(c) !== top(c.p[j][i])); console.log(`  ${path.basename(f)} above 80% sure ${of(R, c => s.includes(c))}, physics ranks another story first in ${x.length} of those (network right ${of(x, c => top(c.p[j][i]) === c.truth)}, physics right ${of(x, c => best(c) === c.truth)})`) }) } })
} else {
  const nets = []; for (const [i, f] of files.entries()) { globalThis.fetch = async () => ({ json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }); const b = await import(`../../src/brain.ts?${i}`); await b.loadBrain(); nets.push(b.guess) }   // ?i = a separate copy of the module per weight file
  const r = random(SEED + workerData), out = []
  while (out.length < Math.ceil(N / W)) { const truth = out.length % 3, c = makeCase(r, truth); if (!c) continue
    const E = ways.map(w => c.report(WAYS[w](r))), G = E.map(e => nets.map(g => g(e)))
    out.push({ truth, va: c.va, vb: c.vb, n: E.map(e => [e.dentsA.length, e.dentsB.length]), p: G.map(q => q.map(g => K.map(k => g.p[k]))), v: G.map(q => q.map(g => (Math.abs(g.va - c.va) + Math.abs(g.vb - c.vb)) / 2)), m: FIND ? E.map(e => K.map(k => find(e, k, 1, 300, 6).misfit)) : undefined }) }
  parentPort.postMessage(out) }

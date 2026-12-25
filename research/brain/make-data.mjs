// Training data for the brain: simulate crashes, blur them into what a person would report, save features + truth.
// Each of the four copies of a crash is reported afresh by a random reporter (1 to 4 dents, careful to loose). CAREFUL=1 brings back the first recipe: one careful report, copied.
// node research/brain/make-data.mjs            env: N (crashes, default 40000), W (workers, default 10), SEED (default 1, at most 15: ids are stored as float32)
// Out: research/brain/data/rows.f32 (float32 rows: group, story 0=A stopped 1=B stopped 2=both moving, va, vb, variant, ...features) + meta.json
import { makeCase, anyone, CAREFUL } from './gen.mjs'; import { random } from '../../src/engine.ts'; import { features, mirror, swap } from '../../src/features.ts'
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import path from 'node:path'
const N = +(process.env.N ?? 40000), W = +(process.env.W ?? 10), SEED = +(process.env.SEED ?? 1), here = path.dirname(fileURLToPath(import.meta.url)), dir = path.join(here, 'data')
const one = !!process.env.CAREFUL; if (SEED > 15 || W > 10 || N / W > 1e5) throw Error('crash ids would clash or lose digits')
if (isMainThread) { fs.mkdirSync(dir, { recursive: true }); const out = fs.openSync(path.join(dir, 'rows.f32'), 'w'), t0 = Date.now(); let done = 0, tried = 0, dim = 0, alive = W, counts = [0, 0, 0]
  await new Promise(res => { for (let w = 0; w < W; w++) new Worker(fileURLToPath(import.meta.url), { workerData: { w, n: Math.ceil(N / W) } }).on('message', m => { if (m.rows) { fs.writeSync(out, Buffer.from(m.rows.buffer)); dim = m.dim; done += m.k; tried += m.tried; m.counts.forEach((c, i) => counts[i] += c); if (done % 2000 < m.k) console.log(`${done}/${N} crashes, ${((Date.now() - t0) / 1000).toFixed(0)} s, kept ${(100 * done / tried).toFixed(0)}% of sims`) } if (m.end && !--alive) res() }) })
  fs.closeSync(out); const meta = { crashes: done, rows: done * 4, dim, cols: ['group', 'story', 'va', 'vb', 'variant'], seconds: (Date.now() - t0) / 1000, sims: tried, counts, seed: SEED, workers: W }; fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 1)); console.log(meta) }
else { const { w, n } = workerData, r = random(SEED * 1000 + w); let k = 0, tried = 0, buf = [], counts = [0, 0, 0]
  const flush = end => { if (buf.length) { const dim = buf[0].length - 5, rows = Float32Array.from(buf.flat()); parentPort.postMessage({ rows, dim, k: buf.length / 4, tried, counts }, [rows.buffer]); buf = []; tried = 0; counts = [0, 0, 0] } if (end) parentPort.postMessage({ end: true }) }
  while (k < n) { tried++; const si = k % 3, c = makeCase(r, si, one ? CAREFUL : anyone(r)); if (!c) continue; const { e, va, vb } = c, again = () => one ? e : c.report(anyone(r))   // stories balanced by turns
    const id = SEED * 1e6 + w * 1e5 + k, sw = [1, 0, 2][si]   // swapping the cars swaps who was stopped
    for (const [v, E, st, x, y] of [[0, e, si, va, vb], [1, mirror(again()), si, va, vb], [2, swap(again()), sw, vb, va], [3, swap(mirror(again())), sw, vb, va]]) buf.push([id, st, x, y, v, ...features(E)])
    counts[si]++; k++; if (buf.length >= 400) flush(false) }
  flush(true) }

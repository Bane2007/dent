// Runs the shipped engine on the real crashes. Usage: node research/check.mjs
import { solve } from '../src/engine.ts'; import { CASES } from '../src/cases.ts'
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'
if (isMainThread) { const jobs = Object.keys(CASES).flatMap(k => ['A', 'B', 'both'].map(s => new Promise(r => new Worker(fileURLToPath(import.meta.url), { workerData: { k, s } }).on('message', r)))); for (const l of await Promise.all(jobs)) console.log(l) }
else { const { k, s } = workerData, t = Date.now(), r = solve(CASES[k].scene, s), f = a => a.map(v => (v / .44704).toFixed(0)).join('/'); parentPort.postMessage(`test ${k} ${CASES[k].truth === s ? 'TRUE ' : 'false'} story ${s.padEnd(4)} misfit ${r.misfit.toFixed(2)}  A ${f(r.va)} B ${f(r.vb)} mph (real ${CASES[k].mph})  ${Date.now() - t}ms`) }

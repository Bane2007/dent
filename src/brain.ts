// Dent's brain: a small neural network (two hidden layers) trained on 200k simulated crashes. It reads the evidence and makes a quick first guess
// of who was stopped and how fast each car was going, before the physics search confirms or rejects it. Weights: public/brain.json (research/brain/train.py).
import type { Evidence } from './infer3d.ts'
import { features } from './features.ts'
interface Net { dim: number; hidden: number; T: number; vs: number; mean: number[]; std: number[]; W1: Float64Array; b1: number[]; W2: Float64Array; b2: number[]; W3: Float64Array; b3: number[] }
let net: Net | null = null
export async function loadBrain(): Promise<void> { if (net) return; const j = await (await fetch(`${import.meta.env?.BASE_URL ?? "/"}brain.json`)).json(); net = { ...j, W1: Float64Array.from(j.W1), W2: Float64Array.from(j.W2), W3: Float64Array.from(j.W3) } }
const layer = (x: ArrayLike<number>, W: Float64Array, b: number[], relu: boolean) => { const n = b.length, o = new Float64Array(n); for (let j = 0; j < n; j++) o[j] = b[j]; for (let i = 0; i < x.length; i++) { const v = x[i]; if (!v) continue; for (let j = 0, k = i * n; j < n; j++) o[j] += v * W[k + j] } if (relu) for (let j = 0; j < n; j++) if (o[j] < 0) o[j] = 0; return o }
/** Probabilities for each story (A = red car was stopped, B = yellow stopped, both = both moving) and impact speeds in m/s. null until loadBrain() finishes or if the evidence has no dents. */
export function guess(e: Evidence): { p: { A: number; B: number; both: number }; va: number; vb: number } | null {
  if (!net || !e.dentsA.length || !e.dentsB.length) return null
  const f = features(e); if (f.length !== net.dim) return null; for (let i = 0; i < f.length; i++) f[i] = (f[i] - net.mean[i]) / net.std[i]
  const o = layer(layer(layer(f, net.W1, net.b1, true), net.W2, net.b2, true), net.W3, net.b3, false), l = [o[0], o[1], o[2]].map(v => v / net!.T), m = Math.max(...l), x = l.map(v => Math.exp(v - m)), s = x[0] + x[1] + x[2]
  return { p: { A: x[0] / s, B: x[1] / s, both: x[2] / s }, va: Math.max(0, o[3] * net.vs), vb: Math.max(0, o[4] * net.vs) } }

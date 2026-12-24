// What the brain sees: numbers made only from the evidence a person gives. Shared by the browser and the training data so they never drift.
import { profile, type Evidence, type Lie } from './infer3d.ts'
const LIES: Lie[] = ['wheels', 'side', 'roof']
const wrap = (a: number) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI))
const relate = (A: { x: number; y: number; h: number }, X: number, Y: number) => { const c = Math.cos(A.h), s = Math.sin(A.h), dx = X - A.x, dy = Y - A.y; return [c * dx + s * dy, -s * dx + c * dy] }
/** Fixed-length feature vector: dent depth on every shell point of both cars, where B ended up seen from A (and A from B), how each car lies, both cars, the road. */
export function features(e: Evidence): Float64Array {
  const pa = profile(e.a, e.dentsA), pb = profile(e.b, e.dentsB), t = relate(e.restA, e.restB.x, e.restB.y), u = relate(e.restB, e.restA.x, e.restA.y), dh = wrap(e.restB.h - e.restA.h), o: number[] = [...pa, ...pb]
  o.push(t[0] / 5, t[1] / 5, u[0] / 5, u[1] / 5, Math.log1p(Math.hypot(t[0], t[1])), Math.cos(dh), Math.sin(dh))
  for (const l of LIES) o.push(+(e.restA.lie === l)); for (const l of LIES) o.push(+(e.restB.lie === l))
  for (const s of [e.a, e.b]) o.push(s.L, s.W, s.H, s.m / 1000); o.push(Math.log(e.a.m / e.b.m), e.mu[0], e.mu[1])
  return Float64Array.from(o) }
/** Same crash seen in a mirror (left and right swapped). */
export const mirror = (e: Evidence): Evidence => ({ ...e, dentsA: e.dentsA.map(d => ({ ...d, y: -d.y })), dentsB: e.dentsB.map(d => ({ ...d, y: -d.y })), restA: { ...e.restA, y: -e.restA.y, h: -e.restA.h }, restB: { ...e.restB, y: -e.restB.y, h: -e.restB.h } })
/** Same crash with the two cars' names swapped. */
export const swap = (e: Evidence): Evidence => ({ ...e, a: e.b, b: e.a, dentsA: e.dentsB, dentsB: e.dentsA, restA: e.restB, restB: e.restA })

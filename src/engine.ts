// Crash engine. Finds crashes that end the way the real one did, from dents + stopping positions.
// Same model as research/sim.py + infer.py. Units: m, s, kg, rad. Car frame: x forward, y left.
export type Story = 'A' | 'B' | 'both'            // who was stopped
export interface Car { L: number; W: number; m: number; dent: [number, number]; depth: number; width: number }
export interface Pose { x: number; y: number; h: number }
export interface Scene { a: Car; b: Car; restA: Pose; restB: Pose; hit: [number, number]; loose?: number }   // loose > 1: stopping places are only roughly known
export type Ending = Pick<Scene, 'restA' | 'restB' | 'hit'> & { va: number; vb: number }
export interface Frame { t: number; a: Pose; b: Pose }
export interface Result { story: Story; misfit: number; va: [number, number, number]; vb: [number, number, number]; frames: Frame[]; impactAt: number }

const G = 9.81, PI = Math.PI, N = 23
export const wrap = (a: number) => a - 2 * PI * Math.floor((a + PI) / (2 * PI))
const LO = [0, 0, -PI, 0, .3, .55, -.6, -.6, 0, ...Array(8).fill(.01), -.4, -.35, -.35, -.25, .85, .85]
const HI = [24, 24, PI, .2, .8, .85, .6, .6, 1, ...Array(8).fill(1), 0, .35, .35, .25, 1.15, 1.15]
const STIFF = { front: [61e3, 413e3], side: [25e3, 460e3], rear: [64e3, 262e3] } as const
const face = (c: Car) => c.dent[0] > .4 * c.L ? 'front' : c.dent[0] < -.4 * c.L ? 'rear' : 'side'
const faceAngle = (c: Car) => { const f = face(c); return f === 'front' ? 0 : f === 'rear' ? PI : c.dent[1] > 0 ? PI / 2 : -PI / 2 }
const crush = (c: Car) => { const [A, B] = STIFF[face(c)], d = c.depth; return c.width * (A * d + B * d * d / 2 + A * A / (2 * B)) }

function rng(seed: number) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

type Body = [number, number, number, number, number, number]  // x y h vx vy w
function impact(p: ArrayLike<number>, s: Scene) {
  const { a, b } = s, na = faceAngle(a), nb = faceAngle(b), rel = wrap(p[2]), d = wrap(rel + nb + PI - na)
  if (Math.abs(d) >= 1.75) return null
  const n = na + p[8] * d, nx = Math.cos(n), ny = Math.sin(n), tx = -ny, ty = nx
  const cx = a.dent[0] + p[17], cy = a.dent[1] + p[18], qx = b.dent[0] + p[19], qy = b.dent[1] + p[20]
  const c = Math.cos(rel), z = Math.sin(rel), bx = c * qx - z * qy, by = z * qx + c * qy
  const vbx = p[1] * c, vby = p[1] * z, ux = p[0] - vbx, uy = -vby, un = ux * nx + uy * ny, ut = ux * tx + uy * ty
  if (un <= 1) return null
  const mA = a.m * p[21], mB = b.m * p[22], kA = .093 * a.L * a.L, kB = .093 * b.L * b.L, IA = mA * kA, IB = mB * kB
  const an = cx * ny - cy * nx, at = cx * ty - cy * tx, bn = bx * ny - by * nx, bt = bx * ty - by * tx, im = 1 / mA + 1 / mB
  const Knn = im + an * an / IA + bn * bn / IB, Ktt = im + at * at / IA + bt * bt / IB, Knt = an * at / IA + bn * bt / IB
  const rn = (1 + p[3]) * un, det = Knn * Ktt - Knt * Knt
  let Jn = (Ktt * rn - Knt * ut) / det, Jt = (Knn * ut - Knt * rn) / det
  if (Math.abs(Jt) > p[4] * Jn) { const g = Math.sign(Jt); Jn = rn / (Knn + g * p[4] * Knt); Jt = g * p[4] * Jn }
  if (Jn <= 0) return null
  const loss = .5 * un * Jn * (1 - p[3]) + Math.max(0, .5 * ut * Jt), Jx = Jn * nx + Jt * tx, Jy = Jn * ny + Jt * ty
  const A: Body = [0, 0, 0, p[0] - Jx / mA, -Jy / mA, -(cx * Jy - cy * Jx) / IA]
  const B: Body = [cx - bx, cy - by, rel, vbx + Jx / mB, vby + Jy / mB, (bx * Jy - by * Jx) / IB]
  return { A, B, cx, cy, loss, kA, kB }
}
function slide(q: Body, k: number, L: number, W: number, mu: number, steer: number, p: ArrayLike<number>, o: number, dt: number, rec?: Pose[]) {
  const cs = Math.cos(steer), ss = Math.sin(steer), g = mu * G / 4
  for (let i = 0; i * dt < 9; i++) {
    const c = Math.cos(q[2]), s = Math.sin(q[2]), u = c * q[3] + s * q[4], v = -s * q[3] + c * q[4]
    let ax = 0, ay = 0, al = 0
    for (let w = 0; w < 4; w++) {
      const f = w < 2, wx = f ? .29 * L : -.29 * L, wy = w % 2 ? -.42 * W : .42 * W, wu = u - q[5] * wy, wv = v + q[5] * wx, C = f ? cs : 1, S = f ? ss : 0
      const lo = C * wu + S * wv, la = -S * wu + C * wv, fl = -p[o + w] * Math.tanh(lo / .4)
      const fs = -Math.tanh(la / Math.max(.5, .12 * Math.abs(lo))) * Math.sqrt(Math.max(1 - fl * fl, .05))
      const fx = g * (C * fl - S * fs), fy = g * (S * fl + C * fs); ax += fx; ay += fy; al += wx * fy - wy * fx
    }
    q[3] += dt * (c * ax - s * ay); q[4] += dt * (s * ax + c * ay); q[5] += dt * al / k
    q[0] += dt * q[3]; q[1] += dt * q[4]; q[2] += dt * q[5]
    rec?.push({ x: q[0], y: q[1], h: q[2] })
    if (Math.abs(q[3]) + Math.abs(q[4]) < .1 && Math.abs(q[5]) < .1) break
  }
}
const observe = (A: Pose, B: Pose, cx: number, cy: number) => {
  const c = Math.cos(A.h), s = Math.sin(A.h), f = (x: number, y: number) => [c * (x - A.x) + s * (y - A.y), -s * (x - A.x) + c * (y - A.y)]
  return [...f(B.x, B.y), wrap(B.h - A.h), ...f(cx, cy)]
}
function misfit(p: ArrayLike<number>, s: Scene, target: number[], Ec: number) {
  const r = impact(p, s); if (!r) return 1e3
  slide(r.A, r.kA, s.a.L, s.a.W, p[5], p[6], p, 9, .03); slide(r.B, r.kB, s.b.L, s.b.W, p[5], p[7], p, 13, .03)
  const o = observe({ x: r.A[0], y: r.A[1], h: r.A[2] }, { x: r.B[0], y: r.B[1], h: r.B[2] }, r.cx, r.cy), sc = .12 * Math.hypot(target[3], target[4]) + .5, k = s.loose ?? 1
  let e = 0; for (const i of [0, 1, 3, 4]) e += (o[i] - target[i]) ** 2
  return Math.sqrt(e / (sc * k) ** 2 / 2 + (wrap(o[2] - target[2]) / (.2 * k)) ** 2 + (Math.log(Math.max(r.loss, 1) / Ec) / .35) ** 2)
}
const logPrior = (p: Float64Array) => {
  let z = -(Math.abs(p[6]) + Math.abs(p[7])) / .12; for (let i = 9; i < 17; i++) z -= .5 * p[i] / .35
  const sd = [.4, .15, .15, .12]; for (let i = 0; i < 4; i++) z -= .5 * (p[17 + i] / sd[i]) ** 2
  return z - .5 * ((p[21] - 1) / .06) ** 2 - .5 * ((p[22] - 1) / .06) ** 2
}
function draw(r: () => number, na: number, nb: number) {
  for (;;) { const p = Float64Array.from(LO, (l, i) => l + (HI[i] - l) * r()); if (Math.abs(wrap(p[2] + nb + PI - na)) >= 1.75) continue
    for (const i of [6, 7]) p[i] = Math.max(-.6, Math.min(.6, (r() < .5 ? -1 : 1) * -.12 * Math.log(1 - r())))
    for (let i = 9; i < 17; i++) p[i] = Math.max(.01, Math.min(1, -.45 * Math.log(1 - r())))
    return p } }
/** One plausible crash for these dents (used for the ending pictures and for testing). */
export function sample(a: Car, b: Car, r: () => number, tries = 4000): Ending | null {
  const s: Scene = { a, b, restA: { x: 0, y: 0, h: 0 }, restB: { x: 0, y: 0, h: 0 }, hit: [0, 0] }, na = faceAngle(a), nb = faceAngle(b), Ec = crush(a) + crush(b)
  for (let t = 0; t < tries; t++) { const p = draw(r, na, nb), z = r(); if (z < .3) p[0] = 0; else if (z < .6) p[1] = 0; const q = impact(p, s); if (!q || Math.abs(Math.log(Math.max(q.loss, 1) / Ec)) > .4) continue
    slide(q.A, q.kA, a.L, a.W, p[5], p[6], p, 9, .03); slide(q.B, q.kB, b.L, b.W, p[5], p[7], p, 13, .03); const d = Math.hypot(q.A[0] - q.B[0], q.A[1] - q.B[1]); if (d < 2.1 || d > 17 || Math.hypot(q.A[0], q.A[1]) > 22) continue
    return { restA: { x: q.A[0], y: q.A[1], h: q.A[2] }, restB: { x: q.B[0], y: q.B[1], h: q.B[2] }, hit: [q.cx, q.cy], va: p[0], vb: p[1] } }
  return null }
const shape = (e: Ending) => { const o = observe(e.restA, e.restB, ...e.hit); return [o[0], o[1], 3 * Math.cos(o[2]), 3 * Math.sin(o[2]), .6 * o[3], .6 * o[4]] }
const gap = (a: number[], b: number[]) => a.reduce((t, v, j) => t + (v - b[j]) ** 2, 0)
/** Many crashes these dents allow. Empty = these two dents cannot come from one crash. */
export function pool(a: Car, b: Car, seed = 7, n = 1200): Ending[] { const r = rng(seed), all: Ending[] = []; for (let i = 0; i < n; i++) { const e = sample(a, b, r, i ? 4000 : 20000); if (!e) break; all.push(e) } return all.length < 40 ? [] : all }
/** Boil a pool down to k clearly different pictures, commonest first. */
export function pictures(all: Ending[], k = 6, seed = 7): Ending[] {
  const r = rng(seed), f = all.map(shape); if (all.length <= k) return all
  let C = [f[r() * f.length | 0]]; while (C.length < k) { const w = f.map(v => Math.min(...C.map(c => gap(v, c)))); let z = r() * w.reduce((s, v) => s + v, 0), i = 0; while ((z -= w[i]) > 0 && i < f.length - 1) i++; C.push(f[i]) }
  let own: number[] = []; for (let t = 0; t < 14; t++) { own = f.map(v => C.reduce((m, c, j) => gap(v, c) < gap(v, C[m]) ? j : m, 0)); C = C.map((c, j) => { const M = f.filter((_, i) => own[i] === j); return M.length ? c.map((_, d) => M.reduce((s, m) => s + m[d], 0) / M.length) : c }) }
  return C.map((c, j) => ({ e: all[f.reduce((m, v, i) => gap(v, c) < gap(f[m], c) ? i : m, 0)], w: own.filter(o => o === j).length })).sort((x, y) => y.w - x.w).map(x => x.e) }
/** Second look: pictures close to the one they tapped, that one first. */
export function closer(all: Ending[], pick: Ending, k = 6): Ending[] { const c = shape(pick), near = all.filter(e => e !== pick).sort((x, y) => gap(shape(x), c) - gap(shape(y), c)).slice(0, Math.max(60, all.length / 7 | 0)); return [pick, ...pictures(near, k - 1)] }
export const random = rng
export function solve(s: Scene, story: Story, seed = 1, n = 4000, rounds = 12): Result {
  const r = rng(seed), target = observe(s.restA, s.restB, ...s.hit), Ec = crush(s.a) + crush(s.b), fix = (p: Float64Array) => {
    if (story === 'A') p[0] = 0; else if (story === 'B') p[1] = 0; else { p[0] = Math.max(p[0], 3); p[1] = Math.max(p[1], 3) } return p }
  const na = faceAngle(s.a), nb = faceAngle(s.b), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * PI * r())
  let pop: { p: Float64Array; e: number }[] = []
  while (pop.length < n * 2) {
    const p = Float64Array.from(LO, (l, i) => l + (HI[i] - l) * r()); if (Math.abs(wrap(p[2] + nb + PI - na)) >= 1.75) continue
    for (const i of [6, 7]) p[i] = Math.max(-.6, Math.min(.6, (r() < .5 ? -1 : 1) * -.12 * Math.log(1 - r())))
    for (let i = 9; i < 17; i++) p[i] = Math.max(.01, Math.min(1, -.45 * Math.log(1 - r())))
    fix(p); pop.push({ p, e: misfit(p, s, target, Ec) })
  }
  for (let k = 0; k < rounds; k++) {
    pop.sort((a, b) => a.e - b.e); pop.length = Math.min(pop.length, 900)
    const tol = Math.max(pop[pop.length >> 1].e, 1), cum: number[] = []; let c = 0; for (const q of pop) cum.push(c += Math.exp(-.5 * (q.e / tol) ** 2))
    const M = pop.length
    for (let j = 0; j < n; j++) {
      const z = r() * c; let lo = 0, hi = M - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < z) lo = m + 1; else hi = m }
      const P = pop[lo].p, Q = pop[r() * M | 0].p, R = pop[r() * M | 0].p, g = [.25, .5, .8][r() * 3 | 0]
      const y = fix(P.map((v, i) => { let x = v + g * (Q[i] - R[i]) + gauss() * .01 * (HI[i] - LO[i]); if (x < LO[i]) x = 2 * LO[i] - x; if (x > HI[i]) x = 2 * HI[i] - x; return Math.max(LO[i], Math.min(HI[i], x)) }))
      if (Math.log(1 - r()) < logPrior(y) - logPrior(P)) pop.push({ p: y, e: misfit(y, s, target, Ec) })
    }
  }
  pop.sort((a, b) => a.e - b.e); pop.length = 1200
  const W = pop.map(q => Math.exp(-.5 * q.e ** 2) + 1e-300), S = W.reduce((a, b) => a + b)
  const range = (i: number) => { const o = pop.map((q, j) => [q.p[i], W[j] / S]).sort((a, b) => a[0] - b[0]); return [.1, .5, .9].map(z => { let c = 0; for (const [v, w] of o) if ((c += w) >= z) return v; return o[o.length - 1][0] }) as [number, number, number] }
  return { story, misfit: pop.slice(0, 20).reduce((a, q) => a + q.e, 0) / 20, va: range(0), vb: range(1), ...replay(pop[0].p, s) }
}
function replay(p: Float64Array, s: Scene) {
  const r = impact(p, s)!, dt = 1 / 60, A: Pose[] = [], B: Pose[] = [], b0: Pose = { x: r.B[0], y: r.B[1], h: r.B[2] }
  slide(r.A, r.kA, s.a.L, s.a.W, p[5], p[6], p, 9, dt, A); slide(r.B, r.kB, s.b.L, s.b.W, p[5], p[7], p, 13, dt, B)
  const eA = A[A.length - 1], turn = s.restA.h - eA.h, c = Math.cos(turn), z = Math.sin(turn)   // lay the replay over the scene the drivers drew
  const put = (q: Pose): Pose => ({ x: s.restA.x + c * (q.x - eA.x) - z * (q.y - eA.y), y: s.restA.y + z * (q.x - eA.x) + c * (q.y - eA.y), h: q.h + turn })
  const pre = 1.5, frames: Frame[] = []
  for (let t = -pre; t < 0; t += dt) frames.push({ t, a: put({ x: p[0] * t, y: 0, h: 0 }), b: put({ x: b0.x + p[1] * t * Math.cos(b0.h), y: b0.y + p[1] * t * Math.sin(b0.h), h: b0.h }) })
  for (let i = 0; i < Math.max(A.length, B.length); i++) frames.push({ t: i * dt, a: put(A[Math.min(i, A.length - 1)]), b: put(B[Math.min(i, B.length - 1)]) })
  return { frames, impactAt: Math.round(pre / dt) }
}

// 3D two-car crash. Each car is a rigid body with a shell of points that crush and stay crushed, four sprung tyres, and a roof that can hit the road.
// World: x, y on the road, z up. Car frame: x forward, y left, z up from the road when parked. Units m, s, kg, rad.
export interface Spec { L: number; W: number; H: number; m: number }
export interface Drive { v: number; steer: number; drag: number[]; massF: number }
export interface Setup { a: Spec; b: Spec; da: Drive; db: Drive; xb: number; yb: number; hb: number; mu: number; muc: number; stiff: number; trip?: number }   // trip: a wheel catching a kerb or soft ground, 0 to 1
export interface Shell { P: Float64Array; n: number }          // points in the car frame
export interface Out { rest: { x: number; y: number; h: number; up: number; roll: number }[]; crush: Float64Array[]; hits: number; t: number; hitAt: [number, number]; settled: boolean; path?: number[][][]; crushT?: number }
const G = 9.81, shells = new Map<string, Shell>()
/** Points every half metre or so: two rings round the body, one round the cabin, and the roof. */
export function shell(s: Spec): Shell {
  const key = `${s.L},${s.W},${s.H}`; let r = shells.get(key); if (r) return r
  const o: number[] = [], ring = (x0: number, x1: number, w: number, z: number, nx: number, ny: number, c: number) => {
    for (let i = 0; i < nx; i++) { const u = nx === 1 ? .5 : i / (nx - 1), x = x0 + (x1 - x0) * u; for (const y of [w, -w]) { const e = i === 0 || i === nx - 1 ? c : 0; o.push(x, y - Math.sign(y) * e, z) } }
    for (let i = 1; i < ny; i++) { const y = -w + 2 * w * i / ny; o.push(x0, y, z, x1, y, z) } }
  const top = s.H * .6; ring(-s.L / 2, s.L / 2, s.W / 2, .42, 9, 4, .12); ring(-s.L / 2, s.L / 2, s.W / 2, top - .08, 9, 4, .15)
  ring(-.3 * s.L, .16 * s.L, s.W * .4, (top + s.H) / 2, 4, 2, 0); ring(-.24 * s.L, .06 * s.L, s.W * .34, s.H, 3, 2, 0)
  r = { P: Float64Array.from(o), n: o.length / 3 }; shells.set(key, r); return r }

class Body {
  p = [0, 0, 0]; q = [1, 0, 0, 0]; v = [0, 0, 0]; w = [0, 0, 0]; R = new Float64Array(9); F = [0, 0, 0]; T = [0, 0, 0]
  m: number; I: number[]; cg: number; sh: Shell; crush: Float64Array; axis: Int8Array; W: Float64Array; k: number; c: number; s: Spec; d: Drive
  constructor(s: Spec, d: Drive) { this.s = s; this.d = d; this.m = s.m * d.massF; this.cg = .37 * s.H; const yaw = .093 * s.L * s.L; this.I = [this.m * (s.W ** 2 + s.H ** 2) / 12 * .8, this.m * yaw * .96, this.m * yaw]; this.sh = shell(s); this.crush = new Float64Array(this.sh.n); this.axis = new Int8Array(this.sh.n).fill(-1); this.W = new Float64Array(3 * this.sh.n); this.k = this.m * G / 4 / .09; this.c = .55 * Math.sqrt(this.k * this.m / 4) }
  place(x: number, y: number, h: number, v: number) { this.p = [x, y, this.cg]; this.q = [Math.cos(h / 2), 0, 0, Math.sin(h / 2)]; this.v = [v * Math.cos(h), v * Math.sin(h), 0]; this.frame() }
  frame() { const [w, x, y, z] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y) }
  points() { const { P, n } = this.sh, R = this.R, W = this.W, p = this.p; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2] - this.cg; W[3 * i] = p[0] + R[0] * x + R[1] * y + R[2] * z; W[3 * i + 1] = p[1] + R[3] * x + R[4] * y + R[5] * z; W[3 * i + 2] = p[2] + R[6] * x + R[7] * y + R[8] * z } }
  push(X: number, Y: number, Z: number, fx: number, fy: number, fz: number) { const x = X - this.p[0], y = Y - this.p[1], z = Z - this.p[2]; this.F[0] += fx; this.F[1] += fy; this.F[2] += fz; this.T[0] += y * fz - z * fy; this.T[1] += z * fx - x * fz; this.T[2] += x * fy - y * fx }
  at(X: number, Y: number, Z: number) { const x = X - this.p[0], y = Y - this.p[1], z = Z - this.p[2], w = this.w; return [this.v[0] + w[1] * z - w[2] * y, this.v[1] + w[2] * x - w[0] * z, this.v[2] + w[0] * y - w[1] * x] }
  jam = [0, 0, 0, 0]
  /** Bent metal against a wheel stops it turning. */
  bend() { const { P, n } = this.sh; for (let i = 0; i < 4; i++) { const x = i < 2 ? .29 * this.s.L : -.29 * this.s.L, y = i % 2 ? -.42 * this.s.W : .42 * this.s.W; let c = 0; for (let j = 0; j < n; j++) if (P[3 * j + 2] < .7 && Math.abs(P[3 * j] - x) < 1.05 && Math.abs(P[3 * j + 1] - y) < .55) c = Math.max(c, this.crush[j]); this.jam[i] = Math.min(1, Math.max(0, (c - .12) / .3)) } }
  road(mu: number, full: boolean, trip = 0) { const R = this.R, s = this.s, up = R[8]; this.F[0] = this.F[1] = 0; this.F[2] = -this.m * G; this.T[0] = this.T[1] = this.T[2] = 0
    if (up > .15) for (let i = 0; i < 4; i++) { const f = i < 2, lx = f ? .29 * s.L : -.29 * s.L, ly = i % 2 ? -.42 * s.W : .42 * s.W, lz = -this.cg - .09, X = this.p[0] + R[0] * lx + R[1] * ly + R[2] * lz, Y = this.p[1] + R[3] * lx + R[4] * ly + R[5] * lz, Z = this.p[2] + R[6] * lx + R[7] * ly + R[8] * lz; if (Z >= 0) continue
      const V = this.at(X, Y, 0), N = Math.min(this.k * -Z - this.c * V[2], this.m * G * 1.6); if (N <= 0) continue
      const h = Math.hypot(R[0], R[3]) || 1, st = f ? this.d.steer : 0, cs = Math.cos(st), ss = Math.sin(st), fx = R[0] / h, fy = R[3] / h, ax = fx * cs - fy * ss, ay = fy * cs + fx * ss, lo = V[0] * ax + V[1] * ay, la = -V[0] * ay + V[1] * ax
      const fl = -Math.max(this.jam[i], this.d.drag[i]) * Math.tanh(lo / .4), fs = -Math.tanh(la / Math.max(.5, .12 * Math.abs(lo))) * Math.sqrt(Math.max(1 - fl * fl, .05)), g = mu * N, gs = g * (1 + 1.6 * trip * Math.min(1, Math.abs(la) / 4)); this.push(X, Y, 0, ax * g * fl - ay * gs * fs, ay * g * fl + ax * gs * fs, N) }
    if (full) { const W = this.W, k = this.m * G / .06, c = .5 * Math.sqrt(k * this.m); for (let i = 0; i < this.sh.n; i++) { const Z = W[3 * i + 2]; if (Z >= 0) continue; const X = W[3 * i], Y = W[3 * i + 1], V = this.at(X, Y, Z), N = Math.min(Math.max(0, -k * Z - c * V[2] * .35), this.m * G * 6); if (!N) continue; const s = Math.hypot(V[0], V[1]) || 1, t = -.45 * N * Math.tanh(s / .4) / s; this.push(X, Y, Z, t * V[0], t * V[1], N); const d = Math.min(.35, N / 9e5 * 3); if (d > .03 && d > this.crush[i]) this.crush[i] = d } } }
  step(dt: number) { const { v, w, p, q, R, F, T, I, m } = this; for (let i = 0; i < 3; i++) v[i] += dt * F[i] / m
    const L0 = R[0] * T[0] + R[3] * T[1] + R[6] * T[2], L1 = R[1] * T[0] + R[4] * T[1] + R[7] * T[2], L2 = R[2] * T[0] + R[5] * T[1] + R[8] * T[2], o0 = R[0] * w[0] + R[3] * w[1] + R[6] * w[2], o1 = R[1] * w[0] + R[4] * w[1] + R[7] * w[2], o2 = R[2] * w[0] + R[5] * w[1] + R[8] * w[2]   // body axes
    const n0 = o0 + dt * (L0 - (I[2] - I[1]) * o1 * o2) / I[0], n1 = o1 + dt * (L1 - (I[0] - I[2]) * o2 * o0) / I[1], n2 = o2 + dt * (L2 - (I[1] - I[0]) * o0 * o1) / I[2]
    for (let i = 0; i < 3; i++) { w[i] = R[3 * i] * n0 + R[3 * i + 1] * n1 + R[3 * i + 2] * n2; p[i] += dt * v[i] }
    const [a, b, c, d] = q, h = dt / 2; q[0] += h * (-w[0] * b - w[1] * c - w[2] * d); q[1] += h * (w[0] * a + w[1] * d - w[2] * c); q[2] += h * (w[1] * a + w[2] * b - w[0] * d); q[3] += h * (w[2] * a + w[0] * c - w[1] * b); const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); for (let i = 0; i < 4; i++) q[i] /= l; this.frame() }
}
/** Crush A's points where they are inside B. Each point remembers which face it came through and how deep it got. */
function bite(A: Body, B: Body, k0: number, k1: number, muc: number) {
  const { W, sh, crush, axis } = A, s = B.s, R = B.R, L = s.L / 2, Y0 = s.W / 2, top = s.H * .6; let on = 0; const far = L * L + Y0 * Y0 + .3
  const reach = (A.s.L + B.s.L) * .62; if (Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1]) > reach) return 0
  for (let i = 0; i < sh.n; i++) { const X = W[3 * i], Y = W[3 * i + 1], Z = W[3 * i + 2], dx = X - B.p[0], dy = Y - B.p[1], dz = Z - B.p[2]; if (dx * dx + dy * dy > far) { axis[i] = -1; continue } const x = R[0] * dx + R[3] * dy + R[6] * dz, y = R[1] * dx + R[4] * dy + R[7] * dz, z = R[2] * dx + R[5] * dy + R[8] * dz + B.cg
    let x0 = -L, x1 = L, w = Y0, z0 = .2, z1 = top; if (z > top) { x0 = -.3 * s.L; x1 = .16 * s.L; w = s.W * .4; z0 = top - .3; z1 = s.H }
    if (x < x0 || x > x1 || Math.abs(y) > w || z < z0 || z > z1) { axis[i] = -1; continue } on++
    const D = [x1 - x, x - x0, w - y, y + w, z1 - z + .15]; if (axis[i] < 0) { let m = 0; for (let j = 1; j < 5; j++) if (D[j] < D[m]) m = j; axis[i] = m }
    const a = axis[i], d = Math.max(0, a === 4 ? D[4] - .15 : D[a]), nx = a === 0 ? 1 : a === 1 ? -1 : 0, ny = a === 2 ? 1 : a === 3 ? -1 : 0, nz = a === 4 ? 1 : 0
    const N = [R[0] * nx + R[1] * ny + R[2] * nz, R[3] * nx + R[4] * ny + R[5] * nz, R[6] * nx + R[7] * ny + R[8] * nz], mx = 2 * crush[i]; let f = d >= mx ? k0 * Math.min(1, d / .03) + k1 * d : k0 + k1 * mx - 9 * (k1 + k0 / .3) * (mx - d); if (d > mx) crush[i] = Math.min(1.1, d) / 2; if (f <= 0) continue
    const va = A.at(X, Y, Z), vb = B.at(X, Y, Z), r = [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]], vn = r[0] * N[0] + r[1] * N[1] + r[2] * N[2], t = [r[0] - vn * N[0], r[1] - vn * N[1], r[2] - vn * N[2]], tl = Math.hypot(...t) || 1, g = -muc * f * Math.tanh(tl / .6) / tl
    const fx = f * N[0] + g * t[0], fy = f * N[1] + g * t[1], fz = (f * N[2] + g * t[2]) * .6; A.push(X, Y, Z, fx, fy, fz); B.push(X, Y, Z, -fx, -fy, -fz) }
  return on }
const still = (Q: Body) => Math.abs(Q.v[0]) + Math.abs(Q.v[1]) + Math.abs(Q.v[2]) + Math.abs(Q.w[0]) + Math.abs(Q.w[1]) + Math.abs(Q.w[2]) < .22
export function run(s: Setup, record = false, maxT = 8): Out | null {
  const A = new Body(s.a, s.da), B = new Body(s.b, s.db); A.place(0, 0, 0, s.da.v); B.place(s.xb, s.yb, s.hb, s.db.v)
  const k0 = 7.6e3 * s.stiff, k1 = 26e3 * s.stiff, path: number[][][] = []; let t = 0, touched = false, hits = 0, free = 0, next = 0, last = 0, hitAt: [number, number] = [0, 0], calm = 0, settled = false, tick = 0
  while (t < maxT) { const near = Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1]) < (s.a.L + s.b.L) * .62, tilt = Math.min(A.R[8], B.R[8]) < .93, dt = free < .02 && near ? .0025 : tilt ? .005 : .014
    if (near || A.R[8] < .93) A.points(); if (near || B.R[8] < .93) B.points(); A.road(s.mu, A.R[8] < .93, s.trip); B.road(s.mu, B.R[8] < .93, s.trip)
    const on = near ? bite(A, B, k0, k1, s.muc) + bite(B, A, k0, k1, s.muc) : 0
    if (on) { if (!touched) { touched = true; hits = 1; let n = 0; for (const [Q, O] of [[A, B], [B, A]]) for (let i = 0; i < Q.sh.n; i++) if (Q.axis[i] >= 0) { hitAt[0] += Q.W[3 * i]; hitAt[1] += Q.W[3 * i + 1]; n++; void O } hitAt = [hitAt[0] / n, hitAt[1] / n] } else if (free > .15) hits++; free = 0; last = t; if ((tick++ & 7) === 0) { A.bend(); B.bend() } } else free += dt
    if (!touched && t > .6) return null
    if (record && t >= next) { path.push([[...A.p, ...A.q], [...B.p, ...B.q]]); next += 1 / 60 }
    A.step(dt); B.step(dt); t += dt; if (touched && still(A) && still(B)) { if ((calm += dt) > .12) { settled = true; break } } else calm = 0
    if (!isFinite(A.p[0] + B.p[0])) return null }
  if (!touched) return null
  const rest = [A, B].map(Q => ({ x: Q.p[0], y: Q.p[1], h: Math.atan2(Q.R[3], Q.R[0]), up: Q.R[8], roll: Math.atan2(Q.R[7], Q.R[8]) }))
  return { rest, crush: [A.crush, B.crush], hits, t: last, hitAt, settled, path: record ? path : undefined } }

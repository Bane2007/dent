// Is the crash engine sound? Plain checks on src/crash3d.ts and src/infer3d.ts, under a minute on an idle machine. Throws on the first check that fails.
// Limits were set from a look at seed 7; the crashes here use seed 11. "KNOWN" lines report a proven fault without failing.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'
import { run as shipped } from '../src/crash3d.ts'; import { draw, find, setup } from '../src/infer3d.ts'; import { random } from '../src/engine.ts'; import { SPECS, ROADS } from './brain/gen.mjs'

// The real engine source with a hook before and after each step, and a knob for the time step. Nothing else changes (checked below).
let src = fs.readFileSync(new URL('../src/crash3d.ts', import.meta.url), 'utf8')
const put = (a, b) => { assert.equal(src.split(a).length, 2, 'engine source moved, update the hook: ' + a); src = src.replace(a, () => b) }
put('class Body', 'export class Body'); put('function bite', 'export function bite')
put('A.step(dt); B.step(dt);', 'run.look?.(A, B); A.step(dt); B.step(dt); run.look?.(A, B);')
put('? .0025 : tilt ? .005 : .014', '? .0025 * (run.k ?? 1) : (tilt ? .005 : .014) * (run.k ?? 1)')
const { run, Body, bite, shell } = await import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(src)))
const watch = (s, look) => { run.look = look; try { return run(s) } finally { run.look = undefined } }

// Helpers
const G = 9.81, r = random(11), t0 = Date.now()
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, a.length * p | 0)], f = v => +v.toPrecision(2)
const say = (n, ...x) => console.log('ok   ', n.padEnd(38), ...x)
const spin = Q => [0, 1, 2].map(i => Q.R[i] * Q.w[0] + Q.R[3 + i] * Q.w[1] + Q.R[6 + i] * Q.w[2])   // turning speed about the car's own axes
const energy = Q => .5 * Q.m * Q.v.reduce((s, v) => s + v * v, 0) + Q.m * G * (Q.p[2] - Q.cg) + spin(Q).reduce((s, w, i) => s + .5 * Q.I[i] * w * w, 0)
const relative = ({ rest: [A, B] }) => { const c = Math.cos(A.h), s = Math.sin(A.h), x = B.x - A.x, y = B.y - A.y; return [c * x + s * y, c * y - s * x, B.h - A.h] }   // where B stopped, seen from A
const apart = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]), turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
const worst = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0)
const drive = (v, drag, steer = 0) => ({ v, steer, drag: Array(4).fill(drag), massF: 1 })

// 300 random crashes: all vehicles, all roads, a third for each story
const crashes = []
while (crashes.length < 300) {
  const a = SPECS[r() * 3 | 0], b = SPECS[r() * 3 | 0]
  const hit = S => ({ ...[{ x: S.L / 2, y: 0 }, { x: -S.L / 2, y: 0 }, { x: 0, y: S.W / 2 }, { x: 0, y: -S.W / 2 }][r() * 4 | 0], z: .55, d: .3 })
  const e = { a, b, dentsA: [hit(a)], dentsB: [hit(b)], restA: {}, restB: {}, mu: ROADS[r() * 3 | 0] }, s = setup(draw(r, e, ['A', 'B', 'both'][crashes.length % 3]), e)
  if (s && shipped(s)) crashes.push(s) }
const base = crashes.map(s => shipped(s))

// 1. Repeatable, and the hooks did not change the engine
crashes.forEach((s, i) => { assert.deepEqual(run(s), base[i], 'hooked engine differs'); assert.deepEqual(shipped(s), base[i], 'same crash, different result') })
say('same input, same result', crashes.length, 'crashes')

// 2. Every contact pushes both cars equally, in force and in torque
{ let n = 0, bad = 0
  for (let i = 0; i < 500; i++) {
    const A = new Body(SPECS[i % 3], drive(0, 0)), B = new Body(SPECS[(i / 3 | 0) % 3], drive(0, 0))
    A.place(0, 0, 0, 0); B.place(4 * r() - 2, 3 * r() - 1.5, 6.28 * r(), 0); A.v = [20 * r(), 5 * r(), 2 * r()]; B.w = [r(), r(), r()]; A.points(); B.points()
    if (!(bite(A, B, 7600, 26000, .5) + bite(B, A, 7600, 26000, .5))) continue
    n++; const size = Math.hypot(...A.F) || 1
    for (let j = 0; j < 3; j++) { const u = (j + 1) % 3, v = (j + 2) % 3
      bad = Math.max(bad, Math.abs(A.F[j] + B.F[j]) / size, Math.abs([A, B].reduce((z, Q) => z + Q.T[j] + Q.p[u] * Q.F[v] - Q.p[v] * Q.F[u], 0)) / size) } }
  assert(n > 200); assert(bad < 1e-9, 'push and push-back differ: ' + bad)
  say('every push has an equal push back', n, 'contacts, worst mismatch', f(bad), '(vertical part is cut to 60% on both cars alike)') }

// 3. Tumbling freely, a car keeps its energy and its angular momentum
{ let bad = 0
  for (const S of SPECS) { const Q = new Body(S, drive(0, 0)); Q.place(0, 0, .7, 0); Q.w = [2, 1.5, 3]
    const momentum = () => { const l = spin(Q).map((w, i) => w * Q.I[i]); return [0, 1, 2].map(i => Q.R[3 * i] * l[0] + Q.R[3 * i + 1] * l[1] + Q.R[3 * i + 2] * l[2]) }, e = energy(Q), l = momentum()
    for (let t = 0; t < 2; t += .0025) Q.step(.0025)
    bad = Math.max(bad, Math.abs(energy(Q) / e - 1), Math.hypot(...momentum().map((v, i) => v - l[i])) / Math.hypot(...l)) }
  assert(bad < .02, 'free spin drifts: ' + bad); say('free tumbling keeps energy and spin', 'worst drift in 2 s', f(bad)) }

// 4. With no road grip, total momentum cannot change
{ let bad = 0
  for (const s of crashes) { let first, tipped = false
    watch({ ...s, mu: 0 }, (A, B) => { if (tipped ||= Math.min(A.R[8], B.R[8]) < .93) return   // a tipped body scrapes the road, which is a real outside force
      const P = [0, 1].map(i => A.m * A.v[i] + B.m * B.v[i]); first ??= P; bad = Math.max(bad, Math.hypot(P[0] - first[0], P[1] - first[1]) / (A.m * s.da.v + B.m * s.db.v)) }) }
  assert(bad < 1e-9, 'momentum drifts on ice: ' + bad); say('momentum kept with a frictionless road', crashes.length, 'crashes, worst drift', f(bad)) }

// 5. A crash never makes energy, and crushed metal gives little back
{ let peak = 0; const back = []
  for (const s of crashes) { let e0, low = 1 / 0, rise = 0
    watch(s, (A, B) => { const e = energy(A) + energy(B); e0 ??= e; low = Math.min(low, e); peak = Math.max(peak, e / e0 - 1); rise = Math.max(rise, e - low) }); back.push(rise / e0) }
  assert(peak < .001, 'a crash made energy: ' + peak); assert(q(back, .5) < .02 && q(back, .9) < .1, 'too springy')
  say('energy never passes the start', 'most over start', f(peak), '| given back by springy metal: median', f(q(back, .5)), 'p90', f(q(back, .9)), 'max', f(Math.max(...back))) }

// 6. Head-on rebound of two equal cars, as a share of closing speed
{ const bounce = v => { let out = 0
    watch({ a: SPECS[0], b: SPECS[0], da: drive(v, .05), db: drive(v, .05), xb: 4.55, yb: 0, hb: Math.PI, mu: .7, muc: .5, stiff: 1 }, (A, B) => { out = Math.max(out, B.v[0] - A.v[0]) }); return out / 2 / v }
  const slow = [8, 12, 16].map(bounce), fast = [20, 25, 30].map(bounce), over = Math.max(...fast) > .35
  assert(Math.max(...slow) < .35, 'too bouncy ' + slow); say('head-on rebound, closing 58/86/115 km/h', slow.map(f).join(' '))
  console.log(over ? 'KNOWN' : 'ok   ', 'head-on rebound, closing 144/180/216', fast.map(f).join(' '), over ? '- metal pushed in past 1.1 m springs back, because bite() caps the crush it remembers' : '') }

// 7. The mirror image of a crash ends as the mirror image
{ const flip = d => ({ ...d, steer: -d.steer, drag: [1, 0, 3, 2].map(i => d.drag[i]) })
  const other = S => { const { P, n } = shell(S), all = Array.from({ length: n }, (_, j) => j)   // each shell point's partner on the other side of the car
    return all.map(i => { const j = all.find(j => Math.abs(P[3 * j] - P[3 * i]) + Math.abs(P[3 * j + 1] + P[3 * i + 1]) + Math.abs(P[3 * j + 2] - P[3 * i + 2]) < 1e-9); assert(j >= 0, 'shell is not symmetric'); return j }) }
  let bad = 0
  crashes.forEach((s, i) => { const o = run({ ...s, da: flip(s.da), db: flip(s.db), yb: -s.yb, hb: -s.hb }), u = relative(o), v = relative(base[i])
    bad = Math.max(bad, apart([u[0], -u[1]], v), turn(-u[2], v[2]), ...[s.a, s.b].map((S, k) => worst(other(S).map(j => o.crush[k][j]), base[i].crush[k]))) })
  assert(bad < 1e-3, 'mirror crash differs ' + bad); say('mirror image gives mirror crash', 'worst difference', f(bad)) }

// 8. Calling the cars B and A instead of A and B changes nothing
{ let place = 0, dent = 0
  crashes.forEach((s, i) => { const c = Math.cos(s.hb), n = Math.sin(s.hb), o = run({ ...s, a: s.b, b: s.a, da: s.db, db: s.da, xb: -c * s.xb - n * s.yb, yb: n * s.xb - c * s.yb, hb: -s.hb }); o.rest.reverse()
    place = Math.max(place, apart(relative(o), relative(base[i]))); dent = Math.max(dent, worst(o.crush[1], base[i].crush[0]), worst(o.crush[0], base[i].crush[1])) })
  assert(dent < 1e-6 && place < .1, `swapped cars differ ${place} ${dent}`)
  say('swapping the cars, same crash', 'worst place', f(place), 'm (the "has it stopped" test depends on compass direction), dents', f(dent)) }

// 9. A parked car stays put, and locked wheels stop in v^2 / (2 mu g)
for (const S of SPECS) {
  const Q = new Body(S, drive(0, .5, .3)); Q.place(0, 0, .7, 0); for (let t = 0; t < 8; t += .014) { Q.road(.7, true); Q.step(.014) }
  assert(Math.hypot(Q.p[0], Q.p[1], Q.p[2] - Q.cg) < 1e-6, 'parked car moved')
  for (const mu of [.4, .7, .85]) for (const v of [5, 10, 20, 30]) { const B = new Body(S, drive(v, 1)); B.place(0, 0, 0, v)
    for (let t = 0; t < 20 && Math.hypot(...B.v) > .05; t += .014) { B.road(mu, false); B.step(.014) }
    const k = B.p[0] / (v * v / 2 / mu / G); assert(Math.abs(k - 1) < .03, `stopping distance off by ${k}`) } }
say('parked car stays; braking distance', 'within 3% of v^2/(2 mu g), 5 to 30 m/s')

// 10. Half the time step, same crash (a few crashes balance on an edge and end far apart: see the max)
{ const place = [], dent = []; run.k = .5
  crashes.forEach((s, i) => { const o = run(s); if (!o?.settled || !base[i].settled) return
    place.push(apart(relative(o), relative(base[i]))); dent.push(worst([...o.crush[0], ...o.crush[1]], [...base[i].crush[0], ...base[i].crush[1]])) }); run.k = 1
  assert(q(place, .5) < .1 && q(dent, .5) < .01, 'time step too coarse')
  say('half the time step', place.length, 'settled crashes: place median', f(q(place, .5)), 'p90', f(q(place, .9)), 'max', f(Math.max(...place)), 'm | deepest dent change median', f(q(dent, .5)), 'p90', f(q(dent, .9)), 'm') }

// 11. The search repeats itself and survives awkward evidence (a short search: this checks for bad numbers, not for good answers)
{ const C = SPECS[0], d = (x, y, z = .5, k = .25) => ({ x, y, z, d: k }), at = (x, y, h, lie = 'wheels') => ({ x, y, h, lie }); let n = 0
  const ok = (name, e, story, seed = 1) => { const o = find(e, story, seed, 60, 2); assert([o.misfit, ...Object.values(o.parts), ...o.va, ...o.vb, ...o.best].every(Number.isFinite), 'not finite: ' + name); return o }
  const plain = { a: C, b: C, dentsA: [d(2.25, 0)], dentsB: [d(0, .92)], restA: at(0, 0, 0), restB: at(4, 2, 1.5), mu: ROADS[0], loose: 1.3 }
  assert.deepEqual(ok('seed', plain, 'both', 5), ok('seed', plain, 'both', 5)); say('same search seed, same answer')
  const odd = { 'roof dents': { dentsA: [d(-.4, 0, 1.42)], dentsB: [d(-.4, 0, 1.42)] }, 'opposite sides': { dentsA: [d(2.25, 0), d(-2.25, 0)], dentsB: [d(0, .92), d(0, -.92)] }, 'far apart': { restB: at(60, -40, 9) },
    'same spot': { restB: at(0, 0, 0) }, 'on its roof': { restB: at(4, 2, 1, 'roof') }, 'both on their sides': { restA: at(0, 0, 0, 'side'), restB: at(4, 2, 1, 'side') } }
  for (const [k, e] of Object.entries(odd)) for (const story of ['A', 'B', 'both']) { ok(k, { ...plain, ...e }, story); n++ }
  SPECS.forEach((a, i) => SPECS.forEach((b, j) => ROADS.forEach((mu, k) => { ok('pair', { ...plain, a, b, dentsA: [d(a.L / 2, 0)], dentsB: [d(0, b.W / 2)], mu }, ['A', 'B', 'both'][(i + j + k) % 3]); n++ })))
  say('awkward evidence, all pairs, all roads', n, 'searches, all finite') }
console.log('all checks passed in', ((Date.now() - t0) / 1000).toFixed(0), 's')

// Packs the three free vehicles into public/vehicles.glb: one node per type (car, suv, van), one primitive per part kind,
// transforms baked, metres, x forward, y up, z right, centred, wheels on y=0. node research/pack-vehicles.mjs
import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, weld } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer'
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const SRC = [
  ['car', 'sedan_quaternius', (m, n) => /Wheel/.test(n) ? { Black: 'tyre', Grey: 'rim' }[m] : { LightBlue: 'paint', Windows: 'glass', Black: 'trim', Grey: 'trim', Headlights: 'head', TailLights: 'brake', 'Material.007': 'trim' }[m]],
  ['suv', 'suv_quaternius', (m, n) => /Wheel/.test(n) ? { Black: 'tyre', Grey: 'rim' }[m] : { White: 'paint', Windows: 'glass', Black: 'trim', Grey: 'trim', Headlights: 'head', TailLights: 'brake' }[m]],
  ['van', 'van_pukkbumxdd', (m, n) => /wheel/.test(n) ? { wheel: 'tyre', kidney: 'rim' }[m] : /pipes/.test(n) ? 'trim' : { bodywork: 'paint', plastic: 'trim', glass: 'glass', front_lights: 'head', back_lights: 'brake', front_lights_down: 'brake', details: 'trim', 'back_plate.001': 'plate', front_plate: 'plate' }[m]]]

// Crease-aware Loop subdivision of the whole body shell (all parts but the wheels together, so parts that touch stay
// glued). Edges sharper than SHARP, where two parts meet, or open edges stay crisp; panels between them go smooth.
const SHARP = Math.cos(38 * Math.PI / 180)
function subdivide(parts, levels) {
  const P = [], F = [], seen = new Map(), at = (x, y, z) => { const k = `${Math.round(x * 2e3)},${Math.round(y * 2e3)},${Math.round(z * 2e3)}`; let v = seen.get(k); if (v === undefined) { v = P.length / 3; P.push(x, y, z); seen.set(k, v) } return v }
  for (const [kind, q] of parts) for (let t = 0; t < q.i.length; t += 3) { const v = [0, 1, 2].map(j => at(q.p[3 * q.i[t + j]], q.p[3 * q.i[t + j] + 1], q.p[3 * q.i[t + j] + 2])); if (v[0] !== v[1] && v[1] !== v[2] && v[0] !== v[2]) F.push([...v, kind]) }
  const ek = (a, b) => a < b ? `${a}_${b}` : `${b}_${a}`; let crease = null
  for (let lv = 0; lv < levels; lv++) {
    const E = new Map(), N = F.map(([a, b, c]) => { const u = [0, 1, 2].map(j => P[3 * b + j] - P[3 * a + j]), w = [0, 1, 2].map(j => P[3 * c + j] - P[3 * a + j]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l) })
    F.forEach((f, fi) => { for (let j = 0; j < 3; j++) { const a = f[j], b = f[(j + 1) % 3], k = ek(a, b); let e = E.get(k); if (!e) E.set(k, e = { a, b, f: [], o: [] }); e.f.push(fi); e.o.push(f[(j + 2) % 3]) } })
    for (const [k, e] of E) { const [f, g] = e.f, dot = g === undefined ? -1 : N[f][0] * N[g][0] + N[f][1] * N[g][1] + N[f][2] * N[g][2]
      e.sharp = e.f.length !== 2 || F[f][3] !== F[g][3] || (crease ? crease.has(k) : dot < SHARP) }
    const nb = new Map(), cr = new Map(), add = (m, a, b) => { let s = m.get(a); if (!s) m.set(a, s = new Set()); s.add(b) }
    for (const e of E.values()) { add(nb, e.a, e.b); add(nb, e.b, e.a); if (e.sharp) { add(cr, e.a, e.b); add(cr, e.b, e.a) } }
    const nv = P.length / 3, Q = P.slice()
    for (let v = 0; v < nv; v++) { const n = [...(nb.get(v) ?? [])], c = [...(cr.get(v) ?? [])]; if (!n.length) continue
      if (c.length === 2) for (let j = 0; j < 3; j++) Q[3 * v + j] = .75 * P[3 * v + j] + .125 * (P[3 * c[0] + j] + P[3 * c[1] + j])
      else if (c.length < 2) { const m = n.length, beta = m === 3 ? 3 / 16 : 3 / (8 * m); for (let j = 0; j < 3; j++) Q[3 * v + j] = (1 - m * beta) * P[3 * v + j] + beta * n.reduce((s, u) => s + P[3 * u + j], 0) } }
    const mid = new Map(), next = new Set()
    for (const [k, e] of E) { const m = Q.length / 3; mid.set(k, m)
      for (let j = 0; j < 3; j++) Q.push(e.sharp || e.o.length !== 2 ? (P[3 * e.a + j] + P[3 * e.b + j]) / 2 : .375 * (P[3 * e.a + j] + P[3 * e.b + j]) + .125 * (P[3 * e.o[0] + j] + P[3 * e.o[1] + j]))
      if (e.sharp) { next.add(ek(e.a, m)); next.add(ek(e.b, m)) } }
    const G = []; for (const [a, b, c, kind] of F) { const x = mid.get(ek(a, b)), y = mid.get(ek(b, c)), z = mid.get(ek(c, a)); G.push([a, x, z, kind], [x, b, y, kind], [z, y, c, kind], [x, y, z, kind]) }
    // material borders and open edges are found again from the faces; only the sharp-angle creases need carrying down
    P.length = 0; P.push(...Q); F.length = 0; F.push(...G); crease = next }
  const out = {}
  for (const [a, b, c, kind] of F) { const q = out[kind] ??= { p: [], n: [], i: [], map: new Map() }; q.i.push(...[a, b, c].map(v => { let r = q.map.get(v); if (r === undefined) { r = q.p.length / 3; q.p.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]); q.n.push(0, 1, 0); q.map.set(v, r) } return r })) }
  for (const q of Object.values(out)) delete q.map
  return out }
const LEVELS = { car: 2, suv: 2, van: 2 }
const out = new Document(), buf = out.createBuffer(), scene = out.createScene(), mats = {}
const mat = k => mats[k] ??= out.createMaterial(k)
const mul = (M, x, y, z, w) => [M[0] * x + M[4] * y + M[8] * z + M[12] * w, M[1] * x + M[5] * y + M[9] * z + M[13] * w, M[2] * x + M[6] * y + M[10] * z + M[14] * w]
for (const [name, file, kindOf] of SRC) {
  const doc = await io.read(`assets-src/vehicles/${file}.glb`), parts = {}
  for (const n of doc.getRoot().listNodes()) { const me = n.getMesh(); if (!me) continue; const M = n.getWorldMatrix(), flip = Math.sign(M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]))
    for (const p of me.listPrimitives()) { const k = kindOf(p.getMaterial().getName(), n.getName()); if (!k) throw new Error(`${file}: ${p.getMaterial().getName()} on ${n.getName()}`)
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), I = p.getIndices(), q = parts[k] ??= { p: [], n: [], i: [] }, base = q.p.length / 3
      for (let i = 0; i < P.getCount(); i++) { const a = P.getElement(i, []), b = N.getElement(i, []); q.p.push(...mul(M, ...a, 1)); const v = mul(M, ...b, 0), l = Math.hypot(...v) || 1; q.n.push(v[0] / l, v[1] / l, v[2] / l) }
      const ix = I ? I.getArray() : [...Array(P.getCount()).keys()]; for (let t = 0; t < ix.length; t += 3) flip < 0 ? q.i.push(base + ix[t], base + ix[t + 2], base + ix[t + 1]) : q.i.push(base + ix[t], base + ix[t + 1], base + ix[t + 2]) } }
  // which way is forward: the headlights. Length axis is the longer of x/z.
  const all = Object.values(parts).flatMap(q => q.p), mn = [0, 1, 2].map(a => Math.min(...all.filter((_, i) => i % 3 === a))), mx = [0, 1, 2].map(a => Math.max(...all.filter((_, i) => i % 3 === a))), c = [0, 1, 2].map(a => (mn[a] + mx[a]) / 2)
  const ax = mx[0] - mn[0] > mx[2] - mn[2] ? 0 : 2, h = parts.head.p.filter((_, i) => i % 3 === ax), s = Math.sign(h.reduce((a, b) => a + b) / h.length - c[ax])
  // rotation about y (det +1): new x = s*old[ax]; new z keeps right-handedness
  const rot = ax === 0 ? v => [s * v[0], v[1], s * v[2]] : v => [s * v[2], v[1], -s * v[0]]
  const node = out.createNode(name), mesh = out.createMesh(name); node.setMesh(mesh); scene.addChild(node)
  for (const q of Object.values(parts)) for (let i = 0; i < q.p.length; i += 3) { const v = rot([q.p[i] - c[0], q.p[i + 1] - mn[1], q.p[i + 2] - c[2]]), w = rot([q.n[i], q.n[i + 1], q.n[i + 2]]); q.p.splice(i, 3, ...v); q.n.splice(i, 3, ...w) }
  const body = subdivide(Object.entries(parts).filter(([k]) => k !== 'tyre' && k !== 'rim'), LEVELS[name]); Object.assign(parts, body)
  for (const k of ['tyre']) Object.assign(parts, subdivide([[k, parts[k]]], 1))   // rounder wheels
  for (const [k, q] of Object.entries(parts)) { const P = new Float32Array(q.p), N = new Float32Array(q.n)
    mesh.addPrimitive(out.createPrimitive().setMaterial(mat(k)).setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(P).setBuffer(buf)).setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(N).setBuffer(buf)).setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(q.i)).setBuffer(buf)))
    console.log(name, k, P.length / 3, 'verts') }
  console.log(name, 'size LxWxH', (mx[ax] - mn[ax]).toFixed(2), (mx[2 - ax] - mn[2 - ax]).toFixed(2), (mx[1] - mn[1]).toFixed(2), 'forward', ax ? 'z' : 'x', s) }
await out.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'high' })); await io.write('public/vehicles.glb', out)

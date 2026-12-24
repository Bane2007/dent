// Packs the three free vehicles into public/vehicles.glb: one node per type (car, suv, van), one primitive per part kind,
// transforms baked, metres, x forward, y up, z right, centred, wheels on y=0. node research/pack-vehicles.mjs
import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, weld } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer'
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const SRC = [
  ['car', 'sedan_quaternius', (m, n) => /Wheel/.test(n) ? { Black: 'tyre', Grey: 'rim' }[m] : { LightBlue: 'paint', Windows: 'glass', Black: 'trim', Grey: 'trim', Headlights: 'head', TailLights: 'brake', 'Material.007': 'chrome' }[m]],
  ['suv', 'suv_quaternius', (m, n) => /Wheel/.test(n) ? { Black: 'tyre', Grey: 'rim' }[m] : { White: 'paint', Windows: 'glass', Black: 'trim', Grey: 'trim', Headlights: 'head', TailLights: 'brake' }[m]],
  ['van', 'van_pukkbumxdd', (m, n) => /wheel/.test(n) ? { wheel: 'tyre', kidney: 'rim' }[m] : /pipes/.test(n) ? 'trim' : { bodywork: 'paint', plastic: 'trim', glass: 'glass', front_lights: 'head', back_lights: 'brake', front_lights_down: 'brake', details: 'trim', 'back_plate.001': 'plate', front_plate: 'plate' }[m]]]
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
  for (const [k, q] of Object.entries(parts)) { const P = new Float32Array(q.p.length), N = new Float32Array(q.n.length)
    for (let i = 0; i < q.p.length; i += 3) { const v = rot([q.p[i] - c[0], q.p[i + 1] - mn[1], q.p[i + 2] - c[2]]), w = rot([q.n[i], q.n[i + 1], q.n[i + 2]]); P.set(v, i); N.set(w, i) }
    mesh.addPrimitive(out.createPrimitive().setMaterial(mat(k)).setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(P).setBuffer(buf)).setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(N).setBuffer(buf)).setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(q.i)).setBuffer(buf)))
    console.log(name, k, P.length / 3, 'verts') }
  console.log(name, 'size LxWxH', (mx[ax] - mn[ax]).toFixed(2), (mx[2 - ax] - mn[2 - ax]).toFixed(2), (mx[1] - mn[1]).toFixed(2), 'forward', ax ? 'z' : 'x', s) }
await out.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'high' })); await io.write('public/vehicles.glb', out)

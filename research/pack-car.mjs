// Shrinks the CC-BY car: drops the interior, logos and textures, bakes transforms, one mesh per material. node research/pack-car.mjs
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { flatten, join, weld, simplify, prune, dedup, meshopt, clearNodeTransform, getBounds } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
await MeshoptEncoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), doc = await io.read('assets-src/car.glb'), root = doc.getRoot()
const kind = n => /Rim\b/i.test(n) && /Rim/.test(n) ? 'rim' : { 'Paint 1 Carmine': 'paint', 'Paint 2 Carmine': 'trim', Glass: 'glass', Mirror: 'glass', 'Panel Sides': 'trim', Tireside: 'tyre', Tiretread: 'tyre', Rim1: 'rim', Rim2: 'rim', Disc: 'rim', Headlight: 'head', Brakelight: 'brake', Signallight: 'brake' }[n] ?? 'trim'
const mats = {}; const get = k => mats[k] ??= doc.createMaterial(k).setBaseColorFactor([['paint','trim','glass','tyre','rim','head','brake'].indexOf(k) / 10, 0, 0, 1])
for (const n of root.listNodes()) { const m = n.getMesh(); if (!m) continue
  if (/^(Interior|Engine|License|BodyWindshieldWip|BodyHoodInt|BodyDoor.Handle|BodyUnderside)|BrakePad/.test(n.getName())) { n.setMesh(null); continue }
  for (const p of m.listPrimitives()) { const k = kind(p.getMaterial()?.getName() ?? ''); p.setMaterial(get(k)); for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL'].includes(s)) p.setAttribute(s, null); for (const e of p.listExtensions()) p.setExtension(e.extensionName, null) } }
for (const e of root.listExtensionsUsed()) e.dispose()
await doc.transform(prune(), flatten(), n => n.getRoot().listNodes().forEach(x => x.getMesh() && clearNodeTransform(x)), join({ keepNamed: false }), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: .55, error: .0008 }), prune(), dedup())
for (const s of root.listScenes()) console.log('bounds', getBounds(s))
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { const q = p.getAttribute('POSITION'), mn = q.getMin([]), mx = q.getMax([]); console.log(p.getMaterial().getName(), p.getIndices().getCount() / 3, mn.map(v => v.toFixed(2)), mx.map(v => v.toFixed(2))) }
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' })); await io.write('public/car.glb', doc)

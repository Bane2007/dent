// Lists meshes, materials, vertex counts and bounds of the raw vehicles. node research/inspect-vehicles.mjs
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { getBounds } from '@gltf-transform/functions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
for (const f of ['sedan_quaternius', 'suv_quaternius', 'van_pukkbumxdd']) { const doc = await io.read(`assets-src/vehicles/${f}.glb`), r = doc.getRoot()
  console.log('==', f, 'bounds', JSON.stringify(getBounds(r.listScenes()[0])), 'textures', r.listTextures().length)
  for (const m of r.listMaterials()) console.log('  mat', m.getName(), m.getBaseColorFactor().map(v => v.toFixed(2)).join(','), 'tex', !!m.getBaseColorTexture(), 'met', m.getMetallicFactor(), 'rough', m.getRoughnessFactor())
  for (const n of r.listNodes()) { const me = n.getMesh(); console.log('  node', n.getName(), 'T', n.getTranslation().map(v => +v.toFixed(2)), 'R', n.getRotation().map(v => +v.toFixed(2)), 'S', n.getScale().map(v => +v.toFixed(2)), me ? me.listPrimitives().map(p => `${p.getMaterial()?.getName()}:${p.getAttribute('POSITION').getCount()}v/${(p.getIndices()?.getCount() ?? 0) / 3}t [${p.listSemantics()}]`).join(' ') : '') } }

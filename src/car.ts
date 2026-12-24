import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
// Three real vehicles (research/pack-vehicles.mjs): metres, x forward, y up, z right, centred, wheels on y=0.
type Part = { kind: string; geo: T.BufferGeometry }
type Model = { parts: Part[]; L: number; W: number; H: number; sill: number; hubs: T.Vector3[]; cab: { x0: number; x1: number; belt: number; roof: number }; plate: [T.Vector3, T.Vector3] }
const models: Model[] = []

/** Split every edge longer than max, shared edges once, so nothing cracks when the metal bends. */
function refine(src: T.BufferGeometry, max: number) {
  const g = mergeVertices(new T.BufferGeometry().setAttribute('position', src.attributes.position.clone()).setIndex(src.index ? src.index.clone() : null), 1e-5)
  const P = Array.from(g.attributes.position.array as Float32Array); let I = Array.from(g.index!.array)
  const len = (a: number, b: number) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2])
  for (let it = 0; it < 8; it++) { const mid = new Map<number, number>(), key = (a: number, b: number) => a < b ? a * 1e6 + b : b * 1e6 + a
    const cut = (a: number, b: number) => { if (len(a, b) <= max) return -1; const k = key(a, b); let m = mid.get(k); if (m === undefined) { m = P.length / 3; P.push((P[3 * a] + P[3 * b]) / 2, (P[3 * a + 1] + P[3 * b + 1]) / 2, (P[3 * a + 2] + P[3 * b + 2]) / 2); mid.set(k, m) } return m }
    const out: number[] = []
    for (let t = 0; t < I.length; t += 3) { let [a, b, c] = [I[t], I[t + 1], I[t + 2]], m = [cut(a, b), cut(b, c), cut(c, a)], n = m.filter(x => x >= 0).length
      if (!n) { out.push(a, b, c); continue }
      if (n === 3) { out.push(a, m[0], m[2], m[0], b, m[1], m[2], m[1], c, m[0], m[1], m[2]); continue }
      while (n === 1 ? m[0] < 0 : !(m[0] >= 0 && m[1] >= 0)) { [a, b, c] = [b, c, a]; m = [m[1], m[2], m[0]] }   // rotate: split edges first
      if (n === 1) out.push(a, m[0], c, m[0], b, c); else out.push(m[0], b, m[1], a, m[0], m[1], a, m[1], c) }
    I = out; if (!mid.size) break }
  const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(P, 3)); r.setIndex(I)
  return mergeVertices(toCreasedNormals(r, .55), 1e-5) }

let ready: Promise<void> | undefined
/** Loads once; later calls share the same promise. */
export function loadCar() { return ready ??= load() }
async function load() {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/vehicles.glb')
  for (const name of ['car', 'suv', 'van']) { const node = g.scene.getObjectByName(name)!, parts: Part[] = []
    node.updateMatrixWorld(true)
    node.traverse(o => { const m = o as T.Mesh; if (!m.isMesh) return; const s = m.geometry, geo = new T.BufferGeometry(), f = (a: T.BufferAttribute | T.InterleavedBufferAttribute) => { const r = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) r.set([a.getX(i), a.getY(i), a.getZ(i)], 3 * i); return new T.BufferAttribute(r, 3) }
      geo.setAttribute('position', f(s.attributes.position)); geo.setAttribute('normal', f(s.attributes.normal)); geo.setIndex(s.index); geo.applyMatrix4(m.matrixWorld); parts.push({ kind: (m.material as T.Material).name, geo }) })
    const box = new T.Box3(); for (const p of parts) if (p.kind !== 'tyre' && p.kind !== 'rim') { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox!) }
    const L = box.max.x - box.min.x, H = box.max.y
    let W = 0, sill = H; for (const p of parts) if (p.kind === 'paint') { const a = p.geo.attributes.position; for (let i = 0; i < a.count; i++) { if (a.getY(i) < H * .55) W = Math.max(W, Math.abs(a.getZ(i)) * 2); sill = Math.min(sill, a.getY(i)) } }
    const hubs: T.Vector3[] = [], n: number[] = []   // wheel centres: mean of tyre points per corner
    for (const p of parts) if (p.kind === 'tyre') { const a = p.geo.attributes.position; for (let i = 0; i < a.count; i++) { const k = (a.getX(i) > 0 ? 0 : 2) + (a.getZ(i) > 0 ? 0 : 1); hubs[k] ??= new T.Vector3(); n[k] = (n[k] ?? 0) + 1; hubs[k].x += a.getX(i); hubs[k].y += a.getY(i); hubs[k].z += a.getZ(i) } }
    hubs.forEach((h, k) => h.divideScalar(n[k]))
    // Cabin: the glass box gives windscreen, rear window, beltline and roof.
    const gb = new T.Box3(); let zMax = 0, belt = H; const glass = parts.filter(p => p.kind === 'glass')
    for (const p of glass) { p.geo.computeBoundingBox(); gb.union(p.geo.boundingBox!); zMax = Math.max(zMax, gb.max.z) }
    for (const p of glass) { const a = p.geo.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getZ(i)) > zMax * .8) belt = Math.min(belt, a.getY(i)) }
    const cab = { x0: gb.min.x, x1: gb.max.x, belt, roof: gb.max.y }
    // Number plates: the van has plate panels; the others go under the headlights and between the tail lights.
    const ends = (kind: string, sgn: number) => { const b = new T.Box3(); for (const p of parts) if (p.kind === kind) { const a = p.geo.attributes.position; for (let i = 0; i < a.count; i++) if (Math.sign(a.getX(i)) === sgn) b.expandByPoint(new T.Vector3().fromBufferAttribute(a, i)) } return b }
    const tip = (y: number, sgn: number) => { let x = 0; for (const p of parts) if (p.kind === 'paint' || p.kind === 'trim') { const a = p.geo.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getZ(i)) < .26 && Math.abs(a.getY(i) - y) < .06) x = sgn > 0 ? Math.max(x, a.getX(i)) : Math.min(x, a.getX(i)) } return x }
    const plate = ([1, -1] as const).map(sgn => { const v = ends('plate', sgn); if (!v.isEmpty()) return new T.Vector3((sgn > 0 ? v.max.x : v.min.x) + sgn * .012, (v.min.y + v.max.y) / 2, 0)
      const y = sgn > 0 ? ends('head', 1).min.y - .1 : ends('brake', -1).min.y - .1; return new T.Vector3(tip(y, sgn) + sgn * .014, y, 0) }) as [T.Vector3, T.Vector3]
    const body = parts.filter(p => p.kind !== 'plate').map(p => ({ kind: p.kind, geo: p.kind !== 'tyre' && p.kind !== 'rim' ? refine(p.geo, L / (p.kind === 'paint' ? 46 : 30)) : p.geo }))
    body.push({ kind: 'cabin', geo: interior(cab, sill, W, name === 'van') })
    models.push({ parts: body, L, W, H, sill, hubs, cab, plate }) } }

/** Seats, dash and wheel as plain dark boxes: enough to read through the glass. */
function interior(c: Model['cab'], sill: number, W: number, van: boolean) {
  const out: T.BufferGeometry[] = [], cl = c.x1 - c.x0, wi = W / 2 * .78, up = c.roof - c.belt
  const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, tilt = 0) => { const g = new T.BoxGeometry(sx, sy, sz); g.rotateZ(tilt); g.translate(x, y, z); out.push(g) }
  box(.34, .16, wi * 2, c.x1 - .42, c.belt - .07, 0)   // dash, well behind the windscreen base
  const wheel = new T.TorusGeometry(.15, .022, 5, 14); wheel.rotateY(Math.PI / 2); wheel.rotateZ(-.45); wheel.translate(c.x1 - .66, c.belt + .04, wi * .5); out.push(wheel)
  const seats = (x: number, n: number) => { for (let k = 0; k < n; k++) { const z = n === 1 ? 0 : (k - (n - 1) / 2) * wi; const w = n === 1 ? wi * 1.7 : wi * .78
    box(.42, .12, w, x + .2, c.belt - .3, z); box(.12, up * .62 + .3, w, x, c.belt + up * .1 - .02, z, .18); box(.1, .14, w * .55, x - .06, c.belt + up * .55, z) } }
  if (van) { const x = c.x1 - .95; seats(x, 2); box(.05, up + c.belt - sill, wi * 2, x - .25, (c.roof + sill) / 2, 0) }   // cargo bulkhead
  else { seats(c.x1 - cl * .5, 2); seats(c.x1 - cl * .86, 1) }
  for (const g of out) g.deleteAttribute('uv')
  return mergeGeometries(out) }

const shared: Record<string, T.Material> = {
  trim: new T.MeshStandardMaterial({ color: '#17191c', roughness: .55, metalness: .1 }),
  chrome: new T.MeshStandardMaterial({ color: '#9da3a9', roughness: .45, metalness: .7 }),
  glass: new T.MeshPhysicalMaterial({ color: '#1c252d', roughness: .06, metalness: 0, transparent: true, opacity: .5, envMapIntensity: 1.2, depthWrite: false }),
  cabin: new T.MeshStandardMaterial({ color: '#2a2c30', roughness: .85 }),
  tyre: new T.MeshStandardMaterial({ color: '#26272a', roughness: .86 }),
  rim: new T.MeshPhysicalMaterial({ color: '#a9aeb3', roughness: .42, metalness: .7, clearcoat: .2, clearcoatRoughness: .3, envMapIntensity: .7 }),
  plate: new T.MeshStandardMaterial({ color: '#eceae2', roughness: .45 }),
  head: new T.MeshPhysicalMaterial({ color: '#d9dde0', emissive: '#fff6e6', emissiveIntensity: .2, roughness: .2, metalness: .5, clearcoat: .6, clearcoatRoughness: .1, envMapIntensity: .9 }),
  brake: new T.MeshPhysicalMaterial({ color: '#7a0710', emissive: '#ff1c22', emissiveIntensity: .2, roughness: .2, metalness: .1, clearcoat: .5, clearcoatRoughness: .1 }) }
for (const m of Object.values(shared)) m.side = T.DoubleSide
// Soft contact shadow under the car (the sun's shadow alone leaves the tyres floating).
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.55, 'rgba(0,0,0,.38)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }) })()
const up = new T.Vector3()
let plates = 0
const plateText = () => { const L = 'ABCDEFGHJKLMNOPRSTVWXY', r = (n: number) => L[(n * 7 + plates * 13) % L.length]; plates++; return `${r(1)}${r(3)}${(17 + plates * 37) % 75 + 10} ${r(5)}${r(8)}${r(11)}` }
const plateCache = new Map<string, T.Texture>()
function plateTex(t: string, back: boolean) { const key = t + back; let tx = plateCache.get(key); if (tx) return tx
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d')!
  g.fillStyle = back ? '#f3c51b' : '#f4f4ef'; g.fillRect(0, 0, 512, 112); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4; g.strokeRect(5, 5, 502, 102)
  g.fillStyle = '#16171a'; g.font = '700 82px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 60, 470)
  tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; plateCache.set(key, tx); return tx }
/** Panel gaps and door handles drawn into the paint from object-space position: doors, bonnet, boot. No UVs needed. */
function seams(m: T.MeshPhysicalMaterial, M: Model, sx: number, sy: number, sz: number, style: number) {
  const c = M.cab, A = (c.x1 - .1) * sx, hr = M.hubs[2], rr = hr ? hr.x * sx : -M.L * .3 * sx
  const van = style === 2, B = van ? A - .95 : A - (A - (rr + .12)) * .53, C = van ? B - 1.25 : rr + .12
  const u = { uX: { value: new T.Vector4(A, B, C, (c.x1 + .03) * sx) }, uY: { value: new T.Vector4(c.belt * sy, (M.sill + .05) * sy, M.W / 2 * .72 * sz, style === 0 ? (c.x0 - .03) * sx : -99) } }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vOP, vON;\nvoid main() {\n vOP = position; vON = normal;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec4 uX, uY; varying vec3 vOP, vON;
float gap(float d) { float f = fwidth(d) * 1.2; return 1. - smoothstep(.004, .004 + f, abs(d)); }
void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
 { vec3 p = vOP, n = normalize(vON); float k = 0.;
   if (abs(n.z) > .35 && p.y < uY.x - .03 && p.y > uY.y) { k = max(gap(p.x - uX.x), gap(p.x - uX.y)); k = max(k, gap(p.x - uX.z));
     vec2 h = vec2(p.x - uX.y - .2, p.y - uY.x + .11); if (abs(h.x) < .08 && abs(h.y) < .014) k = max(k, .7);
     h.x = p.x - uX.z - .2; if (uX.z > uX.y - 2. && abs(h.x) < .08 && abs(h.y) < .014) k = max(k, .7); }
   if (n.y > .45) { if (p.x > uX.w) k = max(k, max(gap(p.x - uX.w - .02), gap(abs(p.z) - uY.z)));
     if (p.x < uY.w) k = max(k, max(gap(p.x - uY.w + .02), gap(abs(p.z) - uY.z))); }
   diffuseColor.rgb *= 1. - .78 * k;
   if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03), .85); }`) }
  m.customProgramCacheKey = () => 'seams' }
export class CarMesh extends T.Group {
  private skins: { m: T.Mesh; o: Float32Array; n: Float32Array }[] = []; lamp: T.SpotLight
  constructor(public L: number, public W: number, public H: number, color: string, style = 0) { super()
    const M = models[style] ?? models[0], sx = L / M.L, sy = H / M.H, sz = W / M.W, sw = (sx + sy) / 2
    const paint = new T.MeshPhysicalMaterial({ color, roughness: .5, metalness: .15, clearcoat: .35, clearcoatRoughness: .25, side: T.DoubleSide, envMapIntensity: .65 })
    seams(paint, M, sx, sy, sz, style)
    for (const { kind, geo } of M.parts) { const g = geo.clone(), p = g.attributes.position, round = kind === 'tyre' || kind === 'rim'
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
        if (round) { const h = M.hubs[(x > 0 ? 0 : 2) + (z > 0 ? 0 : 1)], r = h.y * sw; p.setXYZ(i, h.x * sx + (x - h.x) * sw, r + (y - h.y) * sw, h.z * sz + (z - h.z) * Math.min(sw, sz)) } else p.setXYZ(i, x * sx, y * sy, z * sz) }
      if (!round) { const n = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < n.count; i++) { v.set(n.getX(i) / sx, n.getY(i) / sy, n.getZ(i) / sz).normalize(); n.setXYZ(i, v.x, v.y, v.z) } }
      const m = new T.Mesh(g, kind === 'paint' ? paint : shared[kind] ?? shared.trim); m.castShadow = kind !== 'glass'; m.receiveShadow = kind === 'paint'; this.add(m); this.skins.push({ m, o: (p.array as Float32Array).slice(), n: (g.attributes.normal.array as Float32Array).slice() }) }
    // Number plates: real size, white front, yellow back; skinned, so a dent bends them with the bumper.
    const reg = plateText()
    M.plate.forEach((v, k) => { const g = new T.PlaneGeometry(.52, .115, 8, 1); g.rotateY(k ? -Math.PI / 2 : Math.PI / 2); g.translate(v.x * sx, v.y * sy, 0)
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: plateTex(reg, !!k), roughness: .38, side: T.DoubleSide })); this.add(m); this.skins.push({ m, o: (g.attributes.position.array as Float32Array).slice(), n: (g.attributes.normal.array as Float32Array).slice() }) })
    const floor = new T.Mesh(new T.BoxGeometry(L * .78, .22, W * .78), shared.trim); floor.position.y = M.sill * sy + .12; floor.castShadow = true; this.add(floor)
    const ao = new T.Mesh(new T.PlaneGeometry(L * 1.08, W * 1.22), blob.clone()); ao.rotation.x = -Math.PI / 2; ao.position.y = .012; ao.renderOrder = -1
    ao.onBeforeRender = () => { up.set(0, 1, 0).applyQuaternion(this.getWorldQuaternion(new T.Quaternion())); (ao.material as T.MeshBasicMaterial).opacity = Math.max(0, (up.y - .85) / .15) * Math.max(0, 1 - this.position.y * 2) }; this.add(ao)
    this.lamp = new T.SpotLight('#ffeccb', 0, 16, .42, .7, 1.6); this.lamp.visible = false; this.lamp.position.set(L / 2 - .1, .7, 0); this.lamp.target.position.set(L / 2 + 6, -.2, 0); this.add(this.lamp, this.lamp.target) }
  /** Bend the metal. Any number of dents, anywhere: x forward, y left, z up, d deep (metres). */
  dents(D: { x: number; y: number; z: number; d: number }[]) {
    const { L, W, H } = this, B = D.map(q => { const top = q.z > H * .88, end = Math.abs(q.x) / (L / 2) > Math.abs(q.y) / (W / 2) * .97 && Math.abs(q.x) > .4 * L; return { ...q, R: .34 + q.d * 1.05, dx: !top && end ? -Math.sign(q.x) : 0, dy: top ? -1 : 0, dz: !top && !end ? Math.sign(q.y) : 0 } })
    for (const { m, o, n } of this.skins) { const p = m.geometry.attributes.position as T.BufferAttribute, q = m.geometry.attributes.normal as T.BufferAttribute, w = new Float32Array(p.count); let any = false
      for (let i = 0; i < p.count; i++) { const X = o[3 * i], Y = o[3 * i + 1], Z = o[3 * i + 2]; let ax = 0, ay = 0, az = 0, W0 = 0; for (const b of B) { const d = Math.hypot(X - b.x, (Y - b.z) * .8, Z + b.y), k = Math.exp(-((d / b.R) ** 2) * 1.4); if (k < .01) continue; const f = b.d * 1.25 * k * (1 + .3 * Math.sin(X * 9 + Z * 14) * Math.sin(Y * 15 + X * 6)); ax += b.dx * f; ay += b.dy * f + b.d * .2 * k * Math.sin(X * 11 + Z * 8); az += b.dz * f; W0 = Math.max(W0, k) }
        w[i] = W0; if (W0 > .02) any = true; const l = Math.hypot(ax, ay, az), c = l > .34 ? .34 / l : 1; p.setXYZ(i, X + ax * c, Y + ay * c, Z + az * c) }
      p.needsUpdate = true; q.array.set(n)
      if (any) { m.geometry.computeVertexNormals(); for (let i = 0; i < p.count; i++) { const k = Math.min(1, w[i] * 2.5); q.setXYZ(i, n[3 * i] * (1 - k) + q.getX(i) * k, n[3 * i + 1] * (1 - k) + q.getY(i) * k, n[3 * i + 2] * (1 - k) + q.getZ(i) * k) } }
      q.needsUpdate = true; m.geometry.computeBoundingSphere() } }
}

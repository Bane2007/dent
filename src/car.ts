import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
type Part = { kind: string; geo: T.BufferGeometry }
let parts: Part[] = []
export async function loadCar() {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/car.glb'); g.scene.updateMatrixWorld(true)
  g.scene.traverse(o => { const m = o as T.Mesh; if (!m.isMesh) return   // unpack to metres: x forward, y up, centred, 1 long, 1 wide
    const s = m.geometry, n = s.attributes.position.count, P = new Float32Array(3 * n), N = new Float32Array(3 * n), v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.attributes.position, i).applyMatrix4(m.matrixWorld); P.set([(v.z - .238) / 4.357, v.y, -v.x / 2.34], 3 * i); v.fromBufferAttribute(s.attributes.normal, i).applyMatrix3(nm).normalize(); N.set([v.z, v.y, -v.x], 3 * i) }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setIndex(s.index); parts.push({ kind: (m.material as T.Material).name, geo }) }) }
const shared: Record<string, T.Material> = {
  trim: new T.MeshStandardMaterial({ color: '#0a0b0d', roughness: .5, metalness: .4 }), glass: new T.MeshPhysicalMaterial({ color: '#020304', roughness: .04, metalness: .2, clearcoat: 1, envMapIntensity: 1.6 }),
  tyre: new T.MeshStandardMaterial({ color: '#08090a', roughness: .85 }), rim: new T.MeshStandardMaterial({ color: '#8d949c', roughness: .28, metalness: 1 }),
  head: new T.MeshBasicMaterial({ color: new T.Color(5, 4.6, 3.9) }), brake: new T.MeshBasicMaterial({ color: new T.Color(5, .12, .08) }) }
for (const m of Object.values(shared)) m.side = T.DoubleSide
export class CarMesh extends T.Group {
  private skins: { m: T.Mesh; o: Float32Array; n: Float32Array }[] = []; lamp: T.SpotLight
  constructor(public L: number, public W: number, public H: number, color: string) { super()
    const paint = new T.MeshPhysicalMaterial({ color, roughness: .34, metalness: .35, clearcoat: 1, clearcoatRoughness: .04, side: T.DoubleSide, envMapIntensity: 1.25 })
    for (const { kind, geo } of parts) { const g = geo.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * L, p.getY(i) * H / 1.149, p.getZ(i) * W)
      const m = new T.Mesh(g, kind === 'paint' ? paint : shared[kind]); m.castShadow = kind !== 'glass'; this.add(m); this.skins.push({ m, o: (p.array as Float32Array).slice(), n: (g.attributes.normal.array as Float32Array).slice() }) }
    const floor = new T.Mesh(new T.BoxGeometry(L * .86, .3, W * .8), shared.trim); floor.position.y = .38; floor.castShadow = true; this.add(floor)
    this.lamp = new T.SpotLight('#ffeccb', 34, 16, .42, .7, 1.6); this.lamp.position.set(L / 2 - .1, .7, 0); this.lamp.target.position.set(L / 2 + 6, -.2, 0); this.add(this.lamp, this.lamp.target) }
  /** Bend the metal. Any number of dents, anywhere: x forward, y left, z up, d deep (metres). */
  dents(D: { x: number; y: number; z: number; d: number }[]) {
    const { L, W, H } = this, B = D.map(q => { const top = q.z > H * .88, end = Math.abs(q.x) / (L / 2) > Math.abs(q.y) / (W / 2) * .97 && Math.abs(q.x) > .4 * L; return { ...q, R: .34 + q.d * 1.05, dx: !top && end ? -Math.sign(q.x) : 0, dy: top ? -1 : 0, dz: !top && !end ? Math.sign(q.y) : 0 } })
    for (const { m, o, n } of this.skins) { const p = m.geometry.attributes.position as T.BufferAttribute, q = m.geometry.attributes.normal as T.BufferAttribute, w = new Float32Array(p.count); let any = false
      for (let i = 0; i < p.count; i++) { const X = o[3 * i], Y = o[3 * i + 1], Z = o[3 * i + 2]; let ax = 0, ay = 0, az = 0, W0 = 0; for (const b of B) { const d = Math.hypot(X - b.x, (Y - b.z) * .8, Z + b.y), k = Math.exp(-((d / b.R) ** 2) * 1.4); if (k < .01) continue; const f = b.d * 1.25 * k * (1 + .3 * Math.sin(X * 9 + Z * 14) * Math.sin(Y * 15 + X * 6)); ax += b.dx * f; ay += b.dy * f + b.d * .2 * k * Math.sin(X * 11 + Z * 8); az += b.dz * f; W0 = Math.max(W0, k) }
        w[i] = W0; if (W0 > .02) any = true; const l = Math.hypot(ax, ay, az), c = l > .75 ? .75 / l : 1; p.setXYZ(i, X + ax * c, Y + ay * c, Z + az * c) }
      p.needsUpdate = true; q.array.set(n)
      if (any) { m.geometry.computeVertexNormals(); for (let i = 0; i < p.count; i++) { const k = Math.min(1, w[i] * 2.5); q.setXYZ(i, n[3 * i] * (1 - k) + q.getX(i) * k, n[3 * i + 1] * (1 - k) + q.getY(i) * k, n[3 * i + 2] * (1 - k) + q.getZ(i) * k) } }
      q.needsUpdate = true; m.geometry.computeBoundingSphere() } }
}

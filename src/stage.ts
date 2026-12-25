// Sunny street: daylight sky, sun with soft shadows, light asphalt, lane lines, kerbs.
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Pose } from './engine.ts'
import { CarMesh, loadCar } from './car.ts'
export const canvas = document.querySelector('#c') as HTMLCanvasElement
export const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.15
const HAZE = '#d4dde4'
export const world = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 900); world.background = new T.Color(HAZE); world.fog = new T.Fog(HAZE, 50, 280)
// The HDRI's sun sits at azimuth .626 rad, 20 deg up. Turn the sky so it lights the cars from front-left of the usual camera.
const TURN = 1.1, EL = .62, sunAz = .626 - TURN, SUN = new T.Vector3(Math.cos(EL) * Math.cos(sunAz), Math.sin(EL), Math.cos(EL) * Math.sin(sunAz))
const sun = new T.DirectionalLight('#fff0d8', 4.2); sun.position.copy(SUN).multiplyScalar(30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .045; sun.shadow.radius = 4
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 })
const fill = new T.HemisphereLight('#d6e8ff', '#9a9184', .7)
export const rig = new T.Group(); rig.add(sun, sun.target, fill); world.add(rig)
/** Trees and buildings between the camera and the cars melt away (dithered), so they never block the view.
 * The same discard runs in the shadow pass, so a faded tree takes its shadow with it. */
const near = { value: 0 }, eyeW = { value: new T.Vector3() }, camVP = { value: new T.Matrix4() }, clipOn = { value: 0 }
type Sh = { uniforms: Record<string, T.IUniform>; vertexShader: string; fragmentShader: string }
// Trees fade by distance; 'tree' also drops the shadow of a tree whose base is out of shot, so no shadow ever shows
// without its tree. Buildings ('house') fade whole, one at a time, when they stand between the camera and the cars.
const fadeShader = (s: Sh, mode: 'dist' | 'tree' | 'house' = 'dist') => { Object.assign(s.uniforms, { uNear: near, uEye: eyeW, uVP: camVP, uClip: clipOn })
  const head = { dist: '', tree: 'attribute vec3 aBase; uniform mat4 uVP; uniform float uClip;', house: 'attribute float aFade;' }[mode]
  const tail = { dist: '', house: 'vOut = aFade;', tree: 'vec4 cp = uVP * vec4(aBase + vec3(0., 1.5, 0.), 1.); vOut = uClip * (cp.w <= .01 ? 9. : max(abs(cp.x), abs(cp.y)) / cp.w);' }[mode]
  const dk = mode === 'house' ? 'vOut' : 'smoothstep(uNear - 2.5, uNear + .5, distance(vFadeW, uEye)) * (1. - smoothstep(1., 1.25, vOut))'
  s.vertexShader = s.vertexShader.replace('void main() {', `varying vec3 vFadeW, vFadeN; varying float vOut; ${head}\nvoid main() {`).replace('#include <project_vertex>', `#include <project_vertex>
 vec4 fw = vec4(transformed, 1.); vec3 fn = normal;
#ifdef USE_INSTANCING
 fw = instanceMatrix * fw; fn = mat3(instanceMatrix) * fn;
#endif
 vFadeW = (modelMatrix * fw).xyz; vFadeN = normalize(mat3(modelMatrix) * fn); vOut = 0.; ${tail}`)
  s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float uNear; uniform vec3 uEye; varying vec3 vFadeW, vFadeN; varying float vOut;\nvoid main() {\n float dk = ${dk}; if (dk < .2 || fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > dk) discard;`) }
const fade = <M extends T.Material>(m: M, mode: 'dist' | 'house' = 'dist', extra?: (s: Sh) => void) => { m.onBeforeCompile = s => { fadeShader(s, mode); extra?.(s) }; m.customProgramCacheKey = () => 'fade' + mode; return m }
const depth = (mode: 'dist' | 'tree' | 'house') => { const m = new T.MeshDepthMaterial(); m.onBeforeCompile = s => fadeShader(s, mode); m.customProgramCacheKey = () => 'fade' + mode; return m }
const treeDepth = depth('tree'), houseDepth = depth('house')
const faded = <O extends T.Mesh>(o: O, d: T.Material) => { o.customDepthMaterial = d; return o }
/** Buildings in the line of sight: boxes, and how faded each one is (eased per frame). */
const homes: { box: T.Box3; f: number }[] = []; let house: T.InstancedMesh | null = null
const ray = new T.Ray(), hitP = new T.Vector3()
function clearView(dt: number) { if (!house) return; const a = house.geometry.attributes.aFade as T.InstancedBufferAttribute, d = eye.distanceTo(at); ray.origin.copy(eye); ray.direction.copy(at).sub(eye).normalize(); let dirty = false
  homes.forEach((h, i) => { const block = h.box.distanceToPoint(eye) < 3 || (ray.intersectBox(h.box, hitP) !== null && hitP.distanceTo(eye) < d), f = h.f + ((block ? 0 : 1) - h.f) * Math.min(1, dt * 5)
    if (Math.abs(f - h.f) > .002 || (f !== h.f && (f < .01 || f > .99))) { h.f = f < .01 ? 0 : f > .99 ? 1 : f; a.setX(i, h.f); dirty = true } })
  if (dirty) a.needsUpdate = true }
const lumpy = () => { const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + .09 * Math.sin(v.x * 5.1 + v.y * 2.3) * Math.sin(v.z * 4.7 - v.y * 3.1) + .05 * Math.sin(v.x * 11 + v.z * 9); p.setXYZ(i, v.x * n, v.y * n, v.z * n) } g.deleteAttribute('normal'); const m = mergeVertices(g); m.computeVertexNormals(); return m }
const tex = (draw: (g: CanvasRenderingContext2D, s: number) => void, s = 256) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d')!, s); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t }
export async function loadStreet() {
  const tl = new T.TextureLoader(), [h, c, n] = await Promise.all([new HDRLoader().loadAsync('/day.hdr'), tl.loadAsync('/road_day.webp'), tl.loadAsync('/road_n.webp')])
  // The sun disc is far too hot for reflections (the directional light already is the sun): clip it.
  const px = h.image.data as Uint16Array; for (let i = 0; i < px.length; i++) if ((i & 3) !== 3 && T.DataUtils.fromHalfFloat(px[i]) > 24) px[i] = T.DataUtils.toHalfFloat(24)
  h.mapping = T.EquirectangularReflectionMapping; world.environment = h; world.environmentIntensity = .95; world.environmentRotation.y = world.backgroundRotation.y = TURN
  world.background = tex((g, s) => { const r = g.createLinearGradient(0, 0, 0, s); r.addColorStop(0, '#6f9fd6'); r.addColorStop(.38, '#a9c7e6'); r.addColorStop(.5, HAZE); r.addColorStop(1, HAZE); g.fillStyle = r; g.fillRect(0, 0, s, s) }); world.background.mapping = T.EquirectangularReflectionMapping
  for (const t of [c, n]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(250, 250); t.anisotropy = 8 } c.colorSpace = T.SRGBColorSpace
  const asphalt = new T.MeshStandardMaterial({ map: c, normalMap: n, normalScale: new T.Vector2(.7, .7), color: '#8f9296', roughness: .9, envMapIntensity: .6 })
  const road = new T.Mesh(new T.PlaneGeometry(1200, 1200), asphalt); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; world.add(road)
  // Lines: white paint, slightly worn. A two-lane road along x, 11 m between kerbs.
  const paint = new T.MeshStandardMaterial({ color: '#f3f2ee', roughness: .62, polygonOffset: true, polygonOffsetFactor: -2, map: tex((g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,118,112,${Math.random() * .35})`; g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 2) } }) })
  const M = new T.Matrix4(), Q = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)), V = new T.Vector3(), S = new T.Vector3(1, 1, 1), bars: [number, number, number, number][] = []
  for (let x = -400; x < 400; x += 9) if (Math.abs(x) > 8) bars.push([x, 0, 3, .15])   // centre dashes, none in the junction
  for (const z of [-4.9, 4.9]) for (const o of [-1, 1]) bars.push([o * 203, z, 394, .14])   // edge lines, broken by the side road
  for (let z = 8; z < 200; z += 9) for (const o of [-1, 1]) bars.push([0, o * z, .15, 3])   // side road: a crossroads at x = 0
  for (const x of [-4.9, 4.9]) for (const o of [-1, 1]) bars.push([x, o * 103, .14, 194])
  for (let k = 0; k < 9; k++) bars.push([-17, -4.2 + k * 1.05, 3.6, .55])   // zebra
  const lines = new T.InstancedMesh(new T.PlaneGeometry(1, 1), paint, bars.length); bars.forEach(([x, z, l, w], i) => lines.setMatrixAt(i, M.compose(V.set(x, .006, z), Q, S.set(l, w, 1)))); lines.receiveShadow = true; world.add(lines)
  // Kerbs and pavement: warm pale concrete either side.
  const stone = new T.MeshStandardMaterial({ color: '#d9d4cb', roughness: .8 }), walk = new T.MeshStandardMaterial({ color: '#c9c3b8', roughness: .9, map: tex((g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(90,85,78,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s); for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(110,104,96,${Math.random() * .18})`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2) } }) })
  walk.map!.wrapS = walk.map!.wrapT = T.RepeatWrapping; walk.map!.repeat.set(533, 133)
  for (const z of [-1, 1]) for (const o of [-1, 1]) { const kerb = new T.Mesh(new T.BoxGeometry(394.35, .15, .3), stone), side = new T.Mesh(new T.BoxGeometry(.3, .15, 194.35), stone); kerb.position.set(o * 203, .075, z * 5.65); side.position.set(o * 5.65, .075, z * 103); kerb.castShadow = kerb.receiveShadow = side.castShadow = side.receiveShadow = true
    const pave = new T.Mesh(new T.PlaneGeometry(394.2, 200), walk); pave.rotation.x = -Math.PI / 2; pave.position.set(o * 202.9, .14, z * 105.8); pave.receiveShadow = true; world.add(kerb, side, pave) }
  // Bollards along the far kerb, a few steps apart.
  const post = new T.InstancedMesh(new T.CylinderGeometry(.07, .08, .9, 14), new T.MeshStandardMaterial({ color: '#2d3136', roughness: .45, metalness: .5 }), 24)
  for (let i = 0; i < 24; i++) post.setMatrixAt(i, M.compose(V.set(i < 12 ? -70 + i * 5 : -45 + i * 5, .59, -6.35), new T.Quaternion(), S.set(1, 1, 1))); post.castShadow = true; world.add(post)
  // Street trees in square pits, both sides: a few lumpy crowns each, never two alike.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spots: [number, number][] = []
  for (let x = -150; x < 150; x += 11 + rnd() * 5) if (Math.abs(x) > 9) spots.push([x, -9.2 - rnd() * .6]); for (let x = -146; x < 150; x += 12 + rnd() * 6) if (Math.abs(x) > 9) spots.push([x, 9.4 + rnd() * .6])
  const crowns = new T.InstancedMesh(lumpy(), fade(new T.MeshStandardMaterial({ color: '#ffffff', roughness: .9 })), spots.length * 4), trunks = new T.InstancedMesh(new T.CylinderGeometry(.1, .16, 1, 7), fade(new T.MeshStandardMaterial({ color: '#5b4a3c', roughness: .95 })), spots.length), pits = new T.InstancedMesh(new T.PlaneGeometry(1.5, 1.5), fade(new T.MeshStandardMaterial({ color: '#6b5d4c', roughness: 1 })), spots.length)
  const E = new T.Euler(), C = new T.Color(), R = new T.Quaternion()
  const base = (n: number, per: number) => new T.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, z]) => Array(per).fill([x, 0, z]).flat())).slice(0, n * 3), 3)
  crowns.geometry.setAttribute('aBase', base(spots.length * 4, 4)); trunks.geometry.setAttribute('aBase', base(spots.length, 1))
  spots.forEach(([x, z], i) => { const h = 2.6 + rnd() * 1.2, s = 1.5 + rnd() * .7
    trunks.setMatrixAt(i, M.compose(V.set(x, .14 + h / 2, z), R.identity(), S.set(1, h, 1))); pits.setMatrixAt(i, M.compose(V.set(x, .145, z), Q, S.set(1, 1, 1)))
    for (let k = 0; k < 4; k++) { const j = 4 * i + k, a = rnd() * 6.3, r = k ? s * (.45 + rnd() * .3) : 0, c = k ? s * (.55 + rnd() * .25) : s
      crowns.setMatrixAt(j, M.compose(V.set(x + Math.cos(a) * r, .14 + h + c * .55 + (k ? rnd() * s * .7 : 0), z + Math.sin(a) * r), R.setFromEuler(E.set(rnd() * 3, rnd() * 3, rnd() * 3)), S.set(c, c * (.8 + rnd() * .3), c)))
      crowns.setColorAt(j, C.setHSL(.24 + rnd() * .06, .38 + rnd() * .15, .26 + rnd() * .1)) } })
  crowns.castShadow = trunks.castShadow = true; pits.receiveShadow = crowns.receiveShadow = true; faded(crowns, treeDepth); faded(trunks, treeDepth); world.add(crowns, trunks, pits)
  // Low blocks set back behind the pavements on all four corners: one instanced box, windows from world position.
  const win = tex((g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); const r = g.createLinearGradient(0, s * .2, 0, s * .8); r.addColorStop(0, '#8fa3b5'); r.addColorStop(.45, '#4a5967'); r.addColorStop(1, '#2c353e')
    g.fillStyle = '#b9b3a9'; g.fillRect(s * .17, s * .2, s * .66, s * .62); g.fillStyle = r; g.fillRect(s * .2, s * .23, s * .6, s * .56); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(s * .495, s * .23, s * .01, s * .56); g.fillStyle = '#a49d92'; g.fillRect(s * .15, s * .79, s * .7, s * .045)
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, s * .96, s, s * .04) }, 128)
  win.wrapS = win.wrapT = T.RepeatWrapping; win.anisotropy = 8
  const blocks: [number, number, number, number, number][] = []   // x, z centre, width x, depth z, storeys
  for (const qx of [-1, 1]) for (const qz of [-1, 1]) { let x = 12.5; for (let k = 0; k < 4; k++) { const w = 11 + rnd() * 8, d = 10 + rnd() * 4; blocks.push([qx * (x + w / 2), qz * (14.5 + d / 2), w, d, 2 + Math.floor(rnd() * 2)]); x += w + .4 + rnd() * 2 }
    let z = 27; for (let k = 0; k < 2; k++) { const d = 11 + rnd() * 7, w = 10 + rnd() * 3; blocks.push([qx * (13 + w / 2), qz * (z + d / 2), w, d, 2 + Math.floor(rnd() * 2)]); z += d + .5 + rnd() * 2 } }
  const tints = ['#efe5d3', '#dedcd6', '#e7cdb6', '#d5dade', '#e9dcc0', '#d9d0c4']
  house = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), fade(new T.MeshStandardMaterial({ map: win, roughness: .82 }), 'house', s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec3 an = abs(vFadeN); vec2 fu = an.x > .5 ? vFadeW.zy : vFadeW.xy;
 vec4 tc = an.y > .5 ? vec4(.66, .65, .63, 1.) : texture2D(map, (fu - vec2(0., .14)) / vec2(3.2, 3.1)); diffuseColor *= tc;`) }), blocks.length)
  house.geometry.setAttribute('aFade', new T.InstancedBufferAttribute(new Float32Array(blocks.length).fill(1), 1))
  blocks.forEach(([x, z, w, d, n], i) => { const h = n * 3.1 + .45; homes.push({ box: new T.Box3().setFromCenterAndSize(new T.Vector3(x, .14 + h / 2, z), new T.Vector3(w + 1, h + 1, d + 1)), f: 1 }); house!.setMatrixAt(i, M.compose(V.set(x, .14 + h / 2, z), R.identity(), S.set(w, h, d))); house!.setColorAt(i, C.set(tints[i % tints.length])) })
  house.castShadow = house.receiveShadow = true; faded(house, houseDepth); world.add(house)
  // A few parked cars along the kerbs, well away from the junction.
  await loadCar()
  for (const [x, z, h, L, W, H, col, st] of [[-38, -4.5, 0, 4.5, 1.85, 1.42, '#e8e8e4', 0], [46, 4.5, Math.PI, 4.75, 1.95, 1.75, '#7b8087', 1], [-4.5, 41, Math.PI / 2, 4.5, 1.85, 1.42, '#1e2c45', 0]] as const) {
    const c = new CarMesh(L, W, H, col, st); c.position.set(x, 0, z); c.rotation.y = h; world.add(c) } }
const comp = new EffectComposer(gl, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new T.Vector2(4, 4), .12, .4, 2.4); comp.addPass(new RenderPass(world, cam)); comp.addPass(bloom); comp.addPass(new OutputPass())
export const at = new T.Vector3(), eye = new T.Vector3(), toAt = new T.Vector3(), toEye = new T.Vector3()
// Lite mode skips the bloom pass and draws fewer pixels: on touch devices from the start, elsewhere once frames run slow.
let lite = matchMedia('(pointer: coarse)').matches || innerWidth < 700, ft = 0, fn = 0
const adapt = !/[?&]slow=/.test(location.search)
export function resize() { const r = Math.min(lite ? 1.25 : 2, devicePixelRatio); gl.setPixelRatio(r); gl.setSize(innerWidth, innerHeight, false); comp.setPixelRatio(r); comp.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
/** Put a thing of this width (m) nicely in the free part of the screen. az/el in radians. */
export function shoot(x: number, z: number, width: number, az: number, el: number, snap = false, lift = 0) {
  const tall = innerHeight > innerWidth, half = Math.tan(cam.fov * Math.PI / 360), d = Math.max(width / 2 / (half * cam.aspect), width * .3 / half) * 1.12, down = d * half * (lift || (tall ? .3 : .24))
  toAt.set(x, .4, z); toEye.set(x + Math.cos(az) * Math.cos(el) * d, .4 + Math.sin(el) * d, z + Math.sin(az) * Math.cos(el) * d); const f = toAt.clone().sub(toEye).normalize(), up = new T.Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize().multiplyScalar(-down); toAt.add(up); toEye.add(up); toEye.y = Math.max(.5, toEye.y); if (snap) { at.copy(toAt); eye.copy(toEye) } }
let day = 0
/** Work light: a touch brighter while placing cars. */
export function render(dt: number, speed = 3.2, bright = false) { day += ((bright ? 1 : 0) - day) * Math.min(1, dt * 5); gl.toneMappingExposure = 1.15 + day * .1; const k = 1 - Math.exp(-dt * speed); at.lerp(toAt, k); eye.lerp(toEye, k); cam.position.copy(eye); cam.lookAt(at); clearView(dt); near.value = eye.distanceTo(at); eyeW.value.copy(eye); cam.updateMatrixWorld(); camVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); clipOn.value = 1; rig.position.set(at.x, 0, at.z); if (!lite && adapt && dt > 0) { ft += dt; if (++fn === 90) { if (ft / fn > 1 / 40) { lite = true; resize() } ft = fn = 0 } } if (lite) gl.render(world, cam); else comp.render(dt) }
export const pose = (m: T.Object3D, p: Pose) => { m.position.set(p.x, 0, -p.y); m.rotation.y = p.h }
/** Photograph the scene from above, for the picture choices. */
const top = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80)
export function photo(w: number, h: number, cx: number, cz: number, span: number) {
  const s = new T.Vector2(); gl.getSize(s); const r = gl.getPixelRatio(), sp = Math.max(span, 1), a = w / h, fog = world.fog; gl.setPixelRatio(1); gl.setSize(w, h, false); top.left = -sp * a / 2; top.right = sp * a / 2; top.top = sp / 2; top.bottom = -sp / 2; top.position.set(cx, 40, cz + 9); top.lookAt(cx, 0, cz); top.updateProjectionMatrix()
  rig.position.set(cx, 0, cz); world.fog = null; near.value = 0; clipOn.value = 0; gl.toneMappingExposure = 1.2; gl.render(world, top); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(gl.domElement, 0, 0); world.fog = fog; gl.setPixelRatio(r); gl.setSize(s.x, s.y, false); return c }

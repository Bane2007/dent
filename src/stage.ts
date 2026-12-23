// Night street: light, wet road, camera, bloom.
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import type { Pose } from './engine.ts'
export const canvas = document.querySelector('#c') as HTMLCanvasElement
export const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05
export const world = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 300); world.background = new T.Color('#050609'); world.fog = new T.Fog('#07080c', 30, 95)
const key = new T.SpotLight('#ffd9b0', 230, 60, .62, .8, 1.7); key.position.set(-9, 13, -8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.radius = 6
const rim = new T.DirectionalLight('#7fa8ff', .7); rim.position.set(8, 6, 10); export const rig = new T.Group(); rig.add(key, key.target, rim, rim.target); world.add(rig)
export async function loadStreet() {
  const tl = new T.TextureLoader(), [h, c, n] = await Promise.all([new HDRLoader().loadAsync('/night.hdr'), tl.loadAsync('/road_c.webp'), tl.loadAsync('/road_n.webp')])
  h.mapping = T.EquirectangularReflectionMapping; world.environment = h; world.environmentIntensity = .62; world.background = h; world.backgroundBlurriness = .32; world.backgroundIntensity = .16
  for (const t of [c, n]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(44, 44); t.anisotropy = 8 } c.colorSpace = T.SRGBColorSpace
  const wet = new T.MeshPhysicalMaterial({ map: c, normalMap: n, normalScale: new T.Vector2(.55, .55), color: '#59606b', roughness: .42, metalness: .1, envMapIntensity: .55 })
  const road = new T.Mesh(new T.PlaneGeometry(200, 200), wet); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; world.add(road)
  const line = new T.MeshStandardMaterial({ color: '#cfd3d8', roughness: .6 }), M = new T.Matrix4(), Q = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)), d = new T.InstancedMesh(new T.PlaneGeometry(3, .14), line, 60)
  for (let i = 0; i < 60; i++) d.setMatrixAt(i, M.compose(new T.Vector3((i % 20 - 10) * 7, .008, (Math.floor(i / 20) - 1) * 11), Q, new T.Vector3(1, 1, 1))); d.receiveShadow = true; world.add(d) }
const comp = new EffectComposer(gl, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new T.Vector2(4, 4), .16, .5, 1.6); comp.addPass(new RenderPass(world, cam)); comp.addPass(bloom); comp.addPass(new OutputPass())
export const at = new T.Vector3(), eye = new T.Vector3(), toAt = new T.Vector3(), toEye = new T.Vector3()
export function resize() { const r = Math.min(innerWidth < 700 ? 1.75 : 2, devicePixelRatio); gl.setPixelRatio(r); gl.setSize(innerWidth, innerHeight, false); comp.setPixelRatio(r); comp.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
/** Put a thing of this width (m) nicely in the free part of the screen. az/el in radians. */
export function shoot(x: number, z: number, width: number, az: number, el: number, snap = false, lift = 0) {
  const tall = innerHeight > innerWidth, half = Math.tan(cam.fov * Math.PI / 360), d = Math.max(width / 2 / (half * cam.aspect), width * .3 / half) * 1.12, down = d * half * (lift || (tall ? .3 : .24))
  toAt.set(x, .4, z); toEye.set(x + Math.cos(az) * Math.cos(el) * d, .4 + Math.sin(el) * d, z + Math.sin(az) * Math.cos(el) * d); const f = toAt.clone().sub(toEye).normalize(), up = new T.Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize().multiplyScalar(-down); toAt.add(up); toEye.add(up); toEye.y = Math.max(.5, toEye.y); if (snap) { at.copy(toAt); eye.copy(toEye) } }
let day = 0
/** Work light: bright for placing cars, night for the film. */
export function render(dt: number, speed = 3.2, bright = false) { day += ((bright ? 1 : 0) - day) * Math.min(1, dt * 5); gl.toneMappingExposure = 1.05 + day * .9; world.environmentIntensity = .62 + day * 1.1; const k = 1 - Math.exp(-dt * speed); at.lerp(toAt, k); eye.lerp(toEye, k); cam.position.copy(eye); cam.lookAt(at); rig.position.set(at.x, 0, at.z); comp.render(dt) }
export const pose = (m: T.Object3D, p: Pose) => { m.position.set(p.x, 0, -p.y); m.rotation.y = p.h }
/** Photograph the scene from above, for the picture choices. */
const top = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80)
export function photo(w: number, h: number, cx: number, cz: number, span: number) {
  const s = new T.Vector2(); gl.getSize(s); const r = gl.getPixelRatio(), sp = Math.max(span, 1), a = w / h, fog = world.fog; gl.setPixelRatio(1); gl.setSize(w, h, false); top.left = -sp * a / 2; top.right = sp * a / 2; top.top = sp / 2; top.bottom = -sp / 2; top.position.set(cx, 40, cz + 9); top.lookAt(cx, 0, cz); top.updateProjectionMatrix()
  rig.position.set(cx, 0, cz); const e = world.environmentIntensity; world.fog = null; world.environmentIntensity = 1.5; gl.toneMappingExposure = 1.7; gl.render(world, top); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(gl.domElement, 0, 0); world.fog = fog; world.environmentIntensity = e; gl.setPixelRatio(r); gl.setSize(s.x, s.y, false); return c }

import * as T from 'three'
import '@fontsource-variable/archivo/standard.css'
import './styles.css'
import { CarMesh, loadCar } from './car.ts'
import { at, cam, canvas, loadStreet, photo, render, resize as size, shoot as aim0, world } from './stage.ts'
import { crash, thump, wake } from './sound.ts'
import { guess, loadBrain } from './brain.ts'
import type { Dent, Evidence, Found, Lie, Rest, Story } from './infer3d.ts'
import type { Spec } from './crash3d.ts'

type Film = { frames: number[][][]; rest: { x: number; y: number; h: number }[]; hitAt: [number, number]; hitFrame: number }
type Answer = Found & { film: Film | null }
type Live = { k: number; sims: number; rest: { x: number; y: number; h: number }[] | null }
// Wide screens: the panel sits on the left, so the scene's centre moves right and the camera stops lifting for a bottom sheet.
const side = () => innerWidth >= 900 && innerWidth / innerHeight > 1.15
const shoot = (x: number, z: number, w: number, az: number, el: number, snap = false, lift = 0) => aim0(x, z, w, az, el, snap, side() ? 0 : lift)
const resize = () => { size(); if (side()) cam.setViewOffset(innerWidth, innerHeight, -Math.min(290, innerWidth * .23), 0, innerWidth, innerHeight); else cam.clearViewOffset(); cam.updateProjectionMatrix() }
const $ = <E extends HTMLElement>(s: string) => document.querySelector(s) as E, ui = $('#ui'), dots = $('#dots'), tall = () => innerHeight > innerWidth
const NAME = ['Red', 'Yellow'], PAINT = ['#d3121c', '#f2a900'], TYPES: [string, Spec][] = [['Car', { L: 4.5, W: 1.85, H: 1.42, m: 1500 }], ['SUV', { L: 4.75, W: 1.95, H: 1.75, m: 2150 }], ['Van', { L: 5.2, W: 2, H: 2.5, m: 2400 }]]
const ROADS: [string, [number, number]][] = [['Dry road', [.6, .85]], ['Wet', [.35, .6]], ['Sandy', [.3, .5]]], LIES: [string, Lie][] = [['On its wheels', 'wheels'], ['On its side', 'side'], ['On its roof', 'roof']], DEPTH = [.1, .25, .48]
const workers = [0, 1, 2].map(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })); let ticket = 0
const ask = <R>(w: number, msg: object, live?: (l: Live) => void) => new Promise<R>(ok => { const id = ++ticket, f = (e: MessageEvent) => { if (e.data.id !== id) return; if (e.data.live) return live?.(e.data.live); workers[w].removeEventListener('message', f); ok(e.data.out) }; workers[w].addEventListener('message', f); workers[w].postMessage({ id, ...msg }) })

let E: Evidence, type = [0, 0], cars: CarMesh[] = [], reel: Film | null = null, clock = 0, step = 0, turn = 0, spin = .9, banged = false, run = 0, focus = 0, picked = 0, answers: Answer[] = []
const spec = (i: number) => i ? E.b : E.a, dents = (i: number) => i ? E.dentsB : E.dentsA, rest = (i: number) => i ? E.restB : E.restA
const blank = (): Evidence => ({ a: { ...TYPES[0][1] }, b: { ...TYPES[0][1] }, dentsA: [], dentsB: [], restA: { x: -2, y: 1, h: .4, lie: 'wheels' }, restB: { x: 3, y: -1, h: -1, lie: 'wheels' }, mu: ROADS[0][1], loose: 1.3 })
const box = (c: string, glow: number) => { const g = new T.Group(), m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(glow), transparent: true }); for (let k = 0; k < 4; k++) g.add(new T.Mesh(new T.BoxGeometry(1, .015, 1), m)); g.visible = false; world.add(g); return g }
const outline = PAINT.map(c => box(c, 2.2)), ghosts = [0, 1, 2].map(() => PAINT.map(c => box(c, 1.3)))
const flat = (g: T.Group, s: Spec, p: { x: number; y: number; h: number }, pad = .35, t = .07) => { const L = s.L + pad, W = s.W + pad; g.position.set(p.x, 0, -p.y); g.rotation.y = p.h; g.children.forEach((c, k) => { c.scale.set(k < 2 ? L : t, 1, k < 2 ? t : W); c.position.set(k < 2 ? 0 : (k === 2 ? 1 : -1) * L / 2, .03, k < 2 ? (k ? 1 : -1) * W / 2 : 0) }) }
const trail = [0, 1].map(() => { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .55, side: T.DoubleSide, depthWrite: false })); m.frustumCulled = false; world.add(m); return m })
const bits = new T.InstancedMesh(new T.TetrahedronGeometry(.045), new T.MeshStandardMaterial({ color: '#c9d2d8', roughness: .35, metalness: .2 }), 90); bits.frustumCulled = false; world.add(bits)
const fly = Array.from({ length: 90 }, () => ({ a: Math.random() * 6.3, v: 1 + Math.random() ** 2 * 7, u: 1 + Math.random() * 4, s: .4 + Math.random() * 1.3 }))

const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0)
function lay(i: number, r: Rest = rest(i)) { const c = cars[i], s = spec(i), roll = r.lie === 'wheels' ? 0 : r.lie === 'side' ? Math.PI / 2 : Math.PI; c.quaternion.setFromAxisAngle(Y, r.h).multiply(new T.Quaternion().setFromAxisAngle(X, roll)); c.position.set(0, 0, 0); const mid = new T.Vector3(0, r.lie === 'wheels' ? 0 : s.H / 2, 0).applyQuaternion(c.quaternion); c.position.set(r.x - mid.x, r.lie === 'wheels' ? 0 : r.lie === 'side' ? s.W / 2 - mid.y : s.H / 2 - mid.y, -r.y - mid.z) }
function build() { cars.forEach(c => world.remove(c)); cars = [0, 1].map(i => new CarMesh(spec(i).L, spec(i).W, spec(i).H, PAINT[i], type[i])); cars.forEach((c, i) => { world.add(c); c.dents(dents(i)) }) }
function clean() { reel = null; run++; [...outline, ...ghosts.flat(), ...trail, bits].forEach(o => o.visible = false); cars.forEach(c => c.visible = true) }
function paint(html: string, n = 0) { const same = n === step && n !== 5; step = n; ui.className = 's' + n + (same ? ' still' : ''); ui.innerHTML = html; const cur = n === 2 ? 1 : n > 2 ? n - 1 : n; dots.innerHTML = n ? ['Dents', 'Stops', 'Claim', 'Verdict'].map((t, k) => `<li class="${k + 1 === cur ? 'now' : k + 1 < cur ? 'on' : ''}">${k + 1}<span> ${t}</span></li>`).join('') : '' }
const tap = (sel: string, f: (i: number, el: HTMLElement) => void) => ui.querySelectorAll<HTMLElement>(sel).forEach((e, i) => e.onclick = () => { wake(); f(i, e) })
const pills = (id: string, names: string[], on: number) => `<div class="pills" id="${id}">${names.map((t, k) => `<button aria-pressed="${k === on}">${t}</button>`).join('')}</div>`

/* ---------- film ---------- */
const turnBy = new T.Quaternion(), body = new T.Quaternion(); let map = { c: 1, s: 0, x: 0, y: 0, ox: 0, oy: 0 }
const put = (x: number, y: number) => ({ x: map.ox + map.c * (x - map.x) - map.s * (y - map.y), y: map.oy + map.s * (x - map.x) + map.c * (y - map.y) })
// Only the cars' places relative to each other are evidence, so turn and slide the whole crash until the car that
// came in fastest drives along a road and the hit lands in the junction. Running it again changes nothing.
function onRoad(f: Film) { const t = E.restA.h - f.rest[0].h, c = Math.cos(t), s = Math.sin(t), P = (x: number, y: number) => ({ x: E.restA.x + c * (x - f.rest[0].x) - s * (y - f.rest[0].y), y: E.restA.y + s * (x - f.rest[0].x) + c * (y - f.rest[0].y) })
  const go = (k: number) => { const a = f.frames[0][k], b = f.frames[f.hitFrame][k]; return Math.hypot(b[0] - a[0], b[1] - a[1]) }, k = go(0) > go(1) ? 0 : 1
  const a = P(f.frames[0][k][0], f.frames[0][k][1]), b = P(f.frames[f.hitFrame][k][0], f.frames[f.hitFrame][k][1]), d = Math.atan2(b.y - a.y, b.x - a.x), q = Math.round(d / (Math.PI / 2)) * Math.PI / 2 - d, H = P(...f.hitAt), cq = Math.cos(q), sq = Math.sin(q)
  for (const r of [E.restA, E.restB]) { const x = r.x - H.x, y = r.y - H.y; r.x = cq * x - sq * y; r.y = sq * x + cq * y; r.h += q } }
function play(f: Film) { onRoad(f); reel = f; clock = .1; banged = false; const t = E.restA.h - f.rest[0].h; map = { c: Math.cos(t), s: Math.sin(t), x: f.rest[0].x, y: f.rest[0].y, ox: E.restA.x, oy: E.restA.y }; turnBy.setFromAxisAngle(Y, t)   // lay the film over the scene the drivers set up
  trail.forEach((m, k) => { const v: number[] = [], ix: number[] = [], s = spec(k); f.frames.slice(f.hitFrame).forEach((fr, i) => { const [px, py, , w, qx, qy, z] = fr[k], h = Math.atan2(2 * (qx * qy + w * z), 1 - 2 * (qy * qy + z * z)) + t, up = 1 - 2 * (qx * qx + qy * qy) > .7 ? .012 : -1, p = put(px, py); for (const o of [1, -1]) for (const e of [-.09, .09]) { const a = -.29 * s.L, b = o * .4 * s.W + e; v.push(p.x + Math.cos(h) * a - Math.sin(h) * b, up, -(p.y + Math.sin(h) * a + Math.cos(h) * b)) } if (i) for (const o of [0, 2]) { const b = 4 * i + o; ix.push(b - 4, b - 3, b, b, b - 3, b + 1) } }); m.geometry.dispose(); m.geometry = new T.BufferGeometry(); m.geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3)); m.geometry.setIndex(ix) })
  outline.forEach((g, i) => flat(g, spec(i), rest(i))); cars.forEach(c => c.dents([])); aim(true) }
function aim(snap = false) { const f = reel!, i = Math.min(f.frames.length - 1, Math.floor(clock * 60)), F = f.frames[i], a = put(F[0][0], F[0][1]), b = put(F[1][0], F[1][1]), g = Math.min(34, Math.hypot(a.x - b.x, a.y - b.y)); shoot((a.x + b.x) / 2, -(a.y + b.y) / 2, Math.max(tall() ? 5.6 : 7.5, Math.min(g, tall() ? 7 : 12) + (tall() ? 4.4 : 5.2)), focus + clock * .1, .3 + Math.min(.35, g * .02), snap); return i }
function roll(dt: number) { const f = reel!, i = aim(false), T1 = (i - f.hitFrame) / 60; clock += dt * (T1 > -.1 && T1 < .35 ? .18 : 1)
  f.frames[i].forEach((q, k) => { const p = put(q[0], q[1]), cg = .37 * spec(k).H; body.set(q[4], q[6], -q[5], q[3]).premultiply(turnBy); cars[k].quaternion.copy(body); const d = new T.Vector3(0, cg, 0).applyQuaternion(body); cars[k].position.set(p.x - d.x, q[2] - d.y, -p.y - d.z) })
  const hit = T1 >= 0; if (hit && !banged) { banged = true; cars.forEach((c, k) => c.dents(dents(k))); if (step) crash(); at.y += .25 }
  trail.forEach(m => { m.visible = hit; m.geometry.setDrawRange(0, Math.max(0, i - f.hitFrame) * 12) }); outline.forEach(o => o.visible = step === 5); bits.visible = hit
  if (hit) { const c = put(...f.hitAt), M = new T.Matrix4(), Q = new T.Quaternion(), A = new T.Euler(); fly.forEach((b, j) => { const t = Math.min(T1, 2 * b.u / 9.8 + .1), y = Math.max(.02, .6 + b.u * t - 4.9 * t * t), h = b.v * Math.min(T1, .9) * .55; bits.setMatrixAt(j, M.compose(new T.Vector3(c.x + Math.cos(b.a) * h, y, -c.y + Math.sin(b.a) * h), Q.setFromEuler(A.set(t * b.v * 3, b.a, t * 5)), new T.Vector3(b.s, b.s, b.s))) }); bits.instanceMatrix.needsUpdate = true }
  if (clock * 60 > f.frames.length + 150) { clock = .1; banged = false; cars.forEach(c => c.dents([])) } }

/* ---------- 0. hook ---------- */
async function intro() { clean(); demo = null; const me = run; focus = -.6; E = blank(); type = [0, 0]; E.dentsA = [{ x: 2.25, y: -.3, z: .55, d: .35 }]; E.dentsB = [{ x: .6, y: .92, z: .6, d: .4 }]; E.restA = { x: 0, y: 0, h: .2, lie: 'wheels' }; E.restB = { x: 4.6, y: -2.2, h: 1.1, lie: 'wheels' }; build(); lay(0); lay(1)
  paint(`<div class="say"><p>I was stopped.</p><p>No, <i>I</i> was stopped.</p></div><h1>Which story fits the dents?</h1><p class="big">Tap the damage and put the cars where they stopped. Dent replays thousands of crashes to see which story the damage supports.</p><div class="row"><button class="ghost" id="ex">Try an example</button><button class="go">Check a crash</button></div>`); tap('.go', () => { demo = null; E = blank(); type = [0, 0]; build(); where(0) })
  tap('#ex', async () => { const x = sample ??= await fetch(`${import.meta.env.BASE_URL}example.json`).then(r => r.json()); E = structuredClone(x.e); type = [...x.type]; build(); demo = x.answers; claim() }); shoot(2, 1, 10, .6, .3, true)
  const pre = await fetch(`${import.meta.env.BASE_URL}intro.json`).then(r => r.ok ? r.json() as Promise<Film> : null).catch(() => null)   // precomputed: research/intro-film.mjs
  const f = pre ?? (await ask<Answer>(0, { job: 'find', e: E, story: 'both' })).film; if (me === run && f) play(f) }

/* ---------- 1, 2. dents, anywhere ---------- */
const close = (snap = false) => { const k = Math.max(spec(turn).L / 4.5, spec(turn).H / 1.6); tall() ? shoot(0, 0, 3.9 * k, spin - .62, .9, snap) : shoot(0, 0, (side() ? 8.4 : 6.4) * k, spin, .55, snap) }
function where(i: number) { if (step !== i + 1) { clean(); turn = i; spin = i ? .75 : .9; cars[1 - i].visible = false; lay(i, { x: 0, y: 0, h: 0, lie: 'wheels' }); close(i === 0) }
  const D = dents(i), last = D[D.length - 1]
  paint(`<h1>${D.length ? 'Any more dents?' : `Where’s the <b class="c${i}">${NAME[i].toLowerCase()}</b> one hit?`}</h1>${D.length ? `<p class="big">Tap the same spot to push it deeper, or somewhere else for another dent.</p>${pills('deep', ['Scraped', 'Dented', 'Crushed'], DEPTH.indexOf(last.d))}` : `<p class="big">Tap the car, anywhere. Drag to turn it.</p>${pills('type', TYPES.map(t => t[0]), type[i])}`}${D.length ? `<div class="row"><button class="ghost" id="undo">Undo</button><button class="go">${i ? 'Done' : 'Next car'}</button></div>` : ''}`, i + 1)
  tap('#type button', k => { type[i] = k; Object.assign(spec(i), TYPES[k][1]); build(); step = 0; where(i) }); tap('#deep button', k => { last.d = DEPTH[k]; cars[i].dents(D); thump(k / 2); where(i) }); tap('#undo', () => { D.pop(); cars[i].dents(D); where(i) }); tap('.go', () => i ? ended() : where(1)) }
const ray = new T.Raycaster(), ground = new T.Plane(Y, 0), hitP = new T.Vector3()
const cast = (e: PointerEvent) => ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam)
function addDent(e: PointerEvent) { cast(e); const c = cars[turn], h = ray.intersectObject(c, true)[0]; if (!h) return; const p = c.worldToLocal(h.point.clone()), s = spec(turn), D = dents(turn), q: Dent = { x: Math.max(-s.L / 2, Math.min(s.L / 2, p.x)), y: Math.max(-s.W / 2, Math.min(s.W / 2, -p.z)), z: Math.max(.3, p.y), d: .25 }
  const near = D.findIndex(d => Math.hypot(d.x - q.x, d.y - q.y, d.z - q.z) < .45); if (near >= 0) { const d = D.splice(near, 1)[0]; d.d = DEPTH[Math.min(2, DEPTH.indexOf(d.d) + 1)]; D.push(d) } else D.push(q); c.dents(D); thump(DEPTH.indexOf(D[D.length - 1].d) / 2); where(turn) }

/* ---------- 3. where they stopped ---------- */
async function ended() { clean(); const me = run; paint(`<h1>One second…</h1>`, 3); const P = await ask<Rest[][]>(0, { job: 'starts', e: E }); if (me !== run) return; if (!P.length) return place()
  const shots = P.map(([a0, b0]) => { const mx = (a0.x + b0.x) / 2, my = (a0.y + b0.y) / 2, a = { ...a0, x: a0.x - mx, y: a0.y - my }, b = { ...b0, x: b0.x - mx, y: b0.y - my }; lay(0, a); lay(1, b); return photo(420, 320, 0, 0, Math.max(8.2, Math.abs(a.y - b.y) + 6, (Math.abs(a.x - b.x) + 6) * .77)) }); cars.forEach(c => c.visible = false)
  paint(`<h1>Roughly how did you end up?</h1><p class="big">Just a start. You can move everything next.</p><div class="shots">${P.map((_, i) => `<button aria-label="picture ${i + 1}"></button>`).join('')}</div>`, 3); ui.querySelectorAll('.shots button').forEach((b, i) => b.append(shots[i]))
  tap('.shots button', i => { const [a, b] = P[i], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; E.restA = { ...a, x: a.x - x, y: a.y - y }; E.restB = { ...b, x: b.x - x, y: b.y - y }; place() }) }
const span = () => Math.max(9, Math.abs(E.restA.x - E.restB.x) + 6.5, (Math.abs(E.restA.y - E.restB.y) + 6) * (tall() ? .95 : 3.3)), over = () => shoot((E.restA.x + E.restB.x) / 2, -(E.restA.y + E.restB.y) / 2, span(), Math.PI / 2, 1.25, false, tall() ? .36 : .44)
function place() { demo = null; clean(); lay(0); lay(1); over(); picked = 0; placeUi() }
function placeUi() { const road = ROADS.findIndex(r => r[1][0] === E.mu[0]); outline.forEach((o, i) => { o.visible = i === picked; flat(o, spec(i), rest(i), .5) })
  paint(`<h1>Put them exactly where they stopped.</h1><p class="big">Drag a car to move it. Drag its nose or tail to turn it.</p><div class="two">${pills('lie', LIES.map(l => l[0]), LIES.findIndex(l => l[1] === rest(picked).lie))}${pills('road', ROADS.map(r => r[0]), road)}</div><button class="go">That’s it</button>`, 3)
  tap('#lie button', k => { rest(picked).lie = LIES[k][1]; lay(picked); placeUi() }); tap('#road button', k => { E.mu = ROADS[k][1]; placeUi() }); tap('.go', claim) }

/* ---------- 4. the claim ---------- */
// The example crash (research/example.mjs) ships with its three answers, so its verdict needs no search.
let sample: { e: Evidence; type: number[]; answers: Answer[] } | null = null, demo: Answer[] | null = null
let first: ReturnType<typeof guess> = null
const pct = (v: number) => `${Math.round(v * 100)}%`
const read = () => first ? `<div class="brain"><b>Neural network, first read</b><ul class="fit">${(['A', 'B', 'both'] as const).map((k, j) => `<li><span>${TELL[j]}</span><i><b style="width:${Math.max(3, first!.p[k] * 100).toFixed(0)}%"></b></i><em>${pct(first!.p[k])}</em></li>`).join('')}</ul></div>` : ''
let jobs: Promise<Answer>[] = [], count = [0, 0, 0], prog = [0, 0, 0]
function claim() { clean(); first = guess(E); lay(0); lay(1); count = [0, 0, 0]; prog = [0, 0, 0]; const e = structuredClone(E); if (demo) { const d = demo; jobs = d.map(a => Promise.resolve(a)); count = d.map(a => a.sims) } else jobs = (['A', 'B', 'both'] as Story[]).map((story, i) => ask<Answer>(i, { job: 'find', e, story }, l => { count[i] = l.sims; prog[i] = l.k; if (l.rest && step === 4) ghostAt(i, l.rest); const b = document.querySelector<HTMLElement>('.bar i'), n = document.querySelector('#n'); if (b) b.style.width = `${8 + 90 * Math.min(...prog)}%`; if (n) n.textContent = count.reduce((a, c) => a + c).toLocaleString('en') }))
  shoot((E.restA.x + E.restB.x) / 2, -(E.restA.y + E.restB.y) / 2, span() * 1.05, Math.PI / 2 - .35, .95, false, tall() ? .3 : .4); paint(`${demo ? '<p class="big">Example crash. Both drivers say “I was stopped.” Pick one to check.</p>' : ''}<h1>Who says <q>I was stopped</q>?</h1><div class="who">${NAME.map((n, i) => `<button class="c${i}">${n}</button>`).join('')}</div>${read()}`, 4); tap('.who button', judge) }
function ghostAt(i: number, r: NonNullable<Live['rest']>) { const t = E.restA.h - r[0].h, c = Math.cos(t), s = Math.sin(t); ghosts[i].forEach((g, k) => { g.visible = true; const x = r[k].x - r[0].x, y = r[k].y - r[0].y; flat(g, spec(k), { x: E.restA.x + c * x - s * y, y: E.restA.y + s * x + c * y, h: r[k].h + t }, .1, .04) }) }
async function judge(i: number) { const me = run; paint(`<h1><span id="n">${count.reduce((a, c) => a + c).toLocaleString('en')}</span> crashes tried</h1><p class="big">The physics search is checking the network’s read against crashes that end exactly like yours.</p><div class="bar"><i></i></div>${read()}`, 4); answers = await Promise.all(jobs); if (me === run) answer(i, true) }
const GAP = 1, POOR = 3.2   // chosen on research/trust.mjs seed 20000 (182 crashes); checked on fresh seed 30000 (200 crashes): 1 of 116 honest claims rejected
const word = (v: number) => v * 3.6 < 6 ? 'stopped' : v * 3.6 < 30 ? 'slow' : v * 3.6 < 65 ? 'at town speed' : 'fast'
const TELL = ['Red stopped', 'Yellow stopped', 'Both moving']
const how = (v: number) => ({ stopped: 'stopped', slow: 'moving slowly', 'at town speed': 'at town speed', fast: 'moving fast' } as Record<string, string>)[word(v)]
function answer(i: number, story: boolean, why = false) { const mine = answers[i], best = answers.reduce((a, b) => b.misfit < a.misfit ? b : a), none = best.misfit > POOR, no = !none && mine.misfit - best.misfit > GAP, others = answers.filter(a => a !== mine && a.misfit - best.misfit <= GAP), yes = !none && !no && !others.length, r = story && mine.film ? mine : best, who = `<b class="c${i}">${NAME[i].toLowerCase()}</b>`, rival = TELL[answers.indexOf(mine === best ? others[0] ?? best : best)]; clean(); focus = 1
  const K = ['A', 'B', 'both'] as const, nn = first ? K.indexOf(K.reduce((m, k) => first!.p[k] > first!.p[m] ? k : m)) : -1, sims = count.reduce((a, c) => a + c).toLocaleString('en')
  const fit = `<ul class="fit">${answers.map((a, k) => `<li class="${a === mine ? 'me' : ''}"><span>${TELL[k]}</span><i><b style="width:${Math.max(6, 100 * Math.exp(-(a.misfit - best.misfit) / GAP)).toFixed(0)}%"></b></i><em>${none ? 'poor' : a === best ? 'best fit' : a.misfit - best.misfit <= GAP ? 'about as good' : 'doesn’t fit'}</em></li>`).join('')}</ul>`
  const line = none ? 'No crash we tried ends like this. Check the dents and where the cars stopped.' : no ? (mine.misfit >= 90 ? `No crash with ${NAME[i].toLowerCase()} stopped can make these dents.` : `“${rival}” fits these dents far better.`) : yes ? 'No other story comes close.' : `“${rival}” fits about as well, so the dents alone can’t settle it.`
  const more = `<div class="why">${fit}<p>${none ? '' : `The closest match has red ${how(best.va[1])} and yellow ${how(best.vb[1])}. `}${!none && !yes && !no ? 'Adding dents you missed, or placing the cars more exactly, can settle it. ' : ''}${nn >= 0 && !none && answers[nn] !== best ? `The neural network’s quick guess was “${TELL[nn]}”. The physics search makes the final call. ` : nn >= 0 ? `The neural network’s quick guess agreed (${pct(first!.p[K[nn]])}). ` : ''}The coloured boxes show where you said the cars stopped.</p>${pills('view', [`Replay ${NAME[i].toLowerCase()}’s story`, 'Replay best fit'], story ? 0 : 1)}<p class="fine">An estimate from ${sims} simulated crashes. Not proof of fault.</p></div>`
  paint(`<div class="stamp ${none ? 'none' : no ? 'no' : yes ? 'yes' : 'tie'}">${none ? 'Doesn’t add up' : no ? 'Story doesn’t fit' : yes ? 'Story fits' : 'Too close to call'}</div><h1>${none ? 'Something doesn’t add up.' : no ? `The dents don’t back ${who} up.` : yes ? `The dents back ${who} up.` : `Neither story wins.`}</h1><p class="big">${line}</p>
  ${why ? more : ''}<div class="row"><button class="ghost" id="why">${why ? 'Less' : 'Why?'}</button><button class="go" id="other">Check ${NAME[1 - i].toLowerCase()}</button></div><div class="small"><button id="fix">Move the cars</button><button id="again">New crash</button></div>`, 5)
  tap('#why', () => answer(i, story, !why)); tap('#view button', k => answer(i, k === 0, true)); tap('#other', () => answer(1 - i, true)); tap('#fix', place); tap('#again', () => void intro()); if (r.film) play(r.film); else { lay(0); lay(1) } }

/* ---------- fingers ---------- */
$('#home').onclick = () => void intro()
let down: null | { x: number; y: number; px: number; moved: boolean; k: number; how: 'move' | 'spin'; dx: number; dy: number; off: number } = null
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, px: e.clientX, moved: false, k: -1, how: 'move', dx: 0, dy: 0, off: 0 }
  if (step === 3) { cast(e); if (!ray.ray.intersectPlane(ground, hitP)) return; const gx = hitP.x, gy = -hitP.z, d = [0, 1].map(i => Math.hypot(gx - rest(i).x, gy - rest(i).y) / (spec(i).L / 2 + .7)), k = d[0] < d[1] ? 0 : 1; if (d[k] > 1.15) return; const r = rest(k), lx = Math.cos(r.h) * (gx - r.x) + Math.sin(r.h) * (gy - r.y); down.k = k; down.how = Math.abs(lx) > .27 * spec(k).L ? 'spin' : 'move'; down.dx = r.x - gx; down.dy = r.y - gy; down.off = r.h - Math.atan2(gy - r.y, gx - r.x); if (picked !== k) { picked = k; placeUi() } } }
canvas.onpointermove = e => { if (!down) return; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) down.moved = true; if (!down.moved) return; const d = (e.clientX - down.px) * .008; down.px = e.clientX
  if (down.k >= 0) { cast(e); if (!ray.ray.intersectPlane(ground, hitP)) return; const r = rest(down.k), gx = hitP.x, gy = -hitP.z; if (down.how === 'move') { r.x = gx + down.dx; r.y = gy + down.dy } else r.h = Math.atan2(gy - r.y, gx - r.x) + down.off; lay(down.k); flat(outline[down.k], spec(down.k), r, .5) } else if (reel) focus += d; else if (step === 1 || step === 2) { spin += d; close() } }
canvas.onpointerup = e => { if (down && !down.moved && (step === 1 || step === 2)) { wake(); addDent(e) } if (down?.k! >= 0 && down?.moved) over(); down = null }; canvas.onpointercancel = () => { down = null }
let last = performance.now()
// ?slow=4 runs everything at quarter speed so a screen recorder never drops frames; speed the recording up 4x after.
const SLOW = Math.max(1, +(new URLSearchParams(location.search).get('slow') ?? 1) || 1)
if (SLOW > 1) setInterval(() => document.getAnimations().forEach(a => { a.playbackRate = 1 / SLOW }), 30)
function tick(now: number) { const dt = Math.min(.05 / SLOW, (now - last) / 1000 / SLOW); last = now; if (reel) roll(dt); render(dt, reel ? 7 : 4, step === 3 || step === 4); requestAnimationFrame(tick) }
addEventListener('resize', () => { resize(); if (step === 1 || step === 2) close(); else if (step === 3 && ui.querySelector('#lie')) over() })
resize(); await Promise.all([loadCar(), loadStreet(), loadBrain().catch(() => {})]); void intro(); $('#load').classList.add('gone'); requestAnimationFrame(tick)

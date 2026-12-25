// One synthetic case: simulate a crash, then blur it into what a person would report (same approach as research/trust.mjs).
import { run, shell } from '../../src/crash3d.ts'; import { draw, setup, lieOf, profile } from '../../src/infer3d.ts'
export const SPECS = [{ L: 4.5, W: 1.85, H: 1.42, m: 1500 }, { L: 4.75, W: 1.95, H: 1.75, m: 2150 }, { L: 5.2, W: 2, H: 2.5, m: 2400 }], ROADS = [[.6, .85], [.35, .6], [.3, .5]], STORIES = ['A', 'B', 'both']
/** r: seeded uniform rng, si: story index (0 A stopped, 1 B stopped, 2 both moving), tweak: change the drawn unknowns (research/edge.mjs). Returns { e, va, vb } or null when the crash is not usable. */
export function makeCase(r, si, tweak) { const g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283 * r()), a = SPECS[r() * 3 | 0], b = SPECS[r() * 3 | 0], mu = ROADS[r() * 3 | 0], story = STORIES[si]
  const tap = (S, c) => { const P = shell(S).P, L = []; for (let j = 0; j < 4; j++) { const pr = profile(S, L); let m = -1, best = .07; for (let i = 0; i < c.length; i++) if (c[i] - pr[i] > best) { best = c[i] - pr[i]; m = i } if (m < 0) break
    L.push({ x: Math.max(-S.L / 2, Math.min(S.L / 2, P[3 * m] + g() * .12)), y: Math.max(-S.W / 2, Math.min(S.W / 2, P[3 * m + 1] + g() * .08)), z: Math.max(.3, P[3 * m + 2] + g() * .08), d: [.1, .25, .48].reduce((q, v) => Math.abs(v - c[m]) < Math.abs(q - c[m]) ? v : q) }) } return L }
  const pt = s => [{ x: s.L / 2, y: g() * .4 }, { x: -s.L / 2, y: g() * .4 }, { x: g() * .9, y: s.W / 2 }, { x: g() * .9, y: -s.W / 2 }][r() * 4 | 0], seed = { a, b, dentsA: [{ ...pt(a), z: .55, d: .3 }], dentsB: [{ ...pt(b), z: .55, d: .3 }], restA: {}, restB: {}, mu }
  const p = draw(r, seed, story); tweak?.(p); const s = setup(p, seed), o = s && run(s); if (!o || !o.settled || Math.max(...o.crush[0], ...o.crush[1]) < .08) return null
  const dA = tap(a, o.crush[0]), dB = tap(b, o.crush[1]); if (!dA.length || !dB.length) return null
  const re = q => ({ x: q.x + g() * .3, y: q.y + g() * .3, h: q.h + g() * .14, lie: lieOf(q.up) })
  return { e: { a, b, dentsA: dA, dentsB: dB, restA: re(o.rest[0]), restB: re(o.rest[1]), mu, loose: 1.3 }, va: s.da.v, vb: s.db.v } }

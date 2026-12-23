// Real staged crashes (RICSAC, Calspan for US DOT, 1978). Dents and stopping positions read off published figures; speeds are measured.
import type { Scene, Pose, Story } from './engine.ts'
const lb = .4536, rad = Math.PI / 180
const mk = (s: number, A: number[], B: number[], c: number[], a: any, b: any): Scene => { const q = (p: number[]): Pose => ({ x: p[0] * s, y: -p[1] * s, h: p[2] * rad }); return { a, b, restA: q(A), restB: q(B), hit: [c[0] * s, -c[1] * s] } }
export const CASES: Record<string, { scene: Scene; truth: Story; mph: [number, number] }> = {
  '4': { truth: 'B', mph: [38.7, 0], scene: mk(.038, [621, 328, -16], [712, 169, 2], [251, 595], { L: 5.4, W: 2, m: 4980 * lb, dent: [2.7, -.4], depth: .35, width: 1.5 }, { L: 4.3, W: 1.76, m: 3190 * lb, dent: [-2.2, .25], depth: .4, width: 1.7 }) },
  '8': { truth: 'both', mph: [20.8, 20.8], scene: mk(.017, [517, 390, 46], [625, 300, -52], [325, 463], { L: 5.2, W: 1.93, m: 4450 * lb, dent: [2.6, 0], depth: .13, width: 1.9 }, { L: 5.2, W: 1.93, m: 4650 * lb, dent: [.4, -.95], depth: .22, width: 2.6 }) },
  '12': { truth: 'both', mph: [31.5, 31.5], scene: mk(.0137, [462, 474, 12], [817, 290, 245.5], [500, 376], { L: 5.4, W: 2, m: 4540 * lb, dent: [2.7, .55], depth: .5, width: 1.1 }, { L: 4.46, W: 1.66, m: 3150 * lb, dent: [2.2, .33], depth: .5, width: 1.1 }) },
}

// Two cars on their wheels cannot stand in the same place, and evidence like that must not count against a driver.
import type { Evidence } from './infer3d.ts'
/** How far the two outlines are pushed into each other on the ground, in metres. 0 or less: they do not overlap. */
export function overlap({ a, b, restA: A, restB: B }: Evidence) { const C = Math.abs(Math.cos(B.h - A.h)), S = Math.abs(Math.sin(B.h - A.h)), x = B.x - A.x, y = B.y - A.y
  const along = (h: number) => Math.abs(x * Math.cos(h) + y * Math.sin(h)), across = (h: number) => Math.abs(y * Math.cos(h) - x * Math.sin(h))
  return Math.min((a.L + b.L * C + b.W * S) / 2 - along(A.h), (a.W + b.L * S + b.W * C) / 2 - across(A.h), (b.L + a.L * C + a.W * S) / 2 - along(B.h), (b.W + a.L * S + a.W * C) / 2 - across(B.h)) }
/** Crushed cars touch and people place them roughly, so only a deep overlap counts. A car on its side or roof may lie on the other one. The metre comes from research/overlap.mjs. */
export const stacked = (e: Evidence) => e.restA.lie === 'wheels' && e.restB.lie === 'wheels' && overlap(e) > 1

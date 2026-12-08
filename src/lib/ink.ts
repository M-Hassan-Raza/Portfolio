import { random } from "@/lib/random"

/**
 * Geometry for the flat garden drawings (stepping stones, covers): seeded so
 * the server and the browser draw the same shapes.
 */

export type Point = readonly [number, number]

/** A stable 32-bit seed from a string (FNV-1a). */
export function seedOf(text: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * Radii for an irregular stone: `count` samples around the centre, each
 * within `rough` of 1. Smoothed so the outline wobbles rather than spikes.
 */
export function stoneRadii(seed: number, count = 11, rough = 0.16) {
  const rand = random(seed)
  const raw = Array.from({ length: count }, () => 1 + (rand() * 2 - 1) * rough)
  return raw.map(
    (r, i) =>
      ((raw[(i + count - 1) % count] ?? r) +
        r * 2 +
        (raw[(i + 1) % count] ?? r)) /
      4
  )
}

/** Points of a stone outline: radii stretched to `rx` by `ry`, grown by `pad`. */
export function stoneOutline(
  radii: number[],
  rx: number,
  ry: number,
  pad = 0
): Point[] {
  return radii.map((r, i) => {
    const a = (i / radii.length) * Math.PI * 2
    return [Math.cos(a) * (rx * r + pad), Math.sin(a) * (ry * r + pad)]
  })
}

const f = (n: number) => Math.round(n * 100) / 100

/** A smooth closed SVG path through the points (Catmull-Rom as cubic Béziers). */
export function closedPath(points: readonly Point[]) {
  const n = points.length
  const at = (i: number): Point => points[(i + n) % n] ?? [0, 0]
  let d = `M${f(at(0)[0])},${f(at(0)[1])}`
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += `C${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(p2[0])},${f(p2[1])}`
  }
  return `${d}Z`
}

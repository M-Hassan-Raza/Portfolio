import { useId } from "react"
import type { ReactNode } from "react"
import { closedPath, seedOf, stoneOutline, stoneRadii } from "@/lib/ink"
import type { Point } from "@/lib/ink"
import { random } from "@/lib/random"
import { cn } from "@/lib/utils"

/**
 * A small woodblock-style landscape, drawn from a seed: the same piece always
 * gets the same picture. It wears the colours of the block it sits in
 * (--block, --block-deep, --block-tint), and its sun turns into a moon at
 * night (--print-sun). Hovering the card drifts the mist and lifts the sun.
 */

const W = 1600
const H = 1000
const KINDS = ["waves", "pine", "stones", "peak", "water"] as const
type Kind = (typeof KINDS)[number]
type Rand = () => number

const f = (n: number) => Math.round(n)

/** A ridgeline across the print: layered sines, smoothed, filled to the bottom. */
function ridge(rand: Rand, base: number, amp: number) {
  const phase = [rand(), rand(), rand()].map((p) => p * Math.PI * 2)
  const freq = [1 + rand() * 1.4, 3 + rand() * 3, 8 + rand() * 6]
  const points: Point[] = Array.from({ length: 35 }, (_, i) => {
    const x = -50 + i * 50
    const t = (x / W) * Math.PI
    const lift =
      0.55 * Math.sin(t * (freq[0] ?? 1) + (phase[0] ?? 0)) +
      0.3 * Math.sin(t * (freq[1] ?? 3) + (phase[1] ?? 0)) +
      0.15 * Math.sin(t * (freq[2] ?? 8) + (phase[2] ?? 0))
    return [x, base - amp * lift]
  })
  let d = `M${f(points[0]?.[0] ?? 0)},${f(points[0]?.[1] ?? base)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)] ?? [0, 0]
    const p1 = points[i] ?? [0, 0]
    const p2 = points[i + 1] ?? [0, 0]
    const p3 = points[Math.min(i + 2, points.length - 1)] ?? [0, 0]
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`
  }
  return `${d}L${W + 50},${H + 10}L-50,${H + 10}Z`
}

/** A band of mist, the rounded cloud stripe of old prints. */
function mist(rand: Rand, y: number) {
  const h = 34 + rand() * 30
  const x = -80 + rand() * 700
  const w = 520 + rand() * 700
  return (
    <rect
      x={f(x)}
      y={f(y)}
      width={f(w)}
      height={f(h)}
      rx={f(h / 2)}
      fill="var(--block-tint)"
    />
  )
}

/** A pine pad: a flat, irregular cloud of needles. */
function pad(cx: number, cy: number, w: number, rand: Rand) {
  const radii = stoneRadii(Math.floor(rand() * 1e9), 16, 0.28)
  const outline = stoneOutline(radii, w / 2, w * 0.16).map(([x, y]): Point => [
    cx + x,
    cy + (y > 0 ? y * 0.45 : y),
  ])
  return closedPath(outline)
}

function waves(rand: Rand, id: string) {
  const r = 70 + rand() * 20
  const top = 640 + rand() * 60
  const rows: ReactNode[] = []
  for (let j = 0; top + (j * r) / 2 < H + r; j++) {
    const y = top + (j * r) / 2
    for (let x = (j % 2) * r - r; x < W + r; x += r * 2) {
      rows.push(<use key={`${j}-${x}`} href={`#${id}`} x={f(x)} y={f(y)} />)
    }
  }
  return (
    <>
      <defs>
        <g id={id}>
          <circle r={r} fill="var(--print-near)" />
          {[0.72, 0.46, 0.2].map((k) => (
            <circle
              key={k}
              r={r * k}
              fill="none"
              stroke="var(--print-foam)"
              strokeWidth={7}
            />
          ))}
        </g>
      </defs>
      {rows}
    </>
  )
}

function pine(rand: Rand) {
  const left = rand() > 0.5
  const x = left ? 220 + rand() * 160 : 1380 - rand() * 160
  const lean = (left ? 1 : -1) * (120 + rand() * 120)
  const top: Point = [x + lean, 300 + rand() * 120]
  const rock = closedPath(
    stoneOutline(stoneRadii(seedOf(String(x)), 9, 0.22), 260, 110)
  )
  const pads: [number, number, number][] = [
    [top[0], top[1], 300],
    [x + lean * 0.55 - 160, 520 + rand() * 40, 260],
    [x + lean * 0.7 + 190, 470 + rand() * 50, 320],
    [x + lean * 0.3 + 120, 660 + rand() * 40, 220],
  ]
  return (
    <g fill="var(--print-ink)" stroke="var(--print-ink)" strokeLinecap="round">
      <path d={rock} transform={`translate(${f(x)} ${H - 30})`} stroke="none" />
      <path
        d={`M${f(x)},${H - 90}C${f(x - lean * 0.2)},${f(H - 380)} ${f(top[0] - lean * 0.5)},${f(top[1] + 260)} ${f(top[0])},${f(top[1] + 20)}`}
        fill="none"
        strokeWidth={30}
      />
      {pads.map(([cx, cy, w]) => (
        <g key={`${cx}-${cy}`}>
          <path
            d={`M${f(x + (cx - x) * 0.25)},${f(cy + 60)}Q${f((x + cx) / 2)},${f(cy + 10)} ${f(cx)},${f(cy)}`}
            fill="none"
            strokeWidth={12}
          />
          <path d={pad(cx, cy, w, rand)} stroke="none" />
        </g>
      ))}
    </g>
  )
}

function stones(rand: Rand) {
  const ground = 700 + rand() * 40
  const count = 2 + Math.floor(rand() * 2)
  const rocks = Array.from({ length: count }, (_, i) => {
    const radii = stoneRadii(Math.floor(rand() * 1e9), 9, 0.22)
    const rx = 100 + rand() * 70
    return {
      radii,
      rx,
      ry: rx * 0.42,
      x: ((i + 0.5) / count) * W + (rand() * 2 - 1) * 140,
      y: ground + 90 + rand() * 60,
    }
  })
  return (
    <>
      <rect y={f(ground)} width={W} height={H} fill="var(--block-tint)" />
      {Array.from({ length: 16 }, (_, i) => (
        <path
          key={i}
          d={`M0,${f(ground + 24 + i * 22)}H${W}`}
          stroke="var(--block)"
          strokeWidth={4}
        />
      ))}
      {rocks.map(({ radii, rx, ry, x, y }) => (
        <g key={x} transform={`translate(${f(x)} ${f(y)})`}>
          <path
            d={closedPath(stoneOutline(radii, rx, ry, 70))}
            fill="var(--block-tint)"
          />
          {[26, 50].map((p) => (
            <path
              key={p}
              d={closedPath(stoneOutline(radii, rx, ry, p))}
              fill="none"
              stroke="var(--block)"
              strokeWidth={4}
            />
          ))}
          <path
            d={closedPath(stoneOutline(radii, rx, ry))}
            fill="var(--garden-stone)"
          />
          <path
            d={closedPath(stoneOutline(radii, rx * 0.88, ry * 0.7))}
            fill="var(--garden-stone-lit)"
            transform={`translate(${f(-rx * 0.06)} ${f(-ry * 0.16)})`}
          />
        </g>
      ))}
    </>
  )
}

function peak(rand: Rand) {
  const cx = 500 + rand() * 600
  const half = 620 + rand() * 200
  const summit = 230 + rand() * 80
  const base = 860
  const slope = (t: number) =>
    base - (base - summit) * Math.pow(1 - Math.abs(t), 1.5)
  const side = (from: number, to: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = from + ((to - from) * i) / n
      return `${f(cx + t * half)},${f(slope(t) + (i % 2 ? 4 : 0))}`
    })
  const mountain = `M${side(-1, 1, 24).join("L")}L${f(cx + half)},${H}L${f(cx - half)},${H}Z`
  const capT = 0.24
  const capY = slope(capT)
  const teeth = Array.from({ length: 9 }, (_, i) => {
    const t = capT - (capT * 2 * i) / 8
    return `${f(cx + t * half)},${f(capY + (i % 2 ? 40 + rand() * 40 : 0))}`
  })
  const cap = `M${side(-capT, capT, 8).join("L")}L${teeth.join("L")}Z`
  return (
    <>
      <path d={mountain} fill="var(--print-near)" />
      <path d={cap} fill="var(--print-snow)" />
    </>
  )
}

function water(rand: Rand, sun: Point) {
  const horizon = 640 + rand() * 40
  return (
    <>
      <rect y={f(horizon)} width={W} height={H} fill="var(--print-near)" />
      {Array.from({ length: 7 }, (_, i) => {
        const w = 220 - i * 24 + rand() * 30
        return (
          <rect
            key={i}
            x={f(sun[0] - w / 2 + (rand() * 2 - 1) * 20)}
            y={f(horizon + 26 + i * 34)}
            width={f(w)}
            height={10}
            rx={5}
            fill="var(--print-sun)"
          />
        )
      })}
      {Array.from({ length: 9 }, (_, i) => {
        const x = (rand() > 0.5 ? 60 : W - 360) + rand() * 300
        const tall = 200 + rand() * 180
        return (
          <path
            key={i}
            d={`M${f(x)},${H}Q${f(x + 10)},${f(H - tall / 2)} ${f(x + 30 + rand() * 30)},${f(H - tall)}`}
            fill="none"
            stroke="var(--print-foam)"
            strokeWidth={6}
            strokeLinecap="round"
          />
        )
      })}
    </>
  )
}

export function GardenPrint({
  seed,
  className,
}: {
  seed: string
  className?: string
}) {
  const id = useId()
  const s = seedOf(seed)
  const rand = random(s)
  const kind: Kind = KINDS[s % KINDS.length] ?? "waves"
  const sunR = 90 + rand() * 60
  const sun: Point = [260 + rand() * 1080, sunR + 110 + rand() * 120]
  const birds = rand() > 0.55
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={cn("garden-print size-full", className)}
    >
      <rect width={W} height={H} fill="var(--block-tint)" />
      <circle
        className="print-sun"
        cx={f(sun[0])}
        cy={f(sun[1])}
        r={f(sunR)}
        fill="var(--print-sun)"
      />
      {birds &&
        Array.from({ length: 3 + Math.floor(rand() * 3) }, (_, i) => {
          const bx = sun[0] + (rand() * 2 - 1) * 300
          const by = sun[1] + (rand() * 2 - 1) * 120 + i * 6
          const span = 14 + rand() * 10
          return (
            <path
              key={i}
              d={`M${f(bx - span)},${f(by - span / 2)}Q${f(bx - span / 2)},${f(by - span)} ${f(bx)},${f(by)}Q${f(bx + span / 2)},${f(by - span)} ${f(bx + span)},${f(by - span / 2)}`}
              fill="none"
              stroke="var(--print-ink)"
              strokeWidth={4}
              strokeLinecap="round"
            />
          )
        })}
      {kind === "peak" ? (
        peak(rand)
      ) : (
        <path
          d={ridge(rand, 520 + rand() * 60, 90 + rand() * 60)}
          fill="var(--block)"
        />
      )}
      <g className="print-mist">
        {mist(rand, 540 + rand() * 80)}
        {mist(rand, 640 + rand() * 60)}
      </g>
      {kind !== "water" && kind !== "stones" && (
        <path
          d={ridge(rand, 760 + rand() * 50, 50 + rand() * 40)}
          fill={kind === "peak" ? "var(--block)" : "var(--print-near)"}
        />
      )}
      {kind === "waves" && waves(rand, id)}
      {kind === "pine" && pine(rand)}
      {kind === "stones" && stones(rand)}
      {kind === "water" && water(rand, sun)}
    </svg>
  )
}

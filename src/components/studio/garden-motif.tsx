import { cn } from "@/lib/utils"

/** Small ink drawings of garden things, for sections that need a picture but not a photo. */
export type MotifName = "spout" | "gravel" | "kintsugi" | "lantern"

const ink = {
  stroke: "var(--ink)",
  strokeWidth: 1.5,
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const

const drawings: Record<MotifName, React.ReactNode> = {
  // A bamboo spout filling a stone basin.
  spout: (
    <>
      <path d="M44 62c0 22 64 22 64 0" fill="var(--garden-stone)" {...ink} />
      <ellipse
        cx="76"
        cy="62"
        rx="32"
        ry="7.5"
        fill="var(--garden-stone-lit)"
        {...ink}
      />
      <ellipse cx="76" cy="62" rx="25" ry="4.6" fill="var(--garden-day-sky)" />
      <ellipse
        cx="73"
        cy="62"
        rx="9"
        ry="1.8"
        fill="none"
        stroke="var(--garden-day-light)"
        strokeWidth="1"
        className="motif-ripple"
      />
      <path
        d="M66 33c5 6 7 15 7 28"
        fill="none"
        stroke="var(--garden-day-sky)"
        strokeWidth="2.6"
        strokeLinecap="round"
        className="motif-flow"
      />
      <path d="M4 17l64 9-2 10-63-9z" fill="var(--garden-summer-1)" {...ink} />
      <path d="M27 20l-1.6 10M50 23.5l-1.6 10" {...ink} />
      <path d="M18 86l15-58M36 86l-12-56" {...ink} />
    </>
  ),
  // Raked lines parting around a stone, the edge where the pattern has to give.
  gravel: (
    <>
      {[14, 24, 34, 44, 54, 64, 74, 84].map((y) => (
        <path key={y} d={`M4 ${y}H116`} fill="none" {...ink} strokeWidth="1" />
      ))}
      <ellipse cx="76" cy="50" rx="40" ry="31" fill="var(--paper)" />
      {[38, 30].map((r) => (
        <ellipse
          key={r}
          cx="76"
          cy="50"
          rx={r}
          ry={r * 0.76}
          fill="none"
          {...ink}
          strokeWidth="1"
        />
      ))}
      <path
        d="M58 54c-2-10 6-19 18-20 12-1 21 5 21 13 1 9-8 15-19 15-11 1-18-2-20-8z"
        fill="var(--garden-stone)"
        {...ink}
      />
      <path
        d="M64 47c3-6 11-8 18-7 6 1 9 4 9 6-5-2-12-2-17 0-4 1-7 2-10 1z"
        fill="var(--garden-moss)"
      />
    </>
  ),
  // A bowl mended with gold: what broke is the most interesting part.
  kintsugi: (
    <>
      <path d="M48 76l2 8h20l2-8" fill="var(--paper-sunk)" {...ink} />
      <path
        d="M16 38c0 26 18 40 44 40s44-14 44-40"
        fill="var(--paper-raised)"
        {...ink}
      />
      <ellipse
        cx="60"
        cy="38"
        rx="44"
        ry="9"
        fill="var(--paper-sunk)"
        {...ink}
      />
      <path
        d="M36 46l6 9-4 6 8 9 2 7M42 55l7-2M74 47l5 8-5 7 4 6"
        fill="none"
        stroke="var(--garden-koi-gold)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="motif-gold"
      />
    </>
  ),
  // A stone lantern: a light for the next person on the path.
  lantern: (
    <>
      <path d="M42 90h36l-4-8H46z" fill="var(--garden-stone)" {...ink} />
      <path d="M54 58h12v24H54z" fill="var(--garden-stone)" {...ink} />
      <path d="M43 58h34l-4-6H47z" fill="var(--garden-stone)" {...ink} />
      <path d="M47 33h26v19H47z" fill="var(--garden-stone)" {...ink} />
      <path
        d="M53 37h14v11H53z"
        fill="var(--garden-lantern-glow)"
        className="motif-glow"
      />
      <path
        d="M28 34c12-3 52-3 64 0l-9-8c-6-6-40-6-46 0z"
        fill="var(--garden-stone-shade)"
        {...ink}
      />
      <circle cx="60" cy="16" r="4" fill="var(--garden-stone)" {...ink} />
      <path d="M60 20v2" {...ink} />
    </>
  ),
}

export function GardenMotif({
  name,
  className,
}: {
  name: MotifName
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 120 96"
      aria-hidden="true"
      className={cn("garden-motif h-24 w-auto", className)}
    >
      {drawings[name]}
    </svg>
  )
}

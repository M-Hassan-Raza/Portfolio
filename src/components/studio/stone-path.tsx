import { useId } from "react"
import type { CSSProperties } from "react"
import type { profile } from "#content"
import { closedPath, seedOf, stoneOutline, stoneRadii } from "@/lib/ink"
import { random } from "@/lib/random"
import { cn } from "@/lib/utils"
import { Settle } from "@/components/studio/motion"

type Entry = (typeof profile.experience)[number]

const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec"

/** "Jun 2025" or "2020" as a sortable month count. */
function monthOf(date: string) {
  const year = Number(date.match(/\d{4}/)?.[0] ?? 0)
  const month = MONTHS.indexOf(date.slice(0, 3))
  return year * 12 + (month < 0 ? 0 : month / 3)
}

/**
 * A career as stepping stones across raked gravel, newest first. Each stone
 * carries the year the role began; the gravel lines part around it in rings.
 * On wide screens the roles alternate either side of the path.
 */
export function StonePath({ entries }: { entries: readonly Entry[] }) {
  const sorted = [...entries].sort(
    (a, b) => monthOf(b.start) - monthOf(a.start)
  )
  return (
    <ol className="stone-path relative grid">
      {sorted.map((entry, index) => {
        const left = index % 2 === 0
        return (
          <li
            key={`${entry.title}-${entry.start}`}
            className="group grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-5 md:grid-cols-[minmax(0,1fr)_15rem_minmax(0,1fr)] md:gap-x-12 md:not-first:-mt-24"
          >
            <div className="flex justify-center md:col-start-2 md:row-start-1">
              <Stone entry={entry} left={left} />
            </div>
            <Settle
              index={index}
              className={cn(
                "flex max-w-[30rem] flex-col gap-2 pt-6 pb-12 md:row-start-1 md:pt-14 md:pb-10",
                left ? "md:col-start-1 md:justify-self-end" : "md:col-start-3"
              )}
            >
              <p className="text-ink-soft tabular">
                {entry.start === entry.end
                  ? entry.start
                  : `${entry.start} to ${entry.end}`}
              </p>
              <h3 className="type-h3">
                {entry.title}
                <span className="text-ink-soft">, {entry.org}</span>
              </h3>
              <p className="text-[1.02rem] leading-relaxed text-ink-soft">
                {entry.summary}
              </p>
            </Settle>
          </li>
        )
      })}
    </ol>
  )
}

function Stone({ entry, left }: { entry: Entry; left: boolean }) {
  const clip = useId()
  const seed = seedOf(entry.title + entry.start)
  const rand = random(seed)
  const radii = stoneRadii(seed, 9, 0.2)
  const [rx, ry] = [74 + rand() * 12, 46 + rand() * 8]
  const shape = closedPath(stoneOutline(radii, rx, ry))
  const drift = `${(left ? -1 : 1) * (10 + rand() * 8)}%`
  const year = entry.start.match(/\d{4}/)?.[0] ?? entry.start
  return (
    <svg
      viewBox="-140 -100 280 200"
      aria-hidden="true"
      className="relative mt-1 w-full max-w-[13rem] self-start overflow-visible md:mt-0 md:translate-x-(--drift) md:self-center"
      style={{ "--drift": drift } as CSSProperties}
    >
      <g className="origin-center transition-transform duration-700 ease-(--ease-settle) [transform-box:fill-box] group-hover:scale-[1.05]">
        <path
          d={closedPath(stoneOutline(radii, rx, ry, 40))}
          fill="var(--paper)"
        />
        {[17, 32].map((pad) => (
          <path
            key={pad}
            d={closedPath(stoneOutline(radii, rx, ry, pad))}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      <g className="transition-transform duration-500 ease-(--ease-settle) group-hover:-translate-y-1">
        <path d={shape} fill="var(--shade-soft)" transform="translate(3 7)" />
        <clipPath id={clip}>
          <path d={shape} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <path d={shape} fill="var(--garden-stone)" />
          <path
            d={closedPath(stoneOutline(radii, rx * 0.9, ry * 0.8))}
            fill="var(--garden-stone-lit)"
            transform="translate(-6 -7)"
          />
        </g>
        <text
          y={14}
          textAnchor="middle"
          className="font-heading text-[40px] tracking-[-0.03em] tabular"
          fill="var(--garden-stone-shade)"
        >
          {year}
        </text>
      </g>
    </svg>
  )
}

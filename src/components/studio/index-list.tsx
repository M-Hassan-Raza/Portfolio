import { Link } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"
import { useState } from "react"
import type { ReactNode } from "react"
import type { BlockName } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { CoverFrame } from "./cover-card"

export type IndexRow = {
  key: string
  href: string
  title: ReactNode
  block: BlockName
  year?: string
  meta?: ReactNode
  note?: ReactNode
  external?: boolean
}

/**
 * Titles between hairlines. Hovering (or focusing) a row washes it in that
 * piece's own tone and shows its cover in the space kept for it between the
 * title and the note, so it belongs to the row however the page moves.
 */
export function IndexList({
  rows,
  size = "large",
  className,
}: {
  rows: IndexRow[]
  size?: "large" | "compact"
  className?: string
}) {
  return (
    <ul className={cn("border-t border-line", className)}>
      {rows.map((row) => (
        <Row key={row.key} row={row} size={size} />
      ))}
    </ul>
  )
}

function Row({ row, size }: { row: IndexRow; size: "large" | "compact" }) {
  // Drawn the first time it's wanted: a long list needn't carry them all.
  const [wanted, setWanted] = useState(false)
  const want = () => setWanted(true)
  return (
    <li
      data-block={row.block}
      className="border-b border-line"
      onPointerEnter={want}
      onFocus={want}
    >
      <RowLink row={row}>
        <span
          className={cn(
            "flex min-w-0 items-start gap-2",
            size === "large"
              ? "text-[clamp(1.4rem,1vw+1rem,1.95rem)] leading-[1.12] tracking-[-0.015em]"
              : "text-[clamp(1.2rem,0.6vw+1rem,1.5rem)] leading-[1.15] font-medium tracking-[-0.01em]"
          )}
        >
          <span className="min-w-0 text-balance">{row.title}</span>
          {row.year && (
            <span className="shrink-0 pt-[0.2em] type-label tabular">
              {row.year}
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="hidden aspect-[16/11] w-32 scale-95 self-center opacity-0 transition-[opacity,scale] duration-200 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100 motion-reduce:scale-100 lg:block"
        >
          {wanted && <CoverFrame seed={row.href} aspect="aspect-[16/11]" />}
        </span>
        {(row.meta || row.note) && (
          <span className="flex flex-col gap-1.5 md:items-end md:text-right">
            {row.meta && (
              <span className="wipe-soft type-label text-ink-soft">
                {row.meta}
              </span>
            )}
            {row.note && (
              <span className="wipe-soft max-w-[36ch] text-[0.975rem] leading-snug text-ink-soft">
                {row.note}
              </span>
            )}
          </span>
        )}
      </RowLink>
    </li>
  )
}

function RowLink({ row, children }: { row: IndexRow; children: ReactNode }) {
  const className =
    "wipe group grid items-start gap-x-8 gap-y-2 px-3 py-4 outline-offset-[-3px] md:grid-cols-[minmax(0,1fr)_auto] md:px-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,22rem)] md:py-5"
  if (row.external)
    return (
      <a href={row.href} className={className}>
        {children}
        <ArrowUpRight
          aria-hidden="true"
          className="absolute top-4 right-3 size-4 opacity-0 transition-opacity group-hover:opacity-100"
        />
      </a>
    )
  return (
    <Link to={row.href} className={className}>
      {children}
    </Link>
  )
}

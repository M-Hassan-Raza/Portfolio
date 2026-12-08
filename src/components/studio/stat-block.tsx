import type { CSSProperties, ReactNode } from "react"
import { useEnter } from "@/lib/enter"
import { cn } from "@/lib/utils"

/**
 * A large light numeral that counts up once, when it scrolls into view.
 * All CSS ("Entrances" in styles.css): the count is a registered custom
 * property feeding a counter, so the real number stays in the HTML and
 * nothing re-renders per frame.
 */
export function StatBlock({
  value,
  suffix = "",
  label,
  children,
  className,
}: {
  value: number
  suffix?: string
  label: ReactNode
  children?: ReactNode
  className?: string
}) {
  const enter = useEnter<HTMLDivElement>()
  return (
    <div {...enter} className={cn("stat-block flex flex-col gap-4", className)}>
      <p
        className="type-numeral text-[clamp(4.5rem,9vw,8rem)] text-block-deep"
        aria-label={`${value}${suffix}`}
      >
        <span aria-hidden="true">
          <span
            className="stat-count"
            style={{ "--stat-to": value } as CSSProperties}
          >
            <span className="stat-value">{value}</span>
          </span>
          {suffix}
        </span>
      </p>
      <p className="max-w-[18rem] type-h3">{label}</p>
      {children}
    </div>
  )
}

import type { ElementType, ReactNode } from "react"
import type { Surface } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { Garden } from "@/components/garden/garden"
import type { SceneChoice } from "@/components/garden/spots"

/**
 * A page opens on a pale wash of its section's tone that fades into the
 * paper, the way the garden does on the home page. The title is set large
 * and light in the tone's deep shade. The top padding clears the floating nav.
 * A section with a garden scene shows it beneath the words, fading in from
 * the wash and out into the page.
 */
export function BlockHero({
  block,
  kicker,
  title,
  lede,
  children,
  aside,
  heading: Heading = "h1",
  scene,
  className,
}: {
  block: Surface
  kicker?: ReactNode
  title: ReactNode
  lede?: ReactNode
  children?: ReactNode
  aside?: ReactNode
  heading?: ElementType
  scene?: SceneChoice
  className?: string
}) {
  return (
    <header
      data-block={block}
      className={cn("surface-block surface-fade", className)}
    >
      <div
        className={cn(
          "frame grid gap-10 pt-32 sm:pt-40",
          scene ? "pb-2" : "pb-12 sm:pb-16",
          aside && "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end"
        )}
      >
        <div className="flex min-w-0 flex-col gap-6">
          {kicker && <div className="type-label">{kicker}</div>}
          <Heading className="type-display-xl text-block-deep">{title}</Heading>
          {lede && (
            <div className="max-w-[40rem] type-lede text-on-block">{lede}</div>
          )}
          {children && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {children}
            </div>
          )}
        </div>
        {aside}
      </div>
      {scene && (
        <Garden
          scene={scene}
          className="garden-band h-[clamp(17rem,40vw,34rem)]"
        />
      )}
    </header>
  )
}

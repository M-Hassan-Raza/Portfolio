import type { Surface } from "@/lib/studio"
import { cn } from "@/lib/utils"
import { GardenPrint } from "@/components/studio/garden-print"

/**
 * A piece's cover: its garden print in a rounded frame, in the colours of
 * `block` (or of the block it sits in). `seed` is the piece's path, so the
 * picture is the same wherever the piece appears.
 */
export function CoverFrame({
  seed,
  block,
  className,
  aspect = "aspect-[16/10]",
  transitionName,
}: {
  seed: string
  block?: Surface
  className?: string
  aspect?: string
  transitionName?: string
}) {
  return (
    <div
      data-block={block}
      className={cn(
        "relative overflow-hidden rounded-lg border border-line bg-block-tint",
        aspect,
        className
      )}
      style={
        transitionName ? { viewTransitionName: transitionName } : undefined
      }
    >
      <GardenPrint seed={seed} className="absolute inset-0" />
    </div>
  )
}

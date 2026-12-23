import { Suspense, lazy } from "react"
import type { ReactNode } from "react"
import type { PlaceName } from "@/lib/garden"

/** The live part, and the slider it brings along: only essays with a demo pay. */
const DemoWindow = lazy(() => import("./demo-window"))

export type DemoControl = "time" | "wind" | "sound"

/**
 * A garden inside an essay, with the one control the paragraph is about. The
 * children say what to try; they and the space for the garden are in the page
 * from the start.
 */
export function GardenDemo({
  at,
  control,
  children,
}: {
  at: PlaceName
  control?: DemoControl
  children: ReactNode
}) {
  return (
    <figure className="not-prose my-10 flex flex-col gap-3">
      <Suspense
        fallback={
          <div className="h-[clamp(17rem,52vw,26rem)] rounded-xl border border-line bg-paper-sunk" />
        }
      >
        <DemoWindow at={at} control={control} />
      </Suspense>
      <figcaption className="text-center text-sm text-balance text-ink-soft">
        {children}
      </figcaption>
    </figure>
  )
}

import { useMemo } from "react"
import { cn } from "@/lib/utils"
import type { SceneChoice } from "./spots"

/*
 * Mounts a WebGL garden scene once the element exists. three.js, the stage
 * and the scene load in their own chunks when the browser is idle, so the
 * page's words come first and pages without a garden never pay for them.
 * A callback ref with a cleanup, not an effect: the scene lives exactly as
 * long as this node.
 */
function attach(scene: SceneChoice) {
  return (host: HTMLDivElement | null) => {
    if (!host) return
    let dispose: (() => void) | undefined
    let detached = false
    const start = () =>
      void Promise.all([import("./stage"), import("./spots")])
        .then(([stage, spots]) =>
          spots.loadScene(scene).then((create) => ({ stage, create }))
        )
        .then(({ stage, create }) => {
          if (!detached) dispose = stage.mountStage(host, create)
        })
    const idle = "requestIdleCallback" in window
    const wait = idle
      ? window.requestIdleCallback(start, { timeout: 600 })
      : window.setTimeout(start, 120)
    return () => {
      detached = true
      if (idle) window.cancelIdleCallback(wait)
      else window.clearTimeout(wait)
      dispose?.()
    }
  }
}

export function Garden({
  scene,
  className,
}: {
  scene: SceneChoice
  className?: string
}) {
  // The same scene keeps the same ref, so re-renders never rebuild it.
  const key = JSON.stringify(scene)
  const ref = useMemo(() => attach(JSON.parse(key) as SceneChoice), [key])
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn("garden-mask overflow-hidden", className)}
    />
  )
}

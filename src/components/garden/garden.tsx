import { cn } from "@/lib/utils"

/*
 * Mounts the WebGL garden once the element exists. three.js and the scene
 * load in their own chunk, so pages without the garden never pay for them.
 * A callback ref with a cleanup, not an effect: the scene lives exactly as
 * long as this node.
 */
function attachGarden(host: HTMLDivElement | null) {
  if (!host) return
  let dispose: (() => void) | undefined
  let detached = false
  void import("./scene").then(({ mountGarden }) => {
    if (!detached) dispose = mountGarden(host)
  })
  return () => {
    detached = true
    dispose?.()
  }
}

export function Garden({ className }: { className?: string }) {
  return (
    <div
      ref={attachGarden}
      aria-hidden="true"
      className={cn("garden-mask overflow-hidden", className)}
    />
  )
}

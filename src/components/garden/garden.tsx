import { Expand, Volume2, VolumeX } from "lucide-react"
import { lazy, Suspense, useMemo } from "react"
import { Link, useHydrated } from "@tanstack/react-router"
import { useQuirks } from "@/components/system/quirks"
import type { EggId } from "@/lib/quirks"
import { cn } from "@/lib/utils"
import type { SceneChoice } from "./spots"
import type * as Stage from "./stage"

/*
 * A window onto the garden. three.js, the stage and the scene load in their
 * own chunks when the browser is idle, so the page's words come first and
 * pages without a garden never pay for them. Once the stage is up it stays
 * up: the next page's window opens at once, in the same frame.
 *
 * A callback ref with a cleanup, not an effect: the window is open exactly as
 * long as this node is on the page.
 */
let stage: typeof Stage | undefined

function attach(
  scene: SceneChoice,
  found: (id: EggId) => void,
  covered: number
) {
  return (host: HTMLDivElement | null) => {
    if (!host) return
    const window_ = { host, scene, found, covered }
    if (stage) return stage.openWindow(window_)
    let close: (() => void) | undefined
    let detached = false
    const start = () =>
      void import("./stage").then((loaded) => {
        stage = loaded
        if (!detached) close = loaded.openWindow(window_)
      })
    const idle = "requestIdleCallback" in window
    const wait = idle
      ? window.requestIdleCallback(start, { timeout: 600 })
      : window.setTimeout(start, 120)
    return () => {
      detached = true
      if (idle) window.cancelIdleCallback(wait)
      else window.clearTimeout(wait)
      close?.()
    }
  }
}

export function Garden({
  scene,
  className,
  bare = false,
  covered = 0,
}: {
  scene: SceneChoice
  className?: string
  /** Without its corner buttons, where the page brings its own controls. */
  bare?: boolean
  /** Pixels at its foot that the page puts something over. */
  covered?: number
}) {
  const { unlock } = useQuirks()
  // The same scene keeps the same ref, so re-renders never reopen it.
  const key = JSON.stringify(scene)
  const ref = useMemo(
    () => attach(JSON.parse(key) as SceneChoice, unlock, covered),
    [key, unlock, covered]
  )
  return (
    <div className={cn("relative", className)}>
      <div
        ref={ref}
        aria-hidden="true"
        className="garden-view overflow-hidden"
      />
      {!bare && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[16%]">
          <div className="frame flex justify-end">
            <div className="garden-corner pointer-events-auto flex gap-2">
              <SoundButton />
              <Link
                to="/garden/"
                search={{ at: scene.name }}
                aria-label="See the garden full screen"
                title="See the garden full screen"
                className={cornerButton}
              >
                <Expand
                  aria-hidden="true"
                  className="size-4.5"
                  strokeWidth={2.2}
                />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** The round buttons that sit on the garden. */
export const cornerButton =
  "pressable-flat grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-paper-raised text-ink hover:bg-paper-sunk"

/*
 * The speaker needs the sound module, which only pages with a garden load.
 */
const Speaker = lazy(async () => {
  const { sound, useSound } = await import("./sound")
  return {
    default: function SpeakerButton() {
      const on = useSound()
      const Icon = on ? Volume2 : VolumeX
      const label = on ? "Turn garden sounds off" : "Turn garden sounds on"
      return (
        <button
          type="button"
          onClick={() => sound.toggle()}
          aria-label={label}
          title={label}
          aria-pressed={on}
          className={cornerButton}
        >
          <Icon aria-hidden="true" className="size-4.5" strokeWidth={2.2} />
        </button>
      )
    },
  }
})

/** Turns the garden's sounds on and off, everywhere at once. */
export function SoundButton() {
  const hydrated = useHydrated()
  if (!hydrated) return null
  return (
    <Suspense fallback={null}>
      <Speaker />
    </Suspense>
  )
}

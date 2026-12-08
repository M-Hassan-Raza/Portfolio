import { useTheme } from "next-themes"
import { useCallback } from "react"
import { prefersStillness } from "@/lib/preferences"

let current: ViewTransition | null = null

/**
 * Sets the theme. Where the browser can, it dims or brightens the page slowly
 * instead of cutting, so the page turns with the garden's own time-lapse of
 * the sunset or the dawn ("Theme switch" in styles.css). Weak machines and
 * visitors who asked for stillness get the plain switch.
 */
export function useSetTheme() {
  const { setTheme } = useTheme()
  return useCallback(
    (theme: string) => {
      const root = document.documentElement
      if (
        !("startViewTransition" in document) ||
        root.dataset.perf === "low" ||
        prefersStillness()
      ) {
        setTheme(theme)
        return
      }
      const wasDark = root.classList.contains("dark")
      root.classList.add("theme-switch")
      const transition = document.startViewTransition(() => {
        setTheme(theme)
        return classFlip(root, wasDark)
      })
      current = transition
      void transition.finished.finally(() => {
        if (current !== transition) return
        current = null
        root.classList.remove("theme-switch")
      })
    },
    [setTheme]
  )
}

/** Resolves once next-themes has applied the new class, or soon if it never changes. */
function classFlip(root: HTMLElement, wasDark: boolean) {
  return new Promise<void>((resolve) => {
    const done = () => {
      observer.disconnect()
      clearTimeout(timer)
      resolve()
    }
    const observer = new MutationObserver(() => {
      if (root.classList.contains("dark") !== wasDark) done()
    })
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })
    const timer = setTimeout(done, 400)
  })
}

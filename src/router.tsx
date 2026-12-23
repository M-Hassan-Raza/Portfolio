import { createRouter as createTanStackRouter } from "@tanstack/react-router"
import { routeTree } from "./routeTree.gen"
import { prefersStillness } from "@/lib/preferences"
import { walkBetween } from "@/lib/site"

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,

    scrollRestoration: true,
    trailingSlash: "always",
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    // Walk between pages; hash-only jumps (TOC links) stay instant. Skipped
    // on weak machines and for reduced motion: a view transition snapshots
    // the whole page (and every named cover) before it can start.
    defaultViewTransition: {
      types: ({ pathChanged, fromLocation, toLocation }) => {
        if (
          !pathChanged ||
          document.documentElement.dataset.perf === "low" ||
          prefersStillness()
        )
          return false
        const way = walkBetween(
          fromLocation?.pathname ?? "/",
          toLocation.pathname
        )
        return [
          "page",
          ...(way ? [way] : []),
          ...(window.scrollY > window.innerHeight * 0.4 ? ["scrolled"] : []),
        ]
      },
    },
  })

  return router
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}

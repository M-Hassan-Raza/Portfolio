/*
 * Long work in short slices, so the page can take input and paint between
 * them. A build is a generator that yields wherever it could be paused.
 */

/** The longest a slice runs before it lets the page breathe, in ms. */
const SLICE = 7

/** Lets the browser take input and paint. */
export function breathe() {
  const { scheduler } = globalThis as {
    scheduler?: { yield?: () => Promise<void> }
  }
  return (
    scheduler?.yield?.() ?? new Promise<void>((resume) => setTimeout(resume, 0))
  )
}

/** Waits until the browser has nothing better to do. */
export const lull = () =>
  new Promise<void>((resume) =>
    "requestIdleCallback" in window
      ? window.requestIdleCallback(() => resume())
      : setTimeout(resume, 50)
  )

/**
 * Runs a generator to its end in slices, with a `pause` between them. Returns
 * null if `alive` says stop.
 */
export async function inSlices<T>(
  work: Generator<void, T>,
  alive: () => boolean,
  pause = breathe
): Promise<T | null> {
  for (;;) {
    const from = performance.now()
    let step: IteratorResult<void, T>
    do step = work.next()
    while (!step.done && performance.now() - from < SLICE)
    if (step.done) return step.value
    await pause()
    if (!alive()) return null
  }
}

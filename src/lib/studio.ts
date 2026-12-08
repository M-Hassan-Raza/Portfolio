/**
 * Small, deterministic design helpers. Nothing here is random at runtime,
 * so server and client always agree.
 */

export const blockNames = [
  "persimmon",
  "indigo",
  "moss",
  "straw",
  "wisteria",
  "sakura",
] as const
export type BlockName = (typeof blockNames)[number]
export type Surface = BlockName | "paper" | "ink"

/** Section colour: work persimmon, writing indigo, open source moss, books straw, about wisteria, contact sakura. */
const sectionPrefixes: [string, Surface][] = [
  ["/projects/", "persimmon"],
  ["/blog/", "indigo"],
  ["/archives/", "indigo"],
  ["/tags/", "indigo"],
  ["/categories/", "indigo"],
  ["/search/", "indigo"],
  ["/open-source/", "moss"],
  ["/books/", "straw"],
  ["/about/", "wisteria"],
  ["/resume/", "wisteria"],
  ["/teaching/", "wisteria"],
  ["/contact/", "sakura"],
]

export function blockForSection(pathname: string): Surface {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`
  return (
    sectionPrefixes.find(([prefix]) => path.startsWith(prefix))?.[1] ?? "ink"
  )
}

/** A small stable hash, for picking a colour or a spine from a title. */
export function hashOf(text: string) {
  let hash = 2166136261
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Hand-picked where it matters; everything else is a stable hash of the path. */
const curated: Record<string, BlockName> = {
  "/projects/obelisk/": "indigo",
  "/projects/polaris/": "straw",
  "/projects/october/": "sakura",
  "/projects/anatomia/": "moss",
  "/projects/risq/": "persimmon",
  "/projects/bonnet/": "wisteria",
  "/blog/war-stories-from-production/": "persimmon",
  "/blog/langgraph-multi-agent-middleware/": "wisteria",
  "/blog/llms-cant-save-bad-ux/": "sakura",
  "/blog/best-way-to-learn-a-codebase/": "moss",
}

/** The block a single piece (essay, project) wears everywhere it appears. */
export function blockFor(key: string): BlockName {
  return (
    curated[key] ?? blockNames[hashOf(key) % blockNames.length] ?? "persimmon"
  )
}

/** Widens a literal site path for router links that point at content pages. */
export function page(path: string): string {
  return path
}

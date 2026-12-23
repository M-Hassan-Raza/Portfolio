import { readFileSync } from "node:fs"
import postcss from "postcss"
import { formatHex, parse } from "culori"

/*
 * src/theme.css read outside a browser, for pages and pictures made at build
 * time. The stylesheet stays the only place a colour is written down.
 */
const theme = postcss.parse(readFileSync("src/theme.css", "utf8"))

/** Every custom property these selectors set, later ones winning. */
function declarations(selectors: string[]) {
  const found = new Map<string, string>()
  for (const wanted of selectors)
    theme.walkRules((rule) => {
      if (rule.selectors.includes(wanted))
        rule.walkDecls(/^--/, (declaration) => {
          found.set(declaration.prop, declaration.value)
        })
    })
  return found
}

/** Replaces each var(--token) in the text with its colour in this block. */
export function paint(text: string, block: string) {
  const tokens = declarations([
    ":root",
    `[data-block="${block}"]`,
    ".garden-print",
  ])
  const colour = (name: string): string => {
    const value = tokens.get(name)
    if (!value) throw new Error(`No such token: ${name}`)
    const alias = /^var\((--[\w-]+)\)$/.exec(value)?.[1]
    if (alias) return colour(alias)
    const parsed = parse(value)
    if (!parsed) throw new Error(`Not a colour: ${name}: ${value}`)
    return formatHex(parsed)
  }
  return text.replace(/var\((--[\w-]+)\)/g, (_, name: string) => colour(name))
}

/** The dark theme for a page that can't run a script to choose it. */
export const darkBySystem = (() => {
  const rules: string[] = []
  theme.walkRules((rule) => {
    const selectors = rule.selectors
      .filter((selector) => /^\.dark\b/.test(selector))
      .map((selector) => selector.replace(/^\.dark\b/, ":root"))
    if (selectors.length) rules.push(rule.clone({ selectors }).toString())
  })
  return `@media (prefers-color-scheme: dark){${rules.join("")}}`
})()

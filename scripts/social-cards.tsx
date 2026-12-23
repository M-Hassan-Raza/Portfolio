import { readFile } from "node:fs/promises"
import { renderToStaticMarkup } from "react-dom/server"
import { Renderer } from "@takumi-rs/core"
import type { Node } from "@takumi-rs/core"
import { profile } from "#content"
import { GardenPrint } from "../src/components/studio/garden-print"
import { documents } from "../src/lib/content/catalog"
import type { Document } from "../src/lib/content/types"
import { site } from "../src/lib/site"
import { blockFor } from "../src/lib/studio"
import { paint } from "./theme"

/*
 * The picture a link to each page unfurls into. An essay or a project shows
 * its own garden print, the one on its cover; every other page shows the
 * garden from its section. The title sits on a paper label.
 */
const size = { width: 1200, height: 630 }

/** Which garden a page without a print shows: static/assets/garden/. */
const sections: [string, string][] = [
  ["/projects/", "gravel"],
  ["/blog/", "basin"],
  ["/open-source/", "koi"],
  ["/books/", "veranda"],
  ["/about/", "grove"],
  ["/resume/", "grove"],
  ["/teaching/", "grove"],
  ["/contact/", "scarer"],
  ["/garden/", "bell"],
]

async function picture({ kind, path }: Document) {
  if (kind === "article" || kind === "project")
    return Buffer.from(
      paint(
        renderToStaticMarkup(<GardenPrint seed={path} />).replace(
          "<svg ",
          '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" '
        ),
        blockFor(path)
      )
    )
  const place =
    sections.find(([prefix]) => path.startsWith(prefix))?.[1] ?? "island"
  return readFile(`static/assets/garden/${place}.jpg`)
}

const text = (content: string, style: Node["style"]): Node => ({
  type: "text",
  text: content,
  style: { fontFamily: "Satoshi", ...style },
})

export async function* socialCards() {
  const renderer = new Renderer()
  await renderer.registerFont({
    name: "Satoshi",
    data: await readFile("static/fonts/Satoshi-Variable.woff2"),
  })
  const ink = paint("var(--ink)", "paper")
  const soft = paint("var(--ink-soft)", "paper")
  const paper = paint("var(--paper-raised)", "paper")
  for (const document of documents) {
    if (document.kind === "not-found") continue
    const home = document.kind === "home"
    const title = home ? profile.name : document.title
    const card: Node = {
      type: "container",
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "flex-end",
        padding: 40,
      },
      children: [
        {
          type: "image",
          src: "picture",
          style: {
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
          },
        },
        {
          type: "container",
          style: {
            position: "relative",
            display: "flex",
            flexDirection: "column",
            gap: 14,
            maxWidth: 960,
            padding: "30px 40px 32px",
            borderRadius: 32,
            backgroundColor: paper,
          },
          children: [
            text(title, {
              color: ink,
              fontSize: title.length > 48 ? 48 : 64,
              fontWeight: 400,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              textWrap: "balance",
            }),
            text(
              home
                ? new URL(site.url).hostname
                : `${profile.name}, ${new URL(site.url).hostname}`,
              { color: soft, fontSize: 26, fontWeight: 500 }
            ),
          ],
        },
      ],
    }
    yield {
      path: document.path,
      image: await renderer.render(card, {
        ...size,
        format: "jpeg",
        quality: 86,
        images: [{ src: "picture", data: await picture(document) }],
      }),
    }
  }
}

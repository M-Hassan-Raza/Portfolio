import { createLink } from "@tanstack/react-router"
import type { ComponentProps } from "react"
import type { Surface } from "@/lib/studio"
import { cn } from "@/lib/utils"

type PaperAnchorProps = ComponentProps<"a"> & {
  /** The piece's own colour, used when the card is touched. */
  block?: Surface
}

function PaperAnchor({ block, className, ...props }: PaperAnchorProps) {
  return (
    <a
      data-block={block}
      className={cn("paper-card group block cursor-pointer", className)}
      {...props}
    />
  )
}

/**
 * A sheet of paper laid flat: a hairline edge, and on hover or focus it
 * lifts a little off the page. The whole card is the link.
 */
export const PaperCardLink = createLink(PaperAnchor)

export function PaperCardAnchor(props: PaperAnchorProps) {
  return <PaperAnchor {...props} />
}

/** The same card, for things that are not links (values, offers). */
export function PaperCard({
  block,
  className,
  ...props
}: ComponentProps<"div"> & { block?: Surface }) {
  return (
    <div
      data-block={block}
      className={cn("paper-card group", className)}
      {...props}
    />
  )
}

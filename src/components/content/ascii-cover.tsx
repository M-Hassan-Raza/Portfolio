import { manifest } from "virtual:ascii-manifest"
import { AsciiArt } from "@/components/ascii/ascii-art"
import type { AsciiEffects } from "@/components/ascii/ascii-art"

/** Prefers the half-density variant, which stays legible at card size. */
export function coverAsset(asset: string) {
  return manifest[`${asset}-140`] ? `${asset}-140` : asset
}

export function AsciiCover({
  asset,
  alt,
  variant = "landscape",
  effects,
}: {
  asset: string
  alt: string
  variant?: "landscape" | "portrait" | "screen"
  effects?: AsciiEffects
}) {
  return (
    <AsciiArt
      asset={asset}
      alt={alt}
      className={`ascii-cover-${variant}`}
      effects={effects}
    />
  )
}

export function Screen({ asset, caption }: { asset: string; caption: string }) {
  return (
    <figure>
      <AsciiCover asset={asset} alt={caption} variant="screen" />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

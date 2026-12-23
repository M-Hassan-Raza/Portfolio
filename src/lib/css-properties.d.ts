import "react"

/** Custom properties are ordinary style values. */
declare module "react" {
  interface CSSProperties extends Record<
    `--${string}`,
    string | number | undefined
  > {}
}

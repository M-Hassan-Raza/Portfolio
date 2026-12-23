import { openSource } from "#content"
import type { PlaceName } from "@/lib/garden"
import type { SceneChoice } from "./spots"

/** What each garden is called, and what there is to do in it. */
export const places: { at: PlaceName; label: string; hint: string }[] = [
  {
    at: "island",
    label: "The pine",
    hint: "Tap the tree to shake it, or the lantern to light it.",
  },
  {
    at: "gravel",
    label: "The raked gravel",
    hint: "Move over the gravel to rake it. It smooths itself out again.",
  },
  {
    at: "basin",
    label: "The water basin",
    hint: "Fed by a bamboo spout. Tap the water.",
  },
  {
    at: "koi",
    label: "The koi pond",
    hint: "One fish for each open-source project I've had a patch merged into. Tap to feed them.",
  },
  {
    at: "veranda",
    label: "The veranda",
    hint: "The cat came with the house. Tap to wake it.",
  },
  {
    at: "grove",
    label: "The bamboo grove",
    hint: "At night, keep still for a bit and see who turns up.",
  },
  {
    at: "scarer",
    label: "The deer-scarer",
    hint: "It fills, tips and knocks. Better with the sound on.",
  },
  {
    at: "mist",
    label: "The lantern in the mist",
    hint: "Where broken links on this site end up. Tap to light it.",
  },
  {
    at: "bell",
    label: "The temple bell",
    hint: "Tap the log to ring it. Temples ring theirs 108 times on New Year's Eve.",
  },
]

/** A place's scene, with whatever it needs to know about the site. */
export function sceneAt(name: PlaceName): SceneChoice {
  return name === "koi"
    ? {
        name,
        fish: openSource.projects.map((project) => ({
          name: project.name,
          merged: project.merged,
        })),
      }
    : { name }
}

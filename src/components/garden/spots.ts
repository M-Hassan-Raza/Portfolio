/*
 * Every garden scene the site can show, by name. A page picks one with
 * <Garden scene={...} />; each loads in its own chunk, with the stage,
 * only when that page needs it.
 */
import { prefetchWhenIdle } from "@/lib/prefetch"
import type { Model } from "./models"
import type { Build, Stage } from "./stage"

export type SceneChoice =
  /** The home page: the pine on its island. */
  | { name: "island" }
  /** Work: a raked gravel garden. */
  | { name: "gravel" }
  /** Writing: a stone water basin fed by a bamboo spout. */
  | { name: "basin" }
  /** Open source: koi in a pond, one per project, sized by merged pull requests. */
  | { name: "koi"; fish: { name: string; merged: number }[] }
  /** Books: the edge of a veranda under a maple. */
  | { name: "veranda" }
  /** About: a path through a bamboo grove. */
  | { name: "grove" }
  /** How I work: a bamboo deer-scarer tipping into a stone pool. */
  | { name: "scarer" }
  /** Not found: a lantern on an islet in drifting mist. */
  | { name: "mist" }
  /** The garden's own page: a temple bell. */
  | { name: "bell" }

type Loader<TChoice extends SceneChoice> = () => Promise<{
  create: (stage: Stage, choice: TChoice, model: Model) => Build
}>

/** Scenes made of real things, and the file those come in. */
const models: Partial<Record<SceneChoice["name"], string>> = {
  basin: "/assets/garden/models/basin.glb",
}

/** Whether a scene is code alone, so cheap to fetch before anyone asks. */
export const isLight = (name: SceneChoice["name"]) => !models[name]

const loaders: {
  [N in SceneChoice["name"]]: Loader<Extract<SceneChoice, { name: N }>>
} = {
  island: () => import("./spots/island"),
  gravel: () => import("./spots/gravel"),
  basin: () => import("./spots/basin"),
  koi: () => import("./spots/koi"),
  veranda: () => import("./spots/veranda"),
  grove: () => import("./spots/grove"),
  scarer: () => import("./spots/scarer"),
  mist: () => import("./spots/mist"),
  bell: () => import("./spots/bell"),
}

let prefetched = false
/** Loads the scene's code and returns a factory the stage can call. */
export async function loadScene(choice: SceneChoice) {
  const load = loaders[choice.name] as Loader<typeof choice>
  const url = models[choice.name]
  const [{ create }, model] = await Promise.all([
    load(),
    url
      ? import("./models").then(({ loadModel }) => loadModel(url))
      : (undefined as never),
  ])
  // A visitor who saw one garden will likely walk to another: fetch the rest
  // (a few KB each) while nothing else is happening.
  if (!prefetched) {
    prefetched = true
    for (const other of Object.values(loaders)) prefetchWhenIdle(other)
  }
  return (stage: Stage) => create(stage, choice, model)
}

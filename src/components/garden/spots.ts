/*
 * Every garden scene the site can show, by name. A page picks one with
 * <Garden scene={...} />; each loads in its own chunk, with the stage,
 * only when that page needs it.
 */
import type { SpotFactory, Stage } from "./stage"

export type SceneChoice =
  /** The home page: the pine on its island. */
  | { name: "island" }
  /** Open source: koi in a pond, one per project, sized by merged pull requests. */
  | { name: "koi"; fish: number[] }
  /** Work: a raked gravel garden. */
  | { name: "gravel" }
  /** Writing: a stone water basin fed by a bamboo spout. */
  | { name: "basin" }
  /** How I work: a bamboo deer-scarer tipping into a stone pool. */
  | { name: "scarer" }
  /** About: a path through a bamboo grove. */
  | { name: "grove" }
  /** Not found: a lantern on an islet in drifting mist. */
  | { name: "mist" }
  /** Books: the edge of a veranda under a maple. */
  | { name: "veranda" }

type Loader<TChoice extends SceneChoice> = () => Promise<{
  create: (stage: Stage, choice: TChoice) => ReturnType<SpotFactory>
}>

const loaders: {
  [N in SceneChoice["name"]]: Loader<Extract<SceneChoice, { name: N }>>
} = {
  island: () => import("./spots/island"),
  koi: () => import("./spots/koi"),
  gravel: () => import("./spots/gravel"),
  basin: () => import("./spots/basin"),
  scarer: () => import("./spots/scarer"),
  grove: () => import("./spots/grove"),
  mist: () => import("./spots/mist"),
  veranda: () => import("./spots/veranda"),
}

/** Loads the scene's code and returns a factory the stage can call. */
export async function loadScene(choice: SceneChoice): Promise<SpotFactory> {
  const load = loaders[choice.name] as Loader<typeof choice>
  const { create } = await load()
  return (stage) => create(stage, choice)
}

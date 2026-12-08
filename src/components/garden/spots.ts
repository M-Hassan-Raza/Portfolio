/*
 * Every garden scene the site can show, by name. A page picks one with
 * <Garden scene={...} />; each loads in its own chunk, with the stage,
 * only when that page needs it.
 */
import type { SpotFactory, Stage } from "./stage"

export type SceneChoice =
  /** The home page: the pine on its island. */
  { name: "island" }

type Loader<TChoice extends SceneChoice> = () => Promise<{
  create: (stage: Stage, choice: TChoice) => ReturnType<SpotFactory>
}>

const loaders: {
  [N in SceneChoice["name"]]: Loader<Extract<SceneChoice, { name: N }>>
} = {
  island: () => import("./spots/island"),
}

/** Loads the scene's code and returns a factory the stage can call. */
export async function loadScene(choice: SceneChoice): Promise<SpotFactory> {
  const load = loaders[choice.name]
  const { create } = await load()
  return (stage) => create(stage, choice)
}

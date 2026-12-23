import { useMemo } from "react"
import type { PlaceName } from "@/lib/garden"
import { TimeOfDay, WindControl } from "./controls"
import type { DemoControl } from "./demo"
import { Garden, SoundButton } from "./garden"
import { sceneAt } from "./places"

export default function DemoWindow({
  at,
  control,
}: {
  at: PlaceName
  control?: DemoControl
}) {
  const scene = useMemo(() => sceneAt(at), [at])
  return (
    <>
      <Garden
        bare
        scene={scene}
        className="garden-full h-[clamp(17rem,52vw,26rem)] overflow-hidden rounded-xl border border-line bg-paper-sunk"
      />
      {control === "time" && <TimeOfDay />}
      {control === "wind" && <WindControl />}
      {control === "sound" && (
        <div className="flex min-h-11 justify-center">
          <SoundButton />
        </div>
      )}
    </>
  )
}

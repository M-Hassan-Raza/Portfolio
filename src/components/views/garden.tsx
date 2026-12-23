import { useNavigate, useSearch, useHydrated } from "@tanstack/react-router"
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Flower2,
  Leaf,
  Maximize,
  Minimize,
  Snowflake,
  Sprout,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { useMemo, useSyncExternalStore } from "react"
import { Garden, SoundButton, cornerButton } from "@/components/garden/garden"
import { places, sceneAt } from "@/components/garden/places"
import { TimeOfDay } from "@/components/garden/controls"
import type { Document } from "@/lib/content/types"
import {
  RINGS,
  garden,
  placeNames,
  readGardenSearch,
  seasons,
  useGarden,
} from "@/lib/garden"
import type { GardenSearch, PlaceName, Season } from "@/lib/garden"
import { cn } from "@/lib/utils"

const seasonLooks: Record<Season, { label: string; icon: LucideIcon }> = {
  winter: { label: "Winter", icon: Snowflake },
  spring: { label: "Spring", icon: Flower2 },
  summer: { label: "Summer", icon: Sprout },
  autumn: { label: "Autumn", icon: Leaf },
}

/** Where you start: the one garden no other page has. */
const START: PlaceName = "bell"

/** Steps the controls aside once the pointer has rested (full screen only). */
function watchIdle(stage: HTMLElement | null) {
  if (!stage) return
  let timer = 0
  const wake = () => {
    delete stage.dataset.idle
    clearTimeout(timer)
    timer = window.setTimeout(() => (stage.dataset.idle = ""), 3500)
  }
  const types = ["pointermove", "pointerdown", "keydown"] as const
  for (const type of types) stage.addEventListener(type, wake)
  // The address may ask for a season and an hour.
  const asked = readGardenSearch(
    Object.fromEntries(
      [...new URLSearchParams(window.location.search)].map(([key, value]) => [
        key,
        key === "time" ? Number(value) : value,
      ])
    )
  )
  if (asked.season) garden.setSeason(asked.season)
  if (asked.time !== undefined) garden.setTime(asked.time)
  return () => {
    clearTimeout(timer)
    for (const type of types) stage.removeEventListener(type, wake)
  }
}

export function GardenPageView({ document: page }: { document: Document }) {
  const hydrated = useHydrated()
  const search = useSearch({ strict: false })
  const at = (hydrated ? readGardenSearch(search).at : undefined) ?? START
  const navigate = useNavigate()
  const remember = (change: GardenSearch) =>
    void navigate({
      to: "/garden/",
      search: { ...readGardenSearch(search), ...change },
      replace: true,
      resetScroll: false,
    })
  const here = placeNames.indexOf(at)
  const place = places.find((candidate) => candidate.at === at)!
  const walk = (steps: number) =>
    remember({
      at: placeNames[(here + steps + placeNames.length) % placeNames.length],
    })
  const scene = useMemo(() => sceneAt(at), [at])

  return (
    <div className="flex flex-col">
      <section
        ref={watchIdle}
        aria-labelledby="garden-title"
        data-sky-scope=""
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return
          if (event.key === "ArrowLeft") walk(-1)
          if (event.key === "ArrowRight") walk(1)
        }}
        tabIndex={-1}
        className="garden-stage relative isolate flex h-svh min-h-[42rem] flex-col justify-end overflow-hidden bg-paper text-ink outline-none"
      >
        <Garden
          bare
          covered={170}
          scene={scene}
          className="garden-full absolute inset-0 z-base"
        />
        <h1 id="garden-title" className="sr-only">
          {page.title}
        </h1>
        <div className="garden-chrome relative z-raised frame flex justify-center pb-4 sm:pb-6">
          <div className="grid w-full max-w-[60rem] gap-x-8 gap-y-3 rounded-[1.75rem] border border-line bg-paper-raised p-3 shadow-lift sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => walk(-1)}
                  aria-label="Walk to the previous garden"
                  className={cornerButton}
                >
                  <ChevronLeft aria-hidden="true" className="size-5" />
                </button>
                <select
                  aria-label="Place"
                  value={at}
                  onChange={(event) => {
                    const wanted = event.currentTarget.value
                    remember({
                      at: placeNames.find((name) => name === wanted),
                    })
                  }}
                  className="h-11 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-transparent px-3 text-center text-[1.05rem] font-semibold [text-align-last:center] hover:bg-paper-sunk"
                >
                  {placeNames.map((name) => (
                    <option key={name} value={name}>
                      {places.find((option) => option.at === name)?.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => walk(1)}
                  aria-label="Walk to the next garden"
                  className={cornerButton}
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                </button>
              </div>
              <p
                aria-live="polite"
                className="flex min-h-10 items-center justify-center px-2 text-center text-sm text-balance text-ink-soft"
              >
                {at === "bell" ? <BellCount /> : place.hint}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <TimeOfDay onPick={(time) => remember({ time })} />
              <div className="flex items-center justify-between gap-1">
                <SeasonPicker onPick={(season) => remember({ season })} />
                <div className="flex gap-1">
                  <SoundButton />
                  <SaveButton at={at} />
                  <FullScreenButton />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function BellCount() {
  const rings = useGarden((state) => state.rings(), 0)
  const hint = places.find(({ at }) => at === "bell")?.hint
  if (!rings) return hint
  if (rings < RINGS)
    return `${rings} of ${RINGS}. The count keeps between visits, and something happens at the end.`
  return `${rings} rings. The old year is well and truly out.`
}

function SeasonPicker({ onPick }: { onPick: (season: Season) => void }) {
  const season = useGarden((state) => state.season(), "winter")
  return (
    <div role="group" aria-label="Season" className="flex gap-1">
      {seasons.map((name) => {
        const { label, icon: Icon } = seasonLooks[name]
        return (
          <button
            key={name}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={season === name}
            onClick={() => {
              garden.setSeason(name)
              onPick(name)
            }}
            className="pressable-flat grid size-11 cursor-pointer place-items-center rounded-full text-ink hover:bg-paper-sunk aria-pressed:bg-ink aria-pressed:text-paper"
          >
            <Icon aria-hidden="true" className="size-4.5" strokeWidth={2.2} />
          </button>
        )
      })}
    </div>
  )
}

function SaveButton({ at }: { at: PlaceName }) {
  return (
    <button
      type="button"
      aria-label="Save a picture"
      title="Save a picture"
      className={cornerButton}
      onClick={async () => {
        const { takePicture } = await import("@/components/garden/stage")
        const picture = await takePicture()
        if (!picture) return
        const link = document.createElement("a")
        link.href = URL.createObjectURL(picture)
        link.download = `garden-${at}.png`
        link.click()
        URL.revokeObjectURL(link.href)
      }}
    >
      <Download aria-hidden="true" className="size-4.5" strokeWidth={2.2} />
    </button>
  )
}

const onFullScreen = (listener: () => void) => {
  document.addEventListener("fullscreenchange", listener)
  return () => document.removeEventListener("fullscreenchange", listener)
}

/** Hidden where the browser can't: iPhones only give full screen to videos. */
function FullScreenButton() {
  const state = useSyncExternalStore(
    onFullScreen,
    () =>
      document.fullscreenElement
        ? "on"
        : document.fullscreenEnabled
          ? "off"
          : "never",
    () => "never"
  )
  const on = state === "on"
  const label = on ? "Leave full screen" : "Full screen"
  const Icon = on ? Minimize : Maximize
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(cornerButton, state === "never" && "hidden")}
      onClick={(event) => {
        if (on) void document.exitFullscreen()
        else
          void event.currentTarget.closest(".garden-stage")?.requestFullscreen()
      }}
    >
      <Icon aria-hidden="true" className="size-4.5" strokeWidth={2.2} />
    </button>
  )
}

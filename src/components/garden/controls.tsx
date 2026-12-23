import { Slider } from "@/components/system/slider"
import { daylightIn, garden, useGarden } from "@/lib/garden"
import type { Season } from "@/lib/garden"

/** The hour as a clock would say it, to the quarter. */
function clockTime(hour: number) {
  const quarters = Math.round(hour * 4) % 96
  const h = Math.floor(quarters / 4)
  const minutes = String((quarters % 4) * 15).padStart(2, "0")
  return `${h % 12 || 12}:${minutes} ${h < 12 ? "am" : "pm"}`
}

/** A day in this season as a band of sky: night, dawn, day, dusk, night. */
function skyBand(season: Season) {
  const { rise, set } = daylightIn(season)
  const at = (hour: number) => `${((hour / 24) * 100).toFixed(1)}%`
  const night = "var(--garden-night-horizon)"
  const day = "var(--garden-day-sky)"
  const gold = "var(--garden-golden-light)"
  return {
    backgroundImage: `linear-gradient(to right, ${night} ${at(rise - 1.4)}, ${gold} ${at(rise)}, ${day} ${at(rise + 2)}, ${day} ${at(set - 2)}, ${gold} ${at(set)}, ${night} ${at(set + 1.4)})`,
  }
}

/** Drags the sun across the sky; the button puts it back where it belongs. */
export function TimeOfDay({
  onPick,
}: {
  /** The visitor settled on an hour, or on their own clock again. */
  onPick?: (time: number | undefined) => void
}) {
  // To the quarter hour, so a ticking clock doesn't re-render every second.
  const hour = useGarden((state) => Math.round(state.hour() * 4) / 4, 12)
  const season = useGarden((state) => state.season(), "winter")
  const own = useGarden((state) => (state.time() === "now" ? 1 : 0), 1)
  return (
    <div className="flex items-center gap-3 pl-1">
      <Slider
        label="Time of day"
        value={hour}
        text={clockTime(hour)}
        min={0}
        max={24}
        step={0.25}
        track={skyBand(season)}
        onChange={(time) => garden.setTime(time)}
        onCommit={onPick}
      />
      <button
        type="button"
        disabled={own === 1}
        onClick={() => {
          garden.setTime("now")
          onPick?.(undefined)
        }}
        title={own ? undefined : "Back to your own clock"}
        className="h-11 w-24 shrink-0 cursor-pointer rounded-full text-sm font-semibold tabular-nums hover:bg-paper-sunk disabled:cursor-default disabled:hover:bg-transparent"
      >
        {own ? "Now" : clockTime(hour)}
      </button>
    </div>
  )
}

/** Adds wind to the garden's own weather. */
export function WindControl() {
  const wind = useGarden((state) => state.wind(), 0)
  return (
    <div className="flex items-center gap-4 pl-1">
      <Slider
        label="Wind"
        value={wind}
        text={`${Math.round(wind * 100)}%`}
        min={0}
        max={1}
        step={0.05}
        onChange={(value) => garden.setWind(value)}
      />
      <span className="w-24 shrink-0 text-center text-sm font-semibold">
        {wind < 0.05
          ? "Calm"
          : wind < 0.4
            ? "Breezy"
            : wind < 0.8
              ? "Windy"
              : "Hold on"}
      </span>
    </div>
  )
}

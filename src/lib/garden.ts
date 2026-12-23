import { useSyncExternalStore } from "react"

/**
 * The garden follows the calendar, the theme and the visitor's clock: the
 * season picks the weather and the length of the day, the theme picks day or
 * night, and the clock places the sun within that. The terminal, /garden/ and
 * the essay about it can override any of these for the visit. The stage that
 * draws the garden subscribes here.
 */
export const seasons = ["winter", "spring", "summer", "autumn"] as const
export type Season = (typeof seasons)[number]

export const moments = ["dawn", "day", "dusk", "night", "now"] as const
export type Moment = (typeof moments)[number]

/** A named moment, or an hour from 0 to 24. */
export type Time = Moment | number

/** The places in the garden, in the order the path runs, as in the menu. */
export const placeNames = [
  "island",
  "gravel",
  "basin",
  "koi",
  "veranda",
  "grove",
  "scarer",
  "mist",
  "bell",
] as const
export type PlaceName = (typeof placeNames)[number]

/** A view of the garden, as /garden/ keeps it in its address. */
export type GardenSearch = { at?: PlaceName; season?: Season; time?: number }
export function readGardenSearch(
  search: Record<string, unknown>
): GardenSearch {
  const { time } = search
  const at = placeNames.find((name) => name === search.at)
  const season = seasons.find((name) => name === search.season)
  return {
    ...(at && { at }),
    ...(season && { season }),
    ...(typeof time === "number" && time >= 0 && time <= 24 && { time }),
  }
}

export function seasonOn(date: Date): Season {
  const month = date.getMonth()
  if (month === 11 || month < 2) return "winter"
  if (month < 5) return "spring"
  if (month < 8) return "summer"
  return "autumn"
}

/** Sunrise and sunset in local hours, and the sun's height at noon in degrees. */
const daylight: Record<Season, { rise: number; set: number; noon: number }> = {
  winter: { rise: 7.1, set: 17.2, noon: 34 },
  spring: { rise: 6.1, set: 18.6, noon: 56 },
  summer: { rise: 5.3, set: 19.3, noon: 70 },
  autumn: { rise: 6.4, set: 17.9, noon: 46 },
}

/** When the sun is up in a season, in local hours. */
export const daylightIn = (season: Season) => daylight[season]

export type Sun = {
  /** Degrees above the horizon; negative after sunset. */
  elevation: number
  /** Through the day from sunrise (0) to sunset (1), or through the night. */
  progress: number
  up: boolean
}

export function sunAt(hour: number, season: Season): Sun {
  const { rise, set, noon } = daylight[season]
  if (hour >= rise && hour <= set) {
    const progress = (hour - rise) / (set - rise)
    return {
      elevation: noon * Math.sin(Math.PI * progress),
      progress,
      up: true,
    }
  }
  const night = 24 - (set - rise)
  const progress = ((((hour - set) % 24) + 24) % 24) / night
  return { elevation: -40 * Math.sin(Math.PI * progress), progress, up: false }
}

/** A temple bell is rung this many times to see the old year out. */
export const RINGS = 108

/** New Year's Eve from the evening, and New Year's Day. */
export function isNewYear(date: Date) {
  const [month, day] = [date.getMonth(), date.getDate()]
  return (
    (month === 11 && day === 31 && date.getHours() >= 17) ||
    (month === 0 && day === 1)
  )
}

const ringsKey = "garden-rings"
let chosenSeason: Season | null = null
let chosenTime: Time = "now"
let extraWind = 0
let rings: number | null = null
const listeners = new Set<() => void>()
let theme: MutationObserver | null = null
const notify = () => {
  for (const listener of listeners) listener()
}

export const garden = {
  season: (): Season => chosenSeason ?? seasonOn(new Date()),
  setSeason(season: Season | null) {
    chosenSeason = season
    notify()
  },
  time: (): Time => chosenTime,
  setTime(time: Time) {
    chosenTime = time
    notify()
  },
  /** Wind on top of the garden's own weather, from 0 to 1. */
  wind: () => extraWind,
  setWind(wind: number) {
    extraWind = wind
    notify()
  },
  /**
   * The hour the garden shows. The clock's own hour while it agrees with the
   * theme (daylight in light, dark in dark); otherwise a mid-morning or a
   * late night of the same season. A time the visitor picked wins.
   */
  hour(): number {
    if (typeof chosenTime === "number") return chosenTime
    const season = garden.season()
    const { rise, set } = daylight[season]
    const at: Record<Exclude<Moment, "now">, number> = {
      dawn: rise + 0.35,
      day: rise + (set - rise) * 0.38,
      dusk: set - 0.2,
      night: 23,
    }
    if (chosenTime !== "now") return at[chosenTime]
    const now = new Date()
    const clock =
      now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
    const dark = document.documentElement.classList.contains("dark")
    if (sunAt(clock, season).up === !dark) return clock
    return dark ? at.night : at.day
  },
  sun: (): Sun => sunAt(garden.hour(), garden.season()),
  /** How many times this visitor has rung the bell, kept across visits. */
  rings(): number {
    if (rings === null) {
      try {
        rings = Number(localStorage.getItem(ringsKey)) || 0
      } catch {
        rings = 0
      }
    }
    return rings
  },
  ring() {
    rings = garden.rings() + 1
    try {
      localStorage.setItem(ringsKey, String(rings))
    } catch {
      // Not remembered across visits, which is fine.
    }
    notify()
    return rings
  },
  /** Listeners also hear the theme change, since it moves the sun. */
  subscribe(listener: () => void) {
    if (listeners.size === 0) {
      theme = new MutationObserver(notify)
      theme.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      })
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) theme?.disconnect()
    }
  },
}

/** Reads one plain value of the garden's state and keeps up with it. */
export function useGarden<T extends string | number>(
  read: (state: typeof garden) => T,
  onServer: T
): T {
  return useSyncExternalStore(
    garden.subscribe,
    () => read(garden),
    () => onServer
  )
}

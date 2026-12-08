/**
 * The home page garden follows the calendar and the visitor's clock: the
 * season picks the weather and the length of the day, the hour places the
 * sun. The terminal's `season` and `time` commands can override either for
 * the visit; the scene subscribes here.
 */
export const seasons = ["winter", "spring", "summer", "autumn"] as const
export type Season = (typeof seasons)[number]

export const moments = ["dawn", "day", "dusk", "night", "now"] as const
export type Moment = (typeof moments)[number]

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

let chosenSeason: Season | null = null
let chosenMoment: Moment = "now"
const listeners = new Set<() => void>()
const notify = () => {
  for (const listener of listeners) listener()
}

export const garden = {
  season: (): Season => chosenSeason ?? seasonOn(new Date()),
  setSeason(season: Season) {
    chosenSeason = season
    notify()
  },
  moment: (): Moment => chosenMoment,
  setMoment(moment: Moment) {
    chosenMoment = moment
    notify()
  },
  /** Where the sun is now, or at the moment the terminal asked for. */
  sun(): Sun {
    const season = garden.season()
    const { rise, set } = daylight[season]
    const now = new Date()
    const hour = {
      dawn: rise + 0.35,
      day: rise + (set - rise) * 0.38,
      dusk: set - 0.2,
      night: 23,
      now: now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600,
    }[chosenMoment]
    return sunAt(hour, season)
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

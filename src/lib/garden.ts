/**
 * The home page garden follows the calendar. The terminal's `season`
 * command can override it for the visit; the scene subscribes here.
 */
export const seasons = ["winter", "spring", "summer", "autumn"] as const
export type Season = (typeof seasons)[number]

export function seasonOn(date: Date): Season {
  const month = date.getMonth()
  if (month === 11 || month < 2) return "winter"
  if (month < 5) return "spring"
  if (month < 8) return "summer"
  return "autumn"
}

let chosen: Season | null = null
const listeners = new Set<() => void>()

export const garden = {
  season: (): Season => chosen ?? seasonOn(new Date()),
  setSeason(season: Season) {
    chosen = season
    for (const listener of listeners) listener()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

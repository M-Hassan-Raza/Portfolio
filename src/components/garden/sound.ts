/*
 * What the garden sounds like, synthesised as it happens: no recordings, so
 * nothing downloads, and the deer-scarer knocks exactly when it lands.
 *
 * Off until the visitor asks for it, and remembered after that. Each scene
 * names a bed (running water, still water, leaves); wind follows the garden's
 * own wind; everything else is an event a scene plays.
 *
 * Plain Web Audio: a synthesis library would weigh more than the garden's
 * own code, for what comes to noise, filters and a few sines.
 */
import { useSyncExternalStore } from "react"
import type { Season } from "@/lib/garden"

/** How much of each a place has, from 0 to 1. */
export type Bed = {
  /** A thin stream running into a basin. */
  stream?: number
  /** Open water, lapping now and then. */
  pond?: number
  /** Leaves that rustle when it gusts. */
  leaves?: number
}

export type Sound =
  "knock" | "bell" | "drop" | "purr" | "puff" | "rake" | "snow" | "rustle"

const storageKey = "garden-sound"
const listeners = new Set<() => void>()
let wanted: boolean | null = null

function isWanted() {
  if (wanted === null) {
    try {
      wanted = localStorage.getItem(storageKey) === "on"
    } catch {
      wanted = false
    }
  }
  return wanted
}

/* ── The instrument ────────────────────────────────────────────────────── */

type Desk = ReturnType<typeof createDesk>
let desk: Desk | null = null

let bed: Bed = {}
let season: Season = "winter"
let night = 0
let speed = 0
let present = false
let paused = false

function createDesk() {
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0
  const limiter = context.createDynamicsCompressor()
  master.connect(limiter).connect(context.destination)

  // Pink-ish noise, the raw material of wind, water and leaves.
  const noise = context.createBuffer(
    1,
    context.sampleRate * 5,
    context.sampleRate
  )
  {
    const data = noise.getChannelData(0)
    let [a, b, c] = [0, 0, 0]
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1
      a = 0.997 * a + 0.029 * white
      b = 0.985 * b + 0.032 * white
      c = 0.95 * c + 0.048 * white
      data[i] = (a + b + c + white * 0.05) * 1.6
    }
  }

  // The open air: a long, soft tail that everything sends a little to.
  const air = context.createConvolver()
  {
    const length = context.sampleRate * 2.8
    const impulse = context.createBuffer(2, length, context.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel)
      for (let i = 0; i < length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.4
    }
    air.buffer = impulse
  }
  const send = context.createGain()
  send.gain.value = 0.22
  send.connect(air).connect(master)

  /** A noise source running for ever through a filter; returns its gain. */
  const loop = (type: BiquadFilterType, frequency: number, q: number) => {
    const source = context.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    const gain = context.createGain()
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(master)
    source.start(0, Math.random() * 5)
    return { gain: gain.gain, frequency: filter.frequency }
  }
  const wind = loop("lowpass", 320, 0.4)
  const leaves = loop("bandpass", 4200, 0.5)
  const stream = loop("bandpass", 1500, 0.7)

  const now = () => context.currentTime
  const ease = (param: AudioParam, value: number, seconds = 0.4) =>
    param.setTargetAtTime(value, now(), seconds)

  /** One sine that starts at `level` and dies away over `seconds`. */
  const tone = (options: {
    frequency: number
    to?: number
    level: number
    seconds: number
    delay?: number
    attack?: number
    wet?: number
  }) => {
    const { frequency, to, level, seconds, delay = 0, attack = 0.003 } = options
    const at = now() + delay
    const osc = context.createOscillator()
    osc.frequency.setValueAtTime(frequency, at)
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + seconds)
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    osc.connect(gain)
    gain.connect(master)
    if (options.wet !== 0) gain.connect(send)
    osc.start(at)
    osc.stop(at + seconds + 0.05)
  }

  /** A short breath of filtered noise. */
  const burst = (options: {
    type: BiquadFilterType
    frequency: number
    q?: number
    level: number
    seconds: number
    attack?: number
  }) => {
    const { type, frequency, q = 1, level, seconds, attack = 0.002 } = options
    const at = now()
    const source = context.createBufferSource()
    source.buffer = noise
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    source.connect(filter).connect(gain)
    gain.connect(master)
    gain.connect(send)
    source.start(at, Math.random() * 4)
    source.stop(at + seconds + 0.05)
  }

  /** A bubble: what most of the sound of water is made of. */
  const bubble = (level: number, low = 420, high = 1500) => {
    const frequency = low + Math.random() ** 1.6 * (high - low)
    tone({
      frequency,
      to: frequency * (1.25 + Math.random() * 0.5),
      level: level * (0.4 + 0.6 * Math.random()),
      seconds: 0.03 + (60 / frequency) * 0.6,
    })
  }

  const play: Record<Sound, (strength: number) => void> = {
    // Hollow bamboo on stone: a click, then the tube's two resonances.
    knock(k) {
      burst({
        type: "bandpass",
        frequency: 1900,
        q: 2,
        level: 0.5 * k,
        seconds: 0.03,
      })
      tone({ frequency: 392, to: 372, level: 0.42 * k, seconds: 0.2 })
      tone({ frequency: 1010, to: 980, level: 0.16 * k, seconds: 0.09 })
      tone({ frequency: 128, to: 96, level: 0.22 * k, seconds: 0.12 })
    },
    // A temple bell: a hum that beats against itself, and partials that go
    // one by one, the highest first.
    bell(k) {
      burst({
        type: "lowpass",
        frequency: 420,
        level: 0.8 * k,
        seconds: 0.14,
      })
      const f = 98
      for (const [ratio, level, seconds] of [
        [1, 0.34, 17],
        [1.006, 0.24, 17],
        [2.02, 0.2, 10],
        [2.74, 0.15, 7],
        [3.56, 0.09, 4.5],
        [4.94, 0.06, 2.6],
        [6.71, 0.04, 1.3],
        [9.3, 0.025, 0.5],
      ] as const)
        tone({
          frequency: f * ratio,
          level: level * k,
          seconds: seconds * (0.5 + 0.5 * k),
          attack: 0.008,
        })
    },
    drop(k) {
      bubble(0.1 * k, 380, 900)
      if (k > 0.5) bubble(0.06 * k, 700, 1400)
    },
    // In and out, slowly, over a flutter of twenty-five beats a second.
    purr() {
      const at = now()
      const source = context.createBufferSource()
      source.buffer = noise
      source.loop = true
      const filter = context.createBiquadFilter()
      filter.type = "lowpass"
      filter.frequency.value = 190
      const flutter = context.createGain()
      flutter.gain.value = 0.5
      const lfo = context.createOscillator()
      lfo.type = "sawtooth"
      lfo.frequency.value = 25
      const depth = context.createGain()
      depth.gain.value = 0.5
      lfo.connect(depth).connect(flutter.gain)
      const breath = context.createGain()
      breath.gain.setValueAtTime(0.0001, at)
      for (let i = 0; i < 3; i++) {
        breath.gain.linearRampToValueAtTime(0.9, at + i * 2.1 + 0.5)
        breath.gain.linearRampToValueAtTime(0.35, at + i * 2.1 + 1.1)
        breath.gain.linearRampToValueAtTime(0.7, at + i * 2.1 + 1.6)
        breath.gain.linearRampToValueAtTime(0.1, at + i * 2.1 + 2.1)
      }
      source.connect(filter).connect(flutter).connect(breath).connect(master)
      for (const node of [source, lfo]) {
        node.start(at)
        node.stop(at + 6.4)
      }
    },
    puff: (k) =>
      burst({
        type: "bandpass",
        frequency: 900,
        q: 0.6,
        level: 0.12 * k,
        seconds: 0.22,
        attack: 0.03,
      }),
    rake: (k) =>
      burst({
        type: "bandpass",
        frequency: 2600 + Math.random() * 900,
        q: 0.8,
        level: 0.05 * k,
        seconds: 0.16,
        attack: 0.04,
      }),
    snow: (k) =>
      burst({
        type: "lowpass",
        frequency: 380,
        level: 0.3 * k,
        seconds: 0.25,
        attack: 0.02,
      }),
    rustle: (k) =>
      burst({
        type: "bandpass",
        frequency: 3600,
        q: 0.5,
        level: 0.16 * k,
        seconds: 0.7,
        attack: 0.12,
      }),
  }

  /* Small things that come and go by chance, a tenth of a second at a time. */
  const timer = setInterval(() => {
    if (!present || paused || context.state !== "running") return
    const flow = bed.stream ?? 0
    for (let i = 0; i < 3; i++)
      if (Math.random() < flow * 0.75) bubble(0.035 * flow)
    if (Math.random() < (bed.pond ?? 0) * 0.05) bubble(0.03, 260, 520)
    // Crickets, on warm nights.
    if (season === "summer" && night > 0.6 && Math.random() < 0.09) {
      const frequency = 4300 + Math.random() * 500
      for (let i = 0; i < 4; i++)
        tone({ frequency, level: 0.008, seconds: 0.035, delay: i * 0.05 })
    }
  }, 100)

  return {
    play,
    /** Moves every level towards where the garden now is. */
    mix() {
      const on = isWanted() && present && !paused
      ease(master.gain, on ? 0.85 : 0, on ? 0.8 : 0.25)
      const gusty = Math.max(0, speed - 0.35)
      ease(wind.gain, 0.05 + 0.11 * speed)
      ease(wind.frequency, 260 + 420 * speed)
      const dry = season === "winter" ? 0.35 : 1
      ease(leaves.gain, (bed.leaves ?? 0) * dry * 0.2 * Math.min(gusty, 1.6))
      ease(stream.gain, (bed.stream ?? 0) * 0.02)
    },
    async wake() {
      if (context.state !== "running") await context.resume()
    },
    close() {
      clearInterval(timer)
      void context.close()
    },
  }
}

/* A browser only lets a page make sound after a tap or a key. */
function wake() {
  desk ??= createDesk()
  void desk.wake()
  desk.mix()
}
const gestures = ["pointerdown", "keydown"] as const
let armed = false
function arm() {
  if (armed || desk || !isWanted()) return
  armed = true
  const go = () => {
    for (const type of gestures) window.removeEventListener(type, go)
    armed = false
    if (isWanted()) wake()
  }
  for (const type of gestures) window.addEventListener(type, go)
}

export const sound = {
  isOn: isWanted,
  /** Call from a click or a key press, or the browser stays silent. */
  toggle(on = !isWanted()) {
    wanted = on
    try {
      localStorage.setItem(storageKey, on ? "on" : "off")
    } catch {
      // Not remembered across visits, which is fine.
    }
    if (on) wake()
    else desk?.mix()
    for (const listener of listeners) listener()
  },
  play(kind: Sound, strength: number) {
    if (!desk || !isWanted() || !present || paused || strength < 0.02) return
    desk.play[kind](Math.min(strength, 1))
  },
  /** The garden has arrived somewhere. */
  enter(next: Bed, at: Season) {
    bed = next
    season = at
    present = true
    arm()
    desk?.mix()
  },
  /** No garden in sight. */
  leave() {
    present = false
    desk?.mix()
  },
  pause(on: boolean) {
    paused = on
    desk?.mix()
  },
  daylight(amount: number) {
    night = amount
  },
  /** The wind's speed now; called every frame, so it only mixes on a change. */
  wind(now: number) {
    if (Math.abs(now - speed) < 0.03) return
    speed = now
    desk?.mix()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

export function useSound() {
  return useSyncExternalStore(sound.subscribe, isWanted, () => false)
}

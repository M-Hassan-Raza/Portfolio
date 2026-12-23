/*
 * The stage every garden scene stands on. There is one for the whole visit:
 * one renderer, one camera, one sky, one wind and one clock. A page opens a
 * window onto it, and the stage moves its canvas there. When the scene in the
 * new window differs, the stage walks over: mist closes, the next garden is
 * built behind it, and the camera arrives from the side it came from.
 *
 * A scene (a Spot, registered in spots.ts) brings only what stands in the
 * garden: it builds its things, moves them each step, recolours them for the
 * season and the light, and answers the pointer.
 *
 * The sky follows the calendar, the theme and the visitor's clock
 * (src/lib/garden.ts). When the hour moves, the clock runs forward to it
 * instead of cutting: going dark plays a dusk.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { garden, placeNames, sunAt } from "@/lib/garden"
import { prefersStillness, subscribePreferences } from "@/lib/preferences"
import type { EggId } from "@/lib/quirks"
import type { Materials } from "./kit"
import { FOG_FAR, FOG_NEAR, V, readMaterials } from "./kit"
import type { Daylight } from "./sky"
import { createSky, readDaylight } from "./sky"
import { breathe, inSlices, lull } from "./slices"
import type { Bed, Sound } from "./sound"
import { sound } from "./sound"
import type { SceneChoice } from "./spots"
import { isLight, loadScene } from "./spots"
import type { WindUniforms } from "./tree"
import { VEIL_LAYER, createVeil } from "./veil"
import type { Air } from "./weather"

/** How long the clock takes to run to a new hour. */
const TRAVEL_SECONDS = 4.2
/** How long the stage outlives the last window, in ms. */
const LINGER = 60_000

/**
 * A time-lapse from one hour to another that lingers where the sky changes:
 * hours with the sun near the horizon count for far more than broad daylight
 * or deep night, so sunset, dusk and the moonrise get most of the journey.
 * Returns the hour at `t`, from 0 to 1 of the way.
 */
function timelapse(from: number, span: number, season: Season) {
  const steps = 96
  const weights = Array.from({ length: steps }, (_, i) => {
    const { elevation } = sunAt(
      (from + (span * (i + 0.5)) / steps) % 24,
      season
    )
    return 0.12 + Math.exp(-((elevation / 11) ** 2))
  })
  const total = weights.reduce((sum, w) => sum + w, 0)
  return (t: number) => {
    let left = t * total
    for (let i = 0; i < steps; i++) {
      const w = weights[i] ?? 0
      if (left <= w) return (from + (span * (i + left / w)) / steps) % 24
      left -= w
    }
    return (from + span) % 24
  }
}

/** What a scene gets to build with. */
export type Stage = {
  /** Puts things in the garden; the stage frees them when the scene goes. */
  add: (...objects: THREE.Object3D[]) => void
  low: boolean
  rand: () => number
  materials: Materials
  /** The shared wind, for vertex shaders. */
  wind: WindUniforms
  /** The shared wind and the cursor's push, for things moved on the CPU. */
  air: Air
  /** A sudden gust that also shakes whatever sways, as when a tree is shaken. */
  shake: (strength: number) => void
  /** How hard it is gusting now, beyond the breeze: 0 when calm, about 1 at most. */
  gust: () => number
  /** Seconds since the visitor last moved over the scene. */
  stillness: () => number
  /** Something makes a sound, if the visitor asked for sound. */
  hear: (sound: Sound, strength?: number) => void
  /** The visitor found a secret. */
  found: (id: EggId) => void
}

/** Where the camera stands and what it keeps in frame. */
export type View = {
  /** The point the camera looks at. */
  look: THREE.Vector3
  /** How far the camera looks down, in degrees; negative looks up. */
  pitch: number
  /** Half the width that must stay in view, whatever the shape of the screen. */
  fit: number
  /** The closest the camera comes. */
  near: number
  /** The farthest it backs off to fit a narrow screen; past it, the sides crop. */
  far: number
  /** Where the cursor pushes the air. */
  focus: THREE.Vector3
  /** The area the sun's shadows cover, around a centre. */
  shade: { center: THREE.Vector3; size: number }
  /** Where the mist starts and is total, for a scene closer in than the usual. */
  fog?: { near: number; far: number }
}

export type Spot = {
  view: View
  /** What the place sounds like when nothing happens. */
  bed?: Bed
  /** Called when the season changes, and once at the start. */
  season: (season: Season, light: Daylight) => void
  /** Called whenever the light changes. */
  daylight: (light: Daylight) => void
  /** Advance by dt seconds. While warming up, skip what already starts settled. */
  step: (dt: number, time: number, warming: boolean) => void
  resize?: (size: {
    height: number
    halfFov: number
    pixels: THREE.Vector2
  }) => void
  /**
   * The pointer is over the scene: true when what's under it can be clicked,
   * or a name when it has one worth showing.
   */
  hover?: (ray: THREE.Ray, time: number) => boolean | string
  tap?: (ray: THREE.Ray) => void
  dispose: () => void
}

/** Builds a scene, yielding wherever the page may take a breath. */
export type Build = Generator<void, Spot>

/** A place on the page the garden can be seen through. */
export type GardenWindow = {
  host: HTMLElement
  scene: SceneChoice
  found: (id: EggId) => void
  /** Pixels at the foot of it that something else covers. */
  covered: number
}

type Built = {
  spot: Spot
  group: THREE.Group
  /** The season it is dressed for. */
  season: Season
}

type Engine = {
  open: (window: GardenWindow) => () => void
  picture: () => Promise<Blob | null>
  dispose: () => void
}

let engine: Engine | null = null
let unused: ReturnType<typeof setTimeout> | undefined

/** Opens a window onto the garden; the returned function closes it. */
export function openWindow(window: GardenWindow) {
  clearTimeout(unused)
  engine ??= createEngine()
  const close = engine?.open(window)
  return () => {
    close?.()
    clearTimeout(unused)
    unused = setTimeout(() => {
      engine?.dispose()
      engine = null
    }, LINGER)
  }
}

/** A picture of what the garden shows now. */
export function takePicture() {
  return engine?.picture() ?? Promise.resolve(null)
}

function createEngine(): Engine | null {
  const root = document.documentElement
  const low = root.dataset.perf === "low"
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !low,
      powerPreference: low ? "low-power" : "high-performance",
    })
  } catch {
    return null
  }
  let ratio = Math.min(window.devicePixelRatio, low ? 1 : 2)
  // Asking for a shader's log waits for it to finish compiling.
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = !low
  renderer.shadowMap.type = THREE.PCFShadowMap
  // Shadows move slowly: every other frame is plenty (see `frame`).
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const canvas = renderer.domElement
  canvas.className = "garden-canvas"

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400)
  camera.layers.enable(VEIL_LAYER)
  const daylightAt = readDaylight()
  let season = garden.season()
  let hour = garden.hour()
  let travel: { at: (t: number) => number; t: number; to: number } | null = null
  /** An hour the visitor is dragging the sun to; the sky keeps close behind. */
  let chase: number | null = null
  let light: Daylight = daylightAt(sunAt(hour, season))
  const showHour = () => {
    light = daylightAt(sunAt(hour, season))
  }

  /* The sky, and the garden lit by it. */
  const sky = createSky({ low })
  scene.add(sky.group)
  const fog = new THREE.Fog(0xffffff, FOG_NEAR, FOG_FAR)
  scene.fog = fog
  const veil = createVeil()
  scene.add(veil.mesh)
  const pmrem = new THREE.PMREMGenerator(renderer)
  let environment: THREE.WebGLRenderTarget | null = null
  let environmentAt = Infinity
  const relight = () => {
    environment?.dispose()
    environment = pmrem.fromScene(sky.environment, 0.02, 0.1, 400)
    scene.environment = environment.texture
    environmentAt = light.elevation
  }
  const sun = new THREE.DirectionalLight(0xffffff, 2)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.025
  sun.shadow.radius = 5
  scene.add(sun, sun.target)

  /* Wind: a breeze that wanders, gusts that come and go, and the cursor. */
  let time = 0
  const wind: WindUniforms = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2() },
    uShake: { value: 0 },
  }
  const windDir = new V(1, 0, -0.25).normalize()
  const gusts = random(1987)
  let gust = 0
  let gustTarget = 0
  let nextGust = 6
  let impulse = 0
  /** The visitor's own wind, eased towards what they asked for. */
  let extra = garden.wind()
  const breeze = () =>
    0.32 +
    0.14 * Math.sin(time * 0.13) +
    0.08 * Math.sin(time * 0.37 + 1.3) +
    extra * (1.7 + 0.5 * Math.sin(time * 0.9))
  const air: Air = {
    wind: (y, out) => {
      const speed = (breeze() + gust + impulse) * (0.75 + 0.08 * y)
      const turn = 0.25 * Math.sin(time * 0.05)
      return out
        .set(
          windDir.x * Math.cos(turn) - windDir.z * Math.sin(turn),
          0,
          windDir.x * Math.sin(turn) + windDir.z * Math.cos(turn)
        )
        .multiplyScalar(speed)
    },
    push: { point: new V(), velocity: new V(), active: false },
  }
  let movedAt = 0
  const materials = readMaterials()

  /* ── Windows ─────────────────────────────────────────────────────────── */

  const windows = new Map<HTMLElement, GardenWindow>()
  /** The window the canvas is in. */
  let current: GardenWindow | null = null
  /** The scene on show, once it is built. */
  let shown: Built | null = null
  /** The scene last walked to, for choosing the way to the next. */
  let place: SceneChoice["name"] | null = null
  let visible = false
  let running = false
  let disposed = false

  /*
   * Scenes already built, most recent last, so going back is instant. With a
   * mouse and a capable machine there's room for the menu's worth of them,
   * and the ones not seen yet are built ahead of time (see `prepare`).
   */
  const built = new Map<string, Built>()
  const roomy = !low && window.matchMedia("(hover: hover)").matches
  const KEEP = low ? 1 : roomy ? 7 : 3
  const keyOf = (choice: SceneChoice) => JSON.stringify(choice)
  const demolish = ({ spot, group }: Built) => {
    spot.dispose()
    freeAll(group)
  }

  /** Builds a scene in slices, dresses it, settles it and compiles it. */
  async function build(
    choice: SceneChoice,
    alive: () => boolean,
    pause = breathe
  ): Promise<Built | null> {
    const key = keyOf(choice)
    const ready = built.get(key)
    if (ready) {
      built.delete(key)
      built.set(key, ready)
      return ready
    }
    const create = await loadScene(choice)
    if (!alive()) return null
    const group = new THREE.Group()
    const spot = await inSlices(
      create({
        add: (...objects) => void group.add(...objects),
        low,
        rand: random(1987),
        materials,
        wind,
        air,
        shake(strength) {
          wind.uShake.value = 1
          impulse = strength
        },
        gust: () => gust + extra * 1.6,
        stillness: () => time - movedAt,
        hear: (kind, strength = 1) => sound.play(kind, strength),
        found: (id) => current?.found(id),
      }),
      alive,
      pause
    )
    if (!spot) {
      freeAll(group)
      return null
    }
    const made: Built = { spot, group, season }
    built.set(key, made)
    for (const [old, other] of built) {
      if (built.size <= KEEP) break
      if (other === made || other === shown) continue
      built.delete(old)
      demolish(other)
    }
    await dress(made, alive, pause)
    return made
  }

  /** Puts a scene in the season's clothes and lets its leaves settle. */
  async function dress(made: Built, alive: () => boolean, pause = breathe) {
    made.season = season
    made.spot.season(season, light)
    await inSlices(settle(made.spot), alive, pause)
  }

  // Start mid-scene: leaves already on the ground, ripples already spreading.
  // The clock everything shares is lent to the warm-up and handed back.
  function* settle(spot: Spot): Generator<void, void> {
    const steps = 40 * 30
    for (let i = 0; i < steps; i++) {
      const now = wind.uTime.value
      const then = time - (steps - i) / 30
      wind.uTime.value = then
      spot.step(1 / 30, then, true)
      wind.uTime.value = now
      yield
    }
  }

  /**
   * Compiles every shader off the main thread where the driver allows. The
   * scene must not be on stage yet: drawing it would wait for them. Water
   * that mirrors the garden draws it again into a texture, with shaders of
   * its own; those compile here too, or the first frame would stop for them.
   */
  async function compile(made: Built) {
    await renderer.compileAsync(made.group, camera, scene)
    const mirror = made.group.getObjectByProperty("isReflector", true) as
      | (THREE.Object3D & { getRenderTarget: () => THREE.WebGLRenderTarget })
      | undefined
    if (!mirror || disposed) return
    renderer.setRenderTarget(mirror.getRenderTarget())
    const compiled = renderer.compileAsync(made.group, camera, scene)
    renderer.setRenderTarget(null)
    await compiled
  }

  /**
   * Builds the menu's other gardens while nothing else is happening, nearest
   * along the path first, so the mist never has to wait for them. Those that
   * come with a model wait to be asked for: that's megabytes.
   */
  async function prepare(alive: () => boolean) {
    await new Promise((resume) => setTimeout(resume, 1200))
    const here = placeNames.findIndex((name) => name === place)
    const menu = (["island", "gravel", "basin", "veranda", "grove"] as const)
      .filter(isLight)
      .map((name) => ({ name, far: Math.abs(placeNames.indexOf(name) - here) }))
      .sort((a, b) => a.far - b.far)
    for (const { name } of menu) {
      await lull()
      if (!alive()) return
      if (built.has(keyOf({ name }))) continue
      const made = await build({ name }, alive, lull)
      if (!made || !alive()) return
      await compile(made)
    }
  }

  const aimSun = (view: View) => {
    Object.assign(fog, view.fog ?? { near: FOG_NEAR, far: FOG_FAR })
    sun.target.position.copy(view.shade.center)
    Object.assign(sun.shadow.camera, {
      left: -view.shade.size,
      right: view.shade.size,
      top: view.shade.size,
      bottom: -view.shade.size,
      near: 2,
      far: 40,
    })
    sun.shadow.camera.updateProjectionMatrix()
  }

  /** Swaps the scene behind the mist for this one. */
  const present = (made: Built | null) => {
    if (shown === made) return
    if (shown) scene.remove(shown.group)
    shown = made
    if (!made) return
    scene.add(made.group)
    aimSun(made.spot.view)
    applyDaylight(0)
    resize()
  }

  /* Walking: a token per walk, so a newer one calls off the older. */
  let walk = 0
  /** Which way the camera drifts while the mist closes; 0 when it isn't. */
  let leaving = 0
  /** `within`: the window stays where it is, so the mist must close in view. */
  async function goTo(choice: SceneChoice, within = false) {
    const mine = ++walk
    const alive = () => !disposed && mine === walk
    const from = place ? placeNames.indexOf(place) : -1
    const direction =
      from < 0 ? 0 : Math.sign(placeNames.indexOf(choice.name) - from)
    place = choice.name
    const ready = built.get(keyOf(choice))
    if (ready && ready === shown && ready.season === season && !veil.closed())
      return
    if (within && shown && shown !== ready && running) {
      leaving = direction
      veil.gather()
      // Fetch and build the next one while the mist closes over this one.
      void loadScene(choice)
      while (alive() && !veil.closed()) await nextFrame()
      if (!alive()) return
    }
    leaving = 0
    veil.shut(direction)
    away.set(direction, 1)
    // Nothing of the last garden shows through, so it can go at once. The
    // sky stays: it is the same sky.
    if (ready !== shown) present(null)
    setRunning()
    if (!running) render()
    // The first garden of a visit fades up once it is there; after that the
    // mist itself is on show between gardens.
    if (from >= 0) canvas.dataset.shown = ""
    const made = await build(choice, alive)
    if (!made || !alive()) return
    if (made.season !== season) await dress(made, alive)
    if (!alive()) return
    await compile(made)
    if (!alive()) return
    present(made)
    // The first frame uploads everything to the GPU; the mist hides the wait.
    renderer.shadowMap.needsUpdate = true
    render()
    await breathe()
    if (!alive()) return
    canvas.dataset.shown = ""
    sound.enter(made.spot.bed ?? {}, season)
    if (stillness()) {
      veil.clear()
      veil.step(0, time)
      away.set(0, 0)
      placeCamera()
      render()
    } else veil.part()
    if (roomy) void prepare(alive)
  }

  /** A new season, changed behind the mist. */
  async function turnSeason() {
    if (!current || !shown) return
    if (!running) return goTo(current.scene)
    const mine = ++walk
    const alive = () => !disposed && mine === walk
    veil.gather()
    while (alive() && !veil.closed()) await nextFrame()
    if (!alive()) return
    const made = shown
    present(null)
    await dress(made, alive)
    if (!alive()) return
    await compile(made)
    if (!alive()) return
    present(made)
    sound.enter(made.spot.bed ?? {}, season)
    veil.part()
  }

  /** A still of the last frame, left in a window the garden moves away from. */
  const leaveStill = (host: HTMLElement) => {
    if (!canvas.width || !shown) return
    render()
    const still = document.createElement("canvas")
    still.width = canvas.width
    still.height = canvas.height
    still.className = "garden-canvas garden-still"
    still.dataset.shown = ""
    still.getContext("2d")?.drawImage(canvas, 0, 0)
    host.append(still)
  }

  /** Moves the canvas into this window. */
  let lastHost: HTMLElement | null = null
  const occupy = (next: GardenWindow | null) => {
    if (current === next) return
    const within = next !== null && next.host === lastHost
    if (next) lastHost = next.host
    if (current && windows.has(current.host)) leaveStill(current.host)
    if (scope) delete scope.dataset.sky
    current = next
    scope = next?.host.closest<HTMLElement>("[data-sky-scope]") ?? null
    air.push.active = hasPointer = false
    tip.hidden = true
    if (!next) {
      canvas.remove()
      sound.leave()
      setRunning()
      return
    }
    next.host.prepend(canvas)
    next.host.append(tip)
    visible = true
    resize()
    markSky()
    void goTo(next.scene, within).then(() => {
      if (current !== next) return
      for (const still of next.host.querySelectorAll(".garden-still"))
        still.remove()
    })
  }

  // With several windows on a page, the garden is in the one most in view.
  const area = new Map<HTMLElement, number>()
  const intersection = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRect: r } of entries) {
        const host = target as HTMLElement
        area.set(host, r.width * r.height)
        // Windows out of sight take no part in page transitions.
        host.toggleAttribute("data-in-view", r.height > 0)
      }
      let best = current
      let most = current ? (area.get(current.host) ?? 0) * 1.25 : 0
      for (const [host, window] of windows) {
        const seen = area.get(host) ?? 0
        if (seen > most) [best, most] = [window, seen]
      }
      visible = most > 0
      if (best !== current) occupy(best)
      setRunning()
    },
    { threshold: [0, 0.25, 0.5, 0.75, 1] }
  )

  /* ── Light ───────────────────────────────────────────────────────────── */

  let scope: HTMLElement | null = null
  const markSky = () => {
    if (scope) scope.dataset.sky = light.elevation < -3 ? "night" : "day"
  }
  /** Re-renders the sky's reflections once the sun has moved `relightStep` degrees. */
  const applyDaylight = (relightStep = 0.75) => {
    sky.apply(light, season)
    veil.daylight(light)
    fog.color.copy(light.horizon)
    scene.environmentIntensity = light.environment
    sun.color.copy(light.light)
    sun.intensity = light.lightIntensity
    sun.position.copy(sun.target.position).addScaledVector(light.lightDir, 18)
    shown?.spot.daylight(light)
    if (Math.abs(light.elevation - environmentAt) > relightStep) relight()
    sound.daylight(light.night)
    markSky()
  }

  /* ── The pointer: the scene decides what it touches; the stage moves the air ── */

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const plane = new THREE.Plane()
  const hit = new V()
  const lastPush = new V()
  let hasPointer = false
  const tip = document.createElement("div")
  tip.className = "garden-tip"
  tip.hidden = true
  const aim = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    raycaster.setFromCamera(pointer, camera)
    tip.style.translate = `${event.clientX - rect.left}px ${event.clientY - rect.top}px`
  }
  const onMove = (event: PointerEvent) => {
    movedAt = time
    if (!shown || veil.closed()) return
    aim(event)
    plane.setFromNormalAndCoplanarPoint(
      camera.getWorldDirection(hit).negate(),
      shown.spot.view.focus
    )
    if (raycaster.ray.intersectPlane(plane, hit)) {
      if (hasPointer)
        air.push.velocity
          .subVectors(hit, lastPush)
          .multiplyScalar(30)
          .clampLength(0, 4)
      air.push.point.copy(hit)
      lastPush.copy(hit)
      air.push.active = hasPointer
      hasPointer = true
    }
    const under = shown.spot.hover?.(raycaster.ray, time) ?? false
    canvas.style.cursor = under ? "pointer" : ""
    tip.hidden = typeof under !== "string"
    if (typeof under === "string") tip.textContent = under
  }
  const onLeave = () => {
    air.push.active = false
    hasPointer = false
    tip.hidden = true
  }
  const onTap = (event: PointerEvent) => {
    movedAt = time
    if (!shown || veil.closed()) return
    aim(event)
    shown.spot.tap?.(raycaster.ray)
    if (!running) render()
  }

  /* ── Framing: what the scene asks for fits, whatever the screen's shape ── */

  let distance = 10
  const pixels = new THREE.Vector2()
  const resize = () => {
    const width = current?.host.clientWidth ?? 0
    const height = current?.host.clientHeight ?? 0
    if (!width || !height) return
    if (
      pixels.x !== Math.floor(width * ratio) ||
      pixels.y !== Math.floor(height * ratio)
    ) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
      pixels.set(Math.floor(width * ratio), Math.floor(height * ratio))
    }
    camera.aspect = width / height
    // Centre the scene in what can be seen of it.
    camera.setViewOffset(
      width,
      height,
      0,
      (current?.covered ?? 0) / 2,
      width,
      height
    )
    veil.resize(camera.aspect)
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
    if (shown) {
      const { fit, near, far } = shown.spot.view
      distance = THREE.MathUtils.clamp(
        fit / (Math.tan(halfFov) * camera.aspect),
        near,
        far
      )
      shown.spot.resize?.({ height: pixels.y, halfFov, pixels })
    }
    camera.updateProjectionMatrix()
    placeCamera()
  }
  const parallax = new THREE.Vector2()
  const rest = new THREE.Vector2()
  /** How far the camera still is from where it's walking to: sideways, and back. */
  const away = new THREE.Vector2(0, 0)
  const placeCamera = () => {
    if (!shown) return
    const { view } = shown.spot
    const roam = stillness() ? 0 : 1
    const reach = view.fit * 0.34
    parallax.lerp(hasPointer ? pointer : rest, 0.03)
    camera.position.set(
      view.look.x +
        Math.sin(time * 0.045) * 0.5 * roam +
        parallax.x * 0.5 -
        away.x * reach,
      view.look.y +
        distance * Math.tan(THREE.MathUtils.degToRad(view.pitch)) +
        Math.sin(time * 0.07) * 0.06 * roam +
        parallax.y * 0.2 +
        away.y * view.fit * 0.05,
      view.look.z + distance * (1 + 0.16 * away.y)
    )
    camera.lookAt(hit.copy(view.look).setX(view.look.x - away.x * reach * 0.35))
  }

  /* ── The loop ────────────────────────────────────────────────────────── */

  const sample = new V()
  const step = (dt: number) => {
    time += dt
    wind.uTime.value = time
    // Gusts arrive every so often, rise over a couple of seconds, then ebb.
    if (time > nextGust) {
      gustTarget = 0.5 + gusts() * 0.7
      nextGust = time + 9 + gusts() * 14
    }
    if (gustTarget > 0 && gust > gustTarget * 0.95) gustTarget = 0
    gust +=
      ((gustTarget || 0) - gust) *
      (1 - Math.exp(-(gustTarget ? 1.1 : 0.45) * dt))
    extra += (garden.wind() - extra) * (1 - Math.exp(-1.6 * dt))
    impulse *= Math.exp(-1.2 * dt)
    wind.uShake.value *= Math.exp(-1.8 * dt)
    const w = air.wind(3, sample)
    wind.uWind.value.set(w.x, w.z).multiplyScalar(0.075)
    air.push.velocity.multiplyScalar(Math.exp((air.push.active ? -6 : -4) * dt))
    sound.wind(breeze() + gust + impulse)
    shown?.spot.step(dt, time, false)
    sky.update(dt, time)
    veil.step(dt, time)
    // Arrivals start as the mist parts, and ease in like a walk ending.
    if (leaving) away.x -= leaving * dt * 0.9
    else if (!veil.closed()) away.multiplyScalar(Math.exp(-1.5 * dt))
    placeCamera()
  }
  const render = () => renderer.render(scene, camera)

  // Keep up with the clock, and give up some sharpness if frames run slow.
  let last = 0
  let slow = 0
  let frames = 0
  let clock = 0
  let odd = false
  const frame = (now: number) => {
    const elapsed = last ? (now - last) / 1000 : 1 / 60
    const dt = Math.min(elapsed, 1 / 20)
    last = now
    step(dt)
    clock += dt
    if (travel) {
      travel.t = Math.min(1, travel.t + dt / TRAVEL_SECONDS)
      const t = travel.t
      hour = travel.at((1 - Math.cos(Math.PI * t)) / 2)
      if (t === 1) travel = null
      showHour()
      // Reflections are costly to redo, so mid-journey they wait for a few
      // degrees of sun: small enough that the garden's light never jumps.
      applyDaylight(travel ? 2.5 : 0)
    } else if (chase !== null) {
      const left = ((((chase - hour) % 24) + 36) % 24) - 12
      const done = Math.abs(left) < 0.02
      hour = done ? chase : (hour + left * (1 - Math.exp(-7 * dt)) + 24) % 24
      if (done) chase = null
      showHour()
      applyDaylight(done ? 0 : 2.5)
    } else if (clock > 20) {
      clock = 0
      hour = garden.hour()
      showHour()
      applyDaylight()
    }
    // Building hogs the odd frame; only judge the machine once it's done.
    if (!veil.closed()) {
      frames++
      if (elapsed > 1 / 40) slow++
      if (frames === 120) {
        if (slow > 60 && ratio > 1) {
          ratio = Math.max(1, ratio - 0.25)
          resize()
        }
        frames = slow = 0
      }
    }
    odd = !odd
    if (odd) renderer.shadowMap.needsUpdate = true
    render()
    for (const resume of waiting.splice(0)) resume()
  }
  const waiting: (() => void)[] = []
  const nextFrame = () =>
    new Promise<void>((resume) =>
      running ? waiting.push(resume) : setTimeout(resume, 16)
    )
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
  const stillness = () => prefersStillness()
  const setRunning = () => {
    const on =
      !disposed &&
      current !== null &&
      visible &&
      !stillness() &&
      document.visibilityState === "visible"
    if (on === running) return
    running = on
    last = 0
    sound.pause(!on)
    renderer.setAnimationLoop(on ? frame : null)
    if (!on) for (const resume of waiting.splice(0)) resume()
  }

  /* ── Listening ───────────────────────────────────────────────────────── */

  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerleave", onLeave)
  canvas.addEventListener("pointerup", onTap)
  const resizeObserver = new ResizeObserver(() => {
    resize()
    if (current && !running) render()
  })
  const onVisibility = () => setRunning()
  const onStillness = () => {
    if (stillness()) {
      veil.clear()
      veil.step(0, time)
      away.set(0, 0)
    }
    setRunning()
    if (current && !running) render()
  }
  document.addEventListener("visibilitychange", onVisibility)
  reducedQuery.addEventListener("change", onStillness)
  const unsubscribePreferences = subscribePreferences(onStillness)
  const unsubscribe = garden.subscribe(() => {
    const next = garden.season()
    const wanted = garden.hour()
    if (next !== season) {
      season = next
      hour = wanted
      travel = chase = null
      showHour()
      void turnSeason()
      if (!running) applyDaylight(0)
      return
    }
    // Already on the way there: something else changed.
    if (travel && Math.abs(travel.to - wanted) < 0.01) return
    if (running && typeof garden.time() === "number") {
      travel = null
      chase = wanted
      return
    }
    chase = null
    if (Math.abs(wanted - hour) <= 0.01) return
    // Forward through the clock, so the sun sets or rises on the way.
    const span = (((wanted - hour) % 24) + 24) % 24
    if (running) {
      travel = { at: timelapse(hour, span, season), t: 0, to: wanted }
      return
    }
    travel = null
    hour = wanted
    showHour()
    applyDaylight(0)
    if (current) render()
  })

  applyDaylight(0)

  return {
    open(window) {
      const { host } = window
      windows.set(host, window)
      host.setAttribute("data-in-view", "")
      resizeObserver.observe(host)
      if (!current) occupy(window)
      intersection.observe(host)
      return () => {
        windows.delete(host)
        area.delete(host)
        resizeObserver.unobserve(host)
        intersection.unobserve(host)
        host.querySelector(".garden-still")?.remove()
        if (current === window) occupy(null)
      }
    },
    picture() {
      render()
      return new Promise((resolve) => canvas.toBlob(resolve, "image/png"))
    },
    dispose() {
      disposed = true
      walk++
      renderer.setAnimationLoop(null)
      unsubscribe()
      unsubscribePreferences()
      resizeObserver.disconnect()
      intersection.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
      reducedQuery.removeEventListener("change", onStillness)
      for (const made of built.values()) demolish(made)
      built.clear()
      veil.dispose()
      sky.dispose()
      environment?.dispose()
      pmrem.dispose()
      renderer.dispose()
      canvas.remove()
      tip.remove()
    },
  }
}

/** Frees every geometry, material and texture under `root`, each once. */
function freeAll(root: THREE.Object3D) {
  const freed = new Set<{ dispose: () => void }>()
  const free = (thing: { dispose: () => void } | null | undefined) => {
    if (!thing || freed.has(thing)) return
    freed.add(thing)
    thing.dispose()
  }
  root.traverse((object) => {
    const { geometry, material, customDepthMaterial } = object as THREE.Mesh
    free(geometry)
    const materials = [material, customDepthMaterial].flat()
    for (const m of materials) {
      if (!m) continue
      for (const value of Object.values(m))
        if (value instanceof THREE.Texture) free(value)
      free(m)
    }
  })
}

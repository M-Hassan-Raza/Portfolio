/*
 * The stage every garden scene stands on: the renderer and camera, the sky
 * with its sun or moon, the wind, the clock, and the loop. A scene (a Spot,
 * registered in spots.ts) brings only what stands in the garden: it builds
 * its things, moves them each step, recolours them for the season and the
 * light, and answers the pointer.
 *
 * The sky follows the calendar, the theme and the visitor's clock
 * (src/lib/garden.ts). When the theme or the terminal moves the hour, the
 * clock runs forward to it instead of cutting: going dark plays a dusk.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { garden, sunAt } from "@/lib/garden"
import type { Materials } from "./kit"
import { V, readMaterials } from "./kit"
import type { Daylight } from "./sky"
import { createSky, readDaylight } from "./sky"
import type { WindUniforms } from "./tree"
import type { Air } from "./weather"

/** How long the clock takes to run to a new hour. */
const TRAVEL_SECONDS = 4.2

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
  /** The pointer is over the scene: true when what's under it can be clicked. */
  hover?: (ray: THREE.Ray, time: number) => boolean
  tap?: (ray: THREE.Ray) => void
  dispose: () => void
}

export type SpotFactory = (stage: Stage) => Spot

/** Builds the scene on `host` and starts it; the returned function takes it all down. */
export function mountStage(host: HTMLElement, create: SpotFactory) {
  let alive = true
  let dispose: (() => void) | undefined
  void build(host, create, () => alive).then((done) => {
    if (alive) dispose = done
    else done?.()
  })
  return () => {
    alive = false
    dispose?.()
  }
}

/** Lets the browser take input and paint between the heavy steps of a build. */
const pause = () => new Promise<void>((resume) => setTimeout(resume, 0))

/*
 * The build runs in steps with a pause between each, so no single task holds
 * up the page: the renderer and sky, the scene's own things, the first light,
 * the warm-up, then shaders compile off the main thread. A page left before
 * the build finishes frees what was made so far.
 */
async function build(
  host: HTMLElement,
  create: SpotFactory,
  alive: () => boolean
): Promise<(() => void) | undefined> {
  const low = document.documentElement.dataset.perf === "low"
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !low,
      powerPreference: low ? "low-power" : "default",
    })
  } catch {
    return undefined
  }
  let ratio = Math.min(window.devicePixelRatio, low ? 1 : 2)
  renderer.setPixelRatio(ratio)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = !low
  renderer.shadowMap.type = THREE.PCFShadowMap
  const canvas = renderer.domElement
  Object.assign(canvas.style, {
    display: "block",
    width: "100%",
    height: "100%",
    touchAction: "pan-y",
    opacity: "0",
    transition: "opacity 1.4s var(--ease-settle)",
  })
  host.append(canvas)
  const scope = host.closest<HTMLElement>("[data-sky-scope]")

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400)
  const daylightAt = readDaylight()
  let season = garden.season()
  let hour = garden.hour()
  let travel: { at: (t: number) => number; t: number; to: number } | null = null
  let light: Daylight = daylightAt(sunAt(hour, season))
  const showHour = () => {
    light = daylightAt(sunAt(hour, season))
  }

  /* The sky, and the garden lit by it. */
  const sky = createSky({ low })
  scene.add(sky.group)
  scene.fog = new THREE.Fog(0xffffff, 14, 95)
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
  let gust = 0
  let gustTarget = 0
  let nextGust = 6
  let impulse = 0
  const breeze = () =>
    0.32 + 0.14 * Math.sin(time * 0.13) + 0.08 * Math.sin(time * 0.37 + 1.3)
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
  const rand = random(1987)

  await pause()
  if (!alive()) {
    sky.dispose()
    pmrem.dispose()
    renderer.dispose()
    canvas.remove()
    return undefined
  }
  const owned = new THREE.Group()
  scene.add(owned)
  const spot = create({
    add: (...objects) => void owned.add(...objects),
    low,
    rand,
    materials: readMaterials(),
    wind,
    air,
    shake(strength) {
      wind.uShake.value = 1
      impulse = strength
    },
    gust: () => gust,
  })
  const { view } = spot
  if (view.fog) Object.assign(scene.fog, view.fog)
  sun.target.position.copy(view.shade.center)
  Object.assign(sun.shadow.camera, {
    left: -view.shade.size,
    right: view.shade.size,
    top: view.shade.size,
    bottom: -view.shade.size,
    near: 2,
    far: 40,
  })
  /** Frees everything the build made; listeners are the caller's to remove. */
  const release = () => {
    renderer.setAnimationLoop(null)
    if (scope) delete scope.dataset.sky
    spot.dispose()
    freeAll(owned)
    sky.dispose()
    environment?.dispose()
    pmrem.dispose()
    renderer.dispose()
    canvas.remove()
  }

  /** Re-renders the sky's reflections once the sun has moved `relightStep` degrees. */
  const applyDaylight = (relightStep = 0.75) => {
    sky.apply(light, season)
    scene.fog!.color.copy(light.horizon)
    scene.environmentIntensity = light.environment
    sun.color.copy(light.light)
    sun.intensity = light.lightIntensity
    sun.position.copy(sun.target.position).addScaledVector(light.lightDir, 18)
    spot.daylight(light)
    if (Math.abs(light.elevation - environmentAt) > relightStep) relight()
    if (scope) scope.dataset.sky = light.elevation < -3 ? "night" : "day"
  }
  const applySeason = () => {
    spot.season(season, light)
    sky.apply(light, season)
  }

  /* The pointer: the scene decides what it touches; the stage moves the air. */
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const plane = new THREE.Plane()
  const hit = new V()
  const lastPush = new V()
  let hasPointer = false
  const aim = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    raycaster.setFromCamera(pointer, camera)
  }
  const onMove = (event: PointerEvent) => {
    aim(event)
    plane.setFromNormalAndCoplanarPoint(
      camera.getWorldDirection(hit).negate(),
      view.focus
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
    canvas.style.cursor = spot.hover?.(raycaster.ray, time) ? "pointer" : ""
  }
  const onLeave = () => {
    air.push.active = false
    hasPointer = false
  }
  const onTap = (event: PointerEvent) => {
    aim(event)
    spot.tap?.(raycaster.ray)
    if (ready && !running) render()
  }

  /* Framing: what the scene asks for fits, whatever the shape of the screen. */
  let width = 0
  let height = 0
  let distance = view.near
  const pixels = new THREE.Vector2()
  const resize = () => {
    width = host.clientWidth
    height = host.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
    distance = THREE.MathUtils.clamp(
      view.fit / (Math.tan(halfFov) * camera.aspect),
      view.near,
      view.far
    )
    camera.updateProjectionMatrix()
    pixels.set(width * ratio, height * ratio)
    spot.resize?.({ height: height * ratio, halfFov, pixels })
    placeCamera()
  }
  const parallax = new THREE.Vector2()
  const rest = new THREE.Vector2()
  const placeCamera = () => {
    const roam = reduced.matches ? 0 : 1
    parallax.lerp(hasPointer ? pointer : rest, 0.03)
    camera.position.set(
      view.look.x + Math.sin(time * 0.045) * 0.5 * roam + parallax.x * 0.5,
      view.look.y +
        distance * Math.tan(THREE.MathUtils.degToRad(view.pitch)) +
        Math.sin(time * 0.07) * 0.06 * roam +
        parallax.y * 0.2,
      view.look.z + distance
    )
    camera.lookAt(view.look)
  }

  /* Simulation. */
  const sample = new V()
  const step = (dt: number, warming = false) => {
    time += dt
    wind.uTime.value = time
    // Gusts arrive every so often, rise over a couple of seconds, then ebb.
    if (time > nextGust) {
      gustTarget = 0.5 + rand() * 0.7
      nextGust = time + 9 + rand() * 14
    }
    if (gustTarget > 0 && gust > gustTarget * 0.95) gustTarget = 0
    gust +=
      ((gustTarget || 0) - gust) *
      (1 - Math.exp(-(gustTarget ? 1.1 : 0.45) * dt))
    impulse *= Math.exp(-1.2 * dt)
    wind.uShake.value *= Math.exp(-1.8 * dt)
    const w = air.wind(3, sample)
    wind.uWind.value.set(w.x, w.z).multiplyScalar(0.075)
    air.push.velocity.multiplyScalar(Math.exp((air.push.active ? -6 : -4) * dt))
    spot.step(dt, time, warming)
    sky.update(dt, time)
    placeCamera()
  }
  const render = () => renderer.render(scene, camera)

  // Start mid-scene: leaves already on the ground, ripples already spreading.
  const prewarm = () => {
    for (let i = 0; i < 40 * 30; i++) step(1 / 30, true)
  }

  // Keep up with the clock, and give up some sharpness if frames run slow.
  let running = false
  let last = 0
  let slow = 0
  let frames = 0
  let clock = 0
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
    } else if (clock > 20) {
      clock = 0
      hour = garden.hour()
      showHour()
      applyDaylight()
    }
    frames++
    if (elapsed > 1 / 40) slow++
    if (frames === 120) {
      if (slow > 60 && ratio > 1) {
        ratio = Math.max(1, ratio - 0.25)
        resize()
      }
      frames = slow = 0
    }
    render()
  }
  let visible = false
  let ready = false
  const setRunning = () => {
    const on =
      ready &&
      visible &&
      !reduced.matches &&
      document.visibilityState === "visible"
    if (on === running) return
    running = on
    last = 0
    renderer.setAnimationLoop(on ? frame : null)
  }

  for (const work of [
    () => {
      applySeason()
      applyDaylight()
      resize()
    },
    prewarm,
  ]) {
    await pause()
    if (!alive()) {
      release()
      return undefined
    }
    work()
  }
  // Compile every shader off the main thread where the driver allows, then
  // show the first frame. Water that mirrors the garden draws it again into
  // a texture, with shaders of its own; those compile here too, or the first
  // frame would stop to build them.
  const mirror = owned.getObjectByProperty("isReflector", true) as
    | (THREE.Object3D & { getRenderTarget: () => THREE.WebGLRenderTarget })
    | undefined
  void renderer
    .compileAsync(scene, camera)
    .then(async () => {
      if (!mirror) return
      renderer.setRenderTarget(mirror.getRenderTarget())
      await renderer.compileAsync(scene, camera)
      renderer.setRenderTarget(null)
    })
    .then(() => {
      if (!alive()) return
      ready = true
      render()
      canvas.style.opacity = "1"
      setRunning()
    })

  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerleave", onLeave)
  canvas.addEventListener("pointerup", onTap)
  const resizeObserver = new ResizeObserver(() => {
    resize()
    if (ready && !running) render()
  })
  resizeObserver.observe(host)
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false
    setRunning()
  })
  intersection.observe(host)
  const onVisibility = () => setRunning()
  document.addEventListener("visibilitychange", onVisibility)
  reduced.addEventListener("change", setRunning)
  const unsubscribe = garden.subscribe(() => {
    const next = garden.season()
    const wanted = garden.hour()
    if (next !== season) {
      season = next
      hour = wanted
      travel = null
      showHour()
      applySeason()
      prewarm()
    } else if (travel && Math.abs(travel.to - wanted) < 0.01) {
      // Already on the way there: the class changed for another reason.
      return
    } else if (Math.abs(wanted - hour) > 0.01) {
      // Forward through the clock, so the sun sets or rises on the way.
      const span = (((wanted - hour) % 24) + 24) % 24
      if (running)
        travel = { at: timelapse(hour, span, season), t: 0, to: wanted }
      else hour = wanted
    }
    showHour()
    applyDaylight()
    if (ready && !running) render()
  })

  return () => {
    unsubscribe()
    resizeObserver.disconnect()
    intersection.disconnect()
    document.removeEventListener("visibilitychange", onVisibility)
    reduced.removeEventListener("change", setRunning)
    canvas.removeEventListener("pointermove", onMove)
    canvas.removeEventListener("pointerleave", onLeave)
    canvas.removeEventListener("pointerup", onTap)
    release()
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

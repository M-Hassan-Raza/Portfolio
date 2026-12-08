/*
 * The home page garden: a cloud-pruned pine on a small island in a still
 * pond, a snow-viewing lantern, the season's weather and the visitor's own
 * time of day. Everything is procedural, so the page ships code, not models.
 *
 * One wind drives it all. The tree bends to it in its vertex shader; snow,
 * leaves and petals drift in it on the CPU. Leaves fall the way real ones
 * do: they glide side to side, stall at the end of each swing, and some
 * tumble. Whatever lands on the pond starts a ripple, and the ripples bend
 * the reflection. The sky lights the garden: its colours come from the
 * --garden-* tokens in theme.css, blended by the sun's height.
 */
import * as THREE from "three"
import type { Season } from "@/lib/garden"
import { garden, sunAt } from "@/lib/garden"
import {
  ISLAND,
  UP,
  V,
  blob,
  fbm2,
  groundHeight,
  lerp,
  paintTexture,
  random,
  tokenReader,
} from "./kit"
import { createSky, readDaylight } from "./sky"
import type { Daylight } from "./sky"
import type { WindUniforms } from "./tree"
import {
  buildLantern,
  buildTree,
  leafShapes,
  scatterFoliage,
  snowCushion,
  sway,
} from "./tree"
import { createPond } from "./water"
import type { Air } from "./weather"
import { Leaves, Snow } from "./weather"

/** Colours of things, as opposed to light. Same in both themes. */
function readMaterials() {
  const read = tokenReader()
  const trio = (name: string) =>
    [1, 2, 3].map((n) => read(`--garden-${name}-${n}`))
  return {
    bark: read("--garden-bark"),
    stone: read("--garden-stone"),
    moss: read("--garden-moss"),
    snow: read("--garden-snow"),
    glow: read("--garden-lantern-glow"),
    canopy: {
      winter: trio("pine"),
      spring: trio("sakura"),
      summer: trio("summer"),
      autumn: trio("maple"),
    } satisfies Record<Season, THREE.Color[]>,
  }
}

const stones = [
  { x: -1.5, z: 1.0, s: 0.42 },
  { x: -2.15, z: 0.35, s: 0.24 },
  { x: 3.55, z: 0.6, s: 0.34 },
  { x: -3.4, z: 1.9, s: 0.28 },
  { x: 0.9, z: 2.1, s: 0.18 },
]
const LANTERN = new V(1.85, 0, 1.25)
/** How long the clock takes to run to a new hour. */
const TRAVEL_SECONDS = 2.6

export function mountGarden(host: HTMLElement) {
  const low = document.documentElement.dataset.perf === "low"
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !low,
      powerPreference: low ? "low-power" : "default",
    })
  } catch {
    return () => {}
  }
  const maxRatio = low ? 1 : 2
  let ratio = Math.min(window.devicePixelRatio, maxRatio)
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

  const rand = random(1987)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400)
  const materials = readMaterials()
  const daylightAt = readDaylight()
  let season = garden.season()
  /*
   * The hour on show. When the theme or the terminal moves it, the garden's
   * clock runs forward to the new hour instead of cutting: going dark plays
   * a dusk, going light a dawn.
   */
  let hour = garden.hour()
  let travel: { from: number; span: number; t: number } | null = null
  let light: Daylight = daylightAt(sunAt(hour, season))
  const showHour = () => {
    light = daylightAt(sunAt(hour, season))
  }

  const wind: WindUniforms = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2() },
    uShake: { value: 0 },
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

  /* The island, darker where things stand on it. */
  const islandGeometry = new THREE.RingGeometry(0.001, ISLAND * 1.16, 220, 56)
  islandGeometry.rotateX(-Math.PI / 2)
  const occlusion: number[] = []
  {
    const position = islandGeometry.getAttribute("position")
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const z = position.getZ(i)
      position.setY(i, groundHeight(x, z))
      let ao = 1 - 0.5 * Math.exp(-(x * x + z * z) / 0.3)
      for (const s of stones) {
        const d2 = (x - s.x) ** 2 + (z - s.z) ** 2
        ao *= 1 - 0.4 * Math.exp(-d2 / (s.s * s.s * 1.6))
      }
      ao *=
        1 -
        0.3 * Math.exp(-((x - LANTERN.x) ** 2 + (z - LANTERN.z) ** 2) / 0.15)
      occlusion.push(ao)
    }
    islandGeometry.computeVertexNormals()
    islandGeometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(new Float32Array(position.count * 3), 3)
    )
  }
  const groundMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 1,
    sheenRoughness: 0.7,
  })
  const island = new THREE.Mesh(islandGeometry, groundMaterial)
  island.receiveShadow = true
  scene.add(island)

  /* Snow: one soft material for everything it settles on. */
  const snowOptions = {
    color: materials.snow,
    roughness: 0.78,
    sheen: 0.6,
    sheenRoughness: 0.55,
  }
  const snowMaterial = new THREE.MeshPhysicalMaterial(snowOptions)
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: materials.stone,
    roughness: 0.88,
  })
  const stoneSnow: THREE.Mesh[] = []
  stones.forEach((spec, index) => {
    const stone = new THREE.Mesh(blob(40 + index, 5, 0.6, 2), stoneMaterial)
    const ground = groundHeight(spec.x, spec.z)
    stone.position.set(spec.x, Math.max(ground, -0.05) + spec.s * 0.15, spec.z)
    stone.scale.set(spec.s * 1.3, spec.s * 0.7, spec.s)
    stone.rotation.y = index * 1.7
    stone.castShadow = true
    stone.receiveShadow = true
    scene.add(stone)
    const cap = new THREE.Mesh(blob(60 + index, 4, 0.2), snowMaterial)
    cap.position.copy(stone.position).add(new V(0, spec.s * 0.55, 0))
    cap.scale.set(spec.s * 0.95, spec.s * 0.2, spec.s * 0.75)
    cap.rotation.y = stone.rotation.y
    cap.castShadow = true
    cap.receiveShadow = true
    scene.add(cap)
    stoneSnow.push(cap)
  })

  /* The tree. */
  const tree = buildTree(rand)
  const barkTexture = paintTexture(
    64,
    256,
    (u, v) => fbm2(u * 22, v * 3, 4) * 0.7 + fbm2(u * 60, v * 14, 2) * 0.3,
    "grey"
  )
  const barkMaterial = sway(
    new THREE.MeshStandardMaterial({
      color: materials.bark,
      roughness: 0.95,
      bumpMap: barkTexture,
      bumpScale: 4,
    }),
    wind
  )
  const trunk = new THREE.Mesh(tree.bark, barkMaterial)
  trunk.castShadow = true
  trunk.receiveShadow = true
  trunk.customDepthMaterial = sway(new THREE.MeshDepthMaterial(), wind)
  scene.add(trunk)

  const foliage = scatterFoliage(tree.pads, rand, low ? 600 : 1300)
  const canopyGeometry: Record<Season, THREE.BufferGeometry> = {
    winter: leafShapes.needles(),
    spring: leafShapes.blossom(),
    summer: leafShapes.maple(),
    autumn: leafShapes.maple(),
  }
  const canopyMaterial = sway(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
    wind,
    true
  )
  const canopy = new THREE.InstancedMesh(
    canopyGeometry.winter,
    canopyMaterial,
    foliage.matrices.length
  )
  foliage.matrices.forEach((matrix, i) => canopy.setMatrixAt(i, matrix))
  canopy.castShadow = true
  canopy.receiveShadow = true
  canopy.customDepthMaterial = sway(new THREE.MeshDepthMaterial(), wind, true)
  scene.add(canopy)
  // Leaves let go from the outer, lower edges, where they'd actually fall.
  const fallSpots = foliage.spots
    .filter(
      (spot) =>
        spot.top < 0.75 && Math.hypot(spot.position.x, spot.position.z) > 0.5
    )
    .map((spot) => spot.position)

  /* Snow cushions on the pads: a shake thins them, snowfall fills them back. */
  const cushionMaterial = sway(
    new THREE.MeshPhysicalMaterial(snowOptions),
    wind
  )
  const cushionDepth = sway(new THREE.MeshDepthMaterial(), wind)
  const cushions = tree.pads.map((pad, i) => {
    const { geometry, origin } = snowCushion(pad, i * 1.7 + 0.3)
    const mesh = new THREE.Mesh(geometry, cushionMaterial)
    mesh.position.copy(origin)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.customDepthMaterial = cushionDepth
    scene.add(mesh)
    return { mesh, pad, fill: 1 }
  })
  const fillCushions = () => {
    for (const c of cushions) c.mesh.scale.y = 0.15 + 0.85 * c.fill
  }

  /* The lantern, and the glow it throws into the snow and the mist. */
  const glowMaterial = new THREE.MeshBasicMaterial()
  const lantern = buildLantern(stoneMaterial, glowMaterial, snowMaterial)
  lantern.group.position.set(
    LANTERN.x,
    groundHeight(LANTERN.x, LANTERN.z) - 0.02,
    LANTERN.z
  )
  lantern.group.rotation.y = 0.35
  scene.add(lantern.group)
  const lanternLight = new THREE.PointLight(0xffffff, 1, 6, 1.6)
  lanternLight.position.copy(lantern.group.position).add(new V(0, 0.49, 0))
  scene.add(lanternLight)
  const haloTexture = paintTexture(
    128,
    128,
    (u, v) => Math.pow(Math.max(1 - Math.hypot(u - 0.5, v - 0.5) * 2, 0), 2.6),
    "alpha"
  )
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
    })
  )
  halo.position.copy(lanternLight.position)
  halo.scale.setScalar(1.5)
  scene.add(halo)
  let lanternLit = true

  /* The sun or the moon. */
  const sun = new THREE.DirectionalLight(0xffffff, 2)
  sun.target.position.set(0, 1.2, 0.3)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {
    left: -6.5,
    right: 6.5,
    top: 6.5,
    bottom: -6.5,
    near: 2,
    far: 40,
  })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.025
  sun.shadow.radius = 5
  scene.add(sun, sun.target)

  /* The pond. */
  const pond = createPond({ reflect: !low, time: wind.uTime, wind: wind.uWind })
  scene.add(pond.mesh)
  let time = 0

  /* Weather. */
  const snow = new Snow(low ? 600 : 2200, 90, pond.ripple)
  scene.add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 70 : 180, leafMaterial, pond.ripple)
  scene.add(leaves.mesh)

  /* Wind: a breeze that wanders, gusts that come and go, and the cursor. */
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

  /* Seasons. */
  const paintGround = () => {
    const position = islandGeometry.getAttribute("position")
    const color = islandGeometry.getAttribute("color")
    const winter = season === "winter"
    const base = winter ? materials.snow : materials.moss
    const wet = light.horizon.clone().lerp(light.sky, 0.5).multiplyScalar(0.4)
    const c = new THREE.Color()
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const z = position.getZ(i)
      const y = position.getY(i)
      const patch = winter
        ? 0.97 + 0.03 * fbm2(x * 2.5, z * 2.5, 3)
        : 0.86 + 0.22 * fbm2(x * 1.8, z * 1.8, 4)
      c.copy(base).multiplyScalar(patch * occlusion[i]!)
      // Darker where the bank meets the water.
      c.lerp(wet, THREE.MathUtils.smoothstep(-y, -0.03, 0.03) * 0.4)
      color.setXYZ(i, c.r, c.g, c.b)
    }
    color.needsUpdate = true
    groundMaterial.sheen = winter ? 0.6 : 0
  }

  const paintCanopy = () => {
    const colors = materials.canopy[season]
    const c = new THREE.Color()
    const r = random(99)
    foliage.spots.forEach((spot, i) => {
      c.copy(colors[Math.floor(r() * colors.length)]!).multiplyScalar(
        0.8 + r() * 0.35
      )
      // Underneath is shaded; in winter a little frost sits on the tips.
      const depth = season === "spring" ? 0.25 : 0.45
      c.multiplyScalar(1 - depth + depth * spot.shade)
      if (season === "winter" && spot.top > 0.7 && r() < 0.35)
        c.lerp(materials.snow, 0.45)
      canopy.setColorAt(i, c)
    })
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true
  }

  const applySeason = () => {
    canopy.geometry = canopyGeometry[season]
    const winter = season === "winter"
    for (const c of cushions) c.mesh.visible = winter
    for (const cap of [...stoneSnow, ...lantern.snow]) cap.visible = winter
    snow.points.visible = winter
    leaves.mesh.visible = !winter
    leaves.clear()
    leaves.mesh.geometry.dispose()
    leaves.mesh.geometry =
      season === "spring" ? leafShapes.petal() : leafShapes.maple()
    leaves.recolor(materials.canopy[season])
    paintGround()
    paintCanopy()
    sky.apply(light, season)
  }

  /* Time of day. */
  const flicker = () =>
    0.94 + 0.04 * Math.sin(time * 7.3) + 0.02 * Math.sin(time * 13.1)
  const applyLantern = () => {
    const lit = lanternLit ? 1 : 0
    glowMaterial.color
      .copy(lanternLit ? materials.glow : materials.stone)
      .multiplyScalar(lanternLit ? 1 + 1.6 * light.night : 0.45)
    lanternLight.color.copy(materials.glow)
    lanternLight.intensity = lit * lerp(0.35, 3.2, light.night) * flicker()
    halo.material.color.copy(materials.glow)
    halo.material.opacity = lit * lerp(0.12, 0.75, light.night) * flicker()
  }
  /** Re-renders the sky's reflections once the sun has moved `relightStep` degrees. */
  const applyDaylight = (relightStep = 0.75) => {
    sky.apply(light, season)
    scene.fog!.color.copy(light.horizon)
    scene.environmentIntensity = light.environment
    sun.color.copy(light.light)
    sun.intensity = light.lightIntensity
    sun.position.copy(sun.target.position).addScaledVector(light.lightDir, 18)
    const u = pond.uniforms
    u.color.value.copy(light.horizon).lerp(light.sky, 0.55).multiplyScalar(0.4)
    u.uSkyReflect.value.copy(light.sky).lerp(light.horizon, 0.5)
    u.uFogColor.value.copy(light.horizon)
    const moonUp = light.night > 0.5
    u.uLightDir.value.copy(moonUp ? light.moonDir : light.sunDir)
    u.uLightColor.value
      .copy(light.light)
      .multiplyScalar(moonUp ? 0.6 : Math.max(light.sunDir.y, 0) > 0 ? 1 : 0)
    snow.material.uniforms
      .uColor!.value.copy(materials.snow)
      .lerp(light.light, 0.15)
      .multiplyScalar(lerp(1, 0.5, light.night))
    snow.material.uniforms.uFogColor!.value.copy(light.horizon)
    applyLantern()
    if (Math.abs(light.elevation - environmentAt) > relightStep) relight()
    if (scope) scope.dataset.sky = light.elevation < -3 ? "night" : "day"
  }

  /* Interaction: shake the tree, touch the water, put the lantern out. */
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const plane = new THREE.Plane()
  const hit = new V()
  const lastPush = new V()
  let lastTrail = 0
  let hasPointer = false
  const canopyCenter = tree.top.clone().add(new V(0, -1.1, 0))
  const lanternCenter = lanternLight.position.clone()

  const aim = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    raycaster.setFromCamera(pointer, camera)
  }
  const target = () => {
    const ray = raycaster.ray
    if (ray.distanceSqToPoint(lanternCenter) < 0.16) return "lantern"
    if (ray.distanceSqToPoint(canopyCenter) < 4.4) return "tree"
    return null
  }
  const onMove = (event: PointerEvent) => {
    aim(event)
    canvas.style.cursor = target() ? "pointer" : ""
    plane.setFromNormalAndCoplanarPoint(
      camera.getWorldDirection(hit).negate(),
      canopyCenter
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
    plane.set(UP, 0)
    if (raycaster.ray.intersectPlane(plane, hit) && time - lastTrail > 0.16) {
      if (air.push.velocity.lengthSq() > 0.5) {
        pond.ripple(hit.x, hit.z, 0.22)
        lastTrail = time
      }
    }
  }
  const onLeave = () => {
    air.push.active = false
    hasPointer = false
  }
  const drift = new V()
  const shake = () => {
    wind.uShake.value = 1
    impulse = 1.3
    if (season === "winter") {
      for (const c of cushions) {
        if (c.fill < 0.35 || rand() > 0.6) continue
        c.fill -= 0.45
        for (let k = 0; k < 5; k++) {
          const a = rand() * Math.PI * 2
          drift
            .set(
              Math.cos(a) * c.pad.radii.x * 0.7,
              0.1,
              Math.sin(a) * c.pad.radii.z * 0.7
            )
            .add(c.pad.center)
          snow.drop(drift)
        }
      }
      fillCushions()
    } else {
      for (let k = 0; k < 22; k++)
        leaves.release(fallSpots[Math.floor(rand() * fallSpots.length)]!)
    }
  }
  const onClick = (event: PointerEvent) => {
    aim(event)
    const what = target()
    if (what === "tree") shake()
    else if (what === "lantern") {
      lanternLit = !lanternLit
      applyLantern()
    } else {
      plane.set(UP, 0)
      if (raycaster.ray.intersectPlane(plane, hit)) pond.ripple(hit.x, hit.z, 1)
    }
    if (ready && !running) render()
  }
  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerleave", onLeave)
  canvas.addEventListener("pointerup", onClick)

  /* Framing: the whole tree fits, whatever the shape of the screen. */
  let width = 0
  let height = 0
  const look = new V(0, 3.5, 0)
  let distance = 12
  const resize = () => {
    width = host.clientWidth
    height = host.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
    distance = Math.max(15.5, 4.3 / (Math.tan(halfFov) * camera.aspect))
    camera.updateProjectionMatrix()
    pond.resize(width * ratio, height * ratio)
    snow.material.uniforms.uScale!.value =
      (height * ratio) / (2 * Math.tan(halfFov))
    placeCamera()
  }
  const parallax = new THREE.Vector2()
  const rest = new THREE.Vector2()
  const placeCamera = () => {
    const roam = reduced.matches ? 0 : 1
    parallax.lerp(hasPointer ? pointer : rest, 0.03)
    camera.position.set(
      Math.sin(time * 0.045) * 0.5 * roam + parallax.x * 0.5,
      2.45 + Math.sin(time * 0.07) * 0.06 * roam + parallax.y * 0.2,
      distance
    )
    camera.lookAt(look)
  }

  /* Simulation. */
  let clock = 0
  /** Advance the garden; `warming` skips the snow, which already starts spread through the air. */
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
    const w = air.wind(3, hit)
    wind.uWind.value.set(w.x, w.z).multiplyScalar(0.075)
    if (!air.push.active) air.push.velocity.multiplyScalar(Math.exp(-4 * dt))
    else air.push.velocity.multiplyScalar(Math.exp(-6 * dt))

    if (season === "winter") {
      if (!warming) snow.update(dt, time, air)
      let regrow = false
      for (const c of cushions) {
        if (c.fill < 1) {
          c.fill = Math.min(1, c.fill + dt / 40)
          regrow = true
        }
      }
      if (regrow) fillCushions()
    } else {
      const rate =
        (season === "summer" ? 0.12 : 0.6) +
        gust * (season === "summer" ? 0.5 : 3.5)
      leaves.update(dt, air, rate, fallSpots)
    }
    if (lanternLit) applyLantern()
    sky.update(dt, time)
    placeCamera()
  }
  const render = () => renderer.render(scene, camera)

  // Start mid-scene: leaves already on the ground, snow already falling.
  const prewarm = () => {
    for (let i = 0; i < 40 * 30; i++) step(1 / 30, true)
  }

  // Keep up with the clock, and give up some sharpness if frames run slow.
  let running = false
  let last = 0
  let slow = 0
  let frames = 0
  const frame = (now: number) => {
    const elapsed = last ? (now - last) / 1000 : 1 / 60
    const dt = Math.min(elapsed, 1 / 20)
    last = now
    step(dt)
    clock += dt
    if (travel) {
      travel.t = Math.min(1, travel.t + dt / TRAVEL_SECONDS)
      const t = travel.t
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
      hour = (travel.from + travel.span * eased) % 24
      if (t === 1) travel = null
      showHour()
      // Reflections are costly to redo, so mid-journey they wait for big moves.
      applyDaylight(travel ? 10 : 0)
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
  let disposed = false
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

  fillCushions()
  applySeason()
  applyDaylight()
  resize()
  prewarm()
  // Compile every shader off the main thread where the driver allows, then
  // show the first frame; the page stays responsive while the garden loads.
  void renderer.compileAsync(scene, camera).then(() => {
    if (disposed) return
    ready = true
    render()
    canvas.style.opacity = "1"
    setRunning()
  })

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
      applySeason()
      prewarm()
    } else if (Math.abs(wanted - hour) > 0.01) {
      // Forward through the clock, so the sun sets or rises on the way.
      const span = (((wanted - hour) % 24) + 24) % 24
      if (running) travel = { from: hour, span, t: 0 }
      else hour = wanted
    }
    showHour()
    applyDaylight()
    if (ready && !running) render()
  })

  return () => {
    disposed = true
    unsubscribe()
    renderer.setAnimationLoop(null)
    resizeObserver.disconnect()
    intersection.disconnect()
    document.removeEventListener("visibilitychange", onVisibility)
    reduced.removeEventListener("change", setRunning)
    canvas.removeEventListener("pointermove", onMove)
    canvas.removeEventListener("pointerleave", onLeave)
    canvas.removeEventListener("pointerup", onClick)
    if (scope) delete scope.dataset.sky
    sky.dispose()
    pond.dispose()
    scene.traverse((object) => {
      if (object.parent === sky.group || object === pond.mesh) return
      if (
        object instanceof THREE.Mesh ||
        object instanceof THREE.Points ||
        object instanceof THREE.Sprite
      ) {
        object.geometry.dispose()
        const list = Array.isArray(object.material)
          ? object.material
          : [object.material]
        for (const material of list) material.dispose()
      }
    })
    for (const geometry of Object.values(canopyGeometry)) geometry.dispose()
    barkTexture.dispose()
    haloTexture.dispose()
    environment?.dispose()
    pmrem.dispose()
    renderer.dispose()
    canvas.remove()
  }
}

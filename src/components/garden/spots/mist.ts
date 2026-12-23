/*
 * Not found: a stone lantern on a small islet in still water, and mist
 * drifting past in banks. Little else: the page has lost its way, and the
 * garden keeps quiet about it. Tap the lantern to put it out or light it;
 * touch the water to ring it.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import type { Ground } from "../kit"
import { V, fbm2, noiseGlsl, smooth } from "../kit"
import { createMoss } from "../moss"
import type { Build, Stage } from "../stage"
import { createStones } from "../stones"
import { createLantern, leafShapes } from "../tree"
import { createPond } from "../water"
import { Leaves, Snow } from "../weather"

const FOG = { near: 3, far: 15 }
/* The islet the lantern stands on. */
const I = new V(-0.9, 0, -0.5)

function height(x: number, z: number) {
  const dx = (x - I.x) / 1.15
  const dz = (z - I.z) / 0.75
  const a = Math.atan2(dz, dx)
  const r =
    Math.hypot(dx, dz) /
    (1 + 0.1 * Math.sin(a * 3 + 0.7) + 0.06 * Math.sin(a * 5 + 2))
  return (
    0.24 * (1 - smooth(r, 0.1, 1)) -
    0.1 +
    0.04 * (fbm2(x * 1.5, z * 1.5, 3) - 0.5)
  )
}

const ground: Ground = { height, top: 0.3 }

const bankVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`
const bankFragment = /* glsl */ `
uniform float uTime;
uniform float uDrift;
uniform float uDensity;
uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vWorld;
${noiseGlsl}
void main() {
  vec2 p = vec2(vWorld.x * 0.22 - uTime * uDrift, vWorld.y * 0.9 + vWorld.z * 0.13);
  float n = gardenFbm(p) * 0.65 + gardenFbm(p * 2.3 + vec2(uTime * uDrift * 0.6, 4.0)) * 0.35;
  // Thick over the water, thinning upwards and towards the sides.
  float low = 1.0 - smoothstep(0.0, 1.0, vUv.y);
  float sides = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  float alpha = smoothstep(0.35, 0.8, n) * low * low * sides * uDensity;
  gl_FragColor = vec4(uColor, alpha);
  #include <colorspace_fragment>
}
`

export function* create(stage: Stage): Build {
  const { add, materials, wind, air, low } = stage
  const rand = random(61)
  let season: Season = "winter"

  /* The islet, its stones and the lantern. */
  const moss = createMoss(stage, {
    width: 3.6,
    depth: 2.6,
    density: 22,
    height,
    center: new THREE.Vector2(I.x, I.z),
  })
  const stones = createStones(stage, { moss: 0.5 })
  for (const spec of [
    { seed: 900, x: I.x + 0.75, z: I.z + 0.35, w: 0.26, h: 0.24 },
    { seed: 910, x: I.x + 0.95, z: I.z + 0.05, w: 0.14, h: 0.12 },
    { seed: 920, x: I.x - 0.7, z: I.z + 0.4, w: 0.22, h: 0.14 },
    // Stepping stones running out across the water, and away into the mist.
    { seed: 930, x: 0.55, z: 0.15, w: 0.2, h: 0.12 },
    { seed: 940, x: 1.2, z: -0.25, w: 0.18, h: 0.1 },
    { seed: 950, x: 1.75, z: -0.75, w: 0.16, h: 0.09 },
  ])
    stones.place({
      ...spec,
      // Each stands a little proud of the water.
      y: Math.max(height(spec.x, spec.z), 0.03 - spec.h * 0.85),
      yaw: rand() * Math.PI,
    })
  const lantern = createLantern(materials, stones.material, stones.snowMaterial)
  lantern.group.position.set(I.x + 0.05, height(I.x + 0.05, I.z) - 0.02, I.z)
  lantern.group.rotation.y = 0.3
  lantern.group.scale.setScalar(0.72)
  add(lantern.group)
  yield

  /* The water. */
  const pond = createPond({
    reflect: !low,
    time: wind.uTime,
    wind: wind.uWind,
    ground,
    fog: FOG,
  })
  add(pond.mesh)
  yield

  /* Banks of mist, drifting at different depths and speeds. */
  const bankColor = new THREE.Color()
  const banks = [
    { z: 0.9, y: -0.1, h: 0.9, drift: 0.05, density: 0.38 },
    { z: -1.4, y: -0.1, h: 1.4, drift: 0.035, density: 0.6 },
    { z: -3.5, y: -0.1, h: 2.2, drift: 0.025, density: 0.8 },
    { z: -7, y: -0.2, h: 3.4, drift: 0.018, density: 0.9 },
  ].map((spec, i) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: bankVertex,
      fragmentShader: bankFragment,
      uniforms: {
        uTime: { value: 0 },
        uDrift: { value: spec.drift },
        uDensity: { value: spec.density },
        uColor: { value: bankColor },
      },
      transparent: true,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(14 + i * 6, spec.h),
      material
    )
    mesh.position.set(0, spec.y + spec.h / 2, spec.z)
    mesh.renderOrder = 2
    add(mesh)
    return material
  })
  yield

  /* Weather. */
  const snow = new Snow(low ? 400 : 1300, 0, pond.ripple, ground)
  add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 30 : 60, leafMaterial, pond.ripple, ground)
  add(leaves.mesh)
  const fallSpots = Array.from(
    { length: 16 },
    () => new V(-2 + rand() * 4, 2 + rand() * 0.5, -1.2 + rand() * 1.6)
  )

  const water = new THREE.Plane(new V(0, 1, 0), 0)
  const hit = new V()
  const onLantern = (ray: THREE.Ray) =>
    ray.distanceSqToPoint(lantern.center()) < 0.3 * 0.3
  const onWater = (ray: THREE.Ray) =>
    ray.intersectPlane(water, hit) !== null && height(hit.x, hit.z) < 0
  let lastTrail = 0
  let time = 0

  return {
    view: {
      look: new V(-0.1, 0.42, -0.4),
      pitch: 9,
      fit: 2.7,
      near: 3.9,
      far: 5.6,
      focus: new V(0, 0.4, -0.4),
      shade: { center: new V(-0.5, 0, -0.5), size: 3 },
      fog: FOG,
    },
    bed: { pond: 0.8 },
    season(next) {
      season = next
      const winter = season === "winter"
      moss.season(season)
      stones.season(season)
      for (const cap of lantern.snow) cap.visible = winter
      snow.points.visible = winter
      leaves.mesh.visible = !winter
      leaves.clear()
      leaves.mesh.geometry.dispose()
      leaves.mesh.geometry =
        season === "spring" ? leafShapes.petal() : leafShapes.maple()
      leaves.recolor(materials.canopy[season])
    },
    daylight(light) {
      pond.daylight(light)
      lantern.daylight(light)
      snow.daylight(light, materials.snow)
      // Mist takes the colour of the horizon, lit a little by the sky.
      bankColor.copy(light.horizon).lerp(light.light, 0.15)
    },
    step(dt, now, warming) {
      time = now
      for (const bank of banks) bank.uniforms.uTime!.value = now
      lantern.step(now)
      if (season === "winter") {
        if (!warming) snow.update(dt, now, air)
      } else {
        const rate =
          (season === "summer" ? 0.03 : 0.15) +
          stage.gust() * (season === "summer" ? 0.15 : 0.8)
        leaves.update(dt, air, rate, fallSpots)
      }
    },
    resize({ height: px, halfFov, pixels }) {
      pond.resize(pixels.x, pixels.y)
      snow.resize(px, halfFov)
    },
    hover(ray) {
      if (onLantern(ray)) return true
      if (!onWater(ray)) return false
      if (time - lastTrail > 0.16 && air.push.velocity.lengthSq() > 0.3) {
        pond.ripple(hit.x, hit.z, 0.25)
        lastTrail = time
      }
      return false
    },
    tap(ray) {
      if (onLantern(ray)) {
        lantern.toggle()
        stage.hear("puff")
      } else if (onWater(ray)) {
        pond.ripple(hit.x, hit.z, 0.7)
        stage.hear("drop")
      }
    },
    dispose() {
      pond.dispose()
      lantern.dispose()
    },
  }
}

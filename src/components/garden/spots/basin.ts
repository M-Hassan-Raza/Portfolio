/*
 * Writing: a stone water basin on moss, fed by a bamboo spout. A thin
 * stream falls into the basin and rings spread across it; a ladle rests
 * on the rim, dark pebbles lie where the overflow would run, and a lantern
 * stands behind, lit as night falls. Leaves and petals drift down and
 * float on the water.
 *
 * Touch the water to stir it; tap anywhere to let a leaf fall there, or in
 * winter a clump of snow.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { bambooGeometry, bambooMaterial, caneFence, culm } from "../bamboo"
import type { Ground } from "../kit"
import { V, blob, fbm2, smooth } from "../kit"
import { createMoss } from "../moss"
import type { Spot, Stage } from "../stage"
import { createStones } from "../stones"
import { createLantern, leafShapes } from "../tree"
import { createPond } from "../water"
import { Leaves, Snow } from "../weather"

/* The basin: where it stands, its rim and the water inside. */
const B = new V(0.25, 0, 0)
const RIM = 0.52
const LEVEL = 0.47
const BOWL = 0.3
const OUTER = 0.47
/* The mist closes in: this corner of the garden is small. */
const FOG = { near: 4, far: 16 }
/* Where the overflow's pebbles lie: an ellipse in front of the basin. */
const SEA = { x: 0.15, z: 0.35, rx: 1.05, rz: 0.55 }

function sea(x: number, z: number) {
  return Math.hypot((x - SEA.x) / SEA.rx, (z - SEA.z) / SEA.rz)
}

function mossHeight(x: number, z: number) {
  return (
    0.06 * (fbm2(x * 0.7 + 4, z * 0.7, 3) - 0.5) +
    0.05 * smooth(-z, 0.5, 3) -
    0.035 * (1 - smooth(sea(x, z), 0.75, 1.05))
  )
}

const ground: Ground = {
  height(x, z) {
    const r = Math.hypot(x - B.x, z - B.z)
    if (r < BOWL) return LEVEL - 0.18
    if (r < OUTER) return RIM
    return mossHeight(x, z)
  },
  top: 0.6,
  water: (x, z) => (Math.hypot(x - B.x, z - B.z) < BOWL ? LEVEL : -Infinity),
}

/** The basin's profile, outside up over the rim and down into the bowl. */
function basinGeometry() {
  const profile = [
    [0.43, -0.06],
    [0.47, 0.06],
    [0.49, 0.24],
    [0.475, 0.42],
    [0.45, 0.5],
    [0.41, RIM],
    [0.34, RIM],
    [0.31, 0.505],
    [0.3, 0.47],
    [0.26, 0.4],
    [0.15, 0.33],
    [0.001, 0.31],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const curve = new THREE.SplineCurve(profile)
  const geometry = new THREE.LatheGeometry(curve.getPoints(60), 72)
  // Hewn by hand: the outside swells and dips; the rim stays true.
  const position = geometry.getAttribute("position")
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const r = Math.hypot(x, z)
    if (r < 0.32) continue
    const a = Math.atan2(z, x)
    const outside = smooth(0.5 - y, 0, 0.12) * smooth(r, 0.4, 0.46)
    const k =
      1 +
      outside *
        (0.05 * (fbm2(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + y * 3, 3) - 0.5) +
          0.015 * Math.sin(a * 7 + y * 9))
    position.setXYZ(i, x * k, y, z * k)
  }
  geometry.computeVertexNormals()
  return geometry
}

const streamVertex = /* glsl */ `
varying vec2 vUv;
varying float vFog;
uniform float uFogNear;
uniform float uFogFar;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  gl_Position = projectionMatrix * mv;
}
`
const streamFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColor;
uniform float uFlow;
varying vec2 vUv;
void main() {
  // Bright threads running down the stream, thinning at its edges.
  float across = abs(vUv.y - 0.5) * 2.0;
  float threads = 0.55 + 0.45 * sin(vUv.x * 60.0 - uTime * 24.0 + sin(vUv.y * 12.0) * 2.0);
  float alpha = (1.0 - across * across) * (0.35 + 0.4 * threads) * uFlow;
  gl_FragColor = vec4(uColor * (0.9 + 0.3 * threads), alpha);
  #include <colorspace_fragment>
}
`

export function create(stage: Stage): Spot {
  const { add, materials, wind, air, low } = stage
  const rand = random(31)
  let season: Season = "winter"

  /* Moss, and the stones of the arrangement. */
  const moss = createMoss(stage, {
    width: 26,
    depth: 18,
    density: 9,
    height: mossHeight,
    center: new THREE.Vector2(0, -5),
  })
  const stones = createStones(stage, { moss: 0.6 })
  const at = (x: number, z: number) => mossHeight(x, z)
  for (const spec of [
    // The front stone, where you'd crouch to drink.
    { seed: 610, x: 0.15, z: 0.95, w: 0.62, h: 0.16, d: 0.42, yaw: 0.2 },
    // Stones for a candle and for a pail of warm water, either side.
    { seed: 620, x: -0.62, z: 0.35, w: 0.3, h: 0.26, yaw: 1.1 },
    { seed: 630, x: 1.05, z: 0.42, w: 0.34, h: 0.24, yaw: 2.3 },
    // A larger stone set back on the left, to close the view.
    { seed: 640, x: -2.4, z: -1.6, w: 0.75, h: 0.6, yaw: 0.6 },
  ])
    stones.place({ ...spec, y: at(spec.x, spec.z) })

  /* The basin. */
  const basin = new THREE.Mesh(basinGeometry(), stones.material)
  basin.position.copy(B)
  basin.castShadow = basin.receiveShadow = true
  add(basin)
  const pond = createPond({
    reflect: !low,
    time: wind.uTime,
    wind: wind.uWind,
    ground,
    clarity: 0.7,
    shape: new THREE.CircleGeometry(BOWL + 0.004, 64),
    fog: FOG,
  })
  pond.mesh.position.set(B.x, LEVEL, B.z)
  add(pond.mesh)
  // The water is deep and dark under its skin, where the bowl falls away.
  const depths = new THREE.Mesh(
    new THREE.CircleGeometry(BOWL, 48),
    new THREE.MeshStandardMaterial({
      color: materials.silt.clone().multiplyScalar(0.55),
      roughness: 1,
    })
  )
  depths.rotation.x = -Math.PI / 2
  depths.position.set(B.x, LEVEL - 0.05, B.z)
  add(depths)

  /* The pebbles where the overflow runs. */
  const pebbleCount = low ? 160 : 320
  const pebbles = new THREE.InstancedMesh(
    blob(700, 2, 0.4, 1.5),
    new THREE.MeshStandardMaterial({
      color: materials.stone.clone().multiplyScalar(0.42),
      roughness: 0.38,
    }),
    pebbleCount
  )
  {
    const matrix = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const color = new THREE.Color()
    let placed = 0
    for (let tries = 0; placed < pebbleCount && tries < 4000; tries++) {
      const x = SEA.x + (rand() * 2 - 1) * SEA.rx
      const z = SEA.z + (rand() * 2 - 1) * SEA.rz
      const s = sea(x, z)
      if (s > 1 - 0.25 * rand()) continue
      if (Math.hypot(x - B.x, z - B.z) < OUTER + 0.02) continue
      const size = 0.028 + rand() * 0.03
      q.setFromEuler(e.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5))
      matrix.compose(
        new V(x, mossHeight(x, z) + size * 0.25, z),
        q,
        new V(size * 1.3, size * 0.7, size)
      )
      pebbles.setMatrixAt(placed, matrix)
      pebbles.setColorAt(placed, color.setScalar(0.75 + rand() * 0.5))
      placed++
    }
    pebbles.count = placed
  }
  pebbles.castShadow = pebbles.receiveShadow = true
  add(pebbles)

  /* The spout: a post, and a pipe resting in a crossed pair of canes. */
  const spacing = 0.26
  const cane = bambooMaterial(materials, spacing)
  const dried = bambooMaterial(materials, 0.9, { dry: true })
  const source = new V(-1.45, 0.98, -0.75)
  const mouth = new V(B.x - 0.17, 0.74, B.z - 0.04)
  const rest = source.clone().lerp(mouth, 0.5)
  const flowDir = mouth.clone().sub(source).setY(0).normalize()
  const side = new V(-flowDir.z, 0, flowDir.x)
  const culms = [
    culm(
      cane,
      { radius: 0.05, spacing, closed: true },
      source.clone().setY(at(source.x, source.z) - 0.05),
      source.clone().setY(1.2)
    ),
    culm(cane, { radius: 0.028, spacing, cut: 0.9 }, source, mouth),
    ...[1, -1].map((k) =>
      culm(
        cane,
        { radius: 0.016, spacing },
        rest
          .clone()
          .addScaledVector(side, 0.24 * k)
          .setY(at(rest.x, rest.z) - 0.03),
        rest
          .clone()
          .addScaledVector(side, -0.07 * k)
          .setY(rest.y + 0.09)
      )
    ),
  ]
  add(...culms)
  // A cane fence behind closes the corner.
  add(
    caneFence(dried, {
      from: -4.2,
      to: 4.2,
      z: -2.7,
      height: 0.85,
      base: (x) => mossHeight(x, -2.7),
    })
  )

  /* The stream. */
  const streamPoints: THREE.Vector3[] = []
  const fall = Math.sqrt((2 * (mouth.y - 0.015 - LEVEL)) / 9.8)
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * fall
    streamPoints.push(
      mouth
        .clone()
        .add(new V(0, -0.015, 0))
        .addScaledVector(flowDir, 0.32 * t)
        .setY(mouth.y - 0.015 - 4.9 * t * t)
    )
  }
  const landing = streamPoints[12]!.clone()
  const streamUniforms = {
    uTime: wind.uTime,
    uColor: { value: new THREE.Color() },
    uFlow: { value: 1 },
    uFogNear: { value: FOG.near },
    uFogFar: { value: FOG.far },
  }
  const stream = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(streamPoints),
      24,
      0.007,
      6
    ),
    new THREE.ShaderMaterial({
      vertexShader: streamVertex,
      fragmentShader: streamFragment,
      uniforms: streamUniforms,
      transparent: true,
      depthWrite: false,
    })
  )
  add(stream)

  /* The ladle, laid across the rim. */
  const ladle = new THREE.Group()
  const handle = new THREE.Mesh(
    bambooGeometry({ length: 0.66, radius: 0.007, spacing: 0.9, radial: 8 }),
    dried
  )
  handle.rotation.z = -Math.PI / 2
  const cup = new THREE.Mesh(
    bambooGeometry({
      length: 0.075,
      radius: 0.042,
      spacing: 0.9,
      closed: true,
    }),
    dried
  )
  cup.rotation.x = Math.PI
  cup.position.set(0.68, 0.075, 0)
  ladle.add(handle, cup)
  ladle.position.set(B.x - 0.34, RIM + 0.009, B.z + 0.2)
  ladle.rotation.y = 0.42
  ladle.traverse((o) => {
    o.castShadow = o.receiveShadow = true
  })
  add(ladle)

  /* The lantern, behind and to the right. */
  const lantern = createLantern(materials, stones.material, stones.snowMaterial)
  lantern.group.position.set(1.55, at(1.55, -1.3), -1.3)
  lantern.group.rotation.y = 0.5
  lantern.group.scale.setScalar(0.9)
  add(lantern.group)

  /* Weather. */
  const snow = new Snow(low ? 400 : 1400, 10, pond.ripple, ground)
  add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 40 : 90, leafMaterial, pond.ripple, ground)
  add(leaves.mesh)
  // From a maple overhead, just out of view up and to the right.
  const fallSpots = Array.from(
    { length: 20 },
    () => new V(-0.5 + rand() * 3, 2.2 + rand() * 0.6, -1.4 + rand() * 1.6)
  )

  /* Pointer. */
  const water = new THREE.Plane(new V(0, 1, 0), -LEVEL)
  const floor = new THREE.Plane(new V(0, 1, 0), 0)
  const hit = new V()
  const onWater = (ray: THREE.Ray) =>
    ray.intersectPlane(water, hit) !== null &&
    Math.hypot(hit.x - B.x, hit.z - B.z) < BOWL
  let lastTrail = 0
  let nextDrip = 0

  return {
    view: {
      look: new V(0.1, 0.32, -0.05),
      pitch: 25,
      fit: 2.6,
      near: 3.2,
      far: 5,
      focus: new V(0.2, 0.5, 0),
      shade: { center: new V(0, 0, -0.3), size: 3.2 },
      fog: FOG,
    },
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
      streamUniforms.uColor.value
        .copy(light.sky)
        .lerp(light.light, 0.5)
        .multiplyScalar(0.9 + 0.3 * (1 - light.night))
    },
    step(dt, time, warming) {
      lantern.step(time)
      // The stream's ring where it meets the water, over and over.
      if (time > nextDrip) {
        pond.ripple(
          landing.x + (rand() - 0.5) * 0.01,
          landing.z + (rand() - 0.5) * 0.01,
          0.16 + rand() * 0.06
        )
        nextDrip = time + 0.22 + rand() * 0.12
      }
      if (season === "winter") {
        if (!warming) snow.update(dt, time, air)
      } else {
        const rate =
          (season === "summer" ? 0.04 : 0.22) +
          stage.gust() * (season === "summer" ? 0.2 : 1.2)
        leaves.update(dt, air, rate, fallSpots)
      }
    },
    resize({ height, halfFov, pixels }) {
      pond.resize(pixels.x, pixels.y)
      snow.resize(height, halfFov)
    },
    hover(ray, time) {
      if (!onWater(ray)) return false
      if (time - lastTrail > 0.16 && air.push.velocity.lengthSq() > 0.3) {
        pond.ripple(hit.x, hit.z, 0.25)
        lastTrail = time
      }
      return true
    },
    tap(ray) {
      if (onWater(ray)) pond.ripple(hit.x, hit.z, 0.7)
      else if (!ray.intersectPlane(floor, hit)) return
      const above = new V(hit.x, 1.9, hit.z)
      if (season === "winter") snow.drop(above)
      else leaves.release(above)
    },
    dispose() {
      pond.dispose()
      lantern.dispose()
    },
  }
}

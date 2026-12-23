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
import type { Model } from "../models"
import type { Build, Stage } from "../stage"
import { createLantern, leafShapes } from "../tree"
import { createTurf, drape } from "../turf"
import { createPond, createStream } from "../water"
import { Leaves, Snow } from "../weather"

/* The basin: where it stands, its rim and the water inside. */
const B = new V(0.25, 0, 0)
const RIM = 0.52
const LEVEL = 0.47
const BOWL = 0.3
const OUTER = 0.47
/* The mist closes in: this corner of the garden is small. */
const FOG = { near: 5.2, far: 17 }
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

export function* create(stage: Stage, _choice: unknown, model: Model): Build {
  const { add, materials, wind, air, low } = stage
  const rand = random(31)
  let season: Season = "winter"

  /* Moss, and what stands on it: stones, ferns, the basin and a lantern. */
  const at = (x: number, z: number) => mossHeight(x, z)
  const turf = createTurf(stage, model, {
    width: 26,
    depth: 18,
    center: new THREE.Vector2(0, -5),
    height: mossHeight,
    shade: new THREE.Vector4(-3.2, -2.4, 6.4, 4.4),
    grows: {
      box: new THREE.Box2(
        new THREE.Vector2(-4.8, -2.6),
        new THREE.Vector2(4.8, 2.6)
      ),
      count: 30000,
      at: (x, z) =>
        Math.hypot(x - B.x, z - B.z) < OUTER || sea(x, z) < 0.98
          ? 0
          : (0.35 + 0.65 * smooth(z, -2.2, 0.8)) *
            // Thins out where the mist and the frame take over.
            smooth(4.8 - Math.abs(x), 0, 1.6) *
            smooth(2.6 - z, 0, 0.6),
    },
  })
  yield
  const standing = ["stone_", "basin", "lantern", "fern_"].flatMap((name) =>
    model.take(name)
  )
  for (const mesh of standing) mesh.castShadow = mesh.receiveShadow = true
  add(...standing)
  yield
  const drifts = model.take("snow_")
  for (const mesh of drifts) {
    drape(mesh, 0.8)
    mesh.material = turf.snow
    mesh.castShadow = mesh.receiveShadow = true
  }
  add(...drifts)
  yield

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
      color: materials.silt.clone().multiplyScalar(0.4),
      roughness: 1,
    })
  )
  depths.rotation.x = -Math.PI / 2
  depths.position.set(B.x, LEVEL - 0.05, B.z)
  add(depths)
  yield

  /* The pebbles where the overflow runs. */
  const pebbleCount = low ? 260 : 900
  const pebble = blob(700, low ? 3 : 7, 0.6, 0.9)
  const pebbleMaterial = new THREE.MeshStandardMaterial({
    color: materials.stone,
    roughness: 0.55,
  })
  const pebbles = new THREE.InstancedMesh(pebble, pebbleMaterial, pebbleCount)
  {
    const matrix = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const color = new THREE.Color()
    let placed = 0
    for (let tries = 0; placed < pebbleCount && tries < 12000; tries++) {
      const x = SEA.x + (rand() * 2 - 1) * SEA.rx
      const z = SEA.z + (rand() * 2 - 1) * SEA.rz
      const s = sea(x, z)
      if (s > 1 - 0.25 * rand()) continue
      if (Math.hypot(x - B.x, z - B.z) < OUTER + 0.02) continue
      const size = 0.014 + rand() ** 2 * 0.026
      q.setFromEuler(e.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5))
      matrix.compose(
        new V(x, mossHeight(x, z) + size * 0.25, z),
        q,
        new V(size * 1.3, size * 0.7, size)
      )
      pebbles.setMatrixAt(placed, matrix)
      pebbles.setColorAt(placed, color.setScalar(0.16 + rand() ** 2 * 0.5))
      placed++
    }
    pebbles.count = placed
  }
  pebbles.castShadow = pebbles.receiveShadow = true
  add(pebbles)
  yield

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
  // A clipped hedge behind the fence, and then only mist.
  const hedge = new THREE.PlaneGeometry(16, 1.7, 240, 40)
  {
    const position = hedge.getAttribute("position")
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const v = position.getY(i) / 1.7 + 0.5
      const lump =
        0.22 * fbm2(x * 1.3, v * 2.4 + 5, 4) + 0.1 * fbm2(x * 7, v * 9, 3)
      const over = smooth(v, 0.55, 1)
      position.setXYZ(
        i,
        x,
        1.05 * Math.sin((Math.min(v * 1.25, 1) * Math.PI) / 2) + lump * 0.35,
        -3.05 + lump - over * over * 1.1
      )
    }
    hedge.computeVertexNormals()
    const uv = hedge.getAttribute("uv")
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * 26, uv.getY(i) * 3)
  }
  const hedgeMaterial = turf.turf.clone()
  const hedgeMesh = new THREE.Mesh(hedge, hedgeMaterial)
  hedgeMesh.receiveShadow = true
  add(hedgeMesh)
  const face = hedge.getAttribute("position")
  const facing = hedge.getAttribute("normal")
  turf.plant(9000, (leaf, up) => {
    const i = Math.floor(rand() * face.count)
    leaf.fromBufferAttribute(face, i)
    leaf.x += (rand() - 0.5) * 0.07
    up.fromBufferAttribute(facing, i)
    up.y = Math.abs(up.y) + 0.5
    up.normalize()
    return Math.abs(leaf.x) < 5 ? 2.3 : 0
  })
  // A cane fence in front of it closes the corner.
  add(
    caneFence(dried, {
      from: new THREE.Vector2(-4.2, -2.7),
      to: new THREE.Vector2(4.2, -2.7),
      height: 0.85,
      base: mossHeight,
    })
  )
  yield

  /* The stream. */
  const stream = createStream({
    from: mouth.clone().add(new V(0, -0.015, 0)),
    velocity: flowDir.clone().multiplyScalar(0.32),
    to: LEVEL,
    width: 0.007,
    time: wind.uTime,
    fog: FOG,
  })
  const landing = stream.landing
  add(stream.mesh)
  yield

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
  yield

  /* The lantern, behind and to the right. */
  const lantern = createLantern(materials, turf.snow, turf.snow, true)
  lantern.group.position.set(1.55, at(1.55, -1.3) - 0.02, -1.3)
  lantern.group.rotation.y = 0.5
  lantern.group.scale.setScalar(0.9)
  add(lantern.group)
  yield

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
  yield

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
    bed: { stream: 1, leaves: 0.4 },
    season(next) {
      season = next
      const winter = season === "winter"
      turf.season(season)
      hedgeMaterial.color.copy(turf.turf.color).multiplyScalar(0.55)
      for (const drift of drifts) drift.visible = winter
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
      stream.daylight(light)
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
      if (onWater(ray)) {
        pond.ripple(hit.x, hit.z, 0.7)
        stage.hear("drop", 0.8)
      } else if (!ray.intersectPlane(floor, hit)) return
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

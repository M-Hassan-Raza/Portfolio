/*
 * The home page: a cloud-pruned pine on a small island in a still pond, a
 * snow-viewing lantern and the season's weather.
 *
 * The tree bends to the shared wind in its vertex shader; snow, leaves and
 * petals drift in it on the CPU. Leaves fall the way real ones do: they
 * glide side to side, stall at the end of each swing, and some tumble.
 * Whatever lands on the pond starts a ripple. Click the tree to shake it,
 * the lantern to put it out, the water to touch it.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import type { Build, Stage } from "../stage"
import {
  ISLAND,
  UP,
  V,
  blob,
  fbm2,
  groundHeight,
  island as ground,
  paintTexture,
} from "../kit"
import {
  buildTree,
  createLantern,
  leafShapes,
  scatterFoliage,
  snowCushion,
  sway,
} from "../tree"
import { createPond } from "../water"
import { Leaves, Snow } from "../weather"

const stones = [
  { x: -1.5, z: 1.0, s: 0.42 },
  { x: -2.15, z: 0.35, s: 0.24 },
  { x: 3.55, z: 0.6, s: 0.34 },
  { x: -3.4, z: 1.9, s: 0.28 },
  { x: 0.9, z: 2.1, s: 0.18 },
]
const LANTERN = new V(1.85, 0, 1.25)

export function* create(stage: Stage): Build {
  const { add, materials, wind, air, rand, low } = stage
  let season: Season = "winter"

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
  const islandMesh = new THREE.Mesh(islandGeometry, groundMaterial)
  islandMesh.receiveShadow = true
  add(islandMesh)
  yield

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
    const height = groundHeight(spec.x, spec.z)
    stone.position.set(spec.x, Math.max(height, -0.05) + spec.s * 0.15, spec.z)
    stone.scale.set(spec.s * 1.3, spec.s * 0.7, spec.s)
    stone.rotation.y = index * 1.7
    stone.castShadow = true
    stone.receiveShadow = true
    add(stone)
    const cap = new THREE.Mesh(blob(60 + index, 4, 0.2), snowMaterial)
    cap.position.copy(stone.position).add(new V(0, spec.s * 0.55, 0))
    cap.scale.set(spec.s * 0.95, spec.s * 0.2, spec.s * 0.75)
    cap.rotation.y = stone.rotation.y
    cap.castShadow = true
    cap.receiveShadow = true
    add(cap)
    stoneSnow.push(cap)
  })
  yield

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
  add(trunk)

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
  add(canopy)
  // Leaves let go from the outer, lower edges, where they'd actually fall.
  const fallSpots = foliage.spots
    .filter(
      (spot) =>
        spot.top < 0.75 && Math.hypot(spot.position.x, spot.position.z) > 0.5
    )
    .map((spot) => spot.position)
  yield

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
    add(mesh)
    return { mesh, pad, fill: 1 }
  })
  const fillCushions = () => {
    for (const c of cushions) c.mesh.scale.y = 0.15 + 0.85 * c.fill
  }
  fillCushions()
  yield

  /* The lantern. */
  const lantern = createLantern(materials, stoneMaterial, snowMaterial)
  lantern.group.position.set(
    LANTERN.x,
    groundHeight(LANTERN.x, LANTERN.z) - 0.02,
    LANTERN.z
  )
  lantern.group.rotation.y = 0.35
  add(lantern.group)
  yield

  /* The pond and the weather. */
  const pond = createPond({
    reflect: !low,
    time: wind.uTime,
    wind: wind.uWind,
    ground,
  })
  add(pond.mesh)
  const snow = new Snow(low ? 600 : 2200, 90, pond.ripple, ground)
  add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 70 : 180, leafMaterial, pond.ripple, ground)
  add(leaves.mesh)
  yield

  /* Seasons. */
  const wet = new THREE.Color()
  const paintGround = () => {
    const position = islandGeometry.getAttribute("position")
    const color = islandGeometry.getAttribute("color")
    const winter = season === "winter"
    const base = winter ? materials.snow : materials.moss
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
  yield

  /* Interaction: shake the tree, touch the water, put the lantern out. */
  const canopyCenter = tree.top.clone().add(new V(0, -1.1, 0))
  const plane = new THREE.Plane()
  const hit = new V()
  const drift = new V()
  let lastTrail = 0
  const target = (ray: THREE.Ray) => {
    if (ray.distanceSqToPoint(lantern.center()) < 0.16) return "lantern"
    if (ray.distanceSqToPoint(canopyCenter) < 4.4) return "tree"
    return null
  }
  const shake = () => {
    stage.shake(1.3)
    stage.hear(season === "winter" ? "snow" : "rustle")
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

  return {
    view: {
      look: new V(0, 3.5, 0),
      pitch: -3.9,
      fit: 4.3,
      near: 15.5,
      far: Infinity,
      focus: canopyCenter,
      shade: { center: new V(0, 1.2, 0.3), size: 6.5 },
    },
    bed: { pond: 0.6, leaves: 0.5 },
    season(next, light) {
      season = next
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
      wet.copy(light.horizon).lerp(light.sky, 0.5).multiplyScalar(0.4)
      paintGround()
      paintCanopy()
    },
    daylight(light) {
      pond.daylight(light)
      snow.daylight(light, materials.snow)
      lantern.daylight(light)
    },
    step(dt, time, warming) {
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
        // Gusts strip autumn trees; summer ones barely let go.
        const rate =
          (season === "summer" ? 0.12 : 0.6) +
          stage.gust() * (season === "summer" ? 0.5 : 3.5)
        leaves.update(dt, air, rate, fallSpots)
      }
      lantern.step(time)
    },
    resize({ height, halfFov, pixels }) {
      pond.resize(pixels.x, pixels.y)
      snow.resize(height, halfFov)
    },
    hover(ray, time) {
      // A quick stroke over the water trails ripples behind the cursor.
      plane.set(UP, 0)
      if (
        time - lastTrail > 0.16 &&
        air.push.velocity.lengthSq() > 0.5 &&
        ray.intersectPlane(plane, hit)
      ) {
        pond.ripple(hit.x, hit.z, 0.22)
        lastTrail = time
      }
      return target(ray) !== null
    },
    tap(ray) {
      const what = target(ray)
      if (what === "tree") shake()
      else if (what === "lantern") {
        lantern.toggle()
        stage.hear("puff")
      } else {
        plane.set(UP, 0)
        if (!ray.intersectPlane(plane, hit)) return
        pond.ripple(hit.x, hit.z, 1)
        stage.hear("drop")
      }
    },
    dispose() {
      pond.dispose()
      lantern.dispose()
      // Only the shapes not on show are left to free; the stage frees the rest.
      for (const geometry of Object.values(canopyGeometry))
        if (geometry !== canopy.geometry) geometry.dispose()
    },
  }
}

/*
 * Books: the edge of a veranda, looking out. Weathered boards, a flat
 * stone to step down on, stepping stones away across the moss, and a
 * maple reaching in overhead, its shade moving on the boards. Two books
 * lie where someone left off reading; after dark the room's lamp throws
 * its light out across the boards.
 *
 * Point at the branches to stir them; tap to shake down a few leaves.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import type { Ground } from "../kit"
import { V, fbm2, noiseGlsl, taperedTube } from "../kit"
import { createMoss } from "../moss"
import type { Build, Stage } from "../stage"
import { createStones } from "../stones"
import { createCat } from "../cat"
import { leafShapes, sway } from "../tree"
import { Leaves, Snow } from "../weather"

const FOG = { near: 4, far: 18 }
/* The veranda: its boards run along x; the garden edge is at z = EDGE. */
const DECK = 0.42
const EDGE = 0.45
const BOARD = 0.15

function mossHeight(x: number, z: number) {
  return (
    0.06 * (fbm2(x * 0.6 + 1, z * 0.6, 3) - 0.5) + 0.04 * Math.max(-z, 0) * 0.3
  )
}

const ground: Ground = {
  height: (x, z) => (z > EDGE ? DECK : mossHeight(x, z)),
  top: DECK + 0.05,
  water: () => -Infinity,
}

export function* create(stage: Stage): Build {
  const { add, materials, wind, air, low } = stage
  const rand = random(71)
  let season: Season = "winter"

  /* The garden. */
  const moss = createMoss(stage, {
    width: 30,
    depth: 40,
    density: 7,
    height: mossHeight,
    center: new THREE.Vector2(0, -14),
  })
  const stones = createStones(stage, { moss: 0.55 })
  // The stone to step down on, then a path away across the moss.
  stones.place({
    seed: 1000,
    x: 0.1,
    z: 0.05,
    w: 0.36,
    h: 0.28,
    d: 0.24,
    yaw: 0.1,
  })
  ;[
    { x: -0.25, z: -0.62, w: 0.2 },
    { x: 0.2, z: -1.15, w: 0.18 },
    { x: -0.1, z: -1.7, w: 0.19 },
    { x: 0.35, z: -2.25, w: 0.17 },
    { x: 0.05, z: -2.85, w: 0.18 },
  ].forEach((spec, i) =>
    stones.place({
      seed: 1010 + i * 3,
      ...spec,
      h: 0.07,
      d: spec.w * 0.8,
      y: mossHeight(spec.x, spec.z) - 0.035,
      yaw: rand() * Math.PI,
    })
  )
  for (const spec of [
    { seed: 1040, x: -2.1, z: -1.4, w: 0.42, h: 0.42 },
    { seed: 1050, x: -1.55, z: -1.15, w: 0.18, h: 0.14 },
    { seed: 1060, x: 2.0, z: -2.4, w: 0.5, h: 0.32 },
  ])
    stones.place({ ...spec, y: mossHeight(spec.x, spec.z), yaw: rand() * 3 })
  yield

  /* The veranda: boards drawn per pixel on one deck, a nosing, a dark under. */
  const woodUniforms = { uBoard: { value: BOARD } }
  const deckMaterial = new THREE.MeshStandardMaterial({
    color: materials.wood,
    roughness: 0.72,
  })
  deckMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, woodUniforms)
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWood;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWood = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
uniform float uBoard;
varying vec3 vWood;
${noiseGlsl}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
float row = vWood.z / uBoard;
float board = floor(row);
float across = fract(row);
float detail = 1.0 - smoothstep(0.12, 0.4, fwidth(row));
// Long grain, a little different on every board, worn paler where walked.
float grain = gardenNoise(vec2(vWood.x * 1.6 + board * 13.0, across * 9.0 + board));
float streak = gardenNoise(vec2(vWood.x * 0.35 + board * 5.0, across * 40.0));
diffuseColor.rgb *= (0.8 + 0.3 * gardenHash(vec2(board, 1.0))) * mix(1.0, 0.7 + 0.5 * grain * streak, detail);
diffuseColor.rgb *= 1.0 + 0.1 * smoothstep(0.6, 1.0, gardenFbm(vWood.xz * vec2(0.8, 2.0)));
// The gap between boards, and the end joints where boards meet.
float gap = smoothstep(0.06, 0.02, min(across, 1.0 - across)) * detail;
float joint = smoothstep(0.012, 0.0, abs(fract(vWood.x / 2.4 + gardenHash(vec2(board, 7.0))) - 0.5) - 0.497) * detail;
diffuseColor.rgb *= 1.0 - 0.75 * max(gap, joint);`
      )
  }
  deckMaterial.customProgramCacheKey = () => "veranda-deck"
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.05, 2.6),
    deckMaterial
  )
  deck.position.set(0, DECK - 0.025, EDGE + 1.3)
  const nosing = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.09, 0.08),
    deckMaterial
  )
  nosing.position.set(0, DECK - 0.04, EDGE + 0.03)
  const under = new THREE.Mesh(
    new THREE.BoxGeometry(14, DECK, 2.5),
    new THREE.MeshStandardMaterial({
      color: materials.wood.clone().multiplyScalar(0.18),
      roughness: 1,
    })
  )
  under.position.set(0, DECK / 2 - 0.06, EDGE + 1.35)
  for (const mesh of [deck, nosing, under]) {
    mesh.castShadow = mesh.receiveShadow = true
    add(mesh)
  }
  yield

  /* Lamplight from the room behind, out across the boards after dark. */
  const lamp = new THREE.SpotLight(materials.glow, 0, 9, 0.75, 0.8, 1.2)
  lamp.position.set(-0.6, 1.5, 3.4)
  lamp.target.position.set(-0.3, 0, -0.6)
  add(lamp, lamp.target)
  yield

  /* Two books, one on the other. */
  const pages = new THREE.MeshStandardMaterial({
    color: materials.koi.white,
    roughness: 0.9,
  })
  const book = (w: number, h: number, d: number, cover: THREE.Color) => {
    const coverMaterial = new THREE.MeshStandardMaterial({
      color: cover,
      roughness: 0.7,
    })
    // The spine and boards in cloth; the three open edges show the pages.
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
      pages,
      coverMaterial,
      coverMaterial,
      coverMaterial,
      pages,
      pages,
    ])
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  const lower = book(0.25, 0.04, 0.18, materials.canopy.winter[2]!)
  lower.position.set(-1.05, DECK + 0.02, EDGE + 0.55)
  lower.rotation.y = 0.25
  const upper = book(
    0.21,
    0.03,
    0.15,
    materials.koi.red.clone().multiplyScalar(0.62)
  )
  upper.position.set(-1.03, DECK + 0.055, EDGE + 0.54)
  upper.rotation.y = -0.18
  add(lower, upper)

  yield

  /* The cat, who lives here. */
  const cat = yield* createCat(stage)
  cat.group.position.set(0.6, DECK, EDGE + 0.62)
  cat.group.rotation.y = -0.12
  yield

  /* The maple, reaching in from out of view above and to the left. */
  const barkMaterial = sway(
    new THREE.MeshStandardMaterial({ color: materials.bark, roughness: 0.9 }),
    wind
  )
  const limbs: THREE.CatmullRomCurve3[] = [
    new THREE.CatmullRomCurve3([
      new V(-4.2, 3.3, -1.7),
      new V(-2.6, 2.25, -1.2),
      new V(-1.3, 1.9, -0.95),
      new V(0.2, 1.8, -0.85),
      new V(1.4, 1.92, -1.15),
    ]),
    new THREE.CatmullRomCurve3([
      new V(-2.4, 2.32, -1.25),
      new V(-1.9, 1.9, -0.5),
      new V(-1.3, 1.66, -0.1),
      new V(-0.6, 1.6, 0.12),
    ]),
    new THREE.CatmullRomCurve3([
      new V(-0.9, 1.9, -0.92),
      new V(-0.4, 2.05, -1.8),
      new V(0.5, 2.15, -2.6),
    ]),
  ]
  const radii = [0.09, 0.05, 0.045]
  limbs.forEach((curve, i) => {
    const mesh = new THREE.Mesh(
      taperedTube(curve, 60, 10, radii[i]!, radii[i]! * 0.25),
      barkMaterial
    )
    mesh.castShadow = true
    add(mesh)
  })
  // Leaves gather in tiers along the outer part of each limb, hanging down.
  const leafGeometry = leafShapes.maple()
  const leafMaterial = sway(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }),
    wind,
    true
  )
  const spots: THREE.Vector3[] = []
  const per = low ? 60 : 110
  limbs.forEach((curve, i) => {
    const count = per * (i === 0 ? 1.6 : 1)
    for (let k = 0; k < count; k++) {
      const t = 0.3 + 0.7 * Math.sqrt(rand())
      const p = curve.getPointAt(t)
      const spread = 0.25 + 0.35 * t
      spots.push(
        p.add(
          new V(
            (rand() - 0.5) * spread * 2,
            -rand() * 0.35 - 0.02,
            (rand() - 0.5) * spread * 2
          )
        )
      )
    }
  })
  const canopy = new THREE.InstancedMesh(
    leafGeometry,
    leafMaterial,
    spots.length
  )
  {
    const matrix = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    spots.forEach((p, i) => {
      q.setFromEuler(
        e.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9)
      )
      const s = 1.5 + rand() * 0.8
      matrix.compose(p, q, new V(s, s, s))
      canopy.setMatrixAt(i, matrix)
    })
  }
  canopy.castShadow = true
  canopy.customDepthMaterial = sway(new THREE.MeshDepthMaterial(), wind, true)
  add(canopy)
  yield

  /* Weather. */
  const snow = new Snow(low ? 400 : 1400, 0, () => {}, ground)
  add(snow.points)
  const fallMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 50 : 120, fallMaterial, () => {}, ground)
  add(leaves.mesh)
  const fallSpots = spots.filter((_, i) => i % 7 === 0)

  const recolorCanopy = () => {
    const palette =
      season === "spring"
        ? materials.canopy.summer.map((c) => c.clone().multiplyScalar(1.18))
        : materials.canopy[season === "summer" ? "summer" : "autumn"]
    const color = new THREE.Color()
    for (let i = 0; i < spots.length; i++) {
      color
        .copy(palette[i % palette.length]!)
        .multiplyScalar(0.8 + rand() * 0.35)
      canopy.setColorAt(i, color)
    }
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true
  }

  const sphere = new THREE.Sphere(new V(-0.6, 1.7, -0.7), 1.6)

  return {
    view: {
      look: new V(0, 0.4, -0.05),
      pitch: 24,
      fit: 2.5,
      near: 3.4,
      far: 7,
      focus: new V(-0.3, 1.2, -0.4),
      shade: { center: new V(-0.3, 0, -0.2), size: 3.6 },
      fog: FOG,
    },
    bed: { leaves: 0.8 },
    season(next) {
      season = next
      const winter = season === "winter"
      moss.season(season)
      stones.season(season)
      canopy.visible = !winter
      snow.points.visible = winter
      leaves.mesh.visible = !winter
      leaves.clear()
      leaves.mesh.geometry.dispose()
      leaves.mesh.geometry = leafShapes.maple()
      leaves.recolor(
        season === "autumn" ? materials.canopy.autumn : materials.canopy.summer
      )
      if (!winter) recolorCanopy()
    },
    daylight(light) {
      snow.daylight(light, materials.snow)
      lamp.intensity = 7 * light.night
    },
    step(dt, time, warming) {
      if (!warming) cat.step(dt, time)
      if (season === "winter") {
        if (!warming) snow.update(dt, time, air)
      } else {
        const rate =
          (season === "autumn" ? 0.5 : 0.04) +
          stage.gust() * (season === "autumn" ? 2 : 0.2)
        leaves.update(dt, air, rate, fallSpots)
      }
    },
    resize({ height, halfFov }) {
      snow.resize(height, halfFov)
    },
    hover(ray) {
      return (
        cat.under(ray) || (season !== "winter" && ray.intersectsSphere(sphere))
      )
    },
    tap(ray) {
      if (cat.under(ray)) {
        cat.touch()
        return
      }
      if (season === "winter" || !ray.intersectsSphere(sphere)) return
      stage.shake(0.5)
      stage.hear("rustle", 0.7)
      for (let k = 0; k < 5; k++)
        leaves.release(spots[Math.floor(rand() * spots.length)]!)
    },
    dispose() {},
  }
}

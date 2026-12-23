/*
 * About: a path through a bamboo grove, between brushwood fences, into
 * the mist. The culms bend together in the wind and each sways in its own
 * time; point at one and it gives way, tap it and it shakes down leaves.
 *
 * The bending is done in the vertex shader from the shared wind and a
 * small spring per culm, kept on the CPU and passed in a texture, so the
 * leaves high up move with the culm that holds them.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { bambooGeometry, bambooMaterial, caneFence } from "../bamboo"
import type { Ground } from "../kit"
import { V, fbm2, paintTexture, noiseGlsl, snowGlsl } from "../kit"
import type { Build, Stage } from "../stage"
import { createFox } from "../fox"
import { createShafts } from "../shafts"
import { Leaves, Snow } from "../weather"

const FOG = { near: 5, far: 24 }
/* The path: its middle runs from the camera into the grove, a little left. */
const PATH = { width: 0.85, slant: 0.07 }
/** The middle of the path at depth z. The floor's shader draws the same line. */
const pathAt = (z: number) => z * PATH.slant - 0.1

function floor(x: number, z: number) {
  return 0.05 * (fbm2(x * 0.5, z * 0.5, 3) - 0.5)
}

const ground: Ground = { height: floor, top: 0.1, water: () => -Infinity }

const bendGlsl = /* glsl */ `
uniform float uTime;
uniform vec2 uWind;
uniform sampler2D uPush;
// How far a culm rooted at root has moved at height h.
vec2 culmBend(vec2 root, float index, float h) {
  float phase = fract(sin(dot(root, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  float k = h / 9.0;
  k *= k;
  vec2 sway = uWind * 10.0 * (0.8 + 0.2 * sin(uTime * 0.6 + phase));
  sway += 0.07 * vec2(sin(uTime * 0.8 + phase), cos(uTime * 0.67 + phase * 1.3));
  vec2 push = texelFetch(uPush, ivec2(int(index), 0), 0).xy;
  return (sway + push) * k;
}
`

/** A bamboo leaf: long, narrow, pointed, lying along +x. */
function leafGeometry() {
  const shape = new THREE.Shape()
  const L = 0.2
  const W = 0.018
  shape.moveTo(0, 0)
  shape.bezierCurveTo(L * 0.2, W * 1.2, L * 0.6, W, L, 0)
  shape.bezierCurveTo(L * 0.6, -W, L * 0.2, -W * 1.2, 0, 0)
  const geometry = new THREE.ShapeGeometry(shape, 6)
  geometry.rotateX(-Math.PI / 2)
  // Droop towards the tip.
  const position = geometry.getAttribute("position")
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    position.setY(i, -1.2 * x * x)
  }
  geometry.computeVertexNormals()
  return geometry
}

export function* create(stage: Stage): Build {
  const { add, materials, wind, air, low } = stage
  const rand = random(51)
  let season: Season = "winter"

  /* The floor: fallen leaves either side of a packed path. */
  const floorUniforms = {
    uLitter: {
      value: materials.bamboo
        .clone()
        .lerp(materials.wood, 0.6)
        .multiplyScalar(0.8),
    },
    uPath: {
      value: materials.wood
        .clone()
        .lerp(materials.gravel, 0.4)
        .multiplyScalar(0.85),
    },
    uSnow: { value: materials.snow },
    uSnowy: { value: 0 },
    uSlant: { value: PATH.slant },
    uWidth: { value: PATH.width },
  }
  const floorMaterial = new THREE.MeshStandardMaterial({ roughness: 1 })
  floorMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, floorUniforms)
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFloor;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvFloor = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
uniform vec3 uLitter;
uniform vec3 uPath;
uniform vec3 uSnow;
uniform float uSnowy;
uniform float uSlant;
uniform float uWidth;
varying vec3 vFloor;
${noiseGlsl}${snowGlsl}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
vec2 fp = vFloor.xz;
float fine = 1.0 - smoothstep(0.2, 0.6, fwidth(fp.x * 30.0));
float n = gardenFbm(fp * 1.3);
// Leaves lie in drifts, each one catching the light its own way.
vec3 litter = uLitter * (0.7 + 0.45 * n) * (0.85 + 0.3 * mix(0.5, gardenNoise(fp * vec2(30.0, 9.0)), fine));
vec3 path = uPath * (0.86 + 0.2 * n) * (0.92 + 0.16 * mix(0.5, gardenHash(floor(fp * 40.0)), fine));
float side = abs(fp.x - (fp.y * uSlant - 0.1)) - uWidth;
float onPath = 1.0 - smoothstep(-0.1, 0.12 + 0.1 * n, side);
vec3 c = mix(litter, path, onPath);
// Snow lies everywhere but the trodden middle of the path.
c = mix(c, gardenSnow(uSnow, vFloor, cameraPosition), uSnowy * (1.0 - 0.35 * onPath * (1.0 - smoothstep(0.0, uWidth, abs(side + uWidth)))));
diffuseColor.rgb = c;`
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
normal = normalize(mix(normal, (viewMatrix * vec4(gardenDrift(fp), 0.0)).xyz, 0.55 * uSnowy));`
      )
  }
  floorMaterial.customProgramCacheKey = () => "grove-floor"
  const floorGeometry = new THREE.PlaneGeometry(40, 64, 80, 128)
  floorGeometry.rotateX(-Math.PI / 2)
  floorGeometry.translate(0, 0, -28)
  {
    const position = floorGeometry.getAttribute("position")
    for (let i = 0; i < position.count; i++)
      position.setY(i, floor(position.getX(i), position.getZ(i)))
    floorGeometry.computeVertexNormals()
  }
  const floorMesh = new THREE.Mesh(floorGeometry, floorMaterial)
  floorMesh.receiveShadow = true
  add(floorMesh)
  yield

  /* Brushwood fences either side of the path. */
  const dried = bambooMaterial(materials, 0.3, { dry: true })
  for (const side of [-1, 1]) {
    const x = (z: number) => pathAt(z) + side * (PATH.width + 0.25)
    add(
      caneFence(dried, {
        from: new THREE.Vector2(x(3), 3),
        to: new THREE.Vector2(x(-16), -16),
        height: 0.8,
        base: floor,
      })
    )
  }
  yield

  /* The culms. */
  type Culm = { x: number; z: number; scale: number; lean: THREE.Vector2 }
  const culms: Culm[] = []
  const want = low ? 150 : 300
  for (let tries = 0; culms.length < want && tries < 6000; tries++) {
    const z = 3 - rand() * 26
    const x = (rand() * 2 - 1) * (7 + -z * 0.25)
    const fromPath = Math.abs(x - pathAt(z)) - PATH.width
    if (fromPath < 0.55 + rand() * 0.6) continue
    // Grown in clumps: thin where the noise says so.
    if (fbm2(x * 0.35 + 7, z * 0.35, 2) < 0.38 + rand() * 0.18) continue
    if (culms.some((c) => Math.hypot(c.x - x, c.z - z) < 0.32)) continue
    culms.push({
      x,
      z,
      scale: 0.8 + rand() * 0.45,
      lean: new THREE.Vector2((rand() - 0.5) * 0.06, (rand() - 0.5) * 0.06),
    })
  }
  const N = culms.length
  const push = new Float32Array(N * 4)
  const pushTexture = new THREE.DataTexture(
    push,
    N,
    1,
    THREE.RGBAFormat,
    THREE.FloatType
  )
  pushTexture.needsUpdate = true
  const bendUniforms = {
    uTime: wind.uTime,
    uWind: wind.uWind,
    uPush: { value: pushTexture },
  }
  const LENGTH = 9
  const SPACING = 0.42
  const culmMaterial = bambooMaterial(materials, SPACING, {
    vertex(shader) {
      Object.assign(shader.uniforms, bendUniforms)
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${bendGlsl}`)
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `#include <begin_vertex>
float culmScale = length(instanceMatrix[0].xyz);
transformed.xz += culmBend(instanceMatrix[3].xz, float(gl_InstanceID), position.y * culmScale) / culmScale;`
        )
    },
  })
  const culmMesh = new THREE.InstancedMesh(
    bambooGeometry({
      length: LENGTH,
      radius: 0.05,
      spacing: SPACING,
      radial: low ? 8 : 12,
    }),
    culmMaterial,
    N
  )
  {
    const matrix = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const color = new THREE.Color()
    culms.forEach((c, i) => {
      q.setFromEuler(e.set(c.lean.y, 0, c.lean.x))
      matrix.compose(new V(c.x, -0.05, c.z), q, new V().setScalar(c.scale))
      culmMesh.setMatrixAt(i, matrix)
      // Young culms are brighter; old ones dull towards olive.
      culmMesh.setColorAt(i, color.setScalar(0.75 + rand() * 0.4))
    })
  }
  culmMesh.castShadow = culmMesh.receiveShadow = true
  culmMesh.frustumCulled = false
  add(culmMesh)
  yield

  /* Leaves, in fans at the ends of twigs, high up. */
  const fans: { culm: number; at: THREE.Vector3; dir: number }[] = []
  culms.forEach((c, i) => {
    const top = LENGTH * c.scale
    for (let y = 3.4 + rand() * 0.5; y < top - 0.2; y += SPACING * c.scale) {
      if (rand() < 0.35) continue
      const dir = rand() * Math.PI * 2
      const reach = 0.25 + rand() * 0.45 * (1 - (y / top) * 0.5)
      fans.push({
        culm: i,
        at: new V(
          c.x + Math.cos(dir) * reach,
          y + 0.15,
          c.z + Math.sin(dir) * reach
        ),
        dir,
      })
    }
  })
  const PER_FAN = low ? 4 : 6
  const leafCount = fans.length * PER_FAN
  const leafGeo = leafGeometry()
  const roots = new Float32Array(leafCount * 3)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.55,
  })
  leafMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bendUniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute vec3 aRoot;\n${bendGlsl}`
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
mvPosition.xz += culmBend(aRoot.xy, aRoot.z, mvPosition.y);
float seed = dot(instanceMatrix[3].xyz, vec3(17.1, 9.3, 13.7));
mvPosition.y += 0.01 * sin(uTime * 4.0 + seed) * (0.4 + length(uWind) * 12.0);
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`
      )
  }
  leafMaterial.customProgramCacheKey = () => "grove-leaf"
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMaterial, leafCount)
  {
    const matrix = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    let k = 0
    for (const fan of fans) {
      const c = culms[fan.culm]!
      for (let j = 0; j < PER_FAN; j++) {
        const yaw = -fan.dir + (j / (PER_FAN - 1) - 0.5) * 1.6 + rand() * 0.2
        q.setFromEuler(e.set(0, yaw, -0.5 - rand() * 0.5, "YZX"))
        const s = 0.8 + rand() * 0.5
        matrix.compose(fan.at, q, new V(s, s, s))
        leafMesh.setMatrixAt(k, matrix)
        roots[k * 3] = c.x
        roots[k * 3 + 1] = c.z
        roots[k * 3 + 2] = fan.culm
        k++
      }
    }
  }
  leafGeo.setAttribute("aRoot", new THREE.InstancedBufferAttribute(roots, 3))
  leafMesh.castShadow = true
  leafMesh.frustumCulled = false
  add(leafMesh)
  yield

  /* Weather: snow, and old leaves let go. */
  const snow = new Snow(low ? 500 : 1600, 0, () => {}, ground)
  add(snow.points)
  const fallMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.7,
  })
  const falling = new Leaves(low ? 50 : 110, fallMaterial, () => {}, ground)
  falling.mesh.geometry.dispose()
  falling.mesh.geometry = leafGeometry()
  add(falling.mesh)
  const fallSpots = Array.from({ length: 30 }, () => {
    const c = culms[Math.floor(rand() * N)]!
    return new V(c.x, 3.6 + rand() * 1.5, c.z)
  })
  yield

  /* Sun and moonlight through the canopy, and what comes out at night. */
  const shafts = createShafts(
    stage,
    [
      { x: -1.4, z: -2.6, width: 0.5 },
      { x: 0.5, z: -4.2, width: 0.75 },
      { x: -2.6, z: -5.4, width: 0.9 },
      { x: 1.9, z: -5.8, width: 0.6 },
      { x: -0.5, z: -7.4, width: 1.1 },
      { x: -4.4, z: -7.8, width: 0.9 },
      { x: 3.6, z: -8.6, width: 1.2 },
      { x: 0.9, z: -10.8, width: 1.3 },
      { x: -2.4, z: -12, width: 1.5 },
    ],
    { length: 8, strength: 0.085 }
  )
  // Mist where the path ends, so the ground dissolves instead of stopping.
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 9),
    new THREE.MeshBasicMaterial({
      map: paintTexture(
        8,
        64,
        (_, v) => 1.25 * Math.exp(-(((v - 0.5) / 0.2) ** 2)),
        "alpha"
      ),
      transparent: true,
      depthWrite: false,
      fog: false,
    })
  )
  haze.position.set(0, 0.9, -19)
  haze.renderOrder = 1
  add(haze)
  const fox = yield* createFox(stage, { at: pathAt, height: floor })
  let night = 0

  yield

  /* Springs: each culm gives way under the pointer and swings back. */
  const offset = new Float32Array(N * 2)
  const velocity = new Float32Array(N * 2)
  let springing = false
  const springs = (dt: number) => {
    if (!springing) return
    let moving = false
    for (let i = 0; i < N; i++) {
      for (let a = 0; a < 2; a++) {
        const o = i * 2 + a
        velocity[o] = velocity[o]! + (-offset[o]! * 5 - velocity[o]! * 1.1) * dt
        offset[o] = offset[o]! + velocity[o] * dt
        push[i * 4 + a] = offset[o]!
        if (Math.abs(offset[o]) > 1e-4 || Math.abs(velocity[o]) > 1e-4)
          moving = true
      }
    }
    pushTexture.needsUpdate = true
    springing = moving
  }
  /** The culm nearest the ray, and how far along the ray it is. */
  const closest = new V()
  const onRay = new V()
  const pick = (ray: THREE.Ray) => {
    let best = -1
    let bestDistance = 0.35
    let along = 0
    for (let i = 0; i < N; i++) {
      const c = culms[i]!
      // The ray's closest approach to the culm's axis, between 0.3 and 5 up.
      const a = new THREE.Ray(new V(c.x, 0, c.z), new V(0, 1, 0))
      const d2 = ray.distanceSqToSegment(
        a.origin,
        a.origin.clone().setY(5),
        onRay,
        closest
      )
      const d = Math.sqrt(d2) / (1 + ray.origin.distanceTo(onRay) * 0.04)
      if (d < bestDistance && closest.y > 0.3) {
        bestDistance = d
        best = i
        along = ray.origin.distanceTo(onRay)
      }
    }
    return { index: best, along }
  }
  const lastDir = new V()
  let hasLast = false

  return {
    view: {
      look: new V(-0.2, 1.55, -4),
      pitch: 3,
      fit: 3.4,
      near: 5,
      far: 6.5,
      focus: new V(0, 1.5, -1.5),
      shade: { center: new V(-0.3, 0, -3.5), size: 8 },
      fog: FOG,
    },
    bed: { leaves: 1 },
    season(next) {
      season = next
      const winter = season === "winter"
      floorUniforms.uSnowy.value = winter ? 1 : 0
      snow.points.visible = winter
      // Bamboo stays green all year; spring is its autumn, when old leaves drop.
      leafMaterial.color
        .copy(materials.canopy.summer[1]!)
        .lerp(materials.bamboo, 0.3)
        .multiplyScalar(season === "spring" ? 1.08 : 0.92)
      falling.clear()
      falling.recolor(
        materials.canopy.summer.map((c) =>
          c.clone().lerp(materials.canopy.autumn[1]!, 0.55)
        )
      )
      falling.mesh.visible = !winter
    },
    daylight(light) {
      night = light.night
      haze.material.color.copy(light.horizon)
      shafts.daylight(light)
      snow.daylight(light, materials.snow)
    },
    step(dt, time, warming) {
      springs(dt)
      if (!warming) fox.step(dt, time, night)
      if (season === "winter") {
        if (!warming) snow.update(dt, time, air)
      } else {
        const rate =
          (season === "spring" ? 0.6 : 0.12) +
          stage.gust() * (season === "spring" ? 2.5 : 0.8)
        falling.update(dt, air, rate, fallSpots)
      }
    },
    resize({ height, halfFov }) {
      snow.resize(height, halfFov)
    },
    hover(ray) {
      const { index, along } = pick(ray)
      if (hasLast && index >= 0) {
        // The pointer's sideways sweep at the culm's distance, as a push.
        const sweep = ray.direction
          .clone()
          .sub(lastDir)
          .multiplyScalar(along * 2.2)
        velocity[index * 2] = velocity[index * 2]! + sweep.x * 4
        velocity[index * 2 + 1] = velocity[index * 2 + 1]! + sweep.z * 4
        springing = true
      }
      lastDir.copy(ray.direction)
      hasLast = true
      return index >= 0
    },
    tap(ray) {
      const { index } = pick(ray)
      if (index < 0) return
      const c = culms[index]!
      const a = rand() * Math.PI * 2
      velocity[index * 2] = velocity[index * 2]! + Math.cos(a) * 0.9
      velocity[index * 2 + 1] = velocity[index * 2 + 1]! + Math.sin(a) * 0.9
      springing = true
      stage.hear("rustle", 0.7)
      if (season !== "winter")
        for (let k = 0; k < 6; k++)
          falling.release(
            new V(
              c.x + (rand() - 0.5) * 0.8,
              3.2 + rand() * 1.4,
              c.z + (rand() - 0.5) * 0.8
            )
          )
    },
    dispose() {
      pushTexture.dispose()
    },
  }
}

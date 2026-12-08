/*
 * Work: a raked gravel garden. Stone groups sit on moss in a sea of
 * gravel, raked in rings around each group and straight everywhere else.
 *
 * The raking is drawn in the gravel's shader: each groove is a height
 * worked out per pixel, lit through its slope, and faded out where it would
 * be finer than a pixel. Drag across the gravel to rake your own lines;
 * tap to drop a pebble's rings. Both settle back into the pattern within
 * half a minute, the way a garden gets raked again every morning.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import type { Ground } from "../kit"
import { V, blob, fbm2, flatShape, smooth } from "../kit"
import type { Spot, Stage } from "../stage"
import { leafShapes } from "../tree"
import { Leaves, Snow } from "../weather"

const SPACING = 0.1
const RAKE = 0.3

/* Stone groups: where they stand, how far the moss reaches, their stones. */
const groups = [
  {
    x: -3.4,
    z: -1.8,
    reach: 1.0,
    stones: [
      { x: -0.1, z: -0.1, w: 0.6, h: 1.1 },
      { x: 0.55, z: 0.3, w: 0.42, h: 0.5 },
      { x: -0.6, z: 0.38, w: 0.32, h: 0.3 },
    ],
  },
  {
    x: 2.4,
    z: -3.2,
    reach: 0.85,
    stones: [
      { x: 0, z: 0, w: 0.65, h: 0.6 },
      { x: 0.55, z: 0.32, w: 0.32, h: 0.28 },
    ],
  },
  {
    x: 5.2,
    z: 0.4,
    reach: 0.7,
    stones: [
      { x: -0.1, z: -0.1, w: 0.58, h: 0.38 },
      { x: 0.5, z: 0.4, w: 0.24, h: 0.26 },
    ],
  },
  { x: -0.4, z: 0.9, reach: 0.48, stones: [{ x: 0, z: 0, w: 0.45, h: 0.2 }] },
]

const ground: Ground = { height: () => 0.004, top: 0.05 }

/* The area the cursor can rake, and the texture that remembers it. */
const AREA = { x: -10, z: -7, w: 20, d: 11 }
const RAKE_W = 512
const RAKE_H = 256
const TAPS = 4

/** A stone cleaved by a few planes, so it has faces and edges, not just lumps. */
function rock(seed: number) {
  const geometry = blob(seed, 5, 0.55, 2.6)
  const r = random(seed + 1)
  const cuts = Array.from({ length: 5 }, () => {
    const a = r() * Math.PI * 2
    const tilt = 0.2 + r() * 1.1
    return {
      normal: new V(
        Math.cos(a) * Math.sin(tilt),
        Math.cos(tilt),
        Math.sin(a) * Math.sin(tilt)
      ),
      depth: 0.62 + r() * 0.25,
    }
  })
  const position = geometry.getAttribute("position")
  const p = new V()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    for (const { normal, depth } of cuts) {
      const over = p.dot(normal) - depth
      if (over > 0) p.addScaledVector(normal, -over)
    }
    position.setXYZ(i, p.x, p.y, p.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

const gravelGlsl = /* glsl */ `
uniform vec3 uGroups[${groups.length}];
uniform sampler2D uRake;
uniform vec4 uRakeArea;
uniform vec4 uTaps[${TAPS}];
uniform float uTime;
uniform float uSnow;
uniform vec3 uSnowColor;
varying vec3 vGravel;
const float SPACING = ${SPACING.toFixed(3)};
const float RAKE = ${RAKE.toFixed(3)};
float ridge(float phase) { return 0.5 + 0.5 * cos(6.2831853 * phase); }
float gravelPhase(vec2 p) {
  float d = 1e3;
  for (int i = 0; i < ${groups.length}; i++)
    d = min(d, length(p - uGroups[i].xy) - uGroups[i].z);
  // Rings around the stones out to a dozen grooves, straight lines beyond.
  return (d < 1.2 ? max(d, 0.0) : p.y) / SPACING;
}
// The groove height at p, and how freshly raked it is there.
float gravelHeight(vec2 p, out float fresh) {
  float h = ridge(gravelPhase(p));
  vec4 rake = texture2D(uRake, (p - uRakeArea.xy) / uRakeArea.zw);
  h = mix(h, ridge((rake.g * 2.0 - 1.0) * RAKE / SPACING), rake.r);
  fresh = rake.r;
  for (int i = 0; i < ${TAPS}; i++) {
    vec4 t = uTaps[i];
    float age = uTime - t.z;
    if (age < 0.0 || age > 40.0) continue;
    float r = length(p - t.xy);
    float k = exp(-age / 10.0) * (1.0 - smoothstep(0.4, 0.55, r)) * smoothstep(0.0, 0.4, age);
    h = mix(h, ridge(r / SPACING + 0.5), k);
    fresh = max(fresh, k);
  }
  return h;
}
float gravelHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
`

export function create(stage: Stage): Spot {
  const { add, materials, wind, air, low } = stage
  const rand = random(11)
  let season: Season = "winter"

  /* The gravel. */
  const rakeData = new Uint8Array(RAKE_W * RAKE_H * 4)
  const rakeTexture = new THREE.DataTexture(rakeData, RAKE_W, RAKE_H)
  rakeTexture.magFilter = rakeTexture.minFilter = THREE.LinearFilter
  rakeTexture.needsUpdate = true
  const taps = Array.from(
    { length: TAPS },
    () => new THREE.Vector4(0, 0, -99, 0)
  )
  let tapCursor = 0
  const snowCover = { value: 0 }
  const gravelMaterial = new THREE.MeshStandardMaterial({
    color: materials.gravel,
    roughness: 0.95,
  })
  gravelMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uGroups: {
        value: groups.map((g) => new V(g.x, g.z, g.reach)),
      },
      uRake: { value: rakeTexture },
      uRakeArea: {
        value: new THREE.Vector4(AREA.x, AREA.z, AREA.w, AREA.d),
      },
      uTaps: { value: taps },
      uTime: wind.uTime,
      uSnow: snowCover,
      uSnowColor: { value: materials.snow },
    })
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGravel;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvGravel = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${gravelGlsl}`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
vec2 gp = vGravel.xz;
// Grooves finer than a pixel would only shimmer: fade them with distance.
float fade = 1.0 - smoothstep(0.25, 0.7, fwidth(gravelPhase(gp)));
float e = 0.012;
float fresh;
float unused;
float h0 = gravelHeight(gp, fresh);
float hx = gravelHeight(gp + vec2(e, 0.0), unused);
float hz = gravelHeight(gp + vec2(0.0, e), unused);
// Fresh raking cuts deeper, and turns up gravel the weather hasn't paled.
float depth = 0.018 * fade * (1.0 - 0.6 * uSnow) * (1.0 + 0.8 * fresh);
vec3 gravelNormal = vec3(-(hx - h0) / e * depth, 1.0, -(hz - h0) / e * depth);
// Each stone of gravel catches the light a little differently.
vec2 cell = floor(gp * 45.0);
float grain = 1.0 - smoothstep(0.3, 0.9, fwidth(gp.x * 45.0));
gravelNormal.xz += (vec2(gravelHash(cell), gravelHash(cell + 7.0)) - 0.5) * 0.35 * grain;
gravelNormal = normalize(gravelNormal);
diffuseColor.rgb *= (0.9 + 0.2 * gravelHash(cell + 3.0) * grain) * (0.8 + 0.2 * mix(1.0, h0, fade));
// Snow lies thicker on the ridges, so the raking still shows through it.
diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, uSnow * (0.55 + 0.4 * mix(1.0, h0, fade)) * (1.0 - 0.6 * fresh));
diffuseColor.rgb *= 1.0 - 0.14 * fresh * (1.0 - h0 * fade);`
      )
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(gravelNormal, 0.0)).xyz);"
      )
  }
  gravelMaterial.customProgramCacheKey = () => "gravel"
  const field = new THREE.Mesh(new THREE.PlaneGeometry(44, 26), gravelMaterial)
  field.rotation.x = -Math.PI / 2
  field.position.z = 2
  field.receiveShadow = true
  add(field)

  /* Stones on moss. */
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: materials.stone.clone().multiplyScalar(0.82),
    roughness: 0.9,
  })
  const mossMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
  })
  const snowMaterial = new THREE.MeshPhysicalMaterial({
    color: materials.snow,
    roughness: 0.78,
    sheen: 0.6,
    sheenRoughness: 0.55,
  })
  const caps: THREE.Mesh[] = []
  const collars: THREE.Mesh[] = []
  groups.forEach((group, g) => {
    const wobble = random(300 + g)
    const phases = [wobble() * 6, wobble() * 6, wobble() * 6]
    const collar = new THREE.Mesh(
      flatShape(
        (a) =>
          0.88 +
          0.06 * Math.sin(a * 3 + phases[0]!) +
          0.04 * Math.sin(a * 5 + phases[1]!) +
          0.03 * Math.sin(a * 9 + phases[2]!),
        96,
        group.reach
      ),
      mossMaterial
    )
    // A low mound, not a disc: lift the middle.
    const position = collar.geometry.getAttribute("position")
    for (let i = 0; i < position.count; i++) {
      const r = Math.hypot(position.getX(i), position.getZ(i)) / group.reach
      position.setY(i, 0.07 * smooth(1 - r, 0, 0.5))
    }
    collar.geometry.computeVertexNormals()
    collar.geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(new Float32Array(position.count * 3), 3)
    )
    collar.position.set(group.x, 0.005, group.z)
    collar.receiveShadow = true
    add(collar)
    collars.push(collar)
    group.stones.forEach((spec, s) => {
      const stone = new THREE.Mesh(rock(400 + g * 10 + s), stoneMaterial)
      stone.position.set(group.x + spec.x, spec.h * 0.32, group.z + spec.z)
      stone.scale.set(spec.w, spec.h * 0.75, spec.w * 0.8)
      stone.rotation.set(0, wobble() * Math.PI, (wobble() - 0.5) * 0.12)
      stone.castShadow = stone.receiveShadow = true
      add(stone)
      const cap = new THREE.Mesh(blob(500 + g * 10 + s, 4, 0.2), snowMaterial)
      cap.position.copy(stone.position).add(new V(0, spec.h * 0.62, 0))
      cap.scale.set(spec.w * 0.75, spec.w * 0.16, spec.w * 0.6)
      cap.rotation.y = stone.rotation.y
      add(cap)
      caps.push(cap)
    })
  })

  /* Weather. */
  const snow = new Snow(low ? 500 : 1800, 0, () => {}, ground)
  add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 50 : 120, leafMaterial, () => {}, ground)
  add(leaves.mesh)
  // From a maple just out of view, upwind to the left.
  const fallSpots = Array.from(
    { length: 24 },
    () => new V(-13 + rand() * 8, 3.5 + rand() * 1.5, -6 + rand() * 7)
  )

  /* Seasons. */
  const paintCollars = () => {
    const winter = season === "winter"
    const c = new THREE.Color()
    for (const collar of collars) {
      const position = collar.geometry.getAttribute("position")
      const color = collar.geometry.getAttribute("color")
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i) + collar.position.x
        const z = position.getZ(i) + collar.position.z
        const n = fbm2(x * 4, z * 4, 3)
        c.copy(materials.moss).multiplyScalar(0.7 + 0.45 * n)
        if (winter) c.lerp(materials.snow, 0.55 + 0.35 * n)
        color.setXYZ(i, c.r, c.g, c.b)
      }
      color.needsUpdate = true
    }
  }

  /* Raking. */
  let rakeLive = false
  let rakeClock = 0
  const last = { x: 0, z: 0, at: -1 }
  const stamp = (cx: number, cz: number, nx: number, nz: number) => {
    const px = (x: number) => ((x - AREA.x) / AREA.w) * RAKE_W
    const pz = (z: number) => ((z - AREA.z) / AREA.d) * RAKE_H
    const r = RAKE * 1.1
    const x0 = Math.max(0, Math.floor(px(cx - r)))
    const x1 = Math.min(RAKE_W - 1, Math.ceil(px(cx + r)))
    const z0 = Math.max(0, Math.floor(pz(cz - r)))
    const z1 = Math.min(RAKE_H - 1, Math.ceil(pz(cz + r)))
    for (let j = z0; j <= z1; j++) {
      for (let i = x0; i <= x1; i++) {
        const wx = AREA.x + ((i + 0.5) / RAKE_W) * AREA.w - cx
        const wz = AREA.z + ((j + 0.5) / RAKE_H) * AREA.d - cz
        if (wx * wx + wz * wz > r * r) continue
        const across = (wx * nx + wz * nz) / RAKE
        const strength = 1 - smooth(Math.abs(across), 0.8, 1.05)
        const o = (j * RAKE_W + i) * 4
        const k = Math.round(strength * 255)
        if (k <= rakeData[o]! * 0.6) continue
        rakeData[o] = Math.max(rakeData[o]!, k)
        rakeData[o + 1] = Math.round(
          (0.5 + 0.5 * THREE.MathUtils.clamp(across, -1, 1)) * 255
        )
      }
    }
    rakeLive = true
    rakeTexture.needsUpdate = true
  }
  const rakeTo = (x: number, z: number, time: number) => {
    if (time - last.at > 0.25) {
      Object.assign(last, { x, z, at: time })
      return
    }
    const dx = x - last.x
    const dz = z - last.z
    const length = Math.hypot(dx, dz)
    if (length < 0.03) return
    const steps = Math.ceil(length / 0.04)
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      stamp(last.x + dx * t, last.z + dz * t, -dz / length, dx / length)
    }
    Object.assign(last, { x, z, at: time })
  }
  const relax = (dt: number) => {
    const keep = Math.exp(-dt / 12)
    let any = false
    for (let o = 0; o < rakeData.length; o += 4) {
      const r = rakeData[o]!
      if (!r) continue
      const next = Math.floor(r * keep)
      rakeData[o] = next
      if (next) any = true
    }
    rakeLive = any
    rakeTexture.needsUpdate = true
  }

  const plane = new THREE.Plane(new V(0, 1, 0), 0)
  const hit = new V()
  const onGravel = (ray: THREE.Ray) =>
    ray.intersectPlane(plane, hit) !== null &&
    hit.z > AREA.z &&
    hit.z < AREA.z + AREA.d &&
    Math.abs(hit.x) < AREA.w / 2 &&
    groups.every((g) => Math.hypot(hit.x - g.x, hit.z - g.z) > g.reach)

  return {
    view: {
      look: new V(0, 0, -0.6),
      pitch: 34,
      fit: 5.5,
      near: 8,
      far: 10.5,
      focus: new V(0, 0.5, -0.6),
      shade: { center: new V(0, 0, -1.4), size: 9 },
    },
    season(next) {
      season = next
      const winter = season === "winter"
      for (const cap of caps) cap.visible = winter
      snowCover.value = winter ? 1 : 0
      snow.points.visible = winter
      leaves.mesh.visible = !winter
      leaves.clear()
      leaves.mesh.geometry.dispose()
      leaves.mesh.geometry =
        season === "spring" ? leafShapes.petal() : leafShapes.maple()
      leaves.recolor(materials.canopy[season])
      paintCollars()
    },
    daylight(light) {
      snow.daylight(light, materials.snow)
    },
    step(dt, time, warming) {
      if (season === "winter") {
        if (!warming) snow.update(dt, time, air)
      } else {
        const rate =
          (season === "summer" ? 0.06 : 0.4) +
          stage.gust() * (season === "summer" ? 0.3 : 2.2)
        leaves.update(dt, air, rate, fallSpots)
      }
      if (rakeLive) {
        rakeClock += dt
        if (rakeClock > 0.2) {
          relax(rakeClock)
          rakeClock = 0
        }
      }
    },
    resize({ height, halfFov }) {
      snow.resize(height, halfFov)
    },
    hover(ray, time) {
      if (!onGravel(ray)) return false
      rakeTo(hit.x, hit.z, time)
      return true
    },
    tap(ray) {
      if (!onGravel(ray)) return
      taps[tapCursor]!.set(hit.x, hit.z, wind.uTime.value, 1)
      tapCursor = (tapCursor + 1) % TAPS
    },
    dispose() {
      rakeTexture.dispose()
    },
  }
}

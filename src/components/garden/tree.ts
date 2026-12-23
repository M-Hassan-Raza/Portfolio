/* The tree, its foliage and snow, the wind that bends them, and the lantern. */
import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Materials } from "./kit"
import {
  UP,
  V,
  blob,
  flatShape,
  fbm2,
  groundHeight,
  lerp,
  paintTexture,
  taperedTube,
} from "./kit"
import type { Daylight } from "./sky"

/* ── Wind in the vertex shader ─────────────────────────────────────────── */

export type WindUniforms = {
  uTime: { value: number }
  uWind: { value: THREE.Vector2 }
  uShake: { value: number }
}

const windGlsl = /* glsl */ `
uniform float uTime;
uniform vec2 uWind;
uniform float uShake;
vec3 gardenWind(vec3 p) {
  float h = clamp((p.y - 0.7) / 3.4, 0.0, 1.0);
  float reach = length(p.xz);
  float w = h * h * 0.85 + 0.05 * reach * reach * h;
  float t = uTime;
  vec2 sway = uWind * w * (0.75 + 0.25 * sin(t * 1.1 + p.x * 0.5 + p.z * 0.4));
  sway += w * 0.012 * vec2(sin(t * 1.9 + p.z * 1.3), cos(t * 1.6 + p.x * 1.1));
  sway += w * uShake * 0.05 * vec2(sin(t * 21.0 + p.y * 3.0), cos(t * 17.0 + p.y * 2.0));
  return vec3(sway.x, -0.3 * dot(sway, sway), sway.y);
}
`

/** Makes a material bend in the shared wind. Instanced foliage also flutters. */
export function sway<T extends THREE.Material>(
  material: T,
  uniforms: WindUniforms,
  flutter = false
) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${windGlsl}`)
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
  ${
    flutter
      ? "float seed = dot(instanceMatrix[3].xyz, vec3(17.1, 9.3, 13.7));\n  mvPosition.y += 0.012 * sin(uTime * 5.0 + seed) * (0.35 + length(uWind) * 9.0);"
      : ""
  }
#endif
mvPosition.xyz += gardenWind(mvPosition.xyz);
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`
      )
  }
  material.customProgramCacheKey = () => `garden-wind-${flutter}`
  return material
}

export const leafShapes = {
  /** Japanese maple: five pointed lobes, a stem notch. */
  maple: () =>
    flatShape(
      (a) => {
        const lobe = Math.pow(Math.abs(Math.cos(2.5 * (a - Math.PI / 2))), 3)
        const stem = Math.exp(-Math.pow((a - (3 * Math.PI) / 2) * 3, 2))
        return 0.42 + 0.58 * lobe * (1 - 0.35 * stem) - 0.3 * stem
      },
      80,
      0.11
    ),
  /** A cherry blossom: five round petals, each with a notch. */
  blossom: () =>
    flatShape(
      (a) => {
        const petal = Math.pow(Math.abs(Math.cos(2.5 * a)), 0.5)
        const notch = Math.pow(Math.abs(Math.cos(2.5 * a)), 40)
        return 0.35 + 0.65 * petal - 0.18 * notch
      },
      90,
      0.075
    ),
  /** One petal, for falling. */
  petal: () =>
    flatShape(
      (a) => {
        const notch =
          Math.exp(-Math.pow(a * 5, 2)) +
          Math.exp(-Math.pow((a - Math.PI * 2) * 5, 2))
        return (0.6 + 0.4 * Math.abs(Math.cos(a))) * (1 - 0.25 * notch)
      },
      40,
      0.05
    ),
  /** A pine tuft: needles fanning out from one point. */
  needles: () => {
    const parts: THREE.BufferGeometry[] = []
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + 0.3 * Math.sin(k * 3.1)
      const length = 0.14 + 0.05 * Math.sin(k * 7.3)
      const tip = new V(
        Math.cos(a) * length,
        0.045 - 0.03 * Math.abs(Math.sin(k * 2.3)),
        Math.sin(a) * length
      )
      const side = new V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.009)
      const g = new THREE.BufferGeometry().setFromPoints([
        side.clone(),
        side.clone().negate(),
        tip,
      ])
      g.setIndex([0, 1, 2])
      parts.push(g)
    }
    const merged = mergeGeometries(parts)
    merged.computeVertexNormals()
    // Needles catch light from above.
    const normal = merged.getAttribute("normal")
    for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0)
    return merged
  },
}

/* ── The tree ──────────────────────────────────────────────────────────── */

export type Pad = { center: THREE.Vector3; radii: THREE.Vector3; yaw: number }

export function buildTree(rand: () => number) {
  const bark: THREE.BufferGeometry[] = []
  const pads: Pad[] = []
  const base = groundHeight(0, 0) - 0.12

  const trunk = new THREE.CatmullRomCurve3(
    [
      new V(0, base, 0),
      new V(0.2, base + 0.9, 0.08),
      new V(-0.14, base + 1.8, -0.05),
      new V(0.18, base + 2.7, 0.06),
      new V(0.02, base + 3.55, 0),
    ],
    false,
    "catmullrom",
    0.5
  )
  bark.push(taperedTube(trunk, 120, 28, 0.3, 0.06))

  // Roots flare into the ground.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rand() * 0.4
    const out = new V(Math.cos(a), 0, Math.sin(a))
    const root = new THREE.CatmullRomCurve3([
      new V(0, base + 0.35, 0).addScaledVector(out, 0.06),
      new V(0, base + 0.16, 0).addScaledVector(out, 0.3),
      new V(0, base - 0.02, 0).addScaledVector(out, 0.62 + rand() * 0.2),
    ])
    bark.push(taperedTube(root, 20, 14, 0.15, 0.02))
  }

  const addBranch = (
    origin: THREE.Vector3,
    angle: number,
    length: number,
    r0: number,
    depth: number
  ) => {
    const dir = new V(Math.cos(angle), 0, Math.sin(angle))
    const side = new V(-dir.z, 0, dir.x)
    const lift = 0.22 + rand() * 0.18
    const end = origin
      .clone()
      .addScaledVector(dir, length)
      .add(new V(0, lift * 0.9, 0))
    const curve = new THREE.CatmullRomCurve3([
      origin,
      origin
        .clone()
        .addScaledVector(dir, length * 0.32)
        .add(new V(0, lift, 0))
        .addScaledVector(side, (rand() - 0.5) * 0.25),
      origin
        .clone()
        .addScaledVector(dir, length * 0.68)
        .add(new V(0, lift * 0.35, 0))
        .addScaledVector(side, (rand() - 0.5) * 0.3),
      end,
    ])
    bark.push(taperedTube(curve, 40, 14, r0, r0 * 0.35))
    const spread = length * 0.4 + 0.25
    pads.push({
      center: end.clone().add(new V(0, 0.1, 0)),
      radii: new V(
        spread,
        0.17 + rand() * 0.06,
        spread * (0.78 + rand() * 0.15)
      ),
      yaw: angle + (rand() - 0.5) * 0.6,
    })
    if (depth === 0 && length > 1.15) {
      const fork = curve.getPointAt(0.45)
      addBranch(
        fork,
        angle + (rand() < 0.5 ? 1 : -1) * (0.7 + rand() * 0.4),
        length * 0.5,
        r0 * 0.55,
        1
      )
    }
  }

  const count = 8
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1)
    const origin = trunk.getPointAt(0.3 + 0.6 * k)
    const angle = i * 2.39996 + rand() * 0.5
    addBranch(
      origin,
      angle,
      lerp(2.0, 0.85, k) * (0.85 + rand() * 0.3),
      lerp(0.1, 0.045, k),
      0
    )
  }
  const top = trunk.getPointAt(1)
  pads.push({
    center: top.clone().add(new V(0, 0.14, 0)),
    radii: new V(0.72, 0.26, 0.62),
    yaw: 0.4,
  })

  return { bark: mergeGeometries(bark), pads, top }
}

export type Foliage = {
  /** Where each canopy instance sits, its height in its pad (0 low, 1 top). */
  spots: { position: THREE.Vector3; shade: number; top: number }[]
  matrices: THREE.Matrix4[]
}

export function scatterFoliage(
  pads: Pad[],
  rand: () => number,
  density: number
): Foliage {
  const spots: Foliage["spots"] = []
  const matrices: THREE.Matrix4[] = []
  const q = new THREE.Quaternion()
  const spin = new THREE.Quaternion()
  const normal = new V()
  const scale = new V()
  for (const pad of pads) {
    const count = Math.round(density * pad.radii.x * pad.radii.z)
    const cos = Math.cos(pad.yaw)
    const sin = Math.sin(pad.yaw)
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(rand())
      const a = rand() * Math.PI * 2
      const lx = Math.cos(a) * r
      const lz = Math.sin(a) * r
      const dome = Math.sqrt(Math.max(1 - r * r, 0))
      const ly = dome * (rand() < 0.8 ? 0.3 + 0.7 * rand() : -0.6 * rand())
      const x = lx * pad.radii.x
      const z = lz * pad.radii.z
      const position = new V(
        pad.center.x + x * cos - z * sin,
        pad.center.y + ly * pad.radii.y,
        pad.center.z + x * sin + z * cos
      )
      normal
        .set(lx / pad.radii.x, ly / pad.radii.y, lz / pad.radii.z)
        .normalize()
        .lerp(UP, 0.55)
        .normalize()
      q.setFromUnitVectors(UP, normal)
      spin.setFromAxisAngle(UP, rand() * Math.PI * 2)
      q.multiply(spin)
      const s = 0.85 + rand() * 0.5
      scale.set(s, s, s)
      matrices.push(new THREE.Matrix4().compose(position, q, scale))
      spots.push({
        position,
        shade: 0.5 + (0.5 * (ly + 0.6)) / 1.6,
        top: (ly + 0.6) / 1.6,
      })
    }
  }
  return { spots, matrices }
}

/* ── The lantern ───────────────────────────────────────────────────────── */

export function buildLantern(
  stone: THREE.Material,
  glow: THREE.Material,
  snow: THREE.Material
) {
  const group = new THREE.Group()
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    y: number
  ) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = y
    mesh.castShadow = material !== glow
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  // Three splayed legs: the snow-viewing lantern's stance.
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2
    const out = new V(Math.cos(a), 0, Math.sin(a))
    const leg = new THREE.CatmullRomCurve3([
      out.clone().multiplyScalar(0.34),
      out
        .clone()
        .multiplyScalar(0.26)
        .add(new V(0, 0.2, 0)),
      out
        .clone()
        .multiplyScalar(0.13)
        .add(new V(0, 0.34, 0)),
    ])
    const mesh = new THREE.Mesh(taperedTube(leg, 16, 12, 0.045, 0.035), stone)
    mesh.castShadow = true
    group.add(mesh)
  }
  add(new THREE.CylinderGeometry(0.2, 0.24, 0.07, 6), stone, 0.36)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    const post = add(new THREE.BoxGeometry(0.035, 0.19, 0.035), stone, 0.49)
    post.position.x = Math.cos(a) * 0.15
    post.position.z = Math.sin(a) * 0.15
    post.rotation.y = -a
  }
  add(new THREE.CylinderGeometry(0.125, 0.125, 0.17, 6), glow, 0.49)
  add(new THREE.CylinderGeometry(0.47, 0.45, 0.035, 6), stone, 0.6)
  add(new THREE.CylinderGeometry(0.07, 0.47, 0.13, 6), stone, 0.68)
  add(new THREE.SphereGeometry(0.06, 32, 24), stone, 0.79)
  const cap = add(blob(11, 4, 0.2), snow, 0.715)
  cap.scale.set(0.4, 0.075, 0.4)
  const ledge = add(blob(12, 4, 0.2), snow, 0.4)
  ledge.scale.set(0.2, 0.03, 0.2)
  const tuft = add(blob(13, 3, 0.4), snow, 0.83)
  tuft.scale.set(0.07, 0.04, 0.07)
  return { group, snow: [cap, ledge, tuft] }
}

/**
 * A lit snow-viewing lantern: the stone, a candle glow that flickers, the
 * light it throws into the snow and a halo in the mist. Clicking it puts it
 * out; brighter as night falls.
 */
export function createLantern(
  materials: Materials,
  stone: THREE.Material,
  snow: THREE.Material,
  /** A carved one that brings its own stone and snow, and only needs a flame. */
  carved = false
) {
  const glowMaterial = new THREE.MeshBasicMaterial()
  const { group, snow: caps } = carved
    ? { group: new THREE.Group(), snow: [] }
    : buildLantern(stone, glowMaterial, snow)
  if (carved) {
    const paper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.122, 0.122, 0.15, 6),
      glowMaterial
    )
    paper.position.y = 0.52
    paper.rotation.y = Math.PI / 6
    group.add(paper)
  }
  const light = new THREE.PointLight(0xffffff, 1, 6, 1.6)
  light.position.set(0, 0.49, 0)
  group.add(light)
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
  halo.position.copy(light.position)
  halo.scale.setScalar(1.5)
  group.add(halo)
  let lit = true
  let night = 0
  let flicker = 1
  const apply = () => {
    const on = lit ? 1 : 0
    glowMaterial.color
      .copy(lit ? materials.glow : materials.stone)
      .multiplyScalar(lit ? 1 + 1.6 * night : 0.45)
    light.color.copy(materials.glow)
    light.intensity = on * lerp(0.35, 3.2, night) * flicker
    halo.material.color.copy(materials.glow)
    halo.material.opacity = on * lerp(0.12, 0.75, night) * flicker
  }
  const center = new V()
  return {
    group,
    /** Snow that sits on the lantern, shown only in winter. */
    snow: caps,
    /** Where the flame is, for aiming at it. */
    center: () => light.getWorldPosition(center),
    toggle() {
      lit = !lit
      apply()
    },
    daylight(daylight: Daylight) {
      night = daylight.night
      apply()
    },
    step(time: number) {
      if (!lit) return
      flicker =
        0.94 + 0.04 * Math.sin(time * 7.3) + 0.02 * Math.sin(time * 13.1)
      apply()
    },
    dispose() {
      glowMaterial.dispose()
      haloTexture.dispose()
      halo.material.dispose()
    },
  }
}

/* ── Snow on the pads ──────────────────────────────────────────────────── */

/**
 * A soft cushion of snow lying on one foliage pad: thickest in the middle,
 * lumpy, thinning and drooping at the rim so needles show through the edge.
 * The mesh's origin sits inside the pad, so scaling it on y makes the snow
 * thin out (a shake) and fill back in (more snowfall).
 */
export function snowCushion(pad: Pad, seed: number) {
  const rings = 14
  const segments = 72
  const positions: number[] = []
  const indices: number[] = []
  const cos = Math.cos(pad.yaw)
  const sin = Math.sin(pad.yaw)
  const base = pad.radii.y * 0.55
  for (let i = 0; i <= rings; i++) {
    const r = i / rings
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2
      // A wobbly rim: snow never ends on a clean ellipse.
      const rim =
        0.86 +
        0.1 * (fbm2(Math.cos(a) * 1.8 + seed, Math.sin(a) * 1.8, 3) - 0.5) * 2
      const rr = r * rim
      const lx = Math.cos(a) * rr * pad.radii.x
      const lz = Math.sin(a) * rr * pad.radii.z
      const dome = Math.sqrt(Math.max(1 - rr * rr, 0))
      const lumps = 0.7 + 0.6 * fbm2(lx * 3.2 + seed * 7, lz * 3.2 - seed, 3)
      const thickness = 0.13 * Math.pow(1 - r * r, 0.55) * lumps
      const y = pad.radii.y * 0.82 * dome + thickness - base - 0.05 * r * r
      positions.push(lx * cos - lz * sin, y, lx * sin + lz * cos)
    }
  }
  positions.push(0, pad.radii.y * 0.82 + 0.13 - base, 0)
  const center = (rings + 1) * segments
  for (let j = 0; j < segments; j++) {
    const n = (j + 1) % segments
    indices.push(center, n, j)
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const n = (j + 1) % segments
      const a = i * segments + j
      const b = i * segments + n
      const c = (i + 1) * segments + n
      const d = (i + 1) * segments + j
      indices.push(a, b, d, b, c, d)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const origin = pad.center.clone().add(new V(0, base, 0))
  return { geometry, origin }
}

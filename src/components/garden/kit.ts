/*
 * Shared helpers for the garden: seeded randomness, the island's shape,
 * token colours, small textures and the procedural geometry the other parts
 * build from.
 */
import * as THREE from "three"
import type { Season } from "@/lib/garden"
import { random } from "@/lib/random"
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"

export const V = THREE.Vector3
export const UP = new V(0, 1, 0)
export const ISLAND = 3.3
export const FOG_NEAR = 14
export const FOG_FAR = 95
export const lerp = THREE.MathUtils.lerp
export const smooth = THREE.MathUtils.smoothstep

/** Smooth 2D value noise in [0, 1], for textures and terrain built on the CPU. */
export function noise2(x: number, y: number) {
  const hash = (i: number, j: number) => {
    const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return h - Math.floor(h)
  }
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  return lerp(
    lerp(hash(i, j), hash(i + 1, j), u),
    lerp(hash(i, j + 1), hash(i + 1, j + 1), u),
    v
  )
}

export function fbm2(x: number, y: number, octaves = 4) {
  let sum = 0
  let amp = 0.5
  let total = 0
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(x, y)
    total += amp
    x = x * 2.03 + 17.1
    y = y * 2.03 + 3.7
    amp *= 0.5
  }
  return sum / total
}

/** Height of the island at (x, z). Below zero is pond. */
export function groundHeight(x: number, z: number) {
  const angle = Math.atan2(z, x)
  // An irregular shore: no garden island is a perfect circle.
  const r =
    Math.hypot(x, z) *
    (1 + 0.07 * Math.sin(angle * 3 + 1) + 0.04 * Math.sin(angle * 5 + 2))
  const t = Math.min(r / (ISLAND * 1.12), 1)
  const swell = 0.03 * Math.sin(x * 2.1) * Math.sin(z * 1.7) * (1 - t)
  return 0.46 * Math.pow(Math.cos((t * Math.PI) / 2), 1.4) - 0.1 + swell
}

/**
 * What falling things land on: its height at (x, z), its highest point,
 * above which nothing can be touching it, and the water's surface at (x, z)
 * where there is water; -Infinity where there is none. Without `water`,
 * a pond's surface lies at zero everywhere.
 */
export type Ground = {
  height: (x: number, z: number) => number
  top: number
  water?: (x: number, z: number) => number
}

/** The water's surface at (x, z), or -Infinity where it's dry. */
export function waterAt(ground: Ground, x: number, z: number) {
  return ground.water ? ground.water(x, z) : 0
}

/** The home island. */
export const island: Ground = { height: groundHeight, top: 0.4 }

/** Reads a CSS colour token, whatever its syntax, as a linear three.js colour. */
export function tokenReader() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const context = canvas.getContext("2d", { willReadFrequently: true })
  const style = getComputedStyle(document.documentElement)
  return (name: string) => {
    const color = new THREE.Color()
    if (!context) return color
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = "#000"
    context.fillStyle = style.getPropertyValue(name).trim() || "#000"
    context.fillRect(0, 0, 1, 1)
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data
    return color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
  }
}

/** Value noise for shaders: gardenHash, gardenNoise and gardenFbm, in [0, 1]. */
export const noiseGlsl = /* glsl */ `
float gardenHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float gardenNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(gardenHash(i), gardenHash(i + vec2(1.0, 0.0)), f.x),
    mix(gardenHash(i + vec2(0.0, 1.0)), gardenHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float gardenFbm(vec2 p) {
  return gardenNoise(p) * 0.5 + gardenNoise(p * 2.03 + 7.1) * 0.3 + gardenNoise(p * 4.01 + 3.7) * 0.2;
}
`

/**
 * Lying snow, for any ground's shader (needs noiseGlsl): its colour with a few
 * crystals catching the light as you move, and the slope of its drifts.
 */
export const snowGlsl = /* glsl */ `
vec3 gardenSnow(vec3 snow, vec3 at, vec3 eye) {
  vec2 p = at.xz + at.y * 0.6;
  float soft = gardenFbm(p * 1.7);
  vec3 c = snow * (0.93 + 0.07 * soft);
  // Hollows hold a little of the sky.
  c *= mix(vec3(0.93, 0.96, 1.0), vec3(1.0), smoothstep(0.3, 0.65, soft));
  vec2 cell = floor(p * 70.0);
  float near = 1.0 - smoothstep(0.35, 0.9, fwidth(p.x * 70.0));
  float turn = gardenHash(cell) * 40.0 + dot(normalize(eye - at), vec3(31.0, 17.0, 23.0));
  float glint = step(0.955, gardenHash(cell + 11.0)) * pow(0.5 + 0.5 * sin(turn), 24.0);
  return c * (1.0 + 2.6 * glint * near);
}
vec3 gardenDrift(vec2 p) {
  float e = 0.06;
  float h = gardenFbm(p * 0.9) + 0.22 * gardenNoise(p * 5.0);
  float hx = gardenFbm((p + vec2(e, 0.0)) * 0.9) + 0.22 * gardenNoise((p + vec2(e, 0.0)) * 5.0);
  float hz = gardenFbm((p + vec2(0.0, e)) * 0.9) + 0.22 * gardenNoise((p + vec2(0.0, e)) * 5.0);
  return normalize(vec3((h - hx) / e * 0.24, 1.0, (h - hz) / e * 0.24));
}
`

/** A grey texture painted per pixel: value(u, v) in [0, 1] becomes alpha or grey. */
export function paintTexture(
  width: number,
  height: number,
  value: (u: number, v: number) => number,
  as: "alpha" | "grey"
) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (context) {
    const image = context.createImageData(width, height)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const k = Math.round(
          255 * Math.min(Math.max(value(x / width, y / height), 0), 1)
        )
        const o = (y * width + x) * 4
        image.data[o] =
          image.data[o + 1] =
          image.data[o + 2] =
            as === "alpha" ? 255 : k
        image.data[o + 3] = as === "alpha" ? k : 255
      }
    }
    context.putImageData(image, 0, 0)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

/** A tube along a curve that narrows from r0 to r1, with a little irregularity. */
export function taperedTube(
  curve: THREE.Curve<THREE.Vector3>,
  segments: number,
  radial: number,
  r0: number,
  r1: number
) {
  const frames = curve.computeFrenetFrames(segments, false)
  const length = curve.getLength()
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const point = new V()
  const normal = new V()
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    curve.getPointAt(t, point)
    const radius =
      lerp(r0, r1, Math.pow(t, 0.8)) * (1 + 0.07 * Math.sin(t * 23))
    const N = frames.normals[i]!
    const B = frames.binormals[i]!
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * Math.PI * 2
      const sin = Math.sin(v)
      const cos = -Math.cos(v)
      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      )
      normal.normalize()
      // Gnarled: ridges that twist slowly along the wood.
      const bump =
        1 + 0.06 * Math.sin(v * 3 + t * 9) + 0.035 * Math.sin(v * 7 - t * 15)
      positions.push(
        point.x + normal.x * radius * bump,
        point.y + normal.y * radius * bump,
        point.z + normal.z * radius * bump
      )
      normals.push(normal.x, normal.y, normal.z)
      uvs.push(j / radial, (t * length) / 1.6)
    }
  }
  for (let j = 1; j <= radial; j++) {
    for (let i = 1; i <= segments; i++) {
      const a = (radial + 1) * (i - 1) + (j - 1)
      const b = (radial + 1) * i + (j - 1)
      const c = (radial + 1) * i + j
      const d = (radial + 1) * (i - 1) + j
      indices.push(a, b, d, b, c, d)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

/** A flat outline in the XZ plane, facing up, from a polar radius function. */
export function flatShape(
  radius: (angle: number) => number,
  steps: number,
  size: number
) {
  const shape = new THREE.Shape()
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const r = radius(a) * size
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  const geometry = new THREE.ShapeGeometry(shape)
  geometry.rotateX(-Math.PI / 2)
  // A slight cup, so leaves catch the light unevenly.
  const position = geometry.getAttribute("position")
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    position.setY(i, (x * x + z * z) * (0.18 / size))
  }
  geometry.computeVertexNormals()
  return geometry
}

/** A soft lumpy blob, flat underneath: snow caps, stones, mounds. */
export function blob(seed: number, detail = 4, flatten = 0.3, rough = 1) {
  const rand = random(seed)
  // Icosahedrons come unindexed; weld them so the normals come out smooth.
  const raw = new THREE.IcosahedronGeometry(1, detail)
  raw.deleteAttribute("normal")
  raw.deleteAttribute("uv")
  const geometry = mergeVertices(raw)
  raw.dispose()
  const position = geometry.getAttribute("position")
  const offsets = [rand() * 9, rand() * 9, rand() * 9]
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    let y = position.getY(i)
    const z = position.getZ(i)
    const n =
      1 +
      0.12 * Math.sin(x * 3.1 + offsets[0]!) * Math.sin(z * 2.7 + offsets[1]!) +
      0.06 * Math.sin(y * 5.3 + offsets[2]!) +
      rough * 0.05 * (fbm2(x * 2.6 + offsets[0]!, z * 2.6 + y * 1.7, 3) - 0.5)
    if (y < 0) y *= flatten
    position.setXYZ(i, x * n, y * n, z * n)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Colours of things, as opposed to light. Same in both themes. */
export function readMaterials() {
  const read = tokenReader()
  const trio = (name: string) =>
    [1, 2, 3].map((n) => read(`--garden-${name}-${n}`))
  return {
    bark: read("--garden-bark"),
    stone: read("--garden-stone"),
    moss: read("--garden-moss"),
    snow: read("--garden-snow"),
    glow: read("--garden-lantern-glow"),
    silt: read("--garden-silt"),
    koi: {
      white: read("--garden-koi-white"),
      red: read("--garden-koi-red"),
      gold: read("--garden-koi-gold"),
      ink: read("--garden-koi-ink"),
    },
    gravel: read("--garden-gravel"),
    bamboo: read("--garden-bamboo"),
    wood: read("--garden-wood"),
    bronze: read("--garden-bronze"),
    verdigris: read("--garden-verdigris"),
    fox: read("--garden-fox"),
    canopy: {
      winter: trio("pine"),
      spring: trio("sakura"),
      summer: trio("summer"),
      autumn: trio("maple"),
    } satisfies Record<Season, THREE.Color[]>,
  }
}
export type Materials = ReturnType<typeof readMaterials>

/*
 * The home page garden: a cloud-pruned tree on a small island in a still
 * pond, a snow-viewing lantern, and the season's weather. Everything is
 * procedural, so the page ships code, not models.
 *
 * One wind drives it all. The tree bends to it in its vertex shader; snow,
 * leaves and petals drift in it on the CPU. Leaves fall the way real ones
 * do: they glide side to side, stall at the end of each swing, and some
 * tumble. Whatever lands on the pond starts a ripple, and the ripples bend
 * the reflection.
 *
 * Colours are read from the --garden-* tokens in theme.css, so the scene
 * follows the light and dark themes like the rest of the page.
 */
import * as THREE from "three"
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js"
import { Reflector } from "three/addons/objects/Reflector.js"
import type { Season } from "@/lib/garden"
import { garden } from "@/lib/garden"

const V = THREE.Vector3
const UP = new V(0, 1, 0)
const ISLAND = 3.3
const RIPPLES = 24
const FOG_NEAR = 12
const FOG_FAR = 82

/* ── Small helpers ─────────────────────────────────────────────────────── */

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const lerp = THREE.MathUtils.lerp

/** Height of the island at (x, z). Below zero is pond. */
function groundHeight(x: number, z: number) {
  const angle = Math.atan2(z, x)
  // An irregular shore: no garden island is a perfect circle.
  const r =
    Math.hypot(x, z) *
    (1 + 0.07 * Math.sin(angle * 3 + 1) + 0.04 * Math.sin(angle * 5 + 2))
  const t = Math.min(r / (ISLAND * 1.12), 1)
  const swell = 0.03 * Math.sin(x * 2.1) * Math.sin(z * 1.7) * (1 - t)
  return 0.46 * Math.pow(Math.cos((t * Math.PI) / 2), 1.4) - 0.1 + swell
}

/** Reads a CSS colour token, whatever its syntax, as a linear three.js colour. */
function tokenReader() {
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

type Palette = ReturnType<typeof readPalette>

function readPalette() {
  const read = tokenReader()
  const trio = (name: string) =>
    [1, 2, 3].map((n) => read(`--garden-${name}-${n}`))
  return {
    night: document.documentElement.classList.contains("dark"),
    horizon: read("--garden-horizon"),
    sky: read("--garden-sky"),
    water: read("--garden-water"),
    mountainNear: read("--garden-mountain-near"),
    mountainFar: read("--garden-mountain-far"),
    sun: read("--garden-sun"),
    skyLight: read("--garden-sky-light"),
    groundLight: read("--garden-ground-light"),
    bark: read("--garden-bark"),
    stone: read("--garden-stone"),
    moss: read("--garden-moss"),
    snow: read("--garden-snow"),
    rope: read("--garden-rope"),
    glow: read("--garden-lantern-glow"),
    canopy: {
      winter: trio("pine"),
      spring: trio("sakura"),
      summer: trio("summer"),
      autumn: trio("maple"),
    } satisfies Record<Season, THREE.Color[]>,
  }
}

/* ── Wind in the vertex shader ─────────────────────────────────────────── */

type WindUniforms = {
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
function sway<T extends THREE.Material>(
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

/* ── Geometry ──────────────────────────────────────────────────────────── */

/** A tube along a curve that narrows from r0 to r1, with a little irregularity. */
function taperedTube(
  curve: THREE.Curve<THREE.Vector3>,
  segments: number,
  radial: number,
  r0: number,
  r1: number
) {
  const frames = curve.computeFrenetFrames(segments, false)
  const positions: number[] = []
  const normals: number[] = []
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
      const bump = 1 + 0.06 * Math.sin(v * 3 + t * 9)
      positions.push(
        point.x + normal.x * radius * bump,
        point.y + normal.y * radius * bump,
        point.z + normal.z * radius * bump
      )
      normals.push(normal.x, normal.y, normal.z)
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
  geometry.setIndex(indices)
  return geometry
}

/** A flat outline in the XZ plane, facing up, from a polar radius function. */
function flatShape(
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

const leafShapes = {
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
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2
      const length = 0.13 + 0.05 * Math.sin(k * 7.3)
      const tip = new V(Math.cos(a) * length, 0.05, Math.sin(a) * length)
      const side = new V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.012)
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

/** A soft lumpy blob, flat underneath: snow caps, stones, mounds. */
function blob(seed: number, detail = 3, flatten = 0.3) {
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
      0.06 * Math.sin(y * 5.3 + offsets[2]!)
    if (y < 0) y *= flatten
    position.setXYZ(i, x * n, y * n, z * n)
  }
  geometry.computeVertexNormals()
  return geometry
}

/* ── The tree ──────────────────────────────────────────────────────────── */

type Pad = { center: THREE.Vector3; radii: THREE.Vector3; yaw: number }

function buildTree(rand: () => number) {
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
  bark.push(taperedTube(trunk, 56, 14, 0.3, 0.06))

  // Roots flare into the ground.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rand() * 0.4
    const out = new V(Math.cos(a), 0, Math.sin(a))
    const root = new THREE.CatmullRomCurve3([
      new V(0, base + 0.35, 0).addScaledVector(out, 0.06),
      new V(0, base + 0.16, 0).addScaledVector(out, 0.3),
      new V(0, base - 0.02, 0).addScaledVector(out, 0.62 + rand() * 0.2),
    ])
    bark.push(taperedTube(root, 10, 8, 0.15, 0.02))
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
    bark.push(taperedTube(curve, 20, 8, r0, r0 * 0.35))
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

type Foliage = {
  /** Where each canopy instance sits, its height in its pad (0 low, 1 top). */
  spots: { position: THREE.Vector3; shade: number; top: number }[]
  matrices: THREE.Matrix4[]
}

function scatterFoliage(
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

function buildLantern(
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
    const mesh = new THREE.Mesh(taperedTube(leg, 10, 7, 0.045, 0.035), stone)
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
  add(new THREE.SphereGeometry(0.06, 16, 12), stone, 0.79)
  const cap = add(blob(11, 3, 0.2), snow, 0.715)
  cap.scale.set(0.4, 0.075, 0.4)
  const ledge = add(blob(12, 2, 0.2), snow, 0.4)
  ledge.scale.set(0.2, 0.03, 0.2)
  const tuft = add(blob(13, 2, 0.4), snow, 0.83)
  tuft.scale.set(0.07, 0.04, 0.07)
  return { group, snow: [cap, ledge, tuft] }
}

/* ── Things that fall ──────────────────────────────────────────────────── */

type Air = {
  /** Wind velocity in m/s at height y. */
  wind: (y: number, out: THREE.Vector3) => THREE.Vector3
  /** The cursor's push: a point in the air and its velocity. */
  push: { point: THREE.Vector3; velocity: THREE.Vector3; active: boolean }
}

const pointsVertex = /* glsl */ `
attribute float aSize;
uniform float uScale;
uniform float uFogNear;
uniform float uFogFar;
varying float vFog;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / -mv.z;
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
}
`
const pointsFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uFogColor;
varying float vFog;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.12, d);
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, uFogColor, vFog), a * (1.0 - 0.7 * vFog));
  #include <colorspace_fragment>
}
`

/** Snowflakes, and the heavier clumps a shaken branch lets go of. */
class Snow {
  readonly points: THREE.Points
  readonly material: THREE.ShaderMaterial
  private readonly position: Float32Array
  private readonly velocity: Float32Array
  private readonly fall: Float32Array
  private readonly seed: Float32Array
  private readonly heavy: Uint8Array
  private readonly rand = random(7)
  private clumpCursor: number

  constructor(
    private readonly flakes: number,
    private readonly clumps: number,
    private readonly ripple: (x: number, z: number, amp: number) => void
  ) {
    const total = flakes + clumps
    this.position = new Float32Array(total * 3)
    this.velocity = new Float32Array(total * 3)
    this.fall = new Float32Array(total)
    this.seed = new Float32Array(total)
    this.heavy = new Uint8Array(total)
    this.clumpCursor = flakes
    const size = new Float32Array(total)
    for (let i = 0; i < total; i++) {
      this.seed[i] = this.rand() * 100
      const big = this.rand()
      size[i] = i < flakes ? 0.018 + big * big * 0.05 : 0.07 + big * 0.05
      this.fall[i] = 0.35 + (1 - big) * 0.4
      if (i < flakes) this.spawn(i, true)
      else this.park(i)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.position, 3)
    )
    geometry.setAttribute("aSize", new THREE.BufferAttribute(size, 1))
    this.material = new THREE.ShaderMaterial({
      vertexShader: pointsVertex,
      fragmentShader: pointsFragment,
      uniforms: {
        uScale: { value: 600 },
        uFogNear: { value: FOG_NEAR },
        uFogFar: { value: FOG_FAR },
        uColor: { value: new THREE.Color() },
        uFogColor: { value: new THREE.Color() },
      },
      transparent: true,
      depthWrite: false,
    })
    this.points = new THREE.Points(geometry, this.material)
    this.points.frustumCulled = false
  }

  private spawn(i: number, anywhere: boolean) {
    const p = this.position
    p[i * 3] = (this.rand() - 0.5) * 22
    p[i * 3 + 1] = anywhere ? this.rand() * 7.5 : 6.5 + this.rand() * 1.5
    p[i * 3 + 2] = 3.5 - this.rand() * 16
    this.velocity.fill(0, i * 3, i * 3 + 3)
    this.velocity[i * 3 + 1] = -this.fall[i]!
  }

  private park(i: number) {
    this.position[i * 3 + 1] = -50
    this.heavy[i] = 0
  }

  /** A clump of snow slides off a branch. */
  drop(from: THREE.Vector3) {
    const i = this.clumpCursor
    this.clumpCursor =
      this.clumpCursor + 1 >= this.flakes + this.clumps
        ? this.flakes
        : this.clumpCursor + 1
    this.position[i * 3] = from.x + (this.rand() - 0.5) * 0.2
    this.position[i * 3 + 1] = from.y
    this.position[i * 3 + 2] = from.z + (this.rand() - 0.5) * 0.2
    this.velocity[i * 3] = (this.rand() - 0.5) * 0.6
    this.velocity[i * 3 + 1] = this.rand() * 0.4
    this.velocity[i * 3 + 2] = (this.rand() - 0.5) * 0.6
    this.heavy[i] = 1
  }

  update(dt: number, t: number, air: Air) {
    const p = this.position
    const v = this.velocity
    const wind = new V()
    const k = 1 - Math.exp(-2.2 * dt)
    for (let i = 0; i < this.flakes + this.clumps; i++) {
      const o = i * 3
      if (i >= this.flakes && !this.heavy[i]) continue
      const x = p[o]!
      const y = p[o + 1]!
      const z = p[o + 2]!
      air.wind(y, wind)
      if (this.heavy[i]) {
        // A clump is heavy: gravity, a little drag, barely any wind.
        v[o + 1]! -= 9.8 * dt
        const drag = Math.exp(-0.9 * dt)
        v[o] = v[o]! * drag + wind.x * 0.05 * dt
        v[o + 1] = v[o + 1]! * drag
        v[o + 2] = v[o + 2]! * drag + wind.z * 0.05 * dt
      } else {
        const s = this.seed[i]!
        const tx =
          wind.x * 0.9 +
          Math.sin(t * 0.8 + s) * 0.14 +
          Math.sin(t * 0.31 + y * 0.9 + s) * 0.08
        const ty = -this.fall[i]! * (0.85 + 0.15 * Math.sin(t * 1.3 + s))
        const tz = wind.z * 0.9 + Math.cos(t * 0.7 + s * 1.3) * 0.12
        v[o] = v[o]! + (tx - v[o]!) * k
        v[o + 1] = v[o + 1]! + (ty - v[o + 1]!) * k
        v[o + 2] = v[o + 2]! + (tz - v[o + 2]!) * k
      }
      if (air.push.active) {
        const dx = x - air.push.point.x
        const dy = y - air.push.point.y
        const dz = z - air.push.point.z
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 < 1.4) {
          const f = (1 - d2 / 1.4) * dt * 6
          const spread = Math.min(air.push.velocity.length(), 1) * 0.5
          v[o] = v[o] + air.push.velocity.x * f + dx * f * spread
          v[o + 1] = v[o + 1]! + air.push.velocity.y * f + dy * f * spread
          v[o + 2] = v[o + 2]! + air.push.velocity.z * f
        }
      }
      p[o] = x + v[o] * dt
      p[o + 1] = y + v[o + 1]! * dt
      p[o + 2] = z + v[o + 2]! * dt
      if (p[o] > 11) p[o] = p[o] - 22
      if (p[o] < -11) p[o] = p[o] + 22
      const ground = groundHeight(p[o], p[o + 2]!)
      if (p[o + 1]! < Math.max(ground, 0)) {
        if (this.heavy[i]) {
          if (ground < 0) this.ripple(p[o], p[o + 2]!, 0.9)
          this.park(i)
        } else this.spawn(i, false)
      }
    }
    this.points.geometry.getAttribute("position").needsUpdate = true
  }
}

const enum Leaf {
  Idle,
  Falling,
  Ground,
  Water,
}

/** Leaves and petals: glide, stall, tumble, land, float, sink. */
class Leaves {
  readonly mesh: THREE.InstancedMesh
  private readonly rand = random(21)
  private readonly state: Leaf[]
  private readonly position: THREE.Vector3[]
  private readonly velocity: THREE.Vector3[]
  private readonly phase: Float32Array
  private readonly rate: Float32Array
  private readonly swing: Float32Array
  private readonly yaw: Float32Array
  private readonly turn: Float32Array
  private readonly fall: Float32Array
  private readonly size: Float32Array
  private readonly timer: Float32Array
  private readonly tumble: Uint8Array
  private readonly axis: THREE.Vector3[]
  private readonly angle: Float32Array
  private readonly rest: THREE.Quaternion[]
  private carry = 0
  private readonly matrix = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly q2 = new THREE.Quaternion()
  private readonly scale = new V()
  private readonly glide = new V()
  private readonly wind = new V()
  private readonly target = new V()

  constructor(
    private readonly count: number,
    material: THREE.Material,
    private readonly ripple: (x: number, z: number, amp: number) => void
  ) {
    this.mesh = new THREE.InstancedMesh(leafShapes.maple(), material, count)
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
    this.state = Array.from({ length: count }, () => Leaf.Idle)
    this.position = Array.from({ length: count }, () => new V())
    this.velocity = Array.from({ length: count }, () => new V())
    this.axis = Array.from({ length: count }, () => new V(1, 0, 0))
    this.rest = Array.from({ length: count }, () => new THREE.Quaternion())
    this.phase = new Float32Array(count)
    this.rate = new Float32Array(count)
    this.swing = new Float32Array(count)
    this.yaw = new Float32Array(count)
    this.turn = new Float32Array(count)
    this.fall = new Float32Array(count)
    this.size = new Float32Array(count)
    this.timer = new Float32Array(count)
    this.tumble = new Uint8Array(count)
    this.angle = new Float32Array(count)
    this.clear()
  }

  clear() {
    this.state.fill(Leaf.Idle)
    this.matrix.makeScale(0, 0, 0)
    for (let i = 0; i < this.count; i++) this.mesh.setMatrixAt(i, this.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }

  recolor(colors: THREE.Color[]) {
    const color = new THREE.Color()
    for (let i = 0; i < this.count; i++) {
      color
        .copy(colors[i % colors.length]!)
        .multiplyScalar(0.85 + this.rand() * 0.3)
      this.mesh.setColorAt(i, color)
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }

  release(from: THREE.Vector3) {
    const i = this.state.indexOf(Leaf.Idle)
    // Every leaf is in use: the oldest one on the ground makes way.
    const slot = i >= 0 ? i : this.oldestResting()
    if (slot < 0) return
    const r = this.rand
    this.state[slot] = Leaf.Falling
    this.position[slot]!.copy(from)
    this.velocity[slot]!.set(0, -0.1, 0)
    this.phase[slot] = r() * Math.PI * 2
    this.rate[slot] = 1.8 + r() * 1.4
    this.swing[slot] = 0.25 + r() * 0.3
    this.yaw[slot] = r() * Math.PI * 2
    this.turn[slot] = (r() - 0.5) * 0.8
    this.fall[slot] = 0.55 + r() * 0.45
    this.size[slot] = 0.85 + r() * 0.4
    this.tumble[slot] = r() < 0.25 ? 1 : 0
    this.axis[slot]!.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize()
    this.angle[slot] = r() * Math.PI * 2
  }

  private oldestResting() {
    let best = -1
    let least = Infinity
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== Leaf.Falling && this.timer[i]! < least) {
        least = this.timer[i]!
        best = i
      }
    }
    return best
  }

  update(dt: number, air: Air, rate: number, spots: THREE.Vector3[]) {
    this.carry += rate * dt
    while (this.carry >= 1 && spots.length) {
      this.carry -= 1
      this.release(spots[Math.floor(this.rand() * spots.length)]!)
    }
    const k = 1 - Math.exp(-3 * dt)
    for (let i = 0; i < this.count; i++) {
      const state = this.state[i]!
      if (state === Leaf.Idle) continue
      const p = this.position[i]!
      const v = this.velocity[i]!
      let s = this.size[i]!

      if (state === Leaf.Falling) {
        // The falling-leaf motion: glide one way, stall, glide back, and
        // drop fastest in the middle of each swing.
        this.phase[i] = this.phase[i]! + this.rate[i]! * dt
        this.yaw[i] = this.yaw[i]! + this.turn[i]! * dt
        const phi = this.phase[i]!
        const c = Math.cos(phi)
        this.glide.set(Math.cos(this.yaw[i]!), 0, Math.sin(this.yaw[i]!))
        air.wind(p.y, this.wind)
        const tumbling = this.tumble[i] === 1
        const lateral = tumbling ? 0.15 : this.swing[i]! * this.rate[i]! * c
        this.target
          .copy(this.wind)
          .addScaledVector(this.glide, lateral)
          .setY(-this.fall[i]! * (tumbling ? 1.25 : 0.25 + 0.75 * c * c))
        v.lerp(this.target, k)
        if (air.push.active) {
          const d2 = p.distanceToSquared(air.push.point)
          if (d2 < 1.4) {
            const f = (1 - d2 / 1.4) * dt * 6
            v.addScaledVector(air.push.velocity, f)
          }
        }
        p.addScaledVector(v, dt)
        if (tumbling) {
          this.angle[i] = this.angle[i]! + dt * (5 + this.rate[i]!)
          this.q.setFromAxisAngle(this.axis[i]!, this.angle[i]!)
        } else {
          const tilt = 0.75 * Math.sin(phi)
          this.q.setFromAxisAngle(UP, -this.yaw[i]!)
          this.q2.setFromAxisAngle(
            this.target.set(-this.glide.z, 0, this.glide.x),
            tilt
          )
          this.q.premultiply(this.q2)
        }
        const ground = groundHeight(p.x, p.z)
        if (p.y <= Math.max(ground, 0) + 0.01) {
          this.rest[i]!.setFromAxisAngle(UP, this.rand() * Math.PI * 2)
          this.q2.setFromAxisAngle(
            this.target.set(1, 0, 0),
            (this.rand() - 0.5) * 0.25
          )
          this.rest[i]!.premultiply(this.q2)
          if (ground > 0) {
            this.state[i] = Leaf.Ground
            p.y = ground + 0.012
            this.timer[i] = 30 + this.rand() * 30
          } else {
            this.state[i] = Leaf.Water
            p.y = 0.006
            this.timer[i] = 22 + this.rand() * 16
            this.ripple(p.x, p.z, 0.55)
          }
          v.set(0, 0, 0)
        }
      } else {
        this.timer[i] = this.timer[i]! - dt
        air.wind(0.2, this.wind)
        if (state === Leaf.Water) {
          // Afloat: drift with the breeze, turn slowly, then sink.
          p.x += this.wind.x * 0.06 * dt
          p.z += this.wind.z * 0.06 * dt
          this.q2.setFromAxisAngle(UP, this.turn[i]! * 0.15 * dt)
          this.rest[i]!.premultiply(this.q2)
          if (groundHeight(p.x, p.z) > -0.02) {
            p.x -= this.wind.x * 0.06 * dt
            p.z -= this.wind.z * 0.06 * dt
          }
          if (this.timer[i]! < 3) p.y -= 0.01 * dt
        } else if (this.wind.length() > 1.1) {
          // Only a real gust moves a leaf that has settled.
          p.x += this.wind.x * 0.05 * dt
          p.z += this.wind.z * 0.05 * dt
          p.y = groundHeight(p.x, p.z) + 0.012
          if (p.y < 0.012) {
            this.state[i] = Leaf.Water
            p.y = 0.006
            this.ripple(p.x, p.z, 0.3)
          }
        }
        s *= Math.min(this.timer[i]! / 3, 1)
        this.q.copy(this.rest[i]!)
        if (this.timer[i]! <= 0) {
          this.state[i] = Leaf.Idle
          s = 0
        }
      }
      this.scale.setScalar(Math.max(s, 0))
      this.matrix.compose(p, this.q, this.scale)
      this.mesh.setMatrixAt(i, this.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/* ── The pond ──────────────────────────────────────────────────────────── */

const waterVertex = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vWorld;
varying float vDepth;
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mv = viewMatrix * world;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`

const waterFragment = /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform vec3 uSkyReflect;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
uniform vec2 uWind;
uniform vec4 uRipples[${RIPPLES}];
varying vec4 vUv;
varying vec3 vWorld;
varying float vDepth;

vec2 ripples(vec2 xz) {
  vec2 g = vec2(0.0);
  for (int i = 0; i < ${RIPPLES}; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (r.w <= 0.0 || age < 0.0 || age > 8.0) continue;
    vec2 d = xz - r.xy;
    float dist = length(d) + 1e-4;
    float x = dist - age * 0.38;
    float env = exp(-x * x * 9.0) * exp(-age * 0.55) * r.w / (1.0 + dist * 2.5);
    g += d / dist * env * cos(x * 30.0) * 0.32;
  }
  return g;
}

void main() {
  vec2 g = ripples(vWorld.xz);
  // The breeze roughens the surface a little, more when it gusts.
  float rough = 0.0025 + length(uWind) * 0.04;
  g += rough * vec2(
    sin(vWorld.x * 2.3 + uTime * 0.7) + sin(vWorld.z * 3.7 - uTime * 0.9 + vWorld.x),
    cos(vWorld.z * 2.9 + uTime * 0.6) + sin(vWorld.x * 4.1 + uTime * 1.1)
  );
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 view = normalize(cameraPosition - vWorld);
  float fresnel = 0.38 + 0.62 * pow(1.0 - max(dot(n, view), 0.0), 4.0);
  #ifdef REFLECT
    vec4 uv = vUv;
    uv.xy += n.xz * 0.9 * uv.w * 0.06;
    vec3 reflection = texture2DProj(tDiffuse, uv).rgb;
  #else
    vec3 reflection = uSkyReflect;
  #endif
  vec3 c = mix(color, reflection, fresnel);
  float fog = smoothstep(uFogNear, uFogFar, vDepth);
  gl_FragColor = vec4(mix(c, uFogColor, fog), 1.0);
  #include <colorspace_fragment>
}
`

/* ── Mounting ──────────────────────────────────────────────────────────── */

export function mountGarden(host: HTMLElement) {
  const low = document.documentElement.dataset.perf === "low"
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !low,
      powerPreference: "low-power",
    })
  } catch {
    return () => {}
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, low ? 1 : 1.75))
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = !low
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.domElement.style.display = "block"
  renderer.domElement.style.width = "100%"
  renderer.domElement.style.height = "100%"
  renderer.domElement.style.touchAction = "pan-y"
  host.append(renderer.domElement)

  const rand = random(1987)
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0xffffff, FOG_NEAR, FOG_FAR)
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400)

  const wind: WindUniforms = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2() },
    uShake: { value: 0 },
  }

  /* Sky: a gradient dome with a soft sun by day and a moon by night. */
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uGlowDir: { value: new V(-0.42, 0.3, -1).normalize() },
      uDisc: { value: 0 },
      uHalo: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uHorizon, uGlow, uGlowDir;
      uniform float uDisc, uHalo;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(uHorizon, uTop, pow(smoothstep(0.02, 0.6, h), 0.9));
        float g = max(dot(d, uGlowDir), 0.0);
        c += uGlow * (smoothstep(0.99991, 0.99995, g) * uDisc + pow(g, 40.0) * uHalo);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), skyMaterial)
  scene.add(sky)

  /* Mountains: ink-wash ridges fading into the haze. */
  const mountainMaterials = [0, 1].map(() => new THREE.MeshBasicMaterial())
  ;[
    { z: -40, height: 6.5, seed: 1.3 },
    { z: -64, height: 11, seed: 4.1 },
  ].forEach((ridge, index) => {
    const positions: number[] = []
    const indices: number[] = []
    const steps = 160
    for (let i = 0; i <= steps; i++) {
      const x = -110 + (220 * i) / steps
      const s = ridge.seed
      const shape =
        0.55 * Math.sin(x * 0.045 + s) +
        0.3 * Math.sin(x * 0.11 + s * 2) +
        0.15 * Math.sin(x * 0.29 + s * 3)
      const peak = Math.exp(-Math.pow((x + 14 + index * 30) / 18, 2)) * 0.8
      positions.push(x, -3, 0, x, ridge.height * (0.45 + 0.4 * shape + peak), 0)
      if (i < steps) {
        const a = i * 2
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3)
    )
    geometry.setIndex(indices)
    const mesh = new THREE.Mesh(geometry, mountainMaterials[index])
    mesh.position.z = ridge.z
    scene.add(mesh)
  })

  /* Mist lying on the water. */
  const mistTexture = (() => {
    const canvas = document.createElement("canvas")
    canvas.width = 256
    canvas.height = 64
    const context = canvas.getContext("2d")
    if (context) {
      const g = context.createRadialGradient(128, 32, 0, 128, 32, 128)
      g.addColorStop(0, "rgba(255,255,255,0.9)")
      g.addColorStop(1, "rgba(255,255,255,0)")
      context.fillStyle = g
      context.fillRect(0, 0, 256, 64)
    }
    return new THREE.CanvasTexture(canvas)
  })()
  const mistMaterial = new THREE.MeshBasicMaterial({
    map: mistTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  })
  const mists = [
    { x: -6, y: 0.5, z: -9, w: 22 },
    { x: 8, y: 0.9, z: -15, w: 30 },
    { x: -2, y: 1.6, z: -24, w: 40 },
  ].map((spec) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.w, spec.w * 0.16),
      mistMaterial
    )
    mesh.position.set(spec.x, spec.y, spec.z)
    scene.add(mesh)
    return mesh
  })

  /* The island. */
  const islandGeometry = new THREE.RingGeometry(0.001, ISLAND * 1.16, 140, 36)
  islandGeometry.rotateX(-Math.PI / 2)
  {
    const position = islandGeometry.getAttribute("position")
    for (let i = 0; i < position.count; i++) {
      position.setY(i, groundHeight(position.getX(i), position.getZ(i)))
    }
    islandGeometry.computeVertexNormals()
    islandGeometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(new Float32Array(position.count * 3), 3)
    )
  }
  const groundMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
  })
  const island = new THREE.Mesh(islandGeometry, groundMaterial)
  island.receiveShadow = true
  scene.add(island)

  const stoneMaterial = new THREE.MeshStandardMaterial({ roughness: 0.9 })
  const snowMaterial = new THREE.MeshStandardMaterial({ roughness: 0.9 })
  const stoneSnow: THREE.Mesh[] = []
  ;[
    { x: -1.5, z: 1.0, s: 0.42 },
    { x: -2.15, z: 0.35, s: 0.24 },
    { x: 3.55, z: 0.6, s: 0.34 },
    { x: -3.4, z: 1.9, s: 0.28 },
    { x: 0.9, z: 2.1, s: 0.18 },
  ].forEach((spec, index) => {
    const stone = new THREE.Mesh(blob(40 + index, 3, 0.6), stoneMaterial)
    const ground = groundHeight(spec.x, spec.z)
    stone.position.set(spec.x, Math.max(ground, -0.05) + spec.s * 0.15, spec.z)
    stone.scale.set(spec.s * 1.3, spec.s * 0.7, spec.s)
    stone.rotation.y = index * 1.7
    stone.castShadow = true
    stone.receiveShadow = true
    scene.add(stone)
    const cap = new THREE.Mesh(blob(60 + index, 2, 0.2), snowMaterial)
    cap.position.copy(stone.position).add(new V(0, spec.s * 0.55, 0))
    cap.scale.set(spec.s * 0.95, spec.s * 0.18, spec.s * 0.75)
    cap.rotation.y = stone.rotation.y
    cap.castShadow = true
    scene.add(cap)
    stoneSnow.push(cap)
  })

  /* The tree. */
  const tree = buildTree(rand)
  const barkMaterial = sway(
    new THREE.MeshStandardMaterial({ roughness: 1 }),
    wind
  )
  const trunk = new THREE.Mesh(tree.bark, barkMaterial)
  trunk.castShadow = true
  trunk.receiveShadow = true
  trunk.customDepthMaterial = sway(new THREE.MeshDepthMaterial(), wind)
  scene.add(trunk)

  const foliage = scatterFoliage(tree.pads, rand, low ? 520 : 900)
  const canopyGeometry: Record<Season, THREE.BufferGeometry> = {
    winter: leafShapes.needles(),
    spring: leafShapes.blossom(),
    summer: leafShapes.maple(),
    autumn: leafShapes.maple(),
  }
  const canopyMaterial = sway(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 }),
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

  /* Snow on the pads: each cap can lose snow to a shake and slowly regain it. */
  const capGeometry = blob(5, 3, 0.15)
  const capMaterial = sway(
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    wind
  )
  const capSpecs: {
    base: THREE.Matrix4
    position: THREE.Vector3
    fill: number
  }[] = []
  for (const pad of tree.pads) {
    const caps = 5 + Math.floor(rand() * 3)
    for (let k = 0; k < caps; k++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 0.55
      const dome = Math.sqrt(1 - r * r)
      const position = pad.center
        .clone()
        .add(
          new V(
            Math.cos(a) * r * pad.radii.x,
            pad.radii.y * (0.45 + 0.35 * dome),
            Math.sin(a) * r * pad.radii.z
          )
        )
      const size = 0.24 + rand() * 0.14
      const scale = new V(
        pad.radii.x * size,
        0.07 + rand() * 0.05,
        pad.radii.z * size
      )
      const base = new THREE.Matrix4().compose(
        position,
        new THREE.Quaternion().setFromAxisAngle(UP, rand() * Math.PI),
        scale
      )
      capSpecs.push({ base, position, fill: 1 })
    }
  }
  const caps = new THREE.InstancedMesh(
    capGeometry,
    capMaterial,
    capSpecs.length
  )
  caps.castShadow = true
  caps.customDepthMaterial = sway(new THREE.MeshDepthMaterial(), wind)
  scene.add(caps)
  const capMatrix = new THREE.Matrix4()
  const capScale = new THREE.Matrix4()
  const writeCaps = () => {
    capSpecs.forEach((spec, i) => {
      const f = 0.25 + 0.75 * spec.fill
      capScale.makeScale(1, f, 1)
      capMatrix.copy(spec.base).multiply(capScale)
      caps.setMatrixAt(i, capMatrix)
    })
    caps.instanceMatrix.needsUpdate = true
  }
  writeCaps()

  /* Yukitsuri: the rope cones that hold a pine's branches up under snow. */
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.02, 0.95, 6),
    barkMaterial
  )
  pole.position.copy(tree.top).add(new V(0, 0.38, 0))
  const poleTop = tree.top.clone().add(new V(0, 0.85, 0))
  const ropePoints: THREE.Vector3[] = []
  for (const pad of tree.pads.slice(0, -1)) {
    for (const side of [-0.6, 0, 0.6]) {
      const a = pad.yaw + side
      ropePoints.push(
        poleTop,
        pad.center
          .clone()
          .add(
            new V(
              Math.cos(a) * pad.radii.x * 0.85,
              pad.radii.y * 0.4,
              Math.sin(a) * pad.radii.z * 0.85
            )
          )
      )
    }
  }
  const ropeMaterial = sway(
    new THREE.LineBasicMaterial({ transparent: true, opacity: 0.8 }),
    wind
  )
  const ropes = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(ropePoints),
    ropeMaterial
  )
  scene.add(pole, ropes)

  /* The lantern. */
  const glowMaterial = new THREE.MeshBasicMaterial()
  const lantern = buildLantern(stoneMaterial, glowMaterial, snowMaterial)
  const lanternSpot = new V(1.85, 0, 1.25)
  lantern.group.position.set(
    lanternSpot.x,
    groundHeight(lanternSpot.x, lanternSpot.z) - 0.02,
    lanternSpot.z
  )
  lantern.group.rotation.y = 0.35
  scene.add(lantern.group)
  const lanternLight = new THREE.PointLight(0xffffff, 1, 5, 1.6)
  lanternLight.position.copy(lantern.group.position).add(new V(0, 0.49, 0))
  scene.add(lanternLight)
  let lanternLit = true

  /* Light. */
  const sun = new THREE.DirectionalLight(0xffffff, 2)
  sun.position.set(-6, 9, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -6
  sun.shadow.camera.right = 6
  sun.shadow.camera.top = 7
  sun.shadow.camera.bottom = -4
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 30
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 3
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x444444, 1)
  scene.add(sun, hemisphere)

  /* The pond. */
  const ripples = Array.from(
    { length: RIPPLES },
    () => new THREE.Vector4(0, 0, -99, 0)
  )
  let rippleCursor = 0
  let time = 0
  const ripple = (x: number, z: number, amp: number) => {
    if (groundHeight(x, z) > 0) return
    ripples[rippleCursor]!.set(x, z, time, amp)
    rippleCursor = (rippleCursor + 1) % RIPPLES
  }
  const waterShader = {
    name: "GardenWater",
    uniforms: {
      color: { value: new THREE.Color() },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      uSkyReflect: { value: new THREE.Color() },
      uFogColor: { value: new THREE.Color() },
      uFogNear: { value: FOG_NEAR },
      uFogFar: { value: FOG_FAR },
      uTime: wind.uTime,
      uWind: wind.uWind,
      uRipples: { value: ripples },
    },
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
  }
  const waterGeometry = new THREE.PlaneGeometry(260, 260)
  let reflector: Reflector | null = null
  let water: THREE.Mesh
  if (low) {
    water = new THREE.Mesh(
      waterGeometry,
      new THREE.ShaderMaterial({
        ...waterShader,
        uniforms: waterShader.uniforms,
      })
    )
  } else {
    reflector = new Reflector(waterGeometry, {
      shader: {
        ...waterShader,
        fragmentShader: `#define REFLECT\n${waterFragment}`,
      },
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.003,
      multisample: 0,
    })
    water = reflector
  }
  water.rotation.x = -Math.PI / 2
  scene.add(water)
  // Reflector clones uniforms; keep live references to its own copies.
  const waterUniforms = (water.material as THREE.ShaderMaterial).uniforms
  waterUniforms.uTime = wind.uTime
  waterUniforms.uWind = wind.uWind
  waterUniforms.uRipples = { value: ripples }

  /* Weather. */
  const snow = new Snow(low ? 500 : 1600, 80, ripple)
  scene.add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.8,
  })
  const leaves = new Leaves(low ? 70 : 170, leafMaterial, ripple)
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

  /* Seasons and palettes. */
  let season = garden.season()
  let palette: Palette = readPalette()

  const paintGround = () => {
    const position = islandGeometry.getAttribute("position")
    const color = islandGeometry.getAttribute("color")
    const base = season === "winter" ? palette.snow : palette.moss
    const wet = palette.water
    const c = new THREE.Color()
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const z = position.getZ(i)
      const y = position.getY(i)
      const patch =
        0.92 + 0.08 * Math.sin(x * 3.3 + z * 1.1) * Math.cos(z * 2.7 - x)
      c.copy(base).multiplyScalar(season === "winter" ? 1 : patch)
      // Darker where the bank meets the water.
      c.lerp(wet, THREE.MathUtils.smoothstep(0.03, -0.03, y) * 0.35)
      color.setXYZ(i, c.r, c.g, c.b)
    }
    color.needsUpdate = true
  }

  const paintCanopy = () => {
    const colors = palette.canopy[season]
    const c = new THREE.Color()
    const r = random(99)
    foliage.spots.forEach((spot, i) => {
      c.copy(colors[Math.floor(r() * colors.length)]!).multiplyScalar(
        0.8 + r() * 0.35
      )
      // Underneath is shaded; in winter the tops carry snow.
      const depth = season === "spring" ? 0.25 : 0.45
      c.multiplyScalar(1 - depth + depth * spot.shade)
      if (season === "winter" && spot.top > 0.62 && r() < 0.75)
        c.lerp(palette.snow, 0.85)
      canopy.setColorAt(i, c)
    })
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true
  }

  const applySeason = () => {
    canopy.geometry = canopyGeometry[season]
    const winter = season === "winter"
    caps.visible = winter
    pole.visible = winter
    ropes.visible = winter
    for (const cap of [...stoneSnow, ...lantern.snow]) cap.visible = winter
    snow.points.visible = winter
    leaves.mesh.visible = !winter
    leaves.clear()
    leaves.mesh.geometry.dispose()
    leaves.mesh.geometry =
      season === "spring" ? leafShapes.petal() : leafShapes.maple()
    leaves.recolor(palette.canopy[season])
    paintGround()
    paintCanopy()
  }

  const applyPalette = () => {
    const p = palette
    scene.fog!.color.copy(p.horizon)
    skyMaterial.uniforms.uTop!.value.copy(p.sky)
    skyMaterial.uniforms.uHorizon!.value.copy(p.horizon)
    skyMaterial.uniforms.uGlow!.value.copy(p.night ? p.snow : p.sun)
    skyMaterial.uniforms.uDisc!.value = p.night ? 0.9 : 0
    skyMaterial.uniforms.uHalo!.value = p.night ? 0.12 : 0.22
    mountainMaterials[0]!.color.copy(p.mountainNear)
    mountainMaterials[1]!.color.copy(p.mountainFar)
    mistMaterial.color.copy(p.horizon)
    stoneMaterial.color.copy(p.stone)
    snowMaterial.color.copy(p.snow)
    capMaterial.color.copy(p.snow)
    barkMaterial.color.copy(p.bark)
    ropeMaterial.color.copy(p.rope)
    sun.color.copy(p.sun)
    sun.intensity = p.night ? 0.55 : 2.3
    hemisphere.color.copy(p.skyLight)
    hemisphere.groundColor.copy(p.groundLight)
    hemisphere.intensity = p.night ? 0.7 : 1.25
    waterUniforms.color!.value.copy(p.water)
    waterUniforms.uSkyReflect!.value.copy(p.sky).lerp(p.horizon, 0.5)
    waterUniforms.uFogColor!.value.copy(p.horizon)
    snow.material.uniforms.uColor!.value.copy(p.snow)
    snow.material.uniforms.uFogColor!.value.copy(p.horizon)
    applyLantern()
    applySeason()
  }

  const applyLantern = () => {
    glowMaterial.color
      .copy(lanternLit ? palette.glow : palette.stone)
      .multiplyScalar(lanternLit ? 1 : 0.5)
    lanternLight.color.copy(palette.glow)
    lanternLight.intensity = lanternLit ? (palette.night ? 2.6 : 0.5) : 0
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
    const rect = renderer.domElement.getBoundingClientRect()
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
    renderer.domElement.style.cursor = target() ? "pointer" : ""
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
        ripple(hit.x, hit.z, 0.22)
        lastTrail = time
      }
    }
  }
  const onLeave = () => {
    air.push.active = false
    hasPointer = false
  }
  const shake = () => {
    wind.uShake.value = 1
    impulse = 1.3
    if (season === "winter") {
      capSpecs.forEach((spec) => {
        if (spec.fill > 0.3 && rand() < 0.4) {
          spec.fill -= 0.5
          for (let k = 0; k < 3; k++) snow.drop(spec.position)
        }
      })
      writeCaps()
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
      if (raycaster.ray.intersectPlane(plane, hit)) ripple(hit.x, hit.z, 1)
    }
    if (!running) render()
  }
  renderer.domElement.addEventListener("pointermove", onMove)
  renderer.domElement.addEventListener("pointerleave", onLeave)
  renderer.domElement.addEventListener("pointerup", onClick)

  /* Framing: the whole tree fits, whatever the shape of the screen. */
  let width = 0
  let height = 0
  const look = new V(0, 3.5, 0)
  let distance = 12
  const resize = () => {
    width = host.clientWidth
    height = host.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
    distance = Math.max(15.5, 4.3 / (Math.tan(halfFov) * camera.aspect))
    camera.updateProjectionMatrix()
    const scale = renderer.getPixelRatio()
    reflector
      ?.getRenderTarget()
      .setSize(
        Math.round(width * scale * 0.5),
        Math.round(height * scale * 0.5)
      )
    snow.material.uniforms.uScale!.value =
      (height * scale) / (2 * Math.tan(halfFov))
    placeCamera()
  }
  const parallax = new THREE.Vector2()
  const placeCamera = () => {
    const drift = reduced.matches ? 0 : 1
    parallax.lerp(hasPointer ? pointer : new THREE.Vector2(), 0.03)
    camera.position.set(
      Math.sin(time * 0.045) * 0.5 * drift + parallax.x * 0.5,
      2.45 + Math.sin(time * 0.07) * 0.06 * drift + parallax.y * 0.2,
      distance
    )
    camera.lookAt(look)
  }

  /* Simulation. */
  const step = (dt: number) => {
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
      snow.update(dt, time, air)
      let regrow = false
      for (const spec of capSpecs) {
        if (spec.fill < 1) {
          spec.fill = Math.min(1, spec.fill + dt / 40)
          regrow = true
        }
      }
      if (regrow) writeCaps()
    } else {
      const rate =
        (season === "summer" ? 0.12 : 0.6) +
        gust * (season === "summer" ? 0.5 : 3.5)
      leaves.update(dt, air, rate, fallSpots)
    }
    lanternLight.intensity = lanternLit
      ? (palette.night ? 2.6 : 0.5) *
        (0.94 + 0.04 * Math.sin(time * 7.3) + 0.02 * Math.sin(time * 13.1))
      : 0
    for (const [i, mist] of mists.entries()) {
      mist.position.x += dt * (0.05 + i * 0.03)
      if (mist.position.x > 30) mist.position.x = -30
    }
    placeCamera()
  }
  const render = () => renderer.render(scene, camera)

  // Start mid-scene: leaves already on the ground, snow already falling.
  const prewarm = () => {
    for (let i = 0; i < 40 * 30; i++) step(1 / 30)
  }

  let running = false
  let last = 0
  const frame = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60
    last = now
    step(dt)
    render()
  }
  let visible = false
  const setRunning = () => {
    const on =
      visible && !reduced.matches && document.visibilityState === "visible"
    if (on === running) return
    running = on
    last = 0
    renderer.setAnimationLoop(on ? frame : null)
  }

  applyPalette()
  resize()
  prewarm()
  render()

  const resizeObserver = new ResizeObserver(() => {
    resize()
    if (!running) render()
  })
  resizeObserver.observe(host)
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false
    setRunning()
  })
  intersection.observe(host)
  const themeObserver = new MutationObserver(() => {
    const next = readPalette()
    if (next.night === palette.night && next.horizon.equals(palette.horizon))
      return
    palette = next
    applyPalette()
    if (!running) render()
  })
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  })
  const onVisibility = () => setRunning()
  document.addEventListener("visibilitychange", onVisibility)
  reduced.addEventListener("change", setRunning)
  const unsubscribe = garden.subscribe(() => {
    season = garden.season()
    applySeason()
    prewarm()
    if (!running) render()
  })

  return () => {
    unsubscribe()
    renderer.setAnimationLoop(null)
    resizeObserver.disconnect()
    intersection.disconnect()
    themeObserver.disconnect()
    document.removeEventListener("visibilitychange", onVisibility)
    reduced.removeEventListener("change", setRunning)
    renderer.domElement.removeEventListener("pointermove", onMove)
    renderer.domElement.removeEventListener("pointerleave", onLeave)
    renderer.domElement.removeEventListener("pointerup", onClick)
    scene.traverse((object) => {
      if (
        object instanceof THREE.Mesh ||
        object instanceof THREE.Points ||
        object instanceof THREE.LineSegments
      ) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material]
        for (const material of materials) material.dispose()
      }
    })
    for (const geometry of Object.values(canopyGeometry)) geometry.dispose()
    reflector?.dispose()
    mistTexture.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
}

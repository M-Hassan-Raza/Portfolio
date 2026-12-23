/*
 * Open source: a koi pond, one fish for each project I've contributed to,
 * longer for more merged pull requests.
 *
 * The water is clear where you look down into it, so the fish, their
 * shadows on the bed and the light the ripples throw down there all show,
 * and it turns to mirror towards the far bank. Each fish wanders, keeps to
 * deep water, gives the others room and bends into its turns; its body
 * waves faster the faster it swims. Tap the water to scatter food: the
 * nearest fish come up for it. They drift after the cursor too, the way
 * koi crowd the bank when someone stands there.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import type { Ground } from "../kit"
import { UP, V, blob, fbm2, flatShape, lerp, noiseGlsl, smooth } from "../kit"
import type { Build, Stage } from "../stage"
import { leafShapes } from "../tree"
import { createPond } from "../water"
import { Leaves, Snow } from "../weather"

/* ── The pond's shape ─────────────────────────────────────────────────── */

const RX = 11
const RZ = 6.2

/** Roughly how far (x, z) is outside the shore, in world units; negative in the water. */
function shore(x: number, z: number) {
  const ex = x / RX
  const ez = z / RZ
  const a = Math.atan2(ez, ex)
  const edge =
    1 +
    0.09 * Math.sin(2 * a + 0.8) +
    0.06 * Math.sin(3 * a + 2.1) +
    0.04 * Math.sin(5 * a + 0.3)
  return (Math.hypot(ex, ez) / edge - 1) * 6
}

function height(x: number, z: number) {
  const d = shore(x, z)
  if (d < 0)
    return (
      0.06 -
      0.36 * smooth(-d, 0, 0.7) -
      0.6 * smooth(-d, 0.6, 2.6) -
      0.08 * fbm2(x * 0.8, z * 0.8, 3)
    )
  return (
    0.07 +
    0.22 * smooth(d, 0, 2.5) +
    0.12 * smooth(d, 0, 1) * (fbm2(x * 0.6 + 3, z * 0.6, 3) - 0.5)
  )
}

const ground: Ground = { height, top: 0.45 }

/* Rocks gather where the shore turns, at the corners of the view. */
const outcrops = [
  { a: 3.75, count: 5, size: 0.75 },
  { a: 5.45, count: 4, size: 0.6 },
]

/** A point on the bank or the shore, by angle around the pond and distance out. */
function around(angle: number, out: number) {
  let r = 1
  // Walk out from the middle until the shore is `out` away.
  for (let i = 0; i < 40; i++) {
    const x = Math.cos(angle) * RX * r
    const z = Math.sin(angle) * RZ * r
    r += (out - shore(x, z)) * 0.05
  }
  return new V(Math.cos(angle) * RX * r, 0, Math.sin(angle) * RZ * r)
}

/* ── The fish ─────────────────────────────────────────────────────────── */

/*
 * One koi, a unit long, swimming along +z. Each vertex knows how far along
 * the body it is (0 at the nose, 1 at the tip of the tail) and whether it
 * belongs to a fin, so the shader can bend the body into a travelling wave.
 */
function koiShape() {
  const positions: number[] = []
  const normals: number[] = []
  const along: number[] = []
  const fins: number[] = []
  const indices: number[] = []
  const NOSE = 0.52
  const ROOT = -0.36
  const TIP = -0.64
  const s = (z: number) => (NOSE - z) / (NOSE - TIP)
  const vertex = (
    x: number,
    y: number,
    z: number,
    n: THREE.Vector3,
    fin: number
  ) => {
    positions.push(x, y, z)
    normals.push(n.x, n.y, n.z)
    along.push(s(z))
    fins.push(fin)
    return positions.length / 3 - 1
  }
  const n = new V()

  // The body: rings of an egg-shaped section, broadest behind the head.
  const RINGS = 22
  const SIDES = 14
  const start = positions.length / 3
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS
    const z = lerp(NOSE, ROOT, t)
    const w =
      0.018 + 0.108 * Math.sin(Math.PI * Math.pow(t, 0.55)) * (1 - 0.2 * t)
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2
      const up = Math.sin(a) > 0
      const x = Math.cos(a) * w
      const y = Math.sin(a) * w * (up ? 0.85 : 0.62)
      n.set(Math.cos(a), Math.sin(a) * (up ? 1.1 : 1.5), 0).normalize()
      vertex(x, y, z, n, 0)
    }
  }
  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < SIDES; j++) {
      const a = start + i * SIDES + j
      const b = start + i * SIDES + ((j + 1) % SIDES)
      const c = a + SIDES
      const d = b + SIDES
      indices.push(a, c, b, b, c, d)
    }
  }
  const nose = vertex(0, 0, NOSE + 0.02, n.set(0, 0, 1), 0)
  const tail = vertex(0, 0, ROOT - 0.005, n.set(0, 0, -1), 0)
  for (let j = 0; j < SIDES; j++) {
    const k = (j + 1) % SIDES
    indices.push(nose, start + k, start + j)
    const last = start + RINGS * SIDES
    indices.push(tail, last + j, last + k)
  }

  // Fins: flat fans around a centre, spread flat so they read from above.
  const fan = (
    center: THREE.Vector3,
    edge: (u: number) => [number, number],
    steps: number
  ) => {
    const c = vertex(center.x, center.y, center.z, UP, 1)
    let previous = -1
    for (let i = 0; i <= steps; i++) {
      const [x, z] = edge(i / steps)
      const v = vertex(x, center.y, z, UP, 1)
      if (previous >= 0) indices.push(c, previous, v)
      previous = v
    }
  }
  // The tail: two rounded lobes with a shallow notch between them.
  fan(
    new V(0, 0.005, ROOT + 0.04),
    (u) => {
      const a = lerp(-1.05, 1.05, u)
      const r = 0.27 * (0.7 + 0.3 * Math.pow(Math.abs(Math.sin(2 * a)), 0.7))
      return [Math.sin(a) * r, ROOT + 0.04 - Math.cos(a) * r]
    },
    24
  )
  // Pectoral fins: rounded paddles swept back from behind the head.
  for (const side of [-1, 1]) {
    const center = new V(side * 0.12, -0.02, 0.2)
    const sweep = side * 0.55
    fan(
      center,
      (u) => {
        const a = u * Math.PI * 2
        const lx = Math.cos(a) * 0.075
        const lz = Math.sin(a) * 0.05
        return [
          center.x + lx * Math.cos(sweep) - lz * Math.sin(sweep),
          center.z + lx * Math.sin(sweep) + lz * Math.cos(sweep),
        ]
      },
      16
    )
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute("aAlong", new THREE.Float32BufferAttribute(along, 1))
  geometry.setAttribute("aFin", new THREE.Float32BufferAttribute(fins, 1))
  geometry.setIndex(indices)
  return geometry
}

const swimGlsl = /* glsl */ `
attribute float aAlong;
attribute float aFin;
attribute vec4 aSwim;
attribute vec2 aKind;
`

const koiFragmentGlsl = /* glsl */ `
uniform vec3 uKoiWhite;
uniform vec3 uKoiRed;
uniform vec3 uKoiGold;
uniform vec3 uKoiInk;
uniform vec3 uKoiWater;
uniform float uKoiGlow;
varying vec3 vKoi;
varying vec2 vKind;
varying float vFin;
varying float vKoiDepth;
float koiHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float koiNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(koiHash(i), koiHash(i + vec2(1.0, 0.0)), f.x),
    mix(koiHash(i + vec2(0.0, 1.0)), koiHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float koiPatches(vec2 p, float seed) {
  return koiNoise(p * 6.0 + seed * 13.1) * 0.65 + koiNoise(p * 13.0 + seed * 7.7) * 0.35;
}
`

/*
 * The body wave: a sine that travels from head to tail and grows towards
 * the tail, plus a curve into the turn. Pectoral fins scull. The colour
 * patterns are the classic varieties: kohaku, sanke, ogon, tancho, showa.
 */
function swim(
  material: THREE.Material,
  colors?: Record<string, THREE.Color>,
  glow?: { value: number }
) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${swimGlsl}${
          colors
            ? "varying vec3 vKoi;\nvarying vec2 vKind;\nvarying float vFin;\nvarying float vKoiDepth;"
            : ""
        }`
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
float koiS = aAlong;
transformed.x += sin(aSwim.x - koiS * 5.5) * aSwim.y * (0.12 + koiS * koiS)
  + aSwim.z * koiS * koiS;
transformed.y += aFin * step(koiS, 0.5) * sin(aSwim.x * 0.5 + sign(position.x) * 1.4)
  * 0.15 * abs(position.x);
${
  colors
    ? "vKoi = position;\nvKind = aKind;\nvFin = aFin;\nvKoiDepth = -(modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;"
    : ""
}`
      )
    if (!colors) return
    Object.assign(shader.uniforms, {
      uKoiWhite: { value: colors.white },
      uKoiRed: { value: colors.red },
      uKoiGold: { value: colors.gold },
      uKoiInk: { value: colors.ink },
      uKoiWater: { value: colors.water },
      uKoiGlow: glow ?? { value: 0 },
    })
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${koiFragmentGlsl}`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
vec2 kp = vKoi.xz;
float top = smoothstep(-0.03, 0.03, vKoi.y + vFin);
float kind = vKind.x;
float seed = vKind.y;
float n = koiPatches(kp, seed);
vec3 koi;
if (kind < 0.5) {
  koi = mix(uKoiWhite, uKoiRed, smoothstep(0.5, 0.56, n) * top);
} else if (kind < 1.5) {
  koi = mix(uKoiWhite, uKoiRed, smoothstep(0.52, 0.58, n) * top);
  koi = mix(koi, uKoiInk, smoothstep(0.7, 0.74, koiNoise(kp * 24.0 + seed * 3.0)) * top);
} else if (kind < 2.5) {
  koi = uKoiGold * (0.88 + 0.24 * koiNoise(kp * 40.0));
} else if (kind < 3.5) {
  float spot = length((kp - vec2(0.0, 0.36)) * vec2(1.0, 1.25));
  koi = mix(uKoiRed, uKoiWhite, max(smoothstep(0.06, 0.07, spot), 1.0 - top));
} else {
  koi = mix(uKoiInk, uKoiRed, smoothstep(0.55, 0.6, n) * top);
  koi = mix(koi, uKoiWhite, max(smoothstep(0.62, 0.68, koiPatches(kp, seed + 4.0)) * top, (1.0 - top) * 0.6));
}
// Fins are pale and thin enough to see the water through; deeper fish
// fade into it.
koi = mix(koi, mix(uKoiWhite, uKoiWater, 0.45), vFin * 0.6);
float sunk = smoothstep(0.05, 0.8, vKoiDepth);
diffuseColor.rgb = mix(koi, uKoiWater, sunk * 0.4) * mix(1.0, 0.7, sunk);
// By night the pale fish still show, the way they do under a moon.
totalEmissiveRadiance += diffuseColor.rgb * uKoiGlow;`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nif (kind > 1.5 && kind < 2.5) roughnessFactor = 0.28;"
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "#include <metalnessmap_fragment>\nif (kind > 1.5 && kind < 2.5) metalnessFactor = 0.55;"
      )
  }
  material.customProgramCacheKey = () => `koi-${colors ? "color" : "depth"}`
  return material
}

type Fish = {
  x: number
  z: number
  y: number
  heading: number
  turn: number
  speed: number
  phase: number
  length: number
  seed: number
  depth: number
}

/* ── The scene ────────────────────────────────────────────────────────── */

export function* create(
  stage: Stage,
  choice: { fish: { name: string; merged: number }[] }
): Build {
  const { add, materials, wind, air, low } = stage
  const rand = random(7)
  let season: Season = "winter"

  /* Banks and bed in one sheet, coloured by height. */
  const sheet = new THREE.PlaneGeometry(40, 28, low ? 140 : 220, low ? 98 : 154)
  sheet.rotateX(-Math.PI / 2)
  {
    const position = sheet.getAttribute("position")
    for (let i = 0; i < position.count; i++)
      position.setY(i, height(position.getX(i), position.getZ(i)))
    sheet.computeVertexNormals()
  }
  const caustics = { value: new THREE.Color() }
  const bed = {
    uBank: { value: new THREE.Color() },
    uWet: { value: new THREE.Color() },
    uPebble: {
      value: materials.stone.clone().lerp(materials.silt, 0.35),
    },
    uSilt: { value: materials.silt },
    uSnowy: { value: 0 },
  }
  const sheetMaterial = new THREE.MeshPhysicalMaterial({
    roughness: 1,
    sheenRoughness: 0.7,
  })
  /*
   * Coloured per pixel by height: moss or snow on the bank, darker where
   * it's wet, then pebbles in the shallows giving way to silt in the deep.
   * Sunlight broken by the ripples plays over the bed.
   */
  sheetMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bed)
    shader.uniforms.uCaustics = caustics
    shader.uniforms.uTime = wind.uTime
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBed;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvBed = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
uniform vec3 uCaustics;
uniform float uTime;
uniform vec3 uBank;
uniform vec3 uWet;
uniform vec3 uPebble;
uniform vec3 uSilt;
uniform float uSnowy;
varying vec3 vBed;
${noiseGlsl}
float caustic(vec2 uv, float t) {
  // After joltz0r's tileable water caustic.
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float tn = t * (1.0 - 3.5 / float(n + 1));
    i = p + vec2(cos(tn - i.x) + sin(tn + i.y), sin(tn - i.y) + cos(tn + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tn) / 0.005), p.y / (cos(i.y + tn) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return pow(abs(c), 8.0);
}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
float depthHere = -vBed.y;
vec3 bankColor = uBank * mix(0.84 + 0.24 * gardenFbm(vBed.xz * 1.4), 0.96 + 0.04 * gardenFbm(vBed.xz * 2.5), uSnowy);
bankColor = mix(bankColor, uWet, smoothstep(-0.12, 0.02, depthHere) * 0.5);
float deep = smoothstep(0.05, 0.6, depthHere);
vec3 bedColor = mix(uPebble, uSilt, deep) * (0.85 + 0.3 * gardenFbm(vBed.xz * 6.0) * (1.0 - deep));
diffuseColor.rgb = mix(bankColor, bedColor, smoothstep(-0.02, 0.06, depthHere));`
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `float under = smoothstep(-0.02, -0.12, vBed.y) * (1.0 - smoothstep(0.1, 0.9, -vBed.y) * 0.6);
outgoingLight += uCaustics * caustic(vBed.xz * 0.28, uTime * 0.25) * under * diffuseColor.rgb;
#include <opaque_fragment>`
      )
  }
  sheetMaterial.customProgramCacheKey = () => "koi-bed"
  const banks = new THREE.Mesh(sheet, sheetMaterial)
  banks.receiveShadow = true
  add(banks)
  yield

  /* Stones along the shore, half in the water. */
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: materials.stone,
    roughness: 0.85,
  })
  const snowMaterial = new THREE.MeshPhysicalMaterial({
    color: materials.snow,
    roughness: 0.78,
    sheen: 0.6,
    sheenRoughness: 0.55,
  })
  const caps: THREE.Mesh[] = []
  let seed = 80
  for (const outcrop of outcrops) {
    for (let k = 0; k < outcrop.count; k++) {
      // The first stone is the big one; the rest settle around it.
      const size = outcrop.size * (k === 0 ? 1 : 0.35 + rand() * 0.4)
      const p = around(
        outcrop.a + (k === 0 ? 0 : (rand() - 0.5) * 0.35),
        k === 0 ? 0.15 : -0.3 + rand() * 0.9
      )
      const stone = new THREE.Mesh(blob(seed++, 4, 0.5, 2.4), stoneMaterial)
      stone.position.set(p.x, height(p.x, p.z) + size * 0.1, p.z)
      stone.scale.set(size * 1.3, size * 0.62, size)
      stone.rotation.y = rand() * Math.PI
      stone.castShadow = stone.receiveShadow = true
      add(stone)
      const cap = new THREE.Mesh(blob(seed++, 3, 0.2), snowMaterial)
      cap.position.copy(stone.position).add(new V(0, size * 0.45, 0))
      cap.scale.set(size * 0.95, size * 0.18, size * 0.72)
      cap.rotation.y = stone.rotation.y
      add(cap)
      caps.push(cap)
    }
  }
  // A few stones sunk in the pond, for depth, in the water's colour.
  const sunkMaterial = new THREE.MeshStandardMaterial({
    color: materials.stone
      .clone()
      .lerp(materials.silt, 0.55)
      .multiplyScalar(0.7),
    roughness: 0.9,
  })
  for (let k = 0; k < 6; k++) {
    const p = around(rand() * Math.PI * 2, -1 - rand() * 2.5)
    const size = 0.3 + rand() * 0.35
    const stone = new THREE.Mesh(blob(seed++, 3, 0.5, 2), sunkMaterial)
    stone.position.set(p.x, height(p.x, p.z) + size * 0.1, p.z)
    stone.scale.set(size * 1.3, size * 0.5, size)
    stone.receiveShadow = true
    add(stone)
  }
  yield

  /* The water. */
  const pond = createPond({
    reflect: !low,
    time: wind.uTime,
    wind: wind.uWind,
    ground,
    clarity: 0.8,
  })
  add(pond.mesh)
  yield

  /* Lily pads, in spring and summer. */
  const padShape = flatShape(
    (a) => 1 - 0.95 * Math.exp(-((a - Math.PI) ** 2) / 0.012),
    48,
    0.32
  )
  const padMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.55,
    side: THREE.DoubleSide,
  })
  const pads = Array.from({ length: low ? 8 : 14 }, (_, i) => {
    // By the rocks, and along the near shore.
    const a = [3.75, 5.45, 2.35, 0.75][i % 4]!
    const p = around(a + (rand() - 0.5) * 0.5, -0.9 - rand() * 1.4)
    return {
      x: p.x,
      z: p.z,
      spin: rand() * Math.PI * 2,
      size: 1 + rand() * 0.8,
    }
  })
  const lilies = new THREE.InstancedMesh(padShape, padMaterial, pads.length)
  lilies.receiveShadow = true
  add(lilies)
  yield

  /* Food: pellets that float, drift on the breeze, and get eaten. */
  const FOOD = 30
  const food = Array.from({ length: FOOD }, () => ({
    x: 0,
    z: 0,
    age: -1,
  }))
  const pellets = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.022, 6, 4),
    new THREE.MeshStandardMaterial({
      color: materials.bark.clone().multiplyScalar(1.8),
      roughness: 0.8,
    }),
    FOOD
  )
  pellets.frustumCulled = false
  add(pellets)
  yield

  /* The koi. */
  const glow = { value: 0 }
  const largest = Math.max(1, ...choice.fish.map((f) => f.merged))
  const fish: Fish[] = choice.fish.map(({ merged }, i) => {
    const p = around(rand() * Math.PI * 2, -1.5 - rand() * 3)
    return {
      x: p.x,
      z: p.z,
      y: -0.3,
      heading: rand() * Math.PI * 2,
      turn: 0,
      speed: 0.3,
      phase: rand() * 10,
      length: 0.8 + 0.7 * Math.sqrt(merged / largest),
      seed: i * 1.37 + 0.4,
      depth: 0.22 + rand() * 0.3,
    }
  })
  const koiGeometry = koiShape()
  const swimAttribute = new THREE.InstancedBufferAttribute(
    new Float32Array(fish.length * 4),
    4
  )
  swimAttribute.setUsage(THREE.DynamicDrawUsage)
  koiGeometry.setAttribute("aSwim", swimAttribute)
  // The biggest fish gets the gold; the rest take turns at the classics.
  const kinds = [0, 3, 1, 4, 0, 1]
  const gold = choice.fish.findIndex((f) => f.merged === largest)
  koiGeometry.setAttribute(
    "aKind",
    new THREE.InstancedBufferAttribute(
      new Float32Array(
        fish.flatMap((f, i) => [
          i === gold ? 2 : kinds[i % kinds.length]!,
          f.seed,
        ])
      ),
      2
    )
  )
  const koiMaterial = swim(
    new THREE.MeshStandardMaterial({
      roughness: 0.4,
      side: THREE.DoubleSide,
    }),
    { ...materials.koi, water: materials.silt.clone().multiplyScalar(1.5) },
    glow
  )
  const koi = new THREE.InstancedMesh(koiGeometry, koiMaterial, fish.length)
  koi.castShadow = true
  koi.frustumCulled = false
  koi.customDepthMaterial = swim(new THREE.MeshDepthMaterial())
  add(koi)
  yield

  /* Weather. */
  const snow = new Snow(low ? 500 : 1800, 0, pond.ripple, ground)
  add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 50 : 120, leafMaterial, pond.ripple, ground)
  add(leaves.mesh)
  // Leaves come from trees just out of view, upwind behind the pond.
  const fallSpots = Array.from(
    { length: 24 },
    () => new V(-13 + rand() * 16, 4 + rand() * 1.5, -6 + rand() * 8)
  )
  yield

  /* Seasons. */
  /* Interaction. */
  const plane = new THREE.Plane(UP, 0)
  const hit = new V()
  const cursor = { x: 0, z: 0, until: -1 }
  let lastTrail = 0
  let now = 0
  const onWater = (ray: THREE.Ray) =>
    ray.intersectPlane(plane, hit) !== null && height(hit.x, hit.z) < -0.05
  yield

  /* Each step: the fish decide where to go, then swim there. */
  const matrix = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const euler = new THREE.Euler(0, 0, 0, "YXZ")
  const place = new V()
  const size = new V()
  const angleTo = (from: number, to: number) =>
    Math.atan2(Math.sin(to - from), Math.cos(to - from))
  const seasonPace = () => (season === "winter" ? 0.45 : 1)

  const stepFish = (dt: number, time: number) => {
    const swimData = swimAttribute.array as Float32Array
    fish.forEach((f, i) => {
      const dx = Math.sin(f.heading)
      const dz = Math.cos(f.heading)
      let steer =
        0.45 * Math.sin(time * 0.27 + f.seed * 3.1) +
        0.3 * Math.sin(time * 0.11 + f.seed * 7.3)
      let pace =
        (0.3 + 0.12 * Math.sin(time * 0.2 + f.seed)) * f.length * seasonPace()
      let rise = f.depth * (season === "winter" ? 1.8 : 1)

      // Keep to deep water: feel ahead to either side and turn to the deeper.
      const reach = 0.5 + f.length
      const feel = (angle: number) =>
        height(
          f.x + Math.sin(f.heading + angle) * reach,
          f.z + Math.cos(f.heading + angle) * reach
        )
      const ahead = feel(0)
      if (ahead > -0.4) {
        const left = feel(0.6)
        const right = feel(-0.6)
        steer += (left < right ? 1 : -1) * 2.4 * smooth(ahead, -0.4, -0.1)
      }

      // Give the others room.
      for (let j = 0; j < fish.length; j++) {
        if (j === i) continue
        const o = fish[j]!
        const ox = o.x - f.x
        const oz = o.z - f.z
        const room = (f.length + o.length) * 0.55
        const d2 = ox * ox + oz * oz
        if (d2 > room * room || d2 < 1e-6) continue
        const d = Math.sqrt(d2)
        const side = dx * oz - dz * ox
        steer -= Math.sign(side) * 2 * (1 - d / room)
        // And if they're already touching, ease apart.
        f.x -= (ox / d) * (room - d) * 0.8 * dt
        f.z -= (oz / d) * (room - d) * 0.8 * dt
      }

      // Food first, then the cursor.
      let goal: { x: number; z: number } | null = null
      let best = 36
      for (const p of food) {
        if (p.age < 0) continue
        const d2 = (p.x - f.x) ** 2 + (p.z - f.z) ** 2
        if (d2 < best) {
          best = d2
          goal = p
        }
      }
      const hungry = goal !== null
      if (!goal && time < cursor.until) {
        const d2 = (cursor.x - f.x) ** 2 + (cursor.z - f.z) ** 2
        if (d2 < 16 && d2 > 0.3) goal = cursor
      }
      if (goal) {
        const want = Math.atan2(goal.x - f.x, goal.z - f.z)
        steer += THREE.MathUtils.clamp(
          angleTo(f.heading, want) * 2.5,
          -2.6,
          2.6
        )
        pace = (hungry ? 0.8 : Math.max(pace, 0.45)) * f.length
        if (hungry && best < 2.5) rise = 0.05
      }

      f.turn += (steer - f.turn) * (1 - Math.exp(-2.5 * dt))
      f.heading += f.turn * dt
      f.speed += (pace - f.speed) * (1 - Math.exp(-1.5 * dt))
      f.x += Math.sin(f.heading) * f.speed * dt
      f.z += Math.cos(f.heading) * f.speed * dt
      // Never beach: a fish in the shallows is nudged back towards the middle.
      if (height(f.x, f.z) > -0.25) {
        f.x -= f.x * 0.4 * dt
        f.z -= f.z * 0.4 * dt
      }
      const floor = -height(f.x, f.z) - 0.08
      f.y += (-Math.min(rise, floor) - f.y) * (1 - Math.exp(-1.2 * dt))
      f.phase += dt * (3 + f.speed * 10)

      // Eat what's at the mouth.
      if (hungry) {
        const mx = f.x + Math.sin(f.heading) * f.length * 0.5
        const mz = f.z + Math.cos(f.heading) * f.length * 0.5
        for (const p of food) {
          if (p.age < 0) continue
          if ((p.x - mx) ** 2 + (p.z - mz) ** 2 < 0.03 && f.y > -0.15) {
            p.age = -1
            pond.ripple(mx, mz, 0.35)
          }
        }
      }

      swimData[i * 4] = f.phase
      swimData[i * 4 + 1] = 0.035 + f.speed * 0.07
      swimData[i * 4 + 2] = -f.turn * 0.08
      euler.set(0, f.heading, -f.turn * 0.06)
      q.setFromEuler(euler)
      place.set(f.x, f.y, f.z)
      size.setScalar(f.length)
      matrix.compose(place, q, size)
      koi.setMatrixAt(i, matrix)
    })
    swimAttribute.needsUpdate = true
    koi.instanceMatrix.needsUpdate = true
  }

  const stepFood = (dt: number) => {
    const drift = air.wind(0.2, place)
    food.forEach((p, i) => {
      if (p.age >= 0) {
        p.age += dt
        p.x += drift.x * 0.05 * dt
        p.z += drift.z * 0.05 * dt
        if (p.age > 30 || height(p.x, p.z) > -0.02) p.age = -1
      }
      const bob = 0.004 * Math.sin(now * 2 + i)
      matrix.makeScale(
        p.age >= 0 ? 1 : 0,
        p.age >= 0 ? 1 : 0,
        p.age >= 0 ? 1 : 0
      )
      matrix.setPosition(p.x, 0.005 + bob, p.z)
      pellets.setMatrixAt(i, matrix)
    })
    pellets.instanceMatrix.needsUpdate = true
  }

  const placePads = () => {
    pads.forEach((pad, i) => {
      q.setFromAxisAngle(UP, pad.spin + 0.05 * Math.sin(now * 0.2 + i))
      place.set(pad.x, 0.008, pad.z)
      size.setScalar(pad.size)
      matrix.compose(place, q, size)
      lilies.setMatrixAt(i, matrix)
    })
    lilies.instanceMatrix.needsUpdate = true
  }
  placePads()

  const feed = (x: number, z: number) => {
    pond.ripple(x, z, 0.6)
    stage.hear("drop", 0.9)
    for (let k = 0; k < 7; k++) {
      const slot = food.findIndex((p) => p.age < 0)
      const p = food[slot >= 0 ? slot : k]!
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 0.35
      p.x = x + Math.cos(a) * r
      p.z = z + Math.sin(a) * r
      p.age = 0
    }
  }

  return {
    view: {
      look: new V(0, -0.4, 0.4),
      pitch: 56,
      fit: 5,
      near: 6.5,
      far: 8,
      focus: new V(0, 0, 0.4),
      shade: { center: new V(0, -0.4, 0.4), size: 12 },
    },
    bed: { pond: 1, leaves: 0.4 },
    season(next, light) {
      season = next
      const winter = season === "winter"
      for (const cap of caps) cap.visible = winter
      snow.points.visible = winter
      leaves.mesh.visible = !winter
      leaves.clear()
      leaves.mesh.geometry.dispose()
      leaves.mesh.geometry =
        season === "spring" ? leafShapes.petal() : leafShapes.maple()
      leaves.recolor(materials.canopy[season])
      lilies.visible = season === "spring" || season === "summer"
      padMaterial.color
        .copy(materials.canopy.summer[1]!)
        .multiplyScalar(season === "spring" ? 0.85 : 0.7)
      bed.uBank.value.copy(winter ? materials.snow : materials.moss)
      bed.uWet.value
        .copy(light.horizon)
        .lerp(light.sky, 0.5)
        .multiplyScalar(0.4)
      bed.uSnowy.value = winter ? 1 : 0
      sheetMaterial.sheen = winter ? 0.6 : 0
    },
    daylight(light) {
      pond.daylight(light)
      snow.daylight(light, materials.snow)
      glow.value = 0.22 * light.night
      caustics.value
        .copy(light.light)
        .multiplyScalar(light.sunDir.y > 0 ? light.lightIntensity * 0.3 : 0.05)
    },
    step(dt, time, warming) {
      now = time
      stepFish(dt, time)
      stepFood(dt)
      if (season === "winter") {
        if (!warming) snow.update(dt, time, air)
      } else {
        const rate =
          (season === "summer" ? 0.06 : 0.35) +
          stage.gust() * (season === "summer" ? 0.3 : 2)
        leaves.update(dt, air, rate, fallSpots)
      }
      // Now and then a fish near the top breaks the surface.
      if (!warming && rand() < dt * 0.15) {
        const f = fish[Math.floor(rand() * fish.length)]
        if (f && f.y > -0.25)
          pond.ripple(
            f.x + Math.sin(f.heading) * f.length * 0.5,
            f.z + Math.cos(f.heading) * f.length * 0.5,
            0.25
          )
      }
    },
    resize({ height: px, halfFov, pixels }) {
      pond.resize(pixels.x, pixels.y)
      snow.resize(px, halfFov)
    },
    hover(ray, time) {
      if (!onWater(ray)) return false
      cursor.x = hit.x
      cursor.z = hit.z
      cursor.until = time + 2.5
      if (time - lastTrail > 0.16 && air.push.velocity.lengthSq() > 0.5) {
        pond.ripple(hit.x, hit.z, 0.22)
        lastTrail = time
      }
      // Point at a fish and it tells you which project it is.
      const near = fish.findIndex(
        (f) => Math.hypot(f.x - hit.x, f.z - hit.z) < f.length * 0.42
      )
      if (near < 0) return true
      const { name, merged } = choice.fish[near]!
      return `${name}, ${merged} merged`
    },
    tap(ray) {
      if (onWater(ray)) feed(hit.x, hit.z)
    },
    dispose() {
      pond.dispose()
    },
  }
}

/*
 * The sky and everything far away: a gradient dome with soft drifting
 * clouds, the sun by day, the moon and stars by night, ink-wash mountains
 * and mist on the water. Light follows the sun's height through four
 * moments (night, twilight, golden hour, day), each a set of --garden-*
 * tokens, blended continuously.
 */
import * as THREE from "three"
import { getMoonIllumination } from "suncalc"
import type { Season, Sun } from "@/lib/garden"
import { random } from "@/lib/random"
import { V, fbm2, lerp, paintTexture, smooth, tokenReader } from "./kit"

/* ── Daylight ──────────────────────────────────────────────────────────── */

const keyframes = [
  { at: -14, name: "night", light: 0.5, environment: 0.35 },
  { at: -4, name: "twilight", light: 0.12, environment: 0.5 },
  { at: 4, name: "golden", light: 1.7, environment: 0.8 },
  { at: 22, name: "day", light: 2.5, environment: 1 },
] as const

type Tones = { sky: THREE.Color; horizon: THREE.Color; light: THREE.Color }

export type Daylight = {
  sky: THREE.Color
  horizon: THREE.Color
  /** Colour and strength of the sun, or the moon at night. */
  light: THREE.Color
  lightIntensity: number
  environment: number
  /** Where the light comes from, for shading and shadows. */
  lightDir: THREE.Vector3
  /** Where the sun is in the sky, for its glow and disc. */
  sunDir: THREE.Vector3
  moonDir: THREE.Vector3
  /** 0 by day, 1 in full night: stars, the moon, the lantern. */
  night: number
  elevation: number
}

const MOON = new V(-0.36, 0.3, -1).normalize()
/** How wide the sun's arc is, in radians: narrow enough to set inside the frame. */
const ARC = 1.05
const MOONLIGHT = new V(-0.55, 0.62, 0.45).normalize()

export function readDaylight() {
  const read = tokenReader()
  const tones = keyframes.map((key): Tones => ({
    sky: read(`--garden-${key.name}-sky`),
    horizon: read(`--garden-${key.name}-horizon`),
    light: read(`--garden-${key.name}-light`),
  }))
  const out: Daylight = {
    sky: new THREE.Color(),
    horizon: new THREE.Color(),
    light: new THREE.Color(),
    lightIntensity: 1,
    environment: 1,
    lightDir: new V(),
    sunDir: new V(),
    moonDir: MOON.clone(),
    night: 0,
    elevation: 0,
  }
  return (sun: Sun): Daylight => {
    const e = sun.elevation
    let i = 0
    while (i < keyframes.length - 2 && e > keyframes[i + 1]!.at) i++
    const a = keyframes[i]!
    const b = keyframes[i + 1]!
    const t = smooth(e, a.at, b.at)
    const ta = tones[i]!
    const tb = tones[i + 1]!
    out.sky.copy(ta.sky).lerp(tb.sky, t)
    out.horizon.copy(ta.horizon).lerp(tb.horizon, t)
    out.light.copy(ta.light).lerp(tb.light, t)
    out.lightIntensity = lerp(a.light, b.light, t)
    out.environment = lerp(a.environment, b.environment, t)
    out.elevation = e
    out.night = 1 - smooth(e, -10, -2)

    // The sun crosses the back of the garden from left to right; at night
    // it carries on round behind, so dusk glows on the right, dawn on the left.
    const swing = sun.up
      ? (sun.progress - 0.5) * ARC
      : ARC / 2 + sun.progress * (Math.PI * 2 - ARC)
    toward(out.sunDir, swing, e)
    // The moon is up on the left as dusk falls, climbs and drifts a little
    // through the night, and fades with the dawn: always in the frame, and
    // always left of the page's title.
    if (!sun.up)
      toward(
        out.moonDir,
        -0.46 + 0.18 * sun.progress,
        10 + 7 * Math.sin(Math.PI * sun.progress)
      )
    if (e > -4) {
      // Shade from the sun's side but a little in front, never grazing.
      const lift = THREE.MathUtils.degToRad(Math.max(e, 9))
      out.lightDir.set(Math.sin(swing) * 0.9, Math.tan(lift), 0.5).normalize()
    } else out.lightDir.copy(MOONLIGHT)
    return out
  }
}

/** Points `out` at a place in the sky: `swing` radians right of ahead, `elevation` degrees up. */
function toward(out: THREE.Vector3, swing: number, elevation: number) {
  const el = THREE.MathUtils.degToRad(elevation)
  out.set(
    Math.sin(swing) * Math.cos(el),
    Math.sin(el),
    -Math.cos(swing) * Math.cos(el)
  )
}

/* ── The dome ──────────────────────────────────────────────────────────── */

const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`

const skyFragment = /* glsl */ `
uniform vec3 uTop, uHorizon, uGround, uSunColor, uSunDir, uMoonDir, uGlowDir;
uniform vec3 uCloudLit, uCloudShade;
uniform vec3 uMoonLight, uMeteorFrom, uMeteorTo;
uniform float uMeteor;
uniform float uSunDisc, uMoon, uStars, uCover, uTime;
varying vec3 vDir;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 3.7);
    a *= 0.5;
  }
  return s;
}

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.62, h), 0.85));
  // Below the horizon only the environment map ever looks: the ground's bounce.
  c = mix(c, uGround, smoothstep(0.0, -0.25, d.y));

  // The sun's warmth spreads along the horizon when it is low.
  float s = max(dot(d, uSunDir), 0.0);
  float low = 1.0 - smoothstep(0.0, 0.5, uSunDir.y);
  c += uSunColor * (pow(s, 6.0) * (0.12 + 0.35 * low) * (1.0 - smoothstep(0.0, 0.45, h) * 0.6)
                  + pow(s, 120.0) * 0.5);
  c += uSunColor * smoothstep(0.99965, 0.9998, s) * uSunDisc;

  // Stars, faint and few, fading into the haze near the horizon.
  if (uStars > 0.0) {
    vec2 sp = vec2(atan(d.z, d.x) * 140.0, d.y * 280.0);
    vec2 id = floor(sp);
    vec2 f = fract(sp) - 0.5;
    float r = hash(id);
    if (r > 0.982) {
      vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
      float star = smoothstep(0.16, 0.0, length(f - off * 0.6));
      float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
      c += vec3(star * twinkle * uStars * smoothstep(0.04, 0.3, d.y) * (r - 0.982) * 40.0);
    }
  }

  // A shooting star: a bright head, and a tail that thins out behind it.
  if (uMeteor > 0.0) {
    float head = uMeteor * 1.35;
    vec3 along = uMeteorTo - uMeteorFrom;
    float t = clamp(dot(d - uMeteorFrom, along) / dot(along, along), max(head - 0.35, 0.0), min(head, 1.0));
    float off = length(d - uMeteorFrom - along * t);
    float tail = smoothstep(head - 0.35, head, t) * smoothstep(1.35, 1.0, head);
    c += vec3(0.9, 0.95, 1.0) * uStars * tail * tail * (exp(-off * off * 900000.0) + 0.25 * exp(-off * off * 60000.0));
  }

  // The moon, as it is tonight: a sphere with its seas, lit from where the
  // sun stands, the dark side barely there, and a halo in the haze.
  float m = dot(d, uMoonDir);
  vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), -uMoonDir));
  vec3 upward = cross(-uMoonDir, across);
  vec2 mp = vec2(dot(d, across), dot(d, upward)) / 0.0268;
  float mr = length(mp);
  float disc = (1.0 - smoothstep(0.96, 1.0, mr)) * step(0.0, m);
  vec3 mn = vec3(mp, sqrt(max(1.0 - mr * mr, 0.0)));
  float maria = smoothstep(0.42, 0.68, fbm(mp * 1.35 + 5.2)) * 0.34 + 0.1 * vnoise(mp * 7.0);
  float sunlit = smoothstep(-0.04, 0.22, dot(mn, uMoonLight));
  float full = 0.5 + 0.5 * uMoonLight.z;
  c = mix(c, vec3(0.97, 0.96, 0.91) * (1.0 - maria) * (0.035 + 0.965 * sunlit) + c * (1.0 - sunlit), disc * uMoon);
  c += uMoon * (0.25 + 0.75 * full) * uCloudLit * (pow(max(m, 0.0), 2400.0) * 0.45 * (1.0 - disc) + pow(max(m, 0.0), 40.0) * 0.12);

  // Clouds: soft drifting banks, lit from the side the light comes from.
  vec2 cp = d.xz / (d.y + 0.1) * vec2(0.9, 1.6) + vec2(uTime * 0.006, uTime * 0.0015);
  float n = fbm(cp);
  float band = smoothstep(0.02, 0.14, d.y) * (1.0 - 0.5 * smoothstep(0.5, 0.95, d.y));
  float cover = smoothstep(uCover, uCover + 0.3, n) * band;
  float toward = fbm(cp + normalize(uGlowDir.xz + 1e-4) * 0.22);
  float lit = clamp(0.55 + (n - toward) * 3.2, 0.0, 1.0);
  vec3 cloud = mix(uCloudShade, uCloudLit, lit);
  float g = max(dot(d, uGlowDir), 0.0);
  cloud += uSunColor * pow(g, 10.0) * 0.6 * (1.0 - cover);
  c = mix(c, cloud, cover * 0.88);

  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const coverBySeason: Record<Season, number> = {
  winter: 0.5,
  spring: 0.54,
  summer: 0.6,
  autumn: 0.52,
}

/* ── Mountains ─────────────────────────────────────────────────────────── */

const mountainVertex = /* glsl */ `
attribute float aHeight;
varying float vHeight;
varying float vX;
void main() {
  vHeight = aHeight;
  vX = position.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const mountainFragment = /* glsl */ `
uniform vec3 uRidge, uHaze;
varying float vHeight;
varying float vX;
void main() {
  // Ink wash: darkest along the ridge, dissolving into mist at the foot.
  float k = pow(smoothstep(0.0, 1.0, vHeight), 0.7);
  float wash = 0.94 + 0.06 * sin(vX * 0.9 + sin(vX * 0.23) * 3.0);
  gl_FragColor = vec4(mix(uHaze, uRidge * wash, k), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const ridges = [
  { z: -34, height: 4.2, seed: 2.2, haze: 0.22 },
  { z: -54, height: 8, seed: 1.3, haze: 0.42 },
  { z: -82, height: 13.5, seed: 4.1, haze: 0.6 },
]

function ridge(spec: (typeof ridges)[number], index: number) {
  const steps = 1400
  const positions: number[] = []
  const heights: number[] = []
  const indices: number[] = []
  const width = 150 + index * 70
  for (let i = 0; i <= steps; i++) {
    const x = -width + (2 * width * i) / steps
    const broad = fbm2(x * 0.022 + spec.seed * 10, spec.seed, 5)
    const detail = fbm2(x * 0.16, spec.seed * 3, 3)
    const peak = Math.exp(-Math.pow((x + 12 + index * 26) / 15, 2)) * 0.55
    const top =
      spec.height * (0.12 + 1.25 * Math.pow(broad, 1.7) + 0.07 * detail + peak)
    positions.push(x, -4, 0, x, top, 0)
    heights.push(0, 1)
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
  geometry.setAttribute("aHeight", new THREE.Float32BufferAttribute(heights, 1))
  geometry.setIndex(indices)
  const material = new THREE.ShaderMaterial({
    vertexShader: mountainVertex,
    fragmentShader: mountainFragment,
    uniforms: {
      uRidge: { value: new THREE.Color() },
      uHaze: { value: new THREE.Color() },
    },
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.z = spec.z
  return { mesh, material, haze: spec.haze }
}

/* ── Assembly ──────────────────────────────────────────────────────────── */

export function createSky(options: { low: boolean }) {
  const group = new THREE.Group()
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunDir: { value: new V(0, 1, 0) },
    uMoonDir: { value: MOON.clone() },
    uGlowDir: { value: new V(0, 1, 0) },
    uCloudLit: { value: new THREE.Color() },
    uCloudShade: { value: new THREE.Color() },
    uSunDisc: { value: 1 },
    uMoon: { value: 0 },
    uMoonLight: { value: new V(0, 0, 1) },
    uMeteor: { value: 0 },
    uMeteorFrom: { value: new V(0, 1, 0) },
    uMeteorTo: { value: new V(0, 1, 0) },
    uStars: { value: 0 },
    uCover: { value: 0.55 },
    uTime: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    defines: { OCTAVES: options.low ? 3 : 5 },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
  })
  const geometry = new THREE.SphereGeometry(200, 64, 32)
  const dome = new THREE.Mesh(geometry, material)
  dome.renderOrder = -1
  dome.frustumCulled = false
  group.add(dome)

  // A copy of the dome alone, for lighting the garden with its own sky.
  const environment = new THREE.Scene()
  environment.add(new THREE.Mesh(geometry, material))

  const mountains = ridges.map(ridge)
  for (const m of mountains) group.add(m.mesh)

  // Mist: wisps drifting low over the water.
  const mistTexture = paintTexture(
    512,
    128,
    (u, v) => {
      const dx = (u - 0.5) * 2
      const dy = (v - 0.5) * 2
      const edge = 1 - smooth(Math.sqrt(dx * dx + dy * dy), 0.2, 1)
      return edge * edge * (0.35 + 0.8 * fbm2(u * 7, v * 3.5, 4))
    },
    "alpha"
  )
  const mistMaterial = new THREE.MeshBasicMaterial({
    map: mistTexture,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  const mists = [
    { x: -9, y: 0.35, z: -8, w: 18, speed: 0.06 },
    { x: 6, y: 0.6, z: -13, w: 26, speed: 0.045 },
    { x: -14, y: 1.0, z: -21, w: 34, speed: 0.035 },
    { x: 12, y: 1.6, z: -30, w: 44, speed: 0.03 },
    { x: -4, y: 2.6, z: -46, w: 70, speed: 0.02 },
  ].map((spec) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.w, spec.w * 0.2),
      mistMaterial
    )
    mesh.position.set(spec.x, spec.y, spec.z)
    mesh.renderOrder = 1
    group.add(mesh)
    return { mesh, speed: spec.speed, span: spec.w + 30 }
  })

  // Where the sun stands behind tonight's moon: waxing, it lights the right.
  const { phase } = getMoonIllumination(new Date())
  uniforms.uMoonLight.value.set(
    Math.sin(phase * Math.PI * 2),
    0,
    -Math.cos(phase * Math.PI * 2)
  )

  /* A shooting star every minute or so, on a clear part of a dark sky. */
  const rand = random(Date.now())
  let nextMeteor = 12 + rand() * 40
  const meteor = () => {
    const swing = -0.5 + rand() * 1
    const height = 14 + rand() * 8
    toward(uniforms.uMeteorFrom.value, swing, height)
    const way = rand() < 0.5 ? -1 : 1
    toward(
      uniforms.uMeteorTo.value,
      swing + way * (0.18 + rand() * 0.14),
      height - 5 - rand() * 4
    )
    uniforms.uMeteor.value = 0.001
  }

  const tint = new THREE.Color()
  return {
    group,
    environment,
    /** Recolour everything far away for this daylight and season. */
    apply(light: Daylight, season: Season) {
      uniforms.uTop.value.copy(light.sky)
      uniforms.uHorizon.value.copy(light.horizon)
      uniforms.uGround.value.copy(light.horizon).multiplyScalar(0.45)
      uniforms.uSunColor.value.copy(light.light).multiplyScalar(1 - light.night)
      uniforms.uSunDir.value.copy(light.sunDir)
      uniforms.uMoonDir.value.copy(light.moonDir)
      uniforms.uGlowDir.value.copy(
        light.night > 0.5 ? light.moonDir : light.sunDir
      )
      uniforms.uSunDisc.value = light.sunDir.y > -0.02 ? 1 : 0
      uniforms.uMoon.value = 1 - smooth(light.elevation, -7, -1)
      uniforms.uStars.value = light.night
      uniforms.uCover.value = coverBySeason[season]
      // Clouds take the light's colour on their bright side, the sky's in shade.
      uniforms.uCloudLit.value
        .copy(light.horizon)
        .lerp(light.light, 0.35 + 0.25 * light.night)
        .multiplyScalar(1.04 - 0.3 * light.night)
      uniforms.uCloudShade.value
        .copy(light.sky)
        .lerp(light.horizon, 0.55)
        .multiplyScalar(0.86)
      for (const m of mountains) {
        tint.copy(light.horizon).lerp(light.sky, 0.6)
        m.material.uniforms
          .uRidge!.value.copy(tint)
          .multiplyScalar(0.66 + 0.1 * light.night)
          .lerp(light.horizon, m.haze)
        m.material.uniforms.uHaze!.value.copy(light.horizon)
      }
      mistMaterial.color.copy(light.horizon).lerp(light.light, 0.1)
      mistMaterial.opacity = 0.7 - 0.25 * light.night
    },
    update(dt: number, time: number) {
      uniforms.uTime.value = time
      if (uniforms.uMeteor.value > 0)
        uniforms.uMeteor.value =
          uniforms.uMeteor.value >= 1 ? 0 : uniforms.uMeteor.value + dt / 1.1
      else if (uniforms.uStars.value > 0.5 && (nextMeteor -= dt) < 0) {
        nextMeteor = 35 + rand() * 70
        meteor()
      }
      for (const mist of mists) {
        mist.mesh.position.x += dt * mist.speed
        if (mist.mesh.position.x > mist.span) mist.mesh.position.x = -mist.span
      }
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      for (const m of mountains) {
        m.mesh.geometry.dispose()
        m.material.dispose()
      }
      for (const mist of mists) mist.mesh.geometry.dispose()
      mistMaterial.dispose()
      mistTexture.dispose()
    },
  }
}

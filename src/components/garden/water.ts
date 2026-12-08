/*
 * The pond: a mirror bent by analytic ring ripples and the breeze, with the
 * sun or moon glinting on it. Whatever touches the water calls ripple().
 * And the thin streams that pour into it.
 */
import * as THREE from "three"
import { Reflector } from "three/addons/objects/Reflector.js"
import type { Ground } from "./kit"
import { FOG_FAR, FOG_NEAR, waterAt } from "./kit"
import type { Daylight } from "./sky"

const RIPPLES = 24

const vertex = /* glsl */ `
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

const fragment = /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform vec3 uSkyReflect;
uniform vec3 uFogColor;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
uniform vec2 uWind;
uniform vec4 uRipples[${RIPPLES}];
uniform float uClarity;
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
  // The breeze roughens the surface a little, more when it gusts, and less
  // far away, where the detail would only shimmer.
  float rough = (0.003 + length(uWind) * 0.04) / (1.0 + vDepth * 0.02);
  vec2 p = vWorld.xz;
  g += rough * vec2(
    sin(p.x * 2.3 + uTime * 0.7) + sin(p.y * 3.7 - uTime * 0.9 + p.x)
      + 0.5 * sin(p.x * 7.1 - p.y * 3.3 + uTime * 1.7),
    cos(p.y * 2.9 + uTime * 0.6) + sin(p.x * 4.1 + uTime * 1.1)
      + 0.5 * cos(p.y * 6.3 + p.x * 2.9 - uTime * 1.5)
  );
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 view = normalize(cameraPosition - vWorld);
  float facing = pow(1.0 - max(dot(n, view), 0.0), 4.0);
  float fresnel = 0.3 + 0.7 * facing;
  #ifdef REFLECT
    vec4 uv = vUv;
    uv.xy += n.xz * uv.w * 0.05;
    vec3 reflection = texture2DProj(tDiffuse, uv).rgb;
    // Looking down into clear water, the sun's glare would swamp what's
    // beneath; the glint below keeps the sparkle.
    if (uClarity > 0.0) reflection = min(reflection, uSkyReflect * 1.15);
  #else
    vec3 reflection = uSkyReflect;
  #endif
  vec3 c = mix(color, reflection, fresnel);
  // A glint of the sun or moon, broken up by the ripples.
  vec3 h = normalize(uLightDir + view);
  // Clear water is seen from above, close to where the sun's image falls:
  // there it's a true pinpoint, and the broad sheen would hide the bed.
  float glint = pow(max(dot(n, h), 0.0), mix(900.0, 40000.0, uClarity)) * 6.0
    + pow(max(dot(n, h), 0.0), 90.0) * 0.12 * (1.0 - uClarity);
  c += uLightColor * glint;
  float fog = smoothstep(uFogNear, uFogFar, vDepth);
  // Clear water shows what's beneath where you look down into it, and
  // turns to mirror at a glance; glints and distance stay opaque.
  float alpha = max(1.0 - uClarity * (1.0 - facing), max(min(glint, 1.0), fog));
  gl_FragColor = vec4(mix(c, uFogColor, fog), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export type Pond = ReturnType<typeof createPond>

export function createPond(options: {
  reflect: boolean
  time: { value: number }
  wind: { value: THREE.Vector2 }
  /** Ripples start only where this is under water. */
  ground: Ground
  /** How much of what's beneath shows when looking straight down: 0 is a mirror. */
  clarity?: number
  /** The surface's outline, flat in XY; a pond to the horizon by default. */
  shape?: THREE.BufferGeometry
  /** Where the mist starts and is total, when the scene sets its own. */
  fog?: { near: number; far: number }
}) {
  const ripples = Array.from(
    { length: RIPPLES },
    () => new THREE.Vector4(0, 0, -99, 0)
  )
  let cursor = 0
  const shader = {
    name: "GardenWater",
    uniforms: {
      color: { value: new THREE.Color() },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      uSkyReflect: { value: new THREE.Color() },
      uFogColor: { value: new THREE.Color() },
      uLightDir: { value: new THREE.Vector3(0, 1, 0) },
      uLightColor: { value: new THREE.Color() },
      uFogNear: { value: options.fog?.near ?? FOG_NEAR },
      uFogFar: { value: options.fog?.far ?? FOG_FAR },
      uTime: options.time,
      uWind: options.wind,
      uRipples: { value: ripples },
      uClarity: { value: options.clarity ?? 0 },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
  }
  const geometry = options.shape ?? new THREE.PlaneGeometry(320, 320)
  let reflector: Reflector | null = null
  let mesh: THREE.Mesh
  if (options.reflect) {
    reflector = new Reflector(geometry, {
      shader: { ...shader, fragmentShader: `#define REFLECT\n${fragment}` },
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.003,
      multisample: 4,
    })
    mesh = reflector
  } else {
    mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial(shader))
  }
  mesh.rotation.x = -Math.PI / 2
  // Reflector clones uniforms; keep live references to its own copies.
  const uniforms = (mesh.material as THREE.ShaderMaterial).uniforms
  uniforms.uTime = options.time
  uniforms.uWind = options.wind
  uniforms.uRipples = { value: ripples }
  if (options.clarity)
    (mesh.material as THREE.ShaderMaterial).transparent = true

  return {
    mesh,
    uniforms: uniforms as {
      [K in keyof typeof shader.uniforms]: {
        value: (typeof shader.uniforms)[K]["value"]
      }
    },
    ripple(x: number, z: number, amp: number) {
      if (options.ground.height(x, z) >= waterAt(options.ground, x, z)) return
      ripples[cursor]!.set(x, z, options.time.value, amp)
      cursor = (cursor + 1) % RIPPLES
    },
    /** Tints the water by the sky, and glints the sun by day or the moon by night. */
    daylight(light: Daylight) {
      uniforms
        .color!.value.copy(light.horizon)
        .lerp(light.sky, 0.55)
        .multiplyScalar(0.4)
      uniforms.uSkyReflect!.value.copy(light.sky).lerp(light.horizon, 0.5)
      uniforms.uFogColor!.value.copy(light.horizon)
      const moonUp = light.night > 0.5
      uniforms.uLightDir!.value.copy(moonUp ? light.moonDir : light.sunDir)
      uniforms
        .uLightColor!.value.copy(light.light)
        .multiplyScalar(moonUp ? 0.6 : light.sunDir.y > 0 ? 1 : 0)
    },
    /** The reflection renders at a fraction of the canvas: water softens it anyway. */
    resize(width: number, height: number) {
      reflector
        ?.getRenderTarget()
        .setSize(Math.round(width * 0.6), Math.round(height * 0.6))
    },
    dispose() {
      geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
      reflector?.dispose()
    },
  }
}

const streamVertex = /* glsl */ `
varying vec2 vUv;
varying float vFog;
varying float vHeight;
uniform float uFogNear;
uniform float uFogFar;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vHeight = world.y;
  vec4 mv = viewMatrix * world;
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  gl_Position = projectionMatrix * mv;
}
`
const streamFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uFogColor;
uniform float uFlow;
uniform float uCut;
varying vec2 vUv;
varying float vFog;
varying float vHeight;
void main() {
  if (vHeight < uCut) discard;
  // Bright threads running down the stream, thinning at its edges.
  float across = abs(vUv.y - 0.5) * 2.0;
  float threads = 0.55 + 0.45 * sin(vUv.x * 60.0 - uTime * 24.0 + sin(vUv.y * 12.0) * 2.0);
  float alpha = (1.0 - across * across) * (0.35 + 0.4 * threads) * uFlow;
  gl_FragColor = vec4(mix(uColor * (0.9 + 0.3 * threads), uFogColor, vFog), alpha * (1.0 - vFog));
  #include <colorspace_fragment>
}
`

export type Stream = ReturnType<typeof createStream>

/**
 * A thin stream of water falling from a lip with some speed until it
 * reaches height `to`. `flow` fades it in and out; `cut` hides what falls
 * below a height, as when it pours into something.
 */
export function createStream(options: {
  from: THREE.Vector3
  velocity: THREE.Vector3
  to: number
  width: number
  time: { value: number }
  fog?: { near: number; far: number }
}) {
  const { from, velocity, to } = options
  const fall =
    (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * 9.8 * (from.y - to))) / 9.8
  const points = Array.from({ length: 13 }, (_, i) => {
    const t = (i / 12) * fall
    return from
      .clone()
      .addScaledVector(velocity, t)
      .setY(from.y + velocity.y * t - 4.9 * t * t)
  })
  const uniforms = {
    uTime: options.time,
    uColor: { value: new THREE.Color() },
    uFogColor: { value: new THREE.Color() },
    uFlow: { value: 1 },
    uCut: { value: -Infinity },
    uFogNear: { value: options.fog?.near ?? FOG_NEAR },
    uFogFar: { value: options.fog?.far ?? FOG_FAR },
  }
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      24,
      options.width,
      6
    ),
    new THREE.ShaderMaterial({
      vertexShader: streamVertex,
      fragmentShader: streamFragment,
      uniforms,
      transparent: true,
      depthWrite: false,
    })
  )
  return {
    mesh,
    /** Where it meets height `to`. */
    landing: points[12]!.clone(),
    flow: uniforms.uFlow,
    cut: uniforms.uCut,
    daylight(light: Daylight) {
      uniforms.uColor.value
        .copy(light.sky)
        .lerp(light.light, 0.5)
        .multiplyScalar(0.9 + 0.3 * (1 - light.night))
      uniforms.uFogColor.value.copy(light.horizon)
    },
  }
}

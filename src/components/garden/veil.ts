/*
 * The mist between one garden and the next: a sheet across the lens that
 * thins out in drifts, from the middle first, and lingers low and at the
 * sides. Everything that would otherwise cut (a new scene, a new season)
 * happens behind it.
 */
import * as THREE from "three"
import { noiseGlsl } from "./kit"
import type { Daylight } from "./sky"

/** Only the main camera sees this layer, so water never mirrors the mist. */
export const VEIL_LAYER = 1

const vertex = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`
const fragment = /* glsl */ `
uniform float uVeil, uTime, uAspect, uDrift;
uniform vec3 uMist, uLit, uSky;
varying vec2 vAt;
${noiseGlsl}
void main() {
  vec2 p = vec2(vAt.x * uAspect, vAt.y);
  vec2 flow = vec2(uDrift, uTime * 0.03);
  float n = gardenFbm(p * 0.9 + flow) * 0.6 + gardenFbm(p * 2.1 - flow * 0.7 + 9.0) * 0.4;
  float edge = smoothstep(0.15, 1.25, length(vAt * vec2(0.85, 0.7) + vec2(0.0, 0.18)));
  float hold = n * 0.62 + edge * 0.38;
  float alpha = smoothstep(0.0, 0.5, uVeil * 1.5 - (1.0 - hold));
  // Thicker banks catch the light; the thin of it lets the sky through.
  vec3 c = mix(uMist, uSky, (0.3 + 0.3 * vAt.y) * smoothstep(0.62, 0.3, n));
  c = mix(c, uLit, smoothstep(0.4, 0.72, n) * 0.55);
  gl_FragColor = vec4(c, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function createVeil() {
  const uniforms = {
    uVeil: { value: 1 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uDrift: { value: 0 },
    uMist: { value: new THREE.Color() },
    uLit: { value: new THREE.Color() },
    uSky: { value: new THREE.Color() },
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 1000
  mesh.layers.set(VEIL_LAYER)
  /** How much mist there is, 0 to 1, and how much there should be. */
  let amount = 1
  let wanted = 1
  /** Which way it streams: against the direction walked. */
  let stream = 0
  return {
    mesh,
    /** True while nothing behind the mist can be seen. */
    closed: () => amount >= 1,
    shut(direction = 0) {
      amount = wanted = 1
      stream = direction
    },
    gather() {
      wanted = 1
    },
    part() {
      wanted = 0
    },
    clear() {
      amount = wanted = 0
    },
    step(dt: number, time: number) {
      const rate = wanted > amount ? 1 / 0.7 : 1 / 1.5
      amount +=
        Math.sign(wanted - amount) *
        Math.min(Math.abs(wanted - amount), rate * dt)
      // Quick to let go, slow to finish: the last wisps take their time.
      uniforms.uVeil.value = wanted > amount ? amount : amount ** 1.7
      uniforms.uTime.value = time
      uniforms.uDrift.value += dt * (0.05 + stream * 0.5 * amount)
      mesh.visible = amount > 0.001
    },
    daylight(light: Daylight) {
      uniforms.uMist.value.copy(light.horizon)
      uniforms.uSky.value.copy(light.sky)
      uniforms.uLit.value
        .copy(light.horizon)
        .lerp(light.light, 0.35 + 0.1 * light.night)
        .multiplyScalar(1 - 0.35 * light.night)
    },
    resize(aspect: number) {
      uniforms.uAspect.value = aspect
    },
    dispose() {
      mesh.geometry.dispose()
      mesh.material.dispose()
    },
  }
}

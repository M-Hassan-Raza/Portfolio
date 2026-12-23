/*
 * Light falling through gaps overhead: long soft beams along the light's
 * direction, shimmering a little as what's above moves in the wind.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import { V, noiseGlsl } from "./kit"
import type { Daylight } from "./sky"
import type { Stage } from "./stage"

const vertex = /* glsl */ `
attribute float aSeed;
varying vec2 vUv;
varying float vSeed;
varying float vDepth;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`
const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength, uTime;
uniform vec2 uWind;
varying vec2 vUv;
varying float vSeed;
varying float vDepth;
${noiseGlsl}
void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float sway = length(uWind) * 6.0;
  // Fine streaks inside each beam, coming and going as the leaves move.
  float streaks = gardenNoise(vec2(vUv.x * 9.0 + vSeed * 17.0 + uTime * 0.05, vSeed * 5.0 + uTime * (0.08 + 0.1 * sway)));
  float body = exp(-across * across * 4.5) * (0.35 + 0.65 * streaks);
  float ends = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  float breathe = 0.65 + 0.35 * sin(uTime * 0.21 + vSeed * 40.0);
  float air = smoothstep(1.0, 4.0, vDepth) * smoothstep(26.0, 10.0, vDepth);
  gl_FragColor = vec4(uColor * body * ends * breathe * air * uStrength, 1.0);
  #include <colorspace_fragment>
}
`

/** Beams that come down on these spots on the ground, each `width` wide. */
export function createShafts(
  stage: Stage,
  spots: { x: number; z: number; width: number }[],
  options: { length: number; strength: number }
) {
  const rand = random(17)
  const geometry = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(
    new Float32Array(spots.length * 12),
    3
  )
  const uvs: number[] = []
  const seeds: number[] = []
  const indices: number[] = []
  spots.forEach((_, i) => {
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1)
    const seed = rand()
    seeds.push(seed, seed, seed, seed)
    const o = i * 4
    indices.push(o, o + 1, o + 2, o + 1, o + 3, o + 2)
  })
  geometry.setAttribute("position", positions)
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1))
  geometry.setIndex(indices)
  const uniforms = {
    uColor: { value: new THREE.Color() },
    uStrength: { value: 0 },
    uTime: stage.wind.uTime,
    uWind: stage.wind.uWind,
  }
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  mesh.visible = !stage.low
  stage.add(mesh)

  const side = new V()
  const corner = new V()
  const ahead = new V(0, 0, 1)
  return {
    daylight(light: Daylight) {
      // Beams lean the way the light falls, and turn their broad side to us.
      const { lightDir } = light
      side.crossVectors(lightDir, ahead).normalize()
      spots.forEach((spot, i) => {
        for (let k = 0; k < 4; k++) {
          const u = (k % 2) - 0.5
          const up = k < 2 ? 0 : options.length
          corner
            .set(spot.x, 0, spot.z)
            .addScaledVector(lightDir, up)
            .addScaledVector(side, u * spot.width * (1 + up * 0.03))
          positions.setXYZ(i * 4 + k, corner.x, corner.y, corner.z)
        }
      })
      positions.needsUpdate = true
      // Strongest when the sun is low and warm; the moon only hints at it.
      const golden = Math.exp(-(((light.elevation - 12) / 16) ** 2))
      uniforms.uColor.value.copy(light.light)
      uniforms.uStrength.value =
        options.strength *
        (light.night > 0.5
          ? 0.16 * light.night
          : light.sunDir.y > 0
            ? 0.4 + 0.6 * golden
            : 0)
    },
  }
}

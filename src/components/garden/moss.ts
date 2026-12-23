/*
 * A moss bank: one sheet over a height function, coloured per pixel so its
 * patches and cushions never staircase along the triangles, dark where it
 * runs under water. Fresh in
 * spring, deep in summer, a little tired in autumn, and under snow in
 * winter with moss showing through where it's thin.
 */
import * as THREE from "three"
import type { Season } from "@/lib/garden"
import { noiseGlsl, snowGlsl } from "./kit"
import type { Stage } from "./stage"

const tints: Record<Season, [number, number, number]> = {
  spring: [1.04, 1.08, 0.92],
  summer: [0.9, 0.94, 0.9],
  autumn: [1.02, 0.94, 0.8],
  winter: [1, 1, 1],
}

export function createMoss(
  stage: Stage,
  options: {
    width: number
    depth: number
    /** Grid cells per world unit. */
    density: number
    height: (x: number, z: number) => number
    center?: THREE.Vector2
  }
) {
  const { materials, low } = stage
  const center = options.center ?? new THREE.Vector2()
  const k = low ? options.density * 0.6 : options.density
  const geometry = new THREE.PlaneGeometry(
    options.width,
    options.depth,
    Math.ceil(options.width * k),
    Math.ceil(options.depth * k)
  )
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(center.x, 0, center.y)
  const position = geometry.getAttribute("position")
  for (let i = 0; i < position.count; i++)
    position.setY(i, options.height(position.getX(i), position.getZ(i)))
  geometry.computeVertexNormals()

  const uniforms = {
    uMoss: { value: materials.moss },
    uSnow: { value: materials.snow },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uSnowy: { value: 0 },
  }
  const material = new THREE.MeshStandardMaterial({ roughness: 1 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMoss;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvMoss = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
normal = normalize(mix(normal, (viewMatrix * vec4(gardenDrift(mp), 0.0)).xyz, 0.6 * cover));`
      )
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
uniform vec3 uMoss;
uniform vec3 uSnow;
uniform vec3 uTint;
uniform float uSnowy;
varying vec3 vMoss;
${noiseGlsl}${snowGlsl}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
vec2 mp = vMoss.xz;
float big = gardenFbm(mp * 0.8);
float mid = gardenFbm(mp * 3.3 + 5.0);
// Fine detail fades out before it would shimmer.
float fineFade = 1.0 - smoothstep(0.2, 0.6, fwidth(mp.x * 26.0));
float fine = mix(0.5, gardenNoise(mp * 26.0), fineFade);
vec3 moss = uMoss * uTint * (0.5 + 0.48 * big) * (0.84 + 0.26 * mid);
// Old moss greys a little in its hollows; tones never sit flat.
moss = mix(moss, vec3(dot(moss, vec3(0.3, 0.55, 0.15))), 0.18 + 0.2 * (1.0 - mid));
// Cushions catch the light on their tops.
moss *= 0.93 + 0.12 * fine;
moss = mix(moss, uMoss * uTint * vec3(1.2, 1.22, 0.85), smoothstep(0.7, 0.98, fine) * 0.2);
float cover = uSnowy;
diffuseColor.rgb = mix(moss, gardenSnow(uSnow, vMoss, cameraPosition), cover);
// Under water, the bank darkens to silt.
diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.015, -0.06, vMoss.y);`
      )
  }
  material.customProgramCacheKey = () => "garden-moss"
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
  stage.add(mesh)

  return {
    mesh,
    season(season: Season) {
      uniforms.uTint.value.set(...tints[season])
      uniforms.uSnowy.value = season === "winter" ? 1 : 0
    },
  }
}

/* Soft bodies for the garden's animals: balls of clay pressed together. */
import * as THREE from "three"
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js"
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"

/** A ball of clay: where it is and its radius, in metres. */
export type Ball = [x: number, y: number, z: number, r: number]

/** How tightly the balls keep to themselves; lower blends them further. */
const GRIP = 46

/** Presses the balls into one smooth skin. */
export function clay(balls: Ball[], detail = 44) {
  // The cube the clay is worked in, with room for the skin around it.
  const box = new THREE.Box3()
  const at = new THREE.Vector3()
  for (const [x, y, z, r] of balls) {
    box.expandByPoint(at.set(x - r * 1.5, y - r * 1.5, z - r * 1.5))
    box.expandByPoint(at.set(x + r * 1.5, y + r * 1.5, z + r * 1.5))
  }
  const center = box.getCenter(new THREE.Vector3())
  const extent = box.getSize(new THREE.Vector3())
  const size = Math.max(extent.x, extent.y, extent.z) * 1.12
  const scratch = new THREE.MeshBasicMaterial()
  const cubes = new MarchingCubes(detail, scratch, false, false, 60000)
  for (const [x, y, z, r] of balls) {
    const k = r / size
    cubes.addBall(
      (x - center.x) / size + 0.5,
      (y - center.y) / size + 0.5,
      (z - center.z) / size + 0.5,
      k * k * (cubes.isolation + GRIP),
      GRIP
    )
  }
  cubes.update()
  const raw = new THREE.BufferGeometry()
  raw.setAttribute(
    "position",
    new THREE.BufferAttribute(cubes.positionArray.slice(0, cubes.count * 3), 3)
  )
  const geometry = mergeVertices(raw, size * 1e-4)
  geometry.scale(size / 2, size / 2, size / 2)
  geometry.translate(center.x, center.y, center.z)
  geometry.computeVertexNormals()
  raw.dispose()
  cubes.geometry.dispose()
  scratch.dispose()
  return geometry
}

/** Balls strung along a curve, from radius r0 to r1. */
export function string(
  points: [number, number, number][],
  count: number,
  radius: (t: number) => number
): Ball[] {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  )
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1)
    const p = curve.getPointAt(t)
    return [p.x, p.y, p.z, radius(t)]
  })
}

/**
 * Fur: soft at the edges where light catches the tips of the hair. `paint`
 * is GLSL that sets `vec3 fur` from `vec3 fp`, the place on the body.
 */
export function furMaterial(
  name: string,
  paint: string,
  colors: Record<string, THREE.Color>,
  /** Light of its own, as a share of its colour. */
  lift = 0
) {
  const material = new THREE.MeshPhysicalMaterial({
    roughness: 0.95,
    // Hair doesn't mirror the sky; a little of it glows at the edges.
    specularIntensity: 0.15,
    sheen: 1,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color().setScalar(0.09),
  })
  material.onBeforeCompile = (shader) => {
    for (const [key, value] of Object.entries(colors))
      shader.uniforms[key] = { value }
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFur;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFur = position;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
${Object.keys(colors)
  .map((key) => `uniform vec3 ${key};`)
  .join("\n")}
varying vec3 vFur;
float furHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float furNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(furHash(i), furHash(i + vec3(1, 0, 0)), f.x), mix(furHash(i + vec3(0, 1, 0)), furHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(furHash(i + vec3(0, 0, 1)), furHash(i + vec3(1, 0, 1)), f.x), mix(furHash(i + vec3(0, 1, 1)), furHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
vec3 fp = vFur;
vec3 fur;
${paint}
float strands = furNoise(fp * vec3(260.0, 120.0, 260.0)) * 0.6 + furNoise(fp * 90.0) * 0.4;
diffuseColor.rgb = fur * (0.84 + 0.26 * strands);
totalEmissiveRadiance += fur * ${lift.toFixed(2)};`
      )
  }
  material.customProgramCacheKey = () => `fur-${name}`
  return material
}

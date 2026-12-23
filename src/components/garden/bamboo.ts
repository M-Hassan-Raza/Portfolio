/*
 * Bamboo: a culm with its nodes, open or cut on a slant at the top, and a
 * material that draws the node rings, the waxy band beneath each, the
 * fibres, and the pale inside of a cut pipe, all per pixel.
 */
import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Materials } from "./kit"
import { noiseGlsl } from "./kit"

/**
 * A culm standing on +y from 0 to `length`, a node every `spacing`. `cut`
 * slants the open top, in radians; `closed` seals the bottom, as a node does.
 */
export function bambooGeometry(options: {
  length: number
  radius: number
  spacing: number
  cut?: number
  closed?: boolean
  radial?: number
}) {
  const { length, radius, spacing } = options
  const radial = options.radial ?? 16
  const rows = Math.ceil((length / spacing) * 10)
  const tube = new THREE.CylinderGeometry(
    radius,
    radius,
    length,
    radial,
    rows,
    true
  )
  tube.translate(0, length / 2, 0)
  const position = tube.getAttribute("position")
  const slope = Math.tan(options.cut ?? 0)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    let y = position.getY(i)
    const z = position.getZ(i)
    const f = (((y / spacing) % 1) + 1) % 1
    const near = Math.min(f, 1 - f) * spacing
    // Each node is a slight ridge round the culm.
    const swell = 1 + 0.07 * Math.exp(-((near / (radius * 0.35)) ** 2))
    if (slope) y = Math.min(y, length - (x + radius) * slope)
    position.setXYZ(i, x * swell, y, z * swell)
  }
  tube.computeVertexNormals()
  if (!options.closed) return tube
  const cap = new THREE.CircleGeometry(radius * 1.04, radial)
  cap.rotateX(Math.PI / 2)
  const merged = mergeGeometries([tube, cap])
  tube.dispose()
  cap.dispose()
  return merged
}

/**
 * The culm's material. `vertex` may rewrite the vertex shader after the
 * bamboo's own changes, for culms that bend.
 */
export function bambooMaterial(
  materials: Materials,
  spacing: number,
  options: {
    /** Cut and dried, bamboo pales to straw. */
    dry?: boolean
    vertex?: (shader: THREE.WebGLProgramParametersWithUniforms) => void
  } = {}
) {
  const { vertex } = options
  const color = options.dry
    ? materials.bamboo
        .clone()
        .lerp(materials.wood, 0.6)
        .lerp(materials.gravel, 0.1)
    : materials.bamboo.clone().lerp(materials.wood, 0.22).multiplyScalar(0.78)
  const material = new THREE.MeshStandardMaterial({
    color,
    // Fresh culms have a waxy shine; dried canes have lost it.
    roughness: options.dry ? 0.8 : 0.5,
    side: THREE.DoubleSide,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uSpacing: { value: spacing },
      uInner: { value: color.clone().lerp(materials.gravel, 0.65) },
    })
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCulm;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvCulm = position;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
uniform float uSpacing;
uniform vec3 uInner;
varying vec3 vCulm;
${noiseGlsl}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
float along = vCulm.y / uSpacing;
float f = fract(along);
float detail = 1.0 - smoothstep(0.02, 0.08, fwidth(vCulm.y));
float toNode = min(f, 1.0 - f) * uSpacing;
float ring = exp(-pow(toNode / 0.006, 2.0)) * detail;
// A pale bloom of wax just below each node.
float wax = smoothstep(0.07, 0.012, (1.0 - f) * uSpacing) * (1.0 - ring) * detail;
float angle = atan(vCulm.z, vCulm.x);
float fibre = mix(0.5, gardenNoise(vec2(angle * 26.0, vCulm.y * 1.2)), detail);
diffuseColor.rgb *= (0.9 + 0.16 * fibre) * (1.0 - 0.45 * ring);
diffuseColor.rgb = mix(diffuseColor.rgb, uInner, wax * 0.35);
// Weather leaves streaks and grey blotches down the skin.
float worn = gardenFbm(vec2(angle * 2.2 + 3.0, vCulm.y * 5.0));
float streaks = gardenNoise(vec2(angle * 11.0, vCulm.y * 2.5));
diffuseColor.rgb = mix(diffuseColor.rgb, uInner * 0.62, smoothstep(0.52, 0.8, worn * 0.7 + streaks * 0.3) * 0.5 * detail);
diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.62, 0.85, gardenNoise(vec2(angle * 5.0 + 9.0, vCulm.y * 16.0))) * detail;
// Each segment matures a little differently.
diffuseColor.rgb *= 0.92 + 0.14 * gardenHash(vec2(floor(along), 3.0));
if (!gl_FrontFacing) diffuseColor.rgb = uInner * 0.7;`
      )
    vertex?.(shader)
  }
  material.customProgramCacheKey = () => `garden-bamboo-${vertex ? "bend" : ""}`
  return material
}

/**
 * Turns a culm standing on +y to run from one point to another. Its +x,
 * where a slanted cut is short, faces up, so the lower lip of a spout runs
 * on and water pours over it.
 */
export function culmMatrix(from: THREE.Vector3, to: THREE.Vector3) {
  const axis = to.clone().sub(from).normalize()
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(axis, -axis.y)
  if (up.lengthSq() < 1e-6) up.set(1, 0, 0)
  up.normalize()
  const depth = new THREE.Vector3().crossVectors(up, axis)
  return new THREE.Matrix4().makeBasis(up, axis, depth).setPosition(from)
}

/** A culm laid from one point to another. */
export function culm(
  material: THREE.Material,
  options: Omit<Parameters<typeof bambooGeometry>[0], "length">,
  from: THREE.Vector3,
  to: THREE.Vector3
) {
  const mesh = new THREE.Mesh(
    bambooGeometry({ ...options, length: from.distanceTo(to) }),
    material
  )
  culmMatrix(from, to).decompose(mesh.position, mesh.quaternion, mesh.scale)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/**
 * A see-through fence of dried canes from one point to another on the
 * ground: posts, rails, and uprights tied on the near side.
 */
export function caneFence(
  material: THREE.Material,
  options: {
    from: THREE.Vector2
    to: THREE.Vector2
    height: number
    base: (x: number, z: number) => number
  }
) {
  const { from, to, height, base } = options
  const group = new THREE.Group()
  const lay = (
    geometry: THREE.BufferGeometry,
    ends: [THREE.Vector3, THREE.Vector3][]
  ) => {
    const mesh = new THREE.InstancedMesh(geometry, material, ends.length)
    ends.forEach(([a, b], i) => mesh.setMatrixAt(i, culmMatrix(a, b)))
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  const span = from.distanceTo(to)
  const along = to.clone().sub(from).normalize()
  // The uprights sit on the near side of the rails, towards +z or +x.
  const out = new THREE.Vector2(-along.y, along.x)
  if (out.y + out.x < 0) out.negate()
  /** A point `t` of the way along, `o` out from the line, `y` above ground. */
  const at = (t: number, o: number, y: number) => {
    const x = from.x + (to.x - from.x) * t + out.x * o
    const z = from.y + (to.y - from.y) * t + out.y * o
    return new THREE.Vector3(x, base(x, z) + y, z)
  }
  const posts = Math.max(2, Math.round(span / 1.8) + 1)
  lay(
    bambooGeometry({
      length: height + 0.1,
      radius: 0.034,
      spacing: 0.3,
      radial: 12,
    }),
    Array.from({ length: posts }, (_, i) => {
      const t = i / (posts - 1)
      return [at(t, 0, -0.1), at(t, 0, height)]
    })
  )
  lay(
    bambooGeometry({ length: span, radius: 0.016, spacing: 0.34, radial: 10 }),
    [0.28, 0.58, 0.86].map((k) => [
      at(0, 0.04, height * k),
      at(1, 0.04, height * k),
    ])
  )
  const uprights = Math.round(span / 0.3)
  lay(
    bambooGeometry({
      length: height * 0.96 + 0.08,
      radius: 0.012,
      spacing: 0.3,
      radial: 8,
    }),
    Array.from({ length: uprights }, (_, i) => {
      const t = (0.15 + (span - 0.3) * (i / (uprights - 1))) / span
      return [at(t, 0.065, -0.08), at(t, 0.065, height * 0.96)]
    })
  )
  return group
}

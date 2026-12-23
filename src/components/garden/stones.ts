/*
 * Garden stones: rock cleaved into faces, weathered in its shader (mottled,
 * with moss on what faces the sky, and snow there in winter). A scene
 * places its stones and calls season().
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { UP, V, blob, noiseGlsl, paintTexture, snowGlsl } from "./kit"
import type { Stage } from "./stage"

/** A stone cleaved by a few planes, so it has faces and edges, not just lumps. */
export function rock(seed: number, detail = 5) {
  const geometry = blob(seed, detail, 0.55, 2.6)
  const r = random(seed + 1)
  const cuts = Array.from({ length: 5 }, () => {
    const a = r() * Math.PI * 2
    const tilt = 0.2 + r() * 1.1
    return {
      normal: new V(
        Math.cos(a) * Math.sin(tilt),
        Math.cos(tilt),
        Math.sin(a) * Math.sin(tilt)
      ),
      depth: 0.62 + r() * 0.25,
    }
  })
  const position = geometry.getAttribute("position")
  const p = new V()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    for (const { normal, depth } of cuts) {
      const over = p.dot(normal) - depth
      if (over > 0) p.addScaledVector(normal, -over)
    }
    position.setXYZ(i, p.x, p.y, p.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Where a stone stands on the ground, how big it is, and how it's turned. */
export type StoneSpec = {
  seed: number
  x: number
  z: number
  /** Width, height and depth; depth defaults to most of the width. */
  w: number
  h: number
  d?: number
  /** The ground's height under it. */
  y?: number
  yaw?: number
  tilt?: number
}

/**
 * The soft dark where things meet the ground, which a sun's shadow alone
 * leaves out: one flat smudge under each, all in one draw.
 */
export function createShade(stage: Stage, capacity = 40) {
  const material = new THREE.MeshBasicMaterial({
    color: stage.materials.silt.clone().multiplyScalar(0.12),
    map: paintTexture(
      64,
      64,
      (u, v) => 0.62 * Math.max(1 - Math.hypot(u - 0.5, v - 0.5) * 2, 0) ** 1.5,
      "alpha"
    ),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  })
  const geometry = new THREE.PlaneGeometry(2, 2)
  geometry.rotateX(-Math.PI / 2)
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  mesh.count = 0
  mesh.frustumCulled = false
  stage.add(mesh)
  const matrix = new THREE.Matrix4()
  const turn = new THREE.Quaternion()
  return (x: number, y: number, z: number, rx: number, rz: number, yaw = 0) => {
    if (mesh.count >= capacity) return
    turn.setFromAxisAngle(UP, yaw)
    matrix.compose(new V(x, y + 0.012, z), turn, new V(rx, 1, rz))
    mesh.setMatrixAt(mesh.count++, matrix)
    mesh.instanceMatrix.needsUpdate = true
  }
}

export type Stones = ReturnType<typeof createStones>

/**
 * A set of stones in one material. `tint` darkens them, `moss` is how much
 * moss grows on their tops.
 */
export function createStones(
  stage: Stage,
  options: { tint?: number; moss?: number } = {}
) {
  const { materials } = stage
  const shade = createShade(stage)
  const mossy = { value: options.moss ?? 0.5 }
  const snowy = { value: 0 }
  const material = new THREE.MeshStandardMaterial({
    color: materials.stone.clone().multiplyScalar(options.tint ?? 1),
    roughness: 0.9,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uMoss: { value: materials.moss },
      uMossy: mossy,
      uSnowy: snowy,
      uSnowColor: { value: materials.snow },
    })
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vStone;\nvarying vec3 vStoneUp;"
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `#include <worldpos_vertex>
vStone = (modelMatrix * vec4(transformed, 1.0)).xyz;
vStoneUp = normalize(mat3(modelMatrix) * objectNormal);`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
uniform vec3 uMoss;
uniform float uMossy;
uniform float uSnowy;
uniform vec3 uSnowColor;
varying vec3 vStone;
varying vec3 vStoneUp;
${noiseGlsl}${snowGlsl}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
vec2 sp = vStone.xz + vStone.y * 0.7;
float mottle = gardenFbm(sp * 3.0 + vStone.y);
diffuseColor.rgb *= 0.82 + 0.3 * mottle + 0.08 * gardenNoise(sp * 22.0);
// Moss creeps over the tops of stones, in patches, never on the sides.
float up = smoothstep(0.35, 0.85, vStoneUp.y);
float mossPatch = smoothstep(0.42, 0.62, gardenFbm(sp * 4.5 + 3.0) + 0.25 * up - 0.1);
diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.7 + 0.5 * mottle), uMossy * up * mossPatch * (1.0 - uSnowy));
// Snow lies on whatever faces the sky, thinning where the stone turns away.
float drift = smoothstep(0.5, 0.78, vStoneUp.y + 0.3 * (gardenFbm(sp * 7.0 + 9.0) - 0.5));
diffuseColor.rgb = mix(diffuseColor.rgb, gardenSnow(uSnowColor, vStone, cameraPosition), uSnowy * drift);`
      )
  }
  material.customProgramCacheKey = () => "garden-stone"
  const snowMaterial = new THREE.MeshPhysicalMaterial({
    color: materials.snow,
    roughness: 0.78,
    sheen: 0.6,
    sheenRoughness: 0.55,
  })

  return {
    material,
    snowMaterial,
    /** Adds a stone. */
    place(spec: StoneSpec) {
      const { w, h } = spec
      const d = spec.d ?? w * 0.8
      const y = spec.y ?? 0
      const stone = new THREE.Mesh(rock(spec.seed), material)
      stone.position.set(spec.x, y + h * 0.32, spec.z)
      stone.scale.set(w, h * 0.75, d)
      stone.rotation.set(0, spec.yaw ?? 0, spec.tilt ?? 0)
      stone.castShadow = stone.receiveShadow = true
      stage.add(stone)
      shade(spec.x, y, spec.z, w * 1.5, d * 1.5, spec.yaw)
      return stone
    },
    /** Snow on the stones in winter; moss hides under it. */
    season(season: Season) {
      snowy.value = season === "winter" ? 1 : 0
    },
  }
}

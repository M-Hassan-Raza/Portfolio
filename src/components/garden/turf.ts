/*
 * Planted ground: scanned moss seen from above, with the same moss growing
 * up out of it close by, and snow over both in winter. The shade of
 * everything standing on it is traced ahead of time.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { UP, V, fbm2, noiseGlsl, smooth } from "./kit"
import type { Model } from "./models"
import type { Stage } from "./stage"

/** The scanned tile's side, in metres. */
const TILE = 0.55
const SNOW_TILE = 1.3

const tints: Record<Season, [number, number, number]> = {
  spring: [1.5, 1.95, 1.2],
  summer: [1.1, 1.55, 1.05],
  autumn: [1.5, 1.5, 0.9],
  winter: [1, 1, 1],
}

/** Lays texture coordinates over a mesh from above. */
export function drape(mesh: THREE.Mesh, tile: number) {
  mesh.updateMatrixWorld(true)
  const { geometry } = mesh
  const position = geometry.getAttribute("position")
  const uv = new Float32Array(position.count * 2)
  const p = new V()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
    uv[i * 2] = (p.x + p.y * 0.4) / tile
    uv[i * 2 + 1] = (p.z - p.y * 0.4) / tile
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
}

export function createTurf(
  stage: Stage,
  model: Model,
  options: {
    width: number
    depth: number
    center: THREE.Vector2
    height: (x: number, z: number) => number
    /** What the traced shade covers: left, back, width, depth. */
    shade: THREE.Vector4
    /** Where moss stands up close, and how much of it takes there, 0 to 1. */
    grows: {
      box: THREE.Box2
      count: number
      at: (x: number, z: number) => number
    }
  }
) {
  const { materials, low } = stage
  const { width, depth, center, height } = options
  const geometry = new THREE.PlaneGeometry(
    width,
    depth,
    Math.ceil(width * 9),
    Math.ceil(depth * 9)
  )
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(center.x, 0, center.y)
  const position = geometry.getAttribute("position")
  for (let i = 0; i < position.count; i++)
    position.setY(i, height(position.getX(i), position.getZ(i)))
  geometry.computeVertexNormals()

  const turf = model.surface("turf")
  const snow = model.surface("snow")
  const shade = snow.map
  snow.map = null
  snow.color.copy(materials.snow).multiplyScalar(0.86)
  snow.normalScale.setScalar(0.55)
  turf.normalScale.setScalar(0.5)
  if (shade) shade.wrapS = shade.wrapT = THREE.ClampToEdgeWrapping
  /** The ground's own version of a surface: shaded, and never tiled to the eye. */
  const grounded = (from: THREE.MeshStandardMaterial, tile: number) => {
    const material = from.clone()
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uShade: { value: shade },
        uShadeArea: { value: options.shade },
      })
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec2 vGround;"
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvGround = position.xz;"
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
uniform sampler2D uShade;
uniform vec4 uShadeArea;
varying vec2 vGround;
${noiseGlsl}`
        )
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
float broad = gardenFbm(vGround * 0.9);
float mid = gardenFbm(vGround * 3.7 + 5.0);
#ifdef USE_MAP
// The tile again, turned and larger, so its repeat never lines up.
vec2 turned = mat2(0.79, -0.61, 0.61, 0.79) * vMapUv * 0.71 + 0.37;
vec3 one = texture2D(map, vMapUv).rgb;
vec3 two = texture2D(map, turned).rgb;
diffuseColor.rgb *= mix(one, two, smoothstep(0.35, 0.65, mid));
diffuseColor.rgb *= (0.62 + 0.7 * broad) * (0.75 + 0.5 * mid);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.05, 0.7), smoothstep(0.55, 0.8, gardenFbm(vGround * 1.7 + 11.0)) * 0.6);
#endif
vec2 shadeAt = (vGround - uShadeArea.xy) / uShadeArea.zw;
vec2 rim = smoothstep(vec2(0.0), vec2(0.08), shadeAt) * smoothstep(vec2(1.0), vec2(0.92), shadeAt);
float open = mix(1.0, texture2D(uShade, shadeAt).r, rim.x * rim.y);
diffuseColor.rgb *= mix(open, 1.0, ${tile === SNOW_TILE ? "0.35" : "0.0"});`
        )
    }
    material.customProgramCacheKey = () => `turf-${tile}`
    return material
  }
  const summerGround = grounded(turf, TILE)
  const winterGround = grounded(snow, SNOW_TILE)
  const mesh = new THREE.Mesh(geometry, summerGround)
  mesh.receiveShadow = true
  stage.add(mesh)

  /* Moss standing up, thickest where the eye lands. */
  const clumps = model.take("clump")
  // Leaves this small would only sparkle if they mirrored the sky.
  const frond = new THREE.MeshPhysicalMaterial({
    map: (clumps[0]!.material as THREE.MeshStandardMaterial).map,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 1,
    specularIntensity: 0.1,
  })
  frond.alphaToCoverage = true
  frond.onBeforeCompile = (shader) => {
    // Thin leaves glow when the sun is behind them.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      /* glsl */ `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * RECIPROCAL_PI * 0.35 * max(dot(-normal, directionalLights[0].direction), 0.0);
#endif`
    )
  }
  frond.customProgramCacheKey = () => "turf-frond"
  frond.vertexColors = true
  const rand = random(77)
  const roots = clumps.map((clump) => {
    // Lit as part of what they grow from, not as separate cards, and dark
    // down at the root.
    const root = clump.geometry
    root.applyMatrix4(clump.matrixWorld)
    const points = root.getAttribute("position")
    const normal = root.getAttribute("normal")
    const n = new V()
    const normals = new Float32Array(normal.count * 3)
    const shades = new Float32Array(normal.count * 3)
    for (let i = 0; i < normal.count; i++) {
      n.fromBufferAttribute(normal, i).multiplyScalar(0.45)
      n.y = Math.abs(n.y) + 0.75
      n.normalize().toArray(normals, i * 3)
      const rise = smooth(points.getY(i), 0, 0.032)
      shades.fill(0.16 + 0.84 * rise, i * 3, i * 3 + 3)
    }
    root.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
    root.setAttribute("color", new THREE.BufferAttribute(shades, 3))
    return root
  })
  const plantings: THREE.InstancedMesh[] = []
  const matrix = new THREE.Matrix4()
  const turn = new THREE.Quaternion()
  const spin = new THREE.Quaternion()
  const color = new THREE.Color()
  /**
   * Plants moss: `spot` puts it somewhere and says which way it grows and
   * how big, or turns the place down.
   */
  const plant = (
    count: number,
    spot: (at: THREE.Vector3, up: THREE.Vector3) => number
  ) => {
    const per = Math.round((low ? count * 0.2 : count) / roots.length)
    const at = new V()
    const up = new V()
    for (const shape of roots) {
      const plants = new THREE.InstancedMesh(shape, frond, per)
      let k = 0
      for (let tries = 0; k < per && tries < per * 12; tries++) {
        const size = spot(at, up.copy(UP)) * (0.7 + rand() * 0.6)
        if (!size) continue
        turn
          .setFromUnitVectors(UP, up)
          .multiply(spin.setFromAxisAngle(UP, rand() * Math.PI * 2))
        plants.setMatrixAt(k, matrix.compose(at, turn, new V(size, size, size)))
        const tone = 0.55 + 0.6 * fbm2(at.x * 1.1, at.z * 1.1, 3) + rand() * 0.2
        plants.setColorAt(
          k++,
          color.setRGB(tone * (0.92 + rand() * 0.16), tone, tone)
        )
      }
      plants.count = k
      plants.receiveShadow = true
      plants.frustumCulled = false
      stage.add(plants)
      plantings.push(plants)
    }
  }
  const { box, count, at: takes } = options.grows
  plant(count, (at) => {
    const x = box.min.x + rand() * (box.max.x - box.min.x)
    const z = box.min.y + rand() * (box.max.y - box.min.y)
    at.set(x, height(x, z), z)
    return rand() < takes(x, z) ? 0.95 : 0
  })

  const ground = [...plantings]

  return {
    /** The moss as a surface, for anything clothed in it. */
    turf: summerGround,
    plant,
    /** Snow for whatever stands on the ground. */
    snow,
    season(season: Season) {
      const winter = season === "winter"
      mesh.material = winter ? winterGround : summerGround
      drape(mesh, winter ? SNOW_TILE : TILE)
      summerGround.color.setRGB(...tints[season])
      frond.color.setRGB(...tints[season]).multiplyScalar(0.58)
      for (const plants of ground) plants.visible = !winter
    },
  }
}

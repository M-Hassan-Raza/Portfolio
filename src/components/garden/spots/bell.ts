/*
 * The temple bell. A bronze bell hangs from a beam, and a log on two ropes
 * hangs beside it. Tap, and the log is drawn back and let go: it swings on
 * its ropes, strikes, and the sound goes out as a ring through the mist.
 *
 * On New Year's Eve temples ring theirs 108 times. The count is kept across
 * visits; whoever reaches the end gets the year's first sunrise.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { RINGS, garden } from "@/lib/garden"
import type { Ground } from "../kit"
import { V, blob, fbm2, noiseGlsl } from "../kit"
import { createMoss } from "../moss"
import type { Build, Stage } from "../stage"
import { createStones } from "../stones"
import { createLantern, leafShapes } from "../tree"
import { Leaves, Snow } from "../weather"

const FOG = { near: 5, far: 24 }
const BEAM = 2.62
/** The bell's lip, and how high its strike point is above that. */
const LIP = 0.92
const HEIGHT = 1.16
const STRIKE = LIP + 0.3
const RADIUS = 0.42
/** The log: its length, the ropes it hangs on, and the gap at rest. */
const LOG = 1.35
const ROPE = BEAM - STRIKE
const GAP = 0.2

function height(x: number, z: number) {
  return (
    0.07 * (fbm2(x * 0.5 + 9, z * 0.5, 3) - 0.5) + 0.02 * Math.max(-z - 2, 0)
  )
}
const ground: Ground = { height, top: 0.2, water: () => -Infinity }

/** Outside from the lip to the crown, then back down inside. */
function bellGeometry() {
  const profile = [
    [0.36, 0.0],
    [0.415, 0.0],
    [0.425, 0.035],
    [0.41, 0.09],
    [0.385, 0.2],
    [0.366, 0.42],
    [0.356, 0.68],
    [0.342, 0.86],
    [0.31, 1.0],
    [0.235, 1.1],
    [0.12, 1.15],
    [0.001, HEIGHT],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const outside = new THREE.SplineCurve(profile.slice(1)).getPoints(90)
  const inside = [
    [0.001, 0.9],
    [0.28, 0.82],
    [0.32, 0.4],
    [0.35, 0.05],
    [0.36, 0],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  return new THREE.LatheGeometry([...inside, ...outside], 96)
}

export function* create(stage: Stage): Build {
  const { add, materials, air, low } = stage
  const rand = random(108)
  let season: Season = "winter"

  /* The ground, and a paved square under the bell. */
  const moss = createMoss(stage, {
    width: 34,
    depth: 26,
    density: 5,
    height,
    center: new THREE.Vector2(0, -8),
  })
  yield
  const stones = createStones(stage, { moss: 0.45 })
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 5; k++) {
      stones.place({
        seed: 1200 + row * 7 + k,
        x: -1.36 + k * 0.68 + (row % 2) * 0.2 + (rand() - 0.5) * 0.06,
        z: -0.52 + row * 0.6 + (rand() - 0.5) * 0.06,
        w: 0.36,
        h: 0.12,
        d: 0.3,
        y: -0.045,
        yaw: rand() * 0.3,
      })
      yield
    }
  for (const spec of [
    { seed: 1250, x: -3.0, z: -1.7, w: 0.62, h: 0.66 },
    { seed: 1260, x: -2.35, z: -1.35, w: 0.28, h: 0.2 },
    { seed: 1270, x: 3.6, z: -3.0, w: 0.75, h: 0.55 },
  ])
    stones.place({ ...spec, y: height(spec.x, spec.z), yaw: rand() * 3 })

  yield

  /* The frame: posts leaning in a little, and the beams they carry. */
  const timber = new THREE.MeshStandardMaterial({
    color: materials.wood.clone().multiplyScalar(0.5),
    roughness: 0.85,
  })
  timber.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGrain;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGrain = position;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vGrain;\n${noiseGlsl}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
float along = vGrain.y * 1.2;
float grain = gardenNoise(vec2((vGrain.x + vGrain.z) * 38.0, along * 2.0));
float weather = gardenFbm(vec2((vGrain.x - vGrain.z) * 6.0, along * 3.0));
diffuseColor.rgb *= 0.72 + 0.34 * grain + 0.26 * weather;`
      )
  }
  timber.customProgramCacheKey = () => "bell-timber"
  const snowCaps: THREE.Mesh[] = []
  const frame = new THREE.Group()
  /** A squared or round timber from one point to another. */
  const beam = (
    from: THREE.Vector3,
    to: THREE.Vector3,
    size: number,
    round = false
  ) => {
    const length = from.distanceTo(to)
    const mesh = new THREE.Mesh(
      round
        ? new THREE.CylinderGeometry(size / 2, size / 2, length, 28)
        : new THREE.BoxGeometry(size, length, size),
      timber
    )
    mesh.position.copy(from).lerp(to, 0.5)
    mesh.quaternion.setFromUnitVectors(
      new V(0, 1, 0),
      to.clone().sub(from).normalize()
    )
    mesh.castShadow = mesh.receiveShadow = true
    frame.add(mesh)
    return mesh
  }
  const W = 1.62
  const D = 0.92
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      beam(
        new V(x * (W + 0.1), -0.05, z * (D + 0.06) - 0.1),
        new V(x * W, BEAM + 0.5, z * D - 0.1),
        0.19,
        true
      )
  for (const z of [-1, 1]) {
    beam(
      new V(-W - 0.42, BEAM + 0.16, z * D - 0.1),
      new V(W + 0.42, BEAM + 0.16, z * D - 0.1),
      0.15
    )
    beam(
      new V(-W - 0.1, 0.42, z * D - 0.1),
      new V(W + 0.1, 0.42, z * D - 0.1),
      0.09
    )
  }
  for (const x of [-1, 0, 1])
    beam(
      new V(x * W, BEAM + 0.05, -D - 0.45),
      new V(x * W, BEAM + 0.05, D + 0.25),
      x === 0 ? 0.2 : 0.14
    )
  // Snow along the front beam and the rails.
  const lay = (x: number, y: number, z: number, w: number, d: number) => {
    const cap = new THREE.Mesh(
      blob(snowCaps.length + 70, 4, 0.1),
      stones.snowMaterial
    )
    cap.position.set(x, y, z)
    cap.scale.set(w, 0.05, d)
    cap.castShadow = cap.receiveShadow = true
    frame.add(cap)
    snowCaps.push(cap)
  }
  for (const [x, w] of [
    [-1.3, 0.62],
    [-0.35, 0.45],
    [0.75, 0.75],
    [1.7, 0.32],
  ] as const) {
    lay(x, BEAM + 0.235, D - 0.1, w, 0.085)
    lay(x * 0.92, 0.465, D - 0.1, w * 0.9, 0.055)
  }
  add(frame)

  yield

  /* The bell, on its yoke so it can swing a little when struck. */
  const bronze = new THREE.MeshStandardMaterial({
    color: materials.bronze,
    roughness: 0.5,
    metalness: 0.62,
    side: THREE.DoubleSide,
  })
  bronze.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uVerdigris: { value: materials.verdigris },
    })
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBell;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBell = position;"
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform vec3 uVerdigris;\nvarying vec3 vBell;\n${noiseGlsl}`
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
float angle = atan(vBell.z, vBell.x);
vec2 skin = vec2(angle * 2.2, vBell.y * 4.0);
float patina = smoothstep(0.42, 0.75, gardenFbm(skin * 1.6) * 0.75 + 0.25 * gardenNoise(vec2(angle * 14.0, vBell.y * 1.4)));
// Verdigris runs down from the crown and gathers under the bands.
patina *= 0.35 + 0.65 * smoothstep(0.1, 1.0, vBell.y);
diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.4 * gardenFbm(skin * 5.0)), uVerdigris, patina * 0.72);
if (!gl_FrontFacing) diffuseColor.rgb *= 0.25;`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, patina);"
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - 0.8 * patina;"
      )
  }
  bronze.customProgramCacheKey = () => "bell-bronze"
  const yoke = new THREE.Group()
  yoke.position.set(0, BEAM - 0.05, 0)
  const bell = new THREE.Group()
  bell.position.y = LIP - yoke.position.y
  yoke.add(bell)
  add(yoke)
  const cast = (geometry: THREE.BufferGeometry) => {
    const mesh = new THREE.Mesh(geometry, bronze)
    mesh.castShadow = mesh.receiveShadow = true
    bell.add(mesh)
    return mesh
  }
  cast(bellGeometry())
  // Raised bands round it, and four down it.
  for (const [y, r] of [
    [0.13, 0.405],
    [0.17, 0.396],
    [0.5, 0.368],
    [0.54, 0.366],
    [0.72, 0.36],
    [0.96, 0.329],
  ] as const) {
    const band = cast(new THREE.TorusGeometry(r, 0.0085, 8, 96))
    band.rotation.x = Math.PI / 2
    band.position.y = y
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4
    for (const off of [-0.035, 0.035]) {
      const curve = new THREE.CatmullRomCurve3(
        [
          [0.401, 0.15],
          [0.375, 0.34],
          [0.364, 0.54],
          [0.358, 0.72],
          [0.328, 0.96],
        ].map(
          ([r, y]) =>
            new V(Math.cos(a + off / r!) * r!, y, Math.sin(a + off / r!) * r!)
        )
      )
      cast(new THREE.TubeGeometry(curve, 24, 0.006, 6))
    }
  }
  // Rows of studs in the panels between.
  const studs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.017, 14, 10),
    bronze,
    4 * 4 * 3
  )
  {
    const m = new THREE.Matrix4()
    let i = 0
    for (let k = 0; k < 4; k++)
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 3; r++) {
          const a = (k / 4) * Math.PI * 2 + (c - 1.5) * 0.27
          const y = 0.775 + r * 0.068
          const radius = 0.358 - r * 0.01
          m.setPosition(Math.cos(a) * radius, y, Math.sin(a) * radius)
          studs.setMatrixAt(i++, m)
        }
  }
  studs.castShadow = true
  bell.add(studs)
  // The lotus the log strikes, facing it.
  const lotus = cast(new THREE.SphereGeometry(0.085, 32, 16))
  lotus.scale.set(0.16, 1, 1)
  lotus.position.set(0.378, STRIKE - LIP, 0)
  const petals = cast(new THREE.TorusGeometry(0.088, 0.011, 8, 40))
  petals.rotation.y = Math.PI / 2
  petals.position.copy(lotus.position)
  // The loop it hangs by, and the iron through it.
  const loop = cast(new THREE.TorusGeometry(0.11, 0.032, 14, 40, Math.PI))
  loop.position.y = HEIGHT - 0.03
  const iron = new THREE.MeshStandardMaterial({
    color: materials.koi.ink,
    roughness: 0.6,
    metalness: 0.5,
  })
  const hook = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.022,
      0.022,
      yoke.position.y - LIP - HEIGHT,
      12
    ),
    iron
  )
  hook.position.y = (LIP + HEIGHT - yoke.position.y) / 2 + 0.04
  yoke.add(hook)

  yield

  /* The log, on two ropes. */
  const log = new THREE.Group()
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.09, LOG, 32),
    timber
  )
  trunk.rotation.z = Math.PI / 2
  trunk.castShadow = trunk.receiveShadow = true
  const hemp = new THREE.MeshStandardMaterial({
    color: materials.gravel.clone().lerp(materials.wood, 0.35),
    roughness: 1,
  })
  log.add(trunk)
  for (const x of [-LOG * 0.3, LOG * 0.3])
    for (const off of [-0.018, 0, 0.018]) {
      const wrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.093, 0.012, 8, 32),
        hemp
      )
      wrap.rotation.y = Math.PI / 2
      wrap.position.x = x + off
      wrap.castShadow = true
      log.add(wrap)
    }
  add(log)
  const REST_X = 0.392 + GAP + LOG / 2
  const ropeGeometry = new THREE.CylinderGeometry(0.0105, 0.0105, 1, 8)
  ropeGeometry.translate(0, 0.5, 0)
  const ropes = [-LOG * 0.3, LOG * 0.3].map((x) => {
    const rope = new THREE.Mesh(ropeGeometry, hemp)
    rope.castShadow = true
    add(rope)
    return { rope, x }
  })

  yield

  /* A lantern behind, for the night. */
  const lantern = createLantern(materials, stones.material, stones.snowMaterial)
  lantern.group.position.set(-2.5, height(-2.5, -0.7) - 0.02, -0.7)
  lantern.group.rotation.y = 0.4
  add(lantern.group)

  /* The ring that goes out through the air. */
  const WAVES = 3
  const waveUniforms = {
    uAges: { value: Array.from({ length: WAVES }, () => 99) },
    uColor: { value: new THREE.Color() },
  }
  const wave = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
      fragmentShader: /* glsl */ `
uniform float uAges[${WAVES}];
uniform vec3 uColor;
varying vec2 vAt;
${noiseGlsl}
void main() {
  float r = length(vAt);
  float mist = 0.55 + 0.45 * gardenFbm(vAt * 1.4 + 3.0);
  float a = 0.0;
  for (int i = 0; i < ${WAVES}; i++) {
    float age = uAges[i];
    if (age > 6.0) continue;
    for (int k = 0; k < 3; k++) {
      float t = age - float(k) * 0.34;
      if (t < 0.0) continue;
      float front = 0.45 + t * 1.5;
      float width = 0.05 + t * 0.09;
      a += exp(-pow((r - front) / width, 2.0)) * exp(-t * 0.95) * (1.0 - 0.3 * float(k));
    }
  }
  gl_FragColor = vec4(uColor, min(a * mist * 0.34, 0.5));
  #include <colorspace_fragment>
}`,
      uniforms: waveUniforms,
      transparent: true,
      depthWrite: false,
    })
  )
  wave.position.set(0, STRIKE + 0.2, -0.2)
  wave.renderOrder = 2
  add(wave)

  yield

  /* Weather. */
  const snow = new Snow(low ? 500 : 1700, 24, () => {}, ground)
  add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 40 : 100, leafMaterial, () => {}, ground)
  add(leaves.mesh)
  const fallSpots = Array.from(
    { length: 24 },
    () => new V(-5 + rand() * 9, 3.6 + rand(), -3.5 + rand() * 5)
  )

  /* The log's swing: a pendulum, and the bell in its way. */
  const OMEGA2 = 9.8 / ROPE
  let s = 0
  let v = 0
  /** Being drawn back, from 0 to 1; or let go, at null. */
  let draw: number | null = null
  let from = 0
  let tilt = 0
  let tiltSpeed = 0
  let nextWave = 0

  const strike = (strength: number) => {
    stage.hear("bell", strength)
    waveUniforms.uAges.value[nextWave] = 0
    nextWave = (nextWave + 1) % WAVES
    tiltSpeed -= 0.16 * strength
    if (season === "winter")
      for (let k = 0; k < 8 * strength; k++)
        snow.drop(new V(-1.7 + rand() * 3.4, BEAM + 0.2, D - 0.02))
    stage.found("bell")
    if (garden.ring() === RINGS) {
      stage.found("new-year")
      garden.setTime("dawn")
    }
  }
  const swing = (dt: number) => {
    if (draw !== null) {
      draw = Math.min(1, draw + dt / 0.75)
      const k = draw * draw * (3 - 2 * draw)
      s = from + (0.72 - from) * k
      v = 0
      if (draw === 1) draw = null
    } else {
      v += (-OMEGA2 * s - 0.24 * v) * dt
      s += v * dt
      const touch = -GAP + tilt * 0.9
      if (s < touch) {
        s = touch
        if (v < -0.45) strike(Math.min(1, -v / 1.75))
        v *= -0.3
      }
    }
    tiltSpeed += (-tilt * 9.8 - tiltSpeed * 0.5) * dt
    tilt += tiltSpeed * dt
    yoke.rotation.z = tilt
    // The log keeps level: both ropes lean by the same angle.
    const lift = ROPE - Math.sqrt(ROPE * ROPE - s * s)
    log.position.set(REST_X + s, STRIKE + lift, 0)
    for (const { rope, x } of ropes) {
      rope.position.set(REST_X + s + x, STRIKE + lift + 0.08, 0)
      const dx = -s
      const dy = BEAM - rope.position.y
      rope.scale.y = Math.hypot(dx, dy)
      rope.rotation.z = -Math.atan2(dx, dy)
    }
  }
  swing(0)

  const reach = new THREE.Box3(
    new V(-RADIUS - 0.1, LIP - 0.1, -0.5),
    new V(REST_X + LOG / 2 + 0.2, LIP + HEIGHT + 0.1, 0.5)
  )
  const hit = new V()

  return {
    view: {
      look: new V(0.3, 1.36, 0),
      pitch: 2.5,
      fit: 2.6,
      near: 6.7,
      far: 9.4,
      focus: new V(0, 1.4, 0.6),
      shade: { center: new V(0, 0.8, -0.3), size: 4.4 },
      fog: FOG,
    },
    bed: { leaves: 0.4 },
    season(next) {
      season = next
      const winter = season === "winter"
      moss.season(season)
      stones.season(season)
      for (const cap of [...snowCaps, ...lantern.snow]) cap.visible = winter
      snow.points.visible = winter
      leaves.mesh.visible = !winter
      leaves.clear()
      leaves.mesh.geometry.dispose()
      leaves.mesh.geometry =
        season === "spring" ? leafShapes.petal() : leafShapes.maple()
      leaves.recolor(materials.canopy[season])
    },
    daylight(light) {
      lantern.daylight(light)
      snow.daylight(light, materials.snow)
      waveUniforms.uColor.value
        .copy(light.horizon)
        .lerp(light.light, 0.7)
        .multiplyScalar(1 - 0.35 * light.night)
    },
    step(dt, time, warming) {
      lantern.step(time)
      if (!warming) {
        // Two half-steps keep the strike crisp at low frame rates.
        swing(dt / 2)
        swing(dt / 2)
        const ages = waveUniforms.uAges.value
        for (let i = 0; i < WAVES; i++) ages[i] = ages[i]! + dt
      }
      if (season === "winter") {
        if (!warming) snow.update(dt, time, air)
      } else {
        const rate =
          (season === "summer" ? 0.05 : 0.35) +
          stage.gust() * (season === "summer" ? 0.2 : 1.8)
        leaves.update(dt, air, rate, fallSpots)
      }
    },
    resize({ height: px, halfFov }) {
      snow.resize(px, halfFov)
    },
    hover(ray) {
      return ray.intersectBox(reach, hit) !== null
    },
    tap(ray) {
      if (draw !== null || !ray.intersectBox(reach, hit)) return
      from = s
      draw = 0
    },
    dispose() {
      lantern.dispose()
    },
  }
}

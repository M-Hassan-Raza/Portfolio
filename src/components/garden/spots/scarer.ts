/*
 * How I work: a bamboo deer-scarer (shishi-odoshi) by a small stone pool.
 * A spout fills the pivoted tube until the water outweighs its butt; it
 * tips, pours into the pool, swings back and knocks its stone. Nothing is
 * scripted: the cycle comes out of the weights, so a tap that tips it
 * early spills whatever it holds and rocks it back just the same.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Season } from "@/lib/garden"
import { bambooMaterial, culm } from "../bamboo"
import type { Ground } from "../kit"
import { V, fbm2, smooth } from "../kit"
import { createMoss } from "../moss"
import type { Build, Stage } from "../stage"
import { createStones } from "../stones"
import { leafShapes } from "../tree"
import { createPond, createStream } from "../water"
import { Leaves, Snow } from "../weather"

const FOG = { near: 4, far: 16 }

/* The pool. */
const P = new V(0.7, 0, 0.2)
const PR = { x: 0.78, z: 0.5 }

/** How far (x, z) is from the pool's middle, 1 at its edge. */
function pool(x: number, z: number) {
  const dx = (x - P.x) / PR.x
  const dz = (z - P.z) / PR.z
  const a = Math.atan2(dz, dx)
  return (
    Math.hypot(dx, dz) /
    (1 + 0.08 * Math.sin(a * 3 + 1.2) + 0.05 * Math.sin(a * 5 + 0.4))
  )
}

function height(x: number, z: number) {
  const bank =
    0.08 +
    0.06 * (fbm2(x * 0.7 + 2, z * 0.7, 3) - 0.5) +
    0.05 * smooth(-z, 0.6, 3)
  const d = pool(x, z)
  return bank - (bank + 0.14) * (1 - smooth(d, 0.7, 1.08))
}

/** The point at angle `a` round the pool where the outline reads `out`. */
function rim(a: number, out: number) {
  let r = 1
  for (let i = 0; i < 24; i++) {
    const x = P.x + Math.cos(a) * PR.x * r
    const z = P.z + Math.sin(a) * PR.z * r
    r += (out - pool(x, z)) * 0.5
  }
  return new V(P.x + Math.cos(a) * PR.x * r, 0, P.z + Math.sin(a) * PR.z * r)
}

const ground: Ground = {
  height,
  top: 1,
  water: (x, z) => (pool(x, z) < 1.04 ? 0 : -Infinity),
}

/* The tube on its pivot. */
const PIVOT = new V(-0.22, 0.42, 0.12)
const BUTT = 0.36
const MOUTH = 0.58
/** Mouth up, resting on its stone; mouth down, against its stop. */
const REST = 0.4
const LOW = -0.62
const WEIGHT = 1
const BALLAST = 0.55

export function* create(stage: Stage): Build {
  const { add, materials, wind, air, low } = stage
  const rand = random(41)
  let season: Season = "winter"

  /* Moss, the pool and its stones. */
  const moss = createMoss(stage, {
    width: 26,
    depth: 18,
    density: 9,
    height,
    center: new THREE.Vector2(0, -5),
  })
  const stones = createStones(stage, { moss: 0.55 })
  ;[
    // Mostly along the far side, so the water stays open to view.
    { a: 3.5, out: 1.12, w: 0.16, h: 0.12 },
    { a: 4.25, out: 1.1, w: 0.24, h: 0.2 },
    { a: 4.8, out: 1.14, w: 0.15, h: 0.11 },
    { a: 5.6, out: 1.1, w: 0.22, h: 0.17 },
    { a: 0.5, out: 1.12, w: 0.14, h: 0.09 },
  ].forEach((spec, i) => {
    const p = rim(spec.a, spec.out)
    stones.place({
      seed: 800 + i * 7,
      x: p.x,
      z: p.z,
      w: spec.w,
      h: spec.h,
      y: height(p.x, p.z) - spec.h * 0.25,
      yaw: rand() * Math.PI,
    })
  })
  // The stone the butt strikes, and a large one closing the left.
  const buttAt = PIVOT.clone().add(
    new V(-BUTT * Math.cos(REST), -BUTT * Math.sin(REST), 0)
  )
  stones.place({
    seed: 840,
    x: buttAt.x - 0.02,
    z: buttAt.z,
    w: 0.13,
    h: (buttAt.y - 0.045 - height(buttAt.x, buttAt.z)) / 0.88,
    y: height(buttAt.x, buttAt.z),
    yaw: 0.7,
  })
  stones.place({
    seed: 850,
    x: -1.7,
    z: -1.0,
    w: 0.48,
    h: 0.5,
    y: height(-1.7, -1.0),
    yaw: 2.2,
  })

  const pond = createPond({
    reflect: !low,
    time: wind.uTime,
    wind: wind.uWind,
    ground,
    clarity: 0.7,
    shape: poolShape(1.06),
    fog: FOG,
  })
  pond.mesh.position.set(P.x, 0, P.z)
  add(pond.mesh)
  const depths = new THREE.Mesh(
    poolShape(0.9),
    new THREE.MeshStandardMaterial({
      color: materials.silt.clone().multiplyScalar(0.6),
      roughness: 1,
    })
  )
  depths.rotation.x = -Math.PI / 2
  depths.position.set(P.x, -0.07, P.z)
  add(depths)
  yield

  /* The deer-scarer: stakes and an axle, and the tube that tips on it. */
  const spacing = 0.24
  const cane = bambooMaterial(materials, spacing)
  const dried = bambooMaterial(materials, spacing, { dry: true })
  for (const side of [-1, 1]) {
    const foot = PIVOT.clone().add(new V(0, 0, side * 0.075))
    add(
      culm(
        dried,
        { radius: 0.022, spacing, closed: true },
        foot.clone().setY(height(foot.x, foot.z) - 0.05),
        foot.clone().setY(PIVOT.y + 0.08)
      )
    )
  }
  add(
    culm(
      dried,
      { radius: 0.006, spacing: 9, radial: 6 },
      PIVOT.clone().add(new V(0, 0, -0.1)),
      PIVOT.clone().add(new V(0, 0, 0.1))
    )
  )
  const rocker = new THREE.Group()
  rocker.position.copy(PIVOT)
  rocker.add(
    culm(
      cane,
      { radius: 0.045, spacing, cut: 0.75, closed: true },
      new V(-BUTT, 0, 0),
      new V(MOUTH, 0, 0)
    )
  )
  add(rocker)
  yield

  /* The spout that feeds it, from a post among the bamboo behind. */
  const mouthAt = (angle: number, out = new V()) =>
    out
      .copy(PIVOT)
      .add(new V(Math.cos(angle) * MOUTH, Math.sin(angle) * MOUTH, 0))
  const restMouth = mouthAt(REST)
  const spoutEnd = restMouth.clone().add(new V(-0.06, 0.2, -0.03))
  const source = new V(1.25, 0.86, -1.05)
  add(
    culm(
      cane,
      { radius: 0.05, spacing, closed: true },
      source.clone().setY(height(source.x, source.z) - 0.05),
      source.clone().setY(1.06)
    ),
    culm(cane, { radius: 0.026, spacing, cut: 0.9 }, source, spoutEnd)
  )
  const feedDir = spoutEnd.clone().sub(source).setY(0).normalize()
  const feed = createStream({
    from: spoutEnd.clone().add(new V(0, -0.014, 0)),
    velocity: feedDir.multiplyScalar(0.25),
    to: 0,
    width: 0.006,
    time: wind.uTime,
    fog: FOG,
  })
  add(feed.mesh)
  // What pours out of the mouth when it's down.
  const lowMouth = mouthAt(LOW)
  const pour = createStream({
    from: lowMouth,
    velocity: new V(Math.cos(LOW), Math.sin(LOW), 0).multiplyScalar(0.55),
    to: 0,
    width: 0.016,
    time: wind.uTime,
    fog: FOG,
  })
  pour.flow.value = 0
  add(pour.mesh)
  yield

  /* Bamboo behind, rising out of view. */
  for (let i = 0; i < 9; i++) {
    const x = -2.6 + i * 0.62 + (rand() - 0.5) * 0.3
    const z = -1.9 - rand() * 1.1
    const foot = new V(x, height(x, z) - 0.05, z)
    add(
      culm(
        cane,
        { radius: 0.055 + rand() * 0.03, spacing: 0.42, radial: 14 },
        foot,
        foot.clone().add(new V((rand() - 0.5) * 0.4, 5, (rand() - 0.5) * 0.3))
      )
    )
  }
  yield

  /* Fireflies over the pool on summer nights. */
  const FLIES = low ? 14 : 26
  const flySeeds = Array.from({ length: FLIES }, () => [
    rand() * 6,
    rand() * 6,
    rand() * 6,
    0.5 + rand() * 0.6,
  ])
  const flyPositions = new Float32Array(FLIES * 3)
  const flyGlow = new Float32Array(FLIES)
  const flyGeometry = new THREE.BufferGeometry()
  flyGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(flyPositions, 3)
  )
  flyGeometry.setAttribute("aGlow", new THREE.BufferAttribute(flyGlow, 1))
  const flyUniforms = {
    uColor: {
      value: materials.glow.clone().lerp(materials.canopy.summer[2]!, 0.35),
    },
    uScale: { value: 600 },
    uNight: { value: 0 },
  }
  const flies = new THREE.Points(
    flyGeometry,
    new THREE.ShaderMaterial({
      uniforms: flyUniforms,
      vertexShader: /* glsl */ `
attribute float aGlow;
uniform float uScale;
varying float vGlow;
void main() {
  vGlow = aGlow;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (0.05 + 0.05 * aGlow) * uScale / -mv.z;
}`,
      fragmentShader: /* glsl */ `
uniform vec3 uColor;
uniform float uNight;
varying float vGlow;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = (exp(-d * d * 9.0) + 0.35 * exp(-d * d * 2.5)) * smoothstep(1.0, 0.6, d);
  gl_FragColor = vec4(uColor * core * vGlow * uNight * 1.6, 1.0);
  #include <colorspace_fragment>
}`,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  )
  flies.frustumCulled = false
  add(flies)
  const stepFlies = (time: number) => {
    for (let i = 0; i < FLIES; i++) {
      const [a, b, c, speed] = flySeeds[i]!
      const t = time * speed! * 0.25
      flyPositions[i * 3] =
        P.x - 0.9 + ((i * 0.37) % 1) * 2.4 + 0.35 * Math.sin(t + a!)
      flyPositions[i * 3 + 1] =
        0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.3 + b!)) + 0.1 * (i % 3)
      flyPositions[i * 3 + 2] =
        P.z - 0.9 + ((i * 0.61) % 1) * 1.4 + 0.3 * Math.cos(t * 0.8 + c!)
      // Each one lights and fades in its own slow rhythm.
      flyGlow[i] = Math.max(0, Math.sin(time * speed! * 1.1 + a! * 3)) ** 4
    }
    flyGeometry.getAttribute("position").needsUpdate = true
    flyGeometry.getAttribute("aGlow").needsUpdate = true
  }
  let night = 0
  yield

  /* Weather. */
  const snow = new Snow(low ? 400 : 1400, 10, pond.ripple, ground)
  add(snow.points)
  const leafMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.75,
  })
  const leaves = new Leaves(low ? 40 : 90, leafMaterial, pond.ripple, ground)
  add(leaves.mesh)
  const fallSpots = Array.from(
    { length: 20 },
    () => new V(-1 + rand() * 3.4, 2.2 + rand() * 0.6, -1.4 + rand() * 1.6)
  )
  yield

  /* The weights at work. */
  let angle = REST
  let spin = 0
  let fill = 0.2
  let nextDrip = 0
  let settling = true
  const mouth = new V()
  const knock = (strength: number) => {
    if (!settling) stage.hear("knock", 0.35 + 0.65 * strength)
    // The knock runs through the stone into the water.
    for (let k = 0; k < 3; k++) {
      const p = rim(rand() * Math.PI * 2, 0.85)
      pond.ripple(p.x, p.z, 0.12 * strength)
    }
  }
  const tick = (dt: number, time: number) => {
    const intoTube = angle > REST - 0.12
    if (intoTube) fill = Math.min(1, fill + dt * 0.075)
    // Water runs out once the mouth is below level, faster the lower it is.
    const spill = angle < 0.05 ? fill * 3.5 * (0.05 - angle) * 2.2 : 0
    fill = Math.max(0, fill - spill * dt)
    // Water slides towards the mouth as it tips, so the tip runs away with itself.
    const reach = 1 + 0.7 * (REST - angle)
    const torque = (fill * WEIGHT * reach - BALLAST) * Math.cos(angle)
    spin += (-torque * 11 - spin * 0.9) * dt
    angle += spin * dt
    if (angle > REST) {
      if (spin > 0.6) knock(Math.min(spin / 3, 1))
      angle = REST
      spin = -spin * 0.22
    } else if (angle < LOW) {
      angle = LOW
      spin = -spin * 0.15
    }
    rocker.rotation.z = angle
    feed.cut.value = intoTube ? mouthAt(angle, mouth).y - 0.02 : -Infinity
    pour.flow.value = Math.min(spill * 0.9, 1) * smooth(-angle, 0.2, 0.5)
    if (time > nextDrip) {
      if (!intoTube) pond.ripple(feed.landing.x, feed.landing.z, 0.16)
      if (pour.flow.value > 0.1)
        pond.ripple(
          pour.landing.x + (rand() - 0.5) * 0.04,
          pour.landing.z + (rand() - 0.5) * 0.04,
          0.5 * pour.flow.value
        )
      nextDrip = time + 0.12 + rand() * 0.08
    }
  }

  const plane = new THREE.Plane(new V(0, 0, 1), -PIVOT.z)
  const hit = new V()
  const onTube = (ray: THREE.Ray) => {
    if (!ray.intersectPlane(plane, hit)) return false
    const local = hit.sub(PIVOT)
    const along = local.x * Math.cos(angle) + local.y * Math.sin(angle)
    const across = -local.x * Math.sin(angle) + local.y * Math.cos(angle)
    return (
      along > -BUTT - 0.05 && along < MOUTH + 0.05 && Math.abs(across) < 0.1
    )
  }
  const water = new THREE.Plane(new V(0, 1, 0), 0)

  return {
    view: {
      look: new V(0.2, 0.22, 0),
      pitch: 28,
      fit: 2.3,
      near: 2.8,
      far: 4.8,
      focus: new V(0.2, 0.4, 0),
      shade: { center: new V(0, 0, -0.4), size: 3.4 },
      fog: FOG,
    },
    bed: { stream: 0.8, leaves: 0.5 },
    season(next) {
      season = next
      const winter = season === "winter"
      moss.season(season)
      stones.season(season)
      snow.points.visible = winter
      flies.visible = season === "summer" || season === "spring"
      leaves.mesh.visible = !winter
      leaves.clear()
      leaves.mesh.geometry.dispose()
      leaves.mesh.geometry =
        season === "spring" ? leafShapes.petal() : leafShapes.maple()
      leaves.recolor(materials.canopy[season])
    },
    daylight(light) {
      pond.daylight(light)
      feed.daylight(light)
      pour.daylight(light)
      snow.daylight(light, materials.snow)
      night = light.night
      flyUniforms.uNight.value = night
    },
    step(dt, time, warming) {
      settling = warming
      tick(dt, time)
      if (flies.visible && night > 0.05) stepFlies(time)
      if (season === "winter") {
        if (!warming) snow.update(dt, time, air)
      } else {
        const rate =
          (season === "summer" ? 0.04 : 0.2) +
          stage.gust() * (season === "summer" ? 0.2 : 1.1)
        leaves.update(dt, air, rate, fallSpots)
      }
    },
    resize({ height: px, halfFov, pixels }) {
      pond.resize(pixels.x, pixels.y)
      snow.resize(px, halfFov)
      flyUniforms.uScale.value = px / (2 * Math.tan(halfFov))
    },
    hover(ray) {
      return onTube(ray)
    },
    tap(ray) {
      if (onTube(ray)) {
        // A push on the mouth: it tips early and spills what it has.
        spin = Math.min(spin, -2.6)
        return
      }
      if (ray.intersectPlane(water, hit) && pool(hit.x, hit.z) < 1) {
        pond.ripple(hit.x, hit.z, 0.6)
        stage.hear("drop", 0.8)
      }
    },
    dispose() {
      pond.dispose()
    },
  }
}

/** The pool's outline, flat in XY for the water's own frame. */
function poolShape(scale: number) {
  const shape = new THREE.Shape()
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2
    const p = rim(a, scale).sub(P)
    const x = p.x
    const y = -p.z
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  return new THREE.ShapeGeometry(shape)
}

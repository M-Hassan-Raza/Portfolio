/* Things that fall: snow, leaves and petals, moved by one shared wind. */
import * as THREE from "three"
import { random } from "@/lib/random"
import type { Ground } from "./kit"
import { FOG_FAR, FOG_NEAR, UP, V, lerp, waterAt } from "./kit"
import type { Daylight } from "./sky"
import { leafShapes } from "./tree"

export type Air = {
  /** Wind velocity in m/s at height y. It must grow linearly with y. */
  wind: (y: number, out: THREE.Vector3) => THREE.Vector3
  /** The cursor's push: a point in the air and its velocity. */
  push: { point: THREE.Vector3; velocity: THREE.Vector3; active: boolean }
}

const pointsVertex = /* glsl */ `
attribute float aSize;
uniform float uScale;
uniform float uFogNear;
uniform float uFogFar;
varying float vFog;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / -mv.z;
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
}
`
const pointsFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uFogColor;
varying float vFog;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, uFogColor, vFog), a * (1.0 - 0.7 * vFog));
  #include <colorspace_fragment>
}
`

/** Snowflakes, and the heavier clumps a shaken branch lets go of. */
export class Snow {
  readonly points: THREE.Points
  readonly material: THREE.ShaderMaterial
  private readonly position: Float32Array
  private readonly velocity: Float32Array
  private readonly fall: Float32Array
  private readonly seed: Float32Array
  private readonly heavy: Uint8Array
  private readonly rand = random(7)
  private clumpCursor: number

  constructor(
    private readonly flakes: number,
    private readonly clumps: number,
    private readonly ripple: (x: number, z: number, amp: number) => void,
    private readonly ground: Ground
  ) {
    const total = flakes + clumps
    this.position = new Float32Array(total * 3)
    this.velocity = new Float32Array(total * 3)
    this.fall = new Float32Array(total)
    this.seed = new Float32Array(total)
    this.heavy = new Uint8Array(total)
    this.clumpCursor = flakes
    const size = new Float32Array(total)
    for (let i = 0; i < total; i++) {
      this.seed[i] = this.rand() * 100
      const big = this.rand()
      size[i] = i < flakes ? 0.018 + big * big * 0.05 : 0.07 + big * 0.05
      this.fall[i] = 0.35 + (1 - big) * 0.4
      if (i < flakes) this.spawn(i, true)
      else this.park(i)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.position, 3)
    )
    geometry.setAttribute("aSize", new THREE.BufferAttribute(size, 1))
    this.material = new THREE.ShaderMaterial({
      vertexShader: pointsVertex,
      fragmentShader: pointsFragment,
      uniforms: {
        uScale: { value: 600 },
        uFogNear: { value: FOG_NEAR },
        uFogFar: { value: FOG_FAR },
        uColor: { value: new THREE.Color() },
        uFogColor: { value: new THREE.Color() },
      },
      transparent: true,
      depthWrite: false,
    })
    this.points = new THREE.Points(geometry, this.material)
    this.points.frustumCulled = false
  }

  private spawn(i: number, anywhere: boolean) {
    const p = this.position
    p[i * 3] = (this.rand() - 0.5) * 22
    p[i * 3 + 1] = anywhere ? this.rand() * 7.5 : 6.5 + this.rand() * 1.5
    p[i * 3 + 2] = 3.5 - this.rand() * 16
    this.velocity.fill(0, i * 3, i * 3 + 3)
    this.velocity[i * 3 + 1] = -this.fall[i]!
  }

  private park(i: number) {
    this.position[i * 3 + 1] = -50
    this.heavy[i] = 0
  }

  /** A clump of snow slides off a branch. */
  drop(from: THREE.Vector3) {
    const i = this.clumpCursor
    this.clumpCursor =
      this.clumpCursor + 1 >= this.flakes + this.clumps
        ? this.flakes
        : this.clumpCursor + 1
    this.position[i * 3] = from.x + (this.rand() - 0.5) * 0.2
    this.position[i * 3 + 1] = from.y
    this.position[i * 3 + 2] = from.z + (this.rand() - 0.5) * 0.2
    this.velocity[i * 3] = (this.rand() - 0.5) * 0.6
    this.velocity[i * 3 + 1] = this.rand() * 0.4
    this.velocity[i * 3 + 2] = (this.rand() - 0.5) * 0.6
    this.heavy[i] = 1
  }

  update(dt: number, t: number, air: Air) {
    const p = this.position
    const v = this.velocity
    const wind = new V()
    // The wind is linear in height, so two samples give it everywhere.
    const low = air.wind(0, new V())
    const rise = air.wind(1, new V()).sub(low)
    const k = 1 - Math.exp(-2.2 * dt)
    for (let i = 0; i < this.flakes + this.clumps; i++) {
      const o = i * 3
      if (i >= this.flakes && !this.heavy[i]) continue
      const x = p[o]!
      const y = p[o + 1]!
      const z = p[o + 2]!
      wind.copy(low).addScaledVector(rise, y)
      if (this.heavy[i]) {
        // A clump is heavy: gravity, a little drag, barely any wind.
        v[o + 1]! -= 9.8 * dt
        const drag = Math.exp(-0.9 * dt)
        v[o] = v[o]! * drag + wind.x * 0.05 * dt
        v[o + 1] = v[o + 1]! * drag
        v[o + 2] = v[o + 2]! * drag + wind.z * 0.05 * dt
      } else {
        const s = this.seed[i]!
        const tx =
          wind.x * 0.9 +
          Math.sin(t * 0.8 + s) * 0.14 +
          Math.sin(t * 0.31 + y * 0.9 + s) * 0.08
        const ty = -this.fall[i]! * (0.85 + 0.15 * Math.sin(t * 1.3 + s))
        const tz = wind.z * 0.9 + Math.cos(t * 0.7 + s * 1.3) * 0.12
        v[o] = v[o]! + (tx - v[o]!) * k
        v[o + 1] = v[o + 1]! + (ty - v[o + 1]!) * k
        v[o + 2] = v[o + 2]! + (tz - v[o + 2]!) * k
      }
      if (air.push.active) {
        const dx = x - air.push.point.x
        const dy = y - air.push.point.y
        const dz = z - air.push.point.z
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 < 1.4) {
          const f = (1 - d2 / 1.4) * dt * 6
          const spread = Math.min(air.push.velocity.length(), 1) * 0.5
          v[o] = v[o] + air.push.velocity.x * f + dx * f * spread
          v[o + 1] = v[o + 1]! + air.push.velocity.y * f + dy * f * spread
          v[o + 2] = v[o + 2]! + air.push.velocity.z * f
        }
      }
      p[o] = x + v[o] * dt
      p[o + 1] = y + v[o + 1]! * dt
      p[o + 2] = z + v[o + 2]! * dt
      if (p[o] > 11) p[o] = p[o] - 22
      if (p[o] < -11) p[o] = p[o] + 22
      if (p[o + 1]! > this.ground.top) continue
      const ground = this.ground.height(p[o], p[o + 2]!)
      const water = waterAt(this.ground, p[o], p[o + 2]!)
      if (p[o + 1]! < Math.max(ground, water)) {
        if (this.heavy[i]) {
          if (ground < water) this.ripple(p[o], p[o + 2]!, 0.9)
          this.park(i)
        } else this.spawn(i, false)
      }
    }
    this.points.geometry.getAttribute("position").needsUpdate = true
  }

  /** Snow takes a little of the light's colour and dims at night. */
  daylight(light: Daylight, snow: THREE.Color) {
    const u = this.material.uniforms
    u.uColor!.value.copy(snow)
      .lerp(light.light, 0.15)
      .multiplyScalar(lerp(1, 0.5, light.night))
    u.uFogColor!.value.copy(light.horizon)
  }

  /** Point sizes are in pixels, so they follow the canvas height and the lens. */
  resize(heightPx: number, halfFov: number) {
    this.material.uniforms.uScale!.value = heightPx / (2 * Math.tan(halfFov))
  }
}

const enum Leaf {
  Idle,
  Falling,
  Ground,
  Water,
}

/** Leaves and petals: glide, stall, tumble, land, float, sink. */
export class Leaves {
  readonly mesh: THREE.InstancedMesh
  private readonly rand = random(21)
  private readonly state: Leaf[]
  private readonly position: THREE.Vector3[]
  private readonly velocity: THREE.Vector3[]
  private readonly phase: Float32Array
  private readonly rate: Float32Array
  private readonly swing: Float32Array
  private readonly yaw: Float32Array
  private readonly turn: Float32Array
  private readonly fall: Float32Array
  private readonly size: Float32Array
  private readonly timer: Float32Array
  private readonly tumble: Uint8Array
  private readonly axis: THREE.Vector3[]
  private readonly angle: Float32Array
  private readonly rest: THREE.Quaternion[]
  private carry = 0
  private readonly matrix = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly q2 = new THREE.Quaternion()
  private readonly scale = new V()
  private readonly glide = new V()
  private readonly wind = new V()
  private readonly target = new V()

  constructor(
    private readonly count: number,
    material: THREE.Material,
    private readonly ripple: (x: number, z: number, amp: number) => void,
    private readonly ground: Ground
  ) {
    this.mesh = new THREE.InstancedMesh(leafShapes.maple(), material, count)
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
    this.state = Array.from({ length: count }, () => Leaf.Idle)
    this.position = Array.from({ length: count }, () => new V())
    this.velocity = Array.from({ length: count }, () => new V())
    this.axis = Array.from({ length: count }, () => new V(1, 0, 0))
    this.rest = Array.from({ length: count }, () => new THREE.Quaternion())
    this.phase = new Float32Array(count)
    this.rate = new Float32Array(count)
    this.swing = new Float32Array(count)
    this.yaw = new Float32Array(count)
    this.turn = new Float32Array(count)
    this.fall = new Float32Array(count)
    this.size = new Float32Array(count)
    this.timer = new Float32Array(count)
    this.tumble = new Uint8Array(count)
    this.angle = new Float32Array(count)
    this.clear()
  }

  clear() {
    this.state.fill(Leaf.Idle)
    this.matrix.makeScale(0, 0, 0)
    for (let i = 0; i < this.count; i++) this.mesh.setMatrixAt(i, this.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }

  recolor(colors: THREE.Color[]) {
    const color = new THREE.Color()
    for (let i = 0; i < this.count; i++) {
      color
        .copy(colors[i % colors.length]!)
        .multiplyScalar(0.85 + this.rand() * 0.3)
      this.mesh.setColorAt(i, color)
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }

  release(from: THREE.Vector3) {
    const i = this.state.indexOf(Leaf.Idle)
    // Every leaf is in use: the oldest one on the ground makes way.
    const slot = i >= 0 ? i : this.oldestResting()
    if (slot < 0) return
    const r = this.rand
    this.state[slot] = Leaf.Falling
    this.position[slot]!.copy(from)
    this.velocity[slot]!.set(0, -0.1, 0)
    this.phase[slot] = r() * Math.PI * 2
    this.rate[slot] = 1.8 + r() * 1.4
    this.swing[slot] = 0.25 + r() * 0.3
    this.yaw[slot] = r() * Math.PI * 2
    this.turn[slot] = (r() - 0.5) * 0.8
    this.fall[slot] = 0.55 + r() * 0.45
    this.size[slot] = 0.85 + r() * 0.4
    this.tumble[slot] = r() < 0.25 ? 1 : 0
    this.axis[slot]!.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize()
    this.angle[slot] = r() * Math.PI * 2
  }

  private oldestResting() {
    let best = -1
    let least = Infinity
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== Leaf.Falling && this.timer[i]! < least) {
        least = this.timer[i]!
        best = i
      }
    }
    return best
  }

  update(dt: number, air: Air, rate: number, spots: THREE.Vector3[]) {
    this.carry += rate * dt
    while (this.carry >= 1 && spots.length) {
      this.carry -= 1
      this.release(spots[Math.floor(this.rand() * spots.length)]!)
    }
    const k = 1 - Math.exp(-3 * dt)
    for (let i = 0; i < this.count; i++) {
      const state = this.state[i]!
      if (state === Leaf.Idle) continue
      const p = this.position[i]!
      const v = this.velocity[i]!
      let s = this.size[i]!

      if (state === Leaf.Falling) {
        // The falling-leaf motion: glide one way, stall, glide back, and
        // drop fastest in the middle of each swing.
        this.phase[i] = this.phase[i]! + this.rate[i]! * dt
        this.yaw[i] = this.yaw[i]! + this.turn[i]! * dt
        const phi = this.phase[i]!
        const c = Math.cos(phi)
        this.glide.set(Math.cos(this.yaw[i]!), 0, Math.sin(this.yaw[i]!))
        air.wind(p.y, this.wind)
        const tumbling = this.tumble[i] === 1
        const lateral = tumbling ? 0.15 : this.swing[i]! * this.rate[i]! * c
        this.target
          .copy(this.wind)
          .addScaledVector(this.glide, lateral)
          .setY(-this.fall[i]! * (tumbling ? 1.25 : 0.25 + 0.75 * c * c))
        v.lerp(this.target, k)
        if (air.push.active) {
          const d2 = p.distanceToSquared(air.push.point)
          if (d2 < 1.4) {
            const f = (1 - d2 / 1.4) * dt * 6
            v.addScaledVector(air.push.velocity, f)
          }
        }
        p.addScaledVector(v, dt)
        if (tumbling) {
          this.angle[i] = this.angle[i]! + dt * (5 + this.rate[i]!)
          this.q.setFromAxisAngle(this.axis[i]!, this.angle[i]!)
        } else {
          const tilt = 0.75 * Math.sin(phi)
          this.q.setFromAxisAngle(UP, -this.yaw[i]!)
          this.q2.setFromAxisAngle(
            this.target.set(-this.glide.z, 0, this.glide.x),
            tilt
          )
          this.q.premultiply(this.q2)
        }
        const ground = this.ground.height(p.x, p.z)
        const water = waterAt(this.ground, p.x, p.z)
        if (p.y <= Math.max(ground, water) + 0.01) {
          this.rest[i]!.setFromAxisAngle(UP, this.rand() * Math.PI * 2)
          this.q2.setFromAxisAngle(
            this.target.set(1, 0, 0),
            (this.rand() - 0.5) * 0.25
          )
          this.rest[i]!.premultiply(this.q2)
          if (ground >= water) {
            this.state[i] = Leaf.Ground
            p.y = ground + 0.012
            this.timer[i] = 30 + this.rand() * 30
          } else {
            this.state[i] = Leaf.Water
            p.y = water + 0.006
            this.timer[i] = 22 + this.rand() * 16
            this.ripple(p.x, p.z, 0.55)
          }
          v.set(0, 0, 0)
        }
      } else {
        this.timer[i] = this.timer[i]! - dt
        air.wind(0.2, this.wind)
        if (state === Leaf.Water) {
          // Afloat: drift with the breeze, turn slowly, then sink.
          p.x += this.wind.x * 0.06 * dt
          p.z += this.wind.z * 0.06 * dt
          this.q2.setFromAxisAngle(UP, this.turn[i]! * 0.15 * dt)
          this.rest[i]!.premultiply(this.q2)
          const surface = waterAt(this.ground, p.x, p.z)
          if (this.ground.height(p.x, p.z) > surface - 0.02) {
            p.x -= this.wind.x * 0.06 * dt
            p.z -= this.wind.z * 0.06 * dt
          }
          if (this.timer[i]! < 3) p.y -= 0.01 * dt
        } else if (this.wind.length() > 1.1) {
          // Only a real gust moves a leaf that has settled.
          p.x += this.wind.x * 0.05 * dt
          p.z += this.wind.z * 0.05 * dt
          p.y = this.ground.height(p.x, p.z) + 0.012
          const surface = waterAt(this.ground, p.x, p.z)
          if (p.y < surface + 0.012) {
            this.state[i] = Leaf.Water
            p.y = surface + 0.006
            this.ripple(p.x, p.z, 0.3)
          }
        }
        s *= Math.min(this.timer[i]! / 3, 1)
        this.q.copy(this.rest[i]!)
        if (this.timer[i]! <= 0) {
          this.state[i] = Leaf.Idle
          s = 0
        }
      }
      this.scale.setScalar(Math.max(s, 0))
      this.matrix.compose(p, this.q, this.scale)
      this.mesh.setMatrixAt(i, this.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

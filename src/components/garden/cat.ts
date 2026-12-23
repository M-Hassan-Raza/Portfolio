/*
 * The cat on the veranda: a calico, curled up asleep by the books. It
 * breathes, and an ear flicks when something comes near. Touch it and it
 * lifts its head, looks at you, purrs, and goes back to sleep.
 */
import * as THREE from "three"
import { random } from "@/lib/random"
import { clay, furMaterial, string } from "./clay"
import { UP } from "./kit"
import type { Stage } from "./stage"

/** How long it stays awake for you, in seconds. */
const AWAKE = 6

export function* createCat(stage: Stage) {
  const { materials } = stage
  const rand = random(5)
  const group = new THREE.Group()

  const coat = furMaterial(
    "calico",
    /* glsl */ `
float ginger = furNoise(fp * 11.0 + 3.7);
float black = furNoise(fp * 9.0 + 11.3);
fur = uWhite;
fur = mix(fur, uGinger, smoothstep(0.54, 0.58, ginger));
fur = mix(fur, uInk, smoothstep(0.6, 0.64, black));
// White socks, chin and chest.
fur = mix(uWhite, fur, smoothstep(0.012, 0.04, fp.y));`,
    {
      uWhite: materials.koi.white,
      uGinger: materials.fox,
      uInk: materials.koi.ink.clone().multiplyScalar(1.3),
    }
  )
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = m.receiveShadow = true
    return m
  }

  /* The body, round in a ring from haunch to shoulder, paws tucked in front. */
  const body = mesh(
    clay(
      [
        ...string(
          [
            [0.12, 0.066, 0.055],
            [0.142, 0.075, -0.03],
            [0.07, 0.084, -0.1],
            [-0.04, 0.082, -0.108],
            [-0.12, 0.072, -0.05],
            [-0.128, 0.058, 0.03],
          ],
          14,
          (t) => 0.08 - 0.022 * t + 0.01 * Math.sin(t * Math.PI)
        ),
        [0.03, 0.05, -0.02, 0.07],
        // Front paws, one over the other, under the chin.
        [-0.075, 0.022, 0.1, 0.026],
        [-0.035, 0.02, 0.122, 0.024],
        [-0.005, 0.02, 0.126, 0.02],
        // The near hind foot.
        [0.075, 0.02, 0.105, 0.024],
      ],
      48
    ),
    coat
  )
  group.add(body)

  yield

  /* The tail, round the front and up over the paws. */
  const tail = mesh(
    clay(
      string(
        [
          [0.165, 0.035, 0.02],
          [0.17, 0.026, 0.09],
          [0.11, 0.024, 0.15],
          [0.03, 0.026, 0.165],
          [-0.02, 0.034, 0.155],
        ],
        18,
        (t) => 0.024 - 0.006 * t
      ),
      44
    ),
    coat
  )
  group.add(tail)

  yield

  /* The head, on its own so it can lift. */
  const neck = new THREE.Group()
  neck.position.set(-0.1, 0.062, 0.055)
  const head = new THREE.Group()
  head.position.set(0.022, 0.016, 0.05)
  head.scale.setScalar(1.2)
  neck.add(head)
  group.add(neck)
  head.add(
    mesh(
      clay(
        [
          [0, 0.004, 0, 0.056],
          [0.026, -0.008, 0.02, 0.03],
          [-0.026, -0.008, 0.02, 0.03],
          [0.01, -0.017, 0.047, 0.0165],
          [-0.01, -0.017, 0.047, 0.0165],
          [0, -0.026, 0.04, 0.016],
        ],
        48
      ),
      coat
    )
  )
  yield

  const pink = new THREE.MeshStandardMaterial({
    color: materials.canopy.spring[1]!.clone().multiplyScalar(0.75),
    roughness: 0.7,
  })
  const dark = new THREE.MeshStandardMaterial({
    color: materials.koi.ink,
    roughness: 0.4,
  })
  const nose = mesh(new THREE.SphereGeometry(0.0055, 12, 8), pink)
  nose.scale.set(1.15, 0.8, 0.8)
  nose.position.set(0, -0.009, 0.0635)
  head.add(nose)

  /* Ears: soft cones, hollow side forward. */
  const earShape = new THREE.ConeGeometry(0.024, 0.044, 20, 6)
  {
    const p = earShape.getAttribute("position")
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.044 + 0.5
      // Thin front to back, and curved in towards the tip.
      const z = p.getZ(i)
      p.setZ(i, (z > 0 ? -z * 0.3 : z * 0.5) - 0.008 * y * y)
    }
    earShape.computeVertexNormals()
  }
  const ears = [-1, 1].map((side) => {
    const ear = new THREE.Group()
    ear.position.set(side * 0.031, 0.04, -0.004)
    const outer = mesh(earShape, coat)
    outer.position.y = 0.02
    const inner = mesh(earShape, pink)
    inner.position.set(0, 0.017, 0.0025)
    inner.scale.set(0.62, 0.72, 0.8)
    ear.add(outer, inner)
    ear.rotation.z = -side * 0.34
    head.add(ear)
    return { ear, side }
  })

  /* Eyes: a curved line asleep, amber awake. */
  const lidShape = new THREE.TorusGeometry(0.0105, 0.0019, 8, 20, Math.PI * 0.8)
  const amber = new THREE.MeshStandardMaterial({
    color: materials.koi.gold,
    roughness: 0.15,
    emissive: materials.koi.gold,
    emissiveIntensity: 0.12,
  })
  const eyes = [-1, 1].map((side) => {
    const socket = new THREE.Group()
    socket.position.set(side * 0.0235, 0.006, 0.0515)
    socket.rotation.set(-0.12, side * 0.42, 0)
    const lid = mesh(lidShape, dark)
    lid.rotation.z = Math.PI * 1.1
    lid.position.set(0, 0.004, 0.004)
    const open = new THREE.Group()
    const iris = mesh(new THREE.SphereGeometry(0.0105, 20, 14), amber)
    iris.scale.z = 0.5
    const pupil = mesh(new THREE.SphereGeometry(0.007, 14, 10), dark)
    pupil.scale.set(0.5, 1.15, 0.5)
    pupil.position.z = 0.0033
    open.add(iris, pupil)
    socket.add(lid, open)
    head.add(socket)
    return { lid, open }
  })

  /* Whiskers. */
  const whiskerMaterial = new THREE.MeshBasicMaterial({
    color: materials.koi.white,
    transparent: true,
    opacity: 0.75,
  })
  const whisker = new THREE.CylinderGeometry(0.0004, 0.0007, 0.058, 4)
  whisker.translate(0, 0.029, 0)
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const hair = new THREE.Mesh(whisker, whiskerMaterial)
      hair.position.set(side * 0.016, -0.015, 0.054)
      hair.rotation.set(0.25, 0, -side * (1.35 + (i - 1) * 0.17))
      head.add(hair)
    }

  stage.add(group)

  const sphere = new THREE.Sphere(new THREE.Vector3(), 0.2)
  const look = new THREE.Quaternion()
  const asleep = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-0.02, 0.22, -0.2)
  )
  const alert = new THREE.Quaternion().setFromAxisAngle(UP, 0.28)
  let awake = 0
  let until = -1
  let now = 0
  let twitch = -10
  let twitching = 0
  let nextTwitch = 4

  return {
    group,
    /** Is the pointer on it? An ear hears it coming. */
    under(ray: THREE.Ray) {
      sphere.center.copy(group.position).y += 0.09
      const over = ray.intersectsSphere(sphere)
      if (over && now - twitch > 1.6) {
        twitch = now
        twitching = Math.floor(rand() * 2)
      }
      return over
    },
    touch() {
      if (now > until) stage.hear("purr")
      until = now + AWAKE
      stage.found("cat")
    },
    step(dt: number, time: number) {
      now = time
      const target = time < until ? 1 : 0
      awake += (target - awake) * (1 - Math.exp(-(target ? 4.5 : 1.6) * dt))
      // Slow breaths, deeper asleep.
      const breath = Math.sin(time * 1.5) * (0.026 - 0.01 * awake)
      body.scale.set(1 + breath * 0.35, 1 + breath, 1 + breath * 0.35)
      look.slerpQuaternions(asleep, alert, awake)
      neck.quaternion.copy(look)
      neck.position.y = 0.062 + 0.036 * awake + breath * 0.05
      neck.rotation.y += 0.06 * Math.sin(time * 0.7) * awake
      // Blinks, now and then, while it looks at you.
      const blink = Math.max(0, 1 - Math.abs(((time % 3.1) - 1.6) / 0.09))
      const lids = Math.min(1, Math.max(0, awake * 1.6 - 0.4)) * (1 - blink)
      for (const eye of eyes) {
        eye.open.visible = lids > 0.05
        eye.open.scale.y = Math.max(lids, 0.05)
        eye.lid.visible = lids < 0.35
      }
      if (time > nextTwitch) {
        nextTwitch = time + 5 + rand() * 9
        twitch = time
        twitching = Math.floor(rand() * 2)
      }
      const flick = time - twitch
      ears.forEach(({ ear, side }, i) => {
        const k =
          i === twitching && flick < 0.6
            ? Math.sin(flick * 32) * Math.exp(-flick * 7)
            : 0
        ear.rotation.y = side * (0.25 + 0.7 * k)
        ear.rotation.x = -0.1 + 0.25 * k
      })
      tail.rotation.y = 0.03 * Math.sin(time * 0.9) * (0.25 + awake)
    },
  }
}

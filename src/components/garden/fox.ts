/*
 * The fox in the bamboo grove. After dark, if nothing moves for a while, it
 * comes trotting up the path out of the mist, stops, and has a look at you.
 * Keep still and it strolls off again. Move, and it's gone.
 */
import * as THREE from "three"
import { clay, furMaterial, string } from "./clay"
import type { Stage } from "./stage"

/** How long the visitor must keep still before it dares, in seconds. */
const PATIENCE = 14
/** How far off it starts, and how near it comes. */
const FAR = -19
const NEAR = -6.6

type Mood = "away" | "coming" | "watching" | "leaving" | "bolting"

export function* createFox(
  stage: Stage,
  path: { at: (z: number) => number; height: (x: number, z: number) => number }
) {
  const { materials } = stage
  const group = new THREE.Group()
  group.visible = false
  const fur = furMaterial(
    "fox",
    /* glsl */ `
fur = uFox * (0.85 + 0.3 * furNoise(fp * 14.0));
// White bib and muzzle below, black stockings, a white tip to the tail.
float line = 0.3 + 0.128 * smoothstep(0.1, 0.27, fp.z);
fur = mix(fur, uPale, (1.0 - smoothstep(line - 0.008, line + 0.012, fp.y)) * smoothstep(-0.02, 0.1, fp.z));
fur = mix(uPale, fur, smoothstep(-0.6, -0.55, fp.z));
fur = mix(uDark, fur, smoothstep(0.12, 0.17, fp.y));`,
    {
      uFox: materials.fox,
      uPale: materials.koi.white,
      uDark: materials.koi.ink,
    },
    // It only comes out after dark; this keeps it readable by moonlight.
    0.16
  )
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const m = new THREE.Mesh(geometry, material)
    m.castShadow = true
    return m
  }
  const body = new THREE.Group()
  group.add(body)
  body.add(
    mesh(
      clay(
        [
          ...string(
            [
              [0, 0.34, -0.2],
              [0, 0.355, -0.06],
              [0, 0.35, 0.09],
              [0, 0.36, 0.17],
            ],
            8,
            (t) => 0.078 - 0.012 * Math.sin(t * Math.PI) + 0.006 * t
          ),
          [0, 0.31, 0.14, 0.066],
        ],
        44
      ),
      fur
    )
  )
  yield

  const tail = new THREE.Group()
  tail.position.set(0, 0.36, -0.24)
  const brush = mesh(
    clay(
      string(
        [
          [0, 0.36, -0.24],
          [0, 0.31, -0.36],
          [0, 0.26, -0.48],
          [0, 0.25, -0.64],
        ],
        10,
        (t) => 0.022 + 0.044 * Math.sin(Math.PI * Math.min(t * 0.85 + 0.12, 1))
      ),
      36
    ),
    fur
  )
  brush.position.set(0, -0.36, 0.24)
  tail.add(brush)
  body.add(tail)

  yield

  const head = new THREE.Group()
  head.position.set(0, 0.45, 0.24)
  const skull = mesh(
    clay(
      [
        [0, 0.45, 0.24, 0.056],
        [0.028, 0.437, 0.262, 0.032],
        [-0.028, 0.437, 0.262, 0.032],
        [0, 0.43, 0.3, 0.028],
        [0, 0.424, 0.335, 0.019],
        [0, 0.421, 0.36, 0.013],
        [0, 0.4, 0.2, 0.05],
      ],
      44
    ),
    fur
  )
  yield

  skull.position.set(0, -0.45, -0.24)
  head.add(skull)
  const dark = new THREE.MeshStandardMaterial({
    color: materials.koi.ink,
    roughness: 0.35,
  })
  const nose = mesh(new THREE.SphereGeometry(0.009, 12, 8), dark)
  nose.position.set(0, -0.024, 0.134)
  head.add(nose)
  const ears = [-1, 1].map((side) => {
    const ear = mesh(new THREE.ConeGeometry(0.03, 0.085, 14), fur)
    const back = mesh(new THREE.ConeGeometry(0.031, 0.07, 14), dark)
    back.position.z = -0.006
    back.position.y = 0.012
    ear.add(back)
    ear.geometry.scale(1, 1, 0.45)
    back.geometry.scale(1, 1, 0.45)
    ear.position.set(side * 0.037, 0.066, -0.012)
    ear.rotation.z = -side * 0.22
    head.add(ear)
    return ear
  })
  // At night the lantern-coloured shine in its eyes gives it away first.
  const shine = new THREE.MeshBasicMaterial({
    color: materials.glow.clone().multiplyScalar(2.2),
  })
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 12, 8), shine)
    eye.position.set(side * 0.03, 0.006, 0.0565)
    head.add(eye)
  }
  body.add(head)

  /* Legs: a thigh and a shin each; diagonal pairs move together. */
  const legs = [
    { x: 0.045, z: 0.15, phase: 0 },
    { x: -0.045, z: 0.15, phase: Math.PI },
    { x: 0.045, z: -0.2, phase: Math.PI },
    { x: -0.045, z: -0.2, phase: 0 },
  ].map(({ x, z, phase }) => {
    const hip = new THREE.Group()
    hip.position.set(x, 0.3, z)
    const thigh = mesh(new THREE.CapsuleGeometry(0.026, 0.1, 6, 12), fur)
    // The fur is painted by height, so each piece carries its own.
    thigh.geometry.translate(0, 0.24, 0)
    thigh.position.y = -0.3
    const knee = new THREE.Group()
    knee.position.y = -0.13
    const shin = mesh(new THREE.CapsuleGeometry(0.0145, 0.13, 6, 10), dark)
    shin.position.y = -0.078
    knee.add(shin)
    hip.add(thigh, knee)
    body.add(hip)
    return { hip, knee, phase }
  })
  stage.add(group)

  let mood: Mood = "away"
  let z = FAR
  let stride = 0
  let pace = 0
  let heading = 0
  let since = 0
  let rested = 0

  return {
    step(dt: number, time: number, night: number) {
      const still = stage.stillness()
      if (mood === "away") {
        rested += dt
        if (night > 0.8 && still > PATIENCE && rested > 6) {
          mood = "coming"
          z = FAR
          heading = 0
          group.visible = true
        } else return
      }
      since += dt
      const startled = still < 0.5 && mood !== "bolting"
      if (startled && z > FAR + 5) {
        // Seen it: that counts, even if it ran.
        stage.found("fox")
        stage.hear("rustle", 0.8)
        mood = "bolting"
        since = 0
      }
      if (mood === "coming" && z >= NEAR) {
        mood = "watching"
        since = 0
      }
      if (mood === "watching" && since > 5.5) {
        stage.found("fox")
        mood = "leaving"
        since = 0
      }
      const wantPace =
        mood === "coming"
          ? 1.15 * Math.min(1, (NEAR + 0.5 - z) / 1.5 + 0.15)
          : mood === "leaving"
            ? 0.95
            : mood === "bolting"
              ? 4.6
              : 0
      const away = mood === "leaving" || mood === "bolting"
      const wantHeading = away ? Math.PI : 0
      heading +=
        (wantHeading - heading) *
        (1 - Math.exp(-(mood === "bolting" ? 11 : 2.6) * dt))
      pace += (wantPace - pace) * (1 - Math.exp(-(away ? 5 : 3) * dt))
      z += Math.cos(heading) * pace * dt
      if (away && z < FAR) {
        mood = "away"
        rested = 0
        group.visible = false
        return
      }

      stride += dt * (pace * 7.5)
      const lift = Math.min(pace, 1.4)
      for (const { hip, knee, phase } of legs) {
        const s = Math.sin(stride + phase)
        hip.rotation.x = -s * 0.42 * lift
        knee.rotation.x =
          (0.12 + 0.75 * Math.max(0, Math.cos(stride + phase))) * lift
      }
      const x = path.at(z) + 0.12 * Math.sin(z * 0.8)
      group.position.set(x, path.height(x, z) + 0.005, z)
      group.rotation.y = heading + 0.06 * Math.sin(z * 1.1)
      body.position.y = 0.012 * Math.abs(Math.sin(stride)) * lift
      const watching = mood === "watching" ? 1 : 0
      head.rotation.set(
        0.1 - 0.12 * watching + 0.03 * Math.sin(stride * 2) * lift,
        watching * 0.3 * Math.sin(time * 0.8),
        watching * 0.16 * Math.sin(time * 0.55 + 1)
      )
      ears.forEach((ear, i) => {
        ear.rotation.y =
          Math.max(0, Math.sin(time * 1.7 + i * 2.1) - 0.9) * 5 * (i ? 1 : -1)
      })
      tail.rotation.set(
        0.1 + 0.12 * lift,
        0.18 * Math.sin(stride) * lift + 0.12 * Math.sin(time * 1.1),
        0
      )
    },
  }
}

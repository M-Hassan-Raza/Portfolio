/*
 * Real things: scanned stones, carved pieces and planted moss, one file per
 * scene. Pieces come already standing where they belong, with their shade
 * traced into them. Only a scene that asks pays for the
 * loader.
 */
import * as THREE from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js"

export type Model = Awaited<ReturnType<typeof loadModel>>

export async function loadModel(url: string) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.loadAsync(url)
  scene.updateMatrixWorld(true)
  const meshes: THREE.Mesh[] = []
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object as THREE.Mesh)
  })
  for (const mesh of meshes) {
    const { map, normalMap } = mesh.material as THREE.MeshStandardMaterial
    for (const texture of [map, normalMap]) if (texture) texture.anisotropy = 8
  }
  return {
    /** Every mesh whose name starts so, lifted out to stand on its own. */
    take(prefix: string) {
      const taken = meshes.filter((mesh) =>
        (mesh.name || mesh.parent?.name || "").startsWith(prefix)
      )
      if (!taken.length) throw new Error(`No ${prefix} in ${url}`)
      return taken.map((mesh) => {
        mesh.removeFromParent()
        mesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
        return mesh
      })
    },
    /** A surface that comes without a shape of its own. */
    surface(name: string) {
      const mesh = meshes.find(
        ({ material }) => (material as THREE.Material).name === name
      )
      if (!mesh) throw new Error(`No ${name} in ${url}`)
      return mesh.material as THREE.MeshStandardMaterial
    },
  }
}

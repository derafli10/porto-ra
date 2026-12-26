import { InstancedMesh, Light, Line, Mesh, Points, Texture } from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'

/** Frees every GPU resource below `root`, each exactly once, and detaches it. */
export function disposeObject(root: Object3D): void {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()

  root.traverse((object) => {
    if (object instanceof Mesh || object instanceof Line || object instanceof Points) {
      geometries.add(object.geometry as BufferGeometry)
      const material = object.material as Material | Material[]
      for (const entry of Array.isArray(material) ? material : [material]) materials.add(entry)
    }
    if (object instanceof InstancedMesh || object instanceof Light) object.dispose()
  })

  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof Texture) textures.add(value)
    }
  }

  for (const texture of textures) {
    texture.dispose()
    // Loaded models decode their images to bitmaps, which hold memory of their own.
    if (texture.image instanceof ImageBitmap) texture.image.close()
  }
  for (const material of materials) material.dispose()
  for (const geometry of geometries) geometry.dispose()
  root.removeFromParent()
}

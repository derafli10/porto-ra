import { MeshStandardMaterial } from 'three'
import type { Material, Mesh, Object3D } from 'three'
import { SERVER_LED_PREFIX } from './contracts'

interface Led {
  material: MeshStandardMaterial
  base: number
  /** Hz, or 0 for a steady link light. Kept far below the 3 Hz safety limit. */
  rate: number
  offset: number
}

const MAX_RATE = 1.6

/** Mostly steady rack lights, with a few that breathe like disk or network activity. */
export class ServerLeds {
  private readonly leds: Led[] = []
  private steady = false

  constructor(root: Object3D) {
    const shared = new Set<Material>()
    root.traverse((object) => {
      if (!object.name.startsWith(SERVER_LED_PREFIX)) return
      const mesh = object as Mesh
      if (!(mesh.material instanceof MeshStandardMaterial)) return
      shared.add(mesh.material)
      // One material each, so lights can differ and S4 can recolour them.
      const material = mesh.material.clone()
      mesh.material = material
      const index = this.leds.length
      const active = index % 3 === 1
      this.leds.push({
        material,
        base: material.emissiveIntensity,
        rate: active ? 0.5 + ((index * 0.37) % 1) * (MAX_RATE - 0.5) : 0,
        offset: index * 1.7,
      })
    })
    for (const material of shared) material.dispose()
  }

  update(time: number, reducedMotion: boolean): void {
    if (reducedMotion && this.steady) return
    this.steady = reducedMotion
    for (const { material, base, rate, offset } of this.leds) {
      if (rate === 0) continue
      const wave = reducedMotion ? 1 : 0.5 + 0.5 * Math.sin((time / 1000) * rate * 2 * Math.PI + offset)
      material.emissiveIntensity = base * (0.3 + 0.7 * wave)
    }
  }

  dispose(): void {
    for (const { material } of this.leds) material.dispose()
    this.leds.length = 0
  }
}

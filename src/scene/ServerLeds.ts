import { Color, MeshStandardMaterial } from 'three'
import type { Material, Mesh, Object3D } from 'three'
import { SERVER_LED_PREFIX } from './contracts'

interface Led {
  material: MeshStandardMaterial
  base: number
  color: Color
  emissive: Color
  /** Hz, or 0 for a steady link light. Kept far below the 3 Hz safety limit. */
  rate: number
  offset: number
}

const MAX_RATE = 1.6
const ALERT = new Color(0xff1e2d)
const ALERT_BODY = new Color(0x2e0a0d)

/** Mostly steady rack lights, with a few that breathe like disk or network activity. */
export class ServerLeds {
  private readonly leds: Led[] = []
  private steady = false
  private alert = 0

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
        color: material.color.clone(),
        emissive: material.emissive.clone(),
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

  /** 0 shows each light's own colour, 1 turns them all crimson for S4. */
  setAlert(amount: number): void {
    if (amount === this.alert) return
    this.alert = amount
    for (const { material, color, emissive } of this.leds) {
      material.color.lerpColors(color, ALERT_BODY, amount)
      material.emissive.lerpColors(emissive, ALERT, amount)
    }
  }

  /** Leaves every light as it was found, so another instance can take over. */
  dispose(): void {
    this.setAlert(0)
    for (const { material, base } of this.leds) {
      material.emissiveIntensity = base
      material.dispose()
    }
    this.leds.length = 0
  }
}

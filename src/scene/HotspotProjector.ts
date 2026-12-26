import { Vector3 } from 'three'
import type { Object3D, PerspectiveCamera } from 'three'
import type { EventBus } from '../core/EventBus'
import { HOTSPOT_WINDOWS } from '../core/hotspots'
import type { HotspotId, HotspotWindow } from '../core/hotspots'
import { MESH } from './contracts'

/** Object each hotspot belongs to, and the point its line touches, in that object's space. */
const TARGETS: Readonly<Record<HotspotId, { mesh: string; anchor: Vector3 }>> = {
  // Right end of the first server below the blank panel.
  homelab: { mesh: MESH.serverRack, anchor: new Vector3(0.26, 0.407, 0.273) },
  // Right edge of the enclosure.
  stm32: { mesh: MESH.stm32Monitor, anchor: new Vector3(0.11, 0.03, 0.04) },
}

/** How far off centre, as a fraction of half the frame, before the camera has turned away. */
const FACING_LIMIT = 0.12

interface Tracked extends HotspotWindow {
  center: Vector3
  anchor: Vector3
  x: number
  y: number
  visible: boolean
}

/** Turns 3D anchors into CSS pixels on the bus, so the UI never needs three.js. */
export class HotspotProjector {
  private readonly bus: EventBus
  private readonly tracked: Tracked[] = []
  private readonly point = new Vector3()

  /**
   * Reads the greybox once. Models may have their origin anywhere but must stand in the
   * same place, so the points still hold after a swap. Needs world matrices.
   */
  constructor(root: Object3D, bus: EventBus) {
    this.bus = bus
    for (const window of HOTSPOT_WINDOWS) {
      const { mesh, anchor } = TARGETS[window.id]
      // A missing name is already reported by validateSceneContracts.
      const object = root.getObjectByName(mesh)
      if (!object) continue
      this.tracked.push({
        ...window,
        center: new Vector3().setFromMatrixPosition(object.matrixWorld),
        anchor: anchor.clone().applyMatrix4(object.matrixWorld),
        x: 0,
        y: 0,
        visible: false,
      })
    }
  }

  /** Expects up-to-date world matrices. Emits only when something changed. */
  update(camera: PerspectiveCamera, width: number, height: number, progress: number): void {
    for (const hotspot of this.tracked) {
      const inWindow = progress >= hotspot.from && progress <= hotspot.until
      if (!inWindow || !this.isFacing(hotspot.center, camera)) {
        this.hide(hotspot)
        continue
      }
      const { x: ndcX, y: ndcY } = this.point
        .copy(hotspot.anchor)
        .project(camera)
      // A tenth of a pixel is enough to look attached and avoids needless events.
      const x = Math.round((ndcX * 0.5 + 0.5) * width * 10) / 10
      const y = Math.round((0.5 - ndcY * 0.5) * height * 10) / 10
      if (hotspot.visible && hotspot.x === x && hotspot.y === y) continue
      hotspot.x = x
      hotspot.y = y
      hotspot.visible = true
      this.emit(hotspot)
    }
  }

  hideAll(): void {
    for (const hotspot of this.tracked) this.hide(hotspot)
  }

  private isFacing(center: Vector3, camera: PerspectiveCamera): boolean {
    const { x, z } = this.point.copy(center).project(camera)
    return z < 1 && Math.abs(x) < FACING_LIMIT
  }

  private hide(hotspot: Tracked): void {
    if (!hotspot.visible) return
    hotspot.visible = false
    this.emit(hotspot)
  }

  private emit({ id, x, y, visible }: Tracked): void {
    this.bus.emit('hotspot:project', { id, x, y, visible })
  }
}

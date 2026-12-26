import { Frustum, Matrix4, Mesh } from 'three'
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { MESH } from './contracts'
import type { CanvasScreen } from './screens/CanvasScreen'
import { DesktopCanvas } from './screens/DesktopCanvas'
import { OledHealthCanvas } from './screens/OledHealthCanvas'
import { ServerLeds } from './ServerLeds'

/** 2560 x 1440 on dense displays. Larger costs more per upload than it shows. */
const DESKTOP_SCALE_HIGH_DPI = 4 / 3

/**
 * Everything in the room that changes on its own. Driven by the render loop with no
 * timers, so pausing or disposing the scene stops all of it.
 */
export class LiveProps {
  /** Debug switch: hold every screen and light as it is. */
  frozen = false
  readonly desktop: DesktopCanvas | null
  readonly oled: OledHealthCanvas | null

  private readonly leds: ServerLeds
  private readonly frustum = new Frustum()
  private readonly matrix = new Matrix4()

  constructor(scene: Scene, renderer: WebGLRenderer) {
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    const monitor = scene.getObjectByName(MESH.monitorScreen)
    const oled = scene.getObjectByName(MESH.healthOledScreen)
    const scale = window.devicePixelRatio > 1 ? DESKTOP_SCALE_HIGH_DPI : 1
    // Missing meshes are already reported by validateSceneContracts.
    this.desktop = monitor instanceof Mesh ? new DesktopCanvas(monitor, scale, anisotropy) : null
    this.oled = oled instanceof Mesh ? new OledHealthCanvas(oled, anisotropy) : null
    this.leds = new ServerLeds(scene)
  }

  /** Expects up-to-date world matrices. Screens out of view are left alone. */
  update(time: number, camera: PerspectiveCamera, reducedMotion: boolean): void {
    if (this.frozen) return
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const frame = { time, reducedMotion }
    for (const screen of [this.desktop, this.oled]) {
      if (screen && this.isVisible(screen)) screen.update(frame)
    }
    this.leds.update(time, reducedMotion)
  }

  dispose(): void {
    this.desktop?.dispose()
    this.oled?.dispose()
    this.leds.dispose()
  }

  private isVisible({ mesh }: CanvasScreen): boolean {
    return this.frustum.intersectsObject(mesh)
  }
}

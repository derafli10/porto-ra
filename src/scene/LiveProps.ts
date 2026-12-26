import { Frustum, MathUtils, Matrix4, Mesh } from 'three'
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { MESH } from './contracts'
import { REFLECTION, REFLECTION_ALERT } from './lighting'
import type { LightRig } from './lighting'
import type { CanvasScreen } from './screens/CanvasScreen'
import { DesktopCanvas } from './screens/DesktopCanvas'
import { OledHealthCanvas } from './screens/OledHealthCanvas'
import { ServerLeds } from './ServerLeds'

/** 2560 x 1440 on dense displays. Larger costs more per upload than it shows. */
const DESKTOP_SCALE_HIGH_DPI = 4 / 3

/** The room turns crimson as S4 starts. PRD 02 wants it normal again below 0.75. */
const ALERT_FROM = 0.755
const ALERT_FULL = 0.785

/**
 * Everything in the room that changes on its own. Driven by the render loop with no
 * timers, so pausing or disposing the scene stops all of it.
 */
export class LiveProps {
  /** Debug switch: hold every screen and light as it is. */
  frozen = false
  /** Low quality tier: fewer redraws. */
  lowPower = false
  desktop: DesktopCanvas | null = null
  oled: OledHealthCanvas | null = null

  private readonly lights: LightRig
  private readonly scene: Scene
  private readonly anisotropy: number
  private leds: ServerLeds | null = null
  private readonly frustum = new Frustum()
  private readonly matrix = new Matrix4()

  constructor(scene: Scene, renderer: WebGLRenderer, lights: LightRig) {
    this.scene = scene
    this.lights = lights
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  }

  get attached(): boolean {
    return this.leds !== null
  }

  /**
   * Finds the screens and lights by name and draws their first picture. Call it once the
   * models are in, and again after `dispose` when one changes later.
   */
  attach(): void {
    const monitor = this.scene.getObjectByName(MESH.monitorScreen)
    const oled = this.scene.getObjectByName(MESH.healthOledScreen)
    const scale = window.devicePixelRatio > 1 ? DESKTOP_SCALE_HIGH_DPI : 1
    // Missing meshes are already reported by validateSceneContracts.
    this.desktop = monitor instanceof Mesh ? new DesktopCanvas(monitor, scale, this.anisotropy) : null
    this.oled = oled instanceof Mesh ? new OledHealthCanvas(oled, this.anisotropy) : null
    this.leds = new ServerLeds(this.scene)
  }

  /** Expects up-to-date world matrices. Screens out of view are left alone. */
  update(
    time: number,
    camera: PerspectiveCamera,
    reducedMotion: boolean,
    progress: number,
  ): void {
    if (this.frozen) return
    const alert = MathUtils.smoothstep(progress, ALERT_FROM, ALERT_FULL)
    this.lights.setAlert(alert)
    this.leds?.setAlert(alert)
    this.scene.environmentIntensity = MathUtils.lerp(REFLECTION, REFLECTION_ALERT, alert)
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const frame = { time, reducedMotion, progress, aspect: camera.aspect, lowPower: this.lowPower }
    for (const screen of [this.desktop, this.oled]) {
      if (screen && this.isVisible(screen)) screen.update(frame)
    }
    this.leds?.update(time, reducedMotion)
  }

  /** Redraws the screens that show words, the next time they are in view. */
  relabel(): void {
    this.desktop?.invalidate()
  }

  dispose(): void {
    this.desktop?.dispose()
    this.oled?.dispose()
    this.leds?.dispose()
    this.desktop = null
    this.oled = null
    this.leds = null
  }

  private isVisible({ mesh }: CanvasScreen): boolean {
    return this.frustum.intersectsObject(mesh)
  }
}

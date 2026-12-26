import GUI from 'lil-gui'
import { Vector3 } from 'three'
import type { ScrollController } from '../../core/ScrollController'
import { CAMERA_KEYFRAMES } from '../cameraKeyframes'
import { MESH } from '../contracts'
import { screenCoverage } from '../frustumHandoff'
import type { SceneManager } from '../SceneManager'

const format = (values: number[]): string => values.map((value) => value.toFixed(2)).join(', ')

/** Development-only inspector. main.ts loads it for `?debug=true` in dev builds. */
export class DebugPanel {
  private readonly gui = new GUI({ title: 'Scene inspector' })

  constructor(manager: SceneManager, scroll: ScrollController) {
    // Lets the panel scroll on its own when it is taller than the window.
    this.gui.domElement.setAttribute('data-lenis-prevent', '')
    // Clear of the Skip button.
    this.gui.domElement.style.top = '72px'
    this.addScrollFolder(scroll)
    this.addCameraFolder(manager)
    this.addScreensFolder(manager)
    this.addLightingFolder(manager)
  }

  dispose(): void {
    this.gui.destroy()
  }

  /** Scrolls the real page, so these exercise the same path as a visitor. */
  private addScrollFolder(scroll: ScrollController): void {
    const state = {
      smoothJump: false,
      get progress() {
        return scroll.progress
      },
      set progress(progress: number) {
        scroll.scrollTo(progress, true)
      },
    }
    const folder = this.gui.addFolder('Scroll')
    folder.add(state, 'progress', 0, 1, 0.001).listen()
    folder.add(state, 'smoothJump').name('smooth jump')
    for (const { id, progress } of CAMERA_KEYFRAMES) {
      folder.add({ go: () => scroll.scrollTo(progress, !state.smoothJump) }, 'go').name(id)
    }
  }

  private addCameraFolder(manager: SceneManager): void {
    const { rig, scene } = manager
    const pose = {
      free: false,
      get yaw() {
        return rig.pose.yaw
      },
      set yaw(yaw: number) {
        rig.setPose({ yaw })
      },
      get dollyZ() {
        return rig.pose.dollyZ
      },
      set dollyZ(dollyZ: number) {
        rig.setPose({ dollyZ })
      },
      get height() {
        return rig.pose.height
      },
      set height(height: number) {
        rig.setPose({ height })
      },
      get pitch() {
        return rig.pose.pitch
      },
      set pitch(pitch: number) {
        rig.setPose({ pitch })
      },
      get fov() {
        return rig.pose.fov
      },
      set fov(fov: number) {
        rig.setPose({ fov })
      },
    }

    const position = new Vector3()
    const direction = new Vector3()
    const screen = scene.getObjectByName(MESH.monitorScreen)
    const readout = {
      get position() {
        return format(rig.camera.getWorldPosition(position).toArray())
      },
      /** One metre ahead of the camera. */
      get lookAt() {
        rig.camera.getWorldPosition(position)
        return format(rig.camera.getWorldDirection(direction).add(position).toArray())
      },
      /** 1.00 on both axes means the monitor exactly fills the viewport. */
      get coverage() {
        if (!screen || Math.cos(rig.pose.yaw) < 0.99) return 'facing away'
        const { x, y } = screenCoverage(screen, rig.camera)
        return `${x.toFixed(2)} x ${y.toFixed(2)}`
      },
    }

    const folder = this.gui.addFolder('Camera')
    const toggle = folder.add(pose, 'free').name('free camera')
    const manual = [
      folder.add(pose, 'yaw', 0, Math.PI * 2, 0.01).name('yaw (rad)'),
      folder.add(pose, 'dollyZ', -1.1, 1.4, 0.01).name('dollyZ (m)'),
      folder.add(pose, 'height', 0.9, 1.8, 0.01).name('height (m)'),
      folder.add(pose, 'pitch', -0.6, 0.6, 0.01).name('pitch (rad)'),
      folder.add(pose, 'fov', 30, 70, 1).name('fov (deg)'),
    ]
    for (const controller of manual) controller.decimals(2).listen().disable()
    toggle.onChange((free: boolean) => {
      manager.setFreeCamera(free)
      for (const controller of manual) controller.enable(free)
    })
    folder.add(readout, 'position').listen().disable()
    folder.add(readout, 'lookAt').name('look at').listen().disable()
    folder.add(readout, 'coverage').name('screen cover').listen().disable()
  }

  private addScreensFolder(manager: SceneManager): void {
    const { live, renderer } = manager
    const counts = {
      get quality() {
        return manager.quality
      },
      get drawCalls() {
        return renderer.info.render.calls
      },
      get desktop() {
        return live.desktop?.redraws ?? 0
      },
      get oled() {
        return live.oled?.redraws ?? 0
      },
    }
    const folder = this.gui.addFolder('Screens').close()
    folder.add(live, 'frozen').name('freeze')
    folder.add(counts, 'quality').listen().disable()
    folder.add(counts, 'drawCalls').name('draw calls').listen().disable()
    folder.add(counts, 'desktop').name('OS redraws').listen().disable()
    folder.add(counts, 'oled').name('OLED redraws').listen().disable()
  }

  private addLightingFolder({ lights, renderer }: SceneManager): void {
    const folder = this.gui.addFolder('Lighting').close()
    folder.add(lights.ambient, 'intensity', 0, 4, 0.05).name('ambient')
    folder.add(lights.fill, 'intensity', 0, 5, 0.05).name('fill')
    folder.add(lights.lamp, 'intensity', 0, 10, 0.05).name('lamp')
    folder.add(lights.fog, 'density', 0, 0.4, 0.005).name('fog')
    folder.add(renderer, 'toneMappingExposure', 0.2, 3, 0.05).name('exposure')
  }
}

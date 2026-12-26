import GUI from 'lil-gui'
import { Vector3 } from 'three'
import type { CameraPose } from '../CameraRig'
import type { SceneManager } from '../SceneManager'

/** Static inspection poses taken from the PRD 01 keyframe table. */
const VIEWS: Readonly<Record<string, CameraPose>> = {
  'North: screen (K0)': { yaw: 0, dollyZ: -0.45, fov: 42 },
  'North: seated (K1)': { yaw: 0, dollyZ: 0.25, fov: 50 },
  'West: wide (K2)': { yaw: Math.PI / 2, dollyZ: 0.2, fov: 48 },
  'West: rack (K3)': { yaw: Math.PI / 2, dollyZ: -0.35, fov: 42 },
  'South: window (K4)': { yaw: Math.PI, dollyZ: 0.25, fov: 50 },
  'East: wide (K5)': { yaw: (3 * Math.PI) / 2, dollyZ: 0.2, fov: 48 },
  'East: STM32 (K6)': { yaw: (3 * Math.PI) / 2, dollyZ: -0.4, fov: 40 },
}

/** Development-only inspector. main.ts loads it for `?debug=true` in dev builds. */
export class DebugPanel {
  private readonly gui = new GUI({ title: 'Scene inspector' })

  constructor(manager: SceneManager) {
    const { rig, lights } = manager

    const pose = {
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
      get fov() {
        return rig.pose.fov
      },
      set fov(fov: number) {
        rig.setPose({ fov })
      },
    }

    const position = new Vector3()
    const readout = {
      get position() {
        rig.camera.getWorldPosition(position)
        return position.toArray().map((value) => value.toFixed(2)).join(', ')
      },
    }

    const camera = this.gui.addFolder('Camera')
    camera.add(pose, 'yaw', 0, Math.PI * 2, 0.01).name('yaw (rad)').listen()
    camera.add(pose, 'dollyZ', -1.1, 1, 0.01).name('dollyZ (m)').listen()
    camera.add(pose, 'fov', 30, 70, 1).name('fov (deg)').listen()
    camera.add(readout, 'position').name('world x, y, z').listen().disable()

    const views = this.gui.addFolder('Views')
    for (const [label, view] of Object.entries(VIEWS)) {
      views.add({ go: () => rig.setPose(view) }, 'go').name(label)
    }

    const lighting = this.gui.addFolder('Lighting')
    lighting.add(lights.ambient, 'intensity', 0, 4, 0.05).name('ambient')
    lighting.add(lights.fill, 'intensity', 0, 5, 0.05).name('fill')
    lighting.add(lights.lamp, 'intensity', 0, 10, 0.05).name('lamp')
    lighting.add(lights.fog, 'density', 0, 0.4, 0.005).name('fog')
    lighting.add(manager.renderer, 'toneMappingExposure', 0.2, 3, 0.05).name('exposure')
  }

  dispose(): void {
    this.gui.destroy()
  }
}

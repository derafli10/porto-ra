import { Group, MathUtils, PerspectiveCamera } from 'three'

export interface CameraPose {
  /** Radians, counter-clockwise from north: west is PI/2, south PI, east 3PI/2. */
  yaw: number
  /** Metres along the local view axis. Negative moves toward the target. */
  dollyZ: number
  /** Vertical field of view in degrees. */
  fov: number
}

/** PRD 01 `K1_DESK`: the seated view. */
export const SEATED_POSE: Readonly<CameraPose> = { yaw: 0, dollyZ: 0.25, fov: 50 }

const CHAIR_PIVOT = [0, 1.25, 0] as const

/** Pivot at the chair controls yaw; the child camera only dollies along its own Z. */
export class CameraRig {
  readonly pivot = new Group()
  readonly camera: PerspectiveCamera

  constructor(pose: Readonly<CameraPose> = SEATED_POSE) {
    this.pivot.name = 'CAMERA_PIVOT'
    this.pivot.position.set(...CHAIR_PIVOT)
    this.camera = new PerspectiveCamera(pose.fov, 1, 0.05, 20)
    this.pivot.add(this.camera)
    this.setPose(pose)
  }

  get pose(): CameraPose {
    return {
      yaw: this.pivot.rotation.y,
      dollyZ: this.camera.position.z,
      fov: this.camera.fov,
    }
  }

  setPose(pose: Partial<CameraPose>): void {
    if (pose.yaw !== undefined) this.pivot.rotation.y = pose.yaw
    if (pose.dollyZ !== undefined) this.camera.position.z = pose.dollyZ
    if (pose.fov !== undefined) {
      this.camera.fov = MathUtils.clamp(pose.fov, 10, 100)
      this.camera.updateProjectionMatrix()
    }
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
  }
}

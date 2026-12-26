import { Group, MathUtils, PerspectiveCamera } from 'three'
import { EYE_Y } from './layout'

export interface CameraPose {
  /** Radians, counter-clockwise from north: west is PI/2, south PI, east 3PI/2. */
  yaw: number
  /** Metres along the local view axis. Negative moves toward the target. */
  dollyZ: number
  /** Camera height above the floor, in metres. */
  height: number
  /** Radians. Negative looks down. */
  pitch: number
  /** Vertical field of view in degrees. */
  fov: number
}

const CHAIR_PIVOT = [0, EYE_Y, 0] as const

/** Pivot at the chair controls yaw; the child camera dollies, lifts and tilts. */
export class CameraRig {
  readonly pivot = new Group()
  readonly camera: PerspectiveCamera

  constructor() {
    this.pivot.name = 'CAMERA_PIVOT'
    this.pivot.position.set(...CHAIR_PIVOT)
    this.camera = new PerspectiveCamera(50, 1, 0.05, 20)
    this.pivot.add(this.camera)
  }

  get pose(): CameraPose {
    return {
      yaw: this.pivot.rotation.y,
      dollyZ: this.camera.position.z,
      height: this.pivot.position.y + this.camera.position.y,
      pitch: this.camera.rotation.x,
      fov: this.camera.fov,
    }
  }

  setPose(pose: Partial<CameraPose>): void {
    if (pose.yaw !== undefined) this.pivot.rotation.y = pose.yaw
    if (pose.dollyZ !== undefined) this.camera.position.z = pose.dollyZ
    if (pose.height !== undefined) this.camera.position.y = pose.height - this.pivot.position.y
    if (pose.pitch !== undefined) this.camera.rotation.x = pose.pitch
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

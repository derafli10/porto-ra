import { Box3, MathUtils, Vector3 } from 'three'
import type { Object3D, PerspectiveCamera } from 'three'
import { MONITOR_CENTER_Y } from './layout'

/** The monitor as the camera rig sees it, in metres. */
export interface ScreenTarget {
  width: number
  height: number
  /** From the chair pivot to the screen surface. */
  distance: number
  /** Height of the screen centre above the floor. */
  centerY: number
}

/** PRD 01 dimensions, used when the mesh is missing. */
const PRD_SCREEN: Readonly<ScreenTarget> = {
  width: 0.6,
  height: 0.34,
  distance: 1.2,
  centerY: MONITOR_CENTER_Y,
}

/** Goes 1% past exact cover so rounding can never reveal the bezel. */
const OVERSCAN = 1.01

/** Measured from the mesh, so the final .glb may differ from the greybox. */
export function measureScreen(screen: Object3D | undefined, pivotZ: number): ScreenTarget {
  if (!screen) return { ...PRD_SCREEN }
  screen.updateWorldMatrix(true, false)
  const bounds = new Box3().setFromObject(screen)
  const size = bounds.getSize(new Vector3())
  return {
    width: size.x,
    height: size.y,
    distance: pivotZ - bounds.max.z,
    centerY: (bounds.min.y + bounds.max.y) / 2,
  }
}

/** Distance at which `width` spans the viewport horizontally. */
export function distanceForWidth(width: number, fov: number, aspect: number): number {
  return width / (2 * aspect * Math.tan(MathUtils.degToRad(fov) / 2))
}

/** PRD 01 section 4: min(d_v, d_h) covers the viewport at any aspect ratio. */
export function coverDistance(screen: ScreenTarget, fov: number, aspect: number): number {
  const vertical = screen.height / (2 * Math.tan(MathUtils.degToRad(fov) / 2))
  const horizontal = distanceForWidth(screen.width, fov, aspect)
  return Math.min(vertical, horizontal) / OVERSCAN
}

/**
 * How far the screen reaches past the viewport centre on each axis, where 1 is
 * exactly the edge. Both values at 1 or more means full cover.
 */
export function screenCoverage(
  screen: Object3D,
  camera: PerspectiveCamera,
): { x: number; y: number } {
  camera.updateWorldMatrix(true, false)
  const { min, max } = new Box3().setFromObject(screen)
  const low = new Vector3(min.x, min.y, max.z).project(camera)
  const high = new Vector3(max.x, max.y, max.z).project(camera)
  return { x: Math.min(-low.x, high.x), y: Math.min(-low.y, high.y) }
}

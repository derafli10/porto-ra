import type { CameraPose } from './CameraRig'
import { coverDistance, distanceForWidth } from './frustumHandoff'
import type { ScreenTarget } from './frustumHandoff'

interface Subject {
  /** From the chair pivot to the subject's front face, in metres. */
  distance: number
  /** Width that must stay in frame, including a little margin. */
  width: number
}

export interface CameraKeyframe {
  id: string
  /** Scroll progress at which the camera arrives. */
  progress: number
  yaw: number
  /** `cover` resolves to the frustum handoff distance for the current aspect. */
  dollyZ: number | 'cover'
  fov: number
  /** When set, the camera backs off on narrow viewports instead of cropping this. */
  subject?: Subject
  /** Turn speed to carry through, in radians per unit of progress. Default: stop. */
  yawSpeed?: number
}

const WEST = Math.PI / 2
const SOUTH = Math.PI
const EAST = (3 * Math.PI) / 2
const FULL_TURN = Math.PI * 2

/** Stays inside the room however narrow the window gets. */
const MAX_DOLLY = 1.4

const MONITOR: Subject = { distance: 1.2, width: 0.67 }
const RACK: Subject = { distance: 1.25, width: 0.64 }
const STM32: Subject = { distance: 1.46, width: 0.24 }

/**
 * PRD 01 section 3, with one change: K6 moves in from -0.40 so the 5 cm OLED is
 * about 17% of the frame height instead of 6.5%.
 */
export const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  { id: 'K0_INTRO', progress: 0, yaw: 0, dollyZ: -0.45, fov: 42, subject: MONITOR },
  { id: 'K1_DESK', progress: 0.15, yaw: 0, dollyZ: 0.25, fov: 50, subject: MONITOR },
  { id: 'K2_SERVER_WIDE', progress: 0.25, yaw: WEST, dollyZ: 0.2, fov: 48, subject: RACK },
  { id: 'K3_SERVER_FOCUS', progress: 0.36, yaw: WEST, dollyZ: -0.35, fov: 42, subject: RACK },
  {
    id: 'K4_BACK_WALL',
    progress: 0.48,
    yaw: SOUTH,
    dollyZ: 0.25,
    fov: 50,
    // The exit speed of a cubic ease-in from K3, so the turn never stops here.
    yawSpeed: (3 * (SOUTH - WEST)) / (0.48 - 0.36),
  },
  { id: 'K5_HW_WIDE', progress: 0.58, yaw: EAST, dollyZ: 0.2, fov: 48 },
  { id: 'K6_STM32_FOCUS', progress: 0.68, yaw: EAST, dollyZ: -1.05, fov: 40, subject: STM32 },
  { id: 'K7_HACK_ALERT', progress: 0.78, yaw: FULL_TURN, dollyZ: 0.15, fov: 46, subject: MONITOR },
  { id: 'K8_FULL_HANDOFF', progress: 0.92, yaw: FULL_TURN, dollyZ: 'cover', fov: 40 },
]

/** GSAP's `power2.inOut`. */
function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t
}

function interpolateYaw(from: CameraKeyframe, to: CameraKeyframe, t: number): number {
  if (from.yawSpeed === undefined && to.yawSpeed === undefined) {
    return lerp(from.yaw, to.yaw, easeInOut(t))
  }
  // Cubic Hermite: meets the requested speed at both ends.
  const span = to.progress - from.progress
  const t2 = t * t
  const t3 = t2 * t
  return (
    (2 * t3 - 3 * t2 + 1) * from.yaw +
    (t3 - 2 * t2 + t) * span * (from.yawSpeed ?? 0) +
    (3 * t2 - 2 * t3) * to.yaw +
    (t3 - t2) * span * (to.yawSpeed ?? 0)
  )
}

function resolveDolly(keyframe: CameraKeyframe, aspect: number, screen: ScreenTarget): number {
  const { dollyZ, fov, subject } = keyframe
  if (dollyZ === 'cover') return coverDistance(screen, fov, aspect) - screen.distance
  if (!subject) return dollyZ
  const fitted = distanceForWidth(subject.width, fov, aspect) - subject.distance
  return Math.min(Math.max(dollyZ, fitted), MAX_DOLLY)
}

function poseAt(keyframe: CameraKeyframe, aspect: number, screen: ScreenTarget): CameraPose {
  return {
    yaw: keyframe.yaw,
    dollyZ: resolveDolly(keyframe, aspect, screen),
    fov: keyframe.fov,
  }
}

/**
 * Camera pose for a scroll position. A pure function of its inputs, so scrolling is
 * exactly reversible and a resize has nothing to rebuild.
 */
export function samplePose(
  progress: number,
  aspect: number,
  screen: ScreenTarget,
  reducedMotion = false,
): CameraPose {
  const last = CAMERA_KEYFRAMES.length - 1
  const next = CAMERA_KEYFRAMES.findIndex((keyframe) => keyframe.progress > progress)
  if (next === -1) return poseAt(CAMERA_KEYFRAMES[last], aspect, screen)
  if (next === 0) return poseAt(CAMERA_KEYFRAMES[0], aspect, screen)

  const from = CAMERA_KEYFRAMES[next - 1]
  const to = CAMERA_KEYFRAMES[next]
  const t = (progress - from.progress) / (to.progress - from.progress)

  // Reduced motion cuts between the framed views instead of travelling.
  if (reducedMotion) return poseAt(t < 0.5 ? from : to, aspect, screen)

  const eased = easeInOut(t)
  return {
    yaw: interpolateYaw(from, to, t),
    dollyZ: lerp(resolveDolly(from, aspect, screen), resolveDolly(to, aspect, screen), eased),
    fov: lerp(from.fov, to.fov, eased),
  }
}

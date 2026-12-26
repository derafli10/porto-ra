import type { CameraPose } from './CameraRig'
import { coverDistance, distanceForWidth } from './frustumHandoff'
import type { ScreenTarget } from './frustumHandoff'
import { EYE_Y, STM32_CENTER_Y } from './layout'

interface Subject {
  /** From the chair pivot to the subject's front face, in metres. */
  distance: number
  /** Width that must stay in frame, including a little margin. */
  width: number
  /** Height the camera aims at, at that distance. Default: straight ahead. */
  targetY?: number
}

export interface CameraKeyframe {
  id: string
  /** Scroll progress at which the camera arrives. */
  progress: number
  /** Scroll progress until which it stays there. Default: leaves at once. */
  holdUntil?: number
  yaw: number
  /** `cover` resolves to the frustum handoff distance for the current aspect. */
  dollyZ: number | 'cover'
  fov: number
  /** Camera height. Default: EYE_Y, or the screen centre for `cover`. */
  eyeY?: number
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

/** Aims below the screen so the whole desk is in frame with it. */
const MONITOR: Subject = { distance: 1.2, width: 0.67, targetY: 1.13 }
const DESK_EYE_Y = 1.3
const RACK: Subject = { distance: 1.25, width: 0.64 }
const STM32: Subject = { distance: 1.46, width: 0.24 }

/**
 * PRD 01 section 3, with three changes. K0 backs off from -0.45 and, like K1 and K7,
 * looks slightly down so the desk shows. K6 moves in from -0.40 so the 5 cm OLED is
 * about 17% of the frame height instead of 6.5%. K6 also arrives at 0.66, not 0.68, and
 * holds, so there is time to read its hotspot card.
 */
export const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  { id: 'K0_INTRO', progress: 0, yaw: 0, dollyZ: -0.2, fov: 42, eyeY: DESK_EYE_Y, subject: MONITOR },
  { id: 'K1_DESK', progress: 0.15, yaw: 0, dollyZ: 0.25, fov: 50, eyeY: DESK_EYE_Y, subject: MONITOR },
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
  {
    id: 'K6_STM32_FOCUS',
    progress: 0.66,
    holdUntil: 0.71,
    yaw: EAST,
    dollyZ: -1.05,
    fov: 40,
    eyeY: STM32_CENTER_Y,
    subject: STM32,
  },
  {
    id: 'K7_HACK_ALERT',
    progress: 0.78,
    yaw: FULL_TURN,
    dollyZ: 0.15,
    fov: 46,
    eyeY: DESK_EYE_Y,
    subject: MONITOR,
  },
  { id: 'K8_FULL_HANDOFF', progress: 0.92, yaw: FULL_TURN, dollyZ: 'cover', fov: 40 },
]

function departure(keyframe: CameraKeyframe): number {
  return keyframe.holdUntil ?? keyframe.progress
}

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
  const span = to.progress - departure(from)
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
  const { yaw, fov, subject } = keyframe
  const dollyZ = resolveDolly(keyframe, aspect, screen)
  const height = keyframe.eyeY ?? (keyframe.dollyZ === 'cover' ? screen.centerY : EYE_Y)
  const pitch =
    subject?.targetY === undefined
      ? 0
      : Math.atan2(subject.targetY - height, subject.distance + dollyZ)
  return { yaw, dollyZ, height, pitch, fov }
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
  const leaves = departure(from)
  if (progress <= leaves) return poseAt(from, aspect, screen)
  const t = (progress - leaves) / (to.progress - leaves)

  // Reduced motion cuts between the framed views instead of travelling.
  if (reducedMotion) return poseAt(t < 0.5 ? from : to, aspect, screen)

  const eased = easeInOut(t)
  const start = poseAt(from, aspect, screen)
  const end = poseAt(to, aspect, screen)
  return {
    yaw: interpolateYaw(from, to, t),
    dollyZ: lerp(start.dollyZ, end.dollyZ, eased),
    height: lerp(start.height, end.height, eased),
    pitch: lerp(start.pitch, end.pitch, eased),
    fov: lerp(start.fov, end.fov, eased),
  }
}

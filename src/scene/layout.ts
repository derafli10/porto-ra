/** Shared heights in metres above the floor. Everything on a desk derives from these. */

/** Level camera height, from PRD 01. */
export const EYE_Y = 1.25

/**
 * Surface of both desks. PRD 01 says 0.75, but the screen has to stay at eye height
 * for the K8 handoff, so the desk comes up to give the monitor a short stand.
 */
export const DESK_TOP_Y = 0.955

/** Moving this moves the K8 lock-in with it. */
export const MONITOR_CENTER_Y = EYE_Y

/** 0.295 above the bench: a low shelf that puts the STM32 unit at eye height. */
export const STM32_CENTER_Y = DESK_TOP_Y + 0.295

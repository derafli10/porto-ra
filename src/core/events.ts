import type { AppState } from './AppStateMachine'

/** Every message that may cross the 3D / 2D boundary. `undefined` means no payload. */
export interface AppEvents {
  'state:change': { from: AppState; to: AppState }
  'scene:ready': undefined
  'scene:unavailable': { reason: string }
  /** Normalized position on the scroll track, 0 to 1. */
  'scroll:progress': { progress: number }
  'motion:change': { reduced: boolean }
  'portfolio:skip-to-elegant': undefined
}

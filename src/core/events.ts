import type { AppState } from './AppStateMachine'

/** Every message that may cross the 3D / 2D boundary. `undefined` means no payload. */
export interface AppEvents {
  'state:change': { from: AppState; to: AppState }
  'scene:ready': undefined
  'scene:unavailable': { reason: string }
  'portfolio:skip-to-elegant': undefined
}

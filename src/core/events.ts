import type { AppState } from './AppStateMachine'
import type { LangCode } from '../data/localized'
import type { FeaturedId } from '../data/portfolio-types'
import type { HotspotId } from './hotspots'
import type { Theme } from './theme'

/** Every message that may cross the 3D / 2D boundary. `undefined` means no payload. */
export interface AppEvents {
  'state:change': { from: AppState; to: AppState }
  'scene:ready': undefined
  'scene:unavailable': { reason: string }
  /** Bytes of model files. Never emitted when there are none. */
  'load:progress': { loaded: number; total: number }
  /** The scene may be shown. Models can still be on their way. */
  'load:done': undefined
  /** Normalized position on the scroll track, 0 to 1. */
  'scroll:progress': { progress: number }
  'motion:change': { reduced: boolean }
  /** Page text has already changed; for whatever draws or measures its own. */
  'lang:change': { lang: LangCode }
  /** Where a 3D anchor lands on screen, in CSS pixels from the top left. */
  'hotspot:project': { id: HotspotId; x: number; y: number; visible: boolean }
  'portfolio:skip-to-elegant': undefined
  /** The visitor used the theme switch. */
  'theme:set': { theme: Theme }
  /** Opens the profile first when the visitor is still in the 3D scene. */
  'portfolio:open-case-study': { id: FeaturedId }
  /** Leave the profile for wherever the visitor was in the 3D scene. */
  'portfolio:return-to-scene': undefined
}

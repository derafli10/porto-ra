export type HotspotId = 'homelab' | 'stm32'

export interface HotspotWindow {
  id: HotspotId
  /** Scroll progress between which the hotspot may show, from PRD 02. */
  from: number
  until: number
}

export const HOTSPOT_WINDOWS: readonly HotspotWindow[] = [
  { id: 'homelab', from: 0.32, until: 0.4 },
  { id: 'stm32', from: 0.64, until: 0.73 },
]

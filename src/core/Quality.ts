export type QualityTier = 'high' | 'low'

export type FlatReason = 'no-webgl2' | 'software-rendering' | 'data-saver' | 'low-memory'

const LOW_MEMORY_GB = 2

export interface DeviceCheck {
  /**
   * Why this device should open on the 2D profile instead of the 3D scene, if it should.
   * All but `no-webgl2` are defaults only: the visitor can still ask for the scene.
   */
  flatReason: FlatReason | null
  /** The context the check opened, for the scene to draw with. Opening one is slow. */
  context: WebGL2RenderingContext | null
}

export function checkDevice(): DeviceCheck {
  const device = navigator as Navigator & {
    connection?: { saveData?: boolean }
    /** Gigabytes, rounded down. Only some browsers report it. */
    deviceMemory?: number
  }
  if (device.connection?.saveData) return flat('data-saver')
  if (device.deviceMemory !== undefined && device.deviceMemory <= LOW_MEMORY_GB) return flat('low-memory')
  const context = openContext(true)
  return context ? { flatReason: null, context } : flat('software-rendering')
}

/** Still needs WebGL 2 for the visitor to be offered the scene at all. */
function flat(reason: FlatReason): DeviceCheck {
  const context = openContext(false)
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return { flatReason: context ? reason : 'no-webgl2', context: null }
}

/** `hardware` refuses a context the browser would have to draw on the processor. */
function openContext(hardware: boolean): WebGL2RenderingContext | null {
  return document.createElement('canvas').getContext('webgl2', {
    // What three.js asks for, since it takes this context over.
    alpha: true,
    depth: true,
    stencil: false,
    antialias: true,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: hardware,
  })
}

/** PRD 00: below this over the first two seconds, quality drops. */
const MIN_FPS = 35
const WINDOW_MS = 2000
/** A longer gap is a pause or a hidden tab, not a slow frame. */
const MAX_GAP_MS = 500

/** Judges one stretch of running frames, then stays quiet until reset. */
export class FrameMonitor {
  private last = 0
  private elapsed = 0
  private frames = 0
  private active = false

  reset(): void {
    this.active = true
    this.last = 0
    this.elapsed = 0
    this.frames = 0
  }

  /** True once, if the window has just ended and was too slow. */
  isTooSlow(time: number): boolean {
    if (!this.active) return false
    const gap = this.last === 0 ? 0 : time - this.last
    this.last = time
    if (gap <= 0 || gap > MAX_GAP_MS) return false
    this.elapsed += gap
    this.frames += 1
    if (this.elapsed < WINDOW_MS) return false
    this.active = false
    return (this.frames * 1000) / this.elapsed < MIN_FPS
  }
}

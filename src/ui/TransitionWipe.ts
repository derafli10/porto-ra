import { element } from './dom'

export type WipeKind = 'scan' | 'fade'

const SCAN_MS = 180
const FADE_MS = 180
const REDUCED_FADE_MS = 200

/**
 * Covers the swap between the 3D scene and the profile. One pass, no flashing. Starting
 * a new transition first settles the one in progress, so quick toggles stay in order.
 */
export class TransitionWipe {
  private readonly panel = element('div', 'wipe')
  private animations: Animation[] = []
  private settle: (() => void) | null = null
  private run = 0

  constructor(container: HTMLElement) {
    this.panel.hidden = true
    this.panel.dataset.theme = 'evil'
    this.panel.setAttribute('aria-hidden', 'true')
    container.append(this.panel)
  }

  /** A solid bar sweeps down over the page, `swap` runs behind it, and it moves on. */
  scan(swap: () => void, done: () => void): void {
    const run = this.begin(() => {
      swap()
      done()
    })
    const half: KeyframeAnimationOptions = { duration: SCAN_MS / 2, easing: 'linear', fill: 'both' }
    this.panel.hidden = false
    const cover = this.panel.animate(
      { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] },
      half,
    )
    this.animations = [cover]
    cover.onfinish = () => {
      if (run !== this.run) return
      swap()
      this.settle = done
      const reveal = this.panel.animate(
        { clipPath: ['inset(0 0 0 0)', 'inset(100% 0 0 0)'] },
        half,
      )
      this.animations.push(reveal)
      reveal.onfinish = () => this.finish(run)
    }
  }

  fade(target: HTMLElement, from: 0 | 1, reducedMotion: boolean, done: () => void): void {
    const run = this.begin(done)
    const animation = target.animate(
      { opacity: [from, 1 - from] },
      { duration: reducedMotion ? REDUCED_FADE_MS : FADE_MS, easing: 'linear', fill: 'both' },
    )
    this.animations = [animation]
    animation.onfinish = () => this.finish(run)
  }

  dispose(): void {
    this.run += 1
    this.clear()
    this.settle = null
    this.panel.remove()
  }

  private begin(settle: () => void): number {
    const previous = this.settle
    this.settle = null
    this.clear()
    previous?.()
    this.settle = settle
    this.run += 1
    return this.run
  }

  private finish(run: number): void {
    if (run !== this.run) return
    const settle = this.settle
    this.settle = null
    // Settle first: dropping a finished fade would show its target for a frame.
    settle?.()
    this.clear()
  }

  private clear(): void {
    for (const animation of this.animations) animation.cancel()
    this.animations = []
    this.panel.hidden = true
  }
}

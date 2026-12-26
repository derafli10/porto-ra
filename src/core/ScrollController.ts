import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import type { EventBus } from './EventBus'

gsap.registerPlugin(ScrollTrigger)

/**
 * Turns page scroll into `scroll:progress`. GSAP's ticker drives Lenis, and Lenis
 * notifies ScrollTrigger, so everything advances on one clock. Lenis drops its own
 * smoothing under prefers-reduced-motion.
 */
export class ScrollController {
  private readonly bus: EventBus
  private readonly track: HTMLElement
  private readonly lenis: Lenis
  private readonly trigger: ScrollTrigger
  private trackHeight: number
  private lastProgress = -1

  constructor(track: HTMLElement, bus: EventBus) {
    this.bus = bus
    this.track = track
    track.hidden = false
    this.trackHeight = track.offsetHeight

    this.lenis = new Lenis()
    this.lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(this.tick)
    gsap.ticker.lagSmoothing(0)

    this.trigger = ScrollTrigger.create({
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: this.publish,
      onRefresh: this.publish,
    })
    window.addEventListener('resize', this.handleResize)
    this.publish()
  }

  get progress(): number {
    return this.trigger.progress
  }

  scrollTo(progress: number, immediate = false): void {
    const { start, end } = this.trigger
    this.lenis.scrollTo(start + (end - start) * progress, { immediate, force: true })
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleResize)
    this.trigger.kill()
    gsap.ticker.remove(this.tick)
    gsap.ticker.lagSmoothing(500, 33)
    this.lenis.destroy()
  }

  private readonly tick = (time: number): void => {
    this.lenis.raf(time * 1000)
  }

  private readonly publish = (): void => {
    const progress = this.trigger?.progress ?? 0
    if (progress === this.lastProgress) return
    this.lastProgress = progress
    this.bus.emit('scroll:progress', { progress })
  }

  /**
   * The track is sized in vh, so a new viewport height would leave the same pixel
   * offset at a different progress. Hold the visitor's place instead. Mobile
   * toolbars do not change vh, so they never interrupt a scroll.
   */
  private readonly handleResize = (): void => {
    const height = this.track.offsetHeight
    if (height === this.trackHeight) return
    this.trackHeight = height
    const progress = Math.max(0, this.lastProgress)
    this.lenis.resize()
    ScrollTrigger.refresh()
    this.scrollTo(progress, true)
  }
}

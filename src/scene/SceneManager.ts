import {
  ACESFilmicToneMapping,
  Color,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { isProfileState } from '../core/AppStateMachine'
import type { EventBus } from '../core/EventBus'
import { CameraRig } from './CameraRig'
import { validateSceneContracts } from './contracts'
import { disposeObject } from './dispose'
import { createGreybox } from './greybox'
import { createLightRig } from './lighting'
import type { LightRig } from './lighting'

const BACKGROUND = 0x0e0f11
const MAX_DPR_DESKTOP = 2
const MAX_DPR_MOBILE = 1.5

type PauseReason = 'hidden' | 'profile' | 'context-lost'

/** Owns the renderer, the scene graph and the render loop. */
export class SceneManager {
  readonly scene = new Scene()
  readonly rig = new CameraRig()
  readonly lights: LightRig
  readonly renderer: WebGLRenderer

  private readonly bus: EventBus
  private readonly unsubscribe: () => void
  private readonly pauseReasons = new Set<PauseReason>()
  private frameId = 0
  private started = false
  private disposed = false

  /** Returns null, after emitting `scene:unavailable`, when WebGL cannot start. */
  static create(container: HTMLElement, bus: EventBus): SceneManager | null {
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch (error) {
      bus.emit('scene:unavailable', {
        reason: error instanceof Error ? error.message : String(error),
      })
      return null
    }
    return new SceneManager(renderer, container, bus)
  }

  private constructor(renderer: WebGLRenderer, container: HTMLElement, bus: EventBus) {
    this.renderer = renderer
    this.bus = bus

    renderer.toneMapping = ACESFilmicToneMapping
    renderer.outputColorSpace = SRGBColorSpace

    const canvas = renderer.domElement
    canvas.className = 'scene-canvas'
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', '3D view of an engineering workspace')
    container.append(canvas)

    this.lights = createLightRig(BACKGROUND)
    this.scene.background = new Color(BACKGROUND)
    this.scene.fog = this.lights.fog
    this.scene.add(this.rig.pivot, this.lights.group, createGreybox())
    validateSceneContracts(this.scene)

    this.unsubscribe = bus.on('state:change', ({ to }) => {
      this.setPaused('profile', isProfileState(to))
    })
    document.addEventListener('visibilitychange', this.handleVisibility)
    window.addEventListener('resize', this.handleResize)
    canvas.addEventListener('webglcontextlost', this.handleContextLost)
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored)

    this.handleVisibility()
    this.handleResize()
  }

  get isRunning(): boolean {
    return this.frameId !== 0
  }

  start(): void {
    if (this.started || this.disposed) return
    this.started = true
    this.render()
    this.updateLoop()
    this.bus.emit('scene:ready')
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.updateLoop()

    this.unsubscribe()
    document.removeEventListener('visibilitychange', this.handleVisibility)
    window.removeEventListener('resize', this.handleResize)
    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored)

    disposeObject(this.scene)
    this.scene.clear()
    this.renderer.dispose()
    // Browsers cap live contexts, so release this one now instead of at GC.
    this.renderer.forceContextLoss()
    canvas.remove()
  }

  private setPaused(reason: PauseReason, paused: boolean): void {
    if (paused) this.pauseReasons.add(reason)
    else this.pauseReasons.delete(reason)
    this.updateLoop()
  }

  private updateLoop(): void {
    const shouldRun = this.started && !this.disposed && this.pauseReasons.size === 0
    if (shouldRun && this.frameId === 0) {
      this.frameId = requestAnimationFrame(this.tick)
    } else if (!shouldRun && this.frameId !== 0) {
      cancelAnimationFrame(this.frameId)
      this.frameId = 0
    }
  }

  private render(): void {
    this.renderer.render(this.scene, this.rig.camera)
  }

  private readonly tick = (): void => {
    this.frameId = requestAnimationFrame(this.tick)
    this.render()
  }

  private readonly handleVisibility = (): void => {
    this.setPaused('hidden', document.hidden)
  }

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault()
    this.setPaused('context-lost', true)
  }

  private readonly handleContextRestored = (): void => {
    this.setPaused('context-lost', false)
  }

  private readonly handleResize = (): void => {
    const width = Math.max(1, window.innerWidth)
    const height = Math.max(1, window.innerHeight)
    const isMobile = window.matchMedia('(pointer: coarse)').matches
    const maxDpr = isMobile ? MAX_DPR_MOBILE : MAX_DPR_DESKTOP

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr))
    this.renderer.setSize(width, height, false)
    this.rig.setAspect(width / height)
    // Resizing clears the canvas; redraw now so it never flashes empty.
    if (this.started) this.render()
  }
}

import models from 'virtual:models'
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  Mesh,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector2,
  WebGLRenderer,
} from 'three'
import type { Group, Material, Object3D } from 'three'
import { isProfileState } from '../core/AppStateMachine'
import type { EventBus } from '../core/EventBus'
import { FrameMonitor } from '../core/Quality'
import type { QualityTier } from '../core/Quality'
import { yieldToMain } from '../core/yieldToMain'
import { i18n } from '../i18n/I18nManager'
import type { AssetLoader } from './AssetLoader'
import { samplePose } from './cameraKeyframes'
import { CameraRig } from './CameraRig'
import { MESH, validateSceneContracts } from './contracts'
import { disposeObject } from './dispose'
import { measureScreen } from './frustumHandoff'
import type { ScreenTarget } from './frustumHandoff'
import { createGreybox } from './greybox'
import { HotspotProjector } from './HotspotProjector'
import { createLightRig } from './lighting'
import type { LightRig } from './lighting'
import { LiveProps } from './LiveProps'
import { checkReplacement, normalizeScreens, removeLightsAndCameras } from './modelContract'

const BACKGROUND = 0x0e0f11
const MAX_DPR_DESKTOP = 2
const MAX_DPR_MOBILE = 1.5
const MAX_DPR_LOW = 1
/** Preparing is only an optimisation, so a driver that never reports back cannot hold the page. */
const PREPARE_LIMIT_MS = 4000

type PauseReason = 'hidden' | 'profile' | 'context-lost'

/** Owns the renderer, the scene graph and the render loop. */
export class SceneManager {
  readonly scene = new Scene()
  readonly rig = new CameraRig()
  readonly lights: LightRig
  readonly renderer: WebGLRenderer
  readonly live: LiveProps

  private readonly bus: EventBus
  private readonly unsubscribers: ReadonlyArray<() => void>
  private readonly hotspots: HotspotProjector
  private readonly frames = new FrameMonitor()
  private screen: ScreenTarget
  private assets: AssetLoader | null = null
  private tier: QualityTier = 'high'
  private readonly resizeObserver: ResizeObserver
  private readonly pauseReasons = new Set<PauseReason>()
  private readonly size = new Vector2()
  private progress = 0
  private reducedMotion = false
  private freeCamera = false
  private resizePending = false
  private frameId = 0
  private started = false
  private disposed = false

  /**
   * Returns null, after emitting `scene:unavailable`, when WebGL cannot start. An open
   * `context` is used instead of making another.
   */
  static create(
    container: HTMLElement,
    bus: EventBus,
    context: WebGL2RenderingContext | null = null,
  ): SceneManager | null {
    let renderer: WebGLRenderer
    try {
      const ready = context && !context.isContextLost() ? { context, canvas: context.canvas } : {}
      renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance', ...ready })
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
    i18n.bindAttribute(canvas, 'aria-label', () => i18n.t('hud.scene'))
    container.append(canvas)

    this.lights = createLightRig(BACKGROUND)
    this.scene.background = new Color(BACKGROUND)
    this.scene.fog = this.lights.fog
    // `render` updates the matrices itself, because the hotspots need them first.
    this.scene.matrixWorldAutoUpdate = false
    this.scene.add(this.rig.pivot, this.lights.group, createGreybox())
    this.scene.updateMatrixWorld(true)
    validateSceneContracts(this.scene)
    this.screen = this.measureMonitor()
    this.live = new LiveProps(this.scene, renderer, this.lights)
    this.hotspots = new HotspotProjector(this.scene, bus)

    this.unsubscribers = [
      bus.on('state:change', ({ to }) => {
        this.setPaused('profile', isProfileState(to))
        // The loop stops here, so nothing else would clear a card left on screen.
        if (isProfileState(to)) this.hotspots.hideAll()
      }),
      bus.on('scroll:progress', ({ progress }) => {
        this.progress = progress
        this.followScroll()
      }),
      bus.on('lang:change', () => this.live.relabel()),
      bus.on('motion:change', ({ reduced }) => {
        this.reducedMotion = reduced
        this.followScroll()
      }),
    ]
    document.addEventListener('visibilitychange', this.handleVisibility)
    // The observer catches the page scrollbar; the event catches a change of display.
    this.resizeObserver = new ResizeObserver(this.handleResize)
    this.resizeObserver.observe(canvas)
    window.addEventListener('resize', this.handleResize)
    canvas.addEventListener('webglcontextlost', this.handleContextLost)
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored)

    this.handleVisibility()
    this.handleResize()
  }

  get isRunning(): boolean {
    return this.frameId !== 0
  }

  /** Detaches the camera from scroll so the debug panel can place it by hand. */
  setFreeCamera(free: boolean): void {
    this.freeCamera = free
    this.followScroll()
  }

  get quality(): QualityTier {
    return this.tier
  }

  /** Watches the next two seconds of frames and lowers quality if they are slow. */
  checkFrameRate(): void {
    if (this.tier === 'high') this.frames.reset()
  }

  setQuality(tier: QualityTier): void {
    this.tier = tier
    this.live.lowPower = tier === 'low'
    this.handleResize()
  }

  /**
   * Swaps greybox parts for the models in public/models as each one arrives. Resolves
   * when all are in or have failed; a failure leaves its greybox part in place.
   */
  async loadModels(): Promise<void> {
    const files = Object.entries(models).map(([name, info]) => ({ name, ...info }))
    if (files.length === 0) return
    const total = files.reduce((sum, { bytes }) => sum + bytes, 0)
    let loaded = 0
    const count = (bytes: number): void => {
      loaded += bytes
      if (!this.disposed) this.bus.emit('load:progress', { loaded, total })
    }
    count(0)

    const { AssetLoader } = await import('./AssetLoader')
    const assets = await AssetLoader.create(files, this.renderer)
    if (this.disposed) {
      assets.dispose()
      return
    }
    this.assets = assets
    await Promise.all([
      this.loadReflections(assets),
      ...files.map(async ({ name, bytes }) => {
        let received = 0
        try {
          const model = await assets.load(name, (piece) => {
            received += piece
            count(piece)
          })
          this.lights.baked.apply(model)
          // On screen already, so its shaders have to be ready before it appears.
          if (this.started) await this.prepare(model)
          if (this.disposed) disposeObject(model)
          else this.install(name, model)
        } catch (error) {
          if (this.disposed) return
          // A failed file must not leave the bar short of the end.
          count(bytes - received)
          if (import.meta.env.DEV) console.warn(`[models] ${name} failed, keeping the greybox:`, error)
        }
      }),
    ])
    assets.dispose()
    this.assets = null
    this.checkFrameRate()
  }

  /**
   * Compiles shaders and sends images to the GPU in small steps, so the first frame that
   * shows them does not freeze the page. The page stays usable meanwhile.
   */
  async prepare(target: Object3D = this.scene): Promise<void> {
    if (this.disposed) return
    if (target === this.scene && !this.started) {
      this.live.attach()
      await yieldToMain()
      if (this.disposed) return
    }
    const compiled = this.renderer.compileAsync(target, this.rig.camera, this.scene)
    await Promise.race([compiled, new Promise((resolve) => setTimeout(resolve, PREPARE_LIMIT_MS))])
    for (const texture of texturesIn(target)) {
      await yieldToMain()
      if (this.disposed) return
      this.renderer.initTexture(texture)
    }
    await this.waitForGpu()
  }

  /** The next question to the GPU would block the page until it has taken in the images. */
  private async waitForGpu(): Promise<void> {
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    const deadline = performance.now() + PREPARE_LIMIT_MS
    do {
      await new Promise((resolve) => setTimeout(resolve, 10))
      if (this.disposed || gl.isContextLost()) return
    } while (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < deadline)
    gl.deleteSync(fence)
  }

  start(): void {
    if (this.started || this.disposed) return
    this.started = true
    if (!this.live.attached) this.live.attach()
    this.render()
    this.updateLoop()
    this.bus.emit('scene:ready')
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.updateLoop()

    for (const unsubscribe of this.unsubscribers) unsubscribe()
    document.removeEventListener('visibilitychange', this.handleVisibility)
    this.resizeObserver.disconnect()
    window.removeEventListener('resize', this.handleResize)
    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored)

    this.assets?.dispose()
    this.live.dispose()
    this.scene.environment?.dispose()
    this.scene.environment = null
    disposeObject(this.scene)
    this.scene.clear()
    this.renderer.dispose()
    // Browsers cap live contexts, so release this one now instead of at GC.
    this.renderer.forceContextLoss()
    canvas.remove()
  }

  /** Without it metal is only darker, so a failure is no reason to stop. */
  private async loadReflections(assets: AssetLoader): Promise<void> {
    try {
      const environment = await assets.loadEnvironment()
      if (this.disposed) environment.dispose()
      else this.scene.environment = environment
    } catch (error) {
      if (import.meta.env.DEV && !this.disposed) console.warn('[models] No reflections:', error)
    }
  }

  /**
   * Each top-level object replaces the greybox part with the same name. One that would
   * break the camera, the screens or the hotspots is refused, and the greybox stays.
   */
  private install(file: string, model: Group): void {
    removeLightsAndCameras(model)
    model.updateMatrixWorld(true)
    const accepted: { incoming: Object3D; current: Object3D | undefined }[] = []
    for (const incoming of [...model.children]) {
      // An unnamed object replaces nothing; it only joins the room.
      const current = incoming.name ? this.scene.getObjectByName(incoming.name) : undefined
      const problems = current ? checkReplacement(current, incoming) : []
      if (problems.length === 0) {
        accepted.push({ incoming, current })
        continue
      }
      if (import.meta.env.DEV) {
        console.warn(`[models] ${file}: keeping the greybox "${incoming.name}". ${problems.join('. ')}.`)
      }
      disposeObject(incoming)
    }
    if (accepted.length === 0) return

    // Screens and lights let go of the old parts before those are freed.
    this.live.dispose()
    for (const { incoming, current } of accepted) {
      this.scene.attach(incoming)
      incoming.updateMatrixWorld(true)
      normalizeScreens(incoming)
      if (current) disposeObject(current)
    }
    this.scene.updateMatrixWorld(true)
    validateSceneContracts(this.scene)
    if (this.started) this.live.attach()
    this.screen = this.measureMonitor()
    this.followScroll()
  }

  private measureMonitor(): ScreenTarget {
    return measureScreen(
      this.scene.getObjectByName(MESH.monitorScreen),
      this.rig.pivot.position.z,
    )
  }

  private followScroll(): void {
    if (this.freeCamera) return
    const { rig } = this
    rig.setPose(samplePose(this.progress, rig.camera.aspect, this.screen, this.reducedMotion))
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

  private render(time = performance.now()): void {
    const { camera } = this.rig
    this.scene.updateMatrixWorld()
    this.live.update(time, camera, this.reducedMotion, this.progress)
    this.hotspots.update(camera, this.size.x, this.size.y, this.progress)
    this.renderer.render(this.scene, camera)
  }

  private readonly tick = (time: number): void => {
    this.frameId = requestAnimationFrame(this.tick)
    if (this.resizePending) this.handleResize()
    if (this.frames.isTooSlow(time)) this.setQuality('low')
    this.render(time)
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
    // Resizing redraws. Behind the profile that is wasted GPU work, so wait.
    this.resizePending = this.pauseReasons.has('profile')
    if (this.resizePending) return
    const { renderer } = this
    const width = Math.max(1, renderer.domElement.clientWidth)
    const height = Math.max(1, renderer.domElement.clientHeight)
    const isMobile = window.matchMedia('(pointer: coarse)').matches
    const usual = isMobile ? MAX_DPR_MOBILE : MAX_DPR_DESKTOP
    const maxDpr = this.tier === 'low' ? MAX_DPR_LOW : usual
    const pixelRatio = Math.min(window.devicePixelRatio, maxDpr)

    renderer.getSize(this.size)
    if (
      this.size.x === width &&
      this.size.y === height &&
      renderer.getPixelRatio() === pixelRatio
    ) {
      return
    }
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(width, height, false)
    this.size.set(width, height)
    this.rig.setAspect(width / height)
    this.followScroll()
    // Resizing clears the canvas; redraw now so it never flashes empty.
    if (this.started) this.render()
  }
}

/** Images the materials below `root` use. Canvas screens are drawn later and left out. */
function texturesIn(root: Object3D): Set<Texture> {
  const textures = new Set<Texture>()
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const materials = (Array.isArray(object.material) ? object.material : [object.material]) as Material[]
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture && !(value instanceof CanvasTexture)) textures.add(value)
      }
    }
  })
  return textures
}

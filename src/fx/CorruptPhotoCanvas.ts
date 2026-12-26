import fragmentSource from './glitch.frag?raw'
import vertexSource from './glitch.vert?raw'

/** Strength while the dark theme is simply on screen. */
export const RESTING_INTENSITY = 0.36

const FRAME_MS = 1000 / 30
const FRAME_SLACK_MS = 3
const MAX_DPR = 2
const BURST_MS = 420
const BURST_INTENSITY = 0.72
const BURST_EVERY_MS = 6500

const UNIFORMS = [
  'uCoverScale',
  'uCoverOffset',
  'uIntensity',
  'uTime',
  'uMouse',
  'uAspect',
  'uLineHeight',
  'uDark',
  'uSignal',
  'uLight',
] as const

interface Gl {
  context: WebGL2RenderingContext
  program: WebGLProgram
  texture: WebGLTexture
  vao: WebGLVertexArrayObject
  uniforms: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>
}

export interface CoverFit {
  scale: readonly [x: number, y: number]
  offset: readonly [x: number, y: number]
}

/**
 * The part of a photo that CSS `object-fit: cover` shows. `position` is object-position
 * as fractions from the top left; texture V runs upward, so its Y is flipped.
 */
export function coverFit(
  boxAspect: number,
  photoAspect: number,
  position: readonly [x: number, y: number],
): CoverFit {
  if (boxAspect > photoAspect) {
    const visible = photoAspect / boxAspect
    return { scale: [1, visible], offset: [0, (1 - visible) * (1 - position[1])] }
  }
  const visible = boxAspect / photoAspect
  return { scale: [visible, 1], offset: [(1 - visible) * position[0], 0] }
}

/**
 * Signal interference over the portrait. The real <img> stays underneath, and this
 * canvas only shows while there is something to draw, so the clean theme is the photo
 * itself. Plain WebGL: visitors who skip the 3D scene never download three.js.
 */
export class CorruptPhotoCanvas {
  readonly canvas = document.createElement('canvas')
  private readonly image: HTMLImageElement
  private readonly onSignal: (intensity: number) => void
  private readonly inView: IntersectionObserver
  private readonly sizes: ResizeObserver

  private gl: Gl | null = null
  private failed = false
  private disposed = false
  private active = false
  private visible = false
  private reducedMotion = false

  private intensity = 0
  private ramp: { from: number; to: number; start: number; duration: number } | null = null
  private frameId = 0
  private lastFrame = -Infinity
  private startedAt = 0
  private mouse = { x: 0.5, y: 0.5, strength: 0, target: 0 }

  /** The canvas is placed right after the image, which must fill the same box. */
  constructor(image: HTMLImageElement, onSignal: (intensity: number) => void) {
    this.image = image
    this.onSignal = onSignal
    this.canvas.className = 'portrait__canvas'
    this.canvas.setAttribute('aria-hidden', 'true')
    this.canvas.hidden = true
    image.after(this.canvas)

    this.inView = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
      this.updateLoop()
    })
    this.inView.observe(image)
    this.sizes = new ResizeObserver(() => {
      if (this.reducedMotion) this.updateLoop()
    })
    this.sizes.observe(image)
    image.addEventListener('load', this.handleLoad)
    image.parentElement?.addEventListener('pointermove', this.handlePointer)
    image.parentElement?.addEventListener('pointerleave', this.handleLeave)
    document.addEventListener('visibilitychange', this.updateLoop)
  }

  /** False when off screen or unsupported, so nobody waits for an unseen effect. */
  get isShowing(): boolean {
    return this.active && this.visible && !this.failed
  }

  get isRunning(): boolean {
    return this.frameId !== 0
  }

  /** On while the profile is open. */
  setActive(active: boolean): void {
    this.active = active
    this.updateLoop()
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced
    this.updateLoop()
  }

  setIntensity(value: number): void {
    this.ramp = null
    this.intensity = value
    this.updateLoop()
  }

  rampTo(value: number, duration: number): void {
    if (this.reducedMotion || !this.isShowing) {
      this.setIntensity(value)
      return
    }
    this.ramp = { from: this.intensity, to: value, start: performance.now(), duration }
    this.updateLoop()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.updateLoop()
    this.inView.disconnect()
    this.sizes.disconnect()
    this.image.removeEventListener('load', this.handleLoad)
    this.image.parentElement?.removeEventListener('pointermove', this.handlePointer)
    this.image.parentElement?.removeEventListener('pointerleave', this.handleLeave)
    document.removeEventListener('visibilitychange', this.updateLoop)
    this.canvas.removeEventListener('webglcontextlost', this.handleLost)
    if (this.gl) {
      const { context, program, texture, vao } = this.gl
      context.deleteTexture(texture)
      context.deleteVertexArray(vao)
      context.deleteProgram(program)
      // Browsers cap live contexts, so release this one now instead of at GC.
      context.getExtension('WEBGL_lose_context')?.loseContext()
      this.gl = null
    }
    this.canvas.remove()
  }

  private readonly updateLoop = (): void => {
    const wanted = !this.disposed && this.isShowing && !document.hidden && this.hasWork()
    if (wanted && this.reducedMotion) {
      this.stop()
      this.draw(0)
    } else if (wanted && this.frameId === 0) {
      this.frameId = requestAnimationFrame(this.tick)
    } else if (!wanted) this.stop()
    if (!this.hasWork()) this.canvas.hidden = true
  }

  private hasWork(): boolean {
    return this.intensity > 0 || this.ramp !== null
  }

  private stop(): void {
    if (this.frameId !== 0) cancelAnimationFrame(this.frameId)
    this.frameId = 0
  }

  private readonly tick = (now: number): void => {
    this.frameId = requestAnimationFrame(this.tick)
    if (now - this.lastFrame < FRAME_MS - FRAME_SLACK_MS) return
    this.lastFrame = now
    if (this.ramp) {
      const { from, to, start, duration } = this.ramp
      const t = duration > 0 ? Math.min(Math.max((now - start) / duration, 0), 1) : 1
      this.intensity = from + (to - from) * t * (2 - t)
      if (t === 1) {
        this.ramp = null
        this.intensity = to
      }
    }
    this.mouse.strength += (this.mouse.target - this.mouse.strength) * 0.15
    if (!this.hasWork()) {
      this.updateLoop()
      this.onSignal(0)
      return
    }
    this.draw(now)
  }

  private draw(now: number): void {
    if (!this.image.complete || this.image.naturalWidth === 0) return
    const gl = this.gl ?? this.createGl()
    if (!gl) return
    if (this.startedAt === 0) this.startedAt = now
    const { context, uniforms } = gl

    const ratio = Math.min(window.devicePixelRatio, MAX_DPR)
    const width = Math.max(1, Math.round(this.image.clientWidth * ratio))
    const height = Math.max(1, Math.round(this.image.clientHeight * ratio))
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
      context.viewport(0, 0, width, height)
    }
    const fit = coverFit(
      width / height,
      this.image.naturalWidth / this.image.naturalHeight,
      this.objectPosition(),
    )
    const shown = this.withBurst(now)
    context.uniform2f(uniforms.uCoverScale, ...fit.scale)
    context.uniform2f(uniforms.uCoverOffset, ...fit.offset)
    context.uniform1f(uniforms.uIntensity, shown)
    context.uniform1f(uniforms.uTime, (now - this.startedAt) / 1000)
    context.uniform3f(uniforms.uMouse, this.mouse.x, this.mouse.y, this.reducedMotion ? 0 : this.mouse.strength)
    context.uniform1f(uniforms.uAspect, width / height)
    context.uniform1f(uniforms.uLineHeight, 3 * ratio)
    context.drawArrays(context.TRIANGLES, 0, 3)
    this.canvas.hidden = false
    this.onSignal(shown)
  }

  /** A short surge every few seconds, only at rest. Rises and falls once, no flicker. */
  private withBurst(now: number): number {
    if (this.reducedMotion || this.ramp || this.intensity !== RESTING_INTENSITY) return this.intensity
    const phase = (now - this.startedAt) % BURST_EVERY_MS
    if (phase > BURST_MS || now - this.startedAt < BURST_EVERY_MS) return this.intensity
    const surge = Math.sin((phase / BURST_MS) * Math.PI)
    return this.intensity + (BURST_INTENSITY - this.intensity) * surge
  }

  /** Read from CSS, so the stylesheet alone decides the crop. */
  private objectPosition(): [number, number] {
    const [x, y] = getComputedStyle(this.image).objectPosition.split(' ').map(parseFloat)
    return [(x || 0) / 100, (y || 0) / 100]
  }

  private createGl(): Gl | null {
    if (this.failed) return null
    const context = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    })
    const program = context && this.link(context)
    if (!context || !program) {
      this.fail()
      return null
    }
    this.canvas.addEventListener('webglcontextlost', this.handleLost)
    const vao = context.createVertexArray()
    const texture = context.createTexture()
    const uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, context.getUniformLocation(program, name)]),
    ) as Gl['uniforms']
    this.gl = { context, program, texture, vao, uniforms }
    context.useProgram(program)
    context.bindVertexArray(vao)
    this.upload()
    const style = getComputedStyle(this.image)
    context.uniform3f(uniforms.uDark, ...readColor(style, '--portrait-dark'))
    context.uniform3f(uniforms.uSignal, ...readColor(style, '--portrait-signal'))
    context.uniform3f(uniforms.uLight, ...readColor(style, '--portrait-light'))
    return this.gl
  }

  private upload(): void {
    if (!this.gl) return
    const { context, texture } = this.gl
    context.bindTexture(context.TEXTURE_2D, texture)
    context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL, true)
    context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, this.image)
    context.generateMipmap(context.TEXTURE_2D)
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR)
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR)
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE)
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE)
  }

  private link(context: WebGL2RenderingContext): WebGLProgram | null {
    const program = context.createProgram()
    for (const [type, source] of [
      [context.VERTEX_SHADER, vertexSource],
      [context.FRAGMENT_SHADER, fragmentSource],
    ] as const) {
      const shader = context.createShader(type)
      if (!shader) return null
      context.shaderSource(shader, source.trim())
      context.compileShader(shader)
      if (import.meta.env.DEV && !context.getShaderParameter(shader, context.COMPILE_STATUS)) {
        console.warn(`[portrait] ${context.getShaderInfoLog(shader) ?? 'Shader failed to compile'}`)
      }
      context.attachShader(program, shader)
      // Freed along with the program.
      context.deleteShader(shader)
    }
    context.linkProgram(program)
    if (context.getProgramParameter(program, context.LINK_STATUS)) return program
    context.deleteProgram(program)
    return null
  }

  /** Falls back to the plain photo, which the dark theme then styles with CSS. */
  private fail(): void {
    this.failed = true
    this.canvas.hidden = true
    this.image.dataset.fallback = 'true'
    this.updateLoop()
  }

  private readonly handleLost = (event: Event): void => {
    event.preventDefault()
    if (!this.disposed) this.fail()
  }

  private readonly handleLoad = (): void => {
    this.upload()
    this.updateLoop()
  }

  private readonly handlePointer = (event: PointerEvent): void => {
    if (this.frameId === 0) return
    const box = this.image.getBoundingClientRect()
    this.mouse.x = (event.clientX - box.left) / box.width
    this.mouse.y = 1 - (event.clientY - box.top) / box.height
    this.mouse.target = 1
  }

  private readonly handleLeave = (): void => {
    this.mouse.target = 0
  }
}

/** Reads a `#rrggbb` token as 0 to 1 channels. */
function readColor(style: CSSStyleDeclaration, token: string): [number, number, number] {
  const hex = /^#([\da-f]{6})$/i.exec(style.getPropertyValue(token).trim())?.[1]
  if (!hex) {
    if (import.meta.env.DEV) console.warn(`[portrait] ${token} must be a #rrggbb colour`)
    return [1, 1, 1]
  }
  const value = parseInt(hex, 16)
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

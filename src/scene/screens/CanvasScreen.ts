import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three'
import type { Material, Mesh } from 'three'

export interface ScreenFrame {
  /** Milliseconds on the performance clock. */
  time: number
  reducedMotion: boolean
  /** Scroll progress, 0 to 1. */
  progress: number
  /** Viewport width over height. */
  aspect: number
  lowPower: boolean
}

export interface ScreenOptions {
  /** Drawing units, independent of the backing resolution. */
  width: number
  height: number
  /** Backing pixels per drawing unit. */
  scale: number
  anisotropy: number
}

/**
 * A 2D canvas shown on a mesh. Unlit and not tone mapped, so a colour on the canvas is
 * the same colour in the page, which the K8 handoff to HTML depends on.
 */
export abstract class CanvasScreen {
  readonly mesh: Mesh
  /** Uploads to the GPU so far, for the debug panel. */
  redraws = 0

  protected readonly ctx: CanvasRenderingContext2D
  protected readonly width: number
  protected readonly height: number
  protected readonly scale: number
  protected readonly fontMono: string
  protected disposed = false

  private readonly canvas = document.createElement('canvas')
  private readonly texture: CanvasTexture
  private readonly material: MeshBasicMaterial
  private stale = true

  protected constructor(mesh: Mesh, { width, height, scale, anisotropy }: ScreenOptions) {
    this.mesh = mesh
    this.width = width
    this.height = height
    this.scale = scale
    this.canvas.width = Math.round(width * scale)
    this.canvas.height = Math.round(height * scale)
    const ctx = this.canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error(`No 2D context for ${mesh.name}`)
    this.ctx = ctx

    const token = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim()
    this.fontMono = token || 'monospace'

    this.texture = new CanvasTexture(this.canvas)
    this.texture.colorSpace = SRGBColorSpace
    this.texture.anisotropy = anisotropy
    this.material = new MeshBasicMaterial({ map: this.texture, toneMapped: false, fog: false })
    const previous = mesh.material as Material
    mesh.material = this.material
    previous.dispose()

    // Text drawn before the font arrives would keep the fallback, so draw again.
    void Promise.all([
      document.fonts.load(this.font(16)),
      document.fonts.load(this.font(16, 600)),
    ]).then(
      () => {
        if (!this.disposed) this.invalidate()
      },
      () => {
        if (import.meta.env.DEV) console.warn(`[${mesh.name}] Font failed to load, using fallback`)
      },
    )
  }

  /** Redraws only when the subclass has something new to show. */
  update(frame: ScreenFrame): void {
    if (this.disposed || (!this.shouldDraw(frame) && !this.stale)) return
    this.stale = false
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    this.draw(frame)
    this.texture.needsUpdate = true
    this.redraws += 1
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.texture.dispose()
    this.material.dispose()
    this.canvas.width = 0
    this.canvas.height = 0
  }

  /** Forces a redraw on the next visible frame. */
  invalidate(): void {
    this.stale = true
  }

  protected readonly font = (size: number, weight: 400 | 600 = 400): string =>
    `${weight} ${size}px ${this.fontMono}`

  protected abstract shouldDraw(frame: ScreenFrame): boolean
  protected abstract draw(frame: ScreenFrame): void
}

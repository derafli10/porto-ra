import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { i18n } from '../../i18n/I18nManager'
import type { TextKey } from '../../i18n/I18nManager'
import { CanvasScreen } from './CanvasScreen'
import type { ScreenFrame } from './CanvasScreen'
import { drawConsole, drawFaults, drawTear, hackStep } from './HackSequence'
import type { HackStep } from './HackSequence'

const WIDTH = 1920
const HEIGHT = 1080

/** Crimson is left out on purpose: HackSequence owns it. */
const COLOR = {
  desktop: '#0F1113',
  trace: '#1A1E21',
  panel: '#15181B',
  bar: '#1C2024',
  line: '#343A40',
  text: '#DADDD9',
  muted: '#8C9490',
  signal: '#D6973A',
} as const

const TERMINAL = { x: 320, y: 72, w: 980, h: 856 }
const CLOCK = { x: 1340, y: 72, w: 508, h: 236 }
const SYSTEM = { x: 1340, y: 340, w: 508, h: 300 }
const BOARD = { x: 1340, y: 672, w: 508, h: 256 }
const TASKBAR = { x: 560, y: 968, w: 800, h: 84 }
const TITLE_BAR = 56

/** File names stay as they are; `key` marks what gets translated. */
const ICONS: readonly { key?: TextKey; name?: string; glyph: (ctx: Ctx, x: number, y: number) => void }[] = [
  { key: 'os.projects', glyph: drawFolder },
  { key: 'os.terminal', glyph: drawPrompt },
  { name: 'KiCad_PCB', glyph: drawChip },
  { name: 'Homelab_SSH', glyph: drawRack },
]

const BOOT_LOG: readonly { status?: string; key?: TextKey; text?: string }[] = [
  { text: '$ picocom -b 115200 /dev/ttyACM0' },
  { key: 'os.ready' },
  {},
  { status: 'boot', key: 'os.boot' },
  { status: 'ok', key: 'os.clock' },
  { status: 'ok', key: 'os.i2c' },
  { status: 'ok', key: 'os.adc' },
  { status: 'ok', text: 'uart2: 115200 8N1' },
  {},
]
const LOG_LINES = 4

/** Where the pointer rests, in drawing units, and how long each leg takes. */
const POINTER_STOPS = [
  [1080, 620],
  [1240, 100],
  [820, 1010],
  [176, 330],
] as const
const POINTER_LEG_MS = 7000
const POINTER_MOVE_MS = 1400
const POINTER_SIZE = 40

/** Large changes stay under 3 a second however fast the visitor scrubs. */
const MAJOR_CHANGE_MS = 350
const CONSOLE_LINE_MS = 33

type Box = Readonly<{ x: number; y: number; w: number; h: number }>
type Ctx = CanvasRenderingContext2D

const pad = (value: number): string => String(value).padStart(2, '0')

/**
 * The virtual OS. Text is large because the monitor is only about a third of its
 * native width in the K0 frame. Everything static is drawn once into a base layer;
 * the pointer is its own small mesh, so moving it never re-uploads this texture.
 */
export class DesktopCanvas extends CanvasScreen {
  private readonly base = document.createElement('canvas')
  private readonly baseCtx: Ctx
  private readonly pointer: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly unit: number
  private lastSecond = -1
  private shown: HackStep = { phase: 'none', index: 0 }
  private shownAt = -Infinity
  private shownAspect = 0

  constructor(mesh: Mesh, scale: number, anisotropy: number) {
    super(mesh, { width: WIDTH, height: HEIGHT, scale, anisotropy })
    this.base.width = Math.round(WIDTH * scale)
    this.base.height = Math.round(HEIGHT * scale)
    const ctx = this.base.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('No 2D context for the desktop base layer')
    this.baseCtx = ctx
    this.drawBase()

    mesh.geometry.computeBoundingBox()
    const bounds = mesh.geometry.boundingBox
    this.unit = (bounds ? bounds.max.x - bounds.min.x : 0.6) / WIDTH
    this.pointer = createPointer(this.unit * POINTER_SIZE, anisotropy)
    mesh.add(this.pointer)
  }

  override update(frame: ScreenFrame): void {
    super.update(frame)
    if (this.disposed) return
    this.pointer.visible = this.shown.phase === 'none'
    if (this.pointer.visible) this.movePointer(frame)
  }

  override dispose(): void {
    if (this.disposed) return
    super.dispose()
    this.base.width = 0
    this.base.height = 0
    this.pointer.material.map?.dispose()
    this.pointer.material.dispose()
    this.pointer.geometry.dispose()
    this.pointer.removeFromParent()
  }

  override invalidate(): void {
    super.invalidate()
    this.drawBase()
  }

  protected shouldDraw({ time, progress, aspect, reducedMotion }: ScreenFrame): boolean {
    const { phase, index } = hackStep(progress, reducedMotion)
    if (phase === this.shown.phase && index === this.shown.index) {
      if (phase === 'console') return aspect !== this.shownAspect
      return phase === 'none' && Math.floor(Date.now() / 1000) !== this.lastSecond
    }
    const typing = phase === 'console' && this.shown.phase === 'console'
    return time - this.shownAt >= (typing ? CONSOLE_LINE_MS : MAJOR_CHANGE_MS)
  }

  protected draw({ time, progress, aspect, reducedMotion }: ScreenFrame): void {
    const step = hackStep(progress, reducedMotion)
    if (step.phase !== this.shown.phase || step.index !== this.shown.index) this.shownAt = time
    this.shown = step
    this.shownAspect = aspect
    if (step.phase === 'console') {
      drawConsole(this.ctx, step.index, aspect, this.font)
      return
    }
    this.drawDesktop(reducedMotion)
    if (step.phase === 'tear') drawTear(this.ctx, step.index, this.scale, this.font)
    if (step.phase === 'faults') drawFaults(this.ctx, step.index, this.font)
  }

  private drawDesktop(reducedMotion: boolean): void {
    this.lastSecond = Math.floor(Date.now() / 1000)
    this.ctx.drawImage(this.base, 0, 0, WIDTH, HEIGHT)
    this.drawClock()
    this.drawLog(reducedMotion)
  }

  private drawClock(): void {
    const { ctx } = this
    const now = new Date()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = COLOR.text
    ctx.font = this.font(86, 600)
    const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    ctx.fillText(time, CLOCK.x + 36, CLOCK.y + 122)
    ctx.fillStyle = COLOR.muted
    ctx.font = this.font(34)
    const date = now.toLocaleDateString(i18n.locale, {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    ctx.fillText(date, CLOCK.x + 38, CLOCK.y + 184)
  }

  /** Serial output from the unit on the bench, one line a second. */
  private drawLog(reducedMotion: boolean): void {
    const { ctx } = this
    const x = TERMINAL.x + 36
    let y = TERMINAL.y + TITLE_BAR + 58 + BOOT_LOG.length * 54
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = this.font(34)

    const count = reducedMotion ? 1 : LOG_LINES
    for (let age = count - 1; age >= 0; age -= 1) {
      const at = new Date((this.lastSecond - age) * 1000)
      const stamp = `${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}`
      ctx.fillStyle = COLOR.muted
      ctx.fillText(reducedMotion ? i18n.t('os.live') : stamp, x, y)
      ctx.fillStyle = COLOR.text
      ctx.fillText('hr 74  24.6 C  412 ppm', x + 196, y)
      y += 54
    }
  }

  private movePointer({ time, reducedMotion }: ScreenFrame): void {
    const leg = reducedMotion ? 0 : Math.floor(time / POINTER_LEG_MS)
    const linear = reducedMotion ? 0 : Math.min((time % POINTER_LEG_MS) / POINTER_MOVE_MS, 1)
    const t = linear * linear * (3 - 2 * linear)
    const [fromX, fromY] = POINTER_STOPS[leg % POINTER_STOPS.length]
    const [toX, toY] = POINTER_STOPS[(leg + 1) % POINTER_STOPS.length]
    const x = fromX + (toX - fromX) * t
    const y = fromY + (toY - fromY) * t
    this.pointer.position.x = (x - WIDTH / 2) * this.unit
    this.pointer.position.y = (HEIGHT / 2 - y) * this.unit
  }

  private drawBase(): void {
    const ctx = this.baseCtx
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    ctx.fillStyle = COLOR.desktop
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    drawWallpaper(ctx)

    ctx.textBaseline = 'alphabetic'
    for (const [index, { key, name, glyph }] of ICONS.entries()) {
      const top = 84 + index * 208
      ctx.lineWidth = 4
      ctx.lineJoin = 'miter'
      ctx.strokeStyle = COLOR.text
      ctx.fillStyle = COLOR.text
      glyph(ctx, 160 - 44, top)
      ctx.textAlign = 'center'
      ctx.font = this.font(28)
      ctx.fillText(key ? i18n.t(key) : (name ?? ''), 160, top + 134)
    }

    this.drawWindow(ctx, TERMINAL, `${i18n.t('os.terminal')}: ttyACM0`, true)
    ctx.textAlign = 'left'
    ctx.font = this.font(34)
    for (const [index, { status, key, text }] of BOOT_LOG.entries()) {
      const y = TERMINAL.y + TITLE_BAR + 58 + index * 54
      if (status) {
        ctx.fillStyle = COLOR.signal
        ctx.fillText(status, TERMINAL.x + 36, y)
      }
      ctx.fillStyle = COLOR.text
      const line = key ? i18n.t(key) : (text ?? '')
      ctx.fillText(line, TERMINAL.x + 36 + (status ? 122 : 0), y)
    }

    drawPanel(ctx, CLOCK)
    this.drawSystem(ctx)
    this.drawWindow(ctx, BOARD, 'KiCad_PCB', false)
    drawBoard(ctx, BOARD)
    this.drawTaskbar(ctx)
  }

  private drawWindow(ctx: Ctx, box: Box, title: string, active: boolean): void {
    drawPanel(ctx, box)
    ctx.fillStyle = COLOR.bar
    ctx.fillRect(box.x + 1, box.y + 1, box.w - 2, TITLE_BAR)
    ctx.fillStyle = active ? COLOR.signal : COLOR.line
    ctx.fillRect(box.x, box.y, box.w, 4)
    ctx.fillStyle = active ? COLOR.text : COLOR.muted
    ctx.textAlign = 'left'
    ctx.font = this.font(28, active ? 600 : 400)
    ctx.fillText(title, box.x + 24, box.y + 40)
    // Minimise and close, drawn as plain strokes.
    const right = box.x + box.w - 28
    const middle = box.y + 31
    ctx.strokeStyle = COLOR.muted
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(right - 66, middle + 8)
    ctx.lineTo(right - 48, middle + 8)
    ctx.moveTo(right - 18, middle - 8)
    ctx.lineTo(right, middle + 10)
    ctx.moveTo(right, middle - 8)
    ctx.lineTo(right - 18, middle + 10)
    ctx.stroke()
  }

  private drawSystem(ctx: Ctx): void {
    drawPanel(ctx, SYSTEM)
    const left = SYSTEM.x + 36
    const right = SYSTEM.x + SYSTEM.w - 36
    ctx.font = this.font(30)
    for (const [index, [label, value, load]] of (
      [
        ['CPU', '12%', 0.12],
        [i18n.t('os.memory'), '38%', 0.38],
        [i18n.t('os.disk'), '54%', 0.54],
      ] as const
    ).entries()) {
      const y = SYSTEM.y + 62 + index * 86
      ctx.fillStyle = COLOR.muted
      ctx.textAlign = 'left'
      ctx.fillText(label, left, y)
      ctx.fillStyle = COLOR.text
      ctx.textAlign = 'right'
      ctx.fillText(value, right, y)
      ctx.fillStyle = COLOR.line
      ctx.fillRect(left, y + 20, right - left, 6)
      ctx.fillStyle = COLOR.text
      ctx.fillRect(left, y + 20, (right - left) * load, 6)
    }
  }

  private drawTaskbar(ctx: Ctx): void {
    drawPanel(ctx, TASKBAR)
    const middle = TASKBAR.y + TASKBAR.h / 2
    // Start mark: a chip outline with one filled quadrant.
    const mark = { x: TASKBAR.x + 26, y: middle - 20 }
    ctx.strokeStyle = COLOR.text
    ctx.lineWidth = 4
    ctx.strokeRect(mark.x, mark.y, 40, 40)
    ctx.fillStyle = COLOR.signal
    ctx.fillRect(mark.x + 20, mark.y + 4, 16, 16)
    ctx.fillStyle = COLOR.line
    ctx.fillRect(TASKBAR.x + 92, TASKBAR.y + 18, 2, TASKBAR.h - 36)

    ctx.font = this.font(28)
    ctx.textAlign = 'left'
    for (const [label, x, active] of [
      [i18n.t('os.terminal'), TASKBAR.x + 124, true],
      ['KiCad_PCB', TASKBAR.x + 326, false],
    ] as const) {
      ctx.fillStyle = active ? COLOR.text : COLOR.muted
      ctx.fillText(label, x, middle + 10)
      ctx.fillStyle = active ? COLOR.signal : COLOR.line
      ctx.fillRect(x, TASKBAR.y + TASKBAR.h - 8, ctx.measureText(label).width, 6)
    }
    ctx.fillStyle = COLOR.muted
    ctx.textAlign = 'right'
    ctx.fillText('ttyACM0', TASKBAR.x + TASKBAR.w - 28, middle + 10)
  }
}

function drawPanel(ctx: Ctx, { x, y, w, h }: Box): void {
  ctx.fillStyle = COLOR.panel
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = COLOR.line
  ctx.lineWidth = 2
  ctx.strokeRect(x, y, w, h)
}

/** Circuit traces: horizontal runs with one 45 degree jog, ending in vias. */
function drawWallpaper(ctx: Ctx): void {
  ctx.strokeStyle = COLOR.trace
  ctx.lineWidth = 4
  for (let index = 0; index < 22; index += 1) {
    const y = 30 + index * 50
    const start = (index * 397) % 560
    const jog = 620 + ((index * 283) % 820)
    const drop = index % 2 === 0 ? 25 : -25
    const end = 1500 + ((index * 173) % 380)
    ctx.beginPath()
    ctx.moveTo(start, y)
    ctx.lineTo(jog, y)
    ctx.lineTo(jog + Math.abs(drop), y + drop)
    ctx.lineTo(end, y + drop)
    ctx.stroke()
    for (const [x, viaY] of [
      [start - 9, y],
      [end + 9, y + drop],
    ]) {
      ctx.beginPath()
      ctx.arc(x, viaY, 9, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
}

/** A small board layout: outline, one MCU, headers and routed tracks. */
function drawBoard(ctx: Ctx, box: Box): void {
  const x = box.x + 34
  const y = box.y + TITLE_BAR + 26
  const w = box.w - 68
  const h = box.h - TITLE_BAR - 52
  ctx.lineWidth = 3
  ctx.strokeStyle = COLOR.muted
  ctx.strokeRect(x, y, w, h)

  const chip = { x: x + w / 2 - 42, y: y + h / 2 - 42, s: 84 }
  ctx.strokeStyle = COLOR.text
  ctx.strokeRect(chip.x, chip.y, chip.s, chip.s)
  ctx.fillStyle = COLOR.text
  for (let i = 0; i < 6; i += 1) {
    const pin = chip.y + 9 + i * 12
    ctx.fillRect(chip.x - 12, pin, 10, 5)
    ctx.fillRect(chip.x + chip.s + 2, pin, 10, 5)
  }

  ctx.strokeStyle = COLOR.signal
  ctx.fillStyle = COLOR.signal
  for (let i = 0; i < 4; i += 1) {
    const pin = chip.y + 23 + i * 12
    const pad = y + 22 + i * 32
    for (const side of [-1, 1]) {
      const near = side < 0 ? chip.x - 14 : chip.x + chip.s + 14
      const far = side < 0 ? x + 24 : x + w - 24
      ctx.beginPath()
      ctx.moveTo(near, pin)
      ctx.lineTo(near + side * (20 + i * 10), pin)
      ctx.lineTo(near + side * (20 + i * 10 + Math.abs(pad - pin)), pad)
      ctx.lineTo(far, pad)
      ctx.stroke()
      ctx.fillRect(far - 6, pad - 6, 12, 12)
    }
  }
}

/** Icons fill an 88 x 88 square from (x, y). */
function drawFolder(ctx: Ctx, x: number, y: number): void {
  ctx.beginPath()
  ctx.moveTo(x + 4, y + 78)
  ctx.lineTo(x + 4, y + 14)
  ctx.lineTo(x + 34, y + 14)
  ctx.lineTo(x + 44, y + 26)
  ctx.lineTo(x + 84, y + 26)
  ctx.lineTo(x + 84, y + 78)
  ctx.closePath()
  ctx.moveTo(x + 4, y + 40)
  ctx.lineTo(x + 84, y + 40)
  ctx.stroke()
}

function drawPrompt(ctx: Ctx, x: number, y: number): void {
  ctx.strokeRect(x + 4, y + 12, 80, 66)
  ctx.beginPath()
  ctx.moveTo(x + 20, y + 30)
  ctx.lineTo(x + 36, y + 44)
  ctx.lineTo(x + 20, y + 58)
  ctx.moveTo(x + 44, y + 60)
  ctx.lineTo(x + 66, y + 60)
  ctx.stroke()
}

function drawChip(ctx: Ctx, x: number, y: number): void {
  ctx.strokeRect(x + 20, y + 20, 48, 48)
  ctx.beginPath()
  for (const offset of [30, 44, 58]) {
    ctx.moveTo(x + 4, y + offset)
    ctx.lineTo(x + 20, y + offset)
    ctx.moveTo(x + 68, y + offset)
    ctx.lineTo(x + 84, y + offset)
    ctx.moveTo(x + offset, y + 4)
    ctx.lineTo(x + offset, y + 20)
    ctx.moveTo(x + offset, y + 68)
    ctx.lineTo(x + offset, y + 84)
  }
  ctx.stroke()
}

function drawRack(ctx: Ctx, x: number, y: number): void {
  for (const offset of [8, 34, 60]) {
    ctx.strokeRect(x + 4, y + offset, 80, 20)
    ctx.fillRect(x + 66, y + offset + 7, 8, 6)
  }
}

function createPointer(size: number, anisotropy: number): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.beginPath()
    for (const [x, y] of [
      [4, 4],
      [4, 50],
      [16, 39],
      [25, 58],
      [34, 54],
      [25, 36],
      [41, 35],
    ]) {
      ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fillStyle = COLOR.text
    ctx.strokeStyle = COLOR.desktop
    ctx.lineWidth = 4
    ctx.fill()
    ctx.stroke()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = anisotropy

  // The tip, not the centre, sits at the mesh position.
  const geometry = new PlaneGeometry(size, size).translate(size / 2, -size / 2, 0)
  const pointer = new Mesh(
    geometry,
    new MeshBasicMaterial({ map, transparent: true, toneMapped: false, fog: false }),
  )
  pointer.name = 'MONITOR_POINTER'
  pointer.position.z = 0.0008
  return pointer
}

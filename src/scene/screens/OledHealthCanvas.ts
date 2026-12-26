import type { Mesh } from 'three'
import { CanvasScreen } from './CanvasScreen'
import type { ScreenFrame } from './CanvasScreen'

/** PRD 02: one ink on one background, like the real panel. */
const INK = '#00F5D4'
const PAPER = '#050A0E'

const BPM = 74
const TEMPERATURE = 24.6
const CO2 = 412

const BEAT_MS = 60_000 / BPM
const TRACE = { left: 10, right: 246, top: 36, bottom: 94, windowMs: 2800 }

const FRAME_MS = 1000 / 30
const LOW_POWER_FRAME_MS = 1000 / 12
/** Absorbs rAF jitter so a 60 Hz display lands on every second frame. */
const FRAME_SLACK_MS = 3
const READOUT_MS = 1000

/** One pulse of a PPG trace, 0 to 1: systolic peak, then the smaller dicrotic wave. */
function pulse(phase: number): number {
  return Math.exp(-(((phase - 0.24) / 0.085) ** 2)) + 0.4 * Math.exp(-(((phase - 0.52) / 0.11) ** 2))
}

/** Simulated telemetry for the STM32 health monitor. */
export class OledHealthCanvas extends CanvasScreen {
  private lastDraw = -Infinity
  private lastReduced = false

  constructor(mesh: Mesh, anisotropy: number) {
    super(mesh, { width: 256, height: 160, scale: 2, anisotropy })
  }

  protected shouldDraw({ time, reducedMotion, lowPower }: ScreenFrame): boolean {
    if (reducedMotion !== this.lastReduced) return true
    const interval = lowPower ? LOW_POWER_FRAME_MS : FRAME_MS
    return !reducedMotion && time - this.lastDraw >= interval - FRAME_SLACK_MS
  }

  protected draw({ time, reducedMotion }: ScreenFrame): void {
    this.lastDraw = time
    this.lastReduced = reducedMotion
    // Reduced motion freezes one full trace with nominal readings.
    const clock = reducedMotion ? 0 : time
    const { ctx, width, height } = this

    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = INK
    ctx.strokeStyle = INK
    ctx.textBaseline = 'alphabetic'

    ctx.textAlign = 'left'
    ctx.font = this.font(13)
    ctx.fillText('STM32F4 // HEALTH_MON', 10, 19)
    ctx.fillRect(10, 26, width - 20, 1)

    this.drawTrace(clock)

    ctx.fillRect(10, 104, width - 20, 1)
    ctx.font = this.font(38, 600)
    ctx.fillText(String(BPM), 10, 144)
    ctx.font = this.font(13)
    ctx.fillText('BPM', 60, 144)

    // Held for a second at a time; readings that shimmer at 30 FPS are unreadable.
    const step = Math.floor(clock / READOUT_MS)
    const temperature = TEMPERATURE + 0.1 * Math.round(Math.sin(step / 9))
    const co2 = CO2 + Math.round(2 * Math.sin(step / 5))
    ctx.textAlign = 'right'
    ctx.font = this.font(18)
    ctx.fillText(`${temperature.toFixed(1)}°C`, width - 10, 126)
    ctx.fillText(`${co2} PPM`, width - 10, 148)
  }

  private drawTrace(clock: number): void {
    const { ctx } = this
    const { left, right, top, bottom, windowMs } = TRACE
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let x = left; x <= right; x += 1) {
      const at = clock - ((right - x) / (right - left)) * windowMs
      const phase = (((at / BEAT_MS) % 1) + 1) % 1
      const y = bottom - pulse(phase) * (bottom - top)
      if (x === left) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}

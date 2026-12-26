import { i18n } from '../../i18n/I18nManager'
import type { TextKey } from '../../i18n/I18nManager'

/**
 * S4: a simulated firmware fault on the bench unit, drawn as a function of scroll
 * progress. Nothing here runs on a timer, so scrolling back undoes it exactly.
 */

type Ctx = CanvasRenderingContext2D
type FontFor = (size: number, weight?: 400 | 600) => string

export type HackPhase = 'none' | 'tear' | 'faults' | 'console'

export interface HackStep {
  phase: HackPhase
  /** Position within the phase: tear pattern, open windows, or printed lines. */
  index: number
}

const WIDTH = 1920
const HEIGHT = 1080

const TEAR_FROM = 0.76
const FAULTS_FROM = 0.78
const CONSOLE_FROM = 0.83
/** Finished as the camera locks in at K8, leaving time to read it before 0.96. */
const CONSOLE_UNTIL = 0.92
const TEAR_PATTERNS = 3

/** The same values as the evil theme tokens, so the handoff to HTML matches. */
const COLOR = {
  black: '#0A0A0A',
  panel: '#140000',
  text: '#F2E9E9',
  muted: '#A08A8A',
  signal: '#FF1E2D',
  line: '#5A1218',
} as const

const FAULTS = [
  { x: 250, y: 170, code: 'ERR_UART_OVERFLOW', detail: 's4.uart' },
  { x: 470, y: 400, code: 'MEM_DUMP @ 0x08004A1C', detail: 's4.dump' },
  { x: 690, y: 630, code: 'ROOT_OVERRIDE_ACTIVE', detail: 's4.root' },
] as const
const FAULT_SIZE = { w: 900, h: 250 }

type Tone = 'text' | 'muted' | 'signal'
/** Register dumps and codes are plain strings; `key` marks what gets translated. */
type ConsoleText = string | { key: TextKey }
type ConsoleLine = readonly (readonly [column: number, tone: Tone, text: ConsoleText])[]

/** Columns are characters. The opcode at the faulting address is picked out in red. */
const CONSOLE: readonly ConsoleLine[] = [
  [[0, 'signal', 'HardFault'], [11, 'text', 'pc 08004A1C   lr 0800312B   psr 21000000']],
  [[0, 'muted', { key: 's4.status' }], [11, 'text', 'CFSR 00008200   HFSR 40000000   BFAR 20030000']],
  [],
  [[0, 'muted', '08004A00'], [11, 'text', '70 B5 04 46 0D 46 00 28 08 D0 21 68 4A 68 92 07']],
  [[0, 'muted', '08004A10'], [11, 'text', '04 D5 60 68 29 46 FF F7 C2 FE 01 E0'], [47, 'signal', '28 60'], [53, 'text', '70 BD']],
  [[0, 'muted', '08004A20'], [11, 'text', '00 20 70 BD 10 B5 06 4C 23 68 9B 06 FC D5 A0 60']],
  [[0, 'muted', '08004A30'], [11, 'text', '23 68 5B 06 FC D5 E0 68 10 BD 00 BF 00 44 00 40']],
  [],
  [[0, 'muted', '0.000'], [11, 'text', { key: 's4.halted' }]],
  [[0, 'muted', '0.012'], [11, 'text', { key: 's4.overflow' }]],
  [[0, 'muted', '0.019'], [11, 'text', { key: 's4.override' }]],
  [[0, 'muted', '0.027'], [11, 'text', { key: 's4.operator' }]],
  [[0, 'muted', '0.031'], [11, 'signal', 'ROOT_OVERRIDE // HARDWARE_DEBUG_ACTIVE']],
  [[0, 'muted', '0.040'], [11, 'text', { key: 's4.loading' }]],
]

export function hackStep(progress: number, reducedMotion: boolean): HackStep {
  if (progress >= CONSOLE_FROM) {
    const t = Math.min((progress - CONSOLE_FROM) / (CONSOLE_UNTIL - CONSOLE_FROM), 1)
    // One extra step at the end prints the prompt.
    return { phase: 'console', index: Math.floor(t * (CONSOLE.length + 1)) }
  }
  if (progress >= FAULTS_FROM) {
    const t = (progress - FAULTS_FROM) / (CONSOLE_FROM - FAULTS_FROM)
    return { phase: 'faults', index: Math.min(Math.floor(t * 4), FAULTS.length - 1) + 1 }
  }
  if (progress >= TEAR_FROM && !reducedMotion) {
    const t = (progress - TEAR_FROM) / (FAULTS_FROM - TEAR_FROM)
    return { phase: 'tear', index: Math.floor(t * TEAR_PATTERNS) }
  }
  return { phase: 'none', index: 0 }
}

/** Slides whole rows of the picture already on the canvas. `scale` is its pixel ratio. */
export function drawTear(ctx: Ctx, index: number, scale: number, font: FontFor): void {
  const { canvas } = ctx
  let y = 0
  for (let strip = 0; y < HEIGHT; strip += 1) {
    const seed = (strip * 7919 + (index + 1) * 104729) % 997
    const height = Math.min(24 + (seed % 5) * 28, HEIGHT - y)
    // About half the strips stay put, so the desktop is still recognisable.
    if (seed % 2 === 0) {
      const shift = ((seed % 13) - 6) * 14 * (index + 1)
      ctx.drawImage(canvas, 0, y * scale, WIDTH * scale, height * scale, shift, y, WIDTH, height)
      ctx.fillStyle = COLOR.black
      if (shift > 0) ctx.fillRect(0, y, shift, height)
      else ctx.fillRect(WIDTH + shift, y, -shift, height)
      if (seed % 3 === 0) {
        ctx.fillStyle = COLOR.signal
        ctx.fillRect(0, y, WIDTH, 2)
      }
    }
    y += height
  }
  drawBadge(ctx, font)
}

export function drawFaults(ctx: Ctx, count: number, font: FontFor): void {
  for (const { x, y, code, detail } of FAULTS.slice(0, count)) {
    const { w, h } = FAULT_SIZE
    ctx.fillStyle = COLOR.panel
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = COLOR.signal
    ctx.lineWidth = 2
    ctx.strokeRect(x, y, w, h)
    ctx.fillStyle = COLOR.signal
    ctx.fillRect(x, y, w, 6)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = font(28)
    ctx.fillStyle = COLOR.muted
    ctx.fillText(i18n.t('s4.source'), x + 36, y + 62)
    ctx.font = font(50, 600)
    ctx.fillStyle = COLOR.text
    ctx.fillText(code, x + 36, y + 136)
    ctx.font = font(32)
    ctx.fillStyle = COLOR.muted
    ctx.fillText(i18n.t(detail), x + 36, y + 198)
  }
  drawBadge(ctx, font)
}

/** Narrowest and shortest box the log fits in at full size. */
const CONSOLE_MIN = { w: 1376, h: 1080 }

/**
 * At lock-in the screen covers the viewport, so any other shape crops it. The log is
 * laid out inside the part that stays visible for `aspect`, and shrinks if it must.
 */
export function drawConsole(ctx: Ctx, lines: number, aspect: number, font: FontFor): void {
  const visibleW = Math.min(WIDTH, HEIGHT * aspect)
  const visibleH = Math.min(HEIGHT, WIDTH / aspect)
  const fit = Math.min(1, visibleW / CONSOLE_MIN.w, visibleH / CONSOLE_MIN.h)
  const width = visibleW / fit
  const height = visibleH / fit
  const left = 96
  const column = 20.4
  const lineHeight = 56
  const top = 226

  ctx.fillStyle = COLOR.black
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.save()
  ctx.translate((WIDTH - visibleW) / 2, (HEIGHT - visibleH) / 2)
  ctx.scale(fit, fit)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = COLOR.text
  ctx.font = font(34, 600)
  ctx.fillText('STM32F4 // FAULT_HANDLER', left, 92)
  ctx.fillStyle = COLOR.line
  ctx.fillRect(left, 132, width - left * 2, 2)

  ctx.font = font(34)
  for (const [index, line] of CONSOLE.slice(0, lines).entries()) {
    for (const [at, tone, text] of line) {
      ctx.fillStyle = COLOR[tone]
      const shown = typeof text === 'string' ? text : i18n.t(text.key)
      ctx.fillText(shown, left + at * column, top + index * lineHeight)
    }
  }
  // A solid block cursor. It moves with the text and never blinks.
  ctx.fillStyle = COLOR.signal
  const row = Math.min(lines, CONSOLE.length)
  ctx.fillRect(left, top + row * lineHeight - 28, 18, 34)
  drawBadge(ctx, font, width, height)
  ctx.restore()
}

/**
 * PRD 02: makes clear to visitors that this is staged. Shown for all of S4, at the
 * bottom right because the Skip button covers the top.
 */
function drawBadge(ctx: Ctx, font: FontFor, width = WIDTH, height = HEIGHT): void {
  const box = { x: width - 96 - 560, y: height - 50 - 60, w: 560, h: 60 }
  ctx.fillStyle = COLOR.black
  ctx.fillRect(box.x, box.y, box.w, box.h)
  ctx.strokeStyle = COLOR.muted
  ctx.lineWidth = 2
  ctx.strokeRect(box.x, box.y, box.w, box.h)
  ctx.fillStyle = COLOR.text
  ctx.font = font(28)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(i18n.t('s4.badge'), box.x + box.w / 2, box.y + 40)
}

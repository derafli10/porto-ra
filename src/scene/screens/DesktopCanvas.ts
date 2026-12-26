import type { Mesh } from 'three'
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
  wallpaper: '#0A101D',
  mica: 'rgba(28, 30, 36, 0.88)',
  hairline: 'rgba(255, 255, 255, 0.08)',
  edge: 'rgba(255, 255, 255, 0.14)',
  hover: 'rgba(255, 255, 255, 0.09)',
  text: '#F3F3F3',
  muted: '#A6ABB3',
  accent: '#4CC2FF',
  folder: '#F2C14E',
  folderBack: '#D79A2B',
  paper: '#E9ECF0',
  editor: '#1F1F1F',
  editorChrome: '#181818',
  editorLine: '#2B2B2B',
  editorBlue: '#0078D4',
  gutter: '#6E7681',
  terminal: '#0C0C0C',
  terminalBar: '#202226',
  terminalText: '#CCCCCC',
  green: '#6CC644',
  amber: '#D6973A',
} as const

/** VS Code's Dark+ syntax colours. */
const CODE = {
  p: '#D4D4D4',
  k: '#569CD6',
  c: '#C586C0',
  t: '#4EC9B0',
  f: '#DCDCAA',
  v: '#9CDCFE',
  n: '#B5CEA8',
  s: '#CE9178',
  m: '#6A9955',
} as const

const TASKBAR = { x: 0, y: 1032, w: WIDTH, h: 48 }
const EDITOR = { x: 176, y: 48, w: 1180, h: 836 }
const TERMINAL = { x: 690, y: 396, w: 1130, h: 584 }
const TERMINAL_BAR = 42
const TERMINAL_LINE = 37
const TERMINAL_FONT = 25

/** The arrow's tip. It never moves by itself. */
const CURSOR = { x: 1486, y: 742 }

const UI_FONT = '"Segoe UI Variable Text", "Segoe UI", Inter, system-ui, sans-serif'

type Box = Readonly<{ x: number; y: number; w: number; h: number }>
type Ctx = CanvasRenderingContext2D
type Glyph = (ctx: Ctx, x: number, y: number) => void
type Token = readonly [keyof typeof CODE, string]

const DESKTOP_ICONS: readonly { name: string; glyph: Glyph }[] = [
  { name: 'Recycle Bin', glyph: drawBin },
  { name: 'Portfolio', glyph: (ctx, x, y) => drawFolder(ctx, x, y, 48) },
  { name: 'Terminal', glyph: (ctx, x, y) => drawTerminalIcon(ctx, x, y, 48) },
  { name: 'Resume.pdf', glyph: (ctx, x, y) => drawDocument(ctx, x, y, 'PDF', '#C4504A') },
  { name: 'About.md', glyph: (ctx, x, y) => drawDocument(ctx, x, y, 'MD', '#3B82C4') },
]

const BOOT_LOG: readonly { status?: string; key?: TextKey; text?: string }[] = [
  { text: 'picocom -b 115200 /dev/ttyACM0' },
  { key: 'os.ready' },
  {},
  { status: 'boot', key: 'os.boot' },
  { status: 'ok', key: 'os.clock' },
  { status: 'ok', key: 'os.i2c' },
  { status: 'ok', key: 'os.adc' },
  { status: 'ok', text: 'uart2: 115200 8N1' },
  {},
]
const PROMPT = [
  ['dev@ubuntu', COLOR.green],
  [':', COLOR.terminalText],
  ['~/firmware', '#5CA7E8'],
  ['$ ', COLOR.terminalText],
] as const
const LOG_LINES = 4

const FILES: readonly { name: string; depth: number; kind: 'open' | 'closed' | 'c' | 'h' | 'ts' | 'md'; active?: boolean }[] = [
  { name: 'firmware', depth: 0, kind: 'open' },
  { name: 'stm32_health.c', depth: 1, kind: 'c', active: true },
  { name: 'stm32_health.h', depth: 1, kind: 'h' },
  { name: 'src', depth: 0, kind: 'open' },
  { name: 'scene', depth: 1, kind: 'open' },
  { name: 'SceneManager.ts', depth: 2, kind: 'ts' },
  { name: 'CameraRig.ts', depth: 2, kind: 'ts' },
  { name: 'ui', depth: 1, kind: 'closed' },
  { name: 'README.md', depth: 0, kind: 'md' },
]
const FILE_MARKS = {
  c: ['C', '#519ABA'],
  h: ['H', '#A074C4'],
  ts: ['TS', '#519ABA'],
  md: ['M', '#519ABA'],
} as const

const SOURCE: readonly (readonly Token[])[] = [
  [['c', '#include '], ['s', '"stm32_health.h"']],
  [],
  [['k', 'static '], ['t', 'health_sample_t '], ['v', 'sample'], ['p', ';']],
  [['k', 'static volatile '], ['t', 'uint8_t '], ['v', 'tick'], ['p', ' = '], ['n', '0'], ['p', ';']],
  [],
  [['m', '/* One reading a second, sent to the host as text. */']],
  [['k', 'static void '], ['f', 'report'], ['p', '('], ['k', 'const '], ['t', 'health_sample_t '], ['p', '*'], ['v', 's'], ['p', ')']],
  [['p', '{']],
  [['p', '    '], ['k', 'char '], ['v', 'line'], ['p', '['], ['n', '64'], ['p', '];']],
  [['p', '    '], ['k', 'int '], ['v', 'n'], ['p', ' = '], ['f', 'snprintf'], ['p', '('], ['v', 'line'], ['p', ', '], ['k', 'sizeof '], ['v', 'line'], ['p', ',']],
  [['p', '        '], ['s', '"hr %u  %.1f C  %u ppm\\r\\n"'], ['p', ',']],
  [['p', '        '], ['v', 's'], ['p', '->'], ['v', 'bpm'], ['p', ', '], ['v', 's'], ['p', '->'], ['v', 'celsius'], ['p', ', '], ['v', 's'], ['p', '->'], ['v', 'co2'], ['p', ');']],
  [['p', '    '], ['f', 'HAL_UART_Transmit'], ['p', '(&'], ['v', 'huart2'], ['p', ',']],
  [['p', '        ('], ['t', 'uint8_t '], ['p', '*)'], ['v', 'line'], ['p', ', '], ['v', 'n'], ['p', ', '], ['n', '50'], ['p', ');']],
  [['p', '}']],
  [],
  [['k', 'void '], ['f', 'health_task'], ['p', '('], ['k', 'void'], ['p', ')']],
  [['p', '{']],
  [['p', '    '], ['c', 'if '], ['p', '(!'], ['v', 'tick'], ['p', ') '], ['c', 'return'], ['p', ';']],
  [['p', '    '], ['v', 'tick'], ['p', ' = '], ['n', '0'], ['p', ';']],
  [],
  [['p', '    '], ['f', 'pulse_read'], ['p', '(&'], ['v', 'sample'], ['p', '.'], ['v', 'bpm'], ['p', ');']],
  [['p', '    '], ['f', 'climate_read'], ['p', '(&'], ['v', 'sample'], ['p', ');']],
  [['p', '    '], ['f', 'oled_draw'], ['p', '(&'], ['v', 'sample'], ['p', ');']],
  [['p', '    '], ['f', 'report'], ['p', '(&'], ['v', 'sample'], ['p', ');']],
  [['p', '}']],
]

/** Large changes stay under 3 a second however fast the visitor scrubs. */
const MAJOR_CHANGE_MS = 350
const CONSOLE_LINE_MS = 33

const pad = (value: number): string => String(value).padStart(2, '0')
const ui = (size: number, weight: 400 | 600 = 400): string => `${weight} ${size}px ${UI_FONT}`

/**
 * The virtual desktop: Windows 11 in dark mode with an editor behind a terminal.
 * Everything static, blurs included, is drawn once into a base layer. Only the clock and
 * the serial log are drawn again, once a second.
 */
export class DesktopCanvas extends CanvasScreen {
  private readonly base = document.createElement('canvas')
  private readonly baseCtx: Ctx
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
  }

  override dispose(): void {
    if (this.disposed) return
    super.dispose()
    this.base.width = 0
    this.base.height = 0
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
    this.lastSecond = Math.floor(Date.now() / 1000)
    this.ctx.drawImage(this.base, 0, 0, WIDTH, HEIGHT)
    this.drawClock()
    this.drawLog(reducedMotion)
    if (step.phase === 'none') drawCursor(this.ctx, this.scale)
    if (step.phase === 'tear') drawTear(this.ctx, step.index, this.scale, this.font)
    if (step.phase === 'faults') drawFaults(this.ctx, step.index, this.font)
  }

  private drawClock(): void {
    const { ctx } = this
    const now = new Date()
    ctx.textAlign = 'right'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = COLOR.text
    ctx.font = ui(15)
    ctx.fillText(`${pad(now.getHours())}:${pad(now.getMinutes())}`, WIDTH - 22, TASKBAR.y + 21)
    const date = now.toLocaleDateString(i18n.locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
    ctx.fillText(date, WIDTH - 22, TASKBAR.y + 40)
  }

  /** Serial output from the unit on the bench, one line a second. */
  private drawLog(reducedMotion: boolean): void {
    const { ctx } = this
    const x = TERMINAL.x + 24
    let y = TERMINAL.y + TERMINAL_BAR + 42 + BOOT_LOG.length * TERMINAL_LINE
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = this.font(TERMINAL_FONT)

    const count = reducedMotion ? 1 : LOG_LINES
    for (let age = count - 1; age >= 0; age -= 1) {
      const at = new Date((this.lastSecond - age) * 1000)
      const stamp = `${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}`
      ctx.fillStyle = COLOR.gutter
      ctx.fillText(reducedMotion ? i18n.t('os.live') : stamp, x, y)
      ctx.fillStyle = COLOR.text
      ctx.fillText('hr 74  24.6 C  412 ppm', x + 160, y)
      y += TERMINAL_LINE
    }
  }

  private drawBase(): void {
    const ctx = this.baseCtx
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.textBaseline = 'alphabetic'
    drawWallpaper(ctx)
    this.drawDesktopIcons(ctx)
    this.drawEditor(ctx)
    this.drawTerminal(ctx)
    drawTaskbar(ctx)
  }

  private drawDesktopIcons(ctx: Ctx): void {
    for (const [index, { name, glyph }] of DESKTOP_ICONS.entries()) {
      const top = 26 + index * 112
      glyph(ctx, 88 - 24, top)
      ctx.save()
      // Canvas shadows ignore the transform, so they are scaled by hand.
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)'
      ctx.shadowBlur = 4 * this.scale
      ctx.shadowOffsetY = 1.5 * this.scale
      ctx.textAlign = 'center'
      ctx.fillStyle = COLOR.text
      ctx.font = ui(16)
      ctx.fillText(name, 88, top + 72)
      ctx.restore()
    }
  }

  /** Rounded window with a soft shadow. `content` draws clipped to the corners. */
  private drawWindow(ctx: Ctx, box: Box, fill: string, active: boolean, content: () => void): void {
    ctx.save()
    ctx.shadowColor = `rgba(0, 0, 0, ${active ? 0.62 : 0.42})`
    ctx.shadowBlur = (active ? 56 : 32) * this.scale
    ctx.shadowOffsetY = (active ? 20 : 10) * this.scale
    ctx.fillStyle = fill
    fillRound(ctx, box, 8)
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.roundRect(box.x, box.y, box.w, box.h, 8)
    ctx.clip()
    content()
    ctx.restore()

    ctx.strokeStyle = active ? COLOR.edge : COLOR.hairline
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, 8)
    ctx.stroke()
  }

  private drawEditor(ctx: Ctx): void {
    const { x, y, w, h } = EDITOR
    const title = 38
    const status = 26
    const rail = 50
    const tree = 236
    const tabs = 38
    const code = x + rail + tree
    const right = x + w
    const body = y + title
    const bottom = y + h - status

    this.drawWindow(ctx, EDITOR, COLOR.editor, false, () => {
      ctx.fillStyle = COLOR.editorChrome
      ctx.fillRect(x, y, w, title)
      ctx.fillRect(x, body, rail + tree, h - title)
      ctx.fillRect(code, body, right - code, tabs)
      ctx.fillStyle = COLOR.editorLine
      ctx.fillRect(x, body - 1, w, 1)
      ctx.fillRect(x + rail, body, 1, bottom - body)
      ctx.fillRect(code - 1, body, 1, bottom - body)
      ctx.fillRect(code, body + tabs - 1, right - code, 1)

      // Title bar: logo, menu, then the search box that carries the project's name.
      drawCodeIcon(ctx, x + 13, y + 10, 18)
      ctx.font = ui(14)
      ctx.textAlign = 'left'
      ctx.fillStyle = COLOR.muted
      let menu = x + 46
      for (const item of ['File', 'Edit', 'Selection', 'View', 'Go', 'Run']) {
        ctx.fillText(item, menu, y + 25)
        menu += ctx.measureText(item).width + 20
      }
      const search = { x: x + w / 2 - 170, y: y + 7, w: 340, h: 24 }
      ctx.fillStyle = COLOR.editorLine
      fillRound(ctx, search, 5)
      ctx.fillStyle = COLOR.muted
      ctx.textAlign = 'center'
      ctx.fillText('portfolio', search.x + search.w / 2, y + 24)
      drawCaptionButtons(ctx, right, y, title, COLOR.muted)

      this.drawActivityBar(ctx, x, body, rail, bottom)
      this.drawFileTree(ctx, x + rail, body, tree)

      // Editor tabs.
      ctx.fillStyle = COLOR.editor
      ctx.fillRect(code, body, 190, tabs)
      ctx.fillStyle = COLOR.editorBlue
      ctx.fillRect(code, body, 190, 2)
      ctx.textAlign = 'left'
      ctx.font = this.font(13, 600)
      ctx.fillStyle = FILE_MARKS.c[1]
      ctx.fillText('C', code + 16, body + 24)
      ctx.fillStyle = FILE_MARKS.md[1]
      ctx.fillText('M', code + 206, body + 24)
      ctx.font = ui(15)
      ctx.fillStyle = COLOR.text
      ctx.fillText('stm32_health.c', code + 34, body + 24)
      strokeCross(ctx, code + 170, body + 19, 4, COLOR.muted)
      ctx.fillStyle = COLOR.muted
      ctx.fillText('README.md', code + 226, body + 24)

      this.drawCode(ctx, code, body + tabs, right)

      ctx.fillStyle = COLOR.editorBlue
      ctx.fillRect(x, bottom, w, status)
      ctx.fillStyle = '#FFFFFF'
      ctx.font = ui(14)
      ctx.textAlign = 'left'
      ctx.fillText('main', x + 34, bottom + 18)
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(x + 18, bottom + 7)
      ctx.lineTo(x + 18, bottom + 19)
      ctx.moveTo(x + 25, bottom + 8)
      ctx.quadraticCurveTo(x + 25, bottom + 14, x + 18, bottom + 15)
      ctx.stroke()
      ctx.fillText('0 errors   0 warnings', x + 88, bottom + 18)
      ctx.textAlign = 'right'
      ctx.fillText('Ln 24, Col 24     Spaces: 4     UTF-8     LF     C', right - 18, bottom + 18)
    })
  }

  private drawActivityBar(ctx: Ctx, x: number, top: number, width: number, bottom: number): void {
    const middle = x + width / 2
    ctx.lineWidth = 1.8
    const icons: readonly ((y: number) => void)[] = [
      (y) => {
        ctx.roundRect(middle - 4, y - 11, 14, 17, 2)
        ctx.roundRect(middle - 10, y - 5, 14, 17, 2)
      },
      (y) => {
        ctx.arc(middle + 2, y - 3, 7.5, 0, Math.PI * 2)
        ctx.moveTo(middle - 3.5, y + 2.5)
        ctx.lineTo(middle - 10, y + 10)
      },
      (y) => {
        for (const [dx, dy] of [[-6, -8], [-6, 8], [7, -4]]) {
          ctx.moveTo(middle + dx + 3, y + dy)
          ctx.arc(middle + dx, y + dy, 3, 0, Math.PI * 2)
        }
        ctx.moveTo(middle - 6, y - 5)
        ctx.lineTo(middle - 6, y + 5)
        ctx.moveTo(middle + 7, y - 1)
        ctx.quadraticCurveTo(middle + 6, y + 4, middle - 5, y + 5)
      },
      (y) => {
        ctx.moveTo(middle - 6, y - 9)
        ctx.lineTo(middle + 9, y)
        ctx.lineTo(middle - 6, y + 9)
        ctx.closePath()
      },
      (y) => {
        ctx.rect(middle - 9, y - 1, 9, 9)
        ctx.rect(middle, y - 1, 9, 9)
        ctx.rect(middle - 9, y - 10, 9, 9)
        ctx.rect(middle + 3, y - 12, 8, 8)
      },
    ]
    for (const [index, trace] of icons.entries()) {
      ctx.strokeStyle = index === 0 ? COLOR.text : COLOR.gutter
      ctx.beginPath()
      trace(top + 30 + index * 50)
      ctx.stroke()
    }
    ctx.fillStyle = COLOR.editorBlue
    ctx.fillRect(x, top + 8, 2, 44)
    ctx.strokeStyle = COLOR.gutter
    ctx.beginPath()
    ctx.arc(middle, bottom - 32, 4, 0, Math.PI * 2)
    ctx.moveTo(middle + 9, bottom - 18)
    ctx.arc(middle, bottom - 18, 9, 0, Math.PI, true)
    ctx.stroke()
  }

  private drawFileTree(ctx: Ctx, x: number, top: number, width: number): void {
    ctx.textAlign = 'left'
    ctx.fillStyle = COLOR.muted
    ctx.font = ui(13)
    ctx.fillText('EXPLORER', x + 20, top + 25)
    ctx.fillStyle = COLOR.text
    ctx.font = ui(13, 600)
    ctx.fillText('PORTFOLIO', x + 28, top + 56)
    strokeChevron(ctx, x + 16, top + 51, true, COLOR.text)
    for (const [index, { name, depth, kind, active }] of FILES.entries()) {
      const y = top + 84 + index * 27
      const left = x + 20 + depth * 16
      if (active) {
        ctx.fillStyle = '#37373D'
        ctx.fillRect(x + 1, y - 18, width - 2, 27)
      }
      if (kind === 'open' || kind === 'closed') strokeChevron(ctx, left + 4, y - 5, kind === 'open', COLOR.muted)
      else {
        const [mark, color] = FILE_MARKS[kind]
        ctx.fillStyle = color
        ctx.font = this.font(12, 600)
        ctx.fillText(mark, left - 2, y - 1)
      }
      ctx.fillStyle = active ? COLOR.text : '#CCCCCC'
      ctx.font = ui(15)
      ctx.fillText(name, left + 18, y)
    }
  }

  private drawCode(ctx: Ctx, left: number, top: number, right: number): void {
    const minimap = right - 104
    ctx.textAlign = 'left'
    ctx.font = ui(13)
    ctx.fillStyle = COLOR.muted
    ctx.fillText('firmware  ›  stm32_health.c  ›  report', left + 18, top + 19)

    const line = 26
    const current = 23
    for (const [index, tokens] of SOURCE.entries()) {
      const y = top + 50 + index * line
      if (index === current) {
        ctx.strokeStyle = '#303030'
        ctx.lineWidth = 1
        ctx.strokeRect(left + 62.5, y - 18.5, minimap - left - 70, line - 1)
      }
      ctx.font = this.font(17)
      ctx.textAlign = 'right'
      ctx.fillStyle = index === current ? '#CCCCCC' : COLOR.gutter
      ctx.fillText(String(index + 1), left + 44, y)
      ctx.textAlign = 'left'
      let x = left + 68
      // The same line again in the minimap, a couple of pixels high.
      let small = minimap + 8
      for (const [kind, text] of tokens) {
        ctx.fillStyle = CODE[kind]
        ctx.fillText(text, x, y)
        x += ctx.measureText(text).width
        const indent = text.length - text.trimStart().length
        ctx.globalAlpha = 0.55
        ctx.fillRect(small + indent * 1.5, top + 14 + index * 4, (text.length - indent) * 1.5, 2)
        ctx.globalAlpha = 1
        small += text.length * 1.5
      }
    }
    ctx.fillStyle = 'rgba(121, 121, 121, 0.16)'
    ctx.fillRect(minimap, top + 8, 104, 118)
  }

  private drawTerminal(ctx: Ctx): void {
    const { x, y, w } = TERMINAL
    this.drawWindow(ctx, TERMINAL, COLOR.terminal, true, () => {
      ctx.fillStyle = COLOR.terminalBar
      ctx.fillRect(x, y, w, TERMINAL_BAR)

      // The active tab joins the terminal below it.
      ctx.fillStyle = COLOR.terminal
      ctx.beginPath()
      ctx.roundRect(x + 10, y + 7, 220, TERMINAL_BAR, [8, 8, 0, 0])
      ctx.fill()
      drawUbuntuMark(ctx, x + 32, y + 25)
      ctx.textAlign = 'left'
      ctx.font = ui(16)
      ctx.fillStyle = COLOR.text
      ctx.fillText('Ubuntu', x + 50, y + 31)
      strokeCross(ctx, x + 210, y + 25, 4.5, COLOR.muted)
      ctx.fillStyle = COLOR.muted
      ctx.fillText('PowerShell', x + 280, y + 31)
      ctx.fillStyle = '#2F6FB2'
      fillRound(ctx, { x: x + 250, y: y + 17, w: 20, h: 16 }, 3)
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x + 255, y + 21)
      ctx.lineTo(x + 259, y + 25)
      ctx.lineTo(x + 255, y + 29)
      ctx.moveTo(x + 261, y + 29)
      ctx.lineTo(x + 265, y + 29)
      ctx.stroke()
      ctx.strokeStyle = COLOR.muted
      ctx.beginPath()
      ctx.moveTo(x + 392, y + 25)
      ctx.lineTo(x + 404, y + 25)
      ctx.moveTo(x + 398, y + 19)
      ctx.lineTo(x + 398, y + 31)
      ctx.stroke()
      strokeChevron(ctx, x + 428, y + 25, true, COLOR.muted)
      drawCaptionButtons(ctx, x + w, y, TERMINAL_BAR, COLOR.text)

      ctx.font = this.font(TERMINAL_FONT)
      for (const [index, { status, key, text }] of BOOT_LOG.entries()) {
        const line = y + TERMINAL_BAR + 42 + index * TERMINAL_LINE
        let left = x + 24
        if (index === 0) {
          for (const [part, color] of PROMPT) {
            ctx.fillStyle = color
            ctx.fillText(part, left, line)
            left += ctx.measureText(part).width
          }
        }
        if (status) {
          ctx.fillStyle = status === 'ok' ? COLOR.green : COLOR.amber
          ctx.fillText(status, left, line)
          left += 92
        }
        ctx.fillStyle = COLOR.terminalText
        ctx.fillText(key ? i18n.t(key) : (text ?? ''), left, line)
      }
    })
  }
}

// Shapes

function fillRound(ctx: Ctx, { x, y, w, h }: Box, radius: number): void {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
}

function strokeCross(ctx: Ctx, x: number, y: number, reach: number, color: string): void {
  ctx.strokeStyle = color
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x - reach, y - reach)
  ctx.lineTo(x + reach, y + reach)
  ctx.moveTo(x + reach, y - reach)
  ctx.lineTo(x - reach, y + reach)
  ctx.stroke()
}

function strokeChevron(ctx: Ctx, x: number, y: number, down: boolean, color: string): void {
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.beginPath()
  if (down) {
    ctx.moveTo(x - 4.5, y - 2)
    ctx.lineTo(x, y + 2.5)
    ctx.lineTo(x + 4.5, y - 2)
  } else {
    ctx.moveTo(x - 2, y - 4.5)
    ctx.lineTo(x + 2.5, y)
    ctx.lineTo(x - 2, y + 4.5)
  }
  ctx.stroke()
}

/** Minimise, maximise and close, each 46 wide as in Windows. */
function drawCaptionButtons(ctx: Ctx, right: number, top: number, height: number, color: string): void {
  const y = top + height / 2
  ctx.strokeStyle = color
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(right - 120, y)
  ctx.lineTo(right - 110, y)
  ctx.roundRect(right - 74, y - 5, 10, 10, 1.5)
  ctx.stroke()
  strokeCross(ctx, right - 23, y, 5, color)
}

/** Translucent ribbons that fold around one point, like the Windows 11 bloom. */
function drawWallpaper(ctx: Ctx): void {
  ctx.fillStyle = COLOR.wallpaper
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  const cx = 1180
  const cy = 640
  const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 1050)
  glow.addColorStop(0, 'rgba(22, 84, 190, 0.55)')
  glow.addColorStop(0.5, 'rgba(14, 46, 110, 0.28)')
  glow.addColorStop(1, 'rgba(10, 16, 29, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  const folds = 13
  for (let index = 0; index < folds; index += 1) {
    const share = index / (folds - 1)
    const length = 760 - Math.abs(share - 0.45) * 330
    const width = 190 + 90 * Math.sin(share * Math.PI)
    ctx.save()
    ctx.translate(cx, cy + 90)
    ctx.rotate(-2.55 + share * 4.25 - Math.PI / 2 + 0.75)
    const sheen = ctx.createLinearGradient(0, -width * 0.6, length, width * 0.5)
    sheen.addColorStop(0, 'rgba(8, 34, 96, 0.5)')
    sheen.addColorStop(0.45, `rgba(${20 + index * 2}, ${88 + index * 5}, 214, 0.42)`)
    sheen.addColorStop(0.8, 'rgba(62, 158, 240, 0.4)')
    sheen.addColorStop(1, 'rgba(120, 206, 255, 0.5)')
    ctx.fillStyle = sheen
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(length * 0.25, -width * 1.1, length * 0.8, -width * 1.05, length, -width * 0.15)
    ctx.bezierCurveTo(length * 1.03, width * 0.32, length * 0.72, width * 0.18, length * 0.5, width * 0.42)
    ctx.bezierCurveTo(length * 0.3, width * 0.62, length * 0.1, width * 0.3, 0, 0)
    ctx.fill()
    // A thin bright lip along the fold's outer edge.
    ctx.strokeStyle = 'rgba(150, 214, 255, 0.16)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
  }

  const shade = ctx.createRadialGradient(cx, cy, 420, cx, cy, 1400)
  shade.addColorStop(0, 'rgba(10, 16, 29, 0)')
  shade.addColorStop(1, 'rgba(10, 16, 29, 0.85)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
}

// Taskbar

function drawTaskbar(ctx: Ctx): void {
  const { x, y, w, h } = TASKBAR
  const middle = y + h / 2
  ctx.fillStyle = COLOR.mica
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = COLOR.hairline
  ctx.fillRect(x, y, w, 1)

  // Weather.
  ctx.fillStyle = '#F6B73C'
  ctx.beginPath()
  ctx.arc(32, middle - 4, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#DDE3EA'
  ctx.beginPath()
  ctx.arc(31, middle + 5, 5.5, 0, Math.PI * 2)
  ctx.arc(39, middle + 2, 7, 0, Math.PI * 2)
  ctx.arc(46, middle + 6, 4.5, 0, Math.PI * 2)
  ctx.rect(31, middle + 4, 15, 6.5)
  ctx.fill()
  ctx.textAlign = 'left'
  ctx.fillStyle = COLOR.text
  ctx.font = ui(16)
  ctx.fillText('27°C', 62, middle + 6)

  // Start, search and the pinned apps, centred as one group.
  const slot = 48
  const search = 190
  const apps: readonly { glyph: Glyph; active?: boolean; open?: boolean }[] = [
    { glyph: drawTaskView },
    { glyph: (c, left, top) => drawFolder(c, left, top, 26) },
    { glyph: drawBrowser },
    { glyph: (c, left, top) => drawCodeIcon(c, left + 1, top + 1, 24), open: true },
    { glyph: (c, left, top) => drawTerminalIcon(c, left, top, 26), active: true },
  ]
  let left = Math.round((w - (slot + search + 12 + apps.length * slot)) / 2)
  const start = ctx.createLinearGradient(left + 12, middle - 12, left + 36, middle + 12)
  start.addColorStop(0, '#7FD8FF')
  start.addColorStop(1, '#0A84E0')
  ctx.fillStyle = start
  for (const dx of [12, 24.75]) {
    for (const dy of [-11.75, 1]) fillRound(ctx, { x: left + dx, y: middle + dy, w: 11.25, h: 11.25 }, 1)
  }
  left += slot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)'
  fillRound(ctx, { x: left + 2, y: middle - 17, w: search, h: 34 }, 17)
  ctx.strokeStyle = COLOR.hairline
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.strokeStyle = COLOR.text
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.arc(left + 24, middle - 1.5, 5.5, 0, Math.PI * 2)
  ctx.moveTo(left + 28, middle + 2.5)
  ctx.lineTo(left + 32, middle + 6.5)
  ctx.stroke()
  ctx.fillStyle = COLOR.muted
  ctx.font = ui(16)
  ctx.fillText('Search', left + 44, middle + 5.5)
  left += search + 12
  for (const { glyph, active, open } of apps) {
    if (active) {
      ctx.fillStyle = COLOR.hover
      fillRound(ctx, { x: left + 3, y: y + 4, w: slot - 6, h: h - 8 }, 5)
    }
    glyph(ctx, left + 11, middle - 13)
    if (active || open) {
      ctx.fillStyle = active ? COLOR.accent : COLOR.muted
      const pill = active ? 18 : 7
      fillRound(ctx, { x: left + slot / 2 - pill / 2, y: y + h - 5, w: pill, h: 3 }, 1.5)
    }
    left += slot
  }

  // Tray, up to where `drawClock` writes the time and date.
  const right = w - 126
  ctx.strokeStyle = COLOR.text
  ctx.lineWidth = 1.7
  ctx.beginPath()
  ctx.moveTo(right - 155, middle + 2.5)
  ctx.lineTo(right - 150, middle - 2.5)
  ctx.lineTo(right - 145, middle + 2.5)
  ctx.stroke()
  ctx.fillStyle = COLOR.text
  ctx.font = ui(15)
  ctx.textAlign = 'left'
  ctx.fillText('ENG', right - 122, middle + 5.5)
  const wifi = right - 64
  for (const radius of [5.5, 10, 14.5]) {
    ctx.beginPath()
    ctx.arc(wifi, middle + 8, radius, -Math.PI * 0.75, -Math.PI * 0.25)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(wifi, middle + 7, 1.8, 0, Math.PI * 2)
  ctx.fill()
  const speaker = right - 34
  ctx.beginPath()
  ctx.moveTo(speaker, middle - 3)
  ctx.lineTo(speaker + 4, middle - 3)
  ctx.lineTo(speaker + 9, middle - 8)
  ctx.lineTo(speaker + 9, middle + 8)
  ctx.lineTo(speaker + 4, middle + 3)
  ctx.lineTo(speaker, middle + 3)
  ctx.closePath()
  ctx.moveTo(speaker + 13 + 0.7, middle - 3.7)
  ctx.arc(speaker + 10, middle, 5.2, -Math.PI / 4, Math.PI / 4)
  ctx.moveTo(speaker + 10 + 6.6, middle - 6.6)
  ctx.arc(speaker + 10, middle, 9.3, -Math.PI / 4, Math.PI / 4)
  ctx.stroke()
}

// Icons, each drawn from its top left corner

function drawBin(ctx: Ctx, x: number, y: number): void {
  const glass = ctx.createLinearGradient(x + 8, y, x + 40, y + 46)
  glass.addColorStop(0, 'rgba(226, 238, 250, 0.92)')
  glass.addColorStop(1, 'rgba(128, 164, 200, 0.82)')
  ctx.fillStyle = glass
  ctx.beginPath()
  ctx.moveTo(x + 7, y + 8)
  ctx.lineTo(x + 41, y + 8)
  ctx.lineTo(x + 36, y + 46)
  ctx.lineTo(x + 12, y + 46)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#F4F8FC'
  fillRound(ctx, { x: x + 4, y: y + 3, w: 40, h: 6 }, 3)
  // Three arrows chasing each other, simplified to a broken ring.
  ctx.strokeStyle = '#1E78D0'
  ctx.lineWidth = 3.4
  for (let index = 0; index < 3; index += 1) {
    const from = -Math.PI / 2 + (index * Math.PI * 2) / 3
    ctx.beginPath()
    ctx.arc(x + 24, y + 28, 8, from + 0.3, from + 1.75)
    ctx.stroke()
  }
}

function drawFolder(ctx: Ctx, x: number, y: number, size: number): void {
  const u = size / 48
  ctx.fillStyle = COLOR.folderBack
  ctx.beginPath()
  ctx.roundRect(x + 3 * u, y + 7 * u, 20 * u, 14 * u, 3 * u)
  ctx.roundRect(x + 3 * u, y + 11 * u, 42 * u, 28 * u, 3 * u)
  ctx.fill()
  const front = ctx.createLinearGradient(x, y + 16 * u, x, y + 42 * u)
  front.addColorStop(0, '#FFDC7C')
  front.addColorStop(1, COLOR.folder)
  ctx.fillStyle = front
  fillRound(ctx, { x: x + 3 * u, y: y + 16 * u, w: 42 * u, h: 26 * u }, 3 * u)
  ctx.fillStyle = '#3D9BE9'
  fillRound(ctx, { x: x + 15 * u, y: y + 34 * u, w: 18 * u, h: 8 * u }, 2 * u)
}

function drawTerminalIcon(ctx: Ctx, x: number, y: number, size: number): void {
  const u = size / 48
  ctx.fillStyle = '#2A2D33'
  fillRound(ctx, { x: x + 3 * u, y: y + 5 * u, w: 42 * u, h: 38 * u }, 6 * u)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.lineWidth = 1.5 * u
  ctx.stroke()
  ctx.fillStyle = '#4A4E57'
  ctx.beginPath()
  ctx.roundRect(x + 3 * u, y + 5 * u, 42 * u, 8 * u, [6 * u, 6 * u, 0, 0])
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 3.4 * u
  ctx.beginPath()
  ctx.moveTo(x + 12 * u, y + 20 * u)
  ctx.lineTo(x + 20 * u, y + 27 * u)
  ctx.lineTo(x + 12 * u, y + 34 * u)
  ctx.moveTo(x + 25 * u, y + 34 * u)
  ctx.lineTo(x + 35 * u, y + 34 * u)
  ctx.stroke()
}

function drawDocument(ctx: Ctx, x: number, y: number, label: string, color: string): void {
  ctx.fillStyle = COLOR.paper
  ctx.beginPath()
  ctx.moveTo(x + 9, y + 2)
  ctx.lineTo(x + 30, y + 2)
  ctx.lineTo(x + 40, y + 12)
  ctx.lineTo(x + 40, y + 46)
  ctx.lineTo(x + 9, y + 46)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#B9C0C9'
  ctx.beginPath()
  ctx.moveTo(x + 30, y + 2)
  ctx.lineTo(x + 40, y + 12)
  ctx.lineTo(x + 30, y + 12)
  ctx.closePath()
  ctx.fill()
  for (const line of [18, 23]) ctx.fillRect(x + 15, y + line, 19, 2)
  ctx.fillStyle = color
  fillRound(ctx, { x: x + 5, y: y + 28, w: 32, h: 14 }, 2.5)
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.font = ui(11, 600)
  ctx.fillText(label, x + 21, y + 39)
}

function drawTaskView(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
  fillRound(ctx, { x: x + 9, y: y + 3, w: 15, h: 15 }, 2.5)
  ctx.fillStyle = '#E8EBEF'
  fillRound(ctx, { x: x + 2, y: y + 8, w: 15, h: 15 }, 2.5)
}

/** A plain blue and green swirl, not any one browser's logo. */
function drawBrowser(ctx: Ctx, x: number, y: number): void {
  const disc = ctx.createLinearGradient(x, y + 24, x + 26, y + 2)
  disc.addColorStop(0, '#0B57A8')
  disc.addColorStop(0.55, '#1E9BE0')
  disc.addColorStop(1, '#5AD07E')
  ctx.fillStyle = disc
  ctx.beginPath()
  ctx.arc(x + 13, y + 13, 11.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(x + 14.5, y + 14.5, 5.5, Math.PI * 0.9, Math.PI * 2.15)
  ctx.stroke()
}

function drawCodeIcon(ctx: Ctx, x: number, y: number, size: number): void {
  const u = size / 24
  ctx.strokeStyle = '#2C9FE8'
  ctx.lineWidth = 3.2 * u
  ctx.beginPath()
  ctx.moveTo(x + 17 * u, y + 3 * u)
  ctx.lineTo(x + 3 * u, y + 15 * u)
  ctx.moveTo(x + 3 * u, y + 9 * u)
  ctx.lineTo(x + 17 * u, y + 21 * u)
  ctx.stroke()
  ctx.fillStyle = '#1177C8'
  ctx.beginPath()
  ctx.moveTo(x + 16 * u, y + 1.5 * u)
  ctx.lineTo(x + 22.5 * u, y + 4.5 * u)
  ctx.lineTo(x + 22.5 * u, y + 19.5 * u)
  ctx.lineTo(x + 16 * u, y + 22.5 * u)
  ctx.closePath()
  ctx.fill()
}

function drawUbuntuMark(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = '#E2562B'
  ctx.beginPath()
  ctx.arc(x, y, 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(x, y, 4, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  for (const turn of [0, 1, 2]) {
    const angle = Math.PI + (turn * Math.PI * 2) / 3
    ctx.beginPath()
    ctx.arc(x + Math.cos(angle) * 5.4, y + Math.sin(angle) * 5.4, 1.7, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** The Windows arrow at its usual size, about 13 by 21 units. */
function drawCursor(ctx: Ctx, scale: number): void {
  const { x, y } = CURSOR
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (const [dx, dy] of [
    [0, 0],
    [0, 18.6],
    [4.3, 14.6],
    [7.1, 21.2],
    [10.1, 19.9],
    [7.4, 13.5],
    [13.2, 13.2],
  ]) {
    ctx.lineTo(x + dx, y + dy)
  }
  ctx.closePath()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = 4 * scale
  ctx.shadowOffsetX = 1.5 * scale
  ctx.shadowOffsetY = 2 * scale
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = '#101010'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

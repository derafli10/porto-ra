import type { TermText } from '../data/localized'
import type { ArchitectureDiagram, DiagramLink, DiagramNode } from '../data/portfolio-types'
import { i18n } from '../i18n/I18nManager'
import { svgElement } from './dom'
import { appendText } from './text'

/**
 * compact: titles only, for a card. wide: three lanes with labels. tall: one column for
 * phones, where a scaled-down wide version would be unreadable.
 */
export type DiagramVariant = 'compact' | 'wide' | 'tall'

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const WIDE = { lane: 320, box: { w: 220, h: 72 }, pitch: 108, top: 56, title: 16, port: 20, step: 16 }
const COMPACT = { lane: 192, box: { w: 148, h: 44 }, pitch: 64, top: 8, title: 14, port: 13, step: 10 }
/** Cards reserve this many rows, so titles line up whatever each diagram holds. */
const COMPACT_ROWS = 3
const TALL = { width: 328, left: 56, boxH: 60, gap: 28, laneGap: 36, track: 9 }
const ARROW = 7

export function createDiagram(
  diagram: ArchitectureDiagram,
  variant: DiagramVariant,
  described = false,
): SVGSVGElement {
  const svg = variant === 'tall' ? drawTall(diagram) : drawLanes(diagram, variant)
  if (described) {
    svg.setAttribute('role', 'img')
    i18n.bindAttribute(svg, 'aria-label', () => describeDiagram(diagram))
  } else svg.setAttribute('aria-hidden', 'true')
  return svg
}

function createRoot(width: number, height: number, variant: string): SVGSVGElement {
  return svgElement('svg', {
    class: `diagram diagram--${variant}`,
    viewBox: `0 0 ${width} ${height}`,
  })
}

function svgText(attributes: Record<string, string | number>, text: TermText): SVGTextElement {
  const node = svgElement('text', attributes)
  appendText(node, () => i18n.localize(text))
  return node
}

function arrowRight(x: number, y: number): SVGPathElement {
  return svgElement('path', {
    class: 'diagram__arrow',
    d: `M${x} ${y}l${-ARROW} ${-ARROW / 1.6}v${(ARROW * 2) / 1.6}z`,
  })
}

function arrowDown(x: number, y: number): SVGPathElement {
  return svgElement('path', {
    class: 'diagram__arrow',
    d: `M${x} ${y}l${-ARROW / 1.6} ${-ARROW}h${(ARROW * 2) / 1.6}z`,
  })
}

function drawBox(svg: SVGSVGElement, box: Box, node: DiagramNode, size: number, extra?: TermText): void {
  svg.append(
    svgElement('rect', { class: 'diagram__box', x: box.x, y: box.y, width: box.w, height: box.h }),
  )
  const middle = box.y + box.h / 2
  svg.append(
    svgText(
      {
        class: 'diagram__title',
        x: box.x + 14,
        y: extra ? middle - 4 : middle + size * 0.35,
        'font-size': size,
      },
      node.title,
    ),
  )
  if (extra) {
    svg.append(
      svgText(
        { class: 'diagram__detail', x: box.x + 14, y: middle + 17, 'font-size': 14 },
        extra,
      ),
    )
  }
}

function drawLanes(
  { lanes, nodes, links }: ArchitectureDiagram,
  variant: 'compact' | 'wide',
): SVGSVGElement {
  const size = variant === 'wide' ? WIDE : COMPACT
  const rows = Math.max(...nodes.map((node) => node.row)) + 1
  // Outer lanes sit flush with the edges, so the drawing aligns with the text around it.
  const width = size.lane * 2 + size.box.w + 2
  const drawnRows = variant === 'compact' ? Math.max(rows, COMPACT_ROWS) : rows
  const height = size.top + (drawnRows - 1) * size.pitch + size.box.h + 8
  const top = size.top + ((drawnRows - rows) * size.pitch) / 2
  const svg = createRoot(width, height, variant)
  const boxes = new Map<string, Box>(
    nodes.map((node) => [
      node.id,
      { x: 1 + node.lane * size.lane, y: top + node.row * size.pitch, ...size.box },
    ]),
  )

  if (variant === 'wide') {
    for (const [index, lane] of lanes.entries()) {
      const x = 1 + index * size.lane
      svg.append(
        svgText({ class: 'diagram__lane', x, y: 20, 'font-size': 15 }, lane),
        svgElement('path', { class: 'diagram__rule', d: `M${x} 34h${size.box.w}` }),
      )
    }
  }

  for (const link of links) drawLink(svg, link, links, boxes, variant)
  for (const node of nodes) {
    const box = boxes.get(node.id)
    if (box) drawBox(svg, box, node, size.title, variant === 'wide' ? node.detail : undefined)
  }
  return svg
}

function drawLink(
  svg: SVGSVGElement,
  link: DiagramLink,
  links: readonly DiagramLink[],
  boxes: ReadonlyMap<string, Box>,
  variant: 'compact' | 'wide',
): void {
  const from = boxes.get(link.from)
  const to = boxes.get(link.to)
  if (!from || !to) {
    if (import.meta.env.DEV) console.warn(`[diagram] Unknown node in ${link.from} -> ${link.to}`)
    return
  }
  if (from.x === to.x) {
    const down = to.y > from.y
    const x = from.x + from.w / 2
    const start = down ? from.y + from.h : from.y
    const end = down ? to.y : to.y + to.h
    svg.append(svgElement('path', { class: 'diagram__link', d: `M${x} ${start}V${end}` }))
    if (down) svg.append(arrowDown(x, end))
    if (link.label && variant === 'wide') addLinkLabel(svg, x + 12, (start + end) / 2 + 5, link.label, 'start')
    return
  }
  // Level links run centre to centre. Others leave and arrive on the side they come
  // from, and turn at a column set by their row, so no two links share a line.
  const size = variant === 'wide' ? WIDE : COMPACT
  const direction = Math.sign(to.y - from.y)
  const startX = from.x + from.w
  const startY = from.y + from.h / 2 + direction * size.port
  const endY = to.y + to.h / 2 - direction * size.port
  const turn = (startX + to.x) / 2 - direction * (size.step / 2)
  svg.append(
    svgElement('path', { class: 'diagram__link', d: `M${startX} ${startY}H${turn}V${endY}H${to.x}` }),
    arrowRight(to.x, endY),
  )
  if (!link.label || variant === 'compact') return
  // Above the line, unless the line is climbing or another one climbs from the same box.
  const climbs = links.some((other) => other.from === link.from && (boxes.get(other.to)?.y ?? from.y) < from.y)
  const labelY = climbs ? endY + 20 : endY - 10
  addLinkLabel(svg, (startX + to.x) / 2, labelY, link.label, 'middle')
}

function addLinkLabel(svg: SVGSVGElement, x: number, y: number, text: TermText, anchor: string): void {
  svg.append(
    svgText(
      { class: 'diagram__label', x, y, 'font-size': 14, 'text-anchor': anchor },
      text,
    ),
  )
}

/** Boxes in reading order. Neighbours join directly, the rest route along the left edge. */
function drawTall({ lanes, nodes, links }: ArchitectureDiagram): SVGSVGElement {
  const { width, left, boxH, gap, laneGap, track } = TALL
  const boxes = new Map<string, Box>()
  const headings: { y: number; text: TermText }[] = []
  const ordered: DiagramNode[] = []
  let y = 0
  for (const [index, lane] of lanes.entries()) {
    y += index === 0 ? 16 : laneGap
    headings.push({ y, text: lane })
    y += 14
    const inLane = nodes.filter((node) => node.lane === index).sort((a, b) => a.row - b.row)
    for (const [position, node] of inLane.entries()) {
      if (position > 0) y += gap
      boxes.set(node.id, { x: left, y, w: width - left - 1, h: boxH })
      ordered.push(node)
      y += boxH
    }
  }

  const svg = createRoot(width, y + 4, 'tall')
  for (const heading of headings) {
    svg.append(
      svgText({ class: 'diagram__lane', x: left, y: heading.y, 'font-size': 15 }, heading.text),
    )
  }
  for (const [index, link] of links.entries()) {
    const from = boxes.get(link.from)
    const to = boxes.get(link.to)
    if (!from || !to) continue
    // Each link gets its own vertical track and its own place on both boxes: arrivals
    // from the top down, departures from the bottom up.
    const earlier = links.slice(0, index)
    const x = left - 14 - (index % 5) * track
    const startY = from.y + boxH - 10 - earlier.filter((other) => other.from === link.from).length * 10
    const endY = to.y + 12 + earlier.filter((other) => other.to === link.to).length * 12
    svg.append(
      svgElement('path', { class: 'diagram__link', d: `M${left} ${startY}H${x}V${endY}H${left}` }),
      arrowRight(left, endY),
    )
  }
  for (const node of ordered) {
    const box = boxes.get(node.id)
    if (box) drawBox(svg, box, node, 16, node.detail)
  }
  return svg
}

/** The same content as a sentence per link, for screen readers. */
function describeDiagram({ nodes, links }: ArchitectureDiagram): string {
  const title = (id: string): string =>
    i18n.localize(nodes.find((node) => node.id === id)?.title ?? id)
  return links
    .map(({ from, to, label }) => {
      const link = i18n.t('diagram.link', { from: title(from), to: title(to) })
      return label ? `${link} (${i18n.localize(label)})` : link
    })
    .join('. ')
}

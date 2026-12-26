import type { EventBus } from '../core/EventBus'
import type { AppEvents } from '../core/events'
import type { HotspotId } from '../core/hotspots'
import { HOTSPOT_CONTENT } from '../data/hotspots'
import { localize } from '../data/localized'
import { findFeatured } from '../data/portfolio-data'
import { element } from './dom'

/** Preferred length of the line between object and card, and the shortest that reads. */
const LEADER = 48
const LEADER_MIN = 24
const EDGE = 24
/** Where on the card, from its top, the line arrives. */
const CARD_INSET = 32

interface Card {
  root: HTMLElement
  body: HTMLElement
  width: number
  height: number
  visible: boolean
  last: AppEvents['hotspot:project'] | null
}

/** HTML cards that follow projected points. Knows screen pixels, nothing about 3D. */
export class HotspotManager {
  private readonly bus: EventBus
  private readonly layer = element('div', 'hotspots')
  private readonly cards: Readonly<Record<HotspotId, Card>>
  private readonly unsubscribe: () => void
  private viewport = { width: 0, height: 0 }

  constructor(container: HTMLElement, bus: EventBus) {
    this.bus = bus
    this.cards = { homelab: this.createCard('homelab'), stm32: this.createCard('stm32') }
    container.append(this.layer)
    this.measureViewport()
    this.unsubscribe = bus.on('hotspot:project', this.handleProject)
    window.addEventListener('resize', this.handleResize)
  }

  dispose(): void {
    this.unsubscribe()
    window.removeEventListener('resize', this.handleResize)
    this.layer.remove()
  }

  private createCard(id: HotspotId): Card {
    const content = HOTSPOT_CONTENT[id]
    const root = element('section', 'hotspot')
    root.dataset.hotspot = id
    root.dataset.visible = 'false'

    const leader = element('span', 'hotspot__leader')
    leader.setAttribute('aria-hidden', 'true')

    const title = element('h2', 'hotspot__title', localize(content.title))
    title.id = `hotspot-${id}-title`
    root.setAttribute('aria-labelledby', title.id)

    const tags = element('ul', 'hotspot__tags')
    for (const tag of content.tags) tags.append(element('li', 'hotspot__tag', tag))

    const body = element('div', 'hotspot__card')
    body.append(
      element('p', 'hotspot__label', localize(content.label)),
      title,
      element('p', 'hotspot__summary', localize(content.summary)),
      tags,
    )
    if (findFeatured(content.caseStudy)) {
      const button = element('button', 'hotspot__action', 'View case study')
      button.type = 'button'
      button.addEventListener('click', () => {
        this.bus.emit('portfolio:open-case-study', { id: content.caseStudy })
      })
      body.append(button)
    }
    root.append(leader, body)
    this.layer.append(root)
    return { root, body, width: 0, height: 0, visible: false, last: null }
  }

  private readonly handleProject = (hotspot: AppEvents['hotspot:project']): void => {
    const card = this.cards[hotspot.id]
    card.last = hotspot
    if (hotspot.visible) {
      // Read layout once per appearance, never while following the object.
      if (!card.visible) this.measureCard(card)
      this.place(card, hotspot.x, hotspot.y)
    }
    if (hotspot.visible === card.visible) return
    card.visible = hotspot.visible
    card.root.dataset.visible = String(hotspot.visible)
  }

  private place({ root, width, height }: Card, x: number, y: number): void {
    const leader = Math.min(LEADER, this.viewport.width - EDGE - width - x)
    const docked = leader < LEADER_MIN
    if ((root.dataset.docked === 'true') !== docked) root.dataset.docked = String(docked)
    if (docked) {
      root.style.transform = ''
      return
    }
    const top = Math.min(Math.max(y - CARD_INSET, EDGE), this.viewport.height - EDGE - height)
    root.style.transform = `translate3d(${x}px, ${y}px, 0)`
    root.style.setProperty('--hotspot-leader', `${leader}px`)
    root.style.setProperty('--hotspot-offset', `${top - y}px`)
  }

  /** Measured undocked, since docking stretches the card to the window. */
  private measureCard(card: Card): void {
    card.root.dataset.docked = 'false'
    card.width = card.body.offsetWidth
    card.height = card.body.offsetHeight
  }

  private measureViewport(): void {
    const { clientWidth, clientHeight } = document.documentElement
    this.viewport = { width: clientWidth, height: clientHeight }
  }

  private readonly handleResize = (): void => {
    this.measureViewport()
    for (const card of Object.values(this.cards)) {
      if (!card.visible || !card.last) continue
      this.measureCard(card)
      this.place(card, card.last.x, card.last.y)
    }
  }
}

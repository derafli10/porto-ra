import { isProfileState } from '../core/AppStateMachine'
import type { AppState } from '../core/AppStateMachine'
import type { EventBus } from '../core/EventBus'
import type { FeaturedId } from '../data/portfolio-types'
import { PROFILE } from '../data/profile'
import { createAchievements } from './AchievementsCatalog'
import { CaseStudyModal } from './CaseStudyModal'
import { element } from './dom'
import { createFeaturedProjects } from './FeaturedProjects'
import { createProjectCatalog } from './ProjectCatalog'
import { TransitionWipe } from './TransitionWipe'

/** Pause between wheel events that marks a new gesture rather than leftover momentum. */
const GESTURE_GAP_MS = 160
const WHEEL_TO_LEAVE = 80
const TOUCH_TO_LEAVE = 72
const LINE_HEIGHT = 16
/** Longest that momentum from the 3D scroll is kept from moving the profile. */
const SETTLE_MS = 600

type Theme = 'evil' | 'elegant'

/** The 2D profile page. Skills and Contact are empty shells until Step 5A. */
export class ProfileOverlay {
  private readonly bus: EventBus
  private readonly background: readonly HTMLElement[]
  private readonly focusOnClose: HTMLElement
  private readonly wipe: TransitionWipe
  private readonly unsubscribers: ReadonlyArray<() => void>

  private readonly root = element('div', 'profile')
  private readonly heading = element('h1', 'profile__name', PROFILE.name)
  private readonly back = element('button', 'profile__back', '3D workspace')

  private readonly caseStudy: CaseStudyModal

  private open = false
  private pendingCase: FeaturedId | null = null
  private canLeave = true
  private reducedMotion = false
  private openedAt = 0
  private lastWheelAt = 0
  private pulled = 0
  private startedAtTop = false
  private touchY = 0

  /** `background` is everything the profile covers. */
  constructor(
    container: HTMLElement,
    background: readonly HTMLElement[],
    focusOnClose: HTMLElement,
    bus: EventBus,
  ) {
    this.bus = bus
    this.background = background
    this.focusOnClose = focusOnClose
    this.build()
    this.caseStudy = new CaseStudyModal(this.root)
    container.append(this.root)
    this.wipe = new TransitionWipe(container)

    this.back.addEventListener('click', this.leave)
    this.root.addEventListener('wheel', this.handleWheel, { passive: false })
    this.root.addEventListener('touchstart', this.handleTouchStart, { passive: true })
    this.root.addEventListener('touchmove', this.handleTouchMove, { passive: true })
    this.unsubscribers = [
      bus.on('state:change', ({ from, to }) => this.handleState(from, to)),
      bus.on('portfolio:open-case-study', ({ id }) => this.openCaseStudy(id)),
      bus.on('motion:change', ({ reduced }) => {
        this.reducedMotion = reduced
      }),
      bus.on('scene:unavailable', () => {
        this.canLeave = false
        this.back.hidden = true
      }),
    ]
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe()
    this.wipe.dispose()
    this.caseStudy.dispose()
    this.setBackground(true)
    this.root.remove()
  }

  private build(): void {
    const { root } = this
    root.hidden = true
    // Lenis blocks wheel and touch while stopped; this part scrolls natively.
    root.setAttribute('data-lenis-prevent', '')
    this.back.type = 'button'
    this.heading.tabIndex = -1

    const header = element('header', 'profile__header')
    header.append(element('p', 'profile__brand', PROFILE.brand), this.back)

    const main = element('main', 'profile__main')
    const hero = element('div', 'profile__hero')
    hero.append(
      this.heading,
      element('p', 'profile__role', PROFILE.role),
      element('p', 'profile__study', PROFILE.study),
    )
    // PRD 04's order. A catalog with nothing published yet is left out.
    for (const part of [
      hero,
      this.emptySection(PROFILE.skills),
      createFeaturedProjects((id) => this.caseStudy.open(id)),
      createProjectCatalog(),
      createAchievements(),
      this.emptySection(PROFILE.contact),
    ]) {
      if (part) main.append(part)
    }
    root.append(header, main)
  }

  private emptySection({ id, title }: { id: string; title: string }): HTMLElement {
    const section = element('section', 'profile__section')
    section.id = id
    const heading = element('h2', 'profile__section-title', title)
    heading.id = `${id}-title`
    section.setAttribute('aria-labelledby', heading.id)
    section.append(heading)
    return section
  }

  private openCaseStudy(id: FeaturedId): void {
    if (this.open) {
      this.caseStudy.open(id)
      return
    }
    this.pendingCase = id
    this.bus.emit('portfolio:skip-to-elegant')
  }

  private handleState(from: AppState, to: AppState): void {
    const opening = isProfileState(to)
    if (opening) this.setTheme(to === 'PROFILE_EVIL' ? 'evil' : 'elegant')
    if (opening === isProfileState(from)) return
    this.open = opening

    const fromEvil = this.root.dataset.theme === 'evil'
    if (opening) {
      if (fromEvil && !this.reducedMotion) this.wipe.scan(this.show, this.afterOpen)
      else {
        this.show()
        this.wipe.fade(this.root, 0, this.reducedMotion, this.afterOpen)
      }
      return
    }
    this.pendingCase = null
    this.caseStudy.close()
    this.setBackground(true)
    if (fromEvil && !this.reducedMotion) this.wipe.scan(this.hide, () => {})
    else this.wipe.fade(this.root, 1, this.reducedMotion, this.hide)
  }

  private setTheme(theme: Theme): void {
    this.root.dataset.theme = theme
  }

  private readonly show = (): void => {
    this.root.hidden = false
    this.root.scrollTop = 0
    this.openedAt = performance.now()
    this.lastWheelAt = this.openedAt
    this.pulled = 0
    this.startedAtTop = false
    this.heading.focus({ preventScroll: true })
  }

  private readonly hide = (): void => {
    const hadFocus = this.root.contains(document.activeElement)
    this.root.hidden = true
    if (hadFocus) this.focusOnClose.focus({ preventScroll: true })
  }

  private readonly afterOpen = (): void => {
    if (!this.open) return
    this.setBackground(false)
    if (this.pendingCase) this.caseStudy.open(this.pendingCase)
    this.pendingCase = null
  }

  /** Hidden, the canvas costs the compositor nothing and cannot be tabbed into. */
  private setBackground(visible: boolean): void {
    for (const node of this.background) {
      node.inert = !visible
      node.style.visibility = visible ? '' : 'hidden'
    }
  }

  private readonly leave = (): void => {
    if (this.open && this.canLeave) this.bus.emit('portfolio:return-to-scene')
  }

  /** Scrolling up from the very top leaves, but only as a gesture that began there. */
  private readonly handleWheel = (event: WheelEvent): void => {
    // The dialog scrolls on its own; reaching its top must not leave the page.
    if (event.ctrlKey || this.caseStudy.isOpen) return
    const now = performance.now()
    const isNewGesture = now - this.lastWheelAt > GESTURE_GAP_MS
    this.lastWheelAt = now
    if (isNewGesture) {
      this.startedAtTop = this.root.scrollTop <= 0
      this.pulled = 0
      this.openedAt = -Infinity
    } else if (now - this.openedAt < SETTLE_MS) {
      event.preventDefault()
      return
    }
    if (!this.startedAtTop || event.deltaY >= 0 || this.root.scrollTop > 0) return
    this.pulled -= event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE_HEIGHT : event.deltaY
    if (this.pulled >= WHEEL_TO_LEAVE) this.leave()
  }

  private readonly handleTouchStart = (event: TouchEvent): void => {
    this.startedAtTop =
      !this.caseStudy.isOpen && this.root.scrollTop <= 0 && event.touches.length === 1
    this.touchY = event.touches[0].clientY
  }

  private readonly handleTouchMove = (event: TouchEvent): void => {
    if (!this.startedAtTop || this.root.scrollTop > 0) return
    if (event.touches[0].clientY - this.touchY >= TOUCH_TO_LEAVE) {
      this.startedAtTop = false
      this.leave()
    }
  }
}

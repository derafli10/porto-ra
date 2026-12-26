import { isProfileState } from '../core/AppStateMachine'
import type { AppState } from '../core/AppStateMachine'
import type { EventBus } from '../core/EventBus'
import type { Theme } from '../core/theme'
import type { FeaturedId } from '../data/portfolio-types'
import { i18n } from '../i18n/I18nManager'
import type { TextKey } from '../i18n/I18nManager'
import { RESTING_INTENSITY } from '../fx/CorruptPhotoCanvas'
import { createAchievements } from './AchievementsCatalog'
import { CaseStudyModal } from './CaseStudyModal'
import { element } from './dom'
import { createFeaturedProjects } from './FeaturedProjects'
import { ProfileHero } from './ProfileHero'
import { createProfileNav, goTo } from './ProfileNav'
import type { NavTarget } from './ProfileNav'
import { createContact, createSkills } from './profileSections'
import { createProjectCatalog } from './ProjectCatalog'
import { label } from './text'
import { ThemeSwitcher } from './ThemeSwitcher'
import { TransitionWipe } from './TransitionWipe'

/** Pause between wheel events that marks a new gesture rather than leftover momentum. */
const GESTURE_GAP_MS = 160
const WHEEL_TO_LEAVE = 80
const TOUCH_TO_LEAVE = 72
const LINE_HEIGHT = 16
/** Longest that momentum from the 3D scroll is kept from moving the profile. */
const SETTLE_MS = 600

/** To elegant: interference builds, the bar sweeps, the portrait clears. About 1.1 s. */
const BUILD_MS = 300
const SWEEP_MS = 400
const CLEAR_MS = 450
/** Back to evil: about 0.7 s. */
const SWEEP_BACK_MS = 300
const RELAPSE_MS = 400

/** The 2D profile page. */
export class ProfileOverlay {
  private readonly bus: EventBus
  private readonly background: readonly HTMLElement[]
  private readonly focusOnClose: HTMLElement
  private readonly wipe: TransitionWipe
  private readonly unsubscribers: ReadonlyArray<() => void>

  private readonly root = element('div', 'profile')
  private readonly hero: ProfileHero
  private readonly themeSwitcher: ThemeSwitcher
  private readonly back = label('button', 'profile__back', 'nav.scene')

  private readonly caseStudy: CaseStudyModal

  private open = false
  private switchTimer = 0
  private finishTheme: (() => void) | null = null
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
    this.themeSwitcher = new ThemeSwitcher(bus)
    this.hero = new ProfileHero({
      explore: () => {
        const target = this.root.querySelector<HTMLElement>('#case-studies, #projects')
        if (target) goTo(target)
      },
      restore: () => bus.emit('theme:set', { theme: 'elegant' }),
    })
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
        this.hero.portrait.setReducedMotion(reduced)
      }),
      bus.on('scene:unavailable', () => {
        this.canLeave = false
        this.back.hidden = true
      }),
    ]
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe()
    window.clearTimeout(this.switchTimer)
    this.wipe.dispose()
    this.caseStudy.dispose()
    this.hero.dispose()
    this.setBackground(true)
    this.root.remove()
  }

  private build(): void {
    const { root } = this
    root.hidden = true
    // Lenis blocks wheel and touch while stopped; this part scrolls natively.
    root.setAttribute('data-lenis-prevent', '')
    this.back.type = 'button'

    // PRD 04's order. A section with nothing published yet is left out.
    const parts: readonly [label: TextKey, section: HTMLElement | null][] = [
      ['nav.skills', createSkills()],
      ['nav.caseStudies', createFeaturedProjects((id) => this.caseStudy.open(id))],
      ['nav.projects', createProjectCatalog()],
      ['nav.education', createAchievements()],
      ['nav.contact', createContact()],
    ]
    const targets: NavTarget[] = []
    const main = element('main', 'profile__main')
    main.append(this.hero.root)
    for (const [name, section] of parts) {
      if (!section) continue
      main.append(section)
      targets.push({ section, label: name })
    }
    const footer = element('footer', 'profile__footer')
    footer.append(label('p', '', 'footer.fonts'))
    root.append(createProfileNav(targets, this.themeSwitcher.button, this.back), main, footer)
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
    this.settleTheme()
    const theme: Theme = to === 'PROFILE_EVIL' ? 'evil' : 'elegant'
    if (opening && isProfileState(from)) {
      this.switchTheme(theme)
      return
    }
    if (opening === isProfileState(from)) return
    this.open = opening
    if (opening) {
      this.applyTheme(theme)
      this.themeSwitcher.show(theme)
    }

    const isEvil = this.root.dataset.theme === 'evil'
    if (opening) {
      if (isEvil && !this.reducedMotion) this.wipe.scan(this.show, this.afterOpen)
      else {
        this.show()
        this.wipe.fade(this.root, 0, this.reducedMotion, this.afterOpen)
      }
      return
    }
    this.pendingCase = null
    this.caseStudy.close()
    this.setBackground(true)
    if (isEvil && !this.reducedMotion) this.wipe.scan(this.hide, () => {})
    else this.wipe.fade(this.root, 1, this.reducedMotion, this.hide)
  }

  /** The switch reacts at once; the page follows behind the bar. */
  private switchTheme(theme: Theme): void {
    const { portrait } = this.hero
    const { reducedMotion } = this
    this.themeSwitcher.show(theme)
    this.hero.clearRestored()

    const swap = (): void => {
      this.finishTheme = null
      this.root.dataset.theme = theme
      i18n.setTone(theme)
      if (!reducedMotion) portrait.setIntensity(1)
      if (theme === 'evil') portrait.rampTo(RESTING_INTENSITY, RELAPSE_MS)
      else {
        portrait.rampTo(0, CLEAR_MS)
        this.hero.announceRestored(reducedMotion)
      }
    }
    this.finishTheme = swap
    const sweep = (): void => {
      this.switchTimer = 0
      this.wipe.scan(swap, () => {}, {
        duration: theme === 'evil' ? SWEEP_BACK_MS : SWEEP_MS,
        theme,
        reducedMotion,
      })
    }
    if (theme === 'evil' || reducedMotion || !portrait.isShowing) {
      sweep()
      return
    }
    portrait.rampTo(1, BUILD_MS)
    this.switchTimer = window.setTimeout(sweep, BUILD_MS)
  }

  /** Finishes a theme change that is still under way before anything else starts. */
  private settleTheme(): void {
    if (this.switchTimer !== 0) {
      window.clearTimeout(this.switchTimer)
      this.switchTimer = 0
      this.finishTheme?.()
    }
    this.wipe.settleNow()
  }

  /** Sets a theme outright, for opening. */
  private applyTheme(theme: Theme): void {
    this.root.dataset.theme = theme
    i18n.setTone(theme)
    this.hero.portrait.setIntensity(theme === 'evil' ? RESTING_INTENSITY : 0)
  }

  private readonly show = (): void => {
    this.root.hidden = false
    this.root.scrollTop = 0
    this.openedAt = performance.now()
    this.lastWheelAt = this.openedAt
    this.pulled = 0
    this.startedAtTop = false
    this.hero.portrait.setActive(true)
    this.hero.heading.focus({ preventScroll: true })
  }

  private readonly hide = (): void => {
    const hadFocus = this.root.contains(document.activeElement)
    this.root.hidden = true
    this.hero.portrait.setActive(false)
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

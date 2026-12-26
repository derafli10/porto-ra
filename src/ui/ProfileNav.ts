import { localize } from '../data/localized'
import { HERO } from '../data/portfolio-data'
import { element } from './dom'

export interface NavTarget {
  section: HTMLElement
  label: string
}

/**
 * Brand, section links and the page's controls. On phones the links become a native
 * popover, which handles Escape and clicking away by itself.
 */
export function createProfileNav(
  targets: readonly NavTarget[],
  themeSwitch: HTMLElement,
  back: HTMLElement,
): HTMLElement {
  const header = element('header', 'nav')
  const menu = element('div', 'nav__menu')
  menu.id = 'profile-menu'
  menu.popover = 'auto'

  const nav = element('nav', 'nav__sections')
  nav.setAttribute('aria-label', 'Profile sections')
  const list = element('ul', 'nav__list')
  for (const { section, label } of targets) {
    const link = element('a', 'nav__link', label)
    link.href = `#${section.id}`
    link.addEventListener('click', (event) => {
      event.preventDefault()
      if (menu.matches(':popover-open')) menu.hidePopover()
      goTo(section)
    })
    const item = element('li', '')
    item.append(link)
    list.append(item)
  }
  nav.append(list)
  menu.append(nav, back)

  const toggle = element('button', 'nav__toggle', 'Menu')
  toggle.type = 'button'
  toggle.popoverTargetElement = menu

  const controls = element('div', 'nav__controls')
  controls.append(themeSwitch)
  if (HERO.cvUrl) {
    const cv = element('a', 'nav__cv', 'CV')
    cv.href = HERO.cvUrl
    cv.download = ''
    cv.setAttribute('aria-label', 'Download CV (PDF)')
    controls.append(cv)
  }
  controls.append(toggle, menu)
  header.append(element('p', 'nav__brand', localize(HERO.brand)), controls)
  return header
}

/** Scrolls inside the profile without touching the URL, then moves focus along. */
export function goTo(section: HTMLElement): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  const heading = section.querySelector('h2')
  if (!heading) return
  heading.tabIndex = -1
  heading.focus({ preventScroll: true })
}

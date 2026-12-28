import { HERO } from '../data/portfolio-data'
import type { TextKey } from '../i18n/I18nManager'
import { element } from './dom'
import { createLanguageSwitcher } from './LanguageSwitcher'
import { label as labelled, labelAttribute } from './text'

export interface NavTarget {
  section: HTMLElement
  label: TextKey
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
  labelAttribute(nav, 'aria-label', 'nav.label')
  const list = element('ul', 'nav__list')
  for (const { section, label } of targets) {
    const link = labelled('a', 'nav__link', label)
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
  menu.append(nav, back, createLanguageSwitcher())

  const toggle = labelled('button', 'nav__toggle', 'nav.menu')
  toggle.type = 'button'
  toggle.popoverTargetElement = menu

  const controls = element('div', 'nav__controls')
  controls.append(themeSwitch)
  if (HERO.cvUrl) {
    const cv = labelled('a', 'nav__cv', 'hero.cvShort')
    cv.href = HERO.cvUrl
    cv.download = ''
    labelAttribute(cv, 'aria-label', 'hero.cv')
    controls.append(cv)
  }
  controls.append(toggle, menu)
  const brand = element('a', 'nav__brand')
  brand.href = '#profile'
  labelAttribute(brand, 'aria-label', 'nav.top')
  brand.addEventListener('click', (event) => {
    event.preventDefault()
    goToTop(header)
  })
  header.append(brand, controls)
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

/** Back to the top of the profile, with focus on the name, as the brand promises. */
function goToTop(header: HTMLElement): void {
  const page = header.parentElement
  if (!page) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  page.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  page.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
}

import { localize } from '../data/localized'
import { CONTACT_LINKS, SKILL_GROUPS } from '../data/portfolio-data'
import { element } from './dom'

function createSection(id: string, title: string): HTMLElement {
  const section = element('section', 'profile__section')
  section.id = id
  const heading = element('h2', 'profile__section-title', title)
  heading.id = `${id}-title`
  section.setAttribute('aria-labelledby', heading.id)
  section.append(heading)
  return section
}

export function createSkills(): HTMLElement {
  const section = createSection('skills', 'Skills')
  const groups = element('div', 'skills')
  for (const { title, items } of SKILL_GROUPS) {
    const group = element('div', 'skills__group')
    const list = element('ul', 'skills__list')
    for (const item of items) list.append(element('li', '', item))
    group.append(element('h3', 'skills__title', localize(title)), list)
    groups.append(group)
  }
  section.append(groups)
  return section
}

/** Returns null until there is at least one way to get in touch. */
export function createContact(): HTMLElement | null {
  if (CONTACT_LINKS.length === 0) return null
  const section = createSection('contact', 'Contact')
  const list = element('ul', 'contact')
  for (const { label, text, href } of CONTACT_LINKS) {
    const item = element('li', 'contact__item')
    const link = element('a', 'contact__link', text)
    link.href = href
    if (!href.startsWith('mailto:')) {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.setAttribute('aria-label', `${text} (opens in a new tab)`)
    }
    item.append(element('span', 'contact__label', label), link)
    list.append(item)
  }
  section.append(list)
  return section
}

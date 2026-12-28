import { CONTACT_LINKS, EXPERIENCE, SKILL_GROUPS } from '../data/portfolio-data'
import { i18n } from '../i18n/I18nManager'
import type { TextKey } from '../i18n/I18nManager'
import { element } from './dom'
import { content, label as labelled } from './text'

function createSection(id: string, title: TextKey): HTMLElement {
  const section = element('section', 'profile__section')
  section.id = id
  const heading = labelled('h2', 'profile__section-title', title)
  heading.id = `${id}-title`
  section.setAttribute('aria-labelledby', heading.id)
  section.append(heading)
  return section
}

export function createSkills(): HTMLElement {
  const section = createSection('skills', 'skills.title')
  const groups = element('div', 'skills')
  for (const { title, items } of SKILL_GROUPS) {
    const group = element('div', 'skills__group')
    const list = element('ul', 'skills__list')
    for (const item of items) list.append(content('li', '', item))
    group.append(content('h3', 'skills__title', title), list)
    groups.append(group)
  }
  section.append(groups)
  return section
}

/** Returns null until there is at least one way to get in touch. */
export function createContact(): HTMLElement | null {
  if (CONTACT_LINKS.length === 0) return null
  const section = createSection('contact', 'contact.title')
  const list = element('ul', 'contact')
  for (const { label, text, href } of CONTACT_LINKS) {
    const item = element('li', 'contact__item')
    const link = element('a', 'contact__link', text)
    link.href = href
    if (!href.startsWith('mailto:')) {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      i18n.bindAttribute(link, 'aria-label', () => i18n.t('link.newTab', { label, title: text }))
    }
    item.append(element('span', 'contact__label', label), link)
    list.append(item)
  }
  section.append(list)
  return section
}

export function createExperience(): HTMLElement | null {
  if (EXPERIENCE.length === 0) return null
  const section = createSection('experience', 'experience.title')
  const list = element('ul', 'experience')
  for (const { role, organization, years, points } of EXPERIENCE) {
    const item = element('li', 'experience__item')
    const head = element('div', 'experience__head')
    head.append(
      content('h3', 'experience__role', role),
      element('p', 'experience__org', organization),
      content('p', 'experience__years', years),
    )
    const details = element('ul', 'experience__points')
    for (const point of points) details.append(content('li', '', point))
    item.append(head, details)
    list.append(item)
  }
  section.append(list)
  return section
}

import type { TermText } from '../data/localized'
import { CATEGORY_LABELS } from '../data/portfolio-data'
import type { ProjectCategory } from '../data/portfolio-types'
import { i18n } from '../i18n/I18nManager'
import { element, icon } from './dom'
import { appendText, label, labelAttribute } from './text'

/** Pieces shared by the featured cards, the case study and the catalogs. */

export function draftTag(): HTMLElement {
  return label('span', 'draft-tag', 'project.draft')
}

export function inProgressTag(): HTMLElement {
  return label('span', 'status-tag', 'project.inProgress')
}

export function stackList(stack: readonly string[]): HTMLElement {
  const list = element('ul', 'stack')
  labelAttribute(list, 'aria-label', 'project.stack')
  for (const item of stack) list.append(element('li', 'stack__item', item))
  return list
}

const prototypeLabel = (): string =>
  i18n.toned({ evil: 'project.prototype.evil', elegant: 'project.prototype.elegant' })

/** Year and category, for example "2026, Software". */
export function projectMeta(
  className: string,
  { year, category }: { year: string; category: ProjectCategory },
): HTMLElement {
  const node = element('p', className)
  appendText(node, () =>
    i18n.t('project.meta', { year, category: i18n.localize(CATEGORY_LABELS[category]) }),
  )
  return node
}

interface Linkable {
  title: TermText
  repoUrl?: string
  prototypeUrl?: string
}

/** Only the links that exist. Returns null when there are none. */
export function projectLinks({ title, repoUrl, prototypeUrl }: Linkable): HTMLElement | null {
  const links = element('div', 'links')
  for (const [text, url] of [
    [prototypeLabel, prototypeUrl],
    [() => i18n.t('project.source'), repoUrl],
  ] as const) {
    if (!url) continue
    const link = element('a', 'link-button')
    appendText(link, text)
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    i18n.bindAttribute(link, 'aria-label', () =>
      i18n.t('link.newTab', { label: text(), title: i18n.localize(title) }),
    )
    link.append(icon('external'))
    links.append(link)
  }
  return links.childElementCount > 0 ? links : null
}

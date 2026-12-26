import { localize } from '../data/localized'
import { element, icon } from './dom'

/** Pieces shared by the featured cards, the case study and the catalogs. */

export function draftTag(): HTMLElement {
  return element('span', 'draft-tag', 'Draft')
}

export function stackList(stack: readonly string[]): HTMLElement {
  const list = element('ul', 'stack')
  list.setAttribute('aria-label', 'Built with')
  for (const item of stack) list.append(element('li', 'stack__item', item))
  return list
}

interface Linkable {
  title: Parameters<typeof localize>[0]
  repoUrl?: string
  prototypeUrl?: string
}

/** Only the links that exist. Returns null when there are none. */
export function projectLinks({ title, repoUrl, prototypeUrl }: Linkable): HTMLElement | null {
  const links = element('div', 'links')
  for (const [text, url] of [
    ['Live prototype', prototypeUrl],
    ['Source code', repoUrl],
  ] as const) {
    if (!url) continue
    const link = element('a', 'link-button', text)
    link.href = url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.setAttribute('aria-label', `${text}: ${localize(title)} (opens in a new tab)`)
    link.append(icon('external'))
    links.append(link)
  }
  return links.childElementCount > 0 ? links : null
}

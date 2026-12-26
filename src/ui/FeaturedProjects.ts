import { localize } from '../data/localized'
import { CATEGORY_LABELS, FEATURED_PROJECTS } from '../data/portfolio-data'
import type { FeaturedId, FeaturedProject } from '../data/portfolio-types'
import { createDiagram } from './ArchitectureDiagram'
import { element } from './dom'
import { draftTag, stackList } from './projectParts'

/** Returns null when there is nothing to publish yet. */
export function createFeaturedProjects(open: (id: FeaturedId) => void): HTMLElement | null {
  if (FEATURED_PROJECTS.length === 0) return null
  const section = element('section', 'profile__section')
  section.id = 'case-studies'
  section.setAttribute('aria-labelledby', 'case-studies-title')
  const title = element('h2', 'profile__section-title', 'Case studies')
  title.id = 'case-studies-title'
  const grid = element('ul', 'cards')
  for (const project of FEATURED_PROJECTS) grid.append(createCard(project, open))
  section.append(title, grid)
  return section
}

function createCard(project: FeaturedProject, open: (id: FeaturedId) => void): HTMLElement {
  const item = element('li', 'card')
  const body = element('article', 'card__body')
  const figure = element('div', 'card__figure')
  figure.append(createDiagram(project.caseStudy.architecture, 'compact'))

  const text = element('div', 'card__text')
  const name = localize(project.title)
  const meta = element('p', 'card__meta', `${project.year}, ${localize(CATEGORY_LABELS[project.category])}`)
  if (project.draft) meta.append(draftTag())
  // Its click area covers the whole card, so there is one control and one tab stop.
  const button = element('button', 'card__open', 'View case study')
  button.type = 'button'
  button.setAttribute('aria-label', `View case study: ${name}`)
  button.setAttribute('aria-haspopup', 'dialog')
  button.addEventListener('click', () => open(project.id))
  text.append(
    element('h3', 'card__title', name),
    element('p', 'card__tagline', localize(project.tagline)),
    meta,
    stackList(project.stack),
    button,
  )
  body.append(figure, text)
  item.append(body)
  return item
}

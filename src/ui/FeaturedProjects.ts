import { FEATURED_PROJECTS } from '../data/portfolio-data'
import type { FeaturedId, FeaturedProject } from '../data/portfolio-types'
import { createDiagram } from './ArchitectureDiagram'
import { i18n } from '../i18n/I18nManager'
import { element } from './dom'
import { draftTag, projectMeta, stackList } from './projectParts'
import { content, label } from './text'

/** Returns null when there is nothing to publish yet. */
export function createFeaturedProjects(open: (id: FeaturedId) => void): HTMLElement | null {
  if (FEATURED_PROJECTS.length === 0) return null
  const section = element('section', 'profile__section')
  section.id = 'case-studies'
  section.setAttribute('aria-labelledby', 'case-studies-title')
  const title = label('h2', 'profile__section-title', 'case.title')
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
  const meta = projectMeta('card__meta', project)
  if (project.draft) meta.append(draftTag())
  // Its click area covers the whole card, so there is one control and one tab stop.
  const button = label('button', 'card__open', 'case.view')
  button.type = 'button'
  i18n.bindAttribute(button, 'aria-label', () =>
    i18n.t('case.viewNamed', { label: i18n.t('case.view'), title: i18n.localize(project.title) }),
  )
  button.setAttribute('aria-haspopup', 'dialog')
  button.addEventListener('click', () => open(project.id))
  text.append(
    content('h3', 'card__title', project.title),
    content('p', 'card__tagline', project.tagline),
    meta,
    stackList(project.stack),
    button,
  )
  body.append(figure, text)
  item.append(body)
  return item
}

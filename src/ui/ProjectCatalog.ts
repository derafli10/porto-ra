import { ARCHIVE_PROJECTS, CATEGORY_LABELS, FEATURED_PROJECTS } from '../data/portfolio-data'
import type { ArchiveProject, FeaturedId, FeaturedProject, ProjectCategory } from '../data/portfolio-types'
import { i18n } from '../i18n/I18nManager'
import { element } from './dom'
import { FilterGroup } from './FilterGroup'
import type { FilterOption } from './FilterGroup'
import { draftTag, inProgressTag, projectLinks, stackList } from './projectParts'
import { content, label } from './text'

const CATEGORIES: readonly ProjectCategory[] = [
  'software-fullstack',
  'embedded-hardware',
  'iot-homelab',
]

type Listed = ArchiveProject | FeaturedProject

/**
 * Every published project: the case studies first, each with a way into its write-up, then
 * the rest. Returns null when there is nothing to publish yet.
 */
export function createProjectCatalog(open: (id: FeaturedId) => void): HTMLElement | null {
  const projects: readonly Listed[] = [...FEATURED_PROJECTS, ...ARCHIVE_PROJECTS]
  if (projects.length === 0) return null
  const section = element('section', 'profile__section')
  section.id = 'projects'
  section.setAttribute('aria-labelledby', 'projects-title')
  const title = label('h2', 'profile__section-title', 'project.title')
  title.id = 'projects-title'

  const items = projects.map((project) => ({
    node: createEntry(project, open),
    value: project.category,
  }))
  const list = element('ul', 'entries')
  list.append(...items.map(({ node }) => node))
  const options: FilterOption<ProjectCategory>[] = [
    { value: 'all', label: () => i18n.t('filter.all') },
    ...CATEGORIES.map((value) => ({ value, label: () => i18n.localize(CATEGORY_LABELS[value]) })),
  ]
  const filter = new FilterGroup('filter.projects', options, items, [
    'count.projects.one',
    'count.projects.other',
  ])
  section.append(title, filter.root, list)
  return section
}

function createEntry(project: Listed, open: (id: FeaturedId) => void): HTMLElement {
  const item = element('li', 'entry')
  const main = element('div', 'entry__main')
  const heading = content('h3', 'entry__title', project.title)
  if (project.draft) heading.append(draftTag())
  if (project.inProgress) heading.append(inProgressTag())
  const summary = 'caseStudy' in project ? project.tagline : project.summary
  main.append(heading, content('p', 'entry__summary', summary))
  item.append(
    element('p', 'entry__year', project.year),
    main,
    content('p', 'entry__category', CATEGORY_LABELS[project.category]),
    stackList(project.stack),
  )
  const links = projectLinks(project)
  if ('caseStudy' in project) {
    const holder = links ?? element('div', 'links')
    holder.prepend(caseStudyButton(project, open))
    item.append(holder)
  } else if (links) item.append(links)
  return item
}

function caseStudyButton(project: FeaturedProject, open: (id: FeaturedId) => void): HTMLElement {
  const button = label('button', 'link-button', 'case.view')
  button.type = 'button'
  i18n.bindAttribute(button, 'aria-label', () =>
    i18n.t('case.viewNamed', { label: i18n.t('case.view'), title: i18n.localize(project.title) }),
  )
  button.setAttribute('aria-haspopup', 'dialog')
  button.addEventListener('click', () => open(project.id))
  return button
}

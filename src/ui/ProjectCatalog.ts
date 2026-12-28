import { ARCHIVE_PROJECTS, CATEGORY_LABELS } from '../data/portfolio-data'
import type { ArchiveProject, ProjectCategory } from '../data/portfolio-types'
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

/** Returns null when there is nothing to publish yet. */
export function createProjectCatalog(): HTMLElement | null {
  if (ARCHIVE_PROJECTS.length === 0) return null
  const section = element('section', 'profile__section')
  section.id = 'projects'
  section.setAttribute('aria-labelledby', 'projects-title')
  const title = label('h2', 'profile__section-title', 'project.title')
  title.id = 'projects-title'

  const items = ARCHIVE_PROJECTS.map((project) => ({
    node: createEntry(project),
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

function createEntry(project: ArchiveProject): HTMLElement {
  const item = element('li', 'entry')
  const main = element('div', 'entry__main')
  const heading = content('h3', 'entry__title', project.title)
  if (project.draft) heading.append(draftTag())
  if (project.inProgress) heading.append(inProgressTag())
  main.append(heading, content('p', 'entry__summary', project.summary))
  item.append(
    element('p', 'entry__year', project.year),
    main,
    content('p', 'entry__category', CATEGORY_LABELS[project.category]),
    stackList(project.stack),
  )
  const links = projectLinks(project)
  if (links) item.append(links)
  return item
}

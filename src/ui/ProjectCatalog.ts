import { localize } from '../data/localized'
import { ARCHIVE_PROJECTS, CATEGORY_LABELS } from '../data/portfolio-data'
import type { ArchiveProject, ProjectCategory } from '../data/portfolio-types'
import { element } from './dom'
import { FilterGroup } from './FilterGroup'
import type { FilterOption } from './FilterGroup'
import { draftTag, projectLinks, stackList } from './projectParts'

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
  const title = element('h2', 'profile__section-title', 'All projects')
  title.id = 'projects-title'

  const items = ARCHIVE_PROJECTS.map((project) => ({
    node: createEntry(project),
    value: project.category,
  }))
  const list = element('ul', 'entries')
  list.append(...items.map(({ node }) => node))
  const options: FilterOption<ProjectCategory>[] = [
    { value: 'all', label: 'All' },
    ...CATEGORIES.map((value) => ({ value, label: localize(CATEGORY_LABELS[value]) })),
  ]
  const filter = new FilterGroup('Filter projects by category', options, items, ['project', 'projects'])
  section.append(title, filter.root, list)
  return section
}

function createEntry(project: ArchiveProject): HTMLElement {
  const item = element('li', 'entry')
  const main = element('div', 'entry__main')
  const heading = element('h3', 'entry__title', localize(project.title))
  if (project.draft) heading.append(draftTag())
  main.append(heading, element('p', 'entry__summary', localize(project.summary)))
  item.append(
    element('p', 'entry__year', project.year),
    main,
    element('p', 'entry__category', localize(CATEGORY_LABELS[project.category])),
    stackList(project.stack),
  )
  const links = projectLinks(project)
  if (links) item.append(links)
  return item
}

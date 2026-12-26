import { localize } from '../data/localized'
import { ACHIEVEMENT_LABELS, ACHIEVEMENTS, EDUCATION } from '../data/portfolio-data'
import type { AchievementCategory, AchievementItem } from '../data/portfolio-types'
import { element } from './dom'
import { FilterGroup } from './FilterGroup'
import type { FilterOption } from './FilterGroup'
import { draftTag } from './projectParts'

const COLUMNS = ['Year', 'Title', 'Organiser and level', 'Category', 'Result or role'] as const
const CATEGORIES: readonly AchievementCategory[] = ['competition', 'certification', 'research-lab']

export function createAchievements(): HTMLElement {
  const section = element('section', 'profile__section')
  section.id = 'achievements'
  section.setAttribute('aria-labelledby', 'achievements-title')
  const title = element('h2', 'profile__section-title', 'Education')
  title.id = 'achievements-title'
  section.append(title, createEducation())

  if (ACHIEVEMENTS.length === 0) return section
  title.textContent = 'Education and achievements'
  const items = ACHIEVEMENTS.map((entry) => ({ node: createRow(entry), value: entry.category }))
  const options: FilterOption<AchievementCategory>[] = [
    { value: 'all', label: 'All' },
    ...CATEGORIES.map((value) => ({ value, label: localize(ACHIEVEMENT_LABELS[value]) })),
  ]
  const filter = new FilterGroup('Filter achievements by category', options, items, ['entry', 'entries'])
  section.append(filter.root, createTable(items.map(({ node }) => node)))
  return section
}

function createEducation(): HTMLElement {
  const { institution, program, degree, years, notes } = EDUCATION
  const block = element('div', 'education')
  const main = element('div', 'education__main')
  main.append(
    element('h3', 'education__program', localize(program)),
    element('p', 'education__institution', localize(institution)),
    element('p', 'education__degree', localize(degree)),
  )
  block.append(main)
  if (years) block.append(element('p', 'education__years', years))
  if (notes.length > 0) {
    const list = element('ul', 'education__notes')
    for (const note of notes) list.append(element('li', '', localize(note)))
    block.append(list)
  }
  return block
}

/** Roles are explicit because phones restack the rows, and changing `display` drops them. */
function createTable(rows: readonly HTMLElement[]): HTMLElement {
  const table = element('table', 'records')
  table.setAttribute('role', 'table')
  table.setAttribute('aria-label', 'Achievements')
  const head = element('thead', 'records__head')
  head.setAttribute('role', 'rowgroup')
  const headRow = element('tr', '')
  headRow.setAttribute('role', 'row')
  for (const column of COLUMNS) {
    const cell = element('th', '', column)
    cell.scope = 'col'
    cell.setAttribute('role', 'columnheader')
    headRow.append(cell)
  }
  head.append(headRow)
  const body = element('tbody', '')
  body.setAttribute('role', 'rowgroup')
  body.append(...rows)
  table.append(head, body)
  return table
}

function createRow(entry: AchievementItem): HTMLElement {
  const row = element('tr', 'record')
  row.setAttribute('role', 'row')
  const values = [
    entry.year,
    localize(entry.title),
    localize(entry.issuer),
    localize(ACHIEVEMENT_LABELS[entry.category]),
    localize(entry.highlight),
  ]
  for (const [index, value] of values.entries()) {
    const cell = element('td', 'record__cell', value)
    cell.setAttribute('role', 'cell')
    cell.dataset.label = COLUMNS[index]
    if (index === 1 && entry.draft) cell.append(draftTag())
    row.append(cell)
  }
  return row
}

import { ACHIEVEMENT_LABELS, ACHIEVEMENTS, EDUCATION } from '../data/portfolio-data'
import type { AchievementCategory, AchievementItem } from '../data/portfolio-types'
import { i18n } from '../i18n/I18nManager'
import type { TextKey } from '../i18n/I18nManager'
import { element } from './dom'
import { FilterGroup } from './FilterGroup'
import type { FilterOption } from './FilterGroup'
import { draftTag } from './projectParts'
import { content, label, labelAttribute } from './text'

const COLUMNS: readonly TextKey[] = [
  'table.year',
  'table.title',
  'table.issuer',
  'table.category',
  'table.highlight',
]
const CATEGORIES: readonly AchievementCategory[] = ['competition', 'certification', 'research-lab']

export function createAchievements(): HTMLElement {
  const section = element('section', 'profile__section')
  section.id = 'achievements'
  section.setAttribute('aria-labelledby', 'achievements-title')
  const title = label(
    'h2',
    'profile__section-title',
    ACHIEVEMENTS.length > 0 ? 'achievements.title' : 'education.title',
  )
  title.id = 'achievements-title'
  section.append(title, createEducation())

  if (ACHIEVEMENTS.length === 0) return section
  const items = ACHIEVEMENTS.map((entry) => ({ node: createRow(entry), value: entry.category }))
  const options: FilterOption<AchievementCategory>[] = [
    { value: 'all', label: () => i18n.t('filter.all') },
    ...CATEGORIES.map((value) => ({ value, label: () => i18n.localize(ACHIEVEMENT_LABELS[value]) })),
  ]
  const filter = new FilterGroup('filter.achievements', options, items, [
    'count.entries.one',
    'count.entries.other',
  ])
  section.append(filter.root, createTable(items.map(({ node }) => node)))
  return section
}

function createEducation(): HTMLElement {
  const { institution, program, degree, years, notes } = EDUCATION
  const block = element('div', 'education')
  const main = element('div', 'education__main')
  main.append(
    content('h3', 'education__program', program),
    content('p', 'education__institution', institution),
    content('p', 'education__degree', degree),
  )
  block.append(main)
  if (years) block.append(content('p', 'education__years', years))
  if (notes.length > 0) {
    const list = element('ul', 'education__notes')
    for (const note of notes) list.append(content('li', '', note))
    block.append(list)
  }
  return block
}

/** Roles are explicit because phones restack the rows, and changing `display` drops them. */
function createTable(rows: readonly HTMLElement[]): HTMLElement {
  const table = element('table', 'records')
  table.setAttribute('role', 'table')
  labelAttribute(table, 'aria-label', 'achievements.table')
  const head = element('thead', 'records__head')
  head.setAttribute('role', 'rowgroup')
  const headRow = element('tr', '')
  headRow.setAttribute('role', 'row')
  for (const column of COLUMNS) {
    const cell = label('th', '', column)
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
    entry.title,
    entry.issuer,
    ACHIEVEMENT_LABELS[entry.category],
    entry.highlight,
  ]
  for (const [index, value] of values.entries()) {
    const cell = content('td', 'record__cell', value)
    cell.setAttribute('role', 'cell')
    labelAttribute(cell, 'data-label', COLUMNS[index])
    if (index === 1 && entry.draft) cell.append(draftTag())
    row.append(cell)
  }
  return row
}

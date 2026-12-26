import { findFeatured } from '../data/portfolio-data'
import type { FeaturedId, FeaturedProject } from '../data/portfolio-types'
import type { TextKey } from '../i18n/I18nManager'
import { createDiagram } from './ArchitectureDiagram'
import { element, icon } from './dom'
import { draftTag, projectLinks, projectMeta, stackList } from './projectParts'
import { content as textOf, label, labelAttribute } from './text'

/**
 * A native modal dialog: the browser keeps focus inside, blocks the page behind, closes
 * on Escape and gives focus back. It opens above every z-index layer.
 */
export class CaseStudyModal {
  private readonly dialog = element('dialog', 'case')

  /** `host` supplies the theme, since tokens are inherited through the document. */
  constructor(host: HTMLElement) {
    this.dialog.setAttribute('aria-labelledby', 'case-title')
    this.dialog.addEventListener('click', this.handleClick)
    host.append(this.dialog)
  }

  get isOpen(): boolean {
    return this.dialog.open
  }

  open(id: FeaturedId): void {
    const project = findFeatured(id)
    if (!project || this.dialog.open) return
    this.dialog.replaceChildren(this.render(project))
    this.dialog.showModal()
    this.dialog.scrollTop = 0
    this.dialog.querySelector<HTMLElement>('#case-title')?.focus({ preventScroll: true })
  }

  close(): void {
    if (this.dialog.open) this.dialog.close()
  }

  dispose(): void {
    this.close()
    this.dialog.removeEventListener('click', this.handleClick)
    this.dialog.remove()
  }

  /** The content fills the dialog, so a click on the dialog itself is on the backdrop. */
  private readonly handleClick = (event: MouseEvent): void => {
    if (event.target === this.dialog) this.close()
  }

  private render(project: FeaturedProject): HTMLElement {
    const content = element('div', 'case__content')
    const title = textOf('h2', 'case__title', project.title)
    title.id = 'case-title'
    title.tabIndex = -1

    const close = element('button', 'case__close')
    close.type = 'button'
    labelAttribute(close, 'aria-label', 'case.close')
    close.append(icon('close'))
    close.addEventListener('click', () => this.close())
    const bar = element('div', 'case__bar')
    const meta = projectMeta('case__meta', project)
    if (project.draft) meta.append(draftTag())
    bar.append(meta, close)

    const intro = element('div', 'case__intro')
    intro.append(
      title,
      textOf('p', 'case__tagline', project.tagline),
      stackList(project.stack),
    )
    const links = projectLinks(project)
    if (links) intro.append(links)

    const { problem, constraints, architecture, tradeoffs, metrics } = project.caseStudy
    const limits = element('ul', 'case__list')
    for (const item of constraints) limits.append(textOf('li', '', item))

    const figure = element('div', 'case__diagram')
    figure.append(
      createDiagram(architecture, 'wide', true),
      createDiagram(architecture, 'tall', true),
    )

    const choices = element('dl', 'case__choices')
    for (const { choice, reason } of tradeoffs) {
      const pair = element('div', 'case__choice')
      pair.append(textOf('dt', '', choice), textOf('dd', '', reason))
      choices.append(pair)
    }

    const results = element('dl', 'case__results')
    for (const { label: name, value } of metrics) {
      const row = element('div', 'case__result')
      row.append(textOf('dt', '', name), textOf('dd', '', value))
      results.append(row)
    }

    content.append(
      bar,
      intro,
      this.part('case.problem', textOf('p', '', problem)),
      this.part('case.constraints', limits),
      this.part('case.architecture', figure),
      this.part('case.tradeoffs', choices),
      this.part('case.results', results),
    )
    return content
  }

  private part(heading: TextKey, body: HTMLElement): HTMLElement {
    const section = element('section', 'case__part')
    const wrapper = element('div', 'case__part-body')
    wrapper.append(body)
    section.append(label('h3', 'case__heading', heading), wrapper)
    return section
  }
}

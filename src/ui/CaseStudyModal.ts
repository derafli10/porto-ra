import { localize } from '../data/localized'
import { CATEGORY_LABELS, findFeatured } from '../data/portfolio-data'
import type { FeaturedId, FeaturedProject } from '../data/portfolio-types'
import { createDiagram, describeDiagram } from './ArchitectureDiagram'
import { element, icon } from './dom'
import { draftTag, projectLinks, stackList } from './projectParts'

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
    const title = element('h2', 'case__title', localize(project.title))
    title.id = 'case-title'
    title.tabIndex = -1

    const close = element('button', 'case__close')
    close.type = 'button'
    close.setAttribute('aria-label', 'Close case study')
    close.append(icon('close'))
    close.addEventListener('click', () => this.close())
    const bar = element('div', 'case__bar')
    const meta = element('p', 'case__meta', `${project.year}, ${localize(CATEGORY_LABELS[project.category])}`)
    if (project.draft) meta.append(draftTag())
    bar.append(meta, close)

    const intro = element('div', 'case__intro')
    intro.append(
      title,
      element('p', 'case__tagline', localize(project.tagline)),
      stackList(project.stack),
    )
    const links = projectLinks(project)
    if (links) intro.append(links)

    const { problem, constraints, architecture, tradeoffs, metrics } = project.caseStudy
    const limits = element('ul', 'case__list')
    for (const item of constraints) limits.append(element('li', '', localize(item)))

    const figure = element('div', 'case__diagram')
    figure.append(
      createDiagram(architecture, 'wide', describeDiagram(architecture)),
      createDiagram(architecture, 'tall', describeDiagram(architecture)),
    )

    const choices = element('dl', 'case__choices')
    for (const { choice, reason } of tradeoffs) {
      const pair = element('div', 'case__choice')
      pair.append(element('dt', '', localize(choice)), element('dd', '', localize(reason)))
      choices.append(pair)
    }

    const results = element('dl', 'case__results')
    for (const { label, value } of metrics) {
      const row = element('div', 'case__result')
      row.append(element('dt', '', localize(label)), element('dd', '', value))
      results.append(row)
    }

    content.append(
      bar,
      intro,
      this.part('Problem', element('p', '', localize(problem))),
      this.part('Constraints', limits),
      this.part('Architecture', figure),
      this.part('Trade-offs', choices),
      this.part('Measured results', results),
    )
    return content
  }

  private part(heading: string, body: HTMLElement): HTMLElement {
    const section = element('section', 'case__part')
    const wrapper = element('div', 'case__part-body')
    wrapper.append(body)
    section.append(element('h3', 'case__heading', heading), wrapper)
    return section
  }
}

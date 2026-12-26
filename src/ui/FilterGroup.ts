import { element } from './dom'

export interface FilterOption<T extends string> {
  value: T | 'all'
  label: string
}

const MOVE_MS = 200

/** A row of toggle buttons, one active at a time, plus a live count. */
export class FilterGroup<T extends string> {
  readonly root = element('div', 'filter')
  private readonly buttons = new Map<T | 'all', HTMLButtonElement>()
  private readonly count = element('p', 'filter__count')
  private readonly items: ReadonlyArray<{ node: HTMLElement; value: T }>
  private readonly noun: readonly [one: string, many: string]

  constructor(
    label: string,
    options: readonly FilterOption<T>[],
    items: ReadonlyArray<{ node: HTMLElement; value: T }>,
    noun: readonly [one: string, many: string],
  ) {
    this.items = items
    this.noun = noun
    const group = element('div', 'filter__group')
    group.setAttribute('role', 'group')
    group.setAttribute('aria-label', label)
    for (const option of options) {
      const button = element('button', 'filter__button', option.label)
      button.type = 'button'
      button.addEventListener('click', () => this.apply(option.value))
      this.buttons.set(option.value, button)
      group.append(button)
    }
    this.count.setAttribute('role', 'status')
    this.root.append(group, this.count)
    this.markActive('all')
    this.updateCount()
  }

  private apply(value: T | 'all'): void {
    if (this.buttons.get(value)?.getAttribute('aria-pressed') === 'true') return
    this.markActive(value)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const before = new Map(
      this.items
        .filter(({ node }) => !node.hidden)
        .map(({ node }) => [node, node.getBoundingClientRect().top]),
    )
    for (const item of this.items) item.node.hidden = value !== 'all' && item.value !== value
    this.updateCount()
    if (reduced) return

    // Survivors slide from where they were; newcomers fade in. All reads, then all writes.
    const after = this.items
      .filter(({ node }) => !node.hidden)
      .map(({ node }) => ({ node, top: node.getBoundingClientRect().top }))
    for (const { node, top } of after) {
      for (const running of node.getAnimations()) running.cancel()
      const from = before.get(node)
      if (from === undefined) node.animate({ opacity: [0, 1] }, { duration: MOVE_MS, easing: 'ease-out' })
      else if (from !== top) {
        node.animate(
          { transform: [`translateY(${from - top}px)`, 'none'] },
          { duration: MOVE_MS, easing: 'ease-out' },
        )
      }
    }
  }

  private markActive(value: T | 'all'): void {
    for (const [key, button] of this.buttons) {
      button.setAttribute('aria-pressed', String(key === value))
    }
  }

  private updateCount(): void {
    const shown = this.items.filter(({ node }) => !node.hidden).length
    this.count.textContent = `${shown} ${this.noun[shown === 1 ? 0 : 1]}`
  }
}

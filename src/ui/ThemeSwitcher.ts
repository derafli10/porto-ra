import type { EventBus } from '../core/EventBus'
import type { Theme } from '../core/theme'
import { element } from './dom'
import { label, labelAttribute } from './text'

/** A native button with switch semantics, so Enter and Space work without extra code. */
export class ThemeSwitcher {
  readonly button = element('button', 'theme-switch')
  private readonly bus: EventBus
  private theme: Theme = 'elegant'

  constructor(bus: EventBus) {
    this.bus = bus
    this.button.type = 'button'
    this.button.setAttribute('role', 'switch')
    labelAttribute(this.button, 'aria-label', 'theme.label')
    for (const theme of ['evil', 'elegant'] as const) {
      const name = label('span', 'theme-switch__label', `theme.${theme}`)
      name.dataset.option = theme
      this.button.append(name)
      if (theme === 'evil') this.button.append(element('span', 'theme-switch__track'))
    }
    this.button.addEventListener('click', this.toggle)
    this.show(this.theme)
  }

  show(theme: Theme): void {
    this.theme = theme
    this.button.setAttribute('aria-checked', String(theme === 'elegant'))
  }

  readonly toggle = (): void => {
    this.bus.emit('theme:set', { theme: this.theme === 'evil' ? 'elegant' : 'evil' })
  }
}

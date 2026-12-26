import { isProfileState } from '../core/AppStateMachine'
import type { EventBus } from '../core/EventBus'
import { i18n } from '../i18n/I18nManager'
import { appendText } from './text'

/** Wires the button already in index.html, so it is on screen before any script runs. */
export class SkipButton {
  private readonly button: HTMLButtonElement
  private readonly bus: EventBus
  private readonly unsubscribe: () => void

  constructor(button: HTMLButtonElement, bus: EventBus) {
    this.button = button
    this.bus = bus
    button.hidden = false
    // The page ships with English; from here on it follows the language.
    button.replaceChildren()
    appendText(button, () => i18n.t('hud.skip'))
    button.addEventListener('click', this.handleClick)
    this.unsubscribe = bus.on('state:change', ({ to }) => {
      button.hidden = isProfileState(to)
    })
  }

  dispose(): void {
    this.unsubscribe()
    this.button.removeEventListener('click', this.handleClick)
  }

  private readonly handleClick = (): void => {
    this.bus.emit('portfolio:skip-to-elegant')
  }
}

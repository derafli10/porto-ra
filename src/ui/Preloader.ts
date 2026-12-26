import { isProfileState } from '../core/AppStateMachine'
import type { EventBus } from '../core/EventBus'
import { i18n } from '../i18n/I18nManager'
import { appendText } from './text'

/**
 * Takes over the cover that index.html shows from the first paint. Skip stays above it
 * and usable throughout. It only reports a percentage when there are bytes to count.
 */
export class Preloader {
  private readonly root: HTMLElement
  private readonly bar: HTMLElement
  private readonly percent: HTMLElement
  private readonly unsubscribers: ReadonlyArray<() => void>
  private finished = false

  constructor(root: HTMLElement, bus: EventBus) {
    this.root = root
    const status = root.querySelector<HTMLElement>('#preloader-status')
    const bar = root.querySelector<HTMLElement>('#preloader-bar')
    const percent = root.querySelector<HTMLElement>('#preloader-percent')
    if (!status || !bar || !percent) throw new Error('The preloader in index.html is incomplete')
    this.bar = bar
    this.percent = percent
    status.replaceChildren()
    appendText(status, () => i18n.t('load.scene'))
    i18n.bindAttribute(bar, 'aria-label', () => i18n.t('load.scene'))
    this.show()

    this.unsubscribers = [
      bus.on('load:progress', ({ loaded, total }) => this.report(loaded / total)),
      bus.on('load:done', () => {
        this.finished = true
        this.hide()
      }),
      bus.on('scene:unavailable', () => {
        this.finished = true
        this.hide()
      }),
      bus.on('state:change', ({ to }) => {
        if (isProfileState(to)) this.hide()
      }),
      // Someone who skipped early can come back before the scene has arrived.
      bus.on('portfolio:return-to-scene', () => {
        if (!this.finished) this.show()
      }),
    ]
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe()
    this.hide()
  }

  private report(fraction: number): void {
    const value = Math.min(Math.floor(fraction * 100), 100)
    this.bar.hidden = false
    this.bar.setAttribute('aria-valuenow', String(value))
    this.bar.style.setProperty('--preloader-progress', String(value / 100))
    this.percent.textContent = `${value}%`
  }

  private show(): void {
    this.root.hidden = false
    document.body.dataset.loading = 'true'
  }

  private hide(): void {
    this.root.hidden = true
    delete document.body.dataset.loading
  }
}

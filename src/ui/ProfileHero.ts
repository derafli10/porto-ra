import type { Theme } from '../core/theme'
import { HERO } from '../data/portfolio-data'
import { CorruptPhotoCanvas } from '../fx/CorruptPhotoCanvas'
import { i18n } from '../i18n/I18nManager'
import { element } from './dom'
import { content, label } from './text'

/** Slow enough to read, and to keep the text from flickering. */
const READOUT_MS = 400
const RESTORED_MS = 1200

/** Both themes' copy is in the page; CSS shows the one that matches. */
export class ProfileHero {
  readonly root = element('div', 'hero')
  readonly heading = element('h1', 'hero__name', HERO.name)
  readonly portrait: CorruptPhotoCanvas

  private readonly reading = element('span', 'portrait__value', '100%')
  private readonly restored = label('p', 'portrait__restored', 'hero.restored')
  private readAt = -Infinity

  constructor(actions: { explore: () => void; restore: () => void }) {
    this.heading.tabIndex = -1
    const text = element('div', 'hero__text')
    text.append(
      this.heading,
      content('p', 'hero__role', HERO.role),
      content('p', 'hero__study', HERO.study),
      this.createCopy('evil', actions),
      this.createCopy('elegant', actions),
    )

    const figure = element('div', 'portrait')
    const frame = element('div', 'portrait__frame')
    const image = element('img', 'portrait__photo')
    i18n.bindAttribute(image, 'alt', () => i18n.localize(HERO.portrait.alt))
    image.width = HERO.portrait.width
    image.height = HERO.portrait.height
    image.decoding = 'async'
    // The 3D scene is on screen first, so the photo waits its turn.
    image.fetchPriority = 'low'
    image.src = HERO.portrait.src
    frame.append(image)
    this.restored.setAttribute('aria-hidden', 'true')
    this.restored.hidden = true
    frame.append(this.restored)

    // The real strength of the effect, so it is decoration a screen reader can skip.
    const readout = label('p', 'portrait__readout', 'hero.signal')
    readout.setAttribute('aria-hidden', 'true')
    readout.append(this.reading)
    figure.append(frame, readout)
    this.root.append(text, figure)
    this.portrait = new CorruptPhotoCanvas(image, this.showSignal)
  }

  /** The closing note of the switch to the clean theme. */
  announceRestored(reducedMotion: boolean): void {
    this.clearRestored()
    if (reducedMotion) return
    this.restored.hidden = false
    this.restored.animate(
      { opacity: [1, 1, 0], offset: [0, 0.75, 1] },
      { duration: RESTORED_MS, easing: 'linear' },
    ).onfinish = () => {
      this.restored.hidden = true
    }
  }

  clearRestored(): void {
    for (const animation of this.restored.getAnimations()) animation.cancel()
    this.restored.hidden = true
  }

  dispose(): void {
    this.clearRestored()
    this.portrait.dispose()
    this.root.remove()
  }

  private createCopy(
    theme: Theme,
    { explore, restore }: { explore: () => void; restore: () => void },
  ): HTMLElement {
    const copy = HERO.copy[theme]
    const block = element('div', 'hero__copy')
    block.dataset.for = theme
    block.append(content('p', 'hero__intro', copy.intro))
    if (copy.log) {
      const log = element('dl', 'hero__log')
      for (const [name, value] of copy.log) {
        const row = element('div', 'hero__log-row')
        row.append(element('dt', '', name), content('dd', '', value))
        log.append(row)
      }
      block.append(log)
    }
    const actions = element('div', 'hero__actions')
    const primary = content('button', 'button button--primary', copy.explore)
    primary.type = 'button'
    primary.addEventListener('click', explore)
    actions.append(primary)
    if (theme === 'evil') {
      const button = element('button', 'button', 'RESTORE_ACCESS')
      button.type = 'button'
      button.addEventListener('click', restore)
      actions.append(button)
    } else if (HERO.cvUrl) {
      const cv = label('a', 'button', 'hero.cv')
      cv.href = HERO.cvUrl
      cv.download = ''
      actions.append(cv)
    }
    block.append(actions, content('p', 'hero__status', copy.status))
    return block
  }

  private readonly showSignal = (intensity: number): void => {
    const now = performance.now()
    if (now - this.readAt < READOUT_MS && intensity !== 0) return
    this.readAt = now
    this.reading.textContent = `${Math.round((1 - intensity) * 100)}%`
  }
}

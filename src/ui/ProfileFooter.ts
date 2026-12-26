import { MODEL_CREDITS, MODEL_LICENSE } from '../data/credits'
import { i18n } from '../i18n/I18nManager'
import { element } from './dom'
import { appendText, label } from './text'

export function createProfileFooter(): HTMLElement {
  const footer = element('footer', 'profile__footer')
  const models = element('ul', 'credits')
  for (const { title, author, url } of MODEL_CREDITS) {
    const item = element('li', 'credits__item')
    const by = element('span', '')
    appendText(by, () => i18n.t('footer.by', { author }))
    item.append(link(title, url), by)
    models.append(item)
  }
  const license = element('li', 'credits__item')
  license.append(link(MODEL_LICENSE.name, MODEL_LICENSE.url))
  models.append(license)
  footer.append(label('p', '', 'footer.models'), models, label('p', '', 'footer.fonts'))
  return footer
}

function link(text: string, url: string): HTMLAnchorElement {
  const node = element('a', 'credits__link', text)
  node.href = url
  node.target = '_blank'
  node.rel = 'noopener noreferrer'
  return node
}

import type { LangCode } from '../data/localized'
import { i18n } from '../i18n/I18nManager'
import { element } from './dom'
import { labelAttribute } from './text'

const LANGUAGES: readonly { code: LangCode; short: string; name: string; tag: string }[] = [
  { code: 'en', short: 'EN', name: 'EN, English', tag: 'en' },
  { code: 'id', short: 'ID', name: 'ID, Bahasa Indonesia', tag: 'id' },
  { code: 'zh', short: '中文', name: '中文', tag: 'zh-CN' },
]

/** One per place it appears. All of them follow the same language, so they stay in step. */
export function createLanguageSwitcher(): HTMLElement {
  const group = element('div', 'lang')
  group.setAttribute('role', 'group')
  labelAttribute(group, 'aria-label', 'lang.label')
  for (const { code, short, name, tag } of LANGUAGES) {
    const button = element('button', 'lang__button', short)
    button.type = 'button'
    // Read out in the language it names.
    button.lang = tag
    button.setAttribute('aria-label', name)
    i18n.bindAttribute(button, 'aria-pressed', () => String(i18n.lang === code))
    button.addEventListener('click', () => i18n.setLang(code))
    group.append(button)
  }
  return group
}

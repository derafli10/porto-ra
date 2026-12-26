import type { TermText } from '../data/localized'
import { i18n } from '../i18n/I18nManager'
import type { TextKey } from '../i18n/I18nManager'
import { element } from './dom'

/** Elements whose text follows the language. Other children may sit beside the text. */

export function label<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  key: TextKey,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className)
  node.dataset.i18n = key
  appendText(node, () => i18n.t(key))
  return node
}

export function content<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: TermText,
): HTMLElementTagNameMap[K] {
  const node = element(tag, className)
  appendText(node, () => i18n.localize(text))
  return node
}

export function appendText(parent: Element, render: () => string): void {
  const text = document.createTextNode('')
  parent.append(text)
  i18n.bindText(text, render)
}

export function labelAttribute(node: Element, attribute: string, key: TextKey): void {
  i18n.bindAttribute(node, attribute, () => i18n.t(key))
}

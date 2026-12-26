import type { Theme } from '../core/theme'
import type { LangCode, TermText } from '../data/localized'
import en from './en.json'
import id from './id.json'
import zh from './zh.json'

export type TextKey = keyof typeof en
type Values = Readonly<Record<string, string | number>>

/** Typed against English: a key missing from another file fails the type check. */
const DICTIONARIES: Readonly<Record<LangCode, Readonly<Record<TextKey, string>>>> = { en, id, zh }

const HTML_LANG: Readonly<Record<LangCode, string>> = { en: 'en', id: 'id', zh: 'zh-CN' }
const STORAGE_KEY = 'portfolio_lang'

interface Binding {
  target: WeakRef<Text | Element>
  /** Set for an attribute; otherwise the target's own text changes. */
  attribute: string | null
  render: () => string
}

/**
 * Holds the current language and the tone of the current theme. Text registers how to
 * render itself once and then updates in place, so scroll position, filters, open
 * dialogs and focus all survive a change. Bindings are weak: removed nodes drop out.
 */
class I18nManager {
  private current: LangCode = 'en'
  private tone: Theme = 'elegant'
  private bindings: Binding[] = []
  private readonly listeners = new Set<(lang: LangCode) => void>()

  get lang(): LangCode {
    return this.current
  }

  /** For `Intl` and `toLocaleDateString`. */
  get locale(): string {
    return { en: 'en-GB', id: 'id-ID', zh: 'zh-CN' }[this.current]
  }

  /** Applies the saved language, or English. */
  start(): void {
    this.apply(readSaved() ?? 'en')
  }

  setLang(lang: LangCode): void {
    if (lang === this.current) return
    try {
      localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      // Storage can be blocked; the choice then lasts until the page closes.
    }
    this.apply(lang)
    for (const listener of [...this.listeners]) listener(lang)
  }

  /** PRD 05, section 4: some labels read differently in each theme. */
  setTone(tone: Theme): void {
    if (tone === this.tone) return
    this.tone = tone
    this.update()
  }

  onChange(listener: (lang: LangCode) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  t(key: TextKey, values?: Values): string {
    const text = DICTIONARIES[this.current][key]
    if (!values) return text
    return text.replace(/\{(\w+)\}/g, (slot, name: string) => String(values[name] ?? slot))
  }

  /** Picks the key for the current theme. */
  toned(keys: Readonly<Record<Theme, TextKey>>): string {
    return this.t(keys[this.tone])
  }

  localize(text: TermText): string {
    return typeof text === 'string' ? text : text[this.current]
  }

  bindText(target: Text, render: () => string): void {
    this.bind({ target: new WeakRef(target), attribute: null, render })
  }

  bindAttribute(target: Element, attribute: string, render: () => string): void {
    this.bind({ target: new WeakRef(target), attribute, render })
  }

  private bind(binding: Binding): void {
    this.bindings.push(binding)
    write(binding)
  }

  private apply(lang: LangCode): void {
    this.current = lang
    document.documentElement.lang = HTML_LANG[lang]
    document.title = this.t('meta.title')
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', this.t('meta.description'))
    this.update()
  }

  private update(): void {
    this.bindings = this.bindings.filter(write)
  }
}

/** Returns false once the node is gone. Unchanged text is left alone. */
function write({ target, attribute, render }: Binding): boolean {
  const node = target.deref()
  if (!node) return false
  const value = render()
  if (attribute !== null && node instanceof Element) {
    if (node.getAttribute(attribute) !== value) node.setAttribute(attribute, value)
  } else if (node instanceof Text && node.data !== value) node.data = value
  return true
}

function readSaved(): LangCode | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'en' || value === 'id' || value === 'zh' ? value : null
  } catch {
    return null
  }
}

export const i18n = new I18nManager()

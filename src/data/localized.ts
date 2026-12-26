export type LangCode = 'en' | 'id' | 'zh'

/** English is required. The others fall back to it until they are translated. */
export type LocalizedText = Readonly<{ en: string } & Partial<Record<LangCode, string>>>

export function currentLang(): LangCode {
  const lang = document.documentElement.lang.toLowerCase()
  if (lang.startsWith('zh')) return 'zh'
  return lang.startsWith('id') ? 'id' : 'en'
}

export function localize(text: LocalizedText): string {
  return text[currentLang()] ?? text.en
}

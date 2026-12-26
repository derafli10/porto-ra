export type LangCode = 'en' | 'id' | 'zh'

/** All three are required, so a missing translation stops the build. */
export type LocalizedText = Readonly<Record<LangCode, string>>

/** A plain string is a name or command that reads the same in every language. */
export type TermText = string | LocalizedText

/** For fields that must be translated but happen to match everywhere. */
export function same(text: string): LocalizedText {
  return { en: text, id: text, zh: text }
}

import type { AppState } from './AppStateMachine'

export type Theme = 'evil' | 'elegant'

const STORAGE_KEY = 'portfolio_theme'

export function stateForTheme(theme: Theme): AppState {
  return theme === 'evil' ? 'PROFILE_EVIL' : 'PROFILE_ELEGANT'
}

/** The theme picked with the switch this session, if any. Storage can be blocked. */
export function readChosenTheme(): Theme | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY)
    return value === 'evil' || value === 'elegant' ? value : null
  } catch {
    return null
  }
}

export function saveChosenTheme(theme: Theme): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // The choice still holds until the page is reloaded.
  }
}

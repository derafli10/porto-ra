import type { EventBus } from './EventBus'

export type AppState =
  | 'LOADING'
  | 'INTRO'
  | 'EXPLORE'
  | 'HACK'
  | 'PROFILE_EVIL'
  | 'PROFILE_ELEGANT'

/** PRD 00, section 3. PROFILE_ELEGANT is reachable from everywhere through Skip. */
const TRANSITIONS: Readonly<Record<AppState, readonly AppState[]>> = {
  LOADING: ['INTRO', 'PROFILE_ELEGANT'],
  INTRO: ['EXPLORE', 'PROFILE_ELEGANT'],
  EXPLORE: ['INTRO', 'HACK', 'PROFILE_ELEGANT'],
  HACK: ['EXPLORE', 'PROFILE_EVIL', 'PROFILE_ELEGANT'],
  PROFILE_EVIL: ['PROFILE_ELEGANT', 'HACK'],
  PROFILE_ELEGANT: ['PROFILE_EVIL', 'HACK'],
}

export function isProfileState(state: AppState): boolean {
  return state === 'PROFILE_EVIL' || state === 'PROFILE_ELEGANT'
}

export class AppStateMachine {
  private state: AppState = 'LOADING'
  private readonly bus: EventBus
  private readonly unsubscribe: () => void

  constructor(bus: EventBus) {
    this.bus = bus
    this.unsubscribe = bus.on('portfolio:skip-to-elegant', () => {
      this.transition('PROFILE_ELEGANT')
    })
  }

  get current(): AppState {
    return this.state
  }

  can(to: AppState): boolean {
    return TRANSITIONS[this.state].includes(to)
  }

  /** Returns false, and changes nothing, when the transition is not allowed. */
  transition(to: AppState): boolean {
    if (to === this.state) return true
    if (!this.can(to)) {
      if (import.meta.env.DEV) {
        console.warn(`[AppStateMachine] Rejected transition ${this.state} -> ${to}`)
      }
      return false
    }
    const from = this.state
    this.state = to
    this.bus.emit('state:change', { from, to })
    return true
  }

  dispose(): void {
    this.unsubscribe()
  }
}

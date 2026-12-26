import type { AppState, AppStateMachine } from './AppStateMachine'

const SCROLL_STATES: readonly AppState[] = ['INTRO', 'EXPLORE', 'HACK']

const EXPLORE_FROM = 0.15
/** PRD 02: the hack starts at 76% and only clears again below 75%. */
const HACK_FROM = 0.76
const HACK_UNTIL = 0.75

function stateFor(progress: number, current: AppState): AppState {
  if (progress >= (current === 'HACK' ? HACK_UNTIL : HACK_FROM)) return 'HACK'
  return progress >= EXPLORE_FROM ? 'EXPLORE' : 'INTRO'
}

/**
 * Walks the machine to the state for `progress`, one legal step at a time, so a
 * jump along the track still passes through every state between.
 */
export function syncStateToProgress(machine: AppStateMachine, progress: number): void {
  let index = SCROLL_STATES.indexOf(machine.current)
  if (index === -1) return // Loading, or the profile owns the page.
  const target = SCROLL_STATES.indexOf(stateFor(progress, machine.current))
  while (index !== target) {
    index += Math.sign(target - index)
    if (!machine.transition(SCROLL_STATES[index])) return
  }
}

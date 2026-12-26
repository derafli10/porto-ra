import { isProfileState } from './AppStateMachine'
import type { AppStateMachine } from './AppStateMachine'
import type { EventBus } from './EventBus'
import type { ScrollController } from './ScrollController'
import { syncStateToProgress } from './scrollStates'
import { readChosenTheme, saveChosenTheme, stateForTheme } from './theme'
import type { Theme } from './theme'

/** The camera locks onto the monitor at 0.92; the profile takes over a little later. */
const ENTER_AT = 0.96
/** Still locked in, but far enough back that the next pixel does not re-enter. */
const RETURN_TO = 0.92

/**
 * Decides who owns the page. Scrolling through opens the evil profile, Skip opens the
 * elegant one, unless the visitor picked a theme with the switch this session. Leaving
 * puts them back where they were in the 3D scene.
 */
export class ProfileHandoff {
  private readonly bus: EventBus
  private readonly machine: AppStateMachine
  private readonly unsubscribers: ReadonlyArray<() => void>
  private scroll: ScrollController | null = null
  private progress = 0
  private returnTo = 0
  private returning = false

  constructor(bus: EventBus, machine: AppStateMachine) {
    this.bus = bus
    this.machine = machine
    this.unsubscribers = [
      this.bus.on('scroll:progress', ({ progress }) => this.follow(progress)),
      this.bus.on('state:change', ({ from, to }) => {
        if (isProfileState(to) && !isProfileState(from)) this.enter()
      }),
      this.bus.on('portfolio:skip-to-elegant', () => this.open('elegant')),
      this.bus.on('theme:set', ({ theme }) => {
        saveChosenTheme(theme)
        if (isProfileState(this.machine.current)) this.machine.transition(stateForTheme(theme))
      }),
      this.bus.on('portfolio:return-to-scene', () => this.leave()),
    ]
  }

  /** The scroll code loads after the page, and may arrive once the profile is open. */
  attach(scroll: ScrollController): void {
    this.scroll = scroll
    if (isProfileState(this.machine.current)) scroll.pause()
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe()
    this.scroll = null
  }

  private follow(progress: number): void {
    // Restoring the position can report where the page was before it moved.
    if (this.returning || isProfileState(this.machine.current)) return
    this.progress = progress
    syncStateToProgress(this.machine, progress)
    if (progress >= ENTER_AT && this.machine.current === 'HACK') this.open('evil')
  }

  private open(usual: Theme): void {
    if (isProfileState(this.machine.current)) return
    this.machine.transition(stateForTheme(readChosenTheme() ?? usual))
  }

  private enter(): void {
    this.returnTo = Math.min(this.progress, this.progress >= ENTER_AT ? RETURN_TO : 1)
    this.scroll?.pause()
  }

  private leave(): void {
    if (!isProfileState(this.machine.current)) return
    this.machine.transition('HACK')
    this.returning = true
    this.scroll?.resume(this.returnTo)
    this.returning = false
    this.progress = this.returnTo
    // Someone who skipped early walks straight back to the state they left.
    syncStateToProgress(this.machine, this.returnTo)
  }
}

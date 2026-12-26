import type { AppEvents } from './events'

type Handler<P> = (payload: P) => void
type EmitArgs<P> = P extends undefined ? [] : [payload: P]
type HandlerMap = { [K in keyof AppEvents]?: Set<Handler<AppEvents[K]>> }

export class EventBus {
  private handlers: HandlerMap = {}

  /** Subscribes and returns the matching unsubscribe function. */
  on<K extends keyof AppEvents>(event: K, handler: Handler<AppEvents[K]>): () => void {
    const existing: Set<Handler<AppEvents[K]>> | undefined = this.handlers[event]
    const set = existing ?? new Set<Handler<AppEvents[K]>>()
    if (!existing) this.handlers[event] = set as HandlerMap[K]
    set.add(handler)
    return () => {
      set.delete(handler)
    }
  }

  emit<K extends keyof AppEvents>(event: K, ...args: EmitArgs<AppEvents[K]>): void {
    const set: Set<Handler<AppEvents[K]>> | undefined = this.handlers[event]
    if (!set) return
    const payload = args[0] as AppEvents[K]
    // Copied so a handler can unsubscribe while the event is being delivered.
    for (const handler of [...set]) handler(payload)
  }

  dispose(): void {
    this.handlers = {}
  }
}

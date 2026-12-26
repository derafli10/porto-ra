import type { EventBus } from './EventBus'

/** Emits `motion:change` right away and whenever the system setting changes. */
export function watchMotionPreference(bus: EventBus): () => void {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  const publish = (): void => bus.emit('motion:change', { reduced: query.matches })
  query.addEventListener('change', publish)
  publish()
  return () => query.removeEventListener('change', publish)
}

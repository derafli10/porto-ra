import './styles/base.css'
import { AppStateMachine } from './core/AppStateMachine'
import { EventBus } from './core/EventBus'
import { SceneManager } from './scene/SceneManager'

function bootstrap(): () => void {
  const container = document.querySelector<HTMLElement>('#app')
  if (!container) throw new Error('Missing #app container in index.html')

  const bus = new EventBus()
  const machine = new AppStateMachine(bus)
  const cleanups: Array<() => void> = []
  let disposed = false

  bus.on('scene:ready', () => machine.transition('INTRO'))
  bus.on('scene:unavailable', ({ reason }) => {
    console.warn(`[main] 3D scene unavailable, falling back to the 2D profile: ${reason}`)
    machine.transition('PROFILE_ELEGANT')
  })

  const scene = SceneManager.create(container, bus)
  if (scene) {
    cleanups.push(() => scene.dispose())
    scene.start()

    // The DEV guard lets the bundler drop the panel and lil-gui from production.
    if (
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).get('debug') === 'true'
    ) {
      void import('./scene/debug/DebugPanel').then(({ DebugPanel }) => {
        if (disposed) return
        const panel = new DebugPanel(scene)
        cleanups.push(() => panel.dispose())
      })
    }
  }

  return () => {
    disposed = true
    for (const cleanup of cleanups.reverse()) cleanup()
    machine.dispose()
    bus.dispose()
  }
}

const teardown = bootstrap()

if (import.meta.hot) {
  import.meta.hot.accept()
  import.meta.hot.dispose(teardown)
}

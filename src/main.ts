import 'lenis/dist/lenis.css'
import './styles/fonts.css'
import './styles/base.css'
import './styles/hud.css'
import { AppStateMachine } from './core/AppStateMachine'
import { EventBus } from './core/EventBus'
import { watchMotionPreference } from './core/motionPreference'
import { ScrollController } from './core/ScrollController'
import { syncStateToProgress } from './core/scrollStates'
import { SceneManager } from './scene/SceneManager'
import { HotspotManager } from './ui/HotspotManager'

function bootstrap(): () => void {
  const container = document.querySelector<HTMLElement>('#app')
  const track = document.querySelector<HTMLElement>('#scroll-track')
  if (!container || !track) throw new Error('Missing #app or #scroll-track in index.html')

  const bus = new EventBus()
  const machine = new AppStateMachine(bus)
  const cleanups: Array<() => void> = []
  let disposed = false

  bus.on('scene:ready', () => machine.transition('INTRO'))
  bus.on('scroll:progress', ({ progress }) => syncStateToProgress(machine, progress))
  bus.on('scene:unavailable', ({ reason }) => {
    console.warn(`[main] 3D scene unavailable, falling back to the 2D profile: ${reason}`)
    machine.transition('PROFILE_ELEGANT')
  })

  const scene = SceneManager.create(container, bus)
  if (scene) {
    cleanups.push(() => scene.dispose())
    const hotspots = new HotspotManager(container, bus)
    cleanups.push(() => hotspots.dispose())
    cleanups.push(watchMotionPreference(bus))
    scene.start()
    // After start(), so a reload partway down the page syncs from INTRO.
    const scroll = new ScrollController(track, bus)
    cleanups.push(() => scroll.dispose())

    // The DEV guard lets the bundler drop the panel and lil-gui from production.
    if (
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).get('debug') === 'true'
    ) {
      void import('./scene/debug/DebugPanel').then(({ DebugPanel }) => {
        if (disposed) return
        const panel = new DebugPanel(scene, scroll)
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

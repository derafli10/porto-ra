import 'lenis/dist/lenis.css'
import './styles/fonts.css'
import './styles/base.css'
import './styles/hud.css'
import './styles/evil.css'
import './styles/elegant.css'
import './styles/overlay.css'
import './styles/nav.css'
import './styles/hero.css'
import './styles/catalog.css'
import './styles/case-study.css'
import { AppStateMachine, isProfileState } from './core/AppStateMachine'
import { EventBus } from './core/EventBus'
import { watchMotionPreference } from './core/motionPreference'
import { ProfileHandoff } from './core/ProfileHandoff'
import { checkDevice } from './core/Quality'
import { yieldToMain } from './core/yieldToMain'
import { i18n } from './i18n/I18nManager'
import { HotspotManager } from './ui/HotspotManager'
import { createLanguageSwitcher } from './ui/LanguageSwitcher'
import { Preloader } from './ui/Preloader'
import { ProfileOverlay } from './ui/ProfileOverlay'
import { SkipButton } from './ui/SkipButton'

/** Everything heavy: three.js, GSAP and Lenis. Skip works before this arrives. */
const loadSceneModules = () =>
  Promise.all([import('./scene/SceneManager'), import('./core/ScrollController')])

/** A shared link ending in this, from a CV or LinkedIn, opens the profile without the 3D scene. */
const PROFILE_LINK = '#profile'

/** On a slow connection the greybox shows after this, and models join as they arrive. */
const REVEAL_AFTER_MS = 6000

function bootstrap(): () => void {
  const container = document.querySelector<HTMLElement>('#app')
  const track = document.querySelector<HTMLElement>('#scroll-track')
  const hud = document.querySelector<HTMLElement>('#hud')
  const skipButton = document.querySelector<HTMLButtonElement>('#skip')
  const cover = document.querySelector<HTMLElement>('#preloader')
  if (!container || !track || !hud || !skipButton || !cover) {
    throw new Error('Missing #app, #scroll-track, #hud, #skip or #preloader in index.html')
  }

  i18n.start()
  const bus = new EventBus()
  const machine = new AppStateMachine(bus)
  const handoff = new ProfileHandoff(bus, machine)
  const skip = new SkipButton(skipButton, bus)
  const overlay = new ProfileOverlay(document.body, [container, hud], skipButton, bus)
  const preloader = new Preloader(cover, bus)
  const languages = createLanguageSwitcher()
  hud.append(languages)
  const stopWatchingMotion = watchMotionPreference(bus)
  const cleanups: Array<() => void> = [
    () => bus.dispose(),
    () => handoff.dispose(),
    () => skip.dispose(),
    () => overlay.dispose(),
    stopWatchingMotion,
    () => preloader.dispose(),
    () => languages.remove(),
    i18n.onChange((lang) => bus.emit('lang:change', { lang })),
  ]
  let disposed = false
  let sceneStarted = false
  let revealTimer = 0
  let context: WebGL2RenderingContext | null = null

  bus.on('scene:ready', () => {
    if (machine.current === 'LOADING') machine.transition('INTRO')
  })
  bus.on('scene:unavailable', ({ reason }) => {
    if (import.meta.env.DEV) console.info(`[main] No 3D scene, showing the profile: ${reason}`)
    machine.transition('PROFILE_ELEGANT')
  })

  const startScene = async (): Promise<void> => {
    let modules: Awaited<ReturnType<typeof loadSceneModules>>
    try {
      modules = await loadSceneModules()
    } catch (error) {
      if (!disposed) {
        bus.emit('scene:unavailable', {
          reason: error instanceof Error ? error.message : String(error),
        })
      }
      return
    }
    // A visitor who skipped first gets no WebGL work until they ask for the scene.
    if (disposed || sceneStarted || isProfileState(machine.current)) return
    sceneStarted = true

    const [{ SceneManager }, { ScrollController }] = modules
    const scene = SceneManager.create(container, bus, context)
    context = null
    if (!scene) return
    cleanups.push(() => scene.dispose())
    const hotspots = new HotspotManager(container, bus)
    cleanups.push(() => hotspots.dispose())
    // Announced once at startup, before the scene existed to hear it.
    cleanups.push(watchMotionPreference(bus))
    // Nothing is drawn behind the cover: the greybox would only cost time before the models
    // replace it. On a slow connection it is shown after a while and they join it.
    await Promise.race([
      scene.loadModels(),
      new Promise<void>((resolve) => {
        revealTimer = window.setTimeout(resolve, REVEAL_AFTER_MS)
      }),
    ])
    window.clearTimeout(revealTimer)
    await scene.prepare()
    if (disposed) return
    scene.start()
    // After start(), so a reload partway down the page syncs from INTRO.
    const scroll = new ScrollController(track, bus)
    cleanups.push(() => scroll.dispose())
    handoff.attach(scroll)
    bus.emit('load:done')
    scene.checkFrameRate()

    // The DEV guard lets the bundler drop the panel and lil-gui from production.
    if (
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).get('debug') === 'true'
    ) {
      const { DebugPanel } = await import('./scene/debug/DebugPanel')
      if (disposed) return
      const panel = new DebugPanel(scene, scroll)
      cleanups.push(() => panel.dispose())
    }
  }

  bus.on('portfolio:return-to-scene', () => {
    // A reload after this should land in the scene, not back in the profile.
    if (window.location.hash === PROFILE_LINK) {
      history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    if (!sceneStarted) void startScene()
  })

  // The cover and Skip are painted before the slower check for WebGL.
  void yieldToMain().then(() => {
    if (disposed) return
    const device = checkDevice()
    context = device.context
    if (device.flatReason === 'no-webgl2') bus.emit('scene:unavailable', { reason: device.flatReason })
    else if (device.flatReason || window.location.hash === PROFILE_LINK) bus.emit('portfolio:skip-to-elegant')
    else void startScene()
  })

  return () => {
    disposed = true
    window.clearTimeout(revealTimer)
    for (const cleanup of cleanups.reverse()) cleanup()
  }
}

const teardown = bootstrap()

if (import.meta.hot) {
  import.meta.hot.accept()
  import.meta.hot.dispose(teardown)
}

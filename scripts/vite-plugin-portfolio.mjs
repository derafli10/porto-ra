import { resolve } from 'node:path'
import { listModels, readGlb } from './glb.mjs'

const ID = 'virtual:models'
const RESOLVED = `\0${ID}`

/**
 * Tells the app which model files exist, their size and the glTF extensions they use.
 * The app then never requests a missing file, and progress is measured in real bytes.
 */
export function modelManifest() {
  let folder = ''
  const manifest = () => {
    const entries = {}
    for (const { name, path, bytes } of listModels(folder)) {
      try {
        entries[name] = { bytes, extensions: readGlb(path).json.extensionsUsed ?? [] }
      } catch (error) {
        console.warn(`[models] Leaving out ${name}: ${error.message}`)
      }
    }
    return entries
  }
  return {
    name: 'portfolio-models',
    configResolved(config) {
      folder = resolve(config.publicDir, 'models')
    },
    resolveId(id) {
      return id === ID ? RESOLVED : undefined
    },
    load(id) {
      return id === RESOLVED ? `export default ${JSON.stringify(manifest())}` : undefined
    },
    configureServer(server) {
      const refresh = (path) => {
        if (!path.toLowerCase().endsWith('.glb')) return
        const module = server.moduleGraph.getModuleById(RESOLVED)
        if (module) server.moduleGraph.invalidateModule(module)
        server.ws.send({ type: 'full-reload' })
      }
      for (const event of ['add', 'change', 'unlink']) server.watcher.on(event, refresh)
    },
  }
}

/** Sharing previews need absolute addresses, so these tags wait for VITE_SITE_URL. */
export function socialTags(siteUrl) {
  return {
    name: 'portfolio-social-tags',
    transformIndexHtml() {
      if (!siteUrl) return []
      const origin = siteUrl.replace(/\/+$/, '')
      const meta = (property, content) => ({
        tag: 'meta',
        attrs: { property, content },
        injectTo: 'head',
      })
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: `${origin}/` }, injectTo: 'head' },
        meta('og:url', `${origin}/`),
        meta('og:image', `${origin}/og.png`),
        meta('og:image:width', '1200'),
        meta('og:image:height', '630'),
      ]
    },
  }
}

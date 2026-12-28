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
/** Tells search engines who the site is about. Keep in step with HERO and CONTACT_LINKS. */
function person(origin) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Rafliza Ardiansa',
    alternateName: 'Muhammad Rafliza Ardiansa',
    url: `${origin}/`,
    image: `${origin}/images/potrait-hero.webp`,
    jobTitle: 'Software & Hardware Engineer',
    affiliation: {
      '@type': 'CollegeOrUniversity',
      name: 'IPB University',
      department: { '@type': 'Organization', name: 'Vocational School, Applied Computer Engineering' },
    },
    knowsAbout: ['Embedded systems', 'STM32', 'ESP32', 'PCB design', 'Web development', 'Next.js'],
    sameAs: [
      'https://github.com/derafli10',
      'https://www.linkedin.com/in/muhammad-rafliza-ardiansa-318184353',
      'https://www.instagram.com/raph.cpp/',
    ],
  }
}

export function socialTags(siteUrl) {
  const origin = siteUrl ? siteUrl.replace(/\/+$/, '') : ''
  return {
    name: 'portfolio-social-tags',
    /** robots.txt names the sitemap, and a sitemap needs the full address, so both come from VITE_SITE_URL. */
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /']
      if (origin) {
        robots.push('', `Sitemap: ${origin}/sitemap.xml`)
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            `  <url><loc>${origin}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>`,
            '</urlset>',
            '',
          ].join('\n'),
        })
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` })
    },
    transformIndexHtml() {
      if (!origin) return []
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
        {
          tag: 'script',
          attrs: { type: 'application/ld+json' },
          children: JSON.stringify(person(origin)),
          injectTo: 'head',
        },
      ]
    },
  }
}

import { defineConfig, loadEnv } from 'vite'
import { modelManifest, socialTags } from './scripts/vite-plugin-portfolio.mjs'

export default defineConfig(({ mode }) => ({
  plugins: [modelManifest(), socialTags(loadEnv(mode, '.', 'VITE_').VITE_SITE_URL)],
  build: {
    // The three.js core alone is ~550 kB minified (~140 kB gzip); app code stays far below.
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // The core only, so the model loaders stay in a chunk of their own.
            { name: 'three', test: /node_modules[\\/]three[\\/]build[\\/]/ },
            // Scripts only: the page itself imports lenis.css.
            { name: 'motion', test: /node_modules[\\/](gsap|lenis)[\\/].*\.m?js$/ },
          ],
        },
      },
    },
  },
}))

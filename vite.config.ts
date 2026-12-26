import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    // The three.js core alone is ~550 kB minified (~140 kB gzip); app code stays far below.
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }],
        },
      },
    },
  },
})

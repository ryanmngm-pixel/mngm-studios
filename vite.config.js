import { defineConfig } from 'vite'

export default defineConfig({ input: ['index.html', 'terms.html', 'monthly.html'], build: { chunkSizeWarningLimit: 900 } })

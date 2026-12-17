/* Made By Aditya Singh */
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

import { versionPayload } from './src/lib/version'

/* One stamp for this build. The page carries it in the bundle, and the same
   value is written to /version.json (with version, date and environment).
   When the build ids differ, the page is old and reloads itself. That is how
   the phone app picks up a new deploy without a new APK. */
const BUILD_ID = process.env.BUILD_ID ?? String(Date.now())
const ENVIRONMENT = process.env.SIT_ENV ?? (process.env.NODE_ENV === 'development' ? 'development' : 'production')

function buildStamp(): Plugin {
  return {
    name: 'sit-build-stamp',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(versionPayload(BUILD_ID, new Date(), ENVIRONMENT), null, 2),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare(), buildStamp()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  server: { port: 5321, strictPort: false },
})

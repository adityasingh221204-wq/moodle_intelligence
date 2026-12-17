/* Made By Aditya Singh */
/*
  Vercel build config: plain React + Vite, no Cloudflare Worker plugin, so the
  output is a static site in dist/client. The API lives in api/index.ts and is
  compiled by Vercel as a Node.js function. The normal Cloudflare build still
  uses vite.config.ts and is not changed.
*/
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

import { versionPayload } from './src/lib/version'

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
  plugins: [react(), tailwindcss(), buildStamp()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  build: { outDir: 'dist/client', emptyOutDir: true },
  server: { port: 5321, strictPort: false },
})

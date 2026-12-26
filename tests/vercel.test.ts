/* Made By Aditya Singh */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import apiHandler from '../api/index'
import apiApp from '../src/worker/index'
import { FUNCTION_CONFIG, ROUTES } from '../scripts/vercel-output.mjs'
import { clientOptions, needsSsl } from '../src/worker/db'

const BASE = 'https://sit-zine.vercel.app'

async function call(path: string, init?: RequestInit): Promise<Response> {
  return apiApp.fetch(new Request(`${BASE}${path}`, init))
}

describe('Vercel API entry', () => {
  it('exports a Node (request, response) handler as the only export', async () => {
    // The Build Output API "Nodejs" launcher calls the default export as a
    // function. A fetch-style object is not called, and extra named exports
    // confuse the launcher; either way the function fails at runtime with
    // FUNCTION_INVOCATION_FAILED.
    expect(typeof apiHandler).toBe('function')
    const source = readFileSync(new URL('../api/index.ts', import.meta.url), 'utf8')
    expect(source).not.toMatch(/^export\s+(?!default)/m)
  })

  it('serves /api/health through the shared Hono app', async () => {
    const res = await call('/api/health')
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean; at: string }
    expect(body.ok).toBe(true)
    expect(Number.isNaN(Date.parse(body.at))).toBe(false)
  })

  it('reads secrets from process.env when there are no Worker bindings', async () => {
    const oldKey = process.env.VAPID_PUBLIC_KEY
    const oldVault = process.env.VAULT_KEY
    process.env.VAPID_PUBLIC_KEY = 'test-vapid-public-key'
    process.env.VAULT_KEY = 'test-vault-key-with-enough-characters'
    try {
      const push = await call('/api/push/key')
      expect(push.status).toBe(200)
      const pushBody = (await push.json()) as { key: string; enabled: boolean }
      expect(pushBody).toEqual({ key: 'test-vapid-public-key', enabled: true })

      const session = await call('/api/session')
      expect(session.status).toBe(200)
      const sessionBody = (await session.json()) as { authenticated: boolean; vault: string }
      expect(sessionBody.authenticated).toBe(false)
      expect(sessionBody.vault).toBe('secret')
    } finally {
      if (oldKey === undefined) delete process.env.VAPID_PUBLIC_KEY
      else process.env.VAPID_PUBLIC_KEY = oldKey
      if (oldVault === undefined) delete process.env.VAULT_KEY
      else process.env.VAULT_KEY = oldVault
    }
  })

  it('rejects a cross-site write with 403 before it reaches Moodle', async () => {
    const res = await call('/api/logout', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
    })
    expect(res.status).toBe(403)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('allows a same-origin write and clears the cookie', async () => {
    const res = await call('/api/logout', {
      method: 'POST',
      headers: { origin: BASE },
    })
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toContain('sip_vault=')
  })

  it('keeps the 24 KB body limit', async () => {
    const res = await call('/api/alerts', {
      method: 'POST',
      headers: { origin: BASE, 'content-type': 'application/json' },
      body: JSON.stringify({ items: [{ id: 'x', title: 'y'.repeat(30 * 1024) }] }),
    })
    expect(res.status).toBe(413)
    expect((await res.json()) as { error: string }).toEqual({ error: 'Request is too large.' })
  })

  it('answers 401 for sync without a session and 404 for unknown API routes', async () => {
    const sync = await call('/api/sync')
    expect(sync.status).toBe(401)
    expect(((await sync.json()) as { code: string }).code).toBe('unauthenticated')

    const missing = await call('/api/does-not-exist')
    expect(missing.status).toBe(404)
  })

  it('never calls a missing ASSETS binding for non-API paths', async () => {
    const res = await call('/not-an-api-path')
    expect(res.status).toBe(404)
    expect(((await res.json()) as { error: string }).error).toBe('Not found.')
  })
})

describe('Vercel deploy config', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as {
    framework: null
    buildCommand: string
    installCommand: string
    outputDirectory?: string
  }
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    scripts: Record<string, string>
  }
  type Route = { src?: string; dest?: string; handle?: string; continue?: boolean; headers?: Record<string, string> }
  const routes = ROUTES as Route[]

  it('builds the static site without the Cloudflare plugin and bundles the API function', () => {
    expect(config.framework).toBeNull()
    expect(config.buildCommand).toBe('npm run build:vercel')
    expect(config.installCommand).toBe('npm ci')
    // The build writes .vercel/output (Build Output API), so no outputDirectory.
    expect(config.outputDirectory).toBeUndefined()
    expect(pkg.scripts['build:vercel']).toContain('vite.vercel.config.ts')
    expect(pkg.scripts['build:vercel']).toContain('scripts/vercel-output.mjs')
    const vercelConfig = readFileSync(new URL('../vite.vercel.config.ts', import.meta.url), 'utf8')
    expect(vercelConfig).not.toContain('@cloudflare/vite-plugin')
  })

  it('routes /api/* to one bundled Node 22 function with a 60 s limit', () => {
    expect(routes).toContainEqual({ src: '/api/(.*)', dest: '/api/hono' })
    expect(routes).toContainEqual({ handle: 'filesystem' })
    expect(FUNCTION_CONFIG).toMatchObject({
      runtime: 'nodejs22.x',
      handler: 'index.mjs',
      launcherType: 'Nodejs',
      maxDuration: 60,
    })
  })

  it('keeps the version and service worker headers', () => {
    expect(routes).toContainEqual({
      src: '/version.json',
      headers: { 'cache-control': 'no-store' },
      continue: true,
    })
    expect(routes).toContainEqual({ src: '/sw.js', headers: { 'cache-control': 'no-cache' }, continue: true })
  })

  it('ships both APK links as static files', () => {
    for (const name of ['sit-zine.apk', 'sit-intelligence.apk']) {
      const apk = readFileSync(new URL(`../public/downloads/${name}`, import.meta.url))
      expect(apk.byteLength).toBeGreaterThan(1_000_000)
    }
    // The SPA fallback must not swallow downloads, assets, version.json or API paths.
    const fallback = routes.find((rule) => rule.dest === '/index.html')
    expect(fallback?.src).toContain('api/')
    expect(fallback?.src).toContain('downloads/')
    expect(fallback?.src).toContain('\\\\..*')
  })

  it('enables TLS for Neon and sslmode=require, and not for local Postgres', () => {
    expect(needsSsl('postgresql://u:p@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require')).toBe(true)
    expect(needsSsl('postgresql://u:p@ep-cool.ap-southeast-1.aws.neon.tech/neondb')).toBe(true)
    expect(needsSsl('postgresql://u:p@localhost:5432/sit')).toBe(false)
    expect(clientOptions('postgresql://u:p@ep-cool.neon.tech/neondb')).toEqual({ ssl: { rejectUnauthorized: false } })
    expect(clientOptions('postgresql://u:p@localhost:5432/sit')).toEqual({})
  })
})

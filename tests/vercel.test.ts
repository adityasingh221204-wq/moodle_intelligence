/* Made By Aditya Singh */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import apiHandler from '../api/index'
import { clientOptions, needsSsl } from '../src/worker/db'

const BASE = 'https://sit-zine.vercel.app'

async function call(path: string, init?: RequestInit): Promise<Response> {
  return apiHandler(new Request(`${BASE}${path}`, init))
}

describe('Vercel API entry', () => {
  it('serves /api/health through hono/vercel handle()', async () => {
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
    buildCommand: string
    outputDirectory: string
    functions: Record<string, { maxDuration: number }>
    rewrites: { source: string; destination: string }[]
  }
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    scripts: Record<string, string>
  }

  it('builds the static site without the Cloudflare plugin and routes /api/* to api/index.ts', () => {
    expect(config.buildCommand).toBe('npm run build:vercel')
    expect(config.outputDirectory).toBe('dist/client')
    expect(config.functions['api/index.ts'].maxDuration).toBe(60)
    expect(config.rewrites).toContainEqual({ source: '/api/(.*)', destination: '/api/index' })
    expect(config.rewrites.some((rule) => rule.destination === '/index.html')).toBe(true)
    expect(pkg.scripts['build:vercel']).toContain('vite.vercel.config.ts')
    const vercelConfig = readFileSync(new URL('../vite.vercel.config.ts', import.meta.url), 'utf8')
    expect(vercelConfig).not.toContain('@cloudflare/vite-plugin')
  })

  it('ships both APK links as static files', () => {
    for (const name of ['sit-zine.apk', 'sit-intelligence.apk']) {
      const apk = readFileSync(new URL(`../public/downloads/${name}`, import.meta.url))
      expect(apk.byteLength).toBeGreaterThan(1_000_000)
    }
    // The SPA fallback must not swallow downloads, assets, version.json or API paths.
    const fallback = config.rewrites.find((rule) => rule.destination === '/index.html')
    expect(fallback?.source).toContain('api/')
    expect(fallback?.source).toContain('downloads/')
    expect(fallback?.source).toContain('\\..*')
  })

  it('enables TLS for Neon and sslmode=require, and not for local Postgres', () => {
    expect(needsSsl('postgresql://u:p@ep-cool-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require')).toBe(true)
    expect(needsSsl('postgresql://u:p@ep-cool.ap-southeast-1.aws.neon.tech/neondb')).toBe(true)
    expect(needsSsl('postgresql://u:p@localhost:5432/sit')).toBe(false)
    expect(clientOptions('postgresql://u:p@ep-cool.neon.tech/neondb')).toEqual({ ssl: { rejectUnauthorized: false } })
    expect(clientOptions('postgresql://u:p@localhost:5432/sit')).toEqual({})
  })
})

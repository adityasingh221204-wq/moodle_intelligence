/* Made By Aditya Singh */
/*
  Finish the Vercel build with the Build Output API (v3).

  Vercel's own Node builder compiles api/index.ts file by file and does not
  follow the TypeScript import ../src/worker/index, so the function failed at
  runtime with ERR_MODULE_NOT_FOUND. This script bundles api/index.ts with
  esbuild (shipped with Vite) into ONE self-contained function file, then writes
  the output tree Vercel deploys:

    .vercel/output/config.json                        routes + headers
    .vercel/output/static/                            the dist/client site
    .vercel/output/functions/api/index.func/
      index.mjs                                       the bundled Hono app
      .vc-config.json                                 Node 22, 60 s limit

  Cloudflare and the normal `npm run build` are not changed.
*/
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))

export const MAX_DURATION = 60

export const ROUTES = [
  // Headers first, without stopping routing.
  { src: '/version.json', headers: { 'cache-control': 'no-store' }, continue: true },
  { src: '/sw.js', headers: { 'cache-control': 'no-cache' }, continue: true },
  // Temporary probes: tiny functions that show whether a plain Node handler boots.
  { src: '/api/ping', dest: '/api/ping' },
  { src: '/api/ping2', dest: '/api/ping2' },
  { src: '/api/diag', dest: '/api/diag' },
  // Every /api/* request goes to the one bundled Hono function.
  { src: '/api/(.*)', dest: '/api/index' },
  // Static files from .vercel/output/static (pages, assets, APKs).
  { handle: 'filesystem' },
  // App routes fall back to the single-page app.
  { src: '/((?!api/|downloads/|assets/|.*\\..*).*)', dest: '/index.html' },
]

export const FUNCTION_CONFIG = {
  runtime: 'nodejs22.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  maxDuration: MAX_DURATION,
}

async function main() {
  const out = join(root, '.vercel', 'output')
  const staticSrc = join(root, 'dist', 'client')
  const funcDir = join(out, 'functions', 'api', 'index.func')

  if (!existsSync(join(staticSrc, 'index.html'))) {
    console.error('vercel-output: dist/client/index.html is missing. Run the Vite build first.')
    process.exit(1)
  }

  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'static'), { recursive: true })
  mkdirSync(funcDir, { recursive: true })

  cpSync(staticSrc, join(out, 'static'), { recursive: true })

  await build({
    entryPoints: [join(root, 'api', 'index.ts')],
    outfile: join(funcDir, 'index.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    // pg-native is an optional native add-on that pg only tries when asked for.
    external: ['pg-native'],
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module';\nconst require = __createRequire(import.meta.url);",
    },
    logLevel: 'warning',
  })

  writeFileSync(join(funcDir, '.vc-config.json'), JSON.stringify(FUNCTION_CONFIG, null, 2) + '\n')

  // Temporary probes (remove after checking the runtime).
  const pingBody =
    "export default function handler(req, res) { res.statusCode = 200; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: true, node: process.version, url: req.url })) }\n"
  for (const [name, helpers] of [['ping', true], ['ping2', false]]) {
    const dir = join(out, 'functions', 'api', `${name}.func`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.mjs'), pingBody)
    writeFileSync(
      join(dir, '.vc-config.json'),
      JSON.stringify({ ...FUNCTION_CONFIG, shouldAddHelpers: helpers }, null, 2) + '\n',
    )
  }

  // Temporary diag probe: load a copy of the bundled function and report any error.
  const diagDir = join(out, 'functions', 'api', 'diag.func')
  mkdirSync(diagDir, { recursive: true })
  cpSync(join(funcDir, 'index.mjs'), join(diagDir, 'bundle.mjs'))
  writeFileSync(
    join(diagDir, 'index.mjs'),
    `import { Readable } from 'node:stream'
export default async function handler(req, res) {
  const out = {}
  try {
    const m = await import('./bundle.mjs')
    out.loaded = true
    out.types = [typeof m.default, typeof m.app]
    try {
      const r = await m.app.fetch(new Request('https://diag.local/api/health'))
      out.health = r.status
      out.body = await r.text()
    } catch (e) {
      out.fetchError = String((e && e.stack) || e)
    }
    try {
      const fakeReq = new Readable({ read() {} })
      fakeReq.method = 'GET'
      fakeReq.url = '/api/health'
      fakeReq.headers = { host: 'diag.local' }
      const fakeRes = {
        statusCode: 0,
        headersSent: false,
        headers: {},
        setHeader(k, v) { this.headers[k] = v },
        getHeader(k) { return this.headers[k] },
        end(b) { this.body = b ? String(b).slice(0, 300) : '' },
        on() {},
        once() {},
        removeListener() {},
        emit() {},
      }
      await m.default(fakeReq, fakeRes)
      out.direct = true
      out.directStatus = fakeRes.statusCode
      out.directBody = fakeRes.body
      out.directHeaders = fakeRes.headers
    } catch (e) {
      out.directError = String((e && e.stack) || e)
    }
  } catch (e) {
    out.loadError = String((e && e.stack) || e)
    out.name = e && e.name
    out.code = e && e.code
  }
  res.statusCode = 200
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify(out))
}
`,
  )
  writeFileSync(join(diagDir, '.vc-config.json'), JSON.stringify({ ...FUNCTION_CONFIG, shouldAddHelpers: true }, null, 2) + '\n')
  writeFileSync(join(out, 'config.json'), JSON.stringify({ version: 3, routes: ROUTES }, null, 2) + '\n')

  console.log('vercel-output: .vercel/output ready (bundled api function + static site)')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main()
}

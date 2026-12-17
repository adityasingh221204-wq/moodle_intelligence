/* Made By Aditya Singh */
/*
  Finish every web build (Cloudflare and Vercel):
  1. Strip hidden files and source maps from dist/ (the Sites uploader refuses them).
  2. Copy public/ assets (icons, manifest, sw.js, downloads APKs) into dist/client.
  3. Make sure both APK names exist: sit-zine.apk and the old sit-intelligence.apk.
  4. Write dist/client/version.json, reusing the build id that Vite stamped into
     the page bundle so the update check still matches.
*/
import { copyFileSync, cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')

function clean(dir) {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.') || name.endsWith('.map')) {
      rmSync(path, { recursive: true, force: true })
      continue
    }
    if (statSync(path).isDirectory()) clean(path)
  }
}

clean(dist)

const outDir = existsSync(join(dist, 'client')) ? join(dist, 'client') : dist
const publicDir = join(root, 'public')
if (existsSync(publicDir)) {
  cpSync(publicDir, outDir, { recursive: true, force: true })
}

// Keep the old APK link working even if only one of the two files is present.
const apkNames = ['sit-zine.apk', 'sit-intelligence.apk']
const downloads = join(outDir, 'downloads')
for (const name of apkNames) {
  const target = join(downloads, name)
  if (existsSync(target)) continue
  const source = apkNames.map((other) => join(downloads, other)).find((path) => existsSync(path))
  if (source) {
    copyFileSync(source, target)
  } else {
    console.warn(`postbuild: no APK found for downloads/${name}; the web app still works, but that link will 404.`)
  }
}

// version.json: keep the build id from the Vite stamp (so it equals __BUILD_ID__).
const versionPath = join(outDir, 'version.json')
let existing = null
try {
  existing = JSON.parse(readFileSync(versionPath, 'utf8'))
} catch {
  existing = null
}
const versionSource = readFileSync(join(root, 'src/lib/version.ts'), 'utf8')
const version = existing?.version ?? /APP_VERSION = '([^']+)'/.exec(versionSource)?.[1] ?? '0.0.0'
const payload = {
  version,
  build: existing?.build ?? process.env.BUILD_ID ?? String(Date.now()),
  date: existing?.date ?? new Date().toISOString(),
  environment: existing?.environment ?? process.env.SIT_ENV ?? 'production',
}
writeFileSync(versionPath, JSON.stringify(payload, null, 2) + '\n')
console.log(`postbuild: ${outDir} ready (version ${payload.version}, build ${payload.build})`)

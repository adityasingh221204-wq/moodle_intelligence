/* Made By Aditya Singh */
/*
  Vercel entry for the SIT Zine API.

  One function serves every /api/* route on the Vercel Node.js runtime. It
  wraps the exact same Hono app as the Cloudflare Worker (src/worker/index.ts),
  so there is no second copy of any route. Vercel routes /api/* here through
  .vercel/output/config.json; static pages and /downloads/* are served by
  Vercel itself.

  The build bundles this file into ONE self-contained function with esbuild
  (scripts/vercel-output.mjs), so imports of ../src/worker/index are inside the
  bundle and Vercel does not resolve them at runtime.

  The default export is a Node.js (request, response) handler, because that is
  what the Build Output API "Nodejs" launcher calls. A fetch-style object
  export is not called by that launcher and fails at runtime with
  FUNCTION_INVOCATION_FAILED. The small bridge below turns the Node request
  into a Web Request, runs the shared Hono app, and writes the Response back.

  The default export must be the ONLY export. Vercel's Node bootstrap reads
  extra named exports (such as a Hono `app` or a `config` object) as handler
  hints and fails the whole function with FUNCTION_INVOCATION_FAILED.

  Sync can scrape Moodle for up to 22 seconds, so ask for the full 60 second
  Hobby limit. Vercel passes secrets as process.env; the shared app reads them
  in its env middleware.
*/
import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'

import app from '../src/worker/index'

const NO_BODY = new Set(['GET', 'HEAD'])

function toWebRequest(req: IncomingMessage): Request {
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const item of value) headers.append(name, item)
    } else if (value !== undefined) {
      headers.set(name, value)
    }
  }

  const host = req.headers.host ?? 'localhost'
  const url = `https://${host}${req.url ?? '/'}`
  const method = (req.method ?? 'GET').toUpperCase()

  const init = { method, headers } as RequestInit & { duplex?: 'half' }
  if (!NO_BODY.has(method)) {
    // Node 20+ can hand the request stream straight to fetch.
    init.body = Readable.toWeb(req) as unknown as ReadableStream
    init.duplex = 'half'
  }

  return new Request(url, init)
}

async function sendWebResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status

  response.headers.forEach((value, name) => {
    if (name.toLowerCase() === 'set-cookie') return
    res.setHeader(name, value)
  })

  const cookies = response.headers.getSetCookie()
  if (cookies.length > 0) res.setHeader('set-cookie', cookies)

  if (!response.body) {
    res.end()
    return
  }

  res.end(Buffer.from(await response.arrayBuffer()))
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const webRequest = toWebRequest(req)
    await sendWebResponse(res, await app.fetch(webRequest))
  } catch (error) {
    if (!res.headersSent) res.statusCode = 500
    res.end(JSON.stringify({ error: 'Server error.', code: 'internal' }))
    console.error('vercel api error', error)
  }
}

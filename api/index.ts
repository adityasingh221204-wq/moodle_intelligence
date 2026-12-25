/* Made By Aditya Singh */
/*
  Vercel entry for the SIT Zine API.

  One function serves every /api/* route on the Vercel Node.js runtime. It
  wraps the exact same Hono app as the Cloudflare Worker (src/worker/index.ts),
  so there is no second copy of any route. Vercel routes /api/* here through
  vercel.json; static pages and /downloads/* are served by Vercel itself.

  The build bundles this file into ONE self-contained function with esbuild
  (scripts/vercel-output.mjs), so imports of ../src/worker/index are inside the
  bundle and Vercel does not resolve them at runtime.

  Sync can scrape Moodle for up to 22 seconds, so ask for the full 60 second
  Hobby limit. Vercel passes secrets as process.env; the shared app reads them
  in its env middleware.
*/
import app from '../src/worker/index'

export default {
  fetch(request: Request): Response | Promise<Response> {
    return app.fetch(request)
  },
}

# Deploy SIT Zine on Vercel (free Hobby plan) + Neon Postgres

This guide puts the **same SIT Zine website and the same API** on one Vercel
project, with a free Neon Postgres database for alerts. No feature is removed:
`/api/health`, `/api/session`, `/api/login`, `/api/logout`, `/api/sync`,
`/api/attendance`, `/api/files/fetch`, `/api/push/key`, `/api/alerts`, `/api/alerts/read` and `/api/calendar/*` all run
from `api/index.ts` through the exact same Hono app the Cloudflare Worker uses
(`src/worker/index.ts`). There is no second copy of any route.

The build bundles `api/index.ts` and everything it imports into `bundle.mjs`
with esbuild and writes a tiny `index.mjs` handler in
`.vercel/output/functions/api/hono.func` (`scripts/vercel-output.mjs`). Vercel
deploys that as one Node 22 function, so Node never has to resolve
`../src/worker/index` at runtime.

**The Cloudflare deploy and the APK links stay as they are.** Do not delete
them until you have tested the Vercel URL.

```
Browser / Android WebView
   │
   ├── /, /app, /m, /downloads/*.apk, /version.json  →  Vercel static files (.vercel/output/static)
   └── /api/*                                         →  api/index.ts bundled to one Node.js function
                                                              │
                                                              ├── Moodle (lms.sitpune.edu.in)
                                                              └── Neon Postgres (alerts)
```

---

## What you need to paste (environment variables)

Set these in Vercel under **Project → Settings → Environment Variables** for
**Production** and **Preview**:

| Name | Value to paste | Notes |
| --- | --- | --- |
| `MOODLE_BASE_URL` | `https://lms.sitpune.edu.in` | No trailing slash. |
| `VAULT_KEY` | 32 random bytes in base64. Generate it with the command below. | At least 16 characters. Keep it secret and never change it later: changing it logs everyone out. You may reuse the Cloudflare `VAULT_KEY` if you still have it. |
| `VAPID_PUBLIC_KEY` | Your existing `VAPID_PUBLIC_KEY` from Cloudflare, **or** generate a pair with `npx web-push generate-vapid-keys` and paste only the **Public Key**. | Optional for the app to work. Without it `/api/push/key` returns `enabled: false` and in-app alerts still work. `VAPID_PRIVATE_KEY` is not read by the current worker code. |
| `DATABASE_URL` | Neon **pooled** connection string: `postgresql://neondb_owner:...@ep-xxxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require` | Copy it from Neon (Part 1). TLS is added automatically for `*.neon.tech` and `sslmode=require`. |

Optional build-time variable: `SIT_ENV=production` (this is the default; it only
labels `/version.json`).

Generate `VAULT_KEY` (copy the one line it prints):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Cloudflare variables and how they map on Vercel:

- `MOODLE_BASE_URL` — set on both. The code also defaults to
  `https://lms.sitpune.edu.in`, but set it anyway.
- `VAULT_KEY` — set on both (Wrangler secret / Vercel env). Encrypts the cookie
  vault. The Web Crypto code and `btoa`/`atob` work on Node 20+ on Vercel.
- `VAPID_PUBLIC_KEY` — optional on both.
- `DATABASE_URL` — set on both (Wrangler secret / Vercel env). The same Neon
  database can be used by both deployments, so alerts are shared.
- `SIT_ENV` — optional build-time label; `production` by default.
- `VAPID_PRIVATE_KEY` — present in `.env.example`, but no current worker route
  reads it. You can ignore it on Vercel.

---

## Part 1 — Create a free Neon Postgres database

1. Open <https://neon.com> (formerly neon.tech) and click **Sign up**.
   Sign in with Google or GitHub. The **Free** plan is selected by default.
2. Click **New Project** (or **Create project**).
3. Fill in:
   - **Project name**: `sit-zine`
   - **Postgres version**: keep the default (16 or 17).
   - **Region**: choose the one closest to your Vercel region (for India,
     Singapore / Mumbai if offered). It does not have to match exactly.
4. Click **Create project**. Wait a few seconds for the dashboard to open.
5. On the project dashboard, click **Connect**.
6. In the Connect window:
   - Turn **Pooled connection** ON (the host contains `-pooler`).
   - Make sure **Connection string** is shown (it starts with `postgresql://`).
   - Copy the whole string. It contains the password and ends with
     `?sslmode=require`.
7. Keep this string safe. You will paste it twice: into your local `.env` for
   the migration, and into Vercel as `DATABASE_URL`.

If the copy misses `?sslmode=require`, add it at the end. `src/worker/db.ts` and
`scripts/db-migrate.mjs` turn on TLS for `*.neon.tech` hosts and for
`sslmode=require` URLs.

---

## Part 2 — Create the alerts table (`db:migrate`)

Run this once from your computer, in the project folder, before or after the
first deploy. It creates `alerts` from `db/migrations/001_alerts.sql`, `attendance_cache`
(the last good Moodle attendance per user) from `db/migrations/002_attendance.sql`,
and `file_cache` (server cache for real Moodle course file downloads) from
`db/migrations/003_files.sql`.

1. Install packages if you have not already: `npm ci`
2. Create a file named `.env` in the project folder (it is git-ignored). Put
   your Neon pooled string in it:

   ```dotenv
   DATABASE_URL="postgresql://neondb_owner:PASSWORD@ep-xxxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require"
   ```

   Keep the quotes if the password has special characters.
3. Run:

   ```bash
   npm run db:migrate
   ```

   It prints the applied migration and the existing tables; you should see
   `alerts` and `alerts_read`. Running it again is safe.

**Alternative (no local setup):** in the Neon dashboard open **SQL Editor**,
paste the whole contents of `db/migrations/001_alerts.sql`, then `002_attendance.sql`, then `003_files.sql`, and click **Run** for each.

---

## Part 3 — Put the project on Vercel

1. Open <https://vercel.com/signup> and click **Continue with GitHub**. Approve
   the GitHub login. Choose the **Hobby** plan (free); do not enter a card.
2. On the Vercel dashboard click **Add New… → Project**.
3. Find `adityasingh221204-wq/moodle_intelligence` in the list and click
   **Import**. If you do not see it, click **Adjust GitHub App Permissions**,
   give Vercel access to that repository, then come back.
4. On the **Configure Project** screen set exactly:
   - **Project Name**: `sit-zine` (this gives `https://sit-zine.vercel.app` if
     free; any name works).
   - **Framework Preset**: **Other** (not Vite — the Vercel build has its own
     config file).
   - **Root Directory**: `./` (leave as is).
   - **Build and Output Settings** → open it and set:
     - **Build Command**: `npm run build:vercel`
     - **Output Directory**: leave empty or default. The build writes
       `.vercel/output` (Build Output API), which Vercel deploys directly; this
       field is not used.
     - **Install Command**: `npm ci`
   - `vercel.json` sets the build command and install command for later
     automatic deploys.
5. Open **Environment Variables** and add the four rows from the table above:
   `MOODLE_BASE_URL`, `VAULT_KEY`, `VAPID_PUBLIC_KEY`, `DATABASE_URL`. Leave
   all environments ticked (Production, Preview, Development is fine too).
6. Click **Deploy**. The first build takes about 2–4 minutes. It runs
   `vite build --config vite.vercel.config.ts` (plain React + Vite, no
   Cloudflare plugin), then `scripts/postbuild.mjs` copies the public assets and
   both APK files into `dist/client` and writes `dist/client/version.json`.
   Then `scripts/vercel-output.mjs` bundles `api/index.ts` with esbuild into
   `.vercel/output/functions/api/hono.func/bundle.mjs`, writes the small
   `index.mjs` handler beside it and copies the site to `.vercel/output/static`. Vercel deploys that tree: one Node 22 function with
   a 60 s max duration plus the static files.
7. Wait for the confetti / **Ready** screen. Click **Visit** or open the URL
   shown, for example `https://sit-zine.vercel.app`.

The published Android APK is built for `https://sit-zine.vercel.app`. See
Part 5 for new APK builds.

---

## Part 4 — Test it

Replace `https://sit-zine.vercel.app` below with your real Vercel URL.

### 4.1 API and static files with curl

```bash
curl -s https://sit-zine.vercel.app/api/health
# {"ok":true,"at":"..."}

curl -s https://sit-zine.vercel.app/api/session
# {"authenticated":false,"username":null,...,"vault":"secret"}
# "vault":"secret" proves VAULT_KEY is being read on Vercel.

curl -s https://sit-zine.vercel.app/api/sync
# {"error":"Sign in to Moodle first.","code":"unauthenticated"}  (HTTP 401)

curl -s -o /dev/null -w "%{http_code}\n" https://sit-zine.vercel.app/version.json
# 200
curl -s https://sit-zine.vercel.app/version.json
# {"version":"2.7.1","build":"...","date":"...","environment":"production"}

curl -sIL https://sit-zine.vercel.app/downloads/sit-zine.apk | grep -iE '^HTTP|content-length'
curl -sIL https://sit-zine.vercel.app/downloads/sit-intelligence.apk | grep -iE '^HTTP|content-length'
# both 200 and about 5 MB, not index.html

curl -s -o /dev/null -w "%{http_code}\n" https://sit-zine.vercel.app/app
# 200 (SPA route falls back to index.html)
```

Cross-site write check (must be refused):

```bash
curl -s -i -X POST -H "Origin: https://evil.example" https://sit-zine.vercel.app/api/logout
# HTTP/2 403 and {"error":"This request came from another site."}
```

Alerts store check (after Part 2):

```bash
curl -s https://sit-zine.vercel.app/api/alerts
# {"items":[]}   (an error here means DATABASE_URL or the migration is wrong)
```

Body limit check (must be refused):

```bash
node -e "console.log(JSON.stringify({items:[{id:'x',title:'y'.repeat(30000)}]}))" > /tmp/big.json
curl -s -o /dev/null -w "%{http_code}\n" -X POST -H "Content-Type: application/json" --data-binary @/tmp/big.json https://sit-zine.vercel.app/api/alerts
# 413
```

### 4.2 Browser: login, sync, alerts

1. Open `https://sit-zine.vercel.app` in a browser. Open DevTools → **Network**
   (keep it open).
2. Click **Sign in**, enter your own SIT Pune Moodle username and password,
   submit. You should see the dashboard.
3. Open DevTools → **Application → Cookies → https://sit-zine.vercel.app**.
   Click `sip_vault`. Confirm **HttpOnly** is ticked, **Secure** is ticked
   (the site is HTTPS), **SameSite** is `Lax`, **Path** is `/`. The cookie
   belongs to the Vercel domain, not the Cloudflare domain.
4. Click **Sync** (or reload the dashboard). `GET /api/sync` should return 200
   in Network and attendance, deadlines, notices and files should fill in. The
   request can take up to ~22 seconds while Moodle is scraped; the function is
   allowed 60 seconds.
5. Alerts: after a sync, look at `POST /api/alerts` (200, `{"ok":true,...}`)
   and `GET /api/alerts` (returns your alert items). Open the Alerts area in the
   app, mark one read, then check `POST /api/alerts/read` returns 200. Reload
   the page: read state stays saved in Neon.
6. Calendar: open the Calendar area, connect an iCal link, confirm
   `POST /api/calendar` and `GET /api/calendar` return the events, then remove it
   (`POST /api/calendar/remove`).
7. Sign out with **Log out**: cookies clear, `/api/session` shows
   `authenticated: false` again.
8. `/api/push/key` on the Vercel domain shows your VAPID key if you set
   `VAPID_PUBLIC_KEY`, or `enabled: false` otherwise.

### 4.3 If a redeploy happens

Vercel redeploys on every push to `main`. `/version.json` gets a new `build`,
and open tabs (and the Android WebView) reload themselves to pick up web
changes, as on Cloudflare.

---

## Part 5 — Android app and domain

- Web app and Android Java code call the API with relative `/api/...` paths, so
  the same build works on the Vercel domain, the Cloudflare domain or a custom
  domain, same-origin. No API base URL is hardcoded in the client.
- The **Android shell** loads the live site from `server.url` in
  `capacitor.config.ts`. That domain is now configurable through the
  `SIT_APP_URL` environment variable. It defaults to
  `https://sit-zine.vercel.app`, so a new build opens the Vercel deployment.
- The published APK was built with `SIT_APP_URL=https://sit-zine.vercel.app`.
  An APK already installed on a phone keeps opening the domain it was built
  with. To point a **new** APK at another domain, build it with:

  ```bash
  SIT_APP_URL=https://your-domain npm run build
  npm run android:sync
  npm run android:build
  ```

  Then replace `public/downloads/sit-zine.apk` and
  `public/downloads/sit-intelligence.apk` with the new APK and commit them, so
  Vercel serves the new file.
- If you later add a custom domain in Vercel (**Project → Settings → Domains**),
  use that URL for `SIT_APP_URL` in the next APK build. Cookies are per domain:
  users sign in once on the new domain.

The APK's WebView sign-in at `https://lms.sitpune.edu.in` cannot see the
Vercel cookie, but the app does not rely on that: the Hono API logs in on the
server and keeps the encrypted session in `sip_vault` on the Vercel domain.
Login, sync, alerts and calendar behave the same as on Cloudflare.

---

## Free tier limits in plain words

You do not need a card for either service. Limits reset each month.

**Vercel Hobby (free)**

- For **personal, non-commercial projects** only. If you charge for it or run it
  as a business, Vercel's terms require the Pro plan. This is a student project,
  which fits Hobby.
- Included each month: **100 GB fast data transfer**, **1 million function
  invocations**, **1 million CDN requests**, **4 CPU-hours** of function work,
  and **360 GB-hours** of function memory. **100 deployments per day**; one
  build at a time.
- Functions run for at most **300 seconds** on Hobby; this project asks for
  **60 seconds**, more than enough for the 22-second Moodle scrape.
- If you cross a limit, the project is paused/blocked until the next month (or
  you upgrade). There is no surprise bill on Hobby.
- Static files and functions are served over HTTPS automatically. The domain
  name `*.vercel.app` is free; you can add your own domain later.

For this app, normal use by a handful of students is far below these numbers.
The sync function is the heaviest call (up to ~22 s), so a few hundred syncs a
day still fit inside the CPU and memory allowances.

**Neon Free (free)**

- **1 GB Postgres storage per project** and **100 compute-hours per project per
  month**, plus 5 GB network transfer. Up to 100 projects per account.
- Compute **sleeps after 5 minutes of no use** and wakes on the next request
  (the first alerts call after a quiet spell can take a second longer).
- If a project goes over its monthly compute or storage, it is suspended until
  the next month (or you upgrade). No card, no surprise bill.
- The alerts tables are tiny (text rows); 1 GB is far more than enough.

Check current numbers any time at
<https://vercel.com/docs/plans/hobby> and <https://neon.com/docs/introduction/plans>.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Vercel build says `vite.vercel.config.ts` or `npm run build:vercel` not found | Make sure you imported `adityasingh221204-wq/moodle_intelligence` on `main` and the Build Command is `npm run build:vercel`, Framework Preset **Other**. |
| Function log says `ERR_MODULE_NOT_FOUND: Cannot find module '/var/task/src/worker/index'` | The deployment used the old uncompiled `api/index.ts` entry. Make sure `scripts/vercel-output.mjs` and the `build:vercel` script are on `main`, then **Redeploy**. The function must be the bundled `index.mjs`. |
| Vercel build says the output directory is missing | Clear the **Output Directory** field in Project Settings → Build and Deployment. The build writes `.vercel/output` and Vercel reads that instead. |
| `/api/health` works, `/api/alerts` returns 503 | `DATABASE_URL` is wrong or missing on Vercel, or Part 2 was not run. Check the Neon pooled string includes the password and `sslmode=require`. |
| `/api/files/fetch` returns 502 | The file may be too large (30 MB limit) or Moodle did not send it. If it works once and not after a restart, the `file_cache` table is missing: run `npm run db:migrate` or paste `db/migrations/003_files.sql` in the Neon SQL Editor. |
| `/api/alerts` returns 502 | The table is missing. Run `npm run db:migrate` against the same Neon database, or run `db/migrations/001_alerts.sql` in the Neon SQL Editor. |
| `/api/session` shows `"vault":"fallback"` | `VAULT_KEY` is missing or shorter than 16 characters. Add it in Vercel env vars and **Redeploy** (env changes need a new deployment). |
| Everyone gets logged out after changing env vars | `VAULT_KEY` changed. Old cookies cannot be decrypted. Set one stable key and keep it. |
| Sync returns 502 or times out | Check `MOODLE_BASE_URL=https://lms.sitpune.edu.in`; retry once (Moodle can be slow). The function has 60 s, the scraper stops at 22 s. |
| Login returns 403 | The request came from another origin. Use the Vercel URL itself, not an embedded preview or a different domain. |
| `/downloads/sit-zine.apk` returns the HTML page | The APK files are missing from the deployment. They are committed in `public/downloads/`; check the build log shows `postbuild: ... ready` and that the files are in git. |
| Changes on GitHub do not show | Vercel auto-deploys `main`. Check **Deployments** for a failed build, or click **Redeploy** after editing env vars. |

The Cloudflare deployment at
`https://moodle-tracker-y6bl0m-preview.freebuff.site` is untouched by any of
this. Keep it live until every check in Part 4 passes on Vercel.

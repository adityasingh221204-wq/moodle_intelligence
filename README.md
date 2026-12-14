# SIT Intelligence

A private command deck for the SIT Pune Moodle (`lms.sitpune.edu.in`). It signs
in with a real student session, reads the live pages, and computes what the
portal does not show: attendance from marked sessions, safe misses, mandatory
classes, a 48-hour deadline radar, and a diff of every new notice, file and
grade.

**There is no sample data.** Until a real session is connected, every panel is
empty and says why.

## Stack

- **App:** React 19 + TypeScript + Tailwind 4, Vite, Three.js / React Three
  Fiber hero, Lenis smooth scroll, custom magnetic cursor.
- **Server:** a Cloudflare Worker (Hono) that logs in to Moodle, scrapes with
  Cheerio, computes nothing the client cannot verify, and seals the session in
  an AES-256-GCM cookie.
- **Android:** Capacitor config for the same build, with push and local
  notification plugin settings.

## Run it

```sh
npm install
cp .dev.vars.example .dev.vars   # add VAULT_KEY
npm run dev                      # http://localhost:3000
npm run typecheck
npm run build
```

Generate a vault key:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Deploy with `wrangler deploy`, then set the secret:

```sh
wrangler secret put VAULT_KEY
```

## Routes

| Path | What it is |
|---|---|
| `/` | Kinetic landing page: 3D prism hero, bento showcase, the maths, the 48-hour ladder, security model, Android gateway |
| `/app` | Command deck: attendance, work, updates, tools |

## API (Worker)

| Route | Does |
|---|---|
| `GET /api/health` | Liveness for the UI status dot |
| `GET /api/session` | Reads and decrypts the session cookie |
| `POST /api/login` | Logs in to Moodle (`logintoken` → POST → `MoodleSession`, `sesskey`), seals the result |
| `POST /api/logout` | Deletes the cookie |
| `GET /api/sync` | Scrapes courses, attendance, assignments, quizzes, forums and files; refreshes dead sessions silently |
| `GET /api/push/key` | VAPID public key, when configured |

The cookie is `sip_vault`: HttpOnly, Secure, SameSite=Lax, 30 days, AES-256-GCM
with a random 12-byte IV. A tampered cookie fails closed. Passwords are never
logged and never stored server-side.

## Attendance maths (`src/shared/attendance.ts`)

- Present and late count as attended. Excused sessions leave the denominator.
  Unmarked sessions are shown separately and never counted.
- Safe misses: `floor((A − t·N) / t)`, clamped at 0.
- Mandatory classes: `ceil((t·N − A) / (1 − t))`, clamped at 0.
- Two figures per course: the percentage the plugin prints, and the percentage
  the session rows prove, with the gap labelled.
- What-if simulator: attend or miss the next N classes and watch the projection
  against your threshold.

## Sync, diff and alerts

The deck syncs on sign-in, on manual refresh, every five minutes while visible,
and when the tab regains focus. Each sync is compared with the previous snapshot
(stored in IndexedDB, on the device only):

- new announcement, assignment, quiz, file → alert
- changed submission or grade → alert
- new or changed attendance mark → alert
- unsubmitted work inside 48 h → escalation at 48, 24, 6 and 1 hour, one alert
  per bucket

Alerts go through the service worker, so they use the OS notification tray.
Granular toggles (announcements, deadlines, material, attendance) and quiet hours
live in **Tools**.

**Web Push while the app is closed** needs a server-side sender: a Worker route
plus a queue (Cloudflare Queues or Cron Triggers) that calls `web-push` with the
VAPID keys and a stored subscription. That storage is not in this build, so
alerts here fire when the app is open or running in the background. Set
`VAPID_PUBLIC_KEY` to expose the endpoint and finish that sender.

## Android

```sh
npm run build
npm run android:add
npm run android:sync
npm run android:build     # android/app/build/outputs/apk/debug/app-debug.apk
```

For FCM, add `android/app/google-services.json` from Firebase, then wire
`@capacitor/push-notifications`.

The built app is `public/downloads/sit-intelligence.apk` (4.4 MB, package
`in.edu.sit.intelligence`, target SDK 35, debug-signed for sideloading). The
landing page gateway serves that file and its QR code. The app loads the
deployed web app in a native shell (`server.url` in `capacitor.config.ts`), so
the session cookie and the Worker API stay same-origin. Change that URL, then
`npm run android:sync` and `npm run android:build`, to point the app at another
deployment.

For a Play Store upload, use a release keystore instead of the debug key:

```sh
keytool -genkey -v -keystore sit-release.keystore -alias sit -keyalg RSA -keysize 2048 -validity 10000
cd android && ./gradlew bundleRelease   # android/app/build/outputs/bundle/release/
```

## Honest limits

- The parser targets standard Moodle markup (attendance plugin, assign/quiz
  index, forum discussions, course resources). SIT's theme may differ; anything
  it cannot read is reported in the warnings strip instead of guessed.
- Moodle can block datacentre IPs or demand a CAPTCHA. Both are reported with a
  clear message; complete the CAPTCHA in a browser and retry.
- Calendar export is a real `.ics` download generated from your live data. A
  subscribed, auto-updating feed needs a stored snapshot, so it is not offered
  here. Detected dates in announcements are marked provisional and confirmed by
  you with one tap.

## Calendar

Connect Google, Outlook or Apple Calendar with its secret iCal address
(**Settings → pick the calendar → Secret address in iCal format**). The Worker
fetches and parses the feed server side, keeps the link sealed in its own
cookie, and shows it back only as a masked label. The feed is read-only.

You can also add your own events in the Calendar tab. They stay in this
browser and are never sent to SIT or Google.

## Phone app and auto update

The phone layout is the `/m` route. The Android app loads that live URL in a
native shell, so a website change needs no new APK. Each build carries a build
number, served at `/version.json`; an open page compares it with its own and
reloads itself when the server has a newer build. Only native changes (icon,
splash, app name, permissions, plugins) need a new APK.

## Deploy

The app is live at
`https://moodle-tracker-y6bl0m-preview.freebuff.site` (preview environment).
Build with `npm run build`, then deploy the output with `deploy.json` to the
Sites preview environment. Add `VAULT_KEY` in Sites → Secrets so the session
cookie is sealed with your own key.

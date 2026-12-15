# SIT Intelligence

SIT Intelligence is a private web and Android dashboard for the SIT Pune Moodle portal (`lms.sitpune.edu.in`). It signs in with a real student session, reads the live portal pages, and shows attendance, deadlines, notices, files and an external iCal calendar in one place.

The app runs as a React single-page app served by a Cloudflare Worker. The Worker logs in to Moodle, scrapes the portal with Cheerio, seals the session in an encrypted cookie, parses subscribed iCal feeds on the server, and stores the alert history in Postgres. There is no sample data: until a real Moodle session is connected, every panel stays empty and says why. It is a personal student tool and is not affiliated with SIT Pune.

## The problem it solves

SIT Pune students see their attendance on Moodle as one printed percentage per course, next to a long table of marked sessions. It is hard to tell how many classes you can still miss, how many you must attend to recover, or whether the portal figure matches the sessions underneath. Deadlines, quizzes and notices are spread across courses, and nothing warns you before a deadline is close. SIT Intelligence reads the same pages you can already open, does the arithmetic in the open, and keeps one list of what is due and what is next on your calendar.

## Features

### Attendance and deadlines

- Two figures per course: the percentage the attendance plugin prints, and the percentage the marked session rows prove, with the gap labelled.
- Safe misses: `floor((A - t * N) / t)`, floored at zero. Mandatory classes: `ceil((t * N - A) / (1 - t))`, ceiled, so one short answer cannot sink you.
- Present and late count as attended. Excused sessions leave the denominator. Unmarked sessions are shown and never counted.
- A what-if simulator on each course: attend or miss the next N classes and see the projection against your threshold.
- Deadline radar for unsubmitted work at 48, 24, 6 and 1 hour, one alert per bucket.
- Export every Moodle deadline as a real `.ics` file with a 6-hour alarm.

### Work tasks

- The Work tab lists assignments and quizzes that Moodle reports, grouped by overdue, next 7 days and later.
- Each task shows its course, due time and submission status, with a focus room that links back to Moodle.
- Grades appear when Moodle releases them, grouped by course in the marks vault.

### Notices and files

- Course announcements and circulars are listed with course, author, date and a short excerpt.
- New notices, new files, new tasks, grade releases and attendance changes are detected by comparing each sync with the previous snapshot.
- New rows carry a NEW badge on the first sync after they appear.

### Calendar (Moodle and Google iCal)

- The Calendar tab (web) and Dates tab (phone) merge Moodle deadlines and notices with events from any subscribed iCal feed.
- Colour-coded dots: Due, Quiz, Notice for Moodle; Calendar and Exam for feed events; Mine for events you add yourself.
- The day list shows the title, time and location when the event has them, with an "Add to Google Calendar" link.
- Connect a calendar by its secret iCal address. Google, Outlook, Apple and any other `https` or `webcal` iCal link work. The Worker fetches and parses the feed, expands repeating events, and caches the result for 10 minutes.
- The link is read-only: nothing is ever written back to the calendar. It is stored in the same encrypted vault cookie as the Moodle session, shown only as a masked label, and removed on sign-out or with Remove.
- Your own events are kept in this browser only (`localStorage`), never sent to SIT or Google.
- A bad link shows the exact message: "This calendar link did not work. Check it and paste it again."

### Timetable (today, uploaded sheet and Moodle calendar)

- Upload a weekly timetable sheet on web Tools or phone You: `.csv` or `.xlsx`. The sheet is parsed in the browser (SheetJS is loaded only for `.xlsx`); it is never sent to a server.
- Layouts accepted: a list of rows (Day, Start, End, Subject, Teacher / Class Teacher / Faculty, Room / Location, Batch, Hours / Period — loose names and title rows are fine), a grid with days across the top and a time/period column on the left, or a grid with periods across the top and days down the side. Grid cells may hold `Maths / Mr Rao / Room 101` or three lines: subject, teacher, room.
- If the sheet cannot be read, the panel lists the exact row and column: for example `Row 6, column A (Day): "Funday" is not a day.`
- Batch picker: A, B, C and A1–A3 (plus any extra batch in the sheet). Rows without a batch apply to every batch; rows for another batch stay hidden; a row for `A` also covers `A1`–`A3`. The choice is saved with the timetable.
- Add, edit or delete one class by hand when the sheet has a gap. Uploading a new sheet replaces sheet rows and keeps classes added by hand.
- Today card at the top of the home screen on web and phone: next class with time, subject, room, teacher and batch, then the rest of today. After the last class it shows the first class of the next day that has one. With no timetable it shows an empty state with an Upload button.
- Weekly classes appear on the Calendar / Dates tab with their own teal dot (`#0EA5A4`), next to Moodle deadlines and Google Calendar events; the day list shows time, teacher, batch and room. The `.ics` export includes the weekly classes as repeating events.
- Dated entries from the Moodle calendar page (`/calendar/view.php?view=upcoming`) are read during sync and shown in the Today card and on the Calendar tab (pink dot, "Moodle event"). If the page is missing or uses another layout, sync adds a warning and continues.
- Timetable and batch live in this browser only (`localStorage`, key `sip:timetable:v1`), like the profile and own events. Signing out does not erase them. Clearing site data does.

### Realtime alerts

- The notification bell keeps an alert history in Postgres, with a local mirror so the drawer still opens offline.
- Granular switches for announcements, deadlines and grades, study material, attendance, and quiet hours live in Tools (web) and You (phone).
- Alerts use the browser Notification API and service worker when allowed. The app checks the portal every minute with realtime alerts on, and every five minutes otherwise, while the page is visible.

### Profile editing

- Set a display name, programme and batch. The profile is stored in this browser and used on the greeting and avatar; Moodle keeps the official record.
- A privacy blur hides numbers in screenshots on both surfaces.

### The Moodle hub links

- One panel of links that open real `lms.sitpune.edu.in` pages in a new tab: dashboard, courses, calendar, grades, messages, announcements, private files and profile.
- The same links are on the web Tools tab and the phone You tab.

### Installable phone app

- The phone layout lives at `/m` with its own paper theme, bottom tab bar, large numbers and thumb-sized cards: Home, Work, Dates, Updates and You.
- The site is a PWA (manifest and service worker), and an Android app wraps the same live URL in a Capacitor shell. The APK is side-loadable and its download sits on the landing page with a QR code.

### Automatic update on deploy

- Each web build carries a build id, written into the bundle and served at `/version.json`.
- An open page compares its own id with the server copy and reloads itself once when the server has a newer build. The phone app loads the deployed site in its native shell, so a website change reaches the phone with no new APK.
- Only native changes (icon, splash, app name, permissions, Capacitor plugins) need a rebuilt APK.

## Screenshots

Screenshot files are not tracked in this repository. They are kept out of git (see the `shots/` entry in `.gitignore`) to keep the clone small. To see the current screens, open the live deployment:

- Web landing page: `https://moodle-tracker-y6bl0m-preview.freebuff.site/`
- Web dashboard: `https://moodle-tracker-y6bl0m-preview.freebuff.site/app`
- Phone layout: `https://moodle-tracker-y6bl0m-preview.freebuff.site/m`

## Tech stack

- **Server:** Cloudflare Worker with Hono, Cheerio for Moodle HTML parsing, `pg` for Postgres. Bundled by the Cloudflare Vite plugin.
- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS 4, Lucide icons. The landing page uses Three.js, React Three Fiber and Lenis.
- **Database:** Postgres for the notification centre (table `alerts`, migration in `db/migrations/001_alerts.sql`). There is no D1 binding in this build.
- **Android:** Capacitor 7 wraps the live web app in a native shell (`in.edu.sit.intelligence`, target SDK 35, debug-signed for sideloading).
- **Hosting:** Freebuff Sites preview environment, using `deploy.json` as the deploy manifest.

## Architecture

```
src/
  worker/      Cloudflare Worker API: Moodle login and scrape, encryption, calendar fetch and iCal parsing, alerts in Postgres
  components/  Shared React UI: calendar panel and editor, connect-calendar panel, auth and profile dialogs, Moodle hub, Android dialog
  sections/    Tab views: dashboard views (attendance, work, updates, tools, notifications) and the phone deck
  pages/       Route pages: Landing and Dashboard (desktop and phone)
  lib/         Client helpers: API client, calendar model, local events, snapshot diff and .ics export, profile, alerts prefs, update check, external links
  shared/      Types and attendance maths shared by client and Worker
db/
  migrations/  Additive SQL migrations for Postgres
scripts/       Post-build cleanup, database migration runner, Android icon and splash generator
android/       Capacitor Android project (Gradle, manifest, icons, splash, MainActivity)
public/        Static files served with the build: service worker, manifest, favicon
```

Routes:

| Path | What it is |
|---|---|
| `/` | Landing page with live status, feature overview, the maths and the Android download |
| `/app` | Desktop dashboard: Attendance, Work, Calendar, Updates, Tools |
| `/m` | Phone layout: Home, Work, Dates, Updates, You |
| `/404`, `/403`, `/500`, `/503` | Themed error pages with the matching code; any unknown path shows the 404 page |

Worker API:

| Route | Does |
|---|---|
| `GET /api/health` | Liveness check |
| `GET /api/session` | Reads the encrypted session cookie |
| `POST /api/login` | Logs in to Moodle and seals the session in the vault cookie |
| `POST /api/logout` | Deletes the vault cookie |
| `GET /api/sync` | Scrapes the live portal and returns a snapshot; renews a dead session silently |
| `GET /api/calendar` | Returns the cached or fresh calendar feed for the saved link, masked |
| `POST /api/calendar` | Checks a pasted iCal address, fetches it, saves it in the vault cookie |
| `POST /api/calendar/remove` | Forgets the saved calendar link |
| `GET /api/alerts` | Lists stored alerts, newest first |
| `POST /api/alerts` | Stores new alerts |
| `POST /api/alerts/read` | Marks one or all alerts as read |
| `GET /api/push/key` | Returns the VAPID public key when configured |

The cookie is `sip_vault`: HttpOnly, Secure, SameSite=Lax, 30 days, encrypted with AES-256-GCM and a random 12-byte IV. It holds the Moodle credentials and the calendar link. A tampered cookie fails closed. Passwords are never logged and never stored server-side.

## Getting started

### Prerequisites

- Node.js 20.19 or newer (or 22.12 and newer) with npm.
- Optional for the alerts database: a Postgres connection string.
- For the Android build only: a JDK and the Android SDK (Android Studio), plus the Gradle wrapper in `android/`.

### Install and run

```sh
npm ci
cp .dev.vars.example .dev.vars   # add VAULT_KEY for local runs
npm run dev                      # http://localhost:3000
```

Generate a vault key:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Environment files

- `.dev.vars.example` is the template for local development with the Cloudflare Vite plugin. Copy it to `.dev.vars` (git-ignored).
- `.env.example` is the template for `npm run db:migrate`. Copy it to `.env` (git-ignored) and fill `DATABASE_URL`.

### Database

```sh
cp .env.example .env             # add DATABASE_URL
npm run db:migrate               # applies db/migrations/*.sql in name order
```

Migrations are additive only. The script is safe to run again.

### Checks, tests and build

```sh
npm run typecheck
npm test                         # Vitest: unit and fixture tests under tests/
npm run build                    # vite build, then strips hidden files and source maps from dist
```

Tests cover the attendance maths, the Moodle parser (against HTML fixtures in `tests/fixtures/`), the iCal reader, calendar merging and the error page routes. To add a test, place it in `tests/` with a `.test.ts` name.

### Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and on every pull request. It installs from the lockfile with `npm ci`, then runs typecheck, tests and build in that order. A red check means one of the three failed.

### Error pages

Unknown paths show a themed 404 page, and `/403`, `/500` and `/503` show their own code. The phone layout (`/m/...`) keeps the paper theme. A crash while drawing a screen is caught by an error boundary and shows the 500 page with a reload button.

### Deploy

Build the app, then deploy the build output to the Sites preview environment with `deploy.json`:

```sh
npm run build
```

The deploy uses `deploy.json` (entry `dist/sip_attendance_suite/index.js`, assets `dist/client`). On Freebuff Sites, call the site deploy tool with the site id and this manifest. On your own Cloudflare account, `npx wrangler deploy` uses `wrangler.jsonc` instead.

## Configuration and secrets

All values come from Worker bindings or secrets. None is written into source or into a committed file.

| Variable | Where to set it | What it does | When it is unset |
|---|---|---|---|
| `VAULT_KEY` | `.dev.vars` locally; `npx wrangler secret put VAULT_KEY` or Sites Secrets in production | AES-256-GCM key that seals the `sip_vault` cookie (Moodle session and calendar link). Use at least 16 characters; 32 random bytes in base64 is recommended. | The Worker derives a fixed fallback key from source. The app still runs, but `/api/session` reports `vault: "fallback"` and the UI shows a warning to set a real key. |
| `DATABASE_URL` | `.env` for migrations; `npx wrangler secret put DATABASE_URL` or Sites Secrets in production | Postgres connection string for the `alerts` table. | Alert routes answer 503 with a clear message. The in-app alert list still works from the browser mirror, but rows are not shared across devices and read state is local. |
| `MOODLE_BASE_URL` | `wrangler.jsonc` vars (default `https://lms.sitpune.edu.in`) | Base URL the Worker logs in to and scrapes. | Falls back to `https://lms.sitpune.edu.in` in code. |
| `VAPID_PUBLIC_KEY` | `.dev.vars` or Worker secret | Public key for Web Push while the app is closed. | `/api/push/key` reports `enabled: false` with a hint. In-app alerts are not affected. The push sender is not built yet. |
| `VAPID_PRIVATE_KEY` | Listed in `.dev.vars.example` | Reserved for the future Web Push sender. | Not read by the current Worker code. |

Set secrets on a deployed Worker with:

```sh
npx wrangler secret put VAULT_KEY
npx wrangler secret put DATABASE_URL
```

On Freebuff Sites, add the same names in Sites, Secrets, then redeploy. Changing `VAULT_KEY` invalidates existing cookies, so users sign in once more.

## Google Calendar setup

The calendar feature is read-only and free. It needs no Google Cloud project, no API key, no OAuth and no Google sign-in. It uses the calendar's secret iCal address, which Google gives to every calendar. The same panel accepts Outlook, Apple and any other iCal link.

To get the link for Google Calendar:

1. Open `https://calendar.google.com` on a computer and sign in.
2. Click the gear icon, then Settings.
3. On the left, under "Settings for my calendars", click the calendar you want.
4. Scroll down to "Secret address in iCal format" and copy the address.
5. On the web, open Tools and paste it into "Connect Google Calendar". On the phone, open You and paste it into the Google Calendar panel. Press Save link.

Notes:

- "Add calendar, From URL" is a different page. That page adds a calendar to Google. Do not paste the secret address there.
- Outlook: Settings, Calendar, Shared calendars, Publish a calendar, then copy the ICS link.
- Apple Calendar: click the calendar name, Share Calendar, Public Calendar, then copy the `webcal://` link and paste it as it is.
- The secret address works like a password for that calendar's read-only copy. The app hides it, keeps it sealed in the vault cookie, and fetches it only from the server because a browser cannot call the Google URL directly.
- After saving, the panel shows a masked label such as `calendar.google.com/...` and a Remove button. Removing clears the link from the cookie and the cached feed.
- The Worker reads VEVENT blocks (SUMMARY, DTSTART, DTEND, RRULE, LOCATION, DESCRIPTION), expands repeating events inside a one-year window, and caches each feed for 10 minutes.

## Android app

The APK is built from the Capacitor project in `android/`. The app loads the deployed phone layout (`https://moodle-tracker-y6bl0m-preview.freebuff.site/m`) inside a native WebView, so the session cookie and the Worker API stay same-origin and website deploys reach the phone without a new APK.

```sh
npm run build
npm run android:sync             # npx cap sync android, removes the web copy of downloads
npm run android:build            # android/app/build/outputs/apk/debug/app-debug.apk
```

`npm run android:add` creates the `android/` folder from scratch on a new machine. `npm run android:assets` regenerates the SIT launcher icon and splash screens.

Notifications in the Android app: the manifest declares `POST_NOTIFICATIONS`, and the app asks for it on first launch and when realtime alerts are switched on. The decision rules are in `src/lib/notificationPlan.ts`. Inside the app, alerts are posted with `@capacitor/local-notifications` (not the service worker), and deadline reminders (24h, 6h and 1h before due) are scheduled with the phone OS so they arrive with the app closed. When permission is denied, the app shows a line and an "Open notification settings" button backed by the small `NotificationSettingsPlugin` in `android/app/src/main/java/in/edu/sit/intelligence/`. The browser build keeps the service worker and Web Notification path. After a clear no, the app does not ask again in the same session.

To publish a new APK, copy it over `public/downloads/sit-intelligence.apk` and deploy. That folder is git-ignored, so the APK is not stored in this repository. The live download is served at:

- `https://moodle-tracker-y6bl0m-preview.freebuff.site/downloads/sit-intelligence.apk`

The landing page Android dialog links to that file and shows a QR code. For a Play Store upload, use a release keystore and `npm run android:bundle` instead of the debug key.

## Roadmap

- Web Push sender with VAPID keys and a queue, so alerts arrive while the app is closed.
- Firebase Cloud Messaging in the Android build for background notifications.
- More tolerant Moodle parsing for theme and markup changes, with clearer warnings.
- Release signing flow for a Play Store upload.
- Optional weekly timetable view built from Moodle calendar pages.

## Project status

- The web app is live on the preview deployment (`https://moodle-tracker-y6bl0m-preview.freebuff.site`).
- Attendance, work, updates, calendar connect, own events, alerts, profile, Moodle hub, the phone layout, the Android shell and the auto-update check are implemented.
- Live Moodle scraping has been checked against the portal markup in code, but not verified with real SIT credentials in automated tests. Anything the parser cannot read is reported in the warnings strip instead of guessed.
- The alerts drawer needs `DATABASE_URL` and the `alerts` migration to share history across devices.
- The Android APK is debug-signed for sideloading. Deadline reminders are handed to the phone OS and arrive with the app closed; live alerts need the app open in the background. Server-sent push for the browser still needs the Web Push sender.
- Web Push while the app is closed needs the sender listed in the roadmap.

## Licence

No licence file is included in this repository. This is a private project for personal use only. SIT Intelligence is an independent student tool and is not affiliated with or endorsed by SIT Pune.

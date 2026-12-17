# SIT Zine

**SIT Pune Moodle, printed in ink.** SIT Zine (formerly SIT Intelligence) is a
student-made dashboard for **SIT Pune Moodle** (`lms.sitpune.edu.in`) and the
SIT master timetable workbook. It turns your own semester into one black, bone
and blood-red zine: live attendance, deadlines, real timetable, calendar,
notices, files and class reminders on your phone.

> Version **2.5.0** · versionCode **9** · Made By **Aditya Singh** · MIT Licence
> Independent student project. Not affiliated with SIT Pune.

![SIT Zine landing page on desktop](docs/screenshots/landing-desktop.png)

<p align="center">
  <img src="docs/screenshots/landing-phone.png" alt="SIT Zine on a phone" width="300" />
  <img src="docs/screenshots/you-phone.png" alt="YOU settings on a phone: Timetable, Alerts, Appearance, App and version, About" width="300" />
</p>

<p align="center">
  <img src="public/icon-512.png" alt="SIT Zine icon: bone calendar with one red cell and a clock with a red hand" width="140" />
</p>

---

## What is SIT Zine?

SIT Zine is a web app, a phone web app and an Android app in one codebase. Sign
in once with your own Moodle account. The app reads your attendance, deadlines,
notices and files, keeps your timetable on your device, and shows it all in an
ink-zine look.

- **It never writes to Moodle.** It only reads your own pages.
- **It does not invent numbers.** Attendance, labs and classes come from your
  Moodle attendance pages or from a sheet you uploaded. No samples, no fake percentages.
- **Your timetable stays on your device.** The Excel sheet is parsed in the
  browser and saved in `localStorage`; it is never uploaded to a server.

### New in 2.5 — Real Moodle attendance

- **Attendance comes from Moodle, not taps.** The worker reads each course's
  Attendance activity (`/mod/attendance/view.php?id=...`) and the course page
  link. It parses the student session table: date, start time, description,
  status (Present, Absent, Late, Excused), Moodle points and remarks. It also
  reads Moodle's own summary counts and printed percentage. A course with no
  readable attendance is marked **“Not on Moodle yet”**, shows no 0%, and stays
  out of the overall number.
- **Read-only:** the v2.4 Attended / Bunked / Cancelled buttons are gone from
  Today and Bunk Planner. Old `mark:` sessions left in a cached snapshot are
  ignored and stripped on load and sync, so Moodle is the only source.
- **Server-side history:** a sync saves the merged attendance per user (PRN)
  in the `attendance_cache` table and returns it with `/api/sync`. The new
  `GET /api/attendance` returns the last good numbers for that user on any
  device. If Moodle is down or an attendance page changes shape, the last good
  course rows stay and the app shows a calm last-synced note, not an error
  banner. The 22 second sync time limit and request budget are unchanged.
- **Bunk Planner from Moodle numbers:** per subject and per lab (plus overall)
  it shows attended / held, current %, the Moodle-printed % when it differs,
  safe bunks at the saved target, classes to attend in a row for **75%** and
  **80%**, what can still be bunked at each threshold, and recovery steps with
  the % after each class. Target chips stay **65 / 75 / 80 / 85%** (default 80%).
- **Days you missed:** absent, late and excused Moodle sessions grouped by
  date, newest first, with course, slot time and status.
- **Timetable matches:** each timetable subject shows the Moodle course it
  matched (exact name, words, code or initials, with a lab preference).
  Unmatched subjects say **Not on Moodle yet**. The week-ahead view still
  marks the cheapest safe day, now calculated from the Moodle numbers.
- **Offline PDFs:** the **Attendance & bunk sheet** now uses Moodle attendance,
  the 75% / 80% thresholds and the missed-days list. It refreshes when a sync
  brings new attendance and shows **Newer version available** when the target
  changes. Timetable and week PDFs are unchanged.
- Version **2.5.0**, versionCode **9**. The alerts, class reminders, rename,
  icon, YOU settings, 12/24 clock, navigation and both deploy paths are unchanged.

Alerts are confirmed working on a real Android phone: the 08:45 reminder fired
for a 09:00 class. v2.5 does not change the reminder maths or schedule.

---

## Features

| Area | What you get |
| --- | --- |
| **Attendance** | Real Moodle sessions and totals: present, absent, late and excused, attended / held, current % and the Moodle-printed %. Courses with no Moodle attendance say “Not on Moodle yet” and stay out of overall. |
| **Bunk Planner** | Its own screen from the Today card and the command palette. Safe bunks per subject, per lab and overall, recovery steps for 75% and 80%, days you missed, timetable-to-Moodle matches and the 7-day cheapest-day skip planner, all from Moodle numbers. |
| **Offline PDFs** | Three device-made PDFs in YOU > 01 Timetable: weekly timetable grid with rooms and faculty names, next 7 dated days, attendance & bunk sheet with Moodle numbers and missed days. Saved on the device; View, Share or Download with no internet. |
| **Today** | Next class, in-class countdown, rest of the day, tomorrow's first class, Moodle calendar entries, next deadline and next calendar item. Read-only; no manual attendance buttons. |
| **Timetable** | Upload the real SIT master workbook (`.xlsx`, `.csv`). Any semester sheet, batch labs and tutorials, full faculty names, manual add / edit / delete. |
| **Calendar** | Month view with Moodle deadlines, weekly timetable classes for your batch and your own events. Export `.ics` or subscribe in Google Calendar. |
| **Work** | Deadlines sorted by urgency, urgency queue for the next 48 hours, focus room timer, grade-free assignment list. |
| **Notices & files** | Course announcements and new study material from Moodle, with unread markers. |
| **Alerts** | Realtime alerts for notices, files, deadlines, grades and attendance marks, plus quiet hours, the in-app alert inbox and Android notifications. |
| **Class reminders** | On Android: one weekly exact alarm per class of your chosen batch, 15 minutes before start (08:45 for 09:00). Monday maps to Android weekday 2. Restored after reboot or app update. |
| **Offline copy** | Last synced snapshot is cached on the device and opens without signal, marked as a read-only copy. |
| **Privacy blur** | One tap hides attendance numbers for screenshots and shared screens. |
| **YOU settings** | Timetable upload, batch and semester sheet; notification state, allow notifications, exact reminders and reminder count; 12/24 hour clock; version, build date, what's new and APK link; credit and project link. |
| **Themes / shell** | Ink zine desktop dashboard, bone-paper phone app, Android shell with the new icon and splash, themed 404 / 403 / 500 / 503 pages. |

---

## Interactive elements

All motion respects `prefers-reduced-motion` and touch devices. None of it is
needed to use the app.

| Element | Where | How it works |
| --- | --- | --- |
| **Custom cursor** | Whole site, desktop only (`pointer: fine` + `hover: hover`) | A bone dot and trailing ring in `src/components/Cursor.tsx` with `mix-blend-mode: difference`. Grows over links, buttons, inputs and headings. Disabled on phones and for reduced motion. |
| **Particle field** | Landing hero | Small 2D canvas (`ParticleField`) with drifting dots and faint links between close dots. Pauses off-screen and when the tab is hidden. |
| **Scroll reveals** | Landing sections, index, path, About | `Reveal` with `IntersectionObserver`; variants `up`, `left`, `right`, `sketch`, `wipe`. |
| **Pinned hero + parallax** | Landing hero | Sticky hero; scroll moves the copy, shifts the torn seam and counter-moves the ink blob in `requestAnimationFrame`. |
| **Section rail** | Landing right side (wide screens) | Vertical red progress bar, active section diamond, click to jump. |
| **Ticker / marquee** | Landing and app headers | Scrolling text strip that speeds up while you scroll and settles back down. |
| **Split-letter headings** | Hero, "What is in v2", "The path", CTA | `SplitHeading` wraps each letter in a span; hover lifts letters in sequence. |
| **Scramble labels** | Mono section labels | `ScrambleLabel` cycles characters on hover / focus, then settles. |
| **Tilt cards** | Landing stickers, About and timetable cards | `TiltCard` sets CSS 3D rotation from the pointer with a hard red offset shadow. Disabled on touch and reduced motion. |
| **Bunk Planner week cards** | Bunk Planner screen | Safe days get a red bone accent; the cheapest safe day gets a red badge; target chips recalculate every card and recovery step at once. |
| **Moodle target chips** | Bunk Planner, YOU and desktop Tools | 65 / 75 / 80 / 85% target buttons recalculate safe bunks, recovery steps and the 75% / 80% threshold lines at once. |
| **Offline PDF maker** | YOU > 01 Timetable (and desktop You) | Lazy-loads jsPDF only when needed, then saves a real A4 PDF in IndexedDB. View opens a new tab or downloads; Share uses Web Share with a download fallback. Attendance sheet auto-refreshes when a sync brings new attendance. |
| **Halftone image hover** | Sticker collage, About | Dot grid shifts and scales on hover. |
| **Underline draw** | Titles and footer links | Red 2px line draws left to right on hover / focus. |
| **Torn paper dividers** | Between landing sections | Jagged SVG dividers (`TornDivider`) separate dark and bone bands. |
| **Command palette** | Desktop `Search` / `⌘K` / `Ctrl+K` | Jump to the five stops or run actions (Updates, Upload timetable, About, Landing, Alerts). |
| **Live clock** | Phone header, Today card, Timetable header | Ticks every second. 24 hour by default; 12 hour adds am/pm everywhere time is shown. |
| **Next class chip** | Desktop header, phone under header | Reads the saved timetable only; shows the next class and a live countdown. |
| **Dock / tabs** | Phone bottom dock, desktop access bar | Five thumb-sized stops: Today, Timetable, Calendar, Work, You. A dot marks Work when deadlines need attention. |
| **Route fade** | All pages | Short ink fade on route changes and phone tab slides. |

---

## Tech stack

- **React 19 + TypeScript + Vite 8**, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Hono** API inside a **Cloudflare Worker** (`src/worker/`) for Moodle login,
  sync, alerts and calendar; built with `@cloudflare/vite-plugin`
- **PostgreSQL** (`pg`) + SQL migrations in `db/migrations` for the alert centre
  and sealed session vault (`VAULT_KEY`, AES-256-GCM)
- **Capacitor 7** Android shell (`android/`), loading the live `/m` app in a
  WebView with a native JavaScript bridge for notifications and alarms
- **motion** for modal and tab transitions, **lucide-react** icons, **xlsx** for
  timetable parsing, **qrcode** for the Android QR modal
- **Vitest** for unit tests, **sharp** for icon and splash generation
- **Cloudflare Workers** static assets + Worker entry (`deploy.json`)

---

## Quick start

```bash
npm ci            # install exactly what the lockfile says
npm run dev       # http://localhost:3000 (Vite on 0.0.0.0:3000)
npm run typecheck # tsc --noEmit
npm test          # vitest run
npm run build     # vite build + scripts/postbuild.mjs -> dist/
```

Worker secrets live in the Cloudflare/Freebuff environment, never in the repo:
`VAULT_KEY` (AES-256-GCM key for the Moodle session cookie) and optional
notification/calendar config.

### Routes

| Route | What opens |
| --- | --- |
| `/` | Landing page: hero, What is in v2, the path, About, download links |
| `/app` | Desktop dashboard (`?tab=planner`, `?tab=work`, `?tab=calendar`, `?tab=tools`, `?tab=updates`) |
| `/m` | Phone app (`?tab=planner`, `?tab=timetable`, `?tab=work`, `?tab=calendar`, `?tab=you`) |
| `/downloads/sit-zine.apk` | Android APK (v2.5.0) |
| `/downloads/sit-intelligence.apk` | Same APK at the old path, so old links keep working |
| `/version.json` | Build stamp: `{ version, build, date, environment }` |
| anything else | Themed 404; 403 / 500 / 503 have their own pages |

### Deploy the web app

The repo ships `deploy.json`: one Worker entry
(`dist/sip_attendance_suite/index.js`) plus static assets from `dist/client`
with SPA fallback.

1. `npm run build`
2. Deploy the `deploy.json` manifest with Freebuff Sites (or run
   `npx wrangler deploy` in your own Cloudflare account).
3. Check `/version.json` shows the new `build`, `version: "2.5.0"` and
   `environment`, and `/api/health` returns OK.

`SIT_ENV` overrides the `environment` field; it defaults to `production`. The
page carries the same build id in its bundle. `src/lib/updates.ts` compares it
with `/version.json` and reloads an open tab when a new deploy lands, so the
phone app picks up web changes without a new APK.

### Deploy on Vercel (free Hobby plan)

The same site and API can run on one Vercel project with a free Neon Postgres:
`api/index.ts` wraps the shared Hono app with `hono/vercel` `handle()`,
`vercel.json` sends `/api/*` to that function and serves the static site from
`dist/client`, and `npm run build:vercel` builds with
`vite.vercel.config.ts` (no Cloudflare plugin). The Cloudflare build and deploy
stay as they are. Step-by-step clicks, env vars and free-tier limits are in
[VERCEL.md](VERCEL.md).

### Android APK

```bash
npm run build
npx cap sync android
rm -rf android/app/src/main/assets/public/downloads   # keep the APK out of itself
cd android && ./gradlew assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk ../public/downloads/sit-zine.apk
cp app/build/outputs/apk/debug/app-debug.apk ../public/downloads/sit-intelligence.apk
```

- App id: `in.edu.sit.intelligence` (kept from v1 so updates install over the
  old app)
- App label: **SIT Zine**
- versionName **2.5.0**, versionCode **9** (`android/app/build.gradle`)
- Launcher icon: `node scripts/make-android-assets.mjs` writes the new mark at
  all densities, plus the transparent adaptive foreground (mark in the middle
  60%), splash screens, favicons and web icons.
- Shell URL: `server.url` in `capacitor.config.ts` loads
  `https://moodle-tracker-y6bl0m-preview.freebuff.site/m` by default. Set
  `SIT_APP_URL=https://your-domain` before `npx cap sync android` to point a new
  APK at Vercel or a custom domain; existing APKs keep their old URL. The web
  app always calls relative `/api/...` paths, so no API domain is hardcoded.
- Same debug key as earlier builds, so it installs over v2.2 and keeps data.

---

## Timetable upload and where data lives

1. Open **Timetable** (phone tab or desktop `02 TIMETABLE`) or **YOU > 01
   Timetable > Upload new Excel**. Pick your SIT master workbook (`.xlsx`) or a
   `.csv` / `.tsv` sheet with columns Day, Start, End, Subject, Teacher, Room,
   Batch, or a grid with days or periods across the top.
2. Pick your **semester sheet** if the workbook has many sheets.
3. Pick your **batch**. Only your classes and labs show on Today, Timetable and
   the next-class chip. Full faculty names come from the sheet's subjects table.
4. Add, edit or delete a class by hand if needed. Manual classes stay when you
   upload a new sheet; sheet rows are replaced.

Where things live on your device (all keys keep the old `sip:` prefix):

| Key | What it holds |
| --- | --- |
| `sip:timetable:v1` | Uploaded classes, chosen batch, sheet name |
| `sip:prefs:v1` | Alert switches and quiet hours |
| `sip:notifications:v1` | Local mirror of the alert inbox |
| `sip:notifications-asked-v1` / `sip:class-reminders-v1` | Asked flag and last reminder count |
| `sip:profile:v1` | Display name, programme, batch |
| `sip:target` | Attendance target (`0.65`, `0.75`, `0.8` default, `0.85`) |
| `sip:clockFormat` | `24` or `12` clock choice (added in 2.3) |
| IndexedDB `sip-intel` → `snaps` | Last synced Moodle snapshot for offline reading. Old v2.4 `mark:` sessions are ignored and removed |
| IndexedDB `sip-intel` → `files` | The three offline PDFs saved on this device |

Server side: the Moodle session cookie is encrypted and stored in Postgres; the
alert centre is stored in the `alerts` table and the last good attendance per
user (PRN) is stored in `attendance_cache` (`db/migrations/002_attendance.sql`).
Both `/api/sync` and `GET /api/attendance` return saved attendance. Sign out
clears the local copy and the sealed server session.

---

## Alerts and Android permissions

- **Realtime alerts:** while the app is open and you are signed in, it checks
  Moodle (every minute when realtime alerts are on, otherwise every 5 minutes)
  and raises alerts for new notices, files, deadlines, grades and attendance
  marks. Quiet hours silence them. Turning the switch on asks for notification
  permission.
- **Class reminders:** when notification permission is granted in the Android
  app, SIT Zine schedules one weekly local notification per class of the
  selected batch, 15 minutes before the start (08:45 for a 09:00 class). Times
  stay 24-hour for scheduling, even if you pick the 12-hour display clock.
- **Exact alarms:** Android 12+ needs "Alarms & reminders" access for exact
  timing. **YOU > 02 Alerts** shows the current state and an **Allow exact
  reminders** button when it is off. Without it, Android may delay reminders.
- **Permissions:** `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`,
  `RECEIVE_BOOT_COMPLETED`. A boot receiver restores reminders after a restart
  or app update.
- **Monday works:** the timetable stores Monday as day 0; Android weekdays start
  on Sunday, so the bridge sends weekday 2 for Monday. A Monday 09:00 class
  needs Android weekday 2 at 08:45.
- **No sound** is made by the app itself; alerts use the phone notification
  channel.

### Phone setup checklist

1. Install the new APK.
2. Open the app and allow notifications on the Android prompt.
3. Open **YOU > 02 Alerts**. Check that the notification state is **Allowed**,
   the exact reminder state is **Allowed** (tap **Allow exact reminders** if it
   says **Not allowed**), and the class reminders line shows your batch count.
4. Open **YOU > 01 Timetable** and re-upload the sheet if the batch or sheet is
   wrong. Keep the app open once after a change so reminders re-schedule.
5. Check the **Clock format** toggle in **YOU > 03 Appearance** if you prefer
   am/pm.

---

## Download

- **Live site:** https://moodle-tracker-y6bl0m-preview.freebuff.site
- **Android APK (v2.5.0):** https://moodle-tracker-y6bl0m-preview.freebuff.site/downloads/sit-zine.apk
- **Old APK link (same file):** https://moodle-tracker-y6bl0m-preview.freebuff.site/downloads/sit-intelligence.apk
- Android 7.0 or newer, about 5 MB. Allow installs from this source when Android
  asks. Installs over v2.3 with the same debug key.

---

## Versioning and changelog

`src/lib/version.ts` is the single source of truth for `APP_VERSION`,
`APP_VERSION_LABEL`, `APP_VERSION_CODE`, `CHANGELOG`, `WHATS_NEW` and
`V2_INGREDIENTS`. The Vite build writes `/version.json`; About, YOU and the
landing page read the same facts. Bump the version together in
`src/lib/version.ts`, `package.json`, `package-lock.json`,
`android/app/build.gradle` and the README.

| Version | Name | Change |
| --- | --- | --- |
| v1.0 | First deck | Attendance, deadlines and a calendar for SIT Moodle in one quiet page. |
| v1.1 | Alerts | Realtime alerts for notices, files, deadlines and attendance marks. |
| v1.2 | Timetable | Real SIT master Excel upload, batch lab filter and sheet picker. |
| v2.0 | Ink zine | Black, bone and red look, access bar, phone dock, command palette, About. |
| v2.1 | Any semester | One Calendar stop, red batch chip, live clock, class reminders 15 min before, any sheet, faculty names. |
| v2.2 | Alerts that land | Native alert bridge, exact weekly class reminders, calm sync errors, Monday fix. |
| v2.3 | SIT Zine | New name and hand-drawn calendar-clock icon, grouped YOU settings, 12/24 hour clock, credits, fresh README, MIT licence. |
| v2.4 | Bunk Planner + Offline PDFs | Safe-bunk planner screen with recovery steps, cheapest skip day and live marks; three offline PDFs kept on the device and listed in YOU. |
| **v2.5** | **Real Moodle attendance** | **Read-only attendance scraped from Moodle and saved on the server, with missed days, 75% / 80% requirements and a refreshed attendance PDF. Old manual marks are ignored.** |

The same path is shown on the landing page and in the About card.

---

## Tests

```bash
npm test
```

**166 tests in 14 files** cover attendance maths, calendar and ICS, error pages,
Moodle parser, notifications (permission mapping, deadline plans, class
reminders at 08:45 on Android weekday 2), timetable parser, live clock formats,
version/changelog facts, the v2.3 release (rename, clock format toggle,
settings sections, watermark headers and required icon files), the v2.4 Bunk
Planner and offline PDFs, and the v2.5 Moodle attendance work: real
`mod_attendance` HTML parsing (date, time, status, points, summary), per-course
and overall percentages, excused handling, safe bunks, must-attend for 75% and
80%, missed-days list, lab-aware matching, unmatched courses and the server
merge that keeps the last good numbers.

---

## Privacy

- SIT Zine only reads your own Moodle pages. It never posts, submits or changes
  anything on Moodle.
- Your Moodle password is sent once to the Worker to sign in, then the session
  cookie is stored encrypted with `VAULT_KEY` (AES-256-GCM). Sign out erases the
  local copy and clears the cached snapshot.
- Your timetable sheet is parsed on your device and saved only in your browser
  or WebView storage. It is not uploaded to the server.
- Alert rows and the calendar feed live in the app's database for your session
  only. No analytics, ads or trackers are included.
- No data is shared with third parties. External links open the real Moodle
  portal or GitHub in a new tab.

---

## Licence

Released under the **MIT Licence**. Copyright 2026 **Aditya Singh**. See
[LICENSE](LICENSE).

The SIT Zine name, icon and zine design are part of this project. SIT Pune and
Moodle are the property of their respective owners; this is an independent
student project and is not affiliated with or endorsed by SIT Pune.

## Credits and contributing

- **Made By Aditya Singh** — design, code and upkeep.
- Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first.
- Project link: https://github.com/adityasingh221204-wq/moodle_intelligence
- The icon is a faithful vector redraw of Aditya's hand-drawn reference. The
  original file can replace `scripts/brand-icon.mjs` later if a swap is wanted;
  run `node scripts/make-android-assets.mjs` to regenerate every icon.

```
index.html                     fonts, meta, author/generator, icons
src/styles.css                 ink zine tokens, grain, halftone, reveals, tilt, cursor
src/lib/brand.ts               SIT Zine name, credit, links
src/lib/version.ts             version, changelog, what's new, v2 ingredients
src/lib/settings.ts            YOU section structure
src/lib/clock.ts               clock formats, 12/24 preference, countdowns
src/lib/timetable.ts           timetable + Excel parser, batch list, faculty names
src/lib/bunk.ts                Bunk Planner maths: safe bunks, 75/80 thresholds, missed days, matching, week skip plan
src/lib/marks.ts               strips old v2.4 manual marks; attendance is read-only from Moodle now
src/lib/pdf.ts                 ink-zine PDF sheets with lazy jsPDF: timetable, week, attendance
src/lib/offlineFiles.ts        IndexedDB PDF storage, signatures, View and Share/Download
src/components/BunkPlanner.tsx Bunk Planner screen (phone and desktop)
src/components/OfflineFiles.tsx offline PDF list for YOU
src/lib/notify.ts              native bridge, permissions, class and deadline alerts
src/lib/notificationPlan.ts    reminder plans and JSON for the Android bridge
src/components/zine.tsx        particles, reveals, split headings, ticker, tilt, torn dividers
src/components/Cursor.tsx      custom desktop cursor
src/components/AboutCard.tsx   brand, version, what's new, changelog, credits
src/pages/Landing.tsx          hero, what is in v2, the path, open / footer
src/pages/Dashboard.tsx        shared state and both shells (/app and /m)
src/sections/mobile/MobileDeck.tsx  phone tabs, dock, Today/Timetable/Work/Calendar
src/sections/mobile/YouSettings.tsx phone YOU settings in five sections, with Offline PDFs in 01 Timetable
src/sections/dashboard/        AttendanceView, WorkView, UpdatesView, ToolsView
src/worker/index.ts            Hono API (session, sync, attendance, alerts, calendar)
src/worker/attendanceStore.ts  server-side saved attendance per user and last-good merge
scripts/brand-icon.mjs         vector SIT Zine mark (calendar + clock)
scripts/make-android-assets.mjs icons, favicons, Android launcher and splash
android/                       Capacitor shell (SIT Zine 2.5.0 / 9)
tests/                         166 tests in 14 files
```

## Not in v2.5

The home widget, FCM push alerts, a grade sheet and server-side PDF downloads
are not built. Realtime alerts and class reminders use the on-device
notification flow. The SIT master workbook (`Master TT-26-27-ODD Sem.xlsx`) is
not kept in this repo; faculty names come from the workbook you upload, with
known fallbacks for MAG, HRA, TAA and ADS.

Made for SIT Pune students. Independent project, not affiliated with SIT Pune.

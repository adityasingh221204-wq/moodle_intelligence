# SIT Zine

**Your SIT Pune Moodle semester, as an offline-first ink zine.** Real attendance from Moodle, safe-bunk planning, deadlines, calendar, notices and **real course files** saved on your phone.

> Version **2.7.0** · versionCode **11** · Made By **Aditya Singh** · MIT Licence

<p align="center">
  <img src="docs/screenshots/you-phone.png" alt="MORE tab on a phone: Edit profile, Settings and About cards" width="300" />
</p>

## What is SIT Zine?

SIT Zine connects to `lms.sitpune.edu.in` with the student's own login. It reads the real Moodle pages and shows only what matters:

- **Attendance** from each course's Moodle Attendance activity, saved on the server and used by the Bunk Planner.
- **Work**: everything course-related in one section — deadlines, **Files** and **Syllabus**.
- **Real course files**: notes, slides, syllabus, evaluation plans, question papers and any uploaded format, saved on the phone for offline use.
- **Today, Timetable, Calendar**, alerts and class reminders, **More** and **Settings**.

No sample data. If a Moodle page cannot be read, the app keeps the last synced copy and shows a calm note.

## New in 2.7 — Universal timetable reader

- **Reads the new Even Semester master workbook** (AY 2026-27, AIML) and any sheet the student picks: class sheets SY-A, SY-B, SY-C, TY-A, TY-B, TY-C and per-teacher sheets alike.
- **One class per entry.** A day cell with several `SUBJECT | FACULTY | ROOM` or `SUBJECT | FACULTY | BATCH | ROOM` lines gives one class per line, with its own subject, teacher, room and batch. A `\n` line break inside a cell is a real class split.
- **Subject and faculty names.** Subject codes resolve from the sheet's own Subject table (`CV` → Computer Vision, `RL` → Reinforcement Learning, `FSD-2` → Full Stack Development-2); faculty codes resolve to full names (`RAS/KVK` → both names). Unknown codes stay as printed.
- **Lab blocks.** A lab that repeats in two adjacent periods becomes one class from the first period's start to the second period's end, with co-teachers kept together. OE keeps all its rooms (`A501/A502/C504`); PBL, meeting and Library cells have no teacher; room `501` stays as written.
- **Batches.** Tokens like `A1`, `1A`, `2C`, `B1` work with the batch picker and filter. Nothing is hardcoded; the student picks.
- **Sheet picker lists every sheet** in the workbook, including per-teacher sheets. The default is a class timetable grid; any picked sheet is parsed and shown. Per-teacher sheets are read best-effort (subject code, room, batch/division tokens; `#REF!` skipped) with a clear note if no class can be read.
- **Old odd-sem master sheet stays.** The 3-row day-block grid, open elective text and all earlier tests are unchanged.
- Version **2.7.0**, versionCode **11**.

## New in 2.6 — Real course files, Work and More

- **Real Moodle course files.** Every sync reads each enrolled course page and folder pages for downloadable files: `mod/resource` files, `mod/folder` contents, attachments in labels/intros/assign descriptions and direct `pluginfile.php` links. External links, HTML page activities and other non-file links are skipped.
- **Files grouped by course, then section.** Each row shows the file name, type badge, size and an **Offline / Online** tag. Buttons: **Download all** for a course, **Download / Open**, **Share** and **Remove**. Storage used and **Remove all** sit at the top. Assignments and quizzes for the course are listed in the same card.
- **Saved on the phone.** In the Android shell, files are written with Capacitor Filesystem to `Directory.Data`; in the browser they are kept as blobs in IndexedDB (`downloads` store). Saved files open with no internet. PDFs and images open in the viewer; other formats use the Android open-with / share sheet, with the note **"Saved. Open with another app"** when needed.
- **Server download route and cache.** The WebView cannot call Moodle's `pluginfile.php` directly, so the app calls `GET /api/files/fetch?url=...&name=...`. The Worker checks the student's encrypted vault session, allows only file URLs on the Moodle host, resolves `mod/resource` view pages to their pluginfile link, downloads the bytes, caches them in memory and in Postgres (`file_cache`, `db/migrations/003_files.sql`), and streams them to the app. A second open does not hit Moodle again.
- **Work section.** Work has its own nav entry and three tabs: **Deadlines**, **Files** and **Syllabus**. Every course card on Today also has a **Course files & tasks** shortcut.
- **Course list refresh.** Courses come from Moodle enrolment on every sync. When a new semester appears (for example Sem 6), the app shows **"New Moodle courses found"** and flags the timetable for re-upload. Uploading a new timetable clears the flag.
- **MORE tab.** The phone tab is now **More** with only three cards: **Edit profile**, **Settings** and **About**. Settings opens its own paper panel with Moodle hub, Timetable, Appearance, Alert settings, Notices and files, App and data, blur, sync and sign out. About opens the full version, what's new, changelog, APK and credit card. Every previous setting still works.
- **Sync Moodle button fixed.** A tap during a background sync is queued instead of dropped. A tap while signed out opens the sign-in dialog. Requests have a 45-second timeout. On the server, a slow or missing database waits at most 2.5 s to read and 3 s to save attendance, so sync cannot look dead. The sync button now always gives visible feedback.
- **Generated PDFs removed.** The three device-made PDFs (timetable, week, attendance sheet), `src/lib/pdf.ts`, `src/lib/offlineFiles.ts`, `OfflineFiles.tsx` and the `jspdf` dependency are gone. Only real files uploaded by teachers are saved now.
- **Attendance and Bunk Planner stay.** Real Moodle attendance, missed days, 75% / 80% recovery, lab-aware matching, the Attendance route and server attendance history are unchanged.
- Version **2.7.0**, versionCode **11**. Android package id stays `in.edu.sit.intelligence`, so the new APK installs over 2.6.

## Features

| Area | What it does |
| --- | --- |
| **Today** | Today's classes, next class chip, attendance summary, course cards with attendance and a **Course files & tasks** button, next due work, calendar events. |
| **Bunk Planner** | Read-only Moodle attendance per subject, per lab and overall. Safe bunks at the target, must-attend for 75% and 80%, threshold lines, days missed newest first, timetable matches and the cheapest day to skip. |
| **Work** | **Deadlines** (sorted by urgency, focus room timer), **Files** (real Moodle course files, offline downloads, open/share/remove, storage used, per-course assignments and quizzes) and **Syllabus** (Moodle enrolled courses, file/task counts and timetable match). |
| **Files** | Grouped by course then section. Type badge, size, Offline/Online tag. Download one, Download all for a course, Open, Share, Remove, Remove all. Calm errors; saved list is kept on failure. |
| **Timetable** | Real SIT master Excel upload (odd-sem block grid and Even Semester period grid), subject and faculty names from the sheet, batch filter, full sheet picker, manual class editing, 12/24 hour display. |
| **Calendar** | Month view, Moodle calendar events and subscribed iCal feeds. |
| **Notices** | Course announcements and unread markers, with a new-files/deadlines alert feed. |
| **MORE** | Three cards: **Edit profile**, **Settings**, **About**. Settings holds Moodle hub, Timetable, Appearance (clock format, privacy blur, attendance target), Alert settings (notifications, exact reminders, class reminders), Notices and files, App and data (sync, Android app, vault key, warnings, clear offline copy, APK, sign out). About shows version, build, what's new, changelog, APK and the Made By Aditya Singh credit. |
| **Moodle hub** | One-tap links to Dashboard, My courses, Calendar, Grades, Messages, Announcements, Private files and Moodle profile. |
| **Alerts** | In-app alert inbox, Android notifications, class reminders 15 minutes before, exact alarms and upcoming deadline escalations. |

## Android shell

The APK loads the live web app in a WebView. Capacitor plugins used for files: `@capacitor/filesystem` (Directory.Data), `@capacitor/share` (open-with / share sheet) and `@capacitor/browser`. No Moodle page can trap the WebView; only the app origin loads.

## Routes

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Service check |
| `GET /api/session` | Is there a live encrypted session cookie? |
| `POST /api/login` | Sign in to Moodle and seal the session |
| `POST /api/logout` | Clear the session cookie |
| `GET /api/sync` | Scrape Moodle and return the snapshot (courses, attendance, assignments, notices, resources, calendar) |
| `GET /api/attendance` | Last good attendance saved on the server |
| `GET /api/files/fetch?url=...&name=...` | Download one real Moodle course file through the server; cached in memory + `file_cache` |
| `GET /api/alerts`, `POST /api/alerts`, `POST /api/alerts/read` | Alert centre (Postgres) |
| `GET/POST /api/calendar`, `POST /api/calendar/remove` | Subscribed iCal feed |
| `/downloads/sit-zine.apk`, `/downloads/sit-intelligence.apk` | Android APK (v2.7.0, versionCode 11) |

## Tech stack

- **React 19 + Vite + Tailwind 4** in `src/`
- **Hono** API inside a **Cloudflare Worker** (`src/worker/`) and a Vercel build path
- **Cheerio** Moodle HTML parsing
- **Postgres (`pg`)** for alerts, attendance history (`attendance_cache`) and file cache (`file_cache`)
- **Capacitor 7** Android shell (`android/`)
- **Vitest** tests

## Deploy

- **Cloudflare Workers**: `npm run build`, then deploy with `deploy.json` (`dist/sip_attendance_suite/index.js`, assets `dist/client`, SPA fallback). Check `/version.json` shows `version: "2.7.0"`.
- **Vercel + Neon**: see `VERCEL.md`. Runs all three migrations (`001_alerts.sql`, `002_attendance.sql`, `003_files.sql`).

## Database migrations

Run `npm run db:migrate` with `DATABASE_URL` set, or paste each file into the Neon SQL editor in order:

1. `db/migrations/001_alerts.sql` — notification centre
2. `db/migrations/002_attendance.sql` — server attendance history
3. `db/migrations/003_files.sql` — server cache for Moodle course files

Without `003_files.sql`, file downloads still work (memory cache + direct Moodle fetch), but the Postgres cache is skipped. Without `002_attendance.sql`, sync still returns fresh attendance; server history is skipped.

## Where data lives

| Place | Data |
| --- | --- |
| Encrypted HttpOnly cookie `sip_vault` | Moodle credentials and session cookies, AES-256-GCM |
| IndexedDB `sip-intel` → `snaps` | Last synced Moodle snapshot |
| IndexedDB `sip-intel` → `downloads` | Saved course file bytes (browser) or metadata (Android shell) |
| Android `Directory.Data/moodle-files/...` | Saved course file bytes (native shell) |
| Postgres `alerts` | In-app alerts |
| Postgres `attendance_cache` | Last good Moodle attendance per user |
| Postgres `file_cache` | Cached Moodle course file bytes per user and source URL |
| `localStorage` | Timetable, profile, target, clock format, notification prefs, course-watch flag |

Signing out clears the cached snapshot and saved course files on the device.

## Tests

**190 tests in 15 files** cover:

- Moodle parsing: dashboard courses, attendance HTML, assignments/quizzes, forums, calendar, **real file links** (resources, folders, attachments, skipping external/page links)
- File list grouping by course and section, type badges and sizes
- Server file route auth (401 without session), allowed-URL validation, vault-authenticated download and memory cache reuse
- Offline file store save/list/read/remove, calm errors and download through `/api/files/fetch`
- Course-watch flag for a new semester
- Attendance maths, Bunk Planner, lab matching, missed days, marks stripping
- **Even Semester master workbook**: TY-A and TY-B class sheets (multi-entry cells, batch split, 2-column lab merge, OE/PBL/meeting cells, subject names, faculty names), per-teacher sheet best-effort read, every sheet listed and picked sheet honoured
- Old odd-sem 3-row day-block sheet and its reference parse
- Calendar/ICS, error pages, settings sections, MORE cards, version, watermark headers and brand icon files
- Sync route and client sync checks

Run:

```bash
npm run typecheck
npx vitest run
npm run build
npm run build:vercel
```

## Privacy

- Your Moodle password is sent once to the API to sign in, then kept only inside the encrypted cookie. It is never written to a database or a log.
- Saved course files stay on your device in the app's private storage (or IndexedDB). The server `file_cache` is keyed by Moodle username and source URL.
- Your timetable sheet is parsed on your device and saved only in your browser storage.
- SIT Zine is an independent student project and is not affiliated with SIT Pune.

## Project structure

```
src/lib/moodleFiles.ts         offline file store (Capacitor Filesystem + IndexedDB), download/open/share/remove
src/lib/fileList.ts            group files by course and section, format bytes
src/lib/courseWatch.ts         detect new Moodle courses and flag the timetable
src/components/FilesView.tsx   Work > Files screen (phone + desktop)
src/components/WorkHub.tsx     Work section: Deadlines, Files, Syllabus
src/components/AccessBar.tsx   five stops: Today, Timetable, Calendar, Work, More
src/sections/mobile/YouSettings.tsx  phone MORE: three cards + Settings and About panels
src/sections/dashboard/WorkView.tsx  deadline view, focus room
src/sections/dashboard/ToolsView.tsx desktop More settings
src/worker/moodle.ts           login, scrape, file parser, file byte download
src/worker/fileStore.ts        URL validation, file cache (memory + Postgres)
src/worker/attendanceStore.ts  server attendance history
db/migrations/                 001 alerts, 002 attendance, 003 files
tests/                         190 tests in 15 files
android/                       Capacitor shell (SIT Zine 2.7.0 / 11)
```

## Not in v2.6

Home widget, FCM push alerts, generated timetable/attendance PDFs, and live verification against Aditya's signed-in SIT Moodle pages (no credentials were available in the build environment).

## Credits

Built and maintained by **Aditya Singh**. MIT Licence.

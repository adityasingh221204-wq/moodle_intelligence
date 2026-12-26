<p align="center">
  <a href="https://sit-zine.vercel.app"><img src="public/icon-512.png" alt="SIT Zine logo" width="96" /></a>
</p>

<h1 align="center">SIT Zine</h1>

<p align="center">
  <strong>Your semester, intelligently organised.</strong><br/>
  One unified academic workspace for your timetable, attendance,<br/>
  Moodle courses, deadlines and everything in between.
</p>

<p align="center">
  <a href="https://sit-zine.vercel.app"><img src="https://img.shields.io/badge/VISIT%20LIVE%20WEBSITE-E03131?style=for-the-badge&logo=googlechrome&logoColor=FFFFFF" alt="Visit live website" /></a>
  <a href="https://sit-zine.vercel.app/downloads/sit-zine.apk"><img src="https://img.shields.io/badge/DOWNLOAD%20ANDROID%20APK-E03131?style=for-the-badge&logo=android&logoColor=FFFFFF" alt="Download Android APK" /></a>
</p>
<p align="center">
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence"><img src="https://img.shields.io/badge/EXPLORE%20SOURCE%20CODE-F2EFE8?style=for-the-badge&logo=github&logoColor=0A0A0A" alt="Explore source code" /></a>
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence/issues"><img src="https://img.shields.io/badge/REPORT%20AN%20ISSUE-F2EFE8?style=for-the-badge&logo=github&logoColor=0A0A0A" alt="Report an issue" /></a>
</p>

<p align="center">
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence"><img src="https://img.shields.io/badge/version-2.7.1-E03131?style=for-the-badge&labelColor=0A0A0A" alt="Version 2.7.1" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-F2EFE8?style=for-the-badge&labelColor=0A0A0A" alt="MIT licence" /></a>
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence/actions/workflows/ci.yml"><img src="https://github.com/adityasingh221204-wq/moodle_intelligence/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
</p>

<p align="center">
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-0A0A0A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" /></a>
  <a href="https://vite.dev"><img src="https://img.shields.io/badge/Vite-8-0A0A0A?style=flat-square&logo=vite&logoColor=FFD62E" alt="Vite 8" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5.9-0A0A0A?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript 5.9" /></a>
  <a href="https://hono.dev"><img src="https://img.shields.io/badge/Hono-4-0A0A0A?style=flat-square&logo=hono&logoColor=E36002" alt="Hono 4" /></a>
  <a href="https://workers.cloudflare.com"><img src="https://img.shields.io/badge/Cloudflare%20Workers-4-0A0A0A?style=flat-square&logo=cloudflareworkers&logoColor=F38020" alt="Cloudflare Workers" /></a>
  <a href="https://neon.com"><img src="https://img.shields.io/badge/Neon%20Postgres-8-0A0A0A?style=flat-square&logo=postgresql&logoColor=4169E1" alt="Neon Postgres" /></a>
  <a href="https://capacitorjs.com"><img src="https://img.shields.io/badge/Capacitor-7-0A0A0A?style=flat-square&logo=capacitor&logoColor=119EFF" alt="Capacitor 7" /></a>
</p>

<p align="center">
  <sub><b>Created and maintained by Aditya Singh</b> · Made By Aditya Singh · MIT Licence<br/>
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence">adityasingh221204-wq/moodle_intelligence</a> · branch <code>main</code> · version 2.7.1 (versionCode 12)</sub>
</p>

<p align="center">
  <a href="https://sit-zine.vercel.app"><img src="docs/screenshots/landing-desktop-v27.jpg" alt="SIT Zine landing page in the ink zine style, live version 2.7" width="100%" /></a>
</p>

<p align="center">
  <sub>The live landing page at <a href="https://sit-zine.vercel.app">sit-zine.vercel.app</a>. Ink black <code>#0A0A0A</code>, warm ivory <code>#F2EFE8</code>, one red accent <code>#E03131</code>.</sub>
</p>

---

## Contents

| | | |
| --- | --- | --- |
| [1 Overview](#1-overview) | [2 Live Demo](#2-live-demo) | [3 Downloads](#3-downloads) |
| [4 Screenshots](#4-screenshots) | [5 Features](#5-features) | [6 How It Works](#6-how-it-works) |
| [7 Architecture](#7-architecture) | [8 Tech Stack](#8-tech-stack) | [9 Installation](#9-installation) |
| [10 Configuration](#10-configuration) | [11 Deployment](#11-deployment) | [12 Android](#12-android) |
| [13 Privacy & Security](#13-privacy--security) | [14 Testing](#14-testing) | [15 Roadmap](#15-roadmap) |
| [16 Contributing](#16-contributing) | [17 FAQ](#17-faq) | [18 Credits & License](#18-credits--license) |

---

## 1 Overview

**SIT Zine** (formerly SIT Intelligence) is an offline-first academic workspace for SIT Pune students. It connects to `lms.sitpune.edu.in` with the student's own Moodle login, reads the real Moodle pages, and prints only what matters on one quiet screen: live attendance, a Bunk Planner, the real timetable, course files, deadlines, notices, a calendar and class reminders.

There is **no sample data**. Every course, percentage, deadline, notice and file comes from Moodle or from a timetable sheet the student uploaded. SIT Zine is **read-only** toward Moodle: it never writes to the college portal.

| Pillar | What it gives you |
| --- | --- |
| **Today** | Today's classes, the next class chip, attendance summary, course cards, next due work and calendar events. |
| **Attendance + Bunk Planner** | Read-only Moodle attendance, safe bunks at your target, recovery steps to 75% and 80%, days missed and the cheapest day to skip. |
| **Timetable** | Real SIT master Excel upload with a universal reader, full sheet picker, batch chips, full subject and faculty names and manual edits. |
| **Work** | Deadlines, real course files saved for offline use, and the syllabus list of enrolled Moodle courses. |
| **Calendar + Notices** | A month view, Moodle events, a read-only iCal subscription and the announcement feed. |
| **Android + Alerts** | A Capacitor shell with offline files, class reminders 15 minutes before class, deadline reminders and the in-app alert inbox. |

**What is new in 2.7.1 — Vercel APK and universal timetable reader**

- The Android APK now opens `https://sit-zine.vercel.app` directly. Sign-in, sync, files and alerts use the same Vercel domain. Version 2.7.1, versionCode 12.
- Reads the new **AY 2026-27 Even Semester AIML master workbook** and any sheet the student picks: SY-A, SY-B, SY-C, TY-A, TY-B, TY-C and per-teacher sheets alike.
- One class per entry. A day cell with several `SUBJECT | FACULTY | ROOM` or `SUBJECT | FACULTY | BATCH | ROOM` lines gives one class per line, with its own subject, teacher, room and batch. A line break inside a cell is a real class split.
- Subject codes resolve to full names from the sheet's own Subject table (`CV` → Computer Vision, `RL` → Reinforcement Learning, `FSD-2` → Full Stack Development-2). Faculty codes resolve to full names, including slash pairs such as `RAS/KVK`. Unknown codes stay as printed.
- A lab that repeats in two adjacent periods becomes one class from the first start to the second end. OE cells keep every room (`A501/A502/C504`); PBL, meeting and Library cells have no teacher; room `501` stays as written.
- Batch tokens such as `A1`, `1A`, `2C` and `B1` work with the batch picker and filter. Nothing is hardcoded; the student picks.
- The sheet picker lists **every sheet** in the workbook. It defaults to a class timetable grid. Per-teacher sheets are read best-effort (subject code, room, batch or division tokens; `#REF!` skipped) with a clear note if no class can be read.
- The old odd-semester 3-row day-block grid, open elective text and all earlier tests are unchanged.

Version **2.7.1**, versionCode **12**. SIT Zine is an independent student project and is **not affiliated with SIT Pune**.

---

## 2 Live Demo

<p align="center">
  <a href="https://sit-zine.vercel.app"><img src="https://img.shields.io/badge/OPEN%20SIT%20ZINE-E03131?style=for-the-badge&logo=googlechrome&logoColor=FFFFFF" alt="Open SIT Zine" /></a>
</p>

**Live site:** <https://sit-zine.vercel.app>

| Check | Result |
| --- | --- |
| Site | HTTP 200 |
| `/version.json` | `version: "2.7.1"`, environment `production` (the build id changes on each deploy) |
| `/app`, `/m` | HTTP 200 |
| APK | `/downloads/sit-zine.apk` — HTTP 200, 5,377,986 bytes, SHA-256 `73f807ebdf7261e6a9f2176637c2af624303672d7271f6fa7a3e1e45a39da1d7` |
| Phone layouts | `/m?tab=timetable`, `/m?tab=work`, `/m?tab=calendar`, `/m?tab=more`, `/m?tab=planner` |
| Desktop layouts | `/app?tab=tools`, `/app?tab=work`, `/app?tab=calendar`, `/app?tab=planner` |
| API on this URL | Live: one Node 22 function bundled from `api/index.ts` by `npm run build:vercel`. `/api/health` and `/api/session` return 200; `/api/sync` returns 401 without a session. |

There is **no demo account and no sample data**: sign in with your own SIT Pune Moodle username and password to see your real semester. Signed out, the app shows its honest empty state; the phone tabs (Timetable, Bunk Planner, Calendar, Work, More) are still browsable, and the timetable reader works on any workbook you upload on your own device.

<p align="center">
  <a href="https://sit-zine.vercel.app/app"><img src="docs/screenshots/app-signed-out.jpg" alt="SIT Zine desktop app signed out: your deck is empty until you connect" width="100%" /></a>
</p>

> **Backend status:** The Vercel deployment is live for the site, the APK and the API. `/api/health` and `/api/session` answer 200, and `/api/sync` answers 401 without a session. The Cloudflare deployment at <https://moodle-tracker-y6bl0m-preview.freebuff.site> runs the same API from the same Hono app.

---

## 3 Downloads

<p align="center">
  <a href="https://sit-zine.vercel.app"><img src="https://img.shields.io/badge/OPEN%20SIT%20ZINE-E03131?style=for-the-badge&logo=googlechrome&logoColor=FFFFFF" alt="Open SIT Zine" /></a>
  <a href="https://sit-zine.vercel.app/downloads/sit-zine.apk"><img src="https://img.shields.io/badge/DOWNLOAD%20ANDROID%20APK-E03131?style=for-the-badge&logo=android&logoColor=FFFFFF" alt="Download Android APK" /></a>
</p>
<p align="center">
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence"><img src="https://img.shields.io/badge/EXPLORE%20SOURCE%20CODE-F2EFE8?style=for-the-badge&logo=github&logoColor=0A0A0A" alt="Explore source code" /></a>
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence/issues"><img src="https://img.shields.io/badge/REPORT%20AN%20ISSUE-F2EFE8?style=for-the-badge&logo=github&logoColor=0A0A0A" alt="Report an issue" /></a>
</p>

### Web

| Item | Detail |
| --- | --- |
| Live URL | <https://sit-zine.vercel.app> |
| Phone URL | <https://sit-zine.vercel.app/m> |
| Desktop URL | <https://sit-zine.vercel.app/app> |
| Installable PWA | Yes. `public/manifest.webmanifest` declares name **SIT Zine**, `start_url: /app`, `display: standalone`, ink theme colours and 192/512 icons. A service worker (`public/sw.js`) caches the app shell. |
| Browsers | Current Chrome, Edge, Firefox and Safari. The app follows the browser on where features are available: file saving uses IndexedDB in the browser and native storage inside the Android app. |
| Add to Home Screen (Android, Chrome) | Menu **⋮** → **Add to Home screen** (or **Install app** when offered). |
| Add to Home Screen (iPhone, Safari) | **Share** → **Add to Home Screen**. The app has no native iOS build. |
| Sign-in | Your own SIT Pune Moodle username and password. Nothing is stored in plain text. Sign-in works once the deployment has its server environment variables set. |

### Android

<p align="center">
  <a href="https://sit-zine.vercel.app/downloads/sit-zine.apk"><img src="https://img.shields.io/badge/DOWNLOAD%20ANDROID%20APK-E03131?style=for-the-badge&logo=android&logoColor=FFFFFF" alt="Download Android APK" /></a>
</p>

| Item | Detail |
| --- | --- |
| Download | <https://sit-zine.vercel.app/downloads/sit-zine.apk> |
| Mirror in the repo | <https://github.com/adityasingh221204-wq/moodle_intelligence/raw/main/public/downloads/sit-zine.apk> (same file) |
| Version | **2.7.1**, versionCode **12** |
| Package id | `in.edu.sit.intelligence` (unchanged since v1, so the new APK installs over older versions) |
| File size | 5,377,986 bytes (≈ 5.1 MB) |
| SHA-256 | `73f807ebdf7261e6a9f2176637c2af624303672d7271f6fa7a3e1e45a39da1d7` |
| Android version | **Android 6.0+** (minSdk 23). targetSdk and compileSdk are 35 (Android 15). |
| Legacy path | `/downloads/sit-intelligence.apk` serves the same file for old links. |
| GitHub Releases | The repository has **no releases yet**. The APK lives at the verified URL above. See the [Releases page](https://github.com/adityasingh221204-wq/moodle_intelligence/releases). |

**Install steps**

1. Open the APK link on your Android phone and download the file.
2. Open the downloaded file. Android asks for permission to install apps from this source; allow it for your browser or file manager.
3. Tap **Install**, then **Open**, then sign in with your Moodle account.
4. On first use, allow notifications so the 15-minute class reminders can fire. On Android 12+ also turn on **Alarms & reminders** for SIT Zine when the app asks (needed for exact reminder times).

<details>
<summary><b>Changelog (v1.0.0 → v2.7.1)</b> — source of truth: <code>src/lib/version.ts</code></summary>

- **2.7.1 — Vercel native app.** Android APK opens `sit-zine.vercel.app`; the API runs on the same Vercel domain.
- **2.7.0 — Universal timetable reader.** Reads every Even Semester class sheet, splits multi-class slots, merges labs and resolves subject names.
- **2.6.0 — Real course files, Work and More.** Real Moodle files saved offline in Work with syllabus and deadlines, three-card More tab and fixed Sync.
- **2.5.0 — Real Moodle attendance.** Read-only attendance scraped from Moodle, saved on the server, with missed days, 75/80 recovery and refreshed PDFs.
- **2.4.0 — Plan bunks, keep PDFs.** Bunk Planner screen with safe bunks, recovery steps and cheapest day; offline PDF files in the settings tab.
- **2.3.0 — SIT Zine.** New name and hand-drawn calendar-clock icon, settings sections, 12/24 clock and credits.
- **2.2.0 — Alerts that land.** Native alert bridge, calm sync errors and exact class reminders 15 min before.
- **2.1.0 — Any semester, real bells.** Any sheet, full faculty names, live clock and class reminders 15 min before.
- **2.0.0 — Ink zine.** One black, bone and blood-red look, access bar, quick dock and About.
- **1.2.0 — The real timetable.** Real SIT master Excel upload, batch lab filter and sheet picker.
- **1.1.0 — Alerts that reach you.** Realtime alerts: notices, new files, deadlines and attendance marks.
- **1.0.0 — The first deck.** Attendance, deadlines and a calendar for SIT Moodle in one quiet page.

Generated PDFs were removed in 2.6.0. Only real files uploaded by teachers are saved now. Full notes are in [`src/lib/version.ts`](src/lib/version.ts), and the current version and build are shown in the app under **More → About**.

</details>

### Source

| Item | Detail |
| --- | --- |
| Repository | <https://github.com/adityasingh221204-wq/moodle_intelligence> |
| Branch | `main` |
| Licence | [MIT](LICENSE) — Copyright (c) 2026 Aditya Singh |
| Releases | <https://github.com/adityasingh221204-wq/moodle_intelligence/releases> — no releases yet |
| Issues | <https://github.com/adityasingh221204-wq/moodle_intelligence/issues> |
| CI | [`.github/workflows/ci.yml`](.github/workflows/ci.yml): `npm ci`, typecheck, tests and build on every push or pull request to `main` (Node 22). |
| APK releases | **No automated APK release workflow exists.** The APK is built manually on a developer machine (see [Android](#12-android)) and committed to `public/downloads/`. |

---

## 4 Screenshots

All screenshots below were captured from the live **v2.7.0** build on 24 December 2026. Where a view needs a signed-in Moodle account, the signed-out state is shown and labelled. Nothing is mocked up, and no sample data is drawn into the UI. Click any image to open the matching live view in full size.

<p align="center">
  <a href="https://sit-zine.vercel.app/"><img src="docs/screenshots/landing-desktop-v27.jpg" alt="SIT Zine landing page on desktop" width="100%" /></a><br/>
  <sub><b>Landing page</b> — desktop, live</sub>
</p>

<table align="center">
  <tr>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=timetable"><img src="docs/screenshots/m-timetable-sheet.jpg" alt="Timetable upload with the full sheet picker and batch chips after uploading the Even Semester workbook" width="200" /></a><br/><sub><b>Timetable + sheet picker</b><br/>TY-B sheet, batch 1B, real Even Semester data</sub></td>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=timetable"><img src="docs/screenshots/m-timetable-classes.jpg" alt="Parsed Even Semester classes with full subject and faculty names" width="200" /></a><br/><sub><b>Parsed classes</b><br/>61 classes, full subject and faculty names</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://sit-zine.vercel.app/m"><img src="docs/screenshots/m-home.jpg" alt="SIT Zine phone Today view signed out" width="200" /></a><br/><sub><b>Today</b> — phone, signed out</sub></td>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=planner"><img src="docs/screenshots/m-planner.jpg" alt="Bunk Planner on the phone, signed out" width="200" /></a><br/><sub><b>Bunk Planner</b> — phone, signed out</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=work"><img src="docs/screenshots/m-work.jpg" alt="Work hub with Deadlines, Files and Syllabus tabs" width="200" /></a><br/><sub><b>Work hub</b> — Deadlines, Files, Syllabus</sub></td>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=calendar"><img src="docs/screenshots/m-calendar.jpg" alt="Calendar month view on the phone" width="200" /></a><br/><sub><b>Calendar</b> — month view and events</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=updates"><img src="docs/screenshots/m-updates.jpg" alt="Updates screen with Notices and Files tabs" width="200" /></a><br/><sub><b>Updates</b> — notices and files feed</sub></td>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=more"><img src="docs/screenshots/m-more.jpg" alt="More tab with Edit profile, Settings and About cards" width="200" /></a><br/><sub><b>More</b> — Edit profile, Settings, About</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=more"><img src="docs/screenshots/m-settings.jpg" alt="Settings panel with Moodle hub cards" width="200" /></a><br/><sub><b>Settings</b> — Moodle hub and sections</sub></td>
    <td align="center"><a href="https://sit-zine.vercel.app/m?tab=more"><img src="docs/screenshots/m-about.jpg" alt="About panel showing version 2.7.0, build and what's new" width="200" /></a><br/><sub><b>About</b> — version, build, what's new</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://sit-zine.vercel.app/"><img src="docs/screenshots/landing-phone-v27.jpg" alt="SIT Zine landing page on a phone" width="260" /></a><br/>
  <sub><b>Landing page</b> — phone, live</sub>
</p>

Views that need a signed-in Moodle account with real attendance or files (the attendance tracker with data, a populated Bunk Planner, the Files list and the alert inbox) are not pictured here because no credentials are available in the documentation environment. They are not faked.

---

## 5 Features

| # | Feature | What it does |
| --- | --- | --- |
| 01 | **Today dashboard** | Today's classes and the next class chip, attendance summary, course cards with attendance and a **Course files & tasks** shortcut, next due work, calendar events, and an offline-copy or live-session badge. Signed-in tabs auto-sync every 5 minutes and on wake. |
| 02 | **Attendance intelligence** | Reads each course's Moodle Attendance activity and saves the last good copy on the server. Present and late count as attended, excused sessions leave the denominator, and unmarked sessions stay aside. Shows the self-calculated percentage against Moodle's printed figure and the difference. Target choices: 65%, 75%, 80%, 85%. See [`src/shared/attendance.ts`](src/shared/attendance.ts). |
| 03 | **Bunk Planner** | Safe bunks at your target, must-attend streak to climb back, 75% and 80% threshold lines, days missed newest first, timetable-aware lab matching, a week plan and the cheapest day to skip. Read-only from Moodle. See [`src/lib/bunk.ts`](src/lib/bunk.ts). |
| 04 | **Timetable management** | Uploads the SIT master Excel workbook (`.xlsx` via SheetJS, loaded only when needed) or `.csv` / `.tsv`. The universal reader handles the old odd-semester day-block grid, the new Even Semester period grid and per-teacher sheets. Full sheet picker, batch chips, multi-entry cells, adjacent lab merge, OE rooms, subject and faculty names, manual add/edit/delete, 12/24-hour display. Parsed on the device, saved in browser storage, never uploaded. See [`src/lib/timetable.ts`](src/lib/timetable.ts) and [`src/lib/sheet.ts`](src/lib/sheet.ts). |
| 05 | **Moodle integration** | Signs in to `lms.sitpune.edu.in` with the student's own credentials and scrapes the dashboard, courses, attendance, assignments and quizzes, forums, calendar events and file links with Cheerio. Read-only: no writes to Moodle. Re-seals rotated Moodle cookies and retries once on an expired session. See [`src/worker/moodle.ts`](src/worker/moodle.ts). |
| 06 | **Course workspace (Work)** | One section with three tabs: **Deadlines** (sorted by urgency, with a focus-room timer), **Files** (real course files with offline downloads, per-course assignments and quizzes) and **Syllabus** (enrolled Moodle courses, file and task counts, timetable subject match). |
| 07 | **Offline file management** | Finds real downloadable Moodle course files: resources, folder contents, attachments in labels, intros and assignment descriptions, and direct `pluginfile.php` links. External links, HTML page activities and other non-file links are skipped. Grouped by course then section with type badge, size and an **Offline / Online** tag. Download one, **Download all** for a course, Open, Share, Remove, Remove all, with storage used on top. Saved on the device: `Directory.Data/moodle-files/...` in the Android shell, IndexedDB `downloads` in the browser. No generated PDFs. |
| 08 | **Calendar** | Month view with Moodle calendar events and timetable classes. Subscribe to a read-only Google, Outlook or Apple iCal link (secret address kept encrypted, masked in the UI, fetched server-side). Export deadlines, notices and classes as a real `.ics` file with a 6-hour deadline alarm. |
| 09 | **Deadlines and assignments** | Moodle assignments and quizzes with due dates and status, grouped by urgency (overdue, next 7 days, later). The phone schedules reminders 24 h, 6 h and 1 h before a deadline; overdue and near deadlines raise in-app alerts. |
| 10 | **Notices and alerts** | Course announcements and unread markers, plus a snapshot diff that raises alerts for new notices, files, deadlines, attendance and grade changes. The alert inbox is stored in Postgres and mirrored locally so it opens offline. Android shows system notifications; class reminders fire 15 minutes before class with exact alarms. |
| 11 | **Android experience** | A Capacitor 7 shell loads the live phone app in a WebView with same-origin cookies. External links open in the system browser so a Moodle page can never trap the app. Native alert bridge, filesystem, share sheet and local-notification fallback. Package id `in.edu.sit.intelligence`. |
| 12 | **Offline-first** | The last synced Moodle snapshot is cached in IndexedDB, the service worker keeps the app shell available offline in the browser, and saved course files open with no internet. Failed syncs keep the last snapshot and show a calm note. A `/version.json` build check reloads stale tabs and the Android WebView to the new deploy automatically. |

<details>
<summary><b>Also included</b> — privacy blur, clock, profile, Moodle hub, course watch</summary>

- **Privacy blur** — one switch hides attendance numbers and other private figures for screenshots and shared screens.
- **Clock format** — 12-hour or 24-hour display, with a live clock.
- **Profile** — a local display name and avatar initials; nothing is sent to Moodle.
- **Moodle hub** — one-tap links to Dashboard, My courses, Calendar, Grades, Messages, Announcements, Private files and Moodle profile.
- **Course watch** — when a new Moodle course appears (for example a new semester), the app shows **New Moodle courses found** and flags the timetable for a re-upload. Uploading a new timetable clears the flag.
- **Desktop and phone layouts** — `/app` for the desktop deck, `/m` for the phone deck, `/` for the landing page.
- **PWA** — installable web manifest and service worker in the browser; the Android shell deliberately does not run the service worker.
- **Auto-update** — the open page checks `/version.json` every 5 minutes and when it wakes, then reloads when a new build is live.

</details>

<details>
<summary><b>Deeper look: the timetable reader in 2.7</b></summary>

1. The file is read on the device. SheetJS is imported only when an `.xlsx` file is picked; CSV/TSV is parsed by a small built-in parser.
2. Every sheet in the workbook is scored. Class timetable grids score higher than per-teacher sheets; the default pick is a class grid, with ties broken by the first non-empty sheet in workbook order. The picker lists **all** sheets and the student's pick always wins.
3. For a period-grid class sheet, each day cell is split on real line breaks. Each line is read as `SUBJECT | FACULTY | ROOM`, `SUBJECT | FACULTY | BATCH | ROOM`, or an OE / PBL / meeting / Library cell.
4. Subject codes are resolved from the sheet's own Subject table (`CV` → Computer Vision, `FSD-2` → Full Stack Development-2, and more). Faculty codes are resolved from the sheet's Faculty columns (`RAS/KVK` → both names). Unknown codes stay as printed.
5. Batch tokens (`A1`, `1A`, `2C`, `B1`, `B2`, `B3`, …) become the batch chips. A class with a batch shows only for that batch; a class without a batch shows for every batch.
6. A lab block repeated in two adjacent period columns is merged into one class from the first period's start to the second period's end, keeping co-teachers together. Theory cells repeated in adjacent periods are not merged.
7. Per-teacher sheets are read best-effort: subject code, room, and batch or division tokens are kept, `#REF!` cells are skipped, and a clear message appears when no class can be read. A teacher sheet never crashes the reader.
8. Odd-semester 3-row day-block sheets keep their original parser and output, including printed elective text.

Tests against the attached TY-A, TY-B and a per-teacher sheet live in [`tests/timetable.test.ts`](tests/timetable.test.ts) with data in [`tests/fixtures/even-sheets.ts`](tests/fixtures/even-sheets.ts).

</details>

---

## 6 How It Works

A plain-language guide for students. No developer background needed.

### Signing in with Moodle

1. Open the live site or the Android app and tap **Connect Moodle** / **Sign in**.
2. Enter your own SIT Pune Moodle username and password.
3. The app server logs in to `lms.sitpune.edu.in` for you, reads your pages, and keeps the session inside one **encrypted cookie** on your device. Your password is never written to a database or a log, and nothing is stored in plain text.
4. The first sync fills the app with your courses, attendance, deadlines, notices and files. After that the app syncs again when you tap **Sync** and automatically every 5 minutes while the tab is awake.

If Moodle is slow or a page cannot be read, the app keeps your last synced copy and shows a calm note instead of inventing numbers.

### How attendance is calculated

- **Present** and **late** count as attended.
- **Excused** sessions are removed from the total, because the college does not penalise them.
- **Unmarked** sessions are held apart: they are not counted for you or against you until faculty mark them.
- Moodle's printed percentage is shown next to the app's own calculation, with the difference, so you can see both.
- Attendance is read-only from each course's Moodle Attendance activity. Nothing in the app changes your Moodle record.
- Choose a target of 65%, 75%, 80% or 85% in Settings.

At target `t`, with `A` attended out of `N` held sessions:

- **Safe bunks** = `floor((A − t × N) / t)` — whole classes you can still miss and stay at or above the target.
- **Must attend** = `ceil((t × N − A) / (1 − t))` — whole classes in a row you need to climb back to the target.

### Using the Bunk Planner

Open **Bunk Planner** from Today or the planner tab. Pick a target, then read:

- **Safe bunks** overall and for each subject, including labs.
- **Recovery steps** to reach 75% and 80%, or how many you can still bunk at each line.
- **Days missed**, newest first, from your marked sessions.
- **Timetable match** — which of your timetable subjects line up with Moodle attendance courses; lab-aware matching keeps labs separate from theory where the names allow.
- **Week plan** — planned classes for the week for your chosen batch, and the **cheapest day to skip**.

The planner only plans; it never writes to Moodle.

### Managing your timetable

1. Open **Timetable** (phone tab, or desktop **More → Timetable**) and choose your weekly timetable file: the SIT master `.xlsx` workbook or a `.csv` file.
2. The file is read on your device only — it is never uploaded to a server.
3. In **Sheet in this workbook**, pick your sheet. Every sheet is listed, including class sheets such as SY-A, TY-A, TY-B and TY-C and each per-teacher sheet. The app suggests a class grid first; your pick always wins.
4. Pick your **batch** from the chips. The chips come from the sheet you uploaded, so tokens like `1A`, `2C` or `B1` appear as they are written.
5. Check the class list. You can edit or delete a class, or add one by hand. Hand-added classes stay when you upload a new sheet; sheet rows are replaced.
6. Switch between 12-hour and 24-hour display in Settings if you prefer.

After upload, Today uses the timetable for your next class chip, class reminders and the calendar.

### Saving and opening course files offline

1. Open **Work → Files**. Files are grouped by course, then by section.
2. Each row shows the file name, a type badge, size and an **Offline / Online** tag.
3. Tap **Download** to save one file, or **Download all** for a whole course. A progress state is shown and saved rows stay listed.
4. Tap **Open** to open a saved file with no internet: PDFs and images open in the viewer; other formats use the Android open-with or share sheet with the note **Saved. Open with another app** when needed.
5. Tap **Share** to send a saved copy to another app, **Remove** to delete one file, or **Remove all** to clear saved files. Storage used is shown at the top.
6. Assignments and quizzes for the course are listed in the same card.

Only real files uploaded by teachers are saved. The app does not generate PDFs. In the Android app, files are stored in the app's private folder (`Directory.Data/moodle-files/...`); in a browser they live in IndexedDB. Files are downloaded through the app's own server route because the phone WebView cannot call Moodle's download links directly.

### How offline mode works

- The last synced Moodle snapshot (courses, attendance, deadlines, notices, calendar events, file links) is saved in IndexedDB on your device. Without a signal the app opens that copy and labels it **offline copy**.
- In the browser, the service worker caches the app shell, so the page itself can load offline. The Android shell loads the live site from its WebView.
- Saved course files open with no internet.
- **Clear offline copy** in Settings clears the cached snapshot; saved files are removed with **Remove all** or on sign-out.
- When a new version deploys, open pages and the Android app reload themselves to the new build. No new APK is needed for website-only changes.

### Notifications and class alerts

- **Class reminders:** on the phone, each class in your chosen batch gets a weekly reminder **15 minutes before** the class starts (for example, a 09:00 class gets a reminder at 08:45). Reminders repeat every week through the phone's alarm system, even when the app is closed, and are booked again after a phone restart.
- **Permissions needed:** allow **notifications** for SIT Zine. On Android 12+ also allow **Alarms & reminders** (exact alarms) so a reminder fires on time instead of arriving late. The app shows clear buttons to open the right setting when a permission is off.
- Reminders are rebuilt whenever your timetable or batch changes; an empty batch clears old ones.
- **Deadline reminders:** the phone can remind you 24 hours, 6 hours and 1 hour before a due assignment or quiz.
- **In-app alerts:** notices, new files, new deadlines, attendance changes and grade changes raise an alert in the inbox. The inbox is saved on the server and mirrored locally so it opens offline.
- **Web:** the browser can show system notifications while the site is allowed and open; the app does not yet register a closed-browser push subscription. See [Roadmap](#15-roadmap).

### Installing the Android app

Download the APK from [Downloads](#3-downloads), allow installs from that source, install, open, and sign in. The app opens the live phone site inside a native shell, so web updates arrive without a new APK. A new APK is needed only when the shell itself changes.

---

## 7 Architecture

```mermaid
flowchart TB
  subgraph Device["Phone or browser"]
    direction TB
    UI["React 19 SPA<br/>/ landing, /app desktop, /m phone"]
    SW["Service worker<br/>offline shell and alert clicks"]
    IDB["IndexedDB sip-intel<br/>snaps and downloads"]
    APPFILES["Android private storage<br/>Directory.Data / moodle-files"]
    REMIND["Phone alarms<br/>weekly class and deadline reminders"]
    SHELL["Capacitor 7 Android shell<br/>WebView, filesystem, share"]
  end

  subgraph Server["Cloudflare Worker or Vercel function"]
    direction TB
    API["Hono API<br/>/api routes"]
    VAULT["AES-256-GCM vault<br/>sip_vault HttpOnly cookie"]
    SCRAPE["Cheerio scraper<br/>read-only Moodle reads"]
    FROUTE["File fetch route<br/>allowed Moodle URLs only"]
    ICAL["iCal fetcher<br/>https only, 2 MB cap"]
  end

  MOODLE["SIT Moodle<br/>lms.sitpune.edu.in"]
  PG["Neon Postgres<br/>alerts, attendance_cache, file_cache"]
  CALHOST["Google, Outlook or Apple calendar"]
  STAMP["/version.json build stamp"]

  UI -->|"relative /api calls with cookie"| API
  UI -->|"last snapshot and file blobs"| IDB
  SW -->|"cached shell when offline"| UI
  SHELL -->|"loads live /m"| UI
  SHELL -->|"save and open files"| APPFILES
  SHELL -->|"schedule reminders"| REMIND
  API -->|"seal session and iCal link"| VAULT
  API -->|"login and scrape"| SCRAPE
  API -->|"download one file"| FROUTE
  API -->|"subscribe to feed"| ICAL
  API -->|"alerts, attendance history, file cache"| PG
  SCRAPE -->|"GET only, student session"| MOODLE
  FROUTE -->|"pluginfile bytes"| MOODLE
  ICAL -->|"GET secret .ics link"| CALHOST
  UI -->|"check build id"| STAMP
```

### Frontend — React 19 single-page app

- **React 19.2**, **Vite 8.3**, **TypeScript 5.9**, **Tailwind CSS 4.3**.
- Three routes in a tiny History router ([`src/lib/router.tsx`](src/lib/router.tsx)): `/` landing page, `/app` desktop deck, `/m` phone deck. The Worker serves `index.html` for deep links; any other app path shows the built-in 404 error page.
- Landing hero uses `motion`, `lenis` and `three` / `@react-three/fiber` / `@react-three/drei`; the app UI uses `lucide-react` icons and Tailwind tokens.
- All API calls are relative (`/api/...`) with `credentials: 'same-origin'`, so the same build runs on Cloudflare, Vercel or a custom domain.
- The timetable Excel reader (`xlsx` 0.18.5, SheetJS) is loaded lazily only when an `.xlsx` file is picked.

### Backend — Hono on a Cloudflare Worker

- **Hono 4.13** app in [`src/worker/index.ts`](src/worker/index.ts), built by `@cloudflare/vite-plugin` and Wrangler 4. The deployed entrypoint and static assets are described in [`deploy.json`](deploy.json).
- The same Hono app runs on Vercel through [`api/index.ts`](api/index.ts). `npm run build:vercel` bundles it with esbuild into `bundle.mjs` and writes a small `index.mjs` handler inside `.vercel/output/functions/api/hono.func` (`scripts/vercel-output.mjs`, 60 s max duration). There is no second copy of any route.
- Every API failure answers JSON, not a gateway page. The client turns it into a calm message and keeps the saved snapshot.
- Request body limit is 24 KB on `/api/*`. Non-GET/HEAD/OPTIONS calls from another origin get `403`.

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/health` | GET | Service check: `{"ok":true,"at":"..."}`. |
| `/api/session` | GET | Is there a live encrypted session cookie? Also reports whether the vault uses `VAULT_KEY` or a fallback. |
| `/api/login` | POST | Sign in to Moodle and seal the session cookie. |
| `/api/logout` | POST | Clear the session cookie (and the legacy calendar cookie). |
| `/api/sync` | GET | Scrape Moodle and return the snapshot: courses, attendance, assignments, quizzes, notices, resources, calendar events and warnings. |
| `/api/attendance` | GET | Last good attendance saved on the server for this Moodle user. |
| `/api/files/fetch?url=...&name=...` | GET | Download one real Moodle course file through the server. Validated URL, memory cache and Postgres `file_cache`. |
| `/api/push/key` | GET | VAPID public key when `VAPID_PUBLIC_KEY` is set, else `enabled: false`. |
| `/api/alerts` | GET | Alert centre rows, newest first, at most 120 (Postgres). |
| `/api/alerts` | POST | Store the alerts a sync raised. |
| `/api/alerts/read` | POST | Mark one alert or all alerts as read. |
| `/api/calendar` | GET | Read the subscribed iCal feed (10-minute memory cache). |
| `/api/calendar` | POST | Validate and save an iCal link, then return its events. |
| `/api/calendar/remove` | POST | Forget the iCal link and its cache entry. |
| `/downloads/sit-zine.apk`, `/downloads/sit-intelligence.apk` | GET | The Android APK, served as a static file. |

### Moodle integration — read-only with Cheerio

- [`src/worker/moodle.ts`](src/worker/moodle.ts) logs in with the student's credentials, reads the `sesskey`, and scrapes the dashboard, course pages, attendance activity, assignments and quizzes, forums, calendar and resource links with **Cheerio 1.1**.
- The full scrape has about a 22-second budget. The client gives up on a sync request after 45 seconds.
- If Moodle says the session expired, the Worker logs in once more with the sealed credentials, scrapes again and re-seals the cookie.
- File links are resolved from `mod/resource` view pages to `pluginfile.php` links, with a 30 MB cap and only allowed Moodle hosts and paths.
- Nothing is ever posted back to Moodle.

### Session management — AES-256-GCM vault cookie

- One cookie, `sip_vault`: HttpOnly, Secure on HTTPS, SameSite=Lax, Path=/, Max-Age 30 days.
- Its AES-256-GCM key is derived with SHA-256 from the `VAULT_KEY` secret; every write uses a fresh random 12-byte IV. GCM authenticates the ciphertext, so a tampered cookie fails to decrypt.
- The cookie holds the Moodle credentials (username, password, session cookies, sesskey), and the subscribed iCal link. It is the only server-side session store; there is no session table.
- Without a `VAULT_KEY` of at least 16 characters, the code falls back to a built-in key so the app still runs, and `/api/session` reports `vault: "fallback"` so the UI can warn. Never run production on the fallback.
- Signing out deletes the cookie; the server keeps no copy.

### Database — Neon Postgres (`pg` 8.23)

Three small tables, created by [`db/migrations/`](db/migrations). The app degrades gracefully when the database or a table is missing:

| Table | Migration | Used for |
| --- | --- | --- |
| `alerts` | `001_alerts.sql` | Alert centre rows: id, kind, title, body, url, course, time, read flag. |
| `attendance_cache` | `002_attendance.sql` | Last good Moodle attendance per Moodle username, as JSON. Sync waits at most 2.5 s to read and 3 s to save, so a slow database never makes sync look dead. |
| `file_cache` | `003_files.sql` | Real course file bytes (base64 text), content type, size and time, keyed by Moodle username and SHA-256 of the source URL. |

TLS is enabled automatically for `*.neon.tech` hosts and `sslmode=require` URLs. Each query opens a short-lived `pg` Client, runs and closes, so a Worker isolate never carries a socket to the next request.

### Offline storage on the device

- IndexedDB database `sip-intel`: store `snaps` (last snapshot) and `downloads` (saved file metadata, plus blobs in the browser).
- Android native storage: `Directory.Data/moodle-files/<file-id>/<name>` holds saved file bytes.
- `localStorage` keys (`sip:timetable:v1`, `sip:profile:v1`, `sip:target`, `sip:clockFormat`, `sip:notifications:v1`, `sip:prefs:v1`, `sip:course-watch:v1`, `sip:class-reminders-v1`) hold timetable, profile, target, clock format, notification prefs and status. All keys keep the old `sip:` prefix so old installs keep their data.

### Android shell and notifications

- **Capacitor 7** (`android/`, config in [`capacitor.config.ts`](capacitor.config.ts)) loads the live phone app from `SIT_APP_URL` in a WebView; the committed default points at `https://sit-zine.vercel.app/m`. `allowNavigation: []` stops foreign pages from loading in the WebView; every other host opens in the system browser.
- Plugins: `@capacitor/filesystem` (private app storage), `@capacitor/share` (open-with / share sheet), `@capacitor/browser`, `@capacitor/local-notifications` (fallback reminder schedule).
- Native alert bridge in `MainActivity` (`window.AndroidAlerts`): asks for notification permission, schedules weekly class reminders with `AlarmManager`, shows alerts, and handles exact-alarm settings. `ClassReminderReceiver` and `BootReceiver` rebook reminders at class time and after a reboot. The app schedules reminders for the first time and again whenever timetable, batch or permission changes.
- Permissions in the manifest: `INTERNET`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`.
- No service worker runs in the Android WebView. Old workers are unregistered on load.

### Deployment and release flow

- **Live now:** Vercel serves the static site, APK and API at `sit-zine.vercel.app`. `/api/health` and `/api/session` answer 200. The Cloudflare Workers deployment at the URL in the [Live Demo](#2-live-demo) backend note runs the same API.
- **Builds:** `npm run build` produces the Worker bundle (`dist/sip_attendance_suite/index.js`), `dist/client` and `dist/client/version.json`; `deploy.json` sets the Worker entrypoint, assets directory and SPA fallback. `npm run build:vercel` produces `dist/client`, then `scripts/vercel-output.mjs` writes the Vercel Build Output API tree (`.vercel/output/static` and one esbuild-bundled function at `.vercel/output/functions/api/hono.func`); [`vercel.json`](vercel.json) sets the build, and [`VERCEL.md`](VERCEL.md) covers Neon and the environment variables.
- **CI:** `.github/workflows/ci.yml` runs on Node 22 for pushes and pull requests to `main`: `npm ci`, typecheck, tests, build.
- **APK:** built manually, then committed to `public/downloads/sit-zine.apk` and `public/downloads/sit-intelligence.apk`. CI does not build or publish APKs, and there is no release workflow.
- Every build embeds a build id from `__BUILD_ID__`; `/version.json` reports it (`version`, `build`, `date`, `environment`). Open pages poll it every 5 minutes and reload on a change.

### Project structure

```text
src/pages/Landing.tsx            ink zine landing page
src/pages/Dashboard.tsx          desktop deck and phone deck container, sync, sign-in, alerts
src/components/WorkHub.tsx       Work: Deadlines, Files, Syllabus
src/components/FilesView.tsx     course file list, download / open / share / remove
src/components/BunkPlanner.tsx   Bunk Planner screen
src/components/TimetableUpload.tsx  upload, sheet picker, batch chips, manual class editor
src/components/CalendarPanel.tsx calendar month view, events, .ics export
src/components/CalendarSync.tsx  read-only iCal subscription card
src/components/AccessBar.tsx     navigation: Today, Timetable, Calendar, Work, More
src/sections/mobile/MobileDeck.tsx   phone app tabs, home, More
src/sections/mobile/YouSettings.tsx  phone Settings and About panels
src/sections/dashboard/*         desktop Attendance, Work, Updates, Tools, Notifications
src/lib/timetable.ts             universal timetable parser, subject and faculty names
src/lib/sheet.ts                 CSV and XLSX workbook reader, sheet scoring and picker
src/lib/moodleFiles.ts           offline file store (Capacitor Filesystem + IndexedDB)
src/lib/fileList.ts              group files by course and section, format bytes
src/lib/bunk.ts                  safe bunks, recovery steps, week plan, cheapest day
src/lib/notificationPlan.ts      pure class and deadline reminder plan
src/lib/notify.ts                service worker, native alert bridge, permission flow
src/lib/diff.ts                  snapshot diff, urgency queue, alert .ics builder
src/lib/cache.ts                 IndexedDB snaps and downloads
src/lib/version.ts               version facts, changelog, what's new
src/worker/index.ts              Hono API (Cloudflare Worker and Vercel)
src/worker/moodle.ts             Moodle login, scrape, file parser and download
src/worker/crypto.ts             AES-256-GCM vault
src/worker/db.ts                 Postgres client helpers
src/worker/alerts.ts             alert centre queries
src/worker/attendanceStore.ts    server attendance history
src/worker/fileStore.ts          URL validation, memory + Postgres file cache
src/worker/calendar.ts, ics.ts   iCal subscription fetch and parser
api/index.ts                     Vercel Node function source (bundled by esbuild)
db/migrations/                   001 alerts, 002 attendance, 003 files
tests/                           193 Vitest tests in 15 files
android/                         Capacitor 7 Android shell (SIT Zine 2.7.1 / code 12)
docs/screenshots/                README screenshots
public/downloads/                sit-zine.apk and legacy sit-intelligence.apk
```

---

## 8 Tech Stack

| Layer | Technology | Version / note |
| --- | --- | --- |
| UI | React, React DOM | 19.2 |
| Build | Vite, `@vitejs/plugin-react`, `@cloudflare/vite-plugin` | Vite 8.3 |
| Language | TypeScript | 5.9 |
| Styling | Tailwind CSS, `@tailwindcss/vite` | 4.3 |
| Landing motion | motion, lenis, three, @react-three/fiber, @react-three/drei | 14 / 1.3 / 0.182 / 9.4 / 10.7 |
| Icons | lucide-react | 1.60 |
| Spreadsheet reader | xlsx (SheetJS), lazy loaded | 0.18.5 |
| API | Hono | 4.13 |
| Server runtime | Cloudflare Workers + Wrangler | Wrangler 4.151 |
| HTML parsing | Cheerio | 1.1 |
| Database | Postgres via `pg` (Neon in the docs) | pg 8.23 |
| Android shell | Capacitor Android, Filesystem, Share, Browser, Local Notifications | Capacitor 7.6; plugins 7.x |
| Android SDK | Gradle, compileSdk 35, targetSdk 35, minSdk 23 | Android 6.0+ |
| Tests | Vitest | 5.1, 193 tests in 15 files |
| CI | GitHub Actions | Node 22 |

---

## 9 Installation

### Prerequisites

- **Node.js 22** (the version used in CI; Node 24 also builds the project) and **npm**.
- For a full local run with alerts and server attendance: a **Postgres** database (Neon free tier works; see [VERCEL.md](VERCEL.md)).
- Optional, only for the APK: **JDK 17+** and the **Android SDK** (Android Studio), with `JAVA_HOME` and `ANDROID_HOME` set.
- Optional, only for deploy: a Vercel account (site, API and APK) and/or a Cloudflare account (same API), with Postgres for the API; see [Deployment](#11-deployment) and [VERCEL.md](VERCEL.md).

### Clone and install

```bash
git clone https://github.com/adityasingh221204-wq/moodle_intelligence.git
cd moodle_intelligence
npm ci
```

### Environment files (never commit secrets)

```bash
cp .env.example .env            # local runs, scripts and db:migrate
cp .dev.vars.example .dev.vars  # local Worker secrets for `npm run dev`
```

Fill in the names described in [Configuration](#10-configuration). A minimum local setup is `VAULT_KEY` and `MOODLE_BASE_URL`; `DATABASE_URL` is needed for alerts, server attendance history and the file cache.

### Database migrations

```bash
npm run db:migrate
```

This applies, in name order, [`db/migrations/001_alerts.sql`](db/migrations/001_alerts.sql), [`002_attendance.sql`](db/migrations/002_attendance.sql) and [`003_files.sql`](db/migrations/003_files.sql), and is safe to run again. Without `DATABASE_URL`, `npm run dev`, login, sync and timetable reading still work; alerts and the server caches answer calmly as unavailable.

### Run and verify

```bash
npm run dev        # Vite dev server on 0.0.0.0:3000
npm run typecheck  # tsc --noEmit
npm test           # Vitest: 193 tests in 15 files
npm run build      # Cloudflare Worker build into dist/
npm run build:vercel  # Vercel build into dist/client and .vercel/output
```

| Script | Command | Purpose |
| --- | --- | --- |
| `dev` | `vite --host 0.0.0.0 --port 3000` | Local dev server. |
| `build` | `vite build && node scripts/postbuild.mjs` | Worker build, static assets and `/version.json`. |
| `build:vercel` | `vite build --config vite.vercel.config.ts && node scripts/postbuild.mjs && node scripts/vercel-output.mjs` | Plain React + Vite build into `dist/client`, then the Vercel Build Output API tree in `.vercel/output` with the bundled API function. |
| `preview` | `vite preview` | Preview the built client. |
| `db:migrate` | `node --env-file=.env scripts/db-migrate.mjs` | Apply the three SQL migrations in order. |
| `typecheck` | `tsc --noEmit` | Type check. |
| `test` | `vitest run` | Run all tests once. |
| `test:watch` | `vitest` | Watch mode. |
| `android:add` | `npx cap add android` | Only needed if the `android/` folder is missing. |
| `android:assets` | `node scripts/make-android-assets.mjs` | Regenerate launcher icons and splash screens after a brand change. |
| `android:sync` | `npx cap sync android && rm -rf android/app/src/main/assets/public/downloads` | Copy the web build into the shell; keeps APKs out of the WebView assets. |
| `android:build` | `cd android && ./gradlew assembleDebug` | Build the debug APK. |
| `android:bundle` | `cd android && ./gradlew bundleRelease` | Build a release Android App Bundle (`.aab`). |

---

## 10 Configuration

All names come from the code and the example files. Values below are **names and placeholders only** — never commit real secrets.

| Name | Required? | What it does | Where it is set |
| --- | --- | --- | --- |
| `MOODLE_BASE_URL` | Recommended | Moodle origin. Code default: `https://lms.sitpune.edu.in` (no trailing slash). | `.env`, `.dev.vars`, Worker secret, Vercel env |
| `VAULT_KEY` | **Yes in production** | Secret used to derive the AES-256-GCM key for the `sip_vault` cookie. At least 16 characters. Changing it logs everyone out. | `.env`, `.dev.vars`, Worker secret, Vercel env |
| `DATABASE_URL` | Optional but needed for alerts | Postgres connection string. For Neon use the pooled string ending with `?sslmode=require`. | `.env`, Worker secret (`npx wrangler secret put DATABASE_URL`), Vercel env |
| `VAPID_PUBLIC_KEY` | Optional | Public key returned by `GET /api/push/key`. Without it the route answers `enabled: false`; in-app alerts still work. | `.env`, `.dev.vars`, Worker secret, Vercel env |
| `VAPID_PRIVATE_KEY` | Placeholder | Present in `.env.example` and `.dev.vars.example`, but **no current worker route reads it**. | `.env` only if you keep it |
| `ENVIRONMENT` | Optional | Read as a Worker binding for labelling; `/version.json` uses `SIT_ENV` at build time with the same idea. | Worker var; Vercel env |
| `SIT_ENV` | Optional, build time | Labels `/version.json` (`production` by default; `development` under Vite dev). | Shell env before `npm run build` / `build:vercel` |
| `SIT_APP_URL` | Optional, build time | Domain a **new** Android build should open (`https://…`, no trailing slash). Defaults to `https://sit-zine.vercel.app` in `capacitor.config.ts`. Existing APKs keep the URL they were built with. | Shell env before `npm run build` and `npm run android:sync` |

Generate a vault key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Placeholders only:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
MOODLE_BASE_URL="https://lms.sitpune.edu.in"
VAULT_KEY="<32 random bytes in base64>"
VAPID_PUBLIC_KEY="<optional public key>"
```

Notes:

- If `VAULT_KEY` is missing or shorter than 16 characters, the API reports `"vault":"fallback"` on `/api/session` and `/api/sync`, and the app shows a warning. Set a stable key and keep it.
- `MOODLE_BASE_URL`, `VAULT_KEY`, `VAPID_PUBLIC_KEY`, `DATABASE_URL` and `ENVIRONMENT` are read from Worker bindings on Cloudflare and from `process.env` on Node/Vercel (the app copies them in middleware).
- For future FCM push, the Capacitor config notes that `android/app/google-services.json` is needed before `@capacitor/push-notifications` can register a device. That file is not in the repo and push is not enabled.

---

## 11 Deployment

### Live — Vercel (static site, APK and API)

The site, APK and API are at <https://sit-zine.vercel.app>. `/version.json`, `/app`, `/m` and `/downloads/sit-zine.apk` answer. `npm run build:vercel` writes the Vercel Build Output API tree: static files in `.vercel/output/static` and one self-contained function in `.vercel/output/functions/api/hono.func`, bundled from `api/index.ts` with esbuild. The API uses `MOODLE_BASE_URL`, `VAULT_KEY`, `DATABASE_URL` and optional `VAPID_PUBLIC_KEY` from the Vercel project; `/api/health` and `/api/session` answer 200. [`VERCEL.md`](VERCEL.md) is the full step-by-step guide.

1. Import the repo on Vercel (Framework Preset **Other**, Build Command `npm run build:vercel`, Install Command `npm ci`; also set in [`vercel.json`](vercel.json)). The build writes `.vercel/output`, so the Output Directory field is not used.
2. In Project → Settings → Environment Variables, add `MOODLE_BASE_URL`, `VAULT_KEY`, `DATABASE_URL` and optional `VAPID_PUBLIC_KEY`. Leave all environments ticked.
3. Run the three migrations against Neon: `npm run db:migrate` with `DATABASE_URL` in `.env`, or paste [`db/migrations/001_alerts.sql`](db/migrations/001_alerts.sql), [`002_attendance.sql`](db/migrations/002_attendance.sql) and [`003_files.sql`](db/migrations/003_files.sql) into the Neon SQL editor in order.
4. Redeploy so the new variables take effect. Verify `/api/health` returns `{"ok":true}`, `/api/session` reports `"vault":"secret"`, and `/version.json` shows `"version":"2.7.1"`.

`api/index.ts` serves every `/api/*` route through the same Hono app, with a 60-second function limit. `scripts/vercel-output.mjs` bundles it into one file, so the function has no imports outside itself and Node built-ins. To point a new APK at another domain, build with `SIT_APP_URL=https://your-domain` before `npm run android:sync`. The published APK was built with `SIT_APP_URL=https://sit-zine.vercel.app`, so it opens the Vercel deployment; build with `SIT_APP_URL=https://your-domain` to move a new APK to another domain.

### Cloudflare Workers — same API, separate deploy

The Cloudflare Workers deployment is still fully operational (`/api/health` and `/api/session` answer 200) and runs the same API. Its URL is in the backend status note in [Live Demo](#2-live-demo).

1. Set the secrets/vars: `MOODLE_BASE_URL`, `VAULT_KEY`, optional `DATABASE_URL`, optional `VAPID_PUBLIC_KEY`, optional `ENVIRONMENT`. For Wrangler, `DATABASE_URL` is set with `npx wrangler secret put DATABASE_URL`.
2. Run `npm run build`. This writes the Worker bundle to `dist/sip_attendance_suite/index.js`, static assets to `dist/client`, and `dist/client/version.json`.
3. Deploy the build using the layout in [`deploy.json`](deploy.json): entrypoint `index.js` (ESM module at `./dist/sip_attendance_suite/index.js`), assets directory `./dist/client`, SPA fallback `true`.
4. Verify:
   - `/api/health` returns `{"ok":true}`.
   - `/version.json` shows `"version":"2.7.1"` and a new `build`.
   - `/downloads/sit-zine.apk` returns the APK bytes, not `index.html`.
   - `/app` and `/m` return the app.

### Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on push and pull request to `main` on Node 22:

```text
npm ci → npm run typecheck → npm test → npm run build
```

There is **no automated APK release workflow** and no release asset pipeline. Build the APK manually as described in [Android](#12-android).

---

## 12 Android

The Android app is a Capacitor 7 shell around the live phone site. It exists so students get a home-screen icon, offline course files in private storage, native notifications and exact 15-minute class reminders.

| Item | Detail |
| --- | --- |
| App name | SIT Zine |
| Package id | `in.edu.sit.intelligence` |
| Version | 2.7.1 (versionCode 12) |
| Minimum Android | 6.0 (API 23) |
| Target / compile SDK | 35 |
| APK | 5,377,986 bytes, SHA-256 `73f807ebdf7261e6a9f2176637c2af624303672d7271f6fa7a3e1e45a39da1d7` |
| Loaded URL | `SIT_APP_URL/m`. The committed default is `https://sit-zine.vercel.app`; the published APK was built with that URL. |
| Permissions | Internet, notifications, exact alarms, receive boot completed |

### Build the APK by hand

Prerequisites: Node 22, JDK 17+ and the Android SDK. Set `JAVA_HOME` and `ANDROID_HOME` if Gradle cannot find them.

```bash
npm ci
npm run build          # builds the web app the shell loads / stamps
npm run android:sync   # npx cap sync android + removes APK downloads from the WebView assets
npm run android:build  # cd android && ./gradlew assembleDebug
```

- Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.
- Release bundle (optional): `npm run android:bundle` → `cd android && ./gradlew bundleRelease`, output under `android/app/build/outputs/bundle/release/`.
- To publish the APK from the site, copy the built file over both committed files:

```bash
cp android/app/build/outputs/apk/debug/app-debug.apk public/downloads/sit-zine.apk
cp public/downloads/sit-zine.apk public/downloads/sit-intelligence.apk
```

Then commit them and deploy. Keep both paths: `/downloads/sit-intelligence.apk` is the legacy link used by older installs.

- To point a new APK at a different domain, set it before the build: `SIT_APP_URL=https://your-domain npm run build`, then `npm run android:sync` and build as above.
- After a brand change, regenerate icons and splash screens with `npm run android:assets`.
- If the `android/` folder is ever missing, recreate it with `npm run android:add` (the committed `android/` project is the source of truth for normal builds).

### What the shell does

- Loads the deployed phone site in a WebView with same-origin cookies, so the encrypted session works.
- Opens every other host in the system browser (Capacitor Browser), so the student never loses the app inside Moodle.
- Saves real course files to private app storage and opens them with the Android viewer or open-with/share sheet.
- Uses the native alert bridge for notifications, weekly class reminders and exact alarms; `@capacitor/local-notifications` is the fallback.
- Does not run a service worker; any old worker is unregistered and its cache cleared on load.
- Web updates arrive without a new APK because the shell loads the live site. A new APK is only needed when the shell, permissions or plugins change.

### Releases

The GitHub repository has **no releases yet**. The verified APK URL is <https://sit-zine.vercel.app/downloads/sit-zine.apk> and the same file is committed at [`public/downloads/sit-zine.apk`](public/downloads/sit-zine.apk). No APK release workflow exists.

---

## 13 Privacy & Security

This section describes what the code actually does. No secrets or real keys are printed here.

### Where data lives

| Data | Where it lives | Notes |
| --- | --- | --- |
| Moodle username, password, session cookie, sesskey | Encrypted `sip_vault` cookie in your browser or WebView | AES-256-GCM with a fresh random IV per write. HttpOnly, Secure on HTTPS, SameSite=Lax, Path=/, 30-day Max-Age. Never written to a database or a log. |
| Subscribed iCal link | Same encrypted `sip_vault` cookie | Masked in the UI (host + four characters). Fetched server-side; 10-minute memory cache; removed on unsubscribe or sign-out. |
| Moodle snapshot (courses, attendance, assignments, notices, calendar events, file links) | IndexedDB `sip-intel` → `snaps` on your device | Cleared by **Clear offline copy** or on sign-out. |
| Saved course files | Android private storage `Directory.Data/moodle-files/...` or browser IndexedDB `downloads` | Cleared by **Remove / Remove all** or on sign-out. |
| Timetable, profile, target, clock format, alert prefs | `localStorage` keys with the `sip:` prefix on your device | Timetable sheets are parsed on the device and never uploaded. |
| Alert centre rows | Postgres `alerts` | id, kind, title, body, url, course name, time, read flag. |
| Last good attendance | Postgres `attendance_cache` | Keyed by Moodle username, stores the attendance JSON. |
| Cached course file bytes | Postgres `file_cache` | Keyed by Moodle username and SHA-256 of the file URL; bytes stored as base64 text. No expiry job exists today. |
| Class/deadline reminder plans | Android OS alarm manager and notification store | Rebuilt when timetable, batch or permission changes. |

### How requests are protected

- **Origin check:** every non-GET/HEAD/OPTIONS `/api/*` request with an `Origin` header must match the site origin, or it gets `403 This request came from another site.` Requests without an `Origin` header (curl, health checks) still work.
- **Body limit:** 24 KB on `/api/*`; larger bodies get `413`.
- **File downloads:** `/api/files/fetch` requires a live vault session and accepts only URLs on the configured Moodle origin with allowed paths (`pluginfile.php`, `webservice/pluginfile.php`, `mod/resource/view.php`, `mod/page/view.php`, `mod/folder/view.php`; HTML page files are refused). Files are capped at 30 MB and download names are sanitised.
- **Calendar links:** must be `https://` (or `webcal://`, converted to https), are blocked for private and loopback hosts, follow at most 4 redirects with the same checks on every hop, are capped at 2 MB and 12 seconds, and the response must start with `BEGIN:VCALENDAR`.
- **Errors:** API failures are JSON with no stack traces; unexpected errors answer 500 with a calm message.
- **Caching:** API responses send `cache-control: no-store`; downloaded files send `private, no-store`.
- **SQL:** every value is passed as a query parameter; no value is pasted into SQL text.
- **Vault key:** derived from `VAULT_KEY`. With no key (or a key under 16 characters) the server uses a built-in fallback and reports `vault: "fallback"`; set a real key in production and never change it, because changing it invalidates every existing cookie.

### What is sent to Moodle

Only what a normal read-only visit sends: the student's login form submission and GET requests for their own dashboard, course, attendance, assignment, quiz, forum, calendar and file pages using their Moodle session. SIT Zine never posts changes, submissions, messages or grades to Moodle.

### Known limits and honest notes

- **Alert endpoints are not user-scoped.** `GET /api/alerts`, `POST /api/alerts` and `POST /api/alerts/read` have no login requirement and `alerts` has no user column. In practice the table is a shared alert log containing titles, bodies, course names and links derived from Moodle updates. Treat it as shared data, and keep the deployment URL private or add user scoping before a wider public rollout.
- **No self-serve account deletion.** Signing out deletes the session cookie and clears the on-device snapshot and saved files. Server rows (`attendance_cache`, `file_cache`) and shared `alerts` rows are removed manually with SQL by the operator.
- **Android backup is allowed.** The manifest sets `android:allowBackup="true"`, so app data saved on the phone can be included in the device's Android backup if the student has backup enabled. The vault cookie itself is HttpOnly and encrypted.
- **No server push subscription yet.** `/api/push/key` exposes `VAPID_PUBLIC_KEY` when set and the service worker has a `push` handler, but the client does not register a Web Push subscription. Current alerts are in-app, plus Android system notifications and alarms.
- **Third parties:** the site, API and APK are served from Vercel; the Cloudflare deployment runs the same API; Moodle is `lms.sitpune.edu.in`; Postgres can be Neon. Nothing else receives student data from the app.
- **Not affiliated:** SIT Zine is an independent student project and is not affiliated with or endorsed by SIT Pune. Use only your own Moodle account.

---

## 14 Testing

**193 tests in 15 files** pass with Vitest 5.1, and `tsc --noEmit` passes.

```bash
npm run typecheck
npm test
npm run build
npm run build:vercel
```

What the suite covers:

- **Even Semester workbook:** TY-A and TY-B class sheets (multi-entry cells, batch split, 2-column lab merge, OE/PBL/meeting cells, subject names, faculty names), per-teacher sheet best-effort read, every sheet listed and the picked sheet honoured. Fixtures: [`tests/fixtures/even-sheets.ts`](tests/fixtures/even-sheets.ts).
- **Old timetable format:** odd-semester 3-row day-block sheet and its reference parse.
- **Moodle parsing:** dashboard courses, attendance HTML, assignments and quizzes, forums, calendar, real file links (resources, folders, attachments, skipping external/page links).
- **Files:** list grouping by course and section, type badges and sizes, server route auth (401 without session), allowed-URL validation, vault-authenticated download and memory cache reuse, offline store save/list/read/remove, calm errors and download through `/api/files/fetch`.
- **Attendance and planning:** attendance maths, Bunk Planner, lab matching, missed days, marks stripping.
- **Alerts and reminders:** permission rules, class reminder plan (for example Monday 09:00 → weekday 2, 08:45), deadline thresholds 24/6/1 h, ICS parsing and building.
- **App and deployment:** calendar, settings sections, More cards, version facts, watermark headers, brand icon files, sync route and client sync checks, Vercel config.
- **CI:** the GitHub Actions workflow runs typecheck, tests and build on Node 22.

---

## 15 Roadmap

### Completed (shipped through v2.7.1)

- Moodle login, read-only scraping and encrypted vault cookie.
- Real Moodle attendance, server attendance history and the Bunk Planner.
- Real SIT master timetable upload: old block grid, new Even Semester period grid, full sheet picker, batches, lab merge, subject and faculty names, manual edits, 12/24-hour clock.
- Work hub: deadlines with focus room, real Moodle course files saved offline, syllabus.
- Calendar month view, Moodle events, read-only iCal subscription, `.ics` export.
- Notices, snapshot-diff alert inbox stored in Postgres, Android notifications, exact class reminders 15 minutes before class, deadline reminders.
- Offline snapshot and shell caching, PWA manifest, auto-reload on new deploys.
- Capacitor 7 Android shell with private file storage, share sheet and external-link handling.
- New-semester course watch: new Moodle courses flag the timetable for re-upload.

### Current improvements

- Live verification with a real signed-in Moodle account and Aditya's actual AY 2026-27 workbook on a phone (no credentials were available in the build environment; the parser is tested against the attached sheet rows).
- Vercel is live for the site, the API and the APK at `sit-zine.vercel.app`, and the Android APK now opens that URL directly. Remaining check: a real signed-in Moodle login and sync on the live URL.
- GitHub Releases page with the real APK attached: no releases exist yet.

### Planned (not shipped)

- Real push delivery while the app is closed: Web Push subscription on the client and FCM via `@capacitor/push-notifications` (needs `google-services.json`; the `/api/push/key` route and service-worker push handler already exist).
- Home-screen widget for the next class and attendance.
- Automatic Google Calendar sync (today the app reads a subscribed iCal link and exports `.ics`; there is no OAuth write-back or auto-sync).
- Timetable from a photo of a printed sheet.
- Per-user scoping for alerts and a self-serve data delete option.
- Automated APK build and release workflow in GitHub Actions.

Nothing in this list is presented as already working.

---

## 16 Contributing

SIT Zine is built and maintained by **Aditya Singh**. Small, clear fixes are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the full ground rules.

**Report a bug or suggest an idea:** open an issue at <https://github.com/adityasingh221204-wq/moodle_intelligence/issues>. Include what you did, what you expected and what happened. Do not paste your Moodle password, cookies or calendar address in an issue.

**Pull request flow**

1. Fork the repository and create a branch from `main`.
2. Run `npm ci` and make the change.
3. Keep the rules in [CONTRIBUTING.md](CONTRIBUTING.md): never write to Moodle; never invent courses, marks, classes or attendance numbers; keep the ink zine look (`#0a0a0a`, `#f2efe8`, `#e03131`); keep the Android package id `in.edu.sit.intelligence`, the `sip:` storage keys and the legacy APK path working; keep the **Made By Aditya Singh** header in source files.
4. Update the README and the `CHANGELOG` / `WHATS_NEW` entries in [`src/lib/version.ts`](src/lib/version.ts) for user-visible changes. For a release, bump the version in `package.json`, `src/lib/version.ts`, `android/app/build.gradle` and `android/app/src/main/res/values/strings.xml` together.
5. Add or update tests for pure helpers (timetable parsing, attendance maths, notification plans, version facts, and so on).
6. Before opening the PR, run:

```bash
npm run typecheck
npm test
npm run build
```

7. Open the pull request against `main` and say what changed and why. CI runs typecheck, tests and build on the PR.

There is no separate Code of Conduct file in the repository. Be clear, be respectful, and keep discussion on the work.

**Licence:** by contributing, you agree that your changes are released under the MIT Licence in [LICENSE](LICENSE). Copyright (c) 2026 Aditya Singh.

---

## 17 FAQ

**Is SIT Zine free?**
Yes. The source is MIT licensed. The live site and the database tiers are free hosting plans.

**Is it an official SIT Pune app?**
No. It is an independent student project by Aditya Singh and is not affiliated with or endorsed by SIT Pune.

**Where is my Moodle password stored?**
Only inside the encrypted `sip_vault` cookie on your own device, sealed with AES-256-GCM. It is not written to a database or a log, and it leaves with the cookie on sign-out.

**Does SIT Zine change anything in Moodle?**
No. It only logs in and reads your own pages. It never posts, submits or edits anything.

**Why do the attendance numbers differ from Moodle?**
The app shows both. Moodle's printed percentage is the official figure. The app's calculation counts present and late as attended, removes excused sessions and holds unmarked sessions aside, then shows the difference.

**Where is my attendance history saved?**
The last good copy is saved in Postgres `attendance_cache` under your Moodle username, and a full snapshot stays on your device for offline use.

**Do I have to log in again on another device?**
Yes. The session lives in a cookie in that browser or app, so each device signs in once.

**Why did the app pick another sheet from my workbook?**
It suggests a class timetable grid. Open **Sheet in this workbook** and pick any sheet you want; the picker lists every sheet, including per-teacher sheets, and your pick is used. Per-teacher sheets are best-effort and may show a note when no class can be read.

**Why is a class missing from my timetable?**
Check the batch chips: classes with a batch show only for that batch. Classes with no batch show for every batch. You can also add a class by hand; hand-added classes stay when you upload a new sheet.

**Do I need a new APK for every update?**
No. The Android app loads the live site, so web changes arrive on their own. A new APK is needed only when the Android shell, plugins or permissions change.

**Can I install it on an iPhone?**
There is no native iOS app. The web app works in Safari and can be added to the Home Screen from the Share menu.

**Where are the course files kept?**
On your device: in the Android app's private storage, or in IndexedDB in a browser. The server also keeps a cache in `file_cache` keyed by Moodle username and file URL so the next open is fast.

**Why do I see a "vault: fallback" warning?**
The server has no `VAULT_KEY` (or it is shorter than 16 characters) and is using a built-in fallback key. Set a stable `VAULT_KEY` in the deployment settings.

**Why is there no demo account or sample data?**
Every number in SIT Zine must be real. Sign in with your own Moodle account to see your semester.

**What about the Vercel link?**
The Vercel deployment is live for the site, API and APK. `/api/health` and `/api/session` answer 200. See [VERCEL.md](VERCEL.md) for environment variables and Neon.

**Is there a GitHub release or an automated APK?**
Not yet. The repository has no releases, and CI only runs typecheck, tests and build. The verified APK is at the live download URL and is committed in `public/downloads/`.

---

## 18 Credits & License

**SIT Zine** is created and maintained by **Aditya Singh**. It was previously called SIT Intelligence.

- **Author:** Aditya Singh
- **Credit:** Made By Aditya Singh
- **Licence:** [MIT License](LICENSE) — Copyright (c) 2026 Aditya Singh
- **Repository:** <https://github.com/adityasingh221204-wq/moodle_intelligence>
- **Live site:** <https://sit-zine.vercel.app>
- **Builds on:** React, Vite, TypeScript, Tailwind CSS, Hono, Cloudflare Workers, Cheerio, Postgres (Neon), Capacitor, SheetJS, Vitest and Shields.io badges.
- **Disclaimer:** SIT Zine is an independent student project and is not affiliated with SIT Pune.

---

<p align="center">
  <img src="public/icon-512.png" alt="SIT Zine logo" width="56" />
</p>

<p align="center">
  <strong>SIT Zine</strong><br/>
  Built to make the student experience a little more intelligent.<br/>
  <sub>Created and maintained by Aditya Singh · MIT Licence</sub>
</p>

<p align="center">
  <a href="https://sit-zine.vercel.app">Live app</a> ·
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence">Repository</a> ·
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence/releases">Releases</a> ·
  <a href="https://github.com/adityasingh221204-wq/moodle_intelligence/issues">Issues</a>
</p>

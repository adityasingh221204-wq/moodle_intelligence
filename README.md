# SIT Intelligence v2.2 — Ink Edition

SIT Intelligence is a student-made dashboard for **SIT Pune Moodle** (`lms.sitpune.edu.in`).
It reads your own Moodle account and shows the semester in one place:

- **attendance** — portal percentage, marked sessions, safe-bunk and recovery numbers
- **work** — deadlines and assignments, sorted by urgency, with a focus timer
- **timetable** — upload any sheet of the SIT master Excel workbook, pick your batch and class sheet, with full faculty names
- **calendar** — Moodle deadlines, your timetable and your own events in one month view
- **alerts & updates** — notices, new files, deadline and attendance-mark alerts
- **you** — target attendance, privacy blur, calendar subscription, profile, About and version

It never writes to Moodle. It does not invent courses, marks or classes: every number comes from
your portal or from a sheet you uploaded.

Version 2.1 kept the v2.0 **ink zine / brutalist poster** skin and fixed five things from the
phone test: one Calendar stop, a red active batch chip, a live HH:MM:SS clock, class reminders
15 minutes before class, and any semester sheet with full faculty names.

Version 2.2 fixes the alert flow on a real Android phone. A native alert bridge now handles the
permission dialog, the notification settings page, exact alarm access and the weekly class
reminders, even when an old service worker hides the Capacitor bridge. Sync errors from a bare
gateway 502 show a calm line and keep the saved data on screen.

---

## The v2 look

| Token | Value | Use |
| --- | --- | --- |
| Near-black | `#0a0a0a` | desktop/site background, ink on phone |
| Bone white | `#f2efe8` | type on dark, phone paper, cards |
| Blood red | `#e03131` | the only accent: CTAs, active tab, errors, shadows |

- **Monochrome + one red. No gradients anywhere.** Old purple/cyan/coral gradients were replaced
  with flat red blocks, hard shadows and bone outlines.
- **Type:** huge condensed uppercase display headings (**Anton**), labels and buttons in
  **JetBrains Mono** (`01 / TODAY`, `02 / TIMETABLE`), body in **Archivo**.
- **Texture:** a fixed grain layer over the page and halftone dots on collages, stickers and
  image hovers.
- **Torn paper:** jagged SVG dividers (`TornDivider`) separate dark and bone sections.
- **Zine furniture:** sticker tags, red blocks with bone text, a marquee ticker, hand-drawn checks,
  stars, arrows, a rocket and a black ink blob.
- **Every screen** uses the theme: Landing, Today, Timetable + upload card + sheet picker, Dates,
  Calendar, Work, You, profile, alerts sheet, empty/loading states, 404/403/500/503 pages, and
  the Android shell (status bar, navigation bar, splash — launcher icons stay).

Design tokens and utilities live in `src/styles.css`. Shared interactive pieces live in
`src/components/zine.tsx`.

---

## What is in v2

01. **Real Excel upload** — drop the SIT master timetable workbook; the parser reads the grid and faculty names.
02. **Batch labs** — pick your batch from the sheet; only your lab and tutorial slots stay in view.
03. **Any semester sheet** — every sheet in the workbook is listed; pick your class and the batches come from it.
04. **Class reminders** — class alerts 15 min before, plus notices, deadlines and attendance marks.
05. **Attendance maths** — safe-bunk and recovery numbers from your target.
06. **Calendar sync** — subscribe with the `.ics` feed or Google Calendar.
07. **Offline copy** — the last snapshot is cached and opens without signal.
08. **Privacy blur** — one tap hides numbers in screenshots.

The same list is rendered from `V2_INGREDIENTS` in `src/lib/version.ts`, so the landing page,
tests and About card stay in step.

## The path (changelog)

| Version | Change |
| --- | --- |
| v1.0 | Attendance, deadlines and a calendar for SIT Moodle in one quiet page. |
| v1.1 | Realtime alerts: notices, new files, deadlines and attendance marks. |
| v1.2 | Real SIT master Excel upload, batch lab filter and sheet picker. |
| v2.0 | Ink zine theme, access bar + phone dock, command search, About + versioning. |
| v2.1 | One Calendar stop, red batch chip, live clock, class reminders, any semester + faculty names. |
| v2.2 | Native alert bridge, exact weekly class reminders, calm 502 handling, 2.2 APK. |

This table comes from `CHANGELOG` in `src/lib/version.ts` and appears on the landing page
(“the path”), in the About card on desktop **You**, and on the phone **You** tab.

---

## Stack

- **React 19 + TypeScript + Vite 8**, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Hono** in a Cloudflare Worker (`src/worker/index.ts`) for login, sync and alerts; built with
  `@cloudflare/vite-plugin`
- **Capacitor 7** Android shell (`android/`), loading the live `/m` app in a WebView
- **motion** for modal/tab fades, `lucide-react` icons, `xlsx` for timetable parsing
- **Vitest** for tests
- No three.js / WebGL on the phone: the theme uses CSS 3D and a small 2D canvas only.
  (`three` is still in `package.json` from the old landing hero but is no longer on the landing
  path.)

---

## Run, test, build

```bash
npm ci                 # install exactly what the lockfile says
npm run dev            # http://localhost:3000 (Vite on 0.0.0.0:3000)
npm run typecheck      # tsc --noEmit
npm test               # vitest run
npm run build          # vite build + scripts/postbuild.mjs → dist/client + dist/sip_attendance_suite
```

Worker secrets (set in the Cloudflare/Freebuff environment, never in the repo):
`VAULT_KEY` (AES-256-GCM key for the Moodle session), and any optional notification/calendar config.

### Routes

| Route | What opens |
| --- | --- |
| `/` | Landing page (hero, What is in v2, the path, CTA) |
| `/app` | Desktop dashboard (`/app?tab=work`, `?tab=calendar`, `?tab=tools`, `?tab=updates`) |
| `/m` | Phone app (`/m?tab=timetable`, `?tab=work`, `?tab=calendar`, `?tab=you`) |
| `/downloads/sit-intelligence.apk` | Android APK (v2.2.0) |
| `/version.json` | Build stamp: `{ version, build, date, environment }` |
| anything else | Themed 404; 403/500/503 have their own error pages |

Old links keep working — `/app` and `/m` are the same routes as before.

### Deploy (web)

The repo ships `deploy.json`: an entry Worker (`dist/sip_attendance_suite/index.js`) plus static
assets from `dist/client`, SPA fallback on. On Freebuff:

1. `npm run build`
2. Deploy the `deploy.json` manifest to the preview site (site id in the deploy tooling) —
   or run `npx wrangler deploy` with your own Cloudflare account.
3. Check `https://<site>/version.json` shows the new `build`, `version: "2.2.0"` and
   `environment`, and `/api/health` is OK.

The page carries the same build id in its bundle (via `__BUILD_ID__`). `src/lib/updates.ts`
compares the two and reloads an open tab when a new deploy lands, so the phone app picks up web
changes without a new APK.

`SIT_ENV` (optional env var at build time) overrides the `environment` field in `version.json`;
it defaults to `production`.

### Android APK

```bash
npm run build
npx cap sync android
rm -rf android/app/src/main/assets/public/downloads   # optional: keep APK out of itself
cd android && ./gradlew assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk ../public/downloads/sit-intelligence.apk
```

- App id: `in.edu.sit.intelligence`
- versionName **2.2.0**, versionCode **6** (`android/app/build.gradle`)
- Notifications: POST_NOTIFICATIONS and SCHEDULE_EXACT_ALARM permissions, a white
  `ic_stat_sit` small icon, and the service worker is disabled inside the Android shell so
  Capacitor always injects its native bridge.
- Same debug key as 1.2, so it installs over the old app.
- The shell loads `https://moodle-tracker-y6bl0m-preview.freebuff.site/m` (see
  `capacitor.config.ts`), so change that URL if you deploy somewhere else.
- Shell colours: near-black background, near-black status/navigation bars, ink splash.
  Launcher icons are unchanged. `node scripts/make-android-assets.mjs` regenerates the icons
  (same mark) and the v2 splash.

---

## Tabs and features

### Desktop (`/app`)

- **Access bar (header):** brand, **01 TODAY**, **02 TIMETABLE**, **03 CALENDAR**,
  **04 WORK**, **05 YOU**, a **next class** chip and **Search ⌘K**. Right side keeps sync, privacy
  blur, alerts bell and profile.
  - Today → Attendance tab top.
  - Timetable → You/Tools tab, scrolled to the upload card.
  - Calendar → Calendar tab top (dates and calendar are one stop).
  - Work → Work tab.
  - You → You/Tools tab, scrolled to About.
- **Ticker strip** under the header, words drift faster when you scroll.
- **Today (Attendance):** Today card with next class and the rest of the day, Next Up deadlines,
  attendance gauges per course, session history, course modal. Uploading a timetable is also
  offered here on first run.
- **Work:** urgency queue, deadline filters, grade-free assignment list, focus room with timer.
- **Calendar:** month grid, Moodle deadlines, timetable instances for your batch, your
  own events (editor), `.ics` download, Google Calendar / feed subscription.
- **Updates:** notices and files from Moodle (still reachable from the command palette and the
  “Notices & files” row on phone).
- **Tools / You:** profile, Moodle hub shortcuts, calendar sync, Timetable upload card
  (**real Excel upload, batch picker, sheet picker `#timetable-sheet-picker`**, class editor),
  attendance threshold, realtime alert preferences, offline vault, erase session, **About**
  (version, build, environment, date, changelog, Android build info).

### Phone (`/m` and the APK)

Bone-paper layout with the same live data and the same timetable logic.

- **Floating bottom dock** (fixed, thumb-height, safe-area aware):
  **Today · Timetable · Calendar · Work · You**
  - Today → Home.
  - Timetable → Timetable screen (Today card + upload card + sheet picker).
  - Calendar → Calendar tab top.
  - Work → Work.
  - You → You.
  - A small dot marks Work when deadlines need attention.
- **Next class chip** sits under the header; tap it to open Timetable.
- **Home:** greeting, attendance total, course cards, today's classes, next deadline, calendar
  peek, offline/sync states.
- **Timetable:** Today card + full Timetable upload card (Excel upload, batch labs, sheet picker,
  class editor).
- **Calendar:** same CalendarPanel as desktop, phone-sized, with Google/ICS sync.
- **Work:** urgency queue and focus timer.
- **You:** profile, realtime alerts and permission, attendance target, Moodle hub, calendar sync,
  timetable upload, notices & files shortcut, privacy blur, sync, Android app, vault key,
  warnings, clear offline copy, sign in/out, **About** (version, build, env, date, changelog)
  and a version line in the footer.
- **Updates:** notices and files, opened from “Notices & files” in You.
- **Alerts sheet**, **profile modal**, **auth modal**, **Android/QR modal**, **focus room**,
  **course modal**, and **error pages** all use the same ink zine theme.

---

## Interactive elements (all of them)

All of these live in `src/components/zine.tsx`, `src/components/Cursor.tsx`,
`src/components/AccessBar.tsx` and `src/styles.css`.

| Element | Where | How it works |
| --- | --- | --- |
| **Custom cursor** | Entire site, desktop only (`pointer: fine` + `hover: hover`) | `Cursor.tsx` draws a 7px bone dot and a trailing 28px ring with a rAF lerp. Over links, buttons, inputs, cards and headings the dot hides and the ring grows to 52px. The layer uses `mix-blend-mode: difference`, so it inverts over dark and bone surfaces. Touch devices never mount it; `body[data-custom-cursor='on']` hides the system cursor. |
| **Hero particle field** | Landing hero | `ParticleField` is a 2D `<canvas>` with 18–78 dots (count from area, capped), slow drift, and faint lines between dots closer than 120px. DPR capped at 1.75. Pauses on `visibilitychange` and when an `IntersectionObserver` says it scrolled off screen. No canvas at all under reduced motion. |
| **Scroll reveals** | Landing sections, index list, path stops, About card | `Reveal` adds an `IntersectionObserver` (threshold 0.12) and flips `data-visible="true"`; CSS transitions opacity/transform/clip-path. Variants: `up`, `left`, `right`, `sketch` (rotate + clip), `wipe`. Stagger with `delay`. |
| **Pinned hero + parallax + drifting seam** | Landing hero | Hero sits sticky inside a 118–124vh wrapper. A scroll listener moves the content down (`y * 0.18`), shifts the torn seam sideways (`y * -0.06`), and counter-moves the ink blob (`y * -0.12` + slow rotation). All in transforms inside `requestAnimationFrame`. |
| **Section index that fills** | Landing right rail (≥ xl) | `SectionRail` tracks document scroll: a vertical red bar fills with page progress, the active section (Cover / What is in v2 / The path / Open) lights red and its diamond fills. Buttons scroll to the section. |
| **Ticker speed tied to scroll** | Landing + every app header | `Ticker` duplicates its row and translates it with rAF. Base speed is 26–46 px/s; scroll distance per frame adds a temporary boost (decaying ×0.94) so the strip speeds up while you scroll. Wraps by half the track width. Static under reduced motion. |
| **Heading hover: letters lift** | Hero, “What is in v2”, “The path”, CTA, About | `SplitHeading` splits each word into per-letter spans with an index CSS var; hover lifts and tilts letters in sequence (`transition-delay: i * 22ms`). |
| **Scramble labels** | Mono labels on Landing (“01 / WHAT IS IN V2”, etc.) | `ScrambleLabel` runs a 34ms interval on hover/focus: settled letters stay, the rest cycle through `A–Z 0–9 /#%&*+`, resolving two characters per tick. |
| **Static-text underline draw** | Index titles, path stop titles, footer links, hero APK link | `.ink-underline` is a 2px red background line scaled from `0%` to `100%` on hover/focus. |
| **Image hover: halftone shift + scale** | Sticker collage on Landing, About stitches | `.image-halftone` overlays a dot grid (mix-blend multiply); hover shifts the dot grid and increases opacity while scaling the card slightly. |
| **Card 3D tilt + lift + red shadow** | Landing sticker cards, About/timetable cards via `.glass-hover` | `TiltCard` sets `--rx/--ry/--ty` from pointer position; CSS `perspective(900px) rotateX/rotateY translateY` with a 10px red offset shadow on hover. CSS 3D only. Disabled for touch pointers and reduced motion. |
| **Page / route transitions** | All routes | `App.tsx` re-mounts the route wrapper with `key={path}` and a quick ink fade (`@keyframes ink-fade`, 350ms). Tab changes on phone use a short motion fade/slide. Landing sections enter with the reveal clip/wipe. |
| **Command palette** | Desktop header search button, `⌘K` / `Ctrl+K` | `CommandPalette` filters the five access stops plus actions (Updates, Attendance, Upload timetable, About, Landing page, Alerts). Arrow keys move, Enter runs, Esc closes. |
| **Live clock** | Today card header, phone header, Tools/Timetable header | `formatClock` + `formatDateDMY` tick every second (HH:MM:SS, DD-MM-YYYY). The current class, “minutes left” and “starts in N min” use the same clock. |
| **Next class chip** | Desktop header, phone under header | `NextClassChip` calls `todaySchedule(classes, batch)` every second; shows the next class with its countdown (or tomorrow's first, or “No classes saved yet”). It only reads the saved timetable. |
| **Class reminders** | Android app, phone OS | When permission is granted, the app schedules one weekly local notification per class of the chosen batch, 15 minutes before start (08:45 for a 09:00 class). Re-scheduled when the timetable or batch changes. |
| **Sounds** | Nowhere | The app makes no sound. |

### Reduced motion and touch

`useReducedMotion()` watches `prefers-reduced-motion: reduce`; CSS also has a global
`@media (prefers-reduced-motion: reduce)` block.

- Particles: not rendered.
- Tilt: pointer handler returns early and CSS forces `transform: none`.
- Hero parallax, drift and ticker scroll boost: not started; ticker holds still.
- Reveals: CSS forces everything visible (simple content, no motion).
- Cursor: never enabled; system cursor stays.
- Simple opacity fades and motion tab fades remain short and non-vestibular.

On phones: no custom cursor, no 3D tilt, no particle field, no three.js. Only CSS, tiny rAF
transforms and the small canvas on the landing hero.

---

## Versioning done properly

- `src/lib/version.ts` holds `APP_VERSION = '2.2.0'`, `APP_VERSION_LABEL = 'v2.2'`,
  `APP_VERSION_CODE = 6`, `CHANGELOG`, `V2_INGREDIENTS`, and `versionPayload()`.
- `vite.config.ts` emits `/version.json` at build time with
  `{ version, build, date, environment }` (`build` is `BUILD_ID` or `Date.now()`).
- `src/components/AboutCard.tsx` fetches `/version.json`, falls back to `__BUILD_ID__` if the
  fetch fails, and shows **version, build, environment, date** plus the changelog.
- Android: `versionCode 6`, `versionName "2.2.0"`; APK at
  `public/downloads/sit-intelligence.apk`.
- Web update check: `src/lib/updates.ts` compares `/version.json`'s `build` with the bundled
  `__BUILD_ID__` and reloads a stale open page.

---

## Tests

```bash
npm test
```

- 115 tests across 9 files: attendance maths, calendar/ICS, error pages, Moodle parser,
  notifications (permission mapping, deadline reminders, class reminders 15 min before class),
  timetable parser (block grid, any sheet, batches from the sheet, faculty names from the
  sheet), live clock formats, and version/changelog checks (v1.0 → v1.1 → v1.2 → v2.0 → v2.1 → v2.2).

## Project map

```
index.html                     fonts (Anton, Archivo, JetBrains Mono), meta theme-color
src/styles.css                 v2 tokens, grain, halftone, reveals, tilt, ticker, cursor, a11y
src/lib/version.ts             version, changelog, v2 ingredients, version.json payload
src/lib/timetable.ts           timetable + Excel parser, batch list, faculty name map
src/lib/clock.ts               HH:MM:SS, DD-MM-YYYY and class countdown helpers
src/lib/notify.ts              service worker guard, native permission, class/deadline alerts
src/components/zine.tsx        ParticleField, Reveal, SplitHeading, ScrambleLabel, TiltCard,
                               Ticker, TornDivider, SectionRail, doodles, CheckMark, RouteLine
src/components/Cursor.tsx      desktop-only inverted dot → ring cursor
src/components/AccessBar.tsx   top nav, command palette, next-class chip, phone dock
src/components/AboutCard.tsx   version/build/env/date + changelog card
src/pages/Landing.tsx          hero, What is in v2, the path, CTA/footer
src/pages/Dashboard.tsx        desktop shell + shared state for /app and /m
src/sections/mobile/MobileDeck.tsx  phone tabs, floating dock, You/About
src/sections/dashboard/       AttendanceView, WorkView, UpdatesView, ToolsView, NotificationDrawer
src/components/                TodayCard, TimetableUpload, CalendarPanel, CalendarSync, modals, ui
src/worker/index.ts            Hono API (session, sync, alerts, calendar)
vite.config.ts                 build stamp + /version.json
android/                       Capacitor shell (version 2.2.0 / 6)
tests/                         115 tests across 9 files
```

### Not in v2.2

Grade sheet, a separate bunk planner screen, FCM push alerts, offline PDFs and the home widget
are still not built and were not touched. Realtime alerts and class reminders use the
on-device notification flow. The master workbook (`Master TT-26-27-ODD Sem.xlsx`) is not kept
in this repo; faculty names are read from the Subjects/Faculty table of the workbook you upload,
with known fallbacks for MAG, HRA, TAA and ADS.

---

Made for SIT Pune students. Independent project, not affiliated with SIT Pune.

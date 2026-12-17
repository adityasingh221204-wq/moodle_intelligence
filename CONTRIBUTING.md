# Contributing to SIT Zine

SIT Zine is a student-made project by **Aditya Singh**. Small, clear fixes are
welcome. Please follow these rules so the app stays honest and stable.

## Ground rules

- Never write to Moodle. SIT Zine only reads the student's own portal pages.
- Do not invent courses, marks, classes or attendance numbers. Every number
  must come from Moodle or from a timetable sheet the student uploaded.
- Keep the ink-zine look: near-black `#0a0a0a`, bone `#f2efe8`, one red accent
  `#e03131`. No gradients.
- Keep the Android package id `in.edu.sit.intelligence`, the existing
  `sip:` localStorage keys and the old APK path `/downloads/sit-intelligence.apk`
  working. Old installs and saved data must survive every release.
- Do not break class reminders. They fire 15 minutes before class with exact
  Android alarms for the selected batch, including Monday (Android weekday 2).

## Local setup

```bash
npm ci
npm run dev
```

## Before you open a pull request

```bash
npm run typecheck
npm test
npm run build
```

- Update the README and `WHATS_NEW` / `CHANGELOG` in `src/lib/version.ts` when a
  change is visible to users.
- Bump the version in `package.json`, `src/lib/version.ts`,
  `android/app/build.gradle` and `android/app/src/main/res/values/strings.xml`
  together when you ship an APK.
- Keep the `Made By Aditya Singh` header at the top of every source file.
- Add or update a test when you change a pure helper (clock format, timetable
  parsing, attendance maths, notification plans, version facts).

## Brand assets

`scripts/brand-icon.mjs` holds the vector mark. Run
`node scripts/make-android-assets.mjs` after a brand change to regenerate the
favicons, web icons, Android launcher icons and splash screens.

## Licence

By contributing, you agree that your changes are released under the MIT
Licence in [LICENSE](LICENSE). Copyright 2026 Aditya Singh.

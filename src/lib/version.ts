/*
  One place for the app's version facts. The Vite build writes the same
  values to /version.json (see vite.config.ts), the Landing path section,
  and the About card in "You" read from here.
*/
export const APP_VERSION = '2.0.0'
export const APP_VERSION_LABEL = 'v2.0'
export const APP_VERSION_CODE = 4

export interface ReleaseNote {
  version: string
  label: string
  title: string
  line: string
}

/* The path: oldest first. One short line each, only real changes. */
export const CHANGELOG: ReleaseNote[] = [
  {
    version: '1.0.0',
    label: 'v1.0',
    title: 'The first deck',
    line: 'Attendance, deadlines and a calendar for SIT Moodle in one quiet page.',
  },
  {
    version: '1.1.0',
    label: 'v1.1',
    title: 'Alerts that reach you',
    line: 'Realtime alerts: notices, new files, deadlines and attendance marks.',
  },
  {
    version: '1.2.0',
    label: 'v1.2',
    title: 'The real timetable',
    line: 'Real SIT master Excel upload, batch lab filter and sheet picker.',
  },
  {
    version: '2.0.0',
    label: 'v2.0',
    title: 'Ink zine',
    line: 'One black, bone and blood-red look, access bar, quick dock and About.',
  },
]

/* "What is in v2": a zine index. Only things that really exist in this build. */
export interface Ingredient {
  index: string
  title: string
  line: string
}

export const V2_INGREDIENTS: Ingredient[] = [
  { index: '01', title: 'Real Excel upload', line: 'Drop the SIT master timetable workbook and it reads the real grid.' },
  { index: '02', title: 'Batch labs', line: 'Pick your batch and only your lab and tutorial slots stay in view.' },
  { index: '03', title: 'Sheet picker', line: 'More than one sheet in the file? Choose which sheet to read.' },
  { index: '04', title: 'Realtime alerts', line: 'Notices, deadlines, new files and attendance marks arrive on your phone.' },
  { index: '05', title: 'Attendance maths', line: 'Safe-bunk and recovery numbers for every course, from your target.' },
  { index: '06', title: 'Calendar sync', line: 'Subscribe in any calendar app with the .ics feed or Google Calendar.' },
  { index: '07', title: 'Offline copy', line: 'The last synced snapshot is cached, so the app opens without signal.' },
  { index: '08', title: 'Privacy blur', line: 'One tap hides numbers in screenshots and on shared screens.' },
]

export interface VersionPayload {
  version: string
  build: string
  date: string
  environment: string
}

/* Shape of /version.json. The page compares build with its own stamp to reload itself. */
export function versionPayload(build: string, date: Date = new Date(), environment: string = 'production'): VersionPayload {
  return {
    version: APP_VERSION,
    build,
    date: date.toISOString(),
    environment,
  }
}

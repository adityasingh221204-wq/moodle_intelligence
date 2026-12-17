/* Made By Aditya Singh */
/*
  Shape of the MORE > Settings panel on the phone app and the desktop More tab.
  MORE itself shows only three cards: Edit profile, Settings, About.
  Made By Aditya Singh
*/
export type SettingsSectionId = 'hub' | 'timetable' | 'appearance' | 'alerts' | 'notices' | 'data'

export interface SettingsSection {
  id: SettingsSectionId
  index: string
  title: string
  rows: string[]
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'hub',
    index: '01',
    title: 'Moodle hub',
    rows: ['Dashboard', 'My courses', 'Calendar', 'Grades', 'Messages', 'Announcements', 'Private files', 'Moodle profile'],
  },
  {
    id: 'timetable',
    index: '02',
    title: 'Timetable',
    rows: ['Upload new Excel', 'Batch', 'Semester sheet'],
  },
  {
    id: 'appearance',
    index: '03',
    title: 'Appearance',
    rows: ['Clock format', 'Privacy blur', 'Attendance target'],
  },
  {
    id: 'alerts',
    index: '04',
    title: 'Alert settings',
    rows: ['Notifications', 'Allow notifications', 'Allow exact reminders', 'Class reminders'],
  },
  {
    id: 'notices',
    index: '05',
    title: 'Notices and files',
    rows: ['Notices & announcements', 'Course files'],
  },
  {
    id: 'data',
    index: '06',
    title: 'App and data',
    rows: ['Sync now', 'Android app', 'Vault key', 'Warnings', 'Clear offline copy', 'Download APK'],
  },
]

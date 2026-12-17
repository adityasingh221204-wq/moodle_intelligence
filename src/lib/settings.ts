/* Made By Aditya Singh */
/*
  Shape of the YOU settings on the phone app and the desktop You tab.
  Grouped into five clear sections; each row shows its current value on the right.
  Made By Aditya Singh
*/
export type SettingsSectionId = 'timetable' | 'alerts' | 'appearance' | 'version' | 'about'

export interface SettingsSection {
  id: SettingsSectionId
  index: string
  title: string
  rows: string[]
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'timetable',
    index: '01',
    title: 'Timetable',
    rows: ['Upload new Excel', 'Batch', 'Semester sheet'],
  },
  {
    id: 'alerts',
    index: '02',
    title: 'Alerts',
    rows: ['Notifications', 'Allow notifications', 'Allow exact reminders', 'Class reminders'],
  },
  {
    id: 'appearance',
    index: '03',
    title: 'Appearance',
    rows: ['Clock format'],
  },
  {
    id: 'version',
    index: '04',
    title: 'App and version',
    rows: ['Version', "What's new", 'Download APK'],
  },
  {
    id: 'about',
    index: '05',
    title: 'About',
    rows: ['Credit', 'Project link'],
  },
]

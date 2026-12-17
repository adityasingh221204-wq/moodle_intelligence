/* Made By Aditya Singh */
/* The student's own profile card. Moodle keeps the official record; this app
   only stores the label the student wants to see. Nothing is sent anywhere. */

export interface Profile {
  /** The name shown in the app. Defaults to the Moodle name. */
  displayName: string
  /** Free text, e.g. "B.Tech Computer Science". */
  programme: string
  /** Free text, e.g. "2026". */
  batch: string
}

export const emptyProfile: Profile = { displayName: '', programme: '', batch: '' }

const KEY = 'sip:profile:v1'

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyProfile
    const parsed = JSON.parse(raw) as Partial<Profile>
    return {
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
      programme: typeof parsed.programme === 'string' ? parsed.programme : '',
      batch: typeof parsed.batch === 'string' ? parsed.batch : '',
    }
  } catch {
    return emptyProfile
  }
}

export function saveProfile(profile: Profile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile))
  } catch {
    /* private mode: the profile lasts for this session only */
  }
}

export function clearProfile(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/** The name to print: the chosen display name, else the Moodle name, else the PRN. */
export function displayNameOf(
  profile: Profile,
  session: { fullName: string | null; username: string | null } | null,
): string {
  const chosen = profile.displayName.trim()
  if (chosen) return chosen
  return session?.fullName ?? session?.username ?? ''
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

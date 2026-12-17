/* Made By Aditya Singh */
/*
  External links in the Android app.

  The app is a WebView pointed at the deployed site. If a Moodle or Google
  link loads in that WebView, the app disappears and there is no way back.
  So every link to another host opens in the phone's browser (a system tab with
  a close button), and the app stays where it was.
*/
import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

export async function openExternal(url: string): Promise<void> {
  if (isNativeApp()) {
    try {
      await Browser.open({ url, toolbarColor: '#F4F1E8' })
      return
    } catch {
      /* fall through to a normal tab */
    }
  }
  window.open(url, '_blank', 'noopener')
}

/** Route every cross-host tap through the system browser. */
export function installExternalLinkHandler(): () => void {
  if (!isNativeApp()) return () => {}

  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!anchor) return
    const href = anchor.getAttribute('href') ?? ''
    if (!/^https?:/i.test(href)) return
    let parsed: URL
    try {
      parsed = new URL(href)
    } catch {
      return
    }
    if (parsed.host === window.location.host) return
    event.preventDefault()
    event.stopPropagation()
    void openExternal(parsed.toString())
  }

  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
